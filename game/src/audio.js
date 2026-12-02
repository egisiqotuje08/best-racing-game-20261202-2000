// TIDELINE GP — procedural WebAudio: engine RPM, tyre skid, water spray, scrape, start beeps, finish crowd.
export function createAudio() {
  let ctx = null;
  let engine = null;
  let engineGain = null;
  let noiseGain = null;
  let started = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      engine = ctx.createOscillator();
      engine.type = 'sawtooth';
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engine.connect(filter).connect(engineGain).connect(ctx.destination);
      engine.start();

      const len = ctx.sampleRate;
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 1800;
      noiseGain = ctx.createGain();
      noiseGain.gain.value = 0;
      noise.connect(band).connect(noiseGain).connect(ctx.destination);
      noise.start();
      started = true;
      return true;
    } catch {
      return false;
    }
  }

  function beep(freq, seconds, gainValue = 0.16) {
    if (!ensure()) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(gainValue, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + seconds);
    } catch { /* audio is optional */ }
  }

  return {
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    update(car, racing) {
      if (!started || !ctx) return;
      try {
        const rpm = racing ? 55 + Math.abs(car.speed) * 0.55 + (car.boosting ? 28 : 0) : 0;
        engine.frequency.setTargetAtTime(rpm, ctx.currentTime, 0.06);
        engineGain.gain.setTargetAtTime(racing ? 0.045 : 0, ctx.currentTime, 0.08);
        let noise = 0;
        if (car.drifting) noise = car.surface === 'dry' ? 0.05 : 0.07;
        if (car.aqua > 0) noise = Math.max(noise, 0.08 * car.aqua);
        if (car.scrapeTimer > 0) noise = Math.max(noise, 0.09);
        noiseGain.gain.setTargetAtTime(noise, ctx.currentTime, 0.05);
      } catch { /* ignore */ }
    },
    countdownBeep(final) {
      beep(final ? 880 : 440, final ? 0.35 : 0.16, 0.18);
    },
    apexChime() {
      beep(1180, 0.12, 0.08);
      setTimeout(() => beep(1560, 0.1, 0.05), 70);
    },
    crowd() {
      if (!ensure()) return;
      try {
        noiseGain.gain.setTargetAtTime(0.12, ctx.currentTime, 0.2);
        noiseGain.gain.setTargetAtTime(0.0, ctx.currentTime + 2.2, 0.6);
        beep(660, 0.2, 0.1);
        setTimeout(() => beep(880, 0.3, 0.1), 160);
      } catch { /* ignore */ }
    },
  };
}
