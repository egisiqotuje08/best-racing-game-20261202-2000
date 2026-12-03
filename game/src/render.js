// TIDELINE GP — world rendering: lagoon circuit, flood water, dry line, gantry, cars, speed feel.
import { ROAD_HALF_WIDTH, VIEW, clamp } from './config.js';
import { dryLatAt, inLowZone, trackPointAt, wrapS } from './track.js';
import { surfaceAt } from './tide.js';

export function makeCamera(x, y, zoom) {
  return { x, y, zoom, cx: VIEW.width / 2, cy: VIEW.height / 2 };
}

export function worldToScreen(camera, x, y) {
  return {
    x: camera.cx + (x - camera.x) * camera.zoom,
    y: camera.cy + (y - camera.y) * camera.zoom,
  };
}

function strokeCenterline(ctx, track, latOffset, width, style, fromS = null, toS = null) {
  const pts = track.points;
  ctx.strokeStyle = style;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  let started = false;
  const n = pts.length;
  for (let i = 0; i <= n; i++) {
    const p = pts[i % n];
    if (fromS !== null) {
      const w = p.s;
      const inside = fromS <= toS ? (w >= fromS && w <= toS) : (w >= fromS || w <= toS);
      if (!inside) { started = false; continue; }
    }
    const x = p.x + p.nx * latOffset;
    const y = p.y + p.ny * latOffset;
    if (!started) { ctx.moveTo(x, y); started = true; }
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

function strokeDryLine(ctx, track, tideLevel) {
  if (tideLevel <= 0) return;
  const pts = track.points;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  for (const pass of [
    { width: 74, style: 'rgba(250, 204, 21, 0.30)' },
    { width: 68, style: 'rgba(71, 85, 105, 0.96)' },
  ]) {
    ctx.strokeStyle = pass.style;
    ctx.lineWidth = pass.width;
    ctx.beginPath();
    let started = false;
    for (let i = 0; i <= pts.length; i++) {
      const p = pts[i % pts.length];
      const zone = inLowZone(track, p.s);
      const active = zone && (zone.kind === 'hairpin' || tideLevel >= 2);
      if (!active) { started = false; continue; }
      const lat = dryLatAt(track, p.s);
      const x = p.x + p.nx * lat;
      const y = p.y + p.ny * lat;
      if (!started) { ctx.moveTo(x, y); started = true; }
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.95)';
  ctx.lineWidth = 5;
  ctx.setLineDash([16, 12]);
  ctx.beginPath();
  let started = false;
  for (let i = 0; i <= pts.length; i++) {
    const p = pts[i % pts.length];
    const zone = inLowZone(track, p.s);
    const active = zone && (zone.kind === 'hairpin' || tideLevel >= 2);
    if (!active) { started = false; continue; }
    const lat = dryLatAt(track, p.s);
    const x = p.x + p.nx * lat;
    const y = p.y + p.ny * lat;
    if (!started) { ctx.moveTo(x, y); started = true; }
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawFloodWater(ctx, track, tideLevel, time) {
  if (tideLevel <= 0) return;
  for (const zone of track.lowZones) {
    if (zone.kind === 'chicane' && tideLevel < 2) continue;
    const from = wrapS(track, zone.from);
    const to = wrapS(track, zone.to);
    strokeCenterline(ctx, track, 0, ROAD_HALF_WIDTH * 2 + 26, 'rgba(37, 99, 235, 0.55)', from, to);
    strokeCenterline(ctx, track, 0, ROAD_HALF_WIDTH * 2 - 6, 'rgba(29, 78, 216, 0.62)', from, to);
    if (tideLevel >= 2 && zone.kind === 'hairpin') {
      strokeCenterline(ctx, track, 34, 52, 'rgba(30, 58, 138, 0.55)', from, to);
      strokeCenterline(ctx, track, -34, 40, 'rgba(30, 58, 138, 0.45)', from, to);
    }
  }
  ctx.strokeStyle = 'rgba(186, 230, 253, 0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < track.points.length; i += 14) {
    const p = track.points[i];
    if (surfaceAt(track, p.s, 0, tideLevel) === 'dry') continue;
    const wob = Math.sin(time * 2.2 + i * 0.7) * 7;
    ctx.beginPath();
    ctx.moveTo(p.x - 16 + wob, p.y);
    ctx.lineTo(p.x + 16 + wob, p.y);
    ctx.stroke();
  }
}

export function brakeBoardDistances() {
  return [150, 100, 50];
}

function drawBrakeBoards(ctx, track, tideLevel) {
  const hairpin = track.apexZones[0];
  for (const dist of brakeBoardDistances()) {
    const p = trackPointAt(track, hairpin.s - dist * 3.1, -(ROAD_HALF_WIDTH + 30));
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-26, -17, 52, 34);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(-26, -17, 52, 9);
    ctx.fillStyle = '#0f172a';
    ctx.font = '800 19px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(dist), 0, 4);
    ctx.restore();
  }
  if (tideLevel > 0) {
    const warn = trackPointAt(track, hairpin.s - 980, -(ROAD_HALF_WIDTH + 150));
    ctx.save();
    ctx.translate(warn.x, warn.y);
    ctx.fillStyle = '#0f2748';
    ctx.fillRect(-88, -19, 176, 38);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.strokeRect(-88, -19, 176, 38);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 16px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FLOODED HAIRPIN', 0, 1);
    ctx.restore();
  }
}

function drawFloodGauges(ctx, track, tideLevel) {
  if (tideLevel <= 0) return;
  for (const zone of track.lowZones) {
    if (zone.kind === 'chicane' && tideLevel < 2) continue;
    const mid = (zone.from + zone.to) / 2;
    const depth = zone.kind === 'hairpin' && tideLevel >= 2 ? '1.2m' : '0.6m';
    for (const lat of [-(ROAD_HALF_WIDTH + 18), ROAD_HALF_WIDTH + 18]) {
      const p = trackPointAt(track, mid, lat);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-3, -16, 6, 32);
      ctx.fillStyle = '#2563eb';
      ctx.fillRect(-3, 0, 6, 16);
      ctx.fillStyle = '#0f2748';
      ctx.fillRect(-24, -34, 48, 18);
      ctx.fillStyle = '#7dd3fc';
      ctx.font = '800 13px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(depth, 0, -24);
      ctx.restore();
    }
  }
}

function drawDryLineTyreMarks(ctx, track, tideLevel) {
  if (tideLevel <= 0) return;
  ctx.lineCap = 'round';
  for (const off of [-9, 9]) {
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.5)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    let started = false;
    for (let i = 0; i <= track.points.length; i++) {
      const p = track.points[i % track.points.length];
      const zone = inLowZone(track, p.s);
      const active = zone && (zone.kind === 'hairpin' || tideLevel >= 2);
      if (!active) { started = false; continue; }
      const lat = dryLatAt(track, p.s) + off;
      const x = p.x + p.nx * lat;
      const y = p.y + p.ny * lat;
      if (!started) { ctx.moveTo(x, y); started = true; }
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

function drawChecker(ctx, track) {
  const p = trackPointAt(track, 0, 0);
  const rows = 3;
  const cols = 10;
  const cellW = (ROAD_HALF_WIDTH * 2) / cols;
  const cellH = 11;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(Math.atan2(p.ty, p.tx));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#f8fafc' : '#0f172a';
      ctx.fillRect(-cellH * rows / 2 + r * cellH, -ROAD_HALF_WIDTH + c * cellW, cellH, cellW);
    }
  }
  ctx.restore();
}

function drawGantry(ctx, track) {
  const p = trackPointAt(track, 30, 0);
  const left = trackPointAt(track, 30, -ROAD_HALF_WIDTH - 16);
  const right = trackPointAt(track, 30, ROAD_HALF_WIDTH + 16);
  ctx.save();
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(left.x - 7, left.y - 7, 14, 14);
  ctx.fillRect(right.x - 7, right.y - 7, 14, 14);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(left.x, left.y);
  ctx.lineTo(right.x, right.y);
  ctx.stroke();
  ctx.restore();

  const sign = trackPointAt(track, 30, -ROAD_HALF_WIDTH - 62);
  ctx.save();
  ctx.translate(sign.x, sign.y);
  ctx.fillStyle = '#0f2748';
  ctx.fillRect(-132, -24, 264, 48);
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 3;
  ctx.strokeRect(-132, -24, 264, 48);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 30px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TIDELINE GP', 0, 1);
  ctx.restore();
}

function drawPitLane(ctx, track) {
  ctx.save();
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
  ctx.lineWidth = 4;
  ctx.setLineDash([18, 14]);
  ctx.beginPath();
  for (let s = -210; s <= 190; s += 18) {
    const p = trackPointAt(track, s, -72);
    if (s === -210) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  const box = trackPointAt(track, 90, -84);
  ctx.translate(box.x, box.y);
  ctx.rotate(Math.atan2(box.ty, box.tx));
  ctx.fillStyle = 'rgba(15, 39, 72, 0.92)';
  ctx.fillRect(-34, -20, 68, 40);
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 3;
  ctx.strokeRect(-34, -20, 68, 40);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 19px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PIT', 0, 1);
  for (const [cx, cy] of [[-26, -26], [26, -26], [-26, 26], [26, 26]]) {
    ctx.fillStyle = '#f97316';
    ctx.beginPath(); ctx.arc(cx, cy, 5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawKerbsAndWalls(ctx, track) {
  ctx.lineCap = 'round';
  for (const zone of track.apexZones) {
    for (let d = -zone.halfLen; d <= zone.halfLen; d += 14) {
      const p = trackPointAt(track, zone.s + d, 0);
      const insideLat = -Math.sign(p.curv || 1) * (ROAD_HALF_WIDTH + 4);
      const q = trackPointAt(track, zone.s + d, insideLat);
      ctx.fillStyle = ((d / 14) % 2 === 0) ? '#ef4444' : '#f8fafc';
      ctx.save();
      ctx.translate(q.x, q.y);
      ctx.rotate(Math.atan2(p.ty, p.tx));
      ctx.fillRect(-7, -4, 14, 8);
      ctx.restore();
    }
  }
  ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
  for (let i = 0; i < track.points.length; i += 9) {
    const p = track.points[i];
    if (Math.abs(p.curv) < 0.0038) continue;
    for (const side of [-1, 1]) {
      const x = p.x + p.nx * side * (ROAD_HALF_WIDTH + 30);
      const y = p.y + p.ny * side * (ROAD_HALF_WIDTH + 30);
      ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawLagoon(ctx, track, time) {
  if (!track.lagoon) return;
  const l = track.lagoon;
  ctx.fillStyle = '#c2a878';
  ctx.beginPath(); ctx.ellipse(l.x, l.y, l.rx + 16, l.ry + 14, -0.25, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2563eb';
  ctx.beginPath(); ctx.ellipse(l.x, l.y, l.rx, l.ry, -0.25, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3b82f6';
  ctx.beginPath(); ctx.ellipse(l.x - 14, l.y - 10, l.rx * 0.72, l.ry * 0.66, -0.25, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(186, 230, 253, 0.5)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 5; i++) {
    const y = l.y - 34 + i * 17 + Math.sin(time * 1.6 + i) * 3;
    ctx.beginPath();
    ctx.moveTo(l.x - 62, y);
    ctx.quadraticCurveTo(l.x, y - 7, l.x + 62, y);
    ctx.stroke();
  }
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 17px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('LAGOON', l.x, l.y + 5);
}

function drawScenery(ctx, track, time) {
  const b = track.bounds;
  const grad = ctx.createLinearGradient(b.minX - 300, b.minY - 300, b.maxX + 300, b.maxY + 300);
  grad.addColorStop(0, '#4e8a4c');
  grad.addColorStop(0.55, '#3d7a44');
  grad.addColorStop(1, '#2c5f3a');
  ctx.fillStyle = grad;
  ctx.fillRect(b.minX - 420, b.minY - 420, (b.maxX - b.minX) + 840, (b.maxY - b.minY) + 840);

  ctx.fillStyle = 'rgba(194, 168, 120, 0.55)';
  ctx.beginPath();
  ctx.ellipse(b.minX + 120, b.maxY + 90, 520, 130, 0.12, 0, Math.PI * 2);
  ctx.fill();

  // Mow stripes + infield texture so no frame area reads as flat empty grass.
  ctx.save();
  ctx.translate((b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2);
  ctx.rotate(0.5);
  for (let i = -14; i < 14; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(6,40,18,0.07)';
    ctx.fillRect(i * 150, -1500, 150, 3000);
  }
  ctx.restore();
  let patchSeed = 987654321;
  const nextPatch = () => { patchSeed = (patchSeed * 1103515245 + 12345) % 2147483648; return patchSeed / 2147483648; };
  for (let i = 0; i < 70; i++) {
    const px = b.minX - 200 + nextPatch() * (b.maxX - b.minX + 400);
    const py = b.minY - 200 + nextPatch() * (b.maxY - b.minY + 400);
    const pr = 40 + nextPatch() * 110;
    ctx.fillStyle = nextPatch() > 0.5 ? 'rgba(20,70,34,0.20)' : 'rgba(140,190,110,0.13)';
    ctx.beginPath();
    ctx.ellipse(px, py, pr, pr * 0.55, nextPatch() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Sand trap outside the lagoon hairpin: braking early is visible, running wide costs.
  const trap = trackPointAt(track, track.apexZones[0].s, ROAD_HALF_WIDTH + 70);
  ctx.fillStyle = 'rgba(210, 180, 125, 0.85)';
  ctx.beginPath();
  ctx.ellipse(trap.x, trap.y, 150, 62, Math.atan2(trap.ty, trap.tx), 0, Math.PI * 2);
  ctx.fill();

  const gs = trackPointAt(track, 120, -150);
  ctx.save();
  ctx.translate(gs.x, gs.y);
  ctx.rotate(Math.atan2(gs.ty, gs.tx));
  ctx.fillStyle = '#334155';
  ctx.fillRect(-110, -26, 220, 52);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(-110, -26, 220, 8);
  for (let i = 0; i < 26; i++) {
    ctx.fillStyle = ['#f8fafc', '#f472b6', '#38bdf8', '#facc15'][i % 4];
    ctx.fillRect(-100 + i * 8, -8 + (i % 3) * 9, 5, 5);
  }
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 13px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('GRANDSTAND', 0, 20);
  ctx.restore();

  const marshal = trackPointAt(track, track.apexZones[0].s, -(ROAD_HALF_WIDTH + 44));
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(marshal.x - 3, marshal.y - 16, 6, 22);
  ctx.fillStyle = '#facc15';
  const wave = Math.sin(time * 7) * 4;
  ctx.beginPath();
  ctx.moveTo(marshal.x + 3, marshal.y - 16);
  ctx.lineTo(marshal.x + 22, marshal.y - 11 + wave);
  ctx.lineTo(marshal.x + 3, marshal.y - 6);
  ctx.fill();

  let treeSeed = 1234567;
  const nextTree = () => { treeSeed = (treeSeed * 1103515245 + 12345) % 2147483648; return treeSeed / 2147483648; };
  for (let i = 0; i < 170; i++) {
    const tx = b.minX + nextTree() * (b.maxX - b.minX);
    const ty = b.minY + nextTree() * (b.maxY - b.minY);
    let nearRoad = false;
    for (let j = 0; j < track.points.length; j += 6) {
      const p = track.points[j];
      if ((p.x - tx) ** 2 + (p.y - ty) ** 2 < 130 ** 2) { nearRoad = true; break; }
    }
    if (nearRoad) continue;
    if (track.lagoon && ((tx - track.lagoon.x) / (track.lagoon.rx + 40)) ** 2 + ((ty - track.lagoon.y) / (track.lagoon.ry + 40)) ** 2 < 1) continue;
    const r = 13 + nextTree() * 15;
    ctx.fillStyle = 'rgba(21, 60, 32, 0.9)';
    ctx.beginPath(); ctx.arc(tx, ty, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(46, 110, 58, 0.95)';
    ctx.beginPath(); ctx.arc(tx - r * 0.25, ty - r * 0.25, r * 0.62, 0, Math.PI * 2); ctx.fill();
  }
}

function drawCornerLabels(ctx, track) {
  const b = track.bounds;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 46px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(248, 250, 252, 0.15)';
  ctx.fillText(track.name, (b.minX + b.maxX) / 2 + 60, (b.minY + b.maxY) / 2 + 30);
  ctx.font = '800 27px "Segoe UI", system-ui, sans-serif';
  for (const zone of track.apexZones) {
    const p = trackPointAt(track, zone.s, 0);
    const insideLat = -Math.sign(p.curv || 1) * 185;
    const q = trackPointAt(track, zone.s, insideLat);
    const label = zone.name === 'LAGOON HAIRPIN' ? '' : zone.name;
    if (!label) continue;
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(8, 24, 14, 0.55)';
    ctx.strokeText(label, q.x, q.y);
    ctx.fillStyle = 'rgba(248, 250, 252, 0.82)';
    ctx.fillText(label, q.x, q.y);
  }
  ctx.restore();
}

export function drawCarShape(ctx, car, time) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  ctx.scale(2.5, 2.5);
  ctx.fillStyle = 'rgba(2, 8, 20, 0.35)';
  ctx.beginPath(); ctx.ellipse(3, 5, 26, 13, 0, 0, Math.PI * 2); ctx.fill();
  if (car.index === 0) {
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.ellipse(0, 0, 31, 17, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.moveTo(0, -26); ctx.lineTo(-6, -36); ctx.lineTo(6, -36);
    ctx.closePath(); ctx.fill();
  }

  if (car.boosting) {
    const flick = 14 + Math.sin(time * 46 + car.index * 3) * 5;
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(-22, -6); ctx.lineTo(-22 - flick - 16, 0); ctx.lineTo(-22, 6);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(-22, -3.5); ctx.lineTo(-22 - flick, 0); ctx.lineTo(-22, 3.5);
    ctx.fill();
  }

  ctx.fillStyle = '#0f172a';
  for (const [wx, wy] of [[13, -11], [13, 11], [-14, -11], [-14, 11]]) {
    ctx.fillRect(wx - 5, wy - 3.5, 10, 7);
  }

  ctx.fillStyle = car.color;
  ctx.strokeStyle = car.dark;
  ctx.lineWidth = 3.2;
  if (car.silhouette === 'wedge') {
    ctx.beginPath();
    ctx.moveTo(26, 0); ctx.lineTo(8, -9); ctx.lineTo(-10, -11); ctx.lineTo(-22, -13);
    ctx.lineTo(-24, 0); ctx.lineTo(-22, 13); ctx.lineTo(-10, 11); ctx.lineTo(8, 9);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = car.dark;
    ctx.fillRect(-24, -14, 7, 28);
    ctx.fillStyle = '#0f2748';
    ctx.beginPath(); ctx.ellipse(-2, 0, 9, 5.5, 0, 0, Math.PI * 2); ctx.fill();
  } else if (car.silhouette === 'gt') {
    ctx.beginPath();
    ctx.moveTo(24, -6); ctx.quadraticCurveTo(27, 0, 24, 6);
    ctx.lineTo(10, 11); ctx.lineTo(-16, 12); ctx.quadraticCurveTo(-25, 6, -25, 0);
    ctx.quadraticCurveTo(-25, -6, -16, -12); ctx.lineTo(10, -11);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#0f2748';
    ctx.beginPath(); ctx.ellipse(1, 0, 11, 6.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = car.dark;
    ctx.fillRect(-25, -11, 5, 22);
  } else {
    ctx.beginPath();
    ctx.moveTo(20, -8); ctx.lineTo(22, 0); ctx.lineTo(20, 8);
    ctx.lineTo(-12, 12); ctx.lineTo(-21, 9); ctx.lineTo(-21, -9); ctx.lineTo(-12, -12);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#0f2748';
    ctx.fillRect(-9, -6.5, 17, 13);
    ctx.fillStyle = car.dark;
    ctx.fillRect(-21, -10, 4, 20);
  }

  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 10px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(car.index + 1), 4, 0.5);
  ctx.restore();
}

export function drawWorld(ctx, state, camera) {
  const { track, tideLevel, time } = state;
  ctx.fillStyle = '#48784a';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.save();
  ctx.translate(camera.cx, camera.cy);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);

  drawScenery(ctx, track, time);
  drawLagoon(ctx, track, time);

  strokeCenterline(ctx, track, 0, ROAD_HALF_WIDTH * 2 + 44, '#9a7b58');
  strokeCenterline(ctx, track, 0, ROAD_HALF_WIDTH * 2 + 10, '#e2e8f0');
  strokeCenterline(ctx, track, 0, ROAD_HALF_WIDTH * 2, '#39465e');
  strokeCenterline(ctx, track, 0, ROAD_HALF_WIDTH * 2 - 14, '#43536e');
  drawFloodWater(ctx, track, tideLevel, time);
  strokeDryLine(ctx, track, tideLevel);
  drawDryLineTyreMarks(ctx, track, tideLevel);
  drawBrakeBoards(ctx, track, tideLevel);
  drawFloodGauges(ctx, track, tideLevel);

  ctx.strokeStyle = 'rgba(248, 250, 252, 0.75)';
  ctx.lineWidth = 3;
  ctx.setLineDash([22, 20]);
  strokeCenterline(ctx, track, 0, 3, 'rgba(248, 250, 252, 0.55)');
  ctx.setLineDash([]);

  drawKerbsAndWalls(ctx, track);
  drawPitLane(ctx, track);
  drawChecker(ctx, track);
  drawGantry(ctx, track);
  drawCornerLabels(ctx, track);
  if (track.id === 'DRY_RIDGE') {
    ctx.fillStyle = 'rgba(248, 250, 252, 0.85)';
    ctx.font = '800 20px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    const crest = trackPointAt(track, track.apexZones[1].s, -120);
    ctx.fillText('DRY RIDGE CREST', crest.x, crest.y);
  }

  const sorted = [...state.cars].sort((a, b) => a.progress - b.progress);
  for (const car of sorted) drawCarShape(ctx, car, time);

  ctx.restore();

  // Premium frame: soft vignette + hairline border, interface stays off the road.
  const vig = ctx.createRadialGradient(640, 400, 380, 640, 400, 820);
  vig.addColorStop(0, 'rgba(2,8,20,0)');
  vig.addColorStop(1, 'rgba(2,8,20,0.30)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.strokeStyle = 'rgba(248,250,252,0.14)';
  ctx.lineWidth = 2;
  ctx.strokeRect(5, 5, VIEW.width - 10, VIEW.height - 10);
}

export function drawSpeedLines(ctx, state, camera) {
  const player = state.cars[0];
  const intensity = clamp((Math.abs(player.speed) - 230) / 180, 0, 1) + (player.boosting ? 0.45 : 0);
  if (intensity <= 0.03) return;
  ctx.save();
  ctx.strokeStyle = `rgba(248, 250, 252, ${0.42 * clamp(intensity, 0, 1)})`;
  ctx.lineWidth = 3.5;
  const cx = camera.cx + (player.x - camera.x) * camera.zoom;
  const cy = camera.cy + (player.y - camera.y) * camera.zoom;
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + state.time * 0.7;
    const r1 = 300 + (i % 4) * 36;
    const r2 = r1 + 70 + intensity * 90;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1 * 0.72);
    ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2 * 0.72);
    ctx.stroke();
  }
  ctx.restore();
}
