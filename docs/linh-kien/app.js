import { CATS, PARTS, BOARDS, SIMS } from './data.js';
import { symbol, pinout } from './draw.js';
import { mountSim } from './sims.js';
import { esc, deaccent } from './util.js';
import { siren, music } from './audio.js';

const VERSION = '1.2.1';
const main = document.getElementById('main');
const byId = Object.fromEntries(PARTS.map((p) => [p.id, p]));
let cleanup = null;
const st = { q: '', cat: 'all' };

// ---------- tiện ích giao diện ----------
let toastT;
function toast(msg, action) {
  const t = document.getElementById('toast');
  t.innerHTML = `<span>${msg}</span>` + (action ? `<button>${action.label}</button>` : '');
  if (action) t.querySelector('button').onclick = () => { t.classList.remove('show'); action.fn(); };
  t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), action ? 5000 : 3200);
}
const header = (title, sub, back) => `<header class="top">${back ? `<a class="back" href="${back}" aria-label="Quay lại">‹</a>` : ''}<div><h1>${title}</h1>${sub ? `<div class="sub">${sub}</div>` : ''}</div></header>`;
const names = (p) => `${esc(p.vi)} <span class="zh">${esc(p.zh)}</span>`;
function setTab(name) {
  document.querySelectorAll('nav.tabs a').forEach((a) => a.classList.toggle('on', a.dataset.tab === name));
  document.body.dataset.view = name;
}

// ---------- TRA CỨU ----------
function viewList() {
  setTab('lk');
  main.innerHTML = header('Tra linh kiện', '电子元件查询 · Tra theo tên Việt, Trung, Anh hoặc mã') +
    `<div class="search"><input id="q" type="search" placeholder="vd: tụ hóa, 电容, 7805, relay…" value="${esc(st.q)}" autocomplete="off"></div>
     <div class="chips" id="cats">${CATS.map((c) => `<button data-c="${c.id}" class="${st.cat === c.id ? 'on' : ''}">${c.vi}<span class="zh">${c.zh}</span></button>`).join('')}</div>
     <div class="list" id="list"></div>`;
  const draw = () => {
    const q = deaccent(st.q.trim());
    const items = PARTS.filter((p) => (st.cat === 'all' || p.cat === st.cat) &&
      (!q || deaccent([p.vi, p.zh, p.en, p.code, p.aka, p.id].join(' ')).includes(q)));
    document.getElementById('list').innerHTML = items.length
      ? items.map((p) => `<a class="card" href="#/lk/${p.id}"><div class="sym">${symbol(p.sym)}</div><div class="ct"><div class="nm">${names(p)}</div><div class="en">${esc(p.en)} · <b>${esc(p.code)}</b></div></div></a>`).join('')
      : '<p class="empty">Không tìm thấy. Thử gõ không dấu hoặc tên tiếng Anh.</p>';
  };
  const q = document.getElementById('q');
  q.oninput = () => { st.q = q.value; draw(); };
  document.getElementById('cats').onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    st.cat = b.dataset.c; document.querySelectorAll('#cats button').forEach((x) => x.classList.toggle('on', x === b)); draw();
  };
  draw();
}

function viewPart(id) {
  setTab('lk');
  const p = byId[id];
  if (!p) return viewList();
  const used = BOARDS.filter((b) => b.parts.some((s) => s.part === id));
  const li = (a) => a.map((x) => `<li>${esc(x)}</li>`).join('');
  main.innerHTML = header(names(p), `${esc(p.en)} · Ký hiệu chữ: <b>${esc(p.code)}</b>`, '#/') + `
  <section class="box"><h2>Ký hiệu trên sơ đồ <span class="zh">电路符号</span></h2><div class="symbig">${symbol(p.sym)}</div></section>
  <section class="box"><h2>Sơ đồ chân <span class="zh">引脚图</span></h2><div class="pinbig">${pinout(p.pin)}</div>${p.pin.note ? `<p class="note">${esc(p.pin.note)}</p>` : ''}</section>
  <section class="box"><h2>Nhận biết <span class="zh">识别</span></h2><p>${esc(p.id_tip)}</p>
    <table class="kv">${p.params.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</table></section>
  <section class="box"><h2>Kiểu vỏ thường gặp <span class="zh">封装</span></h2><ul>${li(p.pkg)}</ul></section>
  <section class="box"><h2>Cách đo bằng đồng hồ <span class="zh">万用表检测</span></h2><ol>${li(p.test)}</ol></section>
  <section class="box"><h2>Hỏng thường gặp <span class="zh">常见故障</span></h2><ul>${li(p.fail)}</ul></section>
  ${used.length ? `<section class="box"><h2>Có trong bảng mạch</h2><div class="links">${used.map((b) => `<a href="#/mach/${b.id}">${esc(b.vi)}</a>`).join('')}</div></section>` : ''}
  <p class="foot">Thông số là giá trị phổ biến để tham khảo; khi thay thế luôn đối chiếu datasheet đúng mã linh kiện.</p>`;
  main.scrollTop = 0; window.scrollTo(0, 0);
}

// ---------- BẢNG MẠCH ----------
function viewBoards() {
  setTab('mach');
  main.innerHTML = header('Bảng mạch thông dụng', '常用电路板 · Nguyên lý, danh sách linh kiện, lắp 3D') +
    `<div class="list">${BOARDS.map((b) => `<a class="card board" href="#/mach/${b.id}"><div class="ct"><div class="nm">${esc(b.vi)} <span class="zh">${esc(b.zh)}</span></div><div class="en">${b.parts.length} linh kiện · ${esc(b.flow[0])} → ${esc(b.flow[b.flow.length - 1])}</div></div><span class="go">›</span></a>`).join('')}</div>`;
}

function viewBoard(id) {
  setTab('mach');
  const b = BOARDS.find((x) => x.id === id);
  if (!b) return viewBoards();
  main.innerHTML = header(`${esc(b.vi)} <span class="zh">${esc(b.zh)}</span>`, `${b.parts.length} linh kiện`, '#/mach') + `
  <div class="actions"><a class="btn" href="#/3d/${b.id}">Lắp ráp 3D</a>${b.sim ? `<a class="btn ghost" href="#/sim/${b.sim}">Mô phỏng</a>` : ''}</div>
  <section class="box"><h2>Mạch làm gì</h2><p>${esc(b.desc)}</p></section>
  <section class="box"><h2>Đường đi của điện <span class="zh">信号流程</span></h2><div class="flow">${b.flow.map((f) => `<span>${esc(f)}</span>`).join('<i>→</i>')}</div></section>
  <section class="box"><h2>Danh sách linh kiện <span class="zh">元件清单</span></h2>
    <table class="bom"><tr><th>Tên</th><th>Linh kiện</th><th>Trị số</th></tr>
    ${b.parts.map((s) => { const p = byId[s.part]; return `<tr><td><b>${s.ref}</b></td><td><a href="#/lk/${p.id}">${esc(p.vi)}</a> <span class="zh">${esc(p.zh)}</span>${s.polar ? ' <span class="tag">có cực</span>' : ''}</td><td>${esc(s.val)}</td></tr>`; }).join('')}</table></section>`;
}

// ---------- LẮP 3D ----------
const POLAR_TIP = {
  led: 'LED: phía vát (K, chân ngắn) trùng vạch trên mạch in, chân dài vào lỗ vuông dấu +.',
  ecap: 'Tụ hóa: vạch trắng (−) trên thân trùng phần tô trắng trên mạch in.',
  diode: 'Diode: vạch trên thân (cathode K) trùng vạch trên mạch in.',
  dip4: 'IC: khấc/chấm tròn (chân 1) trùng khấc trên mạch in, chân 1 là ô vuông.',
  dip8: 'IC: khấc bán nguyệt (chân 1) trùng khấc trên mạch in, chân 1 là ô vuông.',
  bridge: 'Cầu diode: góc vát (chân +) trùng dấu + trên mạch in.',
};

async function view3D(id) {
  setTab('3d');
  const b = BOARDS.find((x) => x.id === id);
  if (!b) {
    main.innerHTML = header('Lắp ráp 3D', '3D组装 · Chọn một bảng mạch') +
      `<div class="list">${BOARDS.map((x) => `<a class="card board" href="#/3d/${x.id}"><div class="ct"><div class="nm">${esc(x.vi)} <span class="zh">${esc(x.zh)}</span></div><div class="en">${x.parts.length} linh kiện</div></div><span class="go">›</span></a>`).join('')}</div>`;
    return;
  }
  main.innerHTML = `<div class="v3d">
    <div class="bar3d"><a class="back" href="#/mach/${b.id}">‹</a><div class="t"><b>${esc(b.vi)}</b><span id="prog"></span></div><button class="ic" id="hint" title="Gợi ý">?</button></div>
    <div class="stage" id="stage"><div class="loading">Đang tải mô hình 3D…</div></div>
    <div class="tray"><div class="trayhd">Chọn linh kiện rồi chạm vào chỗ trên bo · 选择元件再点击电路板</div><div class="traylist" id="tray"></div>
      <div class="row"><button class="btn ghost" id="auto">Tự lắp</button><button class="btn ghost" id="clr">Tháo hết</button><button class="btn" id="pwr">Cấp nguồn</button></div></div></div>`;
  let A;
  try {
    const mod = await import('./assemble3d.js');
    if (location.hash !== `#/3d/${id}`) return;
    const stage = document.getElementById('stage');
    stage.innerHTML = '';
    let sel = null;
    const mkChips = () => b.parts.map((s, i) => ({ k: i, part: s.part, val: s.val, polar: s.polar, model: s.model, flip: s.polar ? Math.random() < 0.6 : false, used: false })).sort(() => Math.random() - 0.5);
    let chips = mkChips();
    const ref = (slot) => `<b>${slot.spec.ref}</b>`;
    const need = (slot) => `${byId[slot.spec.part].vi} ${slot.spec.val}`;
    const drawTray = () => {
      const left = chips.filter((c) => !c.used);
      document.getElementById('tray').innerHTML = left.length
        ? left.map((c) => `<button data-k="${c.k}" class="${sel === c ? 'on' : ''}"><span>${esc(byId[c.part].vi)}</span><small>${esc(c.val)}${c.polar ? ' · có cực' : ''}</small></button>`).join('')
        : '<div class="done">Đã lắp hết linh kiện.</div>';
    };
    let snd = null;
    const stopSnd = () => { if (snd) { snd.stop(); snd = null; } };
    const onChange = (s) => {
      if (!s.powered) stopSnd();
      const pw = document.getElementById('pwr');
      if (!pw) return;
      document.getElementById('prog').textContent = ` · Đúng ${s.ok}/${s.total}${s.reversed.length ? ` · Ngược: ${s.reversed.join(', ')}` : ''}`;
      pw.textContent = s.powered ? 'Ngắt nguồn' : 'Cấp nguồn';
      pw.classList.toggle('ready', s.ok === s.total && !s.powered);
    };
    const removeAct = (slot) => ({ label: 'Tháo ra', fn: () => { A.unplace(slot); const c = chips.find((x) => x === slot.chip); if (c) c.used = false; drawTray(); } });
    A = mod.mount3D(stage, b, {
      onChange,
      onTapSlot(slot) {
        if (!sel) return toast(`${ref(slot)}: cần ${esc(need(slot))}. Chọn linh kiện ở khay bên dưới.`);
        if (!A.matches(sel, slot)) return toast(`Sai chỗ. ${ref(slot)} cần ${esc(need(slot))}, không phải ${esc(byId[sel.part].vi)} ${esc(sel.val)}.`);
        A.place(slot, sel); sel.used = true; sel = null; A.select(null); drawTray();
        if (slot.flip) toast(`⚠️ ${ref(slot)} lắp NGƯỢC chiều. ${POLAR_TIP[slot.spec.model] || ''} Chạm vào linh kiện để xoay.`);
        else toast(`Đúng: ${ref(slot)} ${esc(need(slot))}.${slot.spec.polar ? ' Đúng chiều.' : ''}`);
      },
      onTapPlaced(slot) {
        if (slot.spec.polar) {
          A.flip(slot);
          return toast(slot.flip ? `${ref(slot)} đang NGƯỢC. ${POLAR_TIP[slot.spec.model] || ''}` : `${ref(slot)} đã đúng chiều.`, removeAct(slot));
        }
        toast(`${ref(slot)}: ${esc(need(slot))}`, removeAct(slot));
      },
    });
    cleanup = () => { stopSnd(); A.dispose(); };
    drawTray(); onChange(A.state());
    document.getElementById('tray').onclick = (e) => {
      const bt = e.target.closest('button'); if (!bt) return;
      const c = chips.find((x) => x.k == bt.dataset.k);
      sel = sel === c ? null : c; A.select(sel); drawTray();
      if (sel) toast(`Đã chọn ${esc(byId[c.part].vi)} ${esc(c.val)}. Chỗ phù hợp sáng vàng trên bo.`);
    };
    document.getElementById('auto').onclick = () => {
      const free = A.slots.filter((s) => !s.placed);
      free.forEach((slot, i) => setTimeout(() => {
        const c = chips.find((x) => !x.used && A.matches(x, slot));
        if (c) { c.flip = false; c.used = true; }
        A.place(slot, c || { flip: false }); drawTray();
      }, i * 160));
      A.slots.filter((s) => s.placed && s.flip).forEach((s) => A.flip(s));
      sel = null; A.select(null);
    };
    document.getElementById('clr').onclick = () => { A.slots.forEach((s) => A.unplace(s)); chips = mkChips(); sel = null; A.select(null); A.power(false); drawTray(); };
    document.getElementById('pwr').onclick = () => {
      const s = A.state();
      if (s.powered) return A.power(false);
      if (s.ok < s.total) return toast(s.reversed.length ? `Chưa cấp nguồn được: ${s.reversed.join(', ')} đang lắp ngược.` : `Còn ${s.total - s.placed} linh kiện chưa lắp.`);
      A.power(true);
      const P = b.power;
      if (P.sound === 'siren') snd = siren({ fLow: 650, fHigh: 1300, rate: 1 });
      else if (P.sound === 'music') snd = music();
      const extra = P.relay ? ' Relay K1 đóng, COM nối NO.'
        : P.chase ? ' 555 phát xung, CD4017 bật lần lượt 10 LED thành vòng chạy.'
        : P.alt ? ' Q1 và Q2 thay nhau dẫn, hai LED nháy luân phiên.'
        : P.sound === 'siren' ? ' Loa hú lên xuống theo nhịp U1, LED1 nháy theo U1.'
        : P.blink ? ' LED nháy theo xung chân 3 của 555.' : '';
      toast(`${esc(P.label)}: mạch chạy.${extra}${P.sound ? ' Bật tiếng điện thoại để nghe loa.' : ''}`);
    };
    document.getElementById('hint').onclick = () => toast('Kéo 1 ngón để xoay, 2 ngón để phóng to/di chuyển. Linh kiện có cực phải lắp đúng chiều theo dấu trên mạch in; chạm vào linh kiện đã lắp để xoay chiều.');
  } catch (err) {
    console.error(err);
    document.getElementById('stage').innerHTML = `<div class="loading">Không tải được 3D trên máy này (${esc(err.message)}). Phần Tra cứu, Bảng mạch và Mô phỏng vẫn dùng bình thường.</div>`;
    const tr = document.querySelector('.v3d .tray'); if (tr) tr.style.display = 'none';
    const hb = document.getElementById('hint'); if (hb) hb.style.display = 'none';
  }
}

// ---------- MÔ PHỎNG ----------
function viewSims() {
  setTab('sim');
  main.innerHTML = header('Mô phỏng', '电路仿真 · Chỉnh thông số và xem mạch phản ứng') +
    group('Tự động hóa PLC', SIMS.filter((s) => s.group === 'plc'), true) +
    group('Mạch điện tử', SIMS.filter((s) => s.group !== 'plc'));
  function group(title, list, isNew) {
    return `<h2 class="sec-h">${title}</h2><div class="list">${list.map((s) => `<a class="card board" href="#/sim/${s.id}"><div class="ct"><div class="nm">${esc(s.vi)} <span class="zh">${esc(s.zh)}</span>${isNew ? '<span class="new">MỚI</span>' : ''}</div>${s.sub ? `<div class="en">${esc(s.sub)}</div>` : ''}</div><span class="go">›</span></a>`).join('')}</div>`;
  }
}
function viewSim(id) {
  setTab('sim');
  const s = SIMS.find((x) => x.id === id);
  if (!s) return viewSims();
  main.innerHTML = header(`${esc(s.vi)} <span class="zh">${esc(s.zh)}</span>`, '', '#/sim') + '<div class="sim" id="sim"></div>';
  cleanup = mountSim(id, document.getElementById('sim'));
}

// ---------- định tuyến ----------
function route() {
  if (cleanup) { try { cleanup(); } catch (e) {} cleanup = null; }
  const [, a, b] = (location.hash || '#/').split('/');
  window.scrollTo(0, 0);
  if (a === 'lk' && b) return viewPart(b);
  if (a === 'mach') return b ? viewBoard(b) : viewBoards();
  if (a === '3d') return view3D(b);
  if (a === 'sim') return b ? viewSim(b) : viewSims();
  viewList();
}
window.addEventListener('hashchange', route);
route();
document.getElementById('ver').textContent = 'v' + VERSION;

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('./sw.js');
