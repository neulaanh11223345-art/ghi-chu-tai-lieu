// Mô phỏng trực quan: LED + điện trở, mã màu, phân áp, transistor lái relay,
// LED hào quang, ampli LM386, còi hú 2 IC 555, đa hài 2 transistor.
import { BAND_COLORS, MULT, TOL, E12, fmt, fmtOhm, ohmToBands4 } from './util.js';
import { siren, tone } from './audio.js';
import { simPLCBottle } from './plc.js';
import { simPLCEditor } from './plc-editor.js';

const E12_RANGE = (lo, hi) => {
  const out = [];
  for (let d = 1; d <= 1e6; d *= 10) E12.forEach((e) => { const v = (e * d) / 10; if (v >= lo && v <= hi) out.push(v); });
  return out;
};
const opts = (arr, sel, label = (v) => v) => arr.map((v) => `<option value="${v}" ${v == sel ? 'selected' : ''}>${label(v)}</option>`).join('');

function flowLoop(getSpeed, paths) {
  let alive = true, off = 0, last = performance.now();
  const tick = (now) => {
    if (!alive) return;
    const dt = (now - last) / 1000; last = now;
    off -= getSpeed() * dt;
    paths().forEach((p) => p && p.setAttribute('stroke-dashoffset', off.toFixed(1)));
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  return () => (alive = false);
}

const resistorSVG = (x, y, cols, w = 60, h = 18) =>
  `<g><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="7" fill="#d9c39a" stroke="#8a7550"/>` +
  cols.map((c, i) => `<rect x="${x + 9 + i * 10 + (i === 3 ? 8 : 0)}" y="${y}" width="5" height="${h}" fill="${c}"/>`).join('') + '</g>';

// ===================== 1. LED và điện trở =====================
const LEDS = [
  { id: 'do', vi: 'Đỏ', vf: 2.0, c: '#ff2a2a' },
  { id: 'vang', vi: 'Vàng', vf: 2.1, c: '#ffc61a' },
  { id: 'xl', vi: 'Xanh lá', vf: 2.2, c: '#22dd55' },
  { id: 'xd', vi: 'Xanh dương', vf: 3.0, c: '#3f7bff' },
  { id: 'tr', vi: 'Trắng', vf: 3.1, c: '#f4f4ff' },
];

function simLED(el) {
  const st = { v: 5, r: 220, led: 'do', sw: true, burnt: false };
  el.innerHTML = `
  <div class="sim-svg"><svg viewBox="0 0 360 220" class="circ">
    <path id="w" d="M40,95 L40,40 L95,40 M135,40 L180,40 M240,40 L320,40 L320,85 M320,135 L320,180 L40,180 L40,125" class="wire"/>
    <path id="f" d="M40,95 L40,40 L320,40 L320,180 L40,180 L40,125" class="flow"/>
    <g class="bat"><line x1="22" y1="100" x2="58" y2="100"/><line x1="30" y1="120" x2="50" y2="120" stroke-width="6"/><line x1="40" y1="100" x2="40" y2="95"/><line x1="40" y1="120" x2="40" y2="125"/>
      <text x="64" y="106">+</text><text id="tv" x="64" y="134" class="val"></text></g>
    <g id="sw" class="sw"><circle cx="95" cy="40" r="4"/><circle cx="135" cy="40" r="4"/><line id="swl" x1="95" y1="40" x2="133" y2="40"/><text x="115" y="22" class="lab">SW</text></g>
    <g id="res"></g><text id="tr" x="210" y="72" class="val" text-anchor="middle"></text>
    <g id="led" transform="translate(320,110)">
      <circle id="glow" r="34" fill="url(#gl)" opacity="0"/>
      <path d="M-16,-22 L16,-22 L0,6 Z" id="ledb" class="ledbody"/><line x1="-16" y1="6" x2="16" y2="6" class="wire"/>
      <line x1="0" y1="-25" x2="0" y2="-22" class="wire"/><line x1="0" y1="6" x2="0" y2="25" class="wire"/>
      <text x="24" y="-8" class="lab">A</text><text x="24" y="14" class="lab">K</text>
    </g>
    <defs><radialGradient id="gl"><stop offset="0" id="gs" stop-color="#f00" stop-opacity=".9"/><stop offset="1" stop-color="#f00" stop-opacity="0" id="ge"/></radialGradient></defs>
  </svg></div>
  <div class="readout" id="out"></div>
  <div class="ctrl">
    <label>Điện áp nguồn <b id="vv"></b><input type="range" id="v" min="1.5" max="24" step="0.5" value="${st.v}"></label>
    <label>Điện trở R<select id="r">${opts(E12_RANGE(10, 10000), st.r, fmtOhm)}</select></label>
    <label>Màu LED<select id="l">${LEDS.map((l) => `<option value="${l.id}">${l.vi} (Vf ≈ ${String(l.vf).replace('.', ',')}V)</option>`).join('')}</select></label>
    <div class="row"><button id="tsw" class="btn">Tắt công tắc</button><button id="fix" class="btn ghost" hidden>Thay LED mới</button></div>
  </div>
  <p class="hint">Công thức: I = (V nguồn − Vf) ÷ R. LED 5mm chạy tốt ở 10–20 mA.</p>`;
  const $ = (s) => el.querySelector(s);
  const calc = () => {
    const led = LEDS.find((l) => l.id === st.led);
    const I = st.sw && !st.burnt ? Math.max(0, (st.v - led.vf) / st.r) : 0;
    return { led, I, P: I * I * st.r };
  };
  const render = () => {
    const { led, I, P } = calc();
    if (I > 0.04 && st.sw) st.burnt = true;
    const { I: I2, P: P2 } = calc();
    $('#vv').textContent = fmt(st.v, 'V', 1); $('#tv').textContent = fmt(st.v, 'V', 1);
    $('#res').innerHTML = resistorSVG(180, 31, ohmToBands4(st.r));
    $('#tr').textContent = 'R = ' + fmtOhm(st.r);
    $('#swl').setAttribute('y2', st.sw ? 40 : 20); $('#swl').setAttribute('x2', st.sw ? 133 : 128);
    $('#tsw').textContent = st.sw ? 'Tắt công tắc' : 'Bật công tắc';
    const k = Math.min(1, I2 / 0.02);
    $('#ledb').setAttribute('fill', st.burnt ? '#333' : led.c); $('#ledb').setAttribute('fill-opacity', st.burnt ? 1 : 0.35 + 0.65 * k);
    $('#glow').setAttribute('opacity', st.burnt ? 0 : k);
    $('#gs').setAttribute('stop-color', led.c); $('#ge').setAttribute('stop-color', led.c);
    $('#fix').hidden = !st.burnt;
    const ideal = (st.v - led.vf) / 0.015;
    const sug = E12_RANGE(10, 1e5).find((x) => x >= ideal);
    let msg, cls;
    if (st.burnt) { msg = 'LED đã CHÁY vì dòng quá lớn. Tăng điện trở rồi bấm "Thay LED mới".'; cls = 'bad'; }
    else if (!st.sw) { msg = 'Công tắc hở: không có dòng.'; cls = ''; }
    else if (st.v <= led.vf) { msg = `Điện áp nguồn thấp hơn Vf của LED (${String(led.vf).replace('.', ',')}V) nên LED không sáng.`; cls = 'warn'; }
    else if (I2 < 0.002) { msg = 'Dòng quá nhỏ: LED rất mờ.'; cls = 'warn'; }
    else if (I2 <= 0.02) { msg = 'Dòng hợp lý: LED sáng tốt, bền.'; cls = 'ok'; }
    else { msg = 'Dòng hơi cao: LED sáng chói nhưng nhanh hỏng.'; cls = 'warn'; }
    const pw = P2 > 0.25 ? ` <span class="bad">Điện trở 1/4W sẽ nóng (${fmt(P2, 'W')}), chọn loại 1/2W trở lên.</span>` : '';
    $('#out').innerHTML = `<div class="big">I = ${fmt(I2, 'A')}</div><div>Công suất trên R: ${fmt(P2, 'W')}</div><div class="${cls}">${msg}</div>${pw}<div class="muted">Gợi ý cho ~15 mA: R ≈ ${sug ? fmtOhm(sug) : '—'}</div>`;
  };
  $('#v').oninput = (e) => { st.v = +e.target.value; render(); };
  $('#r').onchange = (e) => { st.r = +e.target.value; render(); };
  $('#l').onchange = (e) => { st.led = e.target.value; render(); };
  $('#tsw').onclick = () => { st.sw = !st.sw; render(); };
  $('#sw').onclick = () => { st.sw = !st.sw; render(); };
  $('#fix').onclick = () => { st.burnt = false; render(); };
  render();
  return flowLoop(() => calc().I * 3000, () => [$('#f')]);
}

// ===================== 2. Mã màu điện trở =====================
function simColor(el) {
  const st = { b1: 4, b2: 7, m: 2, t: 3 };
  const sel = (id, list, val, lab) => `<label>${lab}<select id="${id}">${list.map((x, i) => `<option value="${i}" ${i == val ? 'selected' : ''}>${x.vi}${x.t ? ' ' + x.t : ''}</option>`).join('')}</select></label>`;
  el.innerHTML = `
  <div class="sim-svg"><svg viewBox="0 0 360 120" class="circ"><line x1="20" y1="60" x2="340" y2="60" class="wire"/>
    <rect x="90" y="30" width="180" height="60" rx="22" fill="#d9c39a" stroke="#8a7550" stroke-width="2"/><g id="bands"></g></svg></div>
  <div class="readout"><div class="big" id="val"></div><div id="tol" class="muted"></div></div>
  <div class="ctrl grid2">
    ${sel('b1', BAND_COLORS.slice(1), st.b1 - 1, 'Vòng 1 (số)')}
    ${sel('b2', BAND_COLORS, st.b2, 'Vòng 2 (số)')}
    ${sel('m', MULT, st.m, 'Vòng 3 (nhân)')}
    ${sel('t', TOL, st.t, 'Vòng 4 (sai số)')}
  </div>
  <h3>Đổi ngược: trị số → vòng màu</h3>
  <div class="ctrl"><label>Nhập trị số (vd 4,7k hoặc 220)<input id="inv" value="4,7k" inputmode="decimal"></label><div id="invout" class="inv"></div></div>
  <h3>Đọc mã điện trở dán (SMD)</h3>
  <div class="ctrl"><label>Mã in trên linh kiện (vd 103, 4R7, 1002)<input id="smd" value="103"></label><div id="smdout" class="big"></div></div>
  <p class="hint">Cách nhớ thứ tự màu 0→9: Đen, Nâu, Đỏ, Cam, Vàng, Xanh lá, Xanh dương, Tím, Xám, Trắng. Vòng sai số (vàng kim, bạc) nằm cách xa hơn và đọc sau cùng. Điện trở 5 vòng: 3 vòng số rồi mới đến vòng nhân.</p>`;
  const $ = (s) => el.querySelector(s);
  const render = () => {
    const d1 = st.b1, d2 = st.b2, m = MULT[st.m], t = TOL[st.t];
    const v = (d1 * 10 + d2) * m.m;
    const cols = [BAND_COLORS[d1].c, BAND_COLORS[d2].c, m.c, t.c];
    $('#bands').innerHTML = cols.map((c, i) => `<rect x="${118 + i * 28 + (i === 3 ? 30 : 0)}" y="${i === 0 || i === 3 ? 34 : 30}" width="14" height="${i === 0 || i === 3 ? 52 : 60}" fill="${c}"/>`).join('');
    $('#val').textContent = fmtOhm(Math.round(v * 100) / 100);
    $('#tol').textContent = `Sai số ${t.t}: từ ${fmtOhm(+(v * (1 - parseFloat(t.t.replace('±', '').replace(',', '.')) / 100)).toFixed(2))} đến ${fmtOhm(+(v * (1 + parseFloat(t.t.replace('±', '').replace(',', '.')) / 100)).toFixed(2))}`;
  };
  const inv = () => {
    const s = $('#inv').value.trim().replace(',', '.').toLowerCase();
    const m = s.match(/^([\d.]+)\s*([kmr]?)/);
    if (!m) return ($('#invout').innerHTML = '<span class="muted">Nhập số, có thể thêm k hoặc M</span>');
    const ohm = parseFloat(m[1]) * (m[2] === 'k' ? 1e3 : m[2] === 'm' ? 1e6 : 1);
    const b = ohmToBands4(ohm);
    if (!b) return ($('#invout').innerHTML = '<span class="muted">Không đổi được</span>');
    const names = b.map((c) => (MULT.find((x) => x.c === c) || BAND_COLORS.find((x) => x.c === c)).vi);
    $('#invout').innerHTML = b.map((c, i) => `<span class="chip-c"><i style="background:${c}"></i>${names[i]}</span>`).join('') + `<span class="muted"> (${fmtOhm(ohm)}, sai số 5%)</span>`;
  };
  const smd = () => {
    const s = $('#smd').value.trim().toUpperCase();
    let v = null;
    if (/^\d*R\d*$/.test(s)) v = parseFloat(s.replace('R', '.'));
    else if (/^\d{3}$/.test(s)) v = parseInt(s.slice(0, 2)) * Math.pow(10, +s[2]);
    else if (/^\d{4}$/.test(s)) v = parseInt(s.slice(0, 3)) * Math.pow(10, +s[3]);
    $('#smdout').textContent = v === null || isNaN(v) ? '—' : `${s} = ${fmtOhm(v)}`;
  };
  ['b1', 'b2', 'm', 't'].forEach((k) => ($('#' + k).onchange = (e) => { st[k] = +e.target.value + (k === 'b1' ? 1 : 0); render(); }));
  $('#inv').oninput = inv; $('#smd').oninput = smd;
  render(); inv(); smd();
  return () => {};
}

// ===================== 3. Cầu phân áp =====================
function simDivider(el) {
  const st = { v: 12, r1: 10000, r2: 4700 };
  const list = E12_RANGE(100, 100000);
  el.innerHTML = `
  <div class="sim-svg"><svg viewBox="0 0 360 240" class="circ">
    <path d="M60,110 L60,30 L180,30 L180,45 M180,105 L180,135 M180,195 L180,215 L60,215 L60,140" class="wire"/>
    <path id="f" d="M60,110 L60,30 L180,30 L180,215 L60,215 L60,140" class="flow"/>
    <g class="bat"><line x1="42" y1="115" x2="78" y2="115"/><line x1="50" y1="135" x2="70" y2="135" stroke-width="6"/><text x="84" y="121">+</text><text id="tv" x="84" y="150" class="val"></text></g>
    <rect x="168" y="45" width="24" height="60" class="rbody"/><text x="200" y="80" class="val" id="t1"></text>
    <rect x="168" y="135" width="24" height="60" class="rbody"/><text x="200" y="170" class="val" id="t2"></text>
    <circle cx="180" cy="120" r="5" fill="currentColor"/><line x1="180" y1="120" x2="270" y2="120" class="wire"/><line x1="180" y1="215" x2="270" y2="215" class="wire"/>
    <g transform="translate(270,120)"><rect x="0" y="-26" width="80" height="52" rx="8" class="meter"/><text x="40" y="8" text-anchor="middle" class="mv" id="vo"></text></g>
    <line x1="310" y1="146" x2="310" y2="215" class="wire"/><text x="200" y="40" class="lab">R1</text><text x="200" y="130" class="lab">R2</text>
  </svg></div>
  <div class="readout" id="out"></div>
  <div class="ctrl">
    <label>Điện áp vào <b id="vv"></b><input type="range" id="v" min="1" max="30" step="0.5" value="${st.v}"></label>
    <label>R1 (trên)<select id="r1">${opts(list, st.r1, fmtOhm)}</select></label>
    <label>R2 (dưới)<select id="r2">${opts(list, st.r2, fmtOhm)}</select></label>
  </div>
  <p class="hint">Vout = Vin × R2 ÷ (R1 + R2). Dùng để hạ điện áp đo (vd đưa 12V về mức vi điều khiển đọc được), không dùng để cấp nguồn cho tải vì điện áp sẽ sụt khi có tải.</p>`;
  const $ = (s) => el.querySelector(s);
  const render = () => {
    const vo = (st.v * st.r2) / (st.r1 + st.r2), I = st.v / (st.r1 + st.r2);
    $('#vv').textContent = fmt(st.v, 'V', 1); $('#tv').textContent = fmt(st.v, 'V', 1);
    $('#t1').textContent = fmtOhm(st.r1); $('#t2').textContent = fmtOhm(st.r2);
    $('#vo').textContent = fmt(vo, 'V');
    $('#out').innerHTML = `<div class="big">Vout = ${fmt(vo, 'V')}</div><div>Dòng qua cầu: ${fmt(I, 'A')}</div><div class="muted">Tỉ lệ ${(100 * st.r2 / (st.r1 + st.r2)).toFixed(1).replace('.', ',')}% điện áp vào</div>`;
  };
  $('#v').oninput = (e) => { st.v = +e.target.value; render(); };
  $('#r1').onchange = (e) => { st.r1 = +e.target.value; render(); };
  $('#r2').onchange = (e) => { st.r2 = +e.target.value; render(); };
  render();
  return flowLoop(() => (st.v / (st.r1 + st.r2)) * 1e5, () => [$('#f')]);
}

// ===================== 4. Transistor lái relay =====================
function simRelay(el) {
  const st = { in: false, diode: true, spike: 0 };
  el.innerHTML = `
  <div class="sim-svg"><svg viewBox="0 0 380 260" class="circ">
    <!-- nguồn 5V phía trên -->
    <line x1="150" y1="20" x2="300" y2="20" class="wire"/><text x="150" y="14" class="lab">+5V</text>
    <line x1="190" y1="20" x2="190" y2="50" class="wire"/>
    <rect id="coil" x="175" y="50" width="30" height="50" class="coil"/><text x="150" y="80" class="lab">K1</text>
    <g id="dio"><line x1="190" y1="38" x2="240" y2="38" class="wire"/><line x1="240" y1="38" x2="240" y2="58" class="wire"/>
      <path d="M228,82 L252,82 L240,62 Z" class="dbody"/><line x1="228" y1="62" x2="252" y2="62" class="wire"/>
      <line x1="240" y1="82" x2="240" y2="112" class="wire"/><line x1="240" y1="112" x2="190" y2="112" class="wire"/><text x="256" y="76" class="lab">D1</text></g>
    <line x1="190" y1="100" x2="190" y2="140" class="wire"/>
    <!-- transistor -->
    <g transform="translate(190,170)" id="q"><circle r="28" class="tbody"/><line x1="-12" y1="-16" x2="-12" y2="16" stroke-width="5" class="wire"/>
      <path d="M-12,-8 L0,-30" class="wire"/><path d="M-12,8 L0,30" class="wire"/><text x="12" y="4" class="lab">Q1</text></g>
    <line x1="190" y1="200" x2="190" y2="240" class="wire"/><line x1="120" y1="240" x2="260" y2="240" class="wire"/><text x="230" y="256" class="lab">GND</text>
    <!-- vào -->
    <line x1="30" y1="170" x2="70" y2="170" class="wire"/><rect x="70" y="160" width="40" height="20" class="rbody"/><text x="76" y="154" class="lab">R1 1k</text>
    <line x1="110" y1="170" x2="178" y2="170" class="wire"/><circle id="inp" cx="26" cy="170" r="8" class="inbtn"/><text x="10" y="200" class="lab" id="inl">IN</text>
    <path id="fb" d="M30,170 L178,170 L190,200 L190,240" class="flow fsm"/>
    <path id="fc" d="M190,20 L190,140 L190,240" class="flow"/>
    <!-- tiếp điểm -->
    <line x1="215" y1="75" x2="300" y2="75" class="link"/>
    <line x1="300" y1="140" x2="300" y2="120" class="wire"/><line id="arm" x1="300" y1="120" x2="330" y2="96" class="wire"/>
    <line x1="340" y1="96" x2="360" y2="96" class="wire"/><circle cx="340" cy="96" r="3" fill="currentColor"/><text x="336" y="88" class="lab">NO</text>
    <line x1="300" y1="140" x2="300" y2="160" class="wire"/><text x="306" y="138" class="lab">COM</text>
    <g transform="translate(330,200)"><circle id="lamp" r="18" class="lamp"/><path d="M-12,-12 L12,12 M12,-12 L-12,12" class="wire"/></g>
    <line x1="360" y1="96" x2="360" y2="182" class="wire"/><line x1="300" y1="160" x2="300" y2="230" class="wire"/><line x1="300" y1="230" x2="330" y2="230" class="wire"/><line x1="330" y1="218" x2="330" y2="230" class="wire"/>
    <line x1="348" y1="200" x2="360" y2="200" class="wire"/><line x1="360" y1="182" x2="360" y2="200" class="wire"/><text x="296" y="252" class="lab">Tải 24V</text>
    <g id="zap" opacity="0"><path d="M150,140 L175,150 L160,158 L190,172" stroke="#ff3b3b" stroke-width="4" fill="none"/><circle cx="190" cy="170" r="34" fill="none" stroke="#ff3b3b" stroke-width="3"/></g>
  </svg></div>
  <div class="readout" id="out"></div>
  <div class="ctrl"><div class="row"><button class="btn" id="tin">Bật tín hiệu IN</button><button class="btn ghost" id="tdi">Bỏ diode D1</button></div></div>
  <p class="hint">Dòng nhỏ vào cực B (khoảng 4 mA) làm transistor dẫn, cho dòng lớn (khoảng 70 mA) chạy qua cuộn relay. Khi ngắt, cuộn dây sinh xung điện áp ngược; diode D1 mắc ngược song song cuộn để dập xung, bảo vệ transistor.</p>`;
  const $ = (s) => el.querySelector(s);
  const render = () => {
    const on = st.in;
    $('#coil').classList.toggle('on', on); $('#q').classList.toggle('on', on); $('#inp').classList.toggle('on', on);
    $('#lamp').classList.toggle('on', on);
    $('#arm').setAttribute('x2', on ? 340 : 330); $('#arm').setAttribute('y2', on ? 96 : 104);
    $('#dio').style.opacity = st.diode ? 1 : 0.12;
    $('#tin').textContent = on ? 'Tắt tín hiệu IN' : 'Bật tín hiệu IN';
    $('#tdi').textContent = st.diode ? 'Bỏ diode D1' : 'Lắp lại diode D1';
    $('#fb').style.opacity = on ? 1 : 0; $('#fc').style.opacity = on ? 1 : 0;
    let msg = on
      ? '<div class="ok">IN = 5V: I<sub>B</sub> ≈ (5 − 0,7) ÷ 1kΩ ≈ 4,3 mA → Q1 dẫn → cuộn K1 hút (≈ 70 mA) → COM nối NO, tải 24V chạy.</div>'
      : '<div>IN = 0V: Q1 ngắt, cuộn K1 nhả, COM về NC, tải tắt.</div>';
    if (st.spike > 0) msg += st.diode ? '<div class="ok">Vừa ngắt: D1 dập xung ngược, Q1 an toàn.</div>' : '<div class="bad">Vừa ngắt mà KHÔNG có diode: xung ngược hàng trăm volt đánh vào Q1, dễ làm chết transistor!</div>';
    $('#out').innerHTML = msg;
  };
  let zapT = null;
  $('#tin').onclick = $('#inp').onclick = () => {
    st.in = !st.in;
    st.spike = st.in ? 0 : 1;
    if (!st.in && !st.diode) { $('#zap').setAttribute('opacity', 1); clearTimeout(zapT); zapT = setTimeout(() => $('#zap').setAttribute('opacity', 0), 900); }
    render();
  };
  $('#tdi').onclick = () => { st.diode = !st.diode; st.spike = 0; render(); };
  render();
  return flowLoop(() => (st.in ? 60 : 0), () => [$('#fb'), $('#fc')]);
}

const num = (v, d = 2) => Number(v.toFixed(d)).toString().replace('.', ',');
// chạy hàm mỗi khung hình với dt (giây); trả hàm dừng
function frameLoop(fn) {
  let alive = true, last = performance.now();
  const tick = (now) => { if (!alive) return; const dt = Math.min(0.1, (now - last) / 1000); last = now; fn(dt); requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  return () => (alive = false);
}
const fmtF = (f) => (f >= 1000 ? `${num(f / 1000, 2)} kHz` : f >= 10 ? `${num(f, 0)} Hz` : `${num(f, 2)} Hz`);
const fmtT = (t) => (t >= 1 ? `${num(t, 2)} giây` : `${num(t * 1000, 0)} ms`);
const capLabel = (c) => (c >= 1e-6 ? `${String(+(c * 1e6).toFixed(1)).replace('.', ',')}µF` : `${Math.round(c * 1e9)}nF`);

// ===================== 5. LED hào quang (555 + CD4017) =====================
function simChase(el) {
  const st = { vr: 47000, c: 2.2e-6, rst: true, k: 0, acc: 0, clk: 0 };
  const cx = 265, cy = 125, R = 80;
  const ledXY = (i) => [cx + R * Math.sin((i * Math.PI) / 5), cy - R * Math.cos((i * Math.PI) / 5)];
  el.innerHTML = `
  <div class="sim-svg"><svg viewBox="0 0 360 250" class="circ">
    <rect x="14" y="92" width="62" height="56" rx="6" class="tbody"/><text x="45" y="118" text-anchor="middle">555</text><text x="45" y="136" text-anchor="middle" class="lab">U1</text>
    <rect x="104" y="84" width="64" height="72" rx="6" class="tbody"/><text x="136" y="114" text-anchor="middle">4017</text><text x="136" y="132" text-anchor="middle" class="lab">U2</text>
    <line x1="76" y1="120" x2="104" y2="120" class="wire"/><circle id="clk" cx="90" cy="120" r="6" fill="#f2b705" opacity="0"/>
    <text x="90" y="110" text-anchor="middle" class="lab">CLK</text>
    <text x="45" y="84" text-anchor="middle" class="lab">VR1 + C1</text>
    <g id="rstg"><line x1="136" y1="156" x2="136" y2="186" class="wire"/><text x="142" y="176" class="lab">RST</text><text id="rstt" x="136" y="204" text-anchor="middle" class="lab"></text></g>
    <circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="var(--line)" stroke-dasharray="3 6"/>
    ${Array.from({ length: 10 }, (_, i) => { const [x, y] = ledXY(i); return `<g><circle id="g${i}" cx="${x}" cy="${y}" r="20" fill="#3f7bff" opacity="0" style="filter:blur(6px)"/><circle id="l${i}" cx="${x}" cy="${y}" r="11" fill="#1c2b4d" stroke="#6b8fd6" stroke-width="2"/><text x="${x}" y="${y + 4}" text-anchor="middle" style="font-size:10px;fill:#cfe0ff">Q${i}</text></g>`; }).join('')}
    <text x="${cx}" y="${cy + 4}" text-anchor="middle" class="val" id="lap"></text>
  </svg></div>
  <div class="readout" id="out"></div>
  <div class="ctrl">
    <label>Biến trở VR1 (tốc độ) <b id="vrv"></b><input type="range" id="vr" min="0" max="100" step="1" value="47"></label>
    <label>Tụ C1<select id="c">${opts([1e-6, 2.2e-6, 4.7e-6, 10e-6], st.c, capLabel)}</select></label>
    <div class="row"><button class="btn ghost" id="trst">Tháo dây RST khỏi GND</button></div>
  </div>
  <p class="hint">555 phát xung vuông ra chân 3. Mỗi xung vào CLK (chân 14), CD4017 chuyển mức cao sang ngõ kế tiếp Q0 → Q9 rồi quay lại Q0, nên 10 LED xếp vòng sáng nối đuôi nhau. f ≈ 1,44 ÷ ((R1 + 2·VR1) × C1), với R1 = 1kΩ.</p>`;
  const $ = (q) => el.querySelector(q);
  const vrOf = (pos) => Math.max(1000, pos * 1000);
  const freq = () => 1.44 / ((1000 + 2 * st.vr) * st.c);
  const render = () => {
    const f = freq();
    $('#vrv').textContent = fmtOhm(st.vr);
    $('#rstt').textContent = st.rst ? 'nối GND' : 'để hở!';
    $('#trst').textContent = st.rst ? 'Tháo dây RST khỏi GND' : 'Nối lại RST về GND';
    $('#lap').textContent = st.rst ? `${fmtT(10 / f)}/vòng` : 'đứng yên';
    let msg = `<div>Xung 555: <b>${fmtF(f)}</b> → mỗi LED sáng ${fmtT(1 / f)}, quay hết vòng 10 LED mất <b>${fmtT(10 / f)}</b>.</div>`;
    if (!st.rst) msg += '<div class="bad">RST (chân 15) để hở thì bị nhiễu kéo lên mức cao: CD4017 bị xóa liên tục, chỉ Q0 sáng. Lỗi hay gặp khi hàn sót chân 15.</div>';
    else if (f > 25) msg += '<div class="bad">Nhanh quá (trên 25 lần/giây): mắt không kịp thấy chạy, cả vòng sáng mờ. Vặn VR1 lớn lên hoặc dùng tụ C1 lớn hơn.</div>';
    else if (f < 1) msg += '<div>Chậm: mỗi giây chưa tới 1 bước. Vặn VR1 nhỏ lại để quay nhanh hơn.</div>';
    else msg += '<div class="ok">Vòng LED chạy rõ. Vặn VR1 để chỉnh tốc độ.</div>';
    $('#out').innerHTML = msg;
  };
  $('#vr').oninput = (e) => { st.vr = vrOf(+e.target.value); render(); };
  $('#c').onchange = (e) => { st.c = +e.target.value; render(); };
  $('#trst').onclick = () => { st.rst = !st.rst; render(); };
  render();
  return frameLoop((dt) => {
    const f = freq();
    st.acc += dt * f;
    const steps = Math.floor(st.acc); st.acc -= steps;
    if (steps) { st.k = (st.k + steps) % 10; st.clk = 0.12; }
    st.clk = Math.max(0, st.clk - dt);
    $('#clk').setAttribute('opacity', st.clk > 0 ? 1 : 0.15);
    const blur = st.rst && f > 25;
    for (let i = 0; i < 10; i++) {
      const on = !st.rst ? i === 0 : blur ? true : i === st.k;
      const lvl = blur ? 0.35 : on ? 1 : 0;
      $('#l' + i).setAttribute('fill', lvl ? `rgba(90,150,255,${0.35 + 0.65 * lvl})` : '#1c2b4d');
      $('#g' + i).setAttribute('opacity', lvl * 0.9);
    }
  });
}

// ===================== 6. Khuếch đại âm thanh LM386 =====================
function simAmp(el) {
  const st = { vs: 9, vin: 0.05, vol: 0.5, c2: false, snd: null };
  el.innerHTML = `
  <div class="sim-svg"><svg viewBox="0 0 360 250" class="circ">
    <text x="10" y="18" class="lab">Vào</text>
    <path d="M10,40 q8,-14 16,0 t16,0" class="wire" stroke="#38c7ff"/>
    <line x1="46" y1="40" x2="70" y2="40" class="wire"/><rect x="70" y="30" width="40" height="20" class="rbody"/><text x="90" y="24" text-anchor="middle" class="lab">VR1</text>
    <line x1="110" y1="40" x2="150" y2="40" class="wire"/>
    <path d="M150,14 L150,66 L206,40 Z" class="tbody"/><text x="168" y="44" class="lab">LM386</text>
    <text id="gtxt" x="176" y="82" text-anchor="middle" class="val"></text>
    <line x1="206" y1="40" x2="240" y2="40" class="wire"/><text x="232" y="30" class="lab">C4</text>
    <g transform="translate(262,40)"><rect x="-12" y="-10" width="10" height="20" class="tbody"/><path d="M-2,-10 L14,-24 L14,24 L-2,10" class="tbody"/>
      <g id="sw"><path d="M22,-10 q6,10 0,20" class="wire" stroke-width="2"/><path d="M30,-18 q11,18 0,36" class="wire" stroke-width="2"/></g></g>
    <text x="300" y="44" class="lab">8Ω</text>
    <rect x="10" y="96" width="340" height="140" rx="8" class="meter"/>
    ${[126, 166, 206].map((y) => `<line x1="10" y1="${y}" x2="350" y2="${y}" stroke="#2c3a33" stroke-width="1"/>`).join('')}
    <line x1="10" y1="${166 - 55}" x2="350" y2="${166 - 55}" stroke="#ff5b5b" stroke-width="1" stroke-dasharray="4 4"/>
    <line x1="10" y1="${166 + 55}" x2="350" y2="${166 + 55}" stroke="#ff5b5b" stroke-width="1" stroke-dasharray="4 4"/>
    <text x="346" y="${166 - 59}" text-anchor="end" style="font-size:10px;fill:#ff8a8a">ngưỡng méo</text>
    <path id="win" d="" fill="none" stroke="#38c7ff" stroke-width="2"/>
    <path id="wout" d="" fill="none" stroke="#f2b705" stroke-width="2.5"/>
    <text x="16" y="112" style="font-size:10px;fill:#38c7ff">xanh: tín hiệu vào</text><text x="16" y="230" style="font-size:10px;fill:#f2b705">vàng: ra loa</text>
  </svg></div>
  <div class="readout" id="out"></div>
  <div class="ctrl">
    <label>Tín hiệu vào<select id="vin">${opts([0.01, 0.05, 0.1, 0.3], st.vin, (v) => `${v * 1000} mV ${v === 0.01 ? '(micro)' : v === 0.3 ? '(điện thoại)' : ''}`)}</select></label>
    <label>Âm lượng VR1 <b id="volv"></b><input type="range" id="vol" min="0" max="100" value="50"></label>
    <label>Nguồn<select id="vs">${opts([6, 9, 12], st.vs, (v) => `${v}V`)}</select></label>
    <div class="row"><button class="btn ghost" id="tc2">Lắp tụ C2 (chân 1–8)</button><button class="btn" id="play">Nghe thử</button></div>
  </div>
  <p class="hint">LM386 để hở chân 1 và 8 thì khuếch đại 20 lần; lắp tụ 10µF giữa hai chân này thì lên 200 lần. Tín hiệu ra không thể vượt quá khoảng một nửa điện áp nguồn; vượt là bị xén đỉnh, loa nghe rè.</p>`;
  const $ = (q) => el.querySelector(q);
  const calc = () => {
    const G = st.c2 ? 200 : 20;
    const vmax = st.vs / 2 - 1.2;
    const vout = st.vin * st.vol * G;
    const vo = Math.min(vout, vmax);
    const p = ((vo / Math.SQRT2) ** 2) / 8;
    return { G, vmax, vout, vo, p, clip: vout > vmax };
  };
  const render = () => {
    const r = calc();
    $('#volv').textContent = `${Math.round(st.vol * 100)}%`;
    $('#gtxt').textContent = `× ${r.G}`;
    $('#tc2').textContent = st.c2 ? 'Bỏ tụ C2 (về ×20)' : 'Lắp tụ C2 (chân 1–8)';
    $('#play').textContent = st.snd ? 'Tắt tiếng' : 'Nghe thử';
    // vẽ sóng: 2 chu kỳ trên 340px; 55px = ngưỡng méo
    let di = '', dout = '';
    const ain = Math.min(55, (st.vin / 0.3) * 40 + 4);
    const aout = (r.vout / r.vmax) * 55;
    for (let x = 0; x <= 340; x += 4) {
      const ph = (x / 170) * Math.PI * 2;
      const yi = 166 - ain * Math.sin(ph);
      const yo = 166 - Math.max(-55, Math.min(55, aout * Math.sin(ph)));
      di += `${x ? 'L' : 'M'}${10 + x},${yi.toFixed(1)}`; dout += `${x ? 'L' : 'M'}${10 + x},${yo.toFixed(1)}`;
    }
    $('#win').setAttribute('d', di); $('#wout').setAttribute('d', dout);
    $('#wout').setAttribute('stroke', r.clip ? '#ff5b5b' : '#f2b705');
    $('#sw').style.opacity = Math.min(1, 0.15 + r.vo / r.vmax);
    let msg = `<div>Hệ số khuếch đại <b>${r.G}</b> × âm lượng ${Math.round(st.vol * 100)}% → ra loa đỉnh <b>${num(r.vo, 2)} V</b>, công suất khoảng <b>${r.p >= 1 ? num(r.p, 2) + ' W' : num(r.p * 1000, 0) + ' mW'}</b>.</div>`;
    msg += r.clip
      ? `<div class="bad">Méo: cần ${num(r.vout, 1)} V nhưng nguồn ${st.vs}V chỉ cho tối đa khoảng ${num(r.vmax, 1)} V. Đỉnh sóng bị xén, loa rè. Giảm âm lượng${st.c2 ? ', bỏ tụ C2' : ''} hoặc tăng nguồn.</div>`
      : r.vo < 0.05 ? '<div>Tiếng rất nhỏ. Tăng âm lượng hoặc lắp tụ C2 để khuếch đại 200 lần (hợp với micro).</div>'
      : '<div class="ok">Tiếng sạch, chưa méo.</div>';
    $('#out').innerHTML = msg;
    if (st.snd) st.snd.set(r.vout / r.vmax);
  };
  $('#vin').onchange = (e) => { st.vin = +e.target.value; render(); };
  $('#vol').oninput = (e) => { st.vol = +e.target.value / 100; render(); };
  $('#vs').onchange = (e) => { st.vs = +e.target.value; render(); };
  $('#tc2').onclick = () => { st.c2 = !st.c2; render(); };
  $('#play').onclick = () => { if (st.snd) { st.snd.stop(); st.snd = null; } else st.snd = tone(); render(); };
  render();
  return () => { if (st.snd) st.snd.stop(); };
}

// ===================== 7. Còi hú 2 IC 555 =====================
function simSiren(el) {
  const st = { r2: 68000, r4: 68000, snd: null, t: 0 };
  const f1 = () => 1.44 / ((10000 + 2 * st.r2) * 10e-6);
  const f2 = () => 1.44 / ((1000 + 2 * st.r4) * 10e-9);
  el.innerHTML = `
  <div class="sim-svg"><svg viewBox="0 0 360 240" class="circ">
    <rect x="14" y="14" width="70" height="44" rx="6" class="tbody"/><text x="49" y="34" text-anchor="middle">U1 555</text><text x="49" y="50" text-anchor="middle" class="lab">chậm</text>
    <line x1="84" y1="36" x2="140" y2="36" class="wire"/><text x="112" y="28" text-anchor="middle" class="lab">R5 → chân 5</text>
    <rect x="140" y="14" width="70" height="44" rx="6" class="tbody"/><text x="175" y="34" text-anchor="middle">U2 555</text><text x="175" y="50" text-anchor="middle" class="lab">tạo tiếng</text>
    <line x1="210" y1="36" x2="262" y2="36" class="wire"/>
    <g transform="translate(276,36)"><rect x="-12" y="-10" width="10" height="20" class="tbody"/><path d="M-2,-10 L14,-24 L14,24 L-2,10" class="tbody"/>
      <g id="sw"><path d="M22,-10 q6,10 0,20" class="wire" stroke-width="2"/><path d="M30,-18 q11,18 0,36" class="wire" stroke-width="2"/></g></g>
    <circle id="led" cx="49" cy="74" r="6" fill="#401010" stroke="#a33"/>
    <rect x="10" y="92" width="340" height="140" rx="8" class="meter"/>
    <text x="16" y="108" style="font-size:10px;fill:#9fb">Tần số tiếng theo thời gian (4 giây)</text>
    <path id="curve" d="" fill="none" stroke="#f2b705" stroke-width="2.5"/>
    <line id="cur" x1="10" y1="96" x2="10" y2="228" stroke="#38c7ff" stroke-width="2"/>
    <text id="hi" x="346" y="122" text-anchor="end" style="font-size:10px;fill:#f2b705"></text>
    <text id="lo" x="346" y="226" text-anchor="end" style="font-size:10px;fill:#f2b705"></text>
  </svg></div>
  <div class="readout" id="out"></div>
  <div class="ctrl">
    <label>R2 của U1 (nhịp hú)<select id="r2">${opts([22000, 47000, 68000, 100000, 150000], st.r2, fmtOhm)}</select></label>
    <label>R4 của U2 (độ cao tiếng)<select id="r4">${opts([22000, 33000, 47000, 68000, 100000, 150000], st.r4, fmtOhm)}</select></label>
    <div class="row"><button class="btn" id="play">Nghe thử</button></div>
  </div>
  <p class="hint">U1 chạy chậm (C1 = 10µF), U2 chạy nhanh (C2 = 10nF) nên phát ra tiếng. Điện áp ra của U1 đưa vào chân 5 (CTRL) của U2 làm đổi ngưỡng so sánh, nên tần số tiếng của U2 bị kéo lên rồi hạ xuống theo nhịp U1.</p>`;
  const $ = (q) => el.querySelector(q);
  const band = () => { const f = f2(); return [f * 0.7, f * 1.35]; };
  const render = () => {
    const a = f1(), [lo, hi] = band();
    let d = '';
    for (let x = 0; x <= 340; x += 2) {
      const t = (x / 340) * 4; const ph = (t * a) % 1; const tri = ph < 0.5 ? ph * 2 : 2 - ph * 2;
      d += `${x ? 'L' : 'M'}${10 + x},${(220 - tri * 96).toFixed(1)}`;
    }
    $('#curve').setAttribute('d', d);
    $('#hi').textContent = fmtF(hi); $('#lo').textContent = fmtF(lo);
    $('#play').textContent = st.snd ? 'Tắt tiếng' : 'Nghe thử';
    let msg = `<div>U1: <b>${fmtF(a)}</b> → mỗi lần hú lên xuống mất <b>${fmtT(1 / a)}</b>.</div><div>U2: tiếng quanh <b>${fmtF(f2())}</b>, quét từ ${fmtF(lo)} đến ${fmtF(hi)}.</div>`;
    if (f2() > 4000) msg += '<div class="bad">Tiếng quá cao, chói tai. Tăng R4.</div>';
    else if (f2() < 400) msg += '<div>Tiếng trầm, giống còi tàu. Giảm R4 để tiếng cao hơn.</div>';
    $('#out').innerHTML = msg;
    if (st.snd) st.snd.set({ fLow: lo, fHigh: hi, rate: a });
  };
  $('#r2').onchange = (e) => { st.r2 = +e.target.value; render(); };
  $('#r4').onchange = (e) => { st.r4 = +e.target.value; render(); };
  $('#play').onclick = () => { if (st.snd) { st.snd.stop(); st.snd = null; } else { const [lo, hi] = band(); st.snd = siren({ fLow: lo, fHigh: hi, rate: f1() }); } render(); };
  render();
  const stop = frameLoop((dt) => {
    st.t = (st.t + dt) % 4;
    const x = 10 + (st.t / 4) * 340;
    $('#cur').setAttribute('x1', x); $('#cur').setAttribute('x2', x);
    const on = ((st.t * f1()) % 1) < 0.5;
    $('#led').setAttribute('fill', on ? '#ff3030' : '#401010');
    $('#sw').style.opacity = st.snd ? 0.4 + 0.6 * Math.abs(Math.sin(st.t * 20)) : 0.25;
  });
  return () => { stop(); if (st.snd) st.snd.stop(); };
}

// ===================== 8. Đa hài 2 transistor =====================
function simAstable(el) {
  const st = { r: 47000, c: 10e-6, vs: 9, acc: 0, side: 0 };
  const tr = (x, id, lab) => `<g transform="translate(${x},178)" id="${id}"><circle r="22" class="tbody"/><line x1="-8" y1="-12" x2="-8" y2="12" stroke-width="4" class="wire"/>
      <path d="M-8,-6 L6,-22" class="wire"/><path d="M-8,6 L6,22" class="wire"/><text x="${x < 180 ? -46 : 28}" y="4" class="lab">${lab}</text></g>`;
  const led = (x, id, lab) => `<g transform="translate(${x},88)"><circle id="${id}g" r="22" fill="${id === 'a' ? '#ff3030' : '#22dd55'}" opacity="0" style="filter:blur(6px)"/>
      <path d="M-11,-10 L11,-10 L0,8 Z" id="${id}b" fill="var(--card)" stroke="var(--tx)" stroke-width="2"/><line x1="-11" y1="8" x2="11" y2="8" class="wire"/><text x="${x < 180 ? -44 : 18}" y="4" class="lab">${lab}</text></g>`;
  el.innerHTML = `
  <div class="sim-svg"><svg viewBox="0 0 360 240" class="circ">
    <line x1="40" y1="18" x2="330" y2="18" class="wire"/><text x="40" y="12" class="lab">+9V</text>
    <line x1="80" y1="18" x2="80" y2="40" class="wire"/><rect x="72" y="40" width="16" height="26" class="rbody"/><text x="58" y="58" class="lab" text-anchor="end">R1</text>
    <line x1="80" y1="66" x2="80" y2="78" class="wire"/>${led(80, 'a', 'LED1')}<line x1="80" y1="96" x2="80" y2="132" class="wire"/>
    <line x1="280" y1="18" x2="280" y2="40" class="wire"/><rect x="272" y="40" width="16" height="26" class="rbody"/><text x="296" y="58" class="lab">R4</text>
    <line x1="280" y1="66" x2="280" y2="78" class="wire"/>${led(280, 'b', 'LED2')}<line x1="280" y1="96" x2="280" y2="132" class="wire"/>
    <line x1="80" y1="132" x2="86" y2="156" class="wire"/><line x1="280" y1="132" x2="274" y2="156" class="wire"/>
    <line x1="160" y1="18" x2="160" y2="44" class="wire"/><rect x="152" y="44" width="16" height="26" class="rbody"/><text x="146" y="62" class="lab" text-anchor="end">R3</text>
    <line x1="200" y1="18" x2="200" y2="44" class="wire"/><rect x="192" y="44" width="16" height="26" class="rbody"/><text x="214" y="62" class="lab">R2</text>
    <line x1="160" y1="70" x2="160" y2="178" class="wire"/><line x1="160" y1="178" x2="72" y2="178" class="wire"/>
    <line x1="200" y1="70" x2="200" y2="178" class="wire"/><line x1="200" y1="178" x2="288" y2="178" class="wire"/>
    <line x1="80" y1="120" x2="120" y2="120" class="wire"/><line x1="120" y1="110" x2="120" y2="130" class="wire"/><line x1="128" y1="110" x2="128" y2="130" class="wire"/><text x="124" y="104" text-anchor="middle" class="lab">C1</text>
    <path d="M128,120 L230,120 L230,150 L200,150" class="wire"/>
    <line x1="280" y1="120" x2="240" y2="120" class="wire" style="display:none"/>
    <line x1="280" y1="108" x2="246" y2="108" class="wire"/><line x1="246" y1="98" x2="246" y2="118" class="wire"/><line x1="238" y1="98" x2="238" y2="118" class="wire"/><text x="242" y="92" text-anchor="middle" class="lab">C2</text>
    <path d="M238,108 L140,108 L140,160 L160,160" class="wire"/>
    ${tr(80, 'q1', 'Q1')}${tr(280, 'q2', 'Q2')}
    <line x1="86" y1="200" x2="86" y2="226" class="wire"/><line x1="274" y1="200" x2="274" y2="226" class="wire"/><line x1="40" y1="226" x2="330" y2="226" class="wire"/><text x="300" y="238" class="lab">GND</text>
    <rect x="150" y="196" width="60" height="10" fill="none" stroke="var(--line)"/><rect id="bar" x="150" y="196" width="0" height="10" fill="#38c7ff"/><text x="180" y="220" text-anchor="middle" class="lab" id="bart">tụ nạp</text>
  </svg></div>
  <div class="readout" id="out"></div>
  <div class="ctrl">
    <label>R2 = R3<select id="r">${opts(E12_RANGE(10000, 220000), st.r, fmtOhm)}</select></label>
    <label>C1 = C2<select id="c">${opts([1e-6, 4.7e-6, 10e-6, 22e-6, 47e-6, 100e-6], st.c, capLabel)}</select></label>
  </div>
  <p class="hint">Transistor nào đang dẫn thì LED của nó sáng. Tụ nối chéo giữ transistor bên kia tắt cho tới khi tụ nạp đủ qua điện trở cực B (R2 hoặc R3), lúc đó hai bên đổi vai. Mỗi LED sáng khoảng 0,7 × R × C.</p>`;
  const $ = (q) => el.querySelector(q);
  const half = () => 0.693 * st.r * st.c;
  const render = () => {
    const h = half();
    let msg = `<div>Mỗi LED sáng khoảng <b>${fmtT(h)}</b>, một chu kỳ ${fmtT(2 * h)} (${fmtF(1 / (2 * h))}).</div>`;
    msg += h < 0.03 ? '<div class="bad">Nháy nhanh quá: mắt thấy hai LED cùng sáng mờ. Tăng R hoặc C.</div>'
      : h > 3 ? '<div>Nháy rất chậm. Giảm R hoặc C để nháy nhanh hơn.</div>'
      : '<div class="ok">Hai LED nháy luân phiên rõ ràng.</div>';
    $('#out').innerHTML = msg;
  };
  $('#r').onchange = (e) => { st.r = +e.target.value; render(); };
  $('#c').onchange = (e) => { st.c = +e.target.value; render(); };
  render();
  return frameLoop((dt) => {
    const h = half();
    st.acc += dt;
    if (st.acc >= h) { st.side = 1 - st.side; st.acc = h < 0.03 ? 0 : st.acc - h; }
    const fast = h < 0.03;
    const A = fast ? 0.5 : st.side === 0 ? 1 : 0, B = fast ? 0.5 : 1 - A;
    $('#ag').setAttribute('opacity', A * 0.9); $('#bg').setAttribute('opacity', B * 0.9);
    $('#ab').setAttribute('fill', A > 0.6 ? '#ff3030' : A ? '#a33' : 'var(--card)');
    $('#bb').setAttribute('fill', B > 0.6 ? '#22dd55' : B ? '#2a8' : 'var(--card)');
    $('#q1').classList.toggle('on', A > 0.6); $('#q2').classList.toggle('on', B > 0.6);
    const k = fast ? 0.5 : Math.min(1, st.acc / h);
    $('#bar').setAttribute('width', (60 * k).toFixed(1));
    $('#bart').textContent = fast ? 'tụ nạp' : `${st.side === 0 ? 'C1 nạp qua R2' : 'C2 nạp qua R3'}`;
  });
}

export function mountSim(id, el) {
  return ({ led: simLED, mau: simColor, 'phan-ap': simDivider, relay: simRelay, 'hao-quang': simChase, ampli: simAmp, 'coi-hu': simSiren, 'da-hai': simAstable, 'plc-chiet-rot': simPLCBottle, 'plc-lap-trinh': simPLCEditor }[id] || simLED)(el);
}
