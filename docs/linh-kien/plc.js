// Mô phỏng PLC: dây chuyền chiết rót chai.
// Sơ đồ thang (LAD) vẽ ở dưới chính là chương trình được quét: mỗi chu kỳ quét
// đọc ngõ vào từ máy, chạy 7 network theo thứ tự, rồi máy chạy theo ngõ ra.

export const num = (v, d = 1) => Number(v.toFixed(d)).toString().replace('.', ',');

// ---------- Bảng tag: số thẻ nối sơ đồ thang với máy ----------
export const TAGS = {
  'I0.0': { n: 1, name: 'Nut_Start', vi: 'Nút START (thường hở)' },
  'I0.1': { n: 2, name: 'Nut_Stop', vi: 'Nút STOP (thường hở, dùng tiếp điểm thường đóng trong chương trình)' },
  'I0.2': { n: 3, name: 'CB_Chai', vi: 'Cảm biến quang: có chai dưới vòi rót' },
  'I0.3': { n: 4, name: 'Nut_Reset', vi: 'Nút RESET: xóa bộ đếm C1' },
  'M0.0': { n: 5, name: 'He_thong_chay', vi: 'Bit nhớ: hệ thống đang chạy (tự giữ)' },
  'M0.1': { n: 6, name: 'Dang_rot', vi: 'Bit nhớ: đang rót chai' },
  'Q0.0': { n: 7, name: 'Bang_tai', vi: 'Ngõ ra: động cơ băng tải' },
  'Q0.1': { n: 8, name: 'Van_rot', vi: 'Ngõ ra: van điện từ rót nước' },
  'Q0.2': { n: 9, name: 'Den_xong', vi: 'Ngõ ra: đèn báo xong mẻ' },
  T1: { n: 10, name: 'T1', vi: 'Bộ định thời TON: thời gian rót 2 giây' },
  C1: { n: 11, name: 'C1', vi: 'Bộ đếm lên CTU: đếm chai đã rót, đặt trước PV = 3' },
};
const tagOf = (sig) => TAGS[sig] || TAGS[sig.split('.')[0]];
const PT = 2; // giây
const PV = 3;

// ---------- Chương trình thang: dữ liệu vừa để vẽ vừa để chạy ----------
// el.t: NO (thường hở), NC (thường đóng), P (sườn lên), coil, TON, CTU
const NETS = [
  {
    title: 'Chạy / dừng hệ thống', desc: 'START tự giữ qua M0.0. STOP hoặc đủ mẻ (C1.Q) thì nhả.', h: 122,
    els: [
      { t: 'NO', sig: 'I0.0', x: 20, y: 44, in: 'r', out: 'a' },
      { t: 'NO', sig: 'M0.0', x: 20, y: 96, in: 'r', out: 'a' },
      { t: 'NC', sig: 'I0.1', x: 104, y: 44, in: 'a', out: 'b' },
      { t: 'NC', sig: 'C1.Q', x: 176, y: 44, in: 'b', out: 'c' },
      { t: 'coil', sig: 'M0.0', x: 290, y: 44, in: 'c' },
    ],
    wires: [['a', 'M70,44 H104'], ['a', 'M70,96 H86 V44'], ['b', 'M154,44 H176'], ['c', 'M226,44 H290']],
  },
  {
    title: 'Băng tải', desc: 'Băng tải chạy khi hệ thống chạy và không rót.', h: 74,
    els: [
      { t: 'NO', sig: 'M0.0', x: 20, y: 44, in: 'r', out: 'a' },
      { t: 'NC', sig: 'M0.1', x: 104, y: 44, in: 'a', out: 'b' },
      { t: 'coil', sig: 'Q0.0', x: 290, y: 44, in: 'b' },
    ],
    wires: [['a', 'M70,44 H104'], ['b', 'M154,44 H290']],
  },
  {
    title: 'Có chai: bắt đầu rót', desc: 'Sườn lên của cảm biến chốt Dang_rot cho tới khi T1 đủ giờ.', h: 126,
    els: [
      { t: 'NO', sig: 'M0.0', x: 20, y: 44, in: 'r', out: 'a' },
      { t: 'P', sig: 'I0.2', mem: 'M10.0', x: 104, y: 44, in: 'a', out: 'b' },
      { t: 'NO', sig: 'M0.1', x: 104, y: 100, in: 'a', out: 'b' },
      { t: 'NC', sig: 'T1.Q', x: 196, y: 44, in: 'b', out: 'c' },
      { t: 'coil', sig: 'M0.1', x: 290, y: 44, in: 'c' },
    ],
    wires: [['a', 'M70,44 H104'], ['a', 'M88,44 V100 H104'], ['b', 'M154,44 H196'], ['b', 'M154,100 H172 V44'], ['c', 'M246,44 H290']],
  },
  {
    title: 'Hẹn giờ rót', desc: 'T1 đếm thời gian rót: 2 giây.', h: 112,
    els: [
      { t: 'NO', sig: 'M0.1', x: 20, y: 44, in: 'r', out: 'a' },
      { t: 'TON', sig: 'T1', x: 120, y: 44, in: 'a', out: 'q' },
    ],
    wires: [['a', 'M70,44 H120'], ['q', 'M220,44 H262']],
    outLabel: { x: 268, y: 48, text: 'T1.Q' },
  },
  {
    title: 'Mở van rót', desc: 'Van mở trong lúc Dang_rot = 1.', h: 74,
    els: [
      { t: 'NO', sig: 'M0.1', x: 20, y: 44, in: 'r', out: 'a' },
      { t: 'coil', sig: 'Q0.1', x: 290, y: 44, in: 'a' },
    ],
    wires: [['a', 'M70,44 H290']],
  },
  {
    title: 'Đếm chai', desc: 'Mỗi xung T1.Q cộng 1 vào C1. Nút RESET xóa về 0.', h: 140,
    els: [
      { t: 'NO', sig: 'T1.Q', x: 20, y: 44, in: 'r', out: 'a' },
      { t: 'NO', sig: 'I0.3', x: 20, y: 90, in: 'r', out: 'rs' },
      { t: 'CTU', sig: 'C1', x: 130, y: 44, in: 'a', rin: 'rs', out: 'q' },
    ],
    wires: [['a', 'M70,44 H130'], ['rs', 'M70,90 H130'], ['q', 'M230,44 H266']],
    outLabel: { x: 272, y: 48, text: 'C1.Q' },
  },
  {
    title: 'Đèn xong mẻ', desc: 'Đèn sáng khi C1 đạt giá trị đặt.', h: 74,
    els: [
      { t: 'NO', sig: 'C1.Q', x: 20, y: 44, in: 'r', out: 'a' },
      { t: 'coil', sig: 'Q0.2', x: 290, y: 44, in: 'a' },
    ],
    wires: [['a', 'M70,44 H290']],
  },
];

// ---------- vẽ sơ đồ thang ----------
const badge = (x, y, n) => `<g class="bdg" data-tag="${n}"><circle cx="${x}" cy="${y}" r="7"/><text x="${x}" y="${y + 3.5}" text-anchor="middle">${n}</text></g>`;
const sigName = (s) => (s.includes('.Q') && !s.startsWith('%') ? s : tagOf(s).name);
const sigAddr = (s) => (/^[IMQ]\d/.test(s) ? '%' + s : s.startsWith('T') ? '%DB1.Q' : '%DB2.Q');

function drawEl(e, ni, ei) {
  const id = `n${ni}e${ei}`;
  const tg = tagOf(e.sig);
  const lab = `<text x="${e.x + 25}" y="${e.y - 16}" text-anchor="middle" class="nm">${sigName(e.sig)}</text>` +
    badge(e.x + 25 - sigName(e.sig).length * 3.3 - 10, e.y - 19.5, tg.n);
  const addr = (t) => `<text x="${e.x + 25}" y="${e.y + 22}" text-anchor="middle" class="ad">${t}</text>`;
  if (e.t === 'NO' || e.t === 'NC' || e.t === 'P') {
    return `<g id="${id}" class="el ct" data-tag="${tg.n}" data-sig="${e.sig}">
      <rect x="${e.x + 12}" y="${e.y - 12}" width="26" height="24" rx="3" class="hl"/>
      <line x1="${e.x}" y1="${e.y}" x2="${e.x + 18}" y2="${e.y}" class="ld li"/><line x1="${e.x + 32}" y1="${e.y}" x2="${e.x + 50}" y2="${e.y}" class="ld lo"/>
      <line x1="${e.x + 18}" y1="${e.y - 10}" x2="${e.x + 18}" y2="${e.y + 10}" class="bar"/><line x1="${e.x + 32}" y1="${e.y - 10}" x2="${e.x + 32}" y2="${e.y + 10}" class="bar"/>
      ${e.t === 'NC' ? `<line x1="${e.x + 15}" y1="${e.y + 9}" x2="${e.x + 35}" y2="${e.y - 9}" class="bar"/>` : ''}
      ${e.t === 'P' ? `<text x="${e.x + 25}" y="${e.y + 4.5}" text-anchor="middle" class="pp">P</text>` : ''}
      ${lab}${addr(e.t === 'P' ? `%${e.sig} · %${e.mem}` : sigAddr(e.sig))}</g>`;
  }
  if (e.t === 'coil') {
    return `<g id="${id}" class="el co" data-tag="${tg.n}" data-sig="${e.sig}">
      <rect x="${e.x + 10}" y="${e.y - 13}" width="30" height="26" rx="13" class="hl"/>
      <line x1="${e.x}" y1="${e.y}" x2="${e.x + 15}" y2="${e.y}" class="ld li"/>
      <path d="M${e.x + 19},${e.y - 11} q-7,11 0,22 M${e.x + 31},${e.y - 11} q7,11 0,22" class="bar" fill="none"/>
      ${lab}${addr(sigAddr(e.sig))}</g>`;
  }
  const w = 100, top = e.y - 18, h = e.t === 'TON' ? 66 : 88;
  const pinsL = e.t === 'TON' ? [['IN', e.y], ['PT', e.y + 34]] : [['CU', e.y], ['R', e.y + 46], ['PV', e.y + 62]];
  const pinsR = e.t === 'TON' ? [['Q', e.y], ['ET', e.y + 34]] : [['Q', e.y], ['CV', e.y + 62]];
  const valL = e.t === 'TON' ? `<text x="${e.x - 6}" y="${e.y + 38}" text-anchor="end" class="val">2 s</text>` : `<text x="${e.x - 6}" y="${e.y + 66}" text-anchor="end" class="val">${PV}</text>`;
  const valR = e.t === 'TON' ? `<text id="${id}v" x="${e.x + w + 6}" y="${e.y + 38}" class="val live">0 s</text>` : `<text id="${id}v" x="${e.x + w + 6}" y="${e.y + 66}" class="val live">0</text>`;
  return `<g id="${id}" class="el bx" data-tag="${tg.n}" data-sig="${e.sig}">
    <rect x="${e.x}" y="${top}" width="${w}" height="${h}" rx="4" class="box"/>
    <text x="${e.x + w / 2}" y="${top + 16}" text-anchor="middle" class="bt">${e.t}</text>
    <text x="${e.x + w / 2}" y="${top + 29}" text-anchor="middle" class="ad">${e.t === 'TON' ? 'Thời gian' : 'Số nguyên'} · ${e.sig}</text>
    ${pinsL.map(([p, y]) => `<text x="${e.x + 5}" y="${y + 4}" class="pin">${p}</text>`).join('')}
    ${pinsR.map(([p, y]) => `<text x="${e.x + w - 5}" y="${y + 4}" text-anchor="end" class="pin">${p}</text>`).join('')}
    ${valL}${valR}${badge(e.x + 8, top - 2, tg.n)}</g>`;
}

function drawNet(n, i) {
  const wires = n.wires.map(([node, d], k) => `<path id="n${i}w${k}" d="${d}" class="wr" data-node="${node}"/>`).join('');
  return `<section class="net" id="net${i}">
    <div class="nh"><b>Network ${i + 1}:</b> ${n.title}<div class="nd">${n.desc}</div></div>
    <svg viewBox="0 0 360 ${n.h}" class="lad"><line x1="8" y1="14" x2="8" y2="${n.h - 8}" class="rail"/>
      <path d="${n.els.filter((e) => e.in === 'r' || e.rin === 'r').map((e) => `M8,${e.y} H${e.x}`).join(' ')}" class="wr pw"/>
      ${wires}${n.els.map((e, k) => drawEl(e, i, k)).join('')}
      ${n.outLabel ? `<text x="${n.outLabel.x}" y="${n.outLabel.y}" class="nm">${n.outLabel.text}</text>` : ''}</svg></section>`;
}

// ---------- vẽ máy chiết rót ----------
export const FX = 180; // vị trí vòi rót
export const BELT = 168;
export function plantSVG() {
  return `<svg viewBox="0 0 360 214" class="plant">
    <defs>
      <linearGradient id="pgTank" x1="0" x2="1"><stop offset="0" stop-color="#6f7f8c"/><stop offset=".45" stop-color="#c9d3da"/><stop offset="1" stop-color="#5f6e7a"/></linearGradient>
      <linearGradient id="pgWater" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5ec2ff"/><stop offset="1" stop-color="#1c6fd1"/></linearGradient>
      <pattern id="pgHaz" width="12" height="6" patternUnits="userSpaceOnUse"><rect width="12" height="6" fill="#222"/><path d="M0,6 L6,0 L12,0 L6,6 Z" fill="#f2c200"/></pattern>
    </defs>
    <rect width="360" height="214" fill="#16212a"/>
    <g stroke="#223240" stroke-width="1">${Array.from({ length: 12 }, (_, i) => `<line x1="${i * 32}" y1="0" x2="${i * 32}" y2="${BELT}"/>`).join('')}</g>
    <!-- bồn -->
    <rect x="132" y="6" width="96" height="50" rx="8" fill="url(#pgTank)" stroke="#2d3a44"/>
    <rect x="138" y="22" width="84" height="30" rx="4" fill="url(#pgWater)" opacity=".9" id="pTankW"/>
    <text x="180" y="17" text-anchor="middle" class="pl" style="fill:#1d2a33">BỒN NƯỚC</text>
    <rect x="176" y="56" width="8" height="10" fill="#8796a2"/>
    <!-- van -->
    <g data-tag="8" class="pi"><path d="M166,64 L180,72 L166,80 Z M194,64 L180,72 L194,80 Z" id="pValve" fill="#7c8a95" stroke="#2d3a44"/>
      <rect x="174" y="58" width="12" height="7" rx="2" fill="#d79b22"/><circle id="pValveL" cx="204" cy="72" r="4" fill="#2a3a2f"/></g>
    ${badge(154, 72, 8)}<text x="210" y="76" class="pl">Van_rot</text>
    <rect x="177" y="80" width="6" height="10" fill="#9aa7b1"/>
    <line id="pStream" x1="180" y1="90" x2="180" y2="${BELT - 46}" stroke="#58b9ff" stroke-width="4" stroke-dasharray="6 5" opacity="0"/>
    <!-- chai -->
    <g id="pBottles"></g>
    <!-- cảm biến -->
    <g data-tag="3" class="pi"><rect x="214" y="128" width="5" height="${BELT - 128}" fill="#55636e"/>
      <rect x="206" y="132" width="18" height="12" rx="2" fill="#e07b16" stroke="#7a3d00"/><circle cx="207" cy="138" r="2.5" fill="#222"/>
      <circle id="pSensL" cx="220" cy="135" r="2" fill="#3b2a12"/>
      <line id="pBeam" x1="204" y1="138" x2="166" y2="138" stroke="#ff3b3b" stroke-width="1.5" stroke-dasharray="3 3" opacity=".25"/></g>
    ${badge(226, 108, 3)}<text x="235" y="111.5" class="pl">CB_Chai</text>
    <!-- băng tải -->
    <rect x="0" y="${BELT}" width="360" height="12" fill="#2b3640"/>
    <line id="pBeltTop" x1="0" y1="${BELT + 1}" x2="360" y2="${BELT + 1}" stroke="#7d8b96" stroke-width="2" stroke-dasharray="10 8"/>
    <rect x="0" y="${BELT + 12}" width="360" height="6" fill="url(#pgHaz)"/>
    ${[14, 346].map((x) => `<circle cx="${x}" cy="${BELT + 6}" r="7" fill="#4b5964" stroke="#1b252d"/>`).join('')}
    <!-- động cơ -->
    <g data-tag="7" class="pi" transform="translate(30,${BELT + 30})"><rect x="-16" y="-11" width="32" height="22" rx="4" fill="#2f6fb0" stroke="#173a5e"/>
      <g id="pFan"><line x1="-7" y1="0" x2="7" y2="0" stroke="#dfe9f3" stroke-width="2"/><line x1="0" y1="-7" x2="0" y2="7" stroke="#dfe9f3" stroke-width="2"/></g></g>
    ${badge(58, BELT + 30, 7)}<text x="68" y="${BELT + 34}" class="pl">Bang_tai</text>
    <!-- tháp đèn -->
    <rect x="331" y="60" width="4" height="${BELT - 60}" fill="#55636e"/>
    ${[['pLRun', 5, 'He_thong_chay', 62], ['pLFill', 6, 'Dang_rot', 82], ['pLDone', 9, 'Den_xong', 102]].map(([id, n, nm, y]) => `<g data-tag="${n}" class="pi"><rect x="323" y="${y - 10}" width="20" height="20" rx="4" fill="#26323b" stroke="#111a20"/><circle id="${id}" cx="333" cy="${y}" r="6.5" fill="#333"/></g>${badge(312, y, n)}<text x="302" y="${y + 4}" text-anchor="end" class="pl">${nm}</text>`).join('')}
    <!-- hiển thị bộ đếm và định thời -->
    <g data-tag="11" class="pi"><rect x="252" y="6" width="100" height="40" rx="6" fill="#0b1116" stroke="#3a4a56"/>
      <text x="302" y="19" text-anchor="middle" class="pl" fill="#9fb3c2">SỐ CHAI C1</text>
      <text id="pCnt" x="302" y="40" text-anchor="middle" class="seg">0 / ${PV}</text></g>${badge(252, 6, 11)}
    <g data-tag="10" class="pi"><rect x="8" y="6" width="110" height="40" rx="6" fill="#0b1116" stroke="#3a4a56"/>
      <text x="63" y="19" text-anchor="middle" class="pl" fill="#9fb3c2">THỜI GIAN RÓT T1</text>
      <rect x="16" y="26" width="94" height="10" rx="3" fill="#1d2a33"/><rect id="pTbar" x="16" y="26" width="0" height="10" rx="3" fill="#f2b705"/>
      <text id="pTtxt" x="63" y="44" text-anchor="middle" class="pl" fill="#cfe0ec"></text></g>${badge(8, 6, 10)}
    <g id="pCpu"><rect x="8" y="52" width="64" height="18" rx="4" fill="#0b1116" stroke="#3a4a56"/><circle id="pCpuL" cx="18" cy="61" r="4" fill="#2bd46a"/><text x="27" y="65" class="pl" fill="#cfe0ec" id="pCpuT">RUN</text></g>
  </svg>`;
}
export const bottleSVG = (b) => `<g transform="translate(${b.x.toFixed(1)},${BELT})">
  <rect x="-11" y="${(-3 - b.fill * 30).toFixed(1)}" width="22" height="${(b.fill * 30).toFixed(1)}" fill="#2f8dea" opacity=".9"/>
  <path d="M-12,-2 Q-12,0 -10,0 L10,0 Q12,0 12,-2 L12,-30 Q12,-34 6,-38 L5,-48 L-5,-48 L-6,-38 Q-12,-34 -12,-30 Z" fill="rgba(220,240,255,.18)" stroke="#cfe6f7" stroke-width="1.4"/>
  <rect x="-6" y="-52" width="12" height="5" rx="1" fill="${b.fill > 0.85 ? '#1b9e4b' : '#9aa7b1'}"/>
  <rect x="-10" y="-22" width="20" height="9" rx="1" fill="#f4f7fa" opacity=".85"/><text x="0" y="-15.5" text-anchor="middle" style="font-size:6px;fill:#244">NƯỚC</text></g>`;

// ---------- lời giải thích từng bước ----------
const STEPS = {
  idle: [0, 'Hệ thống đang dừng. Nhấn START (I0.0): Network 1 cấp điện cho cuộn M0.0, tiếp điểm M0.0 song song tự giữ.'],
  run: [1, 'M0.0 = 1 và Dang_rot = 0 nên Network 2 bật băng tải Q0.0, chai chạy tới vòi rót.'],
  edge: [2, 'Cảm biến I0.2 vừa thấy chai: tiếp điểm sườn lên P cho dòng qua đúng một chu kỳ quét, chốt Dang_rot (M0.1). Tiếp điểm thường đóng M0.1 ở Network 2 mở ra, băng tải dừng.'],
  fill: [3, 'Đang rót: M0.1 cấp vào chân IN của T1 và mở van Q0.1 (Network 5). ET đang tăng tới PT = 2 s.'],
  tq: [5, 'T1 đủ 2 s: T1.Q = 1 cho một xung vào chân CU, C1 cộng thêm 1. Ở chu kỳ quét sau, tiếp điểm thường đóng T1.Q ở Network 3 mở ra, nhả Dang_rot, van đóng, băng tải chạy lại.'],
  done: [6, 'C1 = 3 bằng PV: C1.Q = 1, đèn Den_xong Q0.2 sáng. Tiếp điểm thường đóng C1.Q ở Network 1 nhả M0.0, dây chuyền dừng. Nhấn RESET rồi START để chạy mẻ mới.'],
  stop: [0, 'Đã nhấn STOP: tiếp điểm thường đóng I0.1 mở ra, M0.0 mất tự giữ, băng tải dừng. Bộ đếm vẫn giữ giá trị.'],
  reset: [5, 'Nhấn RESET (I0.3): chân R của C1 có điện, CV về 0, C1.Q = 0, đèn xong mẻ tắt.'],
};

export function simPLCBottle(el) {
  el.innerHTML = `
  <div class="plc">
    <div class="plant-wrap">${plantSVG()}</div>
    <div class="plc-btns">
      <button class="pb go" data-in="I0.0">${badge0(1)} START</button>
      <button class="pb st" data-in="I0.1">${badge0(2)} STOP</button>
      <button class="pb rs" data-in="I0.3">${badge0(4)} RESET</button>
    </div>
    <div class="cap" id="cap"></div>
    <div class="plc-bar"><span>CPU giả lập · Chương trình chính OB1 · LAD</span><span id="runchip" class="chip">● RUN</span></div>
    <div class="lad-wrap" id="ladw">${NETS.map(drawNet).join('')}</div>
    <div class="ctrl plc-ctrl">
      <label>Tốc độ<select id="spd"><option value="0.5">Chậm ×0,5</option><option value="1" selected>Bình thường</option><option value="2">Nhanh ×2</option></select></label>
      <div class="row"><button class="btn ghost" id="pause">Tạm dừng</button><label class="chk"><input type="checkbox" id="auto" checked> Tự cuộn sơ đồ</label></div>
    </div>
    <div class="box"><h2>Bảng theo dõi</h2><table class="watch" id="watch"></table></div>
    <p class="hint">Chạm vào một phần tử trên sơ đồ thang hoặc trên máy để xem nó là gì; phần tử cùng số thẻ ở bên kia sẽ nhấp nháy. Màu xanh đậm là có dòng chảy qua (TRUE), nét đứt xám là không có dòng. PLC quét liên tục: đọc ngõ vào, chạy Network 1 tới 7 từ trên xuống, rồi xuất ngõ ra.</p>
  </div>`;
  const $ = (q) => el.querySelector(q);

  // ----- trạng thái -----
  const V = { 'I0.0': 0, 'I0.1': 0, 'I0.2': 0, 'I0.3': 0, 'M0.0': 0, 'M0.1': 0, 'Q0.0': 0, 'Q0.1': 0, 'Q0.2': 0, 'M10.0': 0, 'T1.Q': 0, 'C1.Q': 0 };
  const T1 = { et: 0 }, C1 = { cv: 0, cu: 0 };
  const held = {}; // nút đang giữ: thời điểm nhả sớm nhất
  const st = { spd: 1, paused: false, auto: true, step: 'idle', stepHold: 0, lastNet: -1, userScroll: 0, beltOff: 0, fan: 0, t: 0 };
  let bottles = [{ x: FX - 70, fill: 0 }, { x: FX - 160, fill: 0 }, { x: FX - 250, fill: 0 }, { x: FX + 80, fill: 0.88 }];

  const power = NETS.map(() => ({}));
  const pass = NETS.map((n) => n.els.map(() => false));

  // ----- một chu kỳ quét -----
  function scan(dt) {
    NETS.forEach((n, i) => {
      const P = power[i];
      for (const k in P) delete P[k];
      P.r = true;
      n.els.forEach((e, k) => {
        const pin = !!P[e.in];
        let ok = false;
        if (e.t === 'NO') ok = pin && !!V[e.sig];
        else if (e.t === 'NC') ok = pin && !V[e.sig];
        else if (e.t === 'P') { const cur = !!V[e.sig]; ok = pin && cur && !V[e.mem]; V[e.mem] = cur ? 1 : 0; }
        else if (e.t === 'coil') { V[e.sig] = pin ? 1 : 0; ok = pin; }
        else if (e.t === 'TON') {
          if (pin) T1.et = Math.min(PT, T1.et + dt); else T1.et = 0;
          V['T1.Q'] = pin && T1.et >= PT ? 1 : 0; ok = !!V['T1.Q'];
        } else if (e.t === 'CTU') {
          if (P[e.rin]) { C1.cv = 0; }
          else if (pin && !C1.cu) C1.cv = Math.min(32767, C1.cv + 1);
          C1.cu = pin ? 1 : 0;
          V['C1.Q'] = C1.cv >= PV ? 1 : 0; ok = !!V['C1.Q'];
        }
        pass[i][k] = ok;
        if (ok && e.out) P[e.out] = true;
      });
    });
  }

  // ----- máy chạy theo ngõ ra -----
  const SPEED = 55; // px/s
  function plant(dt) {
    if (V['Q0.0']) {
      bottles.forEach((b) => (b.x += SPEED * dt));
      st.beltOff -= SPEED * dt; st.fan += dt * 12;
    }
    bottles = bottles.filter((b) => b.x < 400);
    const minX = Math.min(...bottles.map((b) => b.x));
    if (minX > -60) bottles.push({ x: minX - 90, fill: 0 });
    const under = bottles.find((b) => b.x >= FX - 2 && b.x <= FX + 14);
    V['I0.2'] = under ? 1 : 0;
    if (V['Q0.1'] && under) under.fill = Math.min(0.9, under.fill + (0.9 / PT) * dt);
  }

  // ----- cập nhật hình -----
  const cache = new Map();
  const setA = (node, a, v) => { const key = node.id + a; if (cache.get(key) !== v) { cache.set(key, v); node.setAttribute(a, v); } };
  const tog = (node, c, on) => { const key = node.id + '.' + c; if (cache.get(key) !== on) { cache.set(key, on); node.classList.toggle(c, on); } };
  const nets = NETS.map((n, i) => ({
    els: n.els.map((e, k) => el.querySelector(`#n${i}e${k}`)),
    wires: n.wires.map((w, k) => el.querySelector(`#n${i}w${k}`)),
  }));
  const P$ = (id) => el.querySelector('#' + id);

  function drawLadder() {
    NETS.forEach((n, i) => {
      n.els.forEach((e, k) => {
        const g = nets[i].els[k];
        const pin = !!power[i][e.in];
        if (e.t === 'coil') { tog(g, 'on', pin); tog(g, 'pin', pin); }
        else if (e.t === 'TON' || e.t === 'CTU') {
          tog(g, 'pin', pin); tog(g, 'on', pass[i][k]);
          const v = P$(`n${i}e${k}v`);
          const txt = e.t === 'TON' ? `${num(T1.et)} s` : String(C1.cv);
          if (v.textContent !== txt) v.textContent = txt;
        } else {
          const closed = e.t === 'NO' ? !!V[e.sig] : e.t === 'NC' ? !V[e.sig] : !!V[e.sig];
          tog(g, 'on', closed); tog(g, 'pin', pin); tog(g, 'pass', pass[i][k]);
        }
      });
      n.wires.forEach(([node], k) => tog(nets[i].wires[k], 'pw', !!power[i][node]));
    });
  }

  function drawPlant() {
    P$('pBottles').innerHTML = bottles.map(bottleSVG).join('');
    setA(P$('pBeltTop'), 'stroke-dashoffset', st.beltOff.toFixed(1));
    setA(P$('pFan'), 'transform', `rotate(${((st.fan * 57.3) % 360).toFixed(0)})`);
    const vo = !!V['Q0.1'];
    setA(P$('pValve'), 'fill', vo ? '#25c060' : '#7c8a95');
    setA(P$('pValveL'), 'fill', vo ? '#3dff7a' : '#2a3a2f');
    setA(P$('pStream'), 'opacity', vo ? '1' : '0');
    setA(P$('pStream'), 'stroke-dashoffset', ((st.t * -40) % 11).toFixed(1));
    const s = !!V['I0.2'];
    setA(P$('pBeam'), 'opacity', s ? '1' : '.25');
    setA(P$('pSensL'), 'fill', s ? '#ffd23a' : '#3b2a12');
    setA(P$('pLRun'), 'fill', V['M0.0'] ? '#2bd46a' : '#2c3a33');
    setA(P$('pLFill'), 'fill', V['M0.1'] ? '#ffc21a' : '#3a3424');
    setA(P$('pLDone'), 'fill', V['Q0.2'] ? (Math.floor(st.t * 3) % 2 ? '#4aa8ff' : '#9fd3ff') : '#24303a');
    P$('pCnt').textContent = `${C1.cv} / ${PV}`;
    setA(P$('pTbar'), 'width', ((T1.et / PT) * 94).toFixed(1));
    P$('pTtxt').textContent = `${num(T1.et)} / ${PT} s`;
    setA(P$('pCpuL'), 'fill', st.paused ? '#f2b705' : '#2bd46a');
    P$('pCpuT').textContent = st.paused ? 'TẠM DỪNG' : 'RUN';
  }

  const watchRows = ['I0.0', 'I0.1', 'I0.2', 'I0.3', 'M0.0', 'M0.1', 'Q0.0', 'Q0.1', 'Q0.2'];
  function drawWatch() {
    const row = (n, name, addr, val, on) => `<tr><td>${badge0(n)}</td><td>${name}</td><td class="ad">${addr}</td><td><span class="bv ${on ? 'on' : ''}">${val}</span></td></tr>`;
    const html = watchRows.map((a) => row(TAGS[a].n, TAGS[a].name, '%' + a, V[a] ? 'TRUE' : 'FALSE', V[a])).join('') +
      row(10, 'T1.ET', '%DB1', `${num(T1.et)} s`, T1.et > 0) + row(10, 'T1.Q', '%DB1', V['T1.Q'] ? 'TRUE' : 'FALSE', V['T1.Q']) +
      row(11, 'C1.CV', '%DB2', String(C1.cv), C1.cv > 0) + row(11, 'C1.Q', '%DB2', V['C1.Q'] ? 'TRUE' : 'FALSE', V['C1.Q']);
    if (st.watchHtml !== html) { st.watchHtml = html; $('#watch').innerHTML = html; }
  }

  // ----- chú thích bước -----
  let prev = { edge: 0, tq: 0, run: 0, cv: 0 };
  function updateStep(dt) {
    st.stepHold = Math.max(0, st.stepHold - dt);
    const hold = (k, s) => { st.step = k; st.stepHold = s; };
    const edgeNow = pass[2][1];
    if (edgeNow && !prev.edge) hold('edge', 2.2);
    if (V['T1.Q'] && !prev.tq) hold('tq', 2.4);
    if (prev.run && !V['M0.0'] && !V['C1.Q']) hold('stop', 3);
    if (prev.cv > 0 && C1.cv === 0) hold('reset', 2.5);
    prev = { edge: edgeNow, tq: V['T1.Q'], run: V['M0.0'], cv: C1.cv };
    if (st.stepHold <= 0) {
      st.step = V['C1.Q'] ? 'done' : !V['M0.0'] ? 'idle' : V['M0.1'] ? 'fill' : 'run';
    }
    const [net, text] = STEPS[st.step];
    const html = `<span class="sn">Network ${net + 1}</span> ${text}`;
    if (st.capHtml !== html) { st.capHtml = html; $('#cap').innerHTML = html; }
    NETS.forEach((_, i) => tog(P$('net' + i), 'act', i === net || (st.step === 'fill' && i === 4)));
    if (st.auto && net !== st.lastNet && st.userScroll <= 0) {
      st.lastNet = net;
      const w = $('#ladw'), sec = P$('net' + net);
      const top = sec.offsetTop - w.offsetTop - 4;
      if (w.scrollTo) w.scrollTo({ top, behavior: 'smooth' }); else w.scrollTop = top;
    }
    st.userScroll = Math.max(0, st.userScroll - dt);
  }

  // ----- nút bấm -----
  el.querySelectorAll('.pb').forEach((b) => {
    const a = b.dataset.in;
    const down = (ev) => { ev.preventDefault(); V[a] = 1; held[a] = { min: 0.15, up: false }; b.classList.add('dn'); };
    const up = () => { if (held[a]) held[a].up = true; b.classList.remove('dn'); };
    b.addEventListener('pointerdown', down);
    b.addEventListener('pointerup', up); b.addEventListener('pointerleave', up); b.addEventListener('pointercancel', up);
  });
  const releaseButtons = (dt) => {
    for (const a in held) { const h = held[a]; h.min -= dt; if (h.up && h.min <= 0) { V[a] = 0; delete held[a]; } }
  };
  $('#spd').onchange = (e) => (st.spd = +e.target.value);
  $('#pause').onclick = () => { st.paused = !st.paused; $('#pause').textContent = st.paused ? 'Chạy tiếp' : 'Tạm dừng'; $('#runchip').textContent = st.paused ? '● TẠM DỪNG' : '● RUN'; $('#runchip').classList.toggle('ps', st.paused); };
  $('#auto').onchange = (e) => { st.auto = e.target.checked; st.lastNet = -1; };
  const ladw = $('#ladw');
  ['touchstart', 'wheel'].forEach((ev) => ladw.addEventListener(ev, () => (st.userScroll = 4), { passive: true }));

  // ----- chạm để xem tag -----
  const flash = (n) => {
    el.querySelectorAll(`[data-tag="${n}"]`).forEach((x) => { x.classList.remove('flash'); void x.getBoundingClientRect(); x.classList.add('flash'); });
    setTimeout(() => el.querySelectorAll('.flash').forEach((x) => x.classList.remove('flash')), 1800);
  };
  const info = (n) => {
    const t = Object.entries(TAGS).find(([, v]) => v.n === n);
    if (!t) return;
    const [addr, v] = t;
    st.capHtml = `<span class="sn">${badge0(n)}</span> <b>${v.name}</b> (${/^[IMQ]/.test(addr) ? '%' + addr : addr}): ${v.vi}.`;
    $('#cap').innerHTML = st.capHtml; st.infoT = 3.5;
  };
  el.addEventListener('click', (ev) => {
    const g = ev.target.closest('[data-tag]');
    if (!g || g.classList.contains('pb')) return;
    const n = +g.dataset.tag;
    flash(n); info(n);
    if (g.closest('.plant-wrap')) {
      const i = NETS.findIndex((nt) => nt.els.some((e) => tagOf(e.sig).n === n));
      if (i >= 0) { const w = $('#ladw'); w.scrollTo ? w.scrollTo({ top: P$('net' + i).offsetTop - w.offsetTop - 4, behavior: 'smooth' }) : (w.scrollTop = P$('net' + i).offsetTop - w.offsetTop); st.userScroll = 4; }
    }
  });

  // ----- vòng lặp -----
  let alive = true, last = performance.now();
  const tick = (now) => {
    if (!alive) return;
    const real = Math.min(0.1, (now - last) / 1000); last = now;
    releaseButtons(real);
    if (!st.paused) {
      const dt = real * st.spd;
      st.t += dt;
      // chia nhỏ để sườn lên và xung T1.Q không bị bỏ sót khi chạy nhanh
      const n = Math.max(1, Math.ceil(dt / 0.02));
      for (let i = 0; i < n; i++) { plant(dt / n); scan(dt / n); }
    }
    drawLadder(); drawPlant(); drawWatch();
    if (st.infoT > 0) st.infoT -= real; else updateStep(st.paused ? 0 : real * st.spd);
    requestAnimationFrame(tick);
  };
  scan(0); drawLadder(); drawPlant(); drawWatch(); updateStep(0);
  requestAnimationFrame(tick);
  // để kiểm thử
  el.__plc = { V, T1, C1, bottles: () => bottles, scan, plant, pass, power };
  return () => (alive = false);
}
export function badge0(n) { return `<span class="tagn">${n}</span>`; }
