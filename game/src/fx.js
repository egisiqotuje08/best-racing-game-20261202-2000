// TIDELINE GP — visual effects: tyre smoke, water spray, persistent skid marks, sparks, event labels.
import { LABEL_LIFE, clamp } from './config.js';

export function createFx(random) {
  return { random, particles: [], skids: [], floats: [] };
}

export function spawnSmoke(fx, x, y, vx, vy, count) {
  for (let i = 0; i < count; i++) {
    fx.particles.push({
      kind: 'smoke', x: x + (fx.random() - 0.5) * 14, y: y + (fx.random() - 0.5) * 14,
      vx: vx * 0.25 + (fx.random() - 0.5) * 30, vy: vy * 0.25 + (fx.random() - 0.5) * 30,
      life: 0.8 + fx.random() * 0.7, maxLife: 1.5, size: 9 + fx.random() * 12,
    });
  }
}

export function spawnSpray(fx, x, y, vx, vy, count, strength = 1) {
  for (let i = 0; i < count; i++) {
    const spread = (fx.random() - 0.5) * 120 * strength;
    fx.particles.push({
      kind: 'spray', x, y,
      vx: -vx * 0.55 + spread * 0.4, vy: -vy * 0.55 + spread,
      life: 0.45 + fx.random() * 0.55, maxLife: 1.0, size: 4.5 + fx.random() * 7.5 * strength,
    });
  }
}

export function spawnSparks(fx, x, y, count) {
  for (let i = 0; i < count; i++) {
    const a = fx.random() * Math.PI * 2;
    const v = 60 + fx.random() * 160;
    fx.particles.push({
      kind: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: 0.2 + fx.random() * 0.25, maxLife: 0.45, size: 2,
    });
  }
}

export function addSkid(fx, x1, y1, x2, y2, wet) {
  fx.skids.push({ x1, y1, x2, y2, wet, age: 0 });
  if (fx.skids.length > 2600) fx.skids.splice(0, fx.skids.length - 2600);
}

export function addFloat(fx, car, text, color) {
  if (car.labelCd > 0) return false;
  car.labelCd = 2.8;
  fx.floats = fx.floats.filter((f) => f.car !== car);
  fx.floats.push({ car, text, color: color || '#facc15', life: LABEL_LIFE, maxLife: LABEL_LIFE });
  return true;
}

export function updateFx(fx, dt) {
  for (const p of fx.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= Math.exp(-1.6 * dt);
    p.vy *= Math.exp(-1.6 * dt);
    if (p.kind === 'smoke') p.size += 14 * dt;
  }
  fx.particles = fx.particles.filter((p) => p.life > 0);
  for (const s of fx.skids) s.age += dt;
  for (const f of fx.floats) f.life -= dt;
  fx.floats = fx.floats.filter((f) => f.life > 0);
}

export function drawFx(ctx, fx, camera) {
  ctx.save();
  ctx.translate(camera.cx, camera.cy);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);

  ctx.lineCap = 'round';
  for (const s of fx.skids) {
    const fade = clamp(1 - s.age / 26, 0.25, 0.85);
    ctx.strokeStyle = s.wet ? `rgba(15, 40, 70, ${0.35 * fade})` : `rgba(12, 12, 16, ${0.55 * fade})`;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
  }

  for (const p of fx.particles) {
    const t = clamp(p.life / p.maxLife, 0, 1);
    if (p.kind === 'smoke') {
      ctx.fillStyle = `rgba(226, 232, 240, ${0.34 * t})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'spray') {
      ctx.fillStyle = `rgba(186, 230, 253, ${0.85 * t})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = `rgba(251, 191, 36, ${t})`;
      ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
    }
  }
  ctx.restore();
}

export function drawFloats(ctx, fx, camera) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const ordered = [...fx.floats]
    .filter((f) => f.car.index === 0 || f.text === 'AQUAPLANE' || f.text === 'SLIPSTREAM')
    .sort((a, b) => {
      const rank = (f) => (f.car.index === 0 ? 0 : f.text === 'AQUAPLANE' ? 1 : 2);
      return rank(a) - rank(b) || a.car.index - b.car.index;
    })
    .slice(0, 2);

  // Event labels scale with the camera: in the whole-track broadcast view the
  // cars are small, so full-size plates would bury the pack they annotate.
  const wide = camera.zoom < 0.85;
  const fontPx = wide ? 21 : 32;
  const plateH = wide ? 32 : 46;
  const lift = wide ? 62 : 96;

  ordered.forEach((f) => {
    const carX = camera.cx + (f.car.x - camera.x) * camera.zoom;
    const carY = camera.cy + (f.car.y - camera.y) * camera.zoom;
    const sx = Math.max(130, Math.min(1150, carX));
    const sy = Math.max(120, carY - lift);
    const alpha = f.life > 0.25 ? Math.max(0.5, f.life / f.maxLife) : f.life / 0.25;

    ctx.globalAlpha = clamp(alpha, 0, 1);

    ctx.beginPath();
    ctx.moveTo(sx, sy + plateH / 2);
    ctx.lineTo(carX, carY);
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(248,250,252,0.55)';
    ctx.stroke();

    ctx.font = `800 ${fontPx}px "Segoe UI", system-ui, sans-serif`;
    const plateW = ctx.measureText(f.text).width + (wide ? 22 : 30);
    ctx.fillStyle = 'rgba(2, 10, 24, 0.82)';
    ctx.beginPath();
    ctx.roundRect(sx - plateW / 2, sy - plateH / 2, plateW, plateH, 10);
    ctx.fill();

    ctx.fillStyle = f.color;
    ctx.fillText(f.text, sx, sy);
  });

  ctx.restore();
}
