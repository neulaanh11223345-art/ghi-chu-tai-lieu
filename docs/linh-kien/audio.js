// Âm thanh thử bằng Web Audio: còi hú, đoạn nhạc ngắn, tiếng sin qua ampli.
// Trình duyệt chỉ cho phát sau khi người dùng chạm nút, nên luôn gọi từ sự kiện chạm.
let ctx = null;
function ac() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!ctx) ctx = new AC();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

// Còi hú: tần số tiếng quét lên xuống. opt: { fLow, fHigh, rate (Hz) }
export function siren(opt = {}) {
  const c = ac(); if (!c) return { stop() {}, set() {} };
  const out = c.createGain(); out.gain.value = 0.06; out.connect(c.destination);
  const osc = c.createOscillator(); osc.type = 'square';
  const lfo = c.createOscillator(); lfo.type = 'triangle';
  const depth = c.createGain();
  const set = ({ fLow = 650, fHigh = 1300, rate = 1 } = {}) => {
    const t = c.currentTime;
    osc.frequency.setTargetAtTime((fLow + fHigh) / 2, t, 0.05);
    depth.gain.setTargetAtTime((fHigh - fLow) / 2, t, 0.05);
    lfo.frequency.setTargetAtTime(Math.max(0.05, rate), t, 0.05);
  };
  lfo.connect(depth); depth.connect(osc.frequency); osc.connect(out);
  set(opt); osc.start(); lfo.start();
  return {
    set,
    stop() { try { out.gain.setTargetAtTime(0, c.currentTime, 0.03); osc.stop(c.currentTime + 0.2); lfo.stop(c.currentTime + 0.2); } catch (e) {} },
  };
}

// Đoạn nhạc ngắn lặp lại (như phát nhạc vào ampli).
const TUNE = [[523, 1], [659, 1], [784, 1], [1047, 2], [784, 1], [880, 1], [784, 2], [659, 1], [587, 1], [523, 2], [0, 2]];
export function music(vol = 0.08) {
  const c = ac(); if (!c) return { stop() {} };
  const out = c.createGain(); out.gain.value = vol; out.connect(c.destination);
  let alive = true, next = c.currentTime + 0.05, i = 0, timer = null;
  const beat = 0.18;
  const sched = () => {
    if (!alive) return;
    while (next < c.currentTime + 0.4) {
      const [f, d] = TUNE[i % TUNE.length]; i++;
      if (f) {
        const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = f;
        const g = c.createGain(); g.gain.setValueAtTime(0, next); g.gain.linearRampToValueAtTime(1, next + 0.01); g.gain.exponentialRampToValueAtTime(0.01, next + d * beat * 0.95);
        o.connect(g); g.connect(out); o.start(next); o.stop(next + d * beat);
      }
      next += d * beat;
    }
    timer = setTimeout(sched, 120);
  };
  sched();
  return { stop() { alive = false; clearTimeout(timer); try { out.gain.setTargetAtTime(0, c.currentTime, 0.03); } catch (e) {} } };
}

// Tiếng sin 440Hz qua "ampli": level 0..1 là biên độ so với ngưỡng méo, >1 thì bị xén (rè).
export function tone() {
  const c = ac(); if (!c) return { stop() {}, set() {} };
  const osc = c.createOscillator(); osc.type = 'sine'; osc.frequency.value = 440;
  const pre = c.createGain();
  const shaper = c.createWaveShaper();
  const curve = new Float32Array(1024);
  for (let i = 0; i < 1024; i++) { const x = (i / 1023) * 2 - 1; curve[i] = Math.max(-1, Math.min(1, x * 4)) ; }
  shaper.curve = curve;
  const out = c.createGain(); out.gain.value = 0.08;
  osc.connect(pre); pre.connect(shaper); shaper.connect(out); out.connect(c.destination);
  // pre = level/4: level 1 → vừa chạm ngưỡng xén
  const set = (level) => pre.gain.setTargetAtTime(Math.max(0, level) / 4, c.currentTime, 0.03);
  set(0.3); osc.start();
  return { set, stop() { try { out.gain.setTargetAtTime(0, c.currentTime, 0.03); osc.stop(c.currentTime + 0.2); } catch (e) {} } };
}
