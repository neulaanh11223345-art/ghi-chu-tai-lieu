// Lập trình PLC: tự soạn sơ đồ thang (LAD) trên lưới rồi chạy với máy chiết rót.
// Lưới mỗi network: cột 0 tới 4 là tiếp điểm, hộp định thời, bộ đếm; cột 5 là cuộn dây.
// Đường nối dọc đặt ở ranh giới giữa hai cột để rẽ nhánh song song.

import { plantSVG, bottleSVG, FX, BELT, TAGS, num, badge0 } from './plc.js';

const COLS = 6, LAST = 5, MAXR = 4;
const CW = 56, RH = 58, X0 = 8, Y0 = 30;
const W = X0 + COLS * CW + 8;
const KEY = 'plc-prog-v1';

// ---------- địa chỉ ----------
const INS = ['I0.0', 'I0.1', 'I0.2', 'I0.3'];
const OUTS = ['Q0.0', 'Q0.1', 'Q0.2'];
const MS = ['M0.0', 'M0.1', 'M0.2', 'M0.3', 'M0.4', 'M0.5', 'M0.6', 'M0.7'];
const TS = ['T1', 'T2', 'T3', 'T4'];
const CS = ['C1', 'C2', 'C3', 'C4'];
const SYM = { 'I0.0': 'Nut_Start', 'I0.1': 'Nut_Stop', 'I0.2': 'CB_Chai', 'I0.3': 'Nut_Reset', 'Q0.0': 'Bang_tai', 'Q0.1': 'Van_rot', 'Q0.2': 'Den_xong' };
const symOf = (a) => SYM[a] || '';
const addrTxt = (a) => (/^[IQM]/.test(a) ? '%' + a : a);

// ---------- loại phần tử ----------
const KINDS = {
  NO: { vi: 'Tiếp điểm thường hở', ops: [...INS, ...OUTS, ...MS, ...TS, ...CS] },
  NC: { vi: 'Tiếp điểm thường đóng', ops: [...INS, ...OUTS, ...MS, ...TS, ...CS] },
  P: { vi: 'Sườn lên (P)', ops: [...INS, ...OUTS, ...MS, ...TS, ...CS] },
  N: { vi: 'Sườn xuống (N)', ops: [...INS, ...OUTS, ...MS, ...TS, ...CS] },
  TON: { vi: 'Định thời trễ đóng TON', ops: TS },
  TOF: { vi: 'Định thời trễ ngắt TOF', ops: TS },
  CTU: { vi: 'Bộ đếm lên CTU', ops: CS },
  wire: { vi: 'Dây nối ngang', ops: [] },
  coil: { vi: 'Cuộn dây', ops: [...OUTS, ...MS] },
  S: { vi: 'Cuộn Set (S): bật và giữ', ops: [...OUTS, ...MS] },
  R: { vi: 'Cuộn Reset (R): tắt', ops: [...OUTS, ...MS] },
  RC: { vi: 'Xóa bộ đếm / định thời', ops: [...CS, ...TS] },
};
const LOGIC_KINDS = ['wire', 'NO', 'NC', 'P', 'N', 'TON', 'TOF', 'CTU'];
const OUT_KINDS = ['coil', 'S', 'R', 'RC'];

// ---------- chương trình ----------
const cell = (t, a, x = {}) => ({ t, a, ...x });
const wire = () => ({ t: 'wire' });
const blankRow = () => Array(COLS).fill(null);
const blankNet = () => ({ rows: [blankRow()], links: [] });

// Chương trình mẫu: làm đúng đề bài, giống bản demo.
export function sampleProgram() {
  const net = (rows, links = []) => ({ rows, links: rows.slice(1).map((_, r) => Array.from({ length: COLS }, (_, b) => links.some(([lr, lb]) => lr === r && lb === b))) });
  const pad = (arr) => { const r = blankRow(); arr.forEach((c, i) => (r[i] = c)); return r; };
  return {
    nets: [
      net([pad([cell('NO', 'I0.0'), cell('NC', 'I0.1'), cell('NC', 'C1'), wire(), wire(), cell('coil', 'M0.0')]), pad([cell('NO', 'M0.0')])], [[0, 1]]),
      net([pad([cell('NO', 'M0.0'), cell('NC', 'M0.1'), wire(), wire(), wire(), cell('coil', 'Q0.0')])]),
      net([pad([cell('NO', 'M0.0'), cell('P', 'I0.2'), cell('NC', 'T1'), wire(), wire(), cell('coil', 'M0.1')]), pad([null, cell('NO', 'M0.1')])], [[0, 1], [0, 2]]),
      net([pad([cell('NO', 'M0.1'), cell('TON', 'T1', { pt: 2 })])]),
      net([pad([cell('NO', 'M0.1'), wire(), wire(), wire(), wire(), cell('coil', 'Q0.1')])]),
      net([pad([cell('NO', 'T1'), cell('CTU', 'C1', { pv: 3 })]), pad([cell('NO', 'I0.3'), wire(), wire(), wire(), wire(), cell('RC', 'C1')])]),
      net([pad([cell('NO', 'C1'), wire(), wire(), wire(), wire(), cell('coil', 'Q0.2')])]),
    ],
  };
}

function normalize(prog) {
  if (!prog || !Array.isArray(prog.nets)) return { nets: [blankNet()] };
  prog.nets.forEach((n) => {
    n.rows = (n.rows || [blankRow()]).slice(0, MAXR).map((r) => Array.from({ length: COLS }, (_, c) => (r && r[c]) || null));
    if (!n.rows.length) n.rows.push(blankRow());
    n.links = Array.from({ length: n.rows.length - 1 }, (_, r) => Array.from({ length: COLS }, (_, b) => !!(n.links && n.links[r] && n.links[r][b])));
  });
  if (!prog.nets.length) prog.nets.push(blankNet());
  return prog;
}

// ---------- bộ chạy chương trình (dùng chung cho chạy trực tiếp và chấm bài) ----------
// keep: bộ chạy cũ, để sửa chương trình lúc đang RUN mà không mất trạng thái (sửa trực tuyến)
export function makeRuntime(prog, keep) {
  const V = keep ? keep.V : {};
  const T = keep ? keep.T : {}, C = keep ? keep.C : {};
  const mem = keep ? keep.mem : {};
  if (!keep) {
    [...INS, ...OUTS, ...MS].forEach((a) => (V[a] = 0));
    TS.forEach((a) => (T[a] = { et: 0, q: 0, pt: 0, type: '' }));
    CS.forEach((a) => (C[a] = { cv: 0, q: 0, pv: 0, prev: 0 }));
  }
  const get = (a) => (T[a] ? T[a].q : C[a] ? C[a].q : V[a]) ? 1 : 0;
  // trạng thái để tô màu: vào/ra từng ô, giá trị nút ở từng ranh giới
  const live = prog.nets.map((n) => ({ pin: n.rows.map(() => Array(COLS).fill(false)), pout: n.rows.map(() => Array(COLS).fill(false)), node: n.rows.map(() => Array(COLS).fill(false)) }));
  // nhóm hàng nối với nhau ở mỗi ranh giới
  const groups = prog.nets.map((n) => Array.from({ length: COLS }, (_, b) => {
    const g = n.rows.map((_, r) => r);
    for (let r = 0; r < n.rows.length - 1; r++) if (n.links[r][b]) g[r + 1] = g[r];
    return g;
  }));

  function evalCell(c, pin, key, dt) {
    if (!c) return false;
    switch (c.t) {
      case 'wire': return pin;
      case 'NO': return pin && !!get(c.a);
      case 'NC': return pin && !get(c.a);
      case 'P': case 'N': {
        const cur = get(c.a), prev = mem[key] ?? cur;
        mem[key] = cur;
        return pin && (c.t === 'P' ? cur && !prev : !cur && prev);
      }
      case 'TON': {
        const t = T[c.a]; t.pt = c.pt; t.type = 'TON';
        if (pin) t.et = Math.min(c.pt, t.et + dt); else t.et = 0;
        t.q = pin && t.et >= c.pt ? 1 : 0;
        return !!t.q;
      }
      case 'TOF': {
        const t = T[c.a]; t.pt = c.pt; t.type = 'TOF';
        if (pin) { t.et = 0; t.q = 1; } else if (t.q) { t.et = Math.min(c.pt, t.et + dt); if (t.et >= c.pt) t.q = 0; }
        return !!t.q;
      }
      case 'CTU': {
        const k = C[c.a]; k.pv = c.pv;
        if (pin && !k.prev) k.cv = Math.min(32767, k.cv + 1);
        k.prev = pin ? 1 : 0;
        k.q = k.cv >= c.pv ? 1 : 0;
        return !!k.q;
      }
      case 'coil': V[c.a] = pin ? 1 : 0; return pin;
      case 'S': if (pin) V[c.a] = 1; return pin;
      case 'R': if (pin) V[c.a] = 0; return pin;
      case 'RC':
        if (pin) {
          if (C[c.a]) { C[c.a].cv = 0; C[c.a].q = 0; }
          if (T[c.a]) { T[c.a].et = 0; T[c.a].q = 0; }
        }
        return pin;
    }
    return false;
  }

  function scan(dt) {
    prog.nets.forEach((n, ni) => {
      const L = live[ni], R = n.rows.length;
      let inp = Array(R).fill(true);
      for (let c = 0; c < COLS; c++) {
        const out = Array(R);
        for (let r = 0; r < R; r++) {
          L.pin[r][c] = inp[r];
          out[r] = evalCell(n.rows[r][c], inp[r], `${ni}.${r}.${c}`, dt);
          L.pout[r][c] = out[r];
        }
        if (c < LAST) {
          const g = groups[ni][c + 1], val = {};
          for (let r = 0; r < R; r++) val[g[r]] = val[g[r]] || out[r];
          inp = out.map((_, r) => !!val[g[r]]);
          for (let r = 0; r < R; r++) L.node[r][c + 1] = inp[r];
        }
      }
    });
  }
  return { V, T, C, mem, get, scan, live };
}

// ---------- máy chiết rót ----------
export function makePlant(initial) {
  const SPEED = 55, RATE = 0.45;
  const p = {
    bottles: (initial || [FX - 70, FX - 160, FX - 250]).map((x) => ({ x, fill: 0 })),
    spill: 0, beltOff: 0, fan: 0, t: 0, over: 0,
  };
  p.all = p.bottles.slice();
  p.step = (dt, V) => {
    p.t += dt;
    if (V['Q0.0']) { p.bottles.forEach((b) => (b.x += SPEED * dt)); p.beltOff -= SPEED * dt; p.fan += dt * 12; }
    p.bottles = p.bottles.filter((b) => b.x < 400);
    const minX = Math.min(...p.bottles.map((b) => b.x));
    if (minX > -60) { const b = { x: minX - 90, fill: 0 }; p.bottles.push(b); p.all.push(b); }
    const under = p.bottles.find((b) => b.x >= FX - 2 && b.x <= FX + 14);
    V['I0.2'] = under ? 1 : 0;
    if (V['Q0.1']) {
      if (under) {
        under.fill = Math.min(1, under.fill + RATE * dt);
        if (under.fill > 0.95 && !under.over) { under.over = true; p.over++; }
      } else p.spill += dt;
    }
  };
  return p;
}

// ---------- chấm bài: chạy thử chương trình không cần màn hình ----------
export function gradeProgram(prog) {
  const H = 0.02;
  const run = (script, until) => {
    const rt = makeRuntime(prog), pl = makePlant();
    const log = [];
    let t = 0;
    while (t < until - 1e-9) {
      for (const s of script) if (t >= s.at && t < s.at + s.dur) rt.V[s.in] = 1; else if (t >= s.at + s.dur && t < s.at + s.dur + H * 1.5) rt.V[s.in] = 0;
      pl.step(H, rt.V); rt.scan(H); t += H;
      log.push({ t, q0: rt.V['Q0.0'], q1: rt.V['Q0.1'], q2: rt.V['Q0.2'] });
    }
    return { rt, pl, log };
  };
  const res = [];
  const ok = (pass, title, why) => res.push({ pass, title, why });
  // Lần chạy chính: bấm START, chờ 30 giây, rồi RESET và START lại
  const main = run([{ in: 'I0.0', at: 0.5, dur: 0.2 }, { in: 'I0.3', at: 30, dur: 0.2 }, { in: 'I0.0', at: 31, dur: 0.2 }], 32.5);
  const at = (L, s) => L.find((x) => x.t >= s - 1e-9) || L[L.length - 1];
  const beltOn = main.log.find((x) => x.t > 0.5 && x.q0);
  ok(!!beltOn && beltOn.t <= 1.5, 'Bấm START thì băng tải chạy', beltOn ? (beltOn.t - 0.5 < 0.1 ? 'Băng tải chạy ngay khi bấm.' : `Băng tải chạy sau ${num(beltOn.t - 0.5)} s.`) : 'Băng tải không chạy.');
  const mainTo30 = main.log.filter((x) => x.t <= 30);
  ok(main.pl.spill < 0.05, 'Không rót ra ngoài chai', main.pl.spill < 0.05 ? 'Van chỉ mở khi có chai dưới vòi.' : `Van mở khi không có chai khoảng ${num(main.pl.spill)} s.`);
  const filled = main.pl.all.filter((b) => b.fill > 0.02);
  const bad = filled.filter((b) => b.fill < 0.8 || b.fill > 0.95);
  ok(filled.length > 0 && !bad.length, 'Mỗi chai rót đủ 2 giây, không tràn', !filled.length ? 'Chưa rót chai nào.' : bad.length ? `${bad.length} chai sai mức: ${bad.map((b) => Math.round(b.fill * 100) + '%').join(', ')} (cần 80 tới 95%).` : `Các chai đầy ${filled.map((b) => Math.round(b.fill * 100) + '%').join(', ')}.`);
  const full = main.pl.all.filter((b) => b.fill >= 0.8).length;
  const e30 = at(mainTo30, 30);
  ok(full === 3 && e30.q2 && !e30.q0 && !e30.q1, 'Đủ 3 chai thì dừng và bật đèn xong', `Sau 30 s: ${full} chai đầy, băng tải ${e30.q0 ? 'chạy' : 'dừng'}, van ${e30.q1 ? 'mở' : 'đóng'}, đèn xong ${e30.q2 ? 'sáng' : 'tắt'}.`);
  const e32 = at(main.log, 32.4);
  ok(!e32.q2 && !!e32.q0, 'RESET rồi START thì chạy mẻ mới', `Sau RESET và START: đèn xong ${e32.q2 ? 'vẫn sáng' : 'tắt'}, băng tải ${e32.q0 ? 'chạy' : 'không chạy'}.`);
  // Lần chạy thứ hai: bấm STOP giữa lúc đang rót
  const stop = run([{ in: 'I0.0', at: 0.5, dur: 0.2 }, { in: 'I0.1', at: 2.5, dur: 0.2 }], 5);
  const after = stop.log.filter((x) => x.t >= 3.0);
  const stopped = after.every((x) => !x.q0 && !x.q1);
  ok(stopped, 'Bấm STOP thì dừng ngay, kể cả khi đang rót', stopped ? 'Băng tải và van tắt trong 0,5 s và không tự chạy lại.' : 'Sau khi bấm STOP, băng tải hoặc van vẫn chạy.');
  return res;
}

// ---------- vẽ ----------
const cx = (c) => X0 + c * CW;
const cy = (r) => Y0 + r * RH;
function cellSVG(c, ni, r, ci, editing) {
  const x = cx(ci), y = cy(r), id = `c${ni}_${r}_${ci}`;
  const hit = `<rect class="hit" x="${x}" y="${y - RH / 2 + 2}" width="${CW}" height="${RH - 4}" data-cell="${ni},${r},${ci}"/>`;
  if (!c) return `<g id="${id}" class="ce emp">${editing ? `<rect class="ph" x="${x + 6}" y="${y - 12}" width="${CW - 12}" height="24" rx="5"/><text class="pls" x="${x + CW / 2}" y="${y + 5}" text-anchor="middle">+</text>` : ''}${hit}</g>`;
  const li = (x1, x2) => `<line class="li" x1="${x}" y1="${y}" x2="${x1}" y2="${y}"/>` + (x2 != null ? `<line class="lo" x1="${x2}" y1="${y}" x2="${x + CW}" y2="${y}"/>` : '');
  const lab = (a) => `<text class="ad" x="${x + CW / 2}" y="${y - 15}" text-anchor="middle">${addrTxt(a)}</text>` + (symOf(a) ? `<text class="sy" x="${x + CW / 2}" y="${y + 22}" text-anchor="middle">${symOf(a)}</text>` : '');
  let body = '';
  if (c.t === 'wire') body = `<line class="li" x1="${x}" y1="${y}" x2="${x + CW / 2}" y2="${y}"/><line class="lo" x1="${x + CW / 2}" y1="${y}" x2="${x + CW}" y2="${y}"/>`;
  else if (['NO', 'NC', 'P', 'N'].includes(c.t)) {
    const a = x + 20, b = x + 36;
    body = li(a, b) + `<g class="sym"><rect class="hl" x="${a - 3}" y="${y - 11}" width="${b - a + 6}" height="22" rx="3"/><line class="bar" x1="${a}" y1="${y - 9}" x2="${a}" y2="${y + 9}"/><line class="bar" x1="${b}" y1="${y - 9}" x2="${b}" y2="${y + 9}"/>` +
      (c.t === 'NC' ? `<line class="bar" x1="${a + 2}" y1="${y + 8}" x2="${b - 2}" y2="${y - 8}"/>` : '') +
      (c.t === 'P' || c.t === 'N' ? `<text class="pp" x="${(a + b) / 2}" y="${y + 3.5}" text-anchor="middle">${c.t}</text>` : '') + '</g>' + lab(c.a);
  } else if (OUT_KINDS.includes(c.t)) {
    const m = x + CW / 2;
    body = li(m - 9) + `<g class="sym"><path class="bar cl" d="M${m - 5},${y - 10} Q${m - 11},${y} ${m - 5},${y + 10} M${m + 5},${y - 10} Q${m + 11},${y} ${m + 5},${y + 10}" fill="none"/>` +
      (c.t !== 'coil' ? `<text class="pp" x="${m}" y="${y + 3.5}" text-anchor="middle" style="font-size:${c.t === 'RC' ? 7 : 10}px">${c.t}</text>` : '') + '</g>' + lab(c.a);
  } else {
    const bx = x + 5, bw = CW - 10;
    const val = c.t === 'CTU' ? `PV ${c.pv}` : `PT ${num(c.pt)}s`;
    body = li(bx, bx + bw) + `<g class="sym bx"><rect class="box" x="${bx}" y="${y - 16}" width="${bw}" height="38" rx="3"/><text class="bt" x="${x + CW / 2}" y="${y - 6}" text-anchor="middle">${c.t}</text>` +
      `<text class="ad" x="${x + CW / 2}" y="${y + 5}" text-anchor="middle">${val}</text><text class="val" id="v${ni}_${r}_${ci}" x="${x + CW / 2}" y="${y + 16}" text-anchor="middle"></text></g>` +
      `<text class="ad" x="${x + CW / 2}" y="${y - 20}" text-anchor="middle">${c.a}</text>`;
  }
  return `<g id="${id}" class="ce k-${c.t}">${body}${hit}</g>`;
}
function netSVG(n, ni, editing) {
  const R = n.rows.length, h = Y0 + (R - 1) * RH + 30;
  let s = `<svg class="lad led" viewBox="0 0 ${W} ${h}"><line class="rail" x1="${X0}" y1="${Y0 - 20}" x2="${X0}" y2="${cy(R - 1) + 20}"/>`;
  n.rows.forEach((row, r) => row.forEach((c, ci) => (s += cellSVG(c, ni, r, ci, editing))));
  n.links.forEach((lr, r) => lr.forEach((on, b) => { if (on && b > 0) s += `<line class="lk" id="k${ni}_${r}_${b}" x1="${cx(b)}" y1="${cy(r)}" x2="${cx(b)}" y2="${cy(r + 1)}"/>`; }));
  return s + '</svg>';
}

// ---------- giao diện ----------
export function simPLCEditor(el) {
  let prog;
  try { prog = normalize(JSON.parse(localStorage.getItem(KEY))); } catch { prog = normalize(null); }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(prog)); } catch { /* bộ nhớ đầy */ } };

  el.innerHTML = `
  <div class="plc ple">
    <div class="plant-wrap">${plantSVG()}</div>
    <div class="plc-btns">
      <button class="pb go" data-in="I0.0">${badge0(1)} START</button>
      <button class="pb st" data-in="I0.1">${badge0(2)} STOP</button>
      <button class="pb rs" data-in="I0.3">${badge0(4)} RESET</button>
    </div>
    <details class="box task" open><summary><b>Đề bài: dây chuyền chiết rót</b></summary>
      <ol>
        <li>Bấm START (I0.0) thì băng tải (Q0.0) chạy.</li>
        <li>Cảm biến (I0.2) thấy chai: dừng băng tải, mở van (Q0.1) đúng 2 giây, rồi chạy tiếp.</li>
        <li>Rót đủ 3 chai thì dừng hẳn và bật đèn xong (Q0.2).</li>
        <li>Bấm STOP (I0.1) thì dừng ngay lúc nào cũng được. RESET (I0.3) xóa bộ đếm.</li>
      </ol>
      <p class="hint">Gợi ý: tự giữ bằng M0.0, sườn lên P để mỗi chai chỉ rót một lần, TON cho 2 giây, CTU để đếm. Bí thì bấm "Nạp bài mẫu" để xem lời giải.</p>
    </details>
    <div class="plc-bar"><span>CPU giả lập · OB1 · LAD</span><span id="runchip" class="chip ps">■ STOP</span></div>
    <div class="ple-run"><button class="btn" id="run">▶ Chạy (RUN)</button><button class="btn ghost" id="grade">Chấm bài</button></div>
    <div class="cap" id="msg"></div>
    <div class="lad-wrap ple-lad" id="lad"></div>
    <div class="ple-tools"><button class="btn ghost" id="addnet">+ Thêm network</button></div>
    <div class="ple-tools"><button class="btn ghost" id="sample">Nạp bài mẫu</button><button class="btn ghost" id="clear">Xóa hết</button></div>
    <div class="box" id="gradebox" hidden><h2>Kết quả chấm bài</h2><ul class="grade" id="gradel"></ul></div>
    <div class="box"><h2>Bảng theo dõi</h2><table class="watch" id="watch"></table></div>
    <p class="hint">Cách dùng: chạm vào một ô trên lưới để đặt tiếp điểm, hộp định thời, bộ đếm hoặc cuộn dây. Cột cuối là cột cuộn dây. Muốn mắc song song thì thêm hàng rồi bật đường nối dọc ở ô đó. Xong bấm RUN và dùng các nút START, STOP, RESET để thử với máy. Đang RUN vẫn sửa được: sửa xong là CPU chạy theo ngay, không cần dừng. Chương trình tự lưu trên máy này.</p>
  </div>
  <div class="sheet" id="sheet" hidden></div>`;
  const $ = (q) => el.querySelector(q);
  const svg = el.querySelector('svg.plant');
  svg.querySelector('#pBottles').insertAdjacentHTML('beforebegin', `<ellipse id="pPuddle" cx="${FX}" cy="${BELT + 2}" rx="0" ry="3" fill="#58b9ff" opacity=".8"/>`);
  const st = { running: false, t: 0, msgT: 0, sel: null, cache: new Map() };
  let rt = makeRuntime(prog), plant = makePlant();
  const held = {};

  // ----- vẽ lưới -----
  function renderLad() {
    $('#lad').innerHTML = prog.nets.map((n, ni) => `<section class="net" id="net${ni}"><div class="nh ple-nh"><b>Network ${ni + 1}</b>` +
      (`<span class="ple-nb"><button data-act="addrow" data-n="${ni}" ${n.rows.length >= MAXR ? 'disabled' : ''}>+ hàng</button><button data-act="delrow" data-n="${ni}" ${n.rows.length <= 1 ? 'disabled' : ''}>− hàng</button><button data-act="up" data-n="${ni}" ${ni === 0 ? 'disabled' : ''}>↑</button><button data-act="delnet" data-n="${ni}">Xóa</button></span>`) +
      `</div>${netSVG(n, ni, true)}</section>`).join('');
    st.cache.clear();
    
    $('#sample').disabled = st.running;
    $('#clear').disabled = st.running;
  }
  const say = (html, t = 4) => { $('#msg').innerHTML = html; st.msgT = t; };
  const idleMsg = () => (st.running
    ? '<span class="sn">RUN</span> Chương trình đang chạy. Bấm START, STOP, RESET để thử. Màu xanh là có dòng chảy qua. Sửa ô nào thì CPU chạy theo ngay.'
    : '<span class="sn">STOP</span> Chạm vào ô trên lưới để đặt phần tử. Cột cuối cùng là cột cuộn dây.');

  // ----- kiểm tra trước khi chạy -----
  function check() {
    const err = [], warn = [];
    let outs = 0;
    const boxes = {}, coils = {};
    prog.nets.forEach((n, ni) => n.rows.forEach((row, r) => row.forEach((c, ci) => {
      if (!c) return;
      const where = `Network ${ni + 1}, hàng ${r + 1}, cột ${ci + 1}`;
      if (c.t !== 'wire' && !c.a) err.push(`${where}: chưa chọn địa chỉ.`);
      if ((c.t === 'TON' || c.t === 'TOF') && !(c.pt > 0)) err.push(`${where}: thời gian PT phải lớn hơn 0.`);
      if (c.t === 'CTU' && !(c.pv > 0)) err.push(`${where}: giá trị đặt PV phải lớn hơn 0.`);
      if (['TON', 'TOF', 'CTU'].includes(c.t)) { if (boxes[c.a]) warn.push(`${c.a} được dùng ở hai hộp, kết quả sẽ sai.`); boxes[c.a] = 1; }
      if (c.t === 'coil') { if (coils[c.a]) warn.push(`Cuộn ${addrTxt(c.a)} có ở hai nơi, nơi sau sẽ ghi đè.`); coils[c.a] = 1; }
      if (OUT_KINDS.includes(c.t) || ['TON', 'TOF', 'CTU'].includes(c.t)) outs++;
    })));
    if (!outs) err.push('Chương trình chưa có cuộn dây hay hộp nào nên không điều khiển được gì.');
    return { err, warn: [...new Set(warn)] };
  }

  function setRun(on) {
    if (on) {
      const { err, warn } = check();
      if (err.length) { say(`<span class="sn">Lỗi</span> ${err.slice(0, 3).join(' ')}`, 8); return; }
      rt = makeRuntime(prog); plant = makePlant(); st.t = 0;
      st.running = true;
      say(warn.length ? `<span class="sn">Chú ý</span> ${warn.join(' ')}` : idleMsg(), warn.length ? 6 : 0);
    } else {
      st.running = false;
      [...OUTS, ...MS].forEach((a) => (rt.V[a] = 0));
      say(idleMsg(), 0);
    }
    closeSheet();
    $('#run').textContent = st.running ? '■ Dừng (STOP)' : '▶ Chạy (RUN)';
    $('#run').classList.toggle('stop', st.running);
    $('#runchip').textContent = st.running ? '● RUN' : '■ STOP';
    $('#runchip').classList.toggle('ps', !st.running);
    renderLad();
  }

  // ----- bảng sửa ô -----
  function openSheet(ni, r, ci) {
    st.sel = { ni, r, ci };
    el.querySelectorAll('.ce.sel').forEach((g) => g.classList.remove('sel'));
    const g = $(`#c${ni}_${r}_${ci}`); if (g) g.classList.add('sel');
    drawSheet();
    $('#sheet').hidden = false;
  }
  function closeSheet() {
    st.sel = null; $('#sheet').hidden = true;
    el.querySelectorAll('.ce.sel').forEach((g) => g.classList.remove('sel'));
  }
  function drawSheet() {
    const { ni, r, ci } = st.sel;
    const n = prog.nets[ni], c = n.rows[r][ci];
    const kinds = ci === LAST ? OUT_KINDS : LOGIC_KINDS;
    const kindLbl = { wire: '── Dây', NO: '-| |-', NC: '-|/|-', P: '-|P|-', N: '-|N|-', TON: 'TON', TOF: 'TOF', CTU: 'CTU', coil: '-( )-', S: '-(S)-', R: '-(R)-', RC: 'Xóa T/C' };
    let h = `<div class="sh-h"><b>Network ${ni + 1} · hàng ${r + 1} · cột ${ci + 1}${ci === LAST ? ' (cuộn dây)' : ''}</b><button class="sh-x" data-sh="close">Xong</button></div>`;
    h += `<div class="sh-k"><button data-k="" class="${!c ? 'on' : ''}">Trống</button>${kinds.map((k) => `<button data-k="${k}" class="${c && c.t === k ? 'on' : ''}">${kindLbl[k]}</button>`).join('')}</div>`;
    if (c) {
      h += `<div class="sh-d">${KINDS[c.t].vi}</div>`;
      const ops = KINDS[c.t].ops;
      if (ops.length) h += `<div class="sh-o">${ops.map((a) => `<button data-a="${a}" class="${c.a === a ? 'on' : ''}">${addrTxt(a)}${symOf(a) ? `<small>${symOf(a)}</small>` : ''}</button>`).join('')}</div>`;
      if (c.t === 'TON' || c.t === 'TOF') h += `<label class="sh-n">Thời gian PT (giây) <input type="text" inputmode="decimal" id="shpt" value="${num(c.pt)}"></label>`;
      if (c.t === 'CTU') h += `<label class="sh-n">Giá trị đặt PV <input type="text" inputmode="numeric" id="shpv" value="${c.pv}"></label>`;
    }
    const R = n.rows.length, lk = [];
    if (ci > 0 && r > 0) lk.push(['up', ci, r - 1, 'Nối lên ở bên trái']);
    if (ci > 0 && r < R - 1) lk.push(['dn', ci, r, 'Nối xuống ở bên trái']);
    if (ci < LAST && r > 0) lk.push(['up', ci + 1, r - 1, 'Nối lên ở bên phải']);
    if (ci < LAST && r < R - 1) lk.push(['dn', ci + 1, r, 'Nối xuống ở bên phải']);
    if (lk.length) h += `<div class="sh-l">${lk.map(([d, b, lr, lbl]) => `<label class="chk"><input type="checkbox" data-lb="${b}" data-lr="${lr}" ${n.links[lr][b] ? 'checked' : ''}> ${d === 'up' ? '↑' : '↓'} ${lbl}</label>`).join('')}</div>`;
    else if (R === 1) h += `<div class="sh-d">Muốn mắc song song: bấm "+ hàng" ở đầu network rồi bật đường nối dọc ở đây.</div>`;
    $('#sheet').innerHTML = h;
  }
  // Sửa lúc đang RUN: nạp ngay chương trình mới vào CPU, giữ nguyên trạng thái bit, bộ định thời, bộ đếm
  function online() {
    if (!st.running) return;
    rt = makeRuntime(prog, rt);
    // ngõ ra hoặc bit nhớ không còn cuộn nào ghi vào thì tắt, để thấy ngay kết quả của việc xóa cuộn
    const written = new Set();
    prog.nets.forEach((n) => n.rows.forEach((row) => { const c = row[LAST]; if (c && ['coil', 'S', 'R'].includes(c.t)) written.add(c.a); }));
    [...OUTS, ...MS].forEach((x) => { if (!written.has(x)) rt.V[x] = 0; });
    say('<span class="sn">RUN</span> Đã nạp thay đổi vào CPU, máy chạy theo chương trình mới.', 2.5);
  }
  function changed() { save(); online(); renderLad(); if (st.sel) { const g = $(`#c${st.sel.ni}_${st.sel.r}_${st.sel.ci}`); if (g) g.classList.add('sel'); drawSheet(); } }
  $('#sheet').addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (!b || !st.sel) return;
    const { ni, r, ci } = st.sel;
    const row = prog.nets[ni].rows[r];
    if (b.dataset.sh === 'close') return closeSheet();
    if (b.dataset.k != null) {
      const k = b.dataset.k, old = row[ci];
      if (!k) row[ci] = null;
      else {
        const ops = KINDS[k].ops;
        const a = old && ops.includes(old.a) ? old.a : ops[0];
        row[ci] = { t: k, ...(a ? { a } : {}) };
        if (k === 'TON' || k === 'TOF') row[ci].pt = old && old.pt ? old.pt : 2;
        if (k === 'CTU') row[ci].pv = old && old.pv ? old.pv : 3;
      }
      return changed();
    }
    if (b.dataset.a) { row[ci].a = b.dataset.a; return changed(); }
  });
  $('#sheet').addEventListener('change', (ev) => {
    if (!st.sel) return;
    const { ni, r, ci } = st.sel;
    const n = prog.nets[ni], c = n.rows[r][ci];
    const t = ev.target;
    if (t.dataset.lb) { n.links[+t.dataset.lr][+t.dataset.lb] = t.checked; return changed(); }
    if (t.id === 'shpt') { const v = Math.max(0.1, Math.min(600, parseFloat(String(t.value).replace(',', '.')) || 0)); c.pt = Math.round(v * 10) / 10; return changed(); }
    if (t.id === 'shpv') { c.pv = Math.max(1, Math.min(999, parseInt(t.value, 10) || 1)); return changed(); }
  });

  $('#lad').addEventListener('click', (ev) => {
    const btn = ev.target.closest('button[data-act]');
    if (btn) {
      const ni = +btn.dataset.n, n = prog.nets[ni];
      if (btn.dataset.act === 'addrow' && n.rows.length < MAXR) { n.rows.push(blankRow()); n.links.push(Array(COLS).fill(false)); }
      if (btn.dataset.act === 'delrow' && n.rows.length > 1) { n.rows.pop(); n.links.pop(); }
      if (btn.dataset.act === 'up' && ni > 0) [prog.nets[ni - 1], prog.nets[ni]] = [prog.nets[ni], prog.nets[ni - 1]];
      if (btn.dataset.act === 'delnet') {
        if (n.rows.some((rw) => rw.some(Boolean)) && !confirm(`Xóa Network ${ni + 1}?`)) return;
        prog.nets.splice(ni, 1); if (!prog.nets.length) prog.nets.push(blankNet());
      }
      closeSheet(); save(); online(); renderLad(); return;
    }
    const h = ev.target.closest('[data-cell]');
    if (!h) return;
    const [ni, r, ci] = h.dataset.cell.split(',').map(Number);
    openSheet(ni, r, ci);
  });
  $('#addnet').onclick = () => { prog.nets.push(blankNet()); save(); online(); renderLad(); const w = $('#lad'); w.scrollTop = w.scrollHeight; };
  $('#sample').onclick = () => {
    if (prog.nets.some((n) => n.rows.some((rw) => rw.some(Boolean))) && !confirm('Thay chương trình đang soạn bằng bài mẫu?')) return;
    prog = normalize(sampleProgram()); closeSheet(); save(); renderLad(); say('<span class="sn">Bài mẫu</span> Đã nạp lời giải 7 network. Bấm RUN rồi START để xem chạy.', 6);
  };
  $('#clear').onclick = () => { if (!confirm('Xóa toàn bộ chương trình?')) return; prog = normalize(null); closeSheet(); save(); renderLad(); };
  $('#run').onclick = () => setRun(!st.running);
  $('#grade').onclick = () => {
    const { err } = check();
    $('#gradebox').hidden = false;
    if (err.length) { $('#gradel').innerHTML = `<li class="no">Chương trình còn lỗi: ${err[0]}</li>`; return; }
    const res = gradeProgram(prog);
    const n = res.filter((x) => x.pass).length;
    $('#gradel').innerHTML = res.map((x) => `<li class="${x.pass ? 'yes' : 'no'}"><b>${x.pass ? '✓' : '✗'} ${x.title}</b><br><span>${x.why}</span></li>`).join('') +
      `<li class="sum ${n === res.length ? 'yes' : 'no'}">${n === res.length ? 'Đạt cả ' + n + ' yêu cầu. Chương trình làm đúng đề bài.' : `Đạt ${n}/${res.length} yêu cầu.`}</li>`;
    $('#gradebox').scrollIntoView && $('#gradebox').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  // ----- nút bấm trên máy -----
  el.querySelectorAll('.pb').forEach((b) => {
    const a = b.dataset.in;
    const down = (ev) => { ev.preventDefault(); rt.V[a] = 1; held[a] = { min: 0.15, up: false }; b.classList.add('dn'); };
    const up = () => { if (held[a]) held[a].up = true; b.classList.remove('dn'); };
    b.addEventListener('pointerdown', down);
    b.addEventListener('pointerup', up); b.addEventListener('pointerleave', up); b.addEventListener('pointercancel', up);
  });
  const release = (dt) => { for (const a in held) { const h = held[a]; h.min -= dt; if (h.up && h.min <= 0) { rt.V[a] = 0; delete held[a]; } } };

  // ----- cập nhật hình -----
  const setA = (node, a, v) => { if (!node) return; const k = node.id + a; if (st.cache.get(k) !== v) { st.cache.set(k, v); node.setAttribute(a, v); } };
  const tog = (node, c, on) => { if (!node) return; const k = node.id + '.' + c; if (st.cache.get(k) !== on) { st.cache.set(k, on); node.classList.toggle(c, on); } };
  const P$ = (id) => el.querySelector('#' + id);
  const pNodes = {};
  ['pBottles', 'pBeltTop', 'pFan', 'pValve', 'pValveL', 'pStream', 'pBeam', 'pSensL', 'pLRun', 'pLFill', 'pLDone', 'pCnt', 'pTbar', 'pTtxt', 'pCpuL', 'pCpuT', 'pPuddle'].forEach((k) => (pNodes[k] = P$(k)));
  function drawPlant() {
    const V = rt.V, p = plant;
    pNodes.pBottles.innerHTML = p.bottles.map((b) => bottleSVG({ x: b.x, fill: Math.min(b.fill, 1) }) + (b.over ? `<circle cx="${b.x.toFixed(1)}" cy="${BELT - 52}" r="4" fill="#58b9ff"/>` : '')).join('');
    setA(pNodes.pBeltTop, 'stroke-dashoffset', p.beltOff.toFixed(1));
    setA(pNodes.pFan, 'transform', `rotate(${((p.fan * 57.3) % 360).toFixed(0)})`);
    const vo = !!V['Q0.1'];
    setA(pNodes.pValve, 'fill', vo ? '#25c060' : '#7c8a95');
    setA(pNodes.pValveL, 'fill', vo ? '#3dff7a' : '#2a3a2f');
    setA(pNodes.pStream, 'opacity', vo ? '1' : '0');
    setA(pNodes.pStream, 'stroke-dashoffset', ((st.t * -40) % 11).toFixed(1));
    setA(pNodes.pPuddle, 'rx', Math.min(40, p.spill * 12).toFixed(1));
    const s = !!V['I0.2'];
    setA(pNodes.pBeam, 'opacity', s ? '1' : '.25');
    setA(pNodes.pSensL, 'fill', s ? '#ffd23a' : '#3b2a12');
    setA(pNodes.pLRun, 'fill', V['M0.0'] ? '#2bd46a' : '#2c3a33');
    setA(pNodes.pLFill, 'fill', V['M0.1'] ? '#ffc21a' : '#3a3424');
    setA(pNodes.pLDone, 'fill', V['Q0.2'] ? (Math.floor(st.t * 3) % 2 ? '#4aa8ff' : '#9fd3ff') : '#24303a');
    const c1 = rt.C.C1, t1 = rt.T.T1;
    pNodes.pCnt.textContent = c1.pv ? `${c1.cv} / ${c1.pv}` : String(c1.cv);
    setA(pNodes.pTbar, 'width', (t1.pt ? (t1.et / t1.pt) * 94 : 0).toFixed(1));
    pNodes.pTtxt.textContent = t1.pt ? `${num(t1.et)} / ${num(t1.pt)} s` : '';
    setA(pNodes.pCpuL, 'fill', st.running ? '#2bd46a' : '#f2b705');
    pNodes.pCpuT.textContent = st.running ? 'RUN' : 'STOP';
  }
  function drawLad() {
    if (!st.running) return;
    prog.nets.forEach((n, ni) => {
      const L = rt.live[ni];
      n.rows.forEach((row, r) => row.forEach((c, ci) => {
        if (!c) return;
        const g = P$(`c${ni}_${r}_${ci}`);
        tog(g, 'pin', L.pin[r][ci]); tog(g, 'pass', L.pout[r][ci]);
        if (['NO', 'NC', 'P', 'N'].includes(c.t)) { const v = rt.get(c.a); tog(g, 'on', c.t === 'NC' ? !v : !!v); }
        else if (OUT_KINDS.includes(c.t)) tog(g, 'on', L.pin[r][ci]);
        else if (c.t !== 'wire') {
          tog(g, 'on', L.pout[r][ci]);
          const v = P$(`v${ni}_${r}_${ci}`);
          const txt = c.t === 'CTU' ? `CV ${rt.C[c.a].cv}` : `${num(rt.T[c.a].et)} s`;
          if (v && v.textContent !== txt) v.textContent = txt;
        }
      }));
      n.links.forEach((lr, r) => lr.forEach((on, b) => { if (on && b > 0) tog(P$(`k${ni}_${r}_${b}`), 'pw', L.node[r][b]); }));
    });
  }
  function usedAddrs() {
    const s = new Set();
    prog.nets.forEach((n) => n.rows.forEach((row) => row.forEach((c) => c && c.a && s.add(c.a))));
    return s;
  }
  function drawWatch() {
    const used = usedAddrs();
    const row = (tag, name, addr, val, on) => `<tr><td>${tag}</td><td>${name}</td><td class="ad">${addr}</td><td><span class="bv ${on ? 'on' : ''}">${val}</span></td></tr>`;
    const tagOf = (a) => (TAGS[a] ? badge0(TAGS[a].n) : '');
    let html = [...INS, ...OUTS].map((a) => row(tagOf(a), symOf(a), '%' + a, rt.V[a] ? 'TRUE' : 'FALSE', rt.V[a])).join('');
    html += MS.filter((a) => used.has(a)).map((a) => row('', 'Bit nhớ', '%' + a, rt.V[a] ? 'TRUE' : 'FALSE', rt.V[a])).join('');
    html += TS.filter((a) => used.has(a)).map((a) => row('', `${a} ${rt.T[a].type || ''}`, `ET / Q`, `${num(rt.T[a].et)} s · ${rt.T[a].q ? 'TRUE' : 'FALSE'}`, rt.T[a].q)).join('');
    html += CS.filter((a) => used.has(a)).map((a) => row('', `${a} CTU`, `CV / Q`, `${rt.C[a].cv} · ${rt.C[a].q ? 'TRUE' : 'FALSE'}`, rt.C[a].q)).join('');
    if (st.watchHtml !== html) { st.watchHtml = html; $('#watch').innerHTML = html; }
  }

  // ----- vòng lặp -----
  let alive = true, last = performance.now();
  const step = (dt) => {
    const n = Math.max(1, Math.ceil(dt / 0.02));
    for (let i = 0; i < n; i++) {
      plant.step(dt / n, rt.V);
      if (st.running) rt.scan(dt / n);
    }
    st.t += dt;
  };
  const tick = (now) => {
    if (!alive) return;
    const real = Math.min(0.1, (now - last) / 1000); last = now;
    release(real);
    step(real);
    drawPlant(); drawLad(); drawWatch();
    if (st.msgT > 0) { st.msgT -= real; if (st.msgT <= 0) say(idleMsg(), 0); }
    requestAnimationFrame(tick);
  };
  renderLad(); say(idleMsg(), 0); drawPlant(); drawWatch();
  requestAnimationFrame(tick);
  el.__ple = { get prog() { return prog; }, set prog(p) { prog = normalize(p); renderLad(); }, rt: () => rt, plant: () => plant, setRun, step, check, openSheet, renderLad, st };
  return () => { alive = false; };
}
