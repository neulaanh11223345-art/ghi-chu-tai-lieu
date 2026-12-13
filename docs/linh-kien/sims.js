// Mô phỏng trực quan: LED + điện trở, mã màu, phân áp, transistor lái relay.
import { BAND_COLORS, MULT, TOL, E12, fmt, fmtOhm, ohmToBands4 } from './util.js';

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

export function mountSim(id, el) {
  return ({ led: simLED, mau: simColor, 'phan-ap': simDivider, relay: simRelay }[id] || simLED)(el);
}
