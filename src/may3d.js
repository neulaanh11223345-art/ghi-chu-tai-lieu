// ===================== Mô hình 3D của chuyền · 产线3D模型 — phần dựng hình (v1.55) =====================
// Đọc một file mô hình (.json) gồm các khối đơn giản (hộp, trụ, ống, dải vật liệu…) rồi vẽ bằng three.js. Không biết gì về dữ liệu app:
// màn VIEWS.m3d trong app.html đưa vào qua X3D.doc() và X3D.dat(). tools/build.mjs ghép file này vào app ở chỗ /*@@MAY3D@@*/.
// Repo để công khai nên Ở ĐÂY KHÔNG CÓ số liệu máy thật: mỗi máy là một file .json do người dùng nhập trong app (README, mục Mô hình 3D).
// Cần window.THREE (three.js r147) và THREE.OrbitControls, để ở src/lib.
//
// Trục của máy, đơn vị mm: x dọc máy (nguyên liệu vào ở x = 0), y từ mặt sàn lên, z từ mặt tấm lưng ra phía người vận hành.
const X3D = (function () {
  const RAD = Math.PI / 180, MM = 0.001, bang = (o) => Object.assign(Object.create(null), o);
  // Tên màu dùng trong file mô hình: thân máy một tông ghi, chi tiết nhỏ có màu riêng
  const MAU = bang({
    lung: '#CDD1D4', lung2: '#BFC4C8', cot: '#A3AAB0', noc: '#B6BCC1', be: '#81898F', nhom: '#DDE1E4', thep: '#A2A9AF', thep2: '#B9BFC4', den: '#3A4046', cao: '#474B50',
    xanh: '#2C6BD1', vang: '#E3A41C', cam: '#E27A2B', trang: '#F3F5F6', tu: '#D9DDE0', dai: '#3F7F8A', curoa: '#2D3236', kinh: '#A9C9EE', coc: '#7FB4E8', luc: '#23A455', do: '#D93025'
  });
  const NHAN = '#13A594';
  let T, R, scene, cam, ctl, goc, lopNhan, sun, hemi, may = null, xg = null, may3 = null, L = {}, nhD = [], nhC = {}, nhX = [], nen = null;
  let D = {}, bay = null, chay = 0, cuoi = 0, pha = 0, ban = true, keo = false, bong = false, gon = false, khoa = '', gocNhin = '', chonGoi = null, coGL = null;
  const it = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- File mô hình ----------
  // { loai: 'mo-hinh-3d', phienBan: 1, chuyen: 'mã chuyền', ten: [vi, zh], dai, tong, cao (mm), buoc (một miếng dọc dải, mm), tam (z của tâm sản phẩm, mm),
  //   thongSo: [[[vi, zh], giá trị, đơn vị, 1 = đưa lên đầu màn]], ghiChu: [[vi, zh]],
  //   doan: [{ x0, x1, cao, ngan: [vi, zh], ten: [vi, zh] }],                      các đoạn máy từ đầu vào tới đầu ra
  //   vl: { mã: { ten, mau: '#rrggbb', kho, uoc, x: [từ, đến], cuon, viec } },     vật liệu
  //   cum: [{ id, loai, ngan, ten, ma, ts: [[[vi, zh], giá trị]], vl: [mã] }],     cụm máy bấm chọn được; loai là một khoá của X3D.LOAI
  //   khoi: [[lệnh, …]] }                                                          hình khối, vẽ đúng thứ tự
  // Lệnh:
  //   ['cum', id]  các khối sau thuộc cụm này, '' là không thuộc cụm nào      ['nen', 1 | 0]  khung và tấm lưng: chạm vào thì chọn đoạn
  //   ['h', x0, x1, y0, y1, z0, z1, màu, kính]                hộp             ['g', x, y, z0, z1, sx, sy, góc, màu, kính]  hộp xoay quanh tâm
  //   ['t', x, y, z0, z1, d, màu]          trụ vuông góc tấm lưng              ['o', xa, ya, xb, yb, z, d, màu]  ống nằm trong mặt đứng
  //   ['q', x, y, chiều, n, theo, [['h', dx, dy, z0, z1, sx, sy, góc, màu] | ['t', dx, dy, z0, z1, d, màu]]]
  //        phần quay; chiều 1 ngược kim đồng hồ; n nhịp một vòng; theo [tên đoạn đường, góc miếng vào bánh]
  //   ['c', x, y, d, rộng, vật liệu, chiều]  cuộn vật liệu (chiều 0: cuộn chờ)
  //   ['d', [[x, y, r]], rộng | [z0, z1] | [z0, z1, z0', z1'], màu, { vl, kin, buoc, im, hoi, z }]  dải mềm ôm qua các lô:
  //        r > 0 tâm lô bên trái hướng đi, r < 0 bên phải, 0 là điểm gãy; kin: vòng kín; im: đứng yên
  //   ['s', [[x, y, r]], bước, [dài, dày, rộng], màu, { ten, dau, gap: [tên đoạn, x], theo, xoay: [đầu, cuối], noi, z }]  miếng chạy minh hoạ;
  //        dau: bắt đầu luồng mới; gap: tới cuối đường thì gặp miếng của đoạn đó tại x; theo: là má kẹp của máy, chạy cùng nhịp đoạn có tên đó
  const GIOI = { khoi: 60000, diem: 60000, mieng: 40000, cum: 800, doan: 60, vl: 60 }, MA = /^[a-z][a-z0-9_-]{0,39}$/i;
  const hong = (vi, zh) => { throw new Error('File mô hình hỏng ở ' + vi + ' · 模型文件有误：' + zh); };
  function kiem(j) {
    if (!j || typeof j !== 'object' || j.loai !== 'mo-hinh-3d') throw new Error('Đây không phải file mô hình 3D · 不是3D模型文件');
    if (j.phienBan !== 1) throw new Error('File mô hình cần bản app mới hơn · 模型文件需要更新的应用版本');
    const so = (v, cho, a, b) => (typeof v === 'number' && v >= a && v <= b ? v : hong(cho, cho)), ds = (v, cho, n) => (Array.isArray(v) && v.length <= n ? v : hong(cho, cho));
    const chu = (v, n) => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '').slice(0, n || 120), hai = (v, n) => (Array.isArray(v) ? [chu(v[0], n), chu(v[1], n)] : [chu(v, n), '']), gt = (v) => (Array.isArray(v) ? hai(v, 400) : chu(v, 400));
    const ts = (v, cho) => ds(v || [], cho, 60).filter(Array.isArray).map((r) => [hai(r[0]), gt(r[1]), hai(r[2]), r[3] ? 1 : 0]);
    const m = { chuyen: chu(j.chuyen, 40).trim(), ten: hai(j.ten), dai: so(j.dai, 'dai', 500, 300000), cao: so(j.cao, 'cao', 200, 20000), buoc: so(j.buoc, 'buoc', 5, 5000), tam: so(j.tam === undefined ? 250 : j.tam, 'tam', -5000, 5000), thongSo: ts(j.thongSo, 'thongSo'), ghiChu: ds(j.ghiChu || [], 'ghiChu', 20).map((x) => hai(x, 1200)) };
    m.tong = so(j.tong === undefined ? m.dai : j.tong, 'tong', m.dai, 400000);
    m.doan = ds(j.doan, 'doan', GIOI.doan).map((d, i) => ({ x0: so(d && d.x0, 'doan ' + (i + 1), -1e5, 4e5), x1: so(d.x1, 'doan ' + (i + 1), d.x0 + 1, 4e5), cao: so(d.cao, 'doan ' + (i + 1), 1, 20000), ngan: hai(d.ngan), ten: hai(d.ten) }));
    if (!m.doan.length) hong('doan', 'doan');
    m.vl = bang(); const vls = Object.keys(j.vl || {}); if (vls.length > GIOI.vl) hong('vl', 'vl');
    vls.forEach((id) => { const v = j.vl[id], cho = 'vl ' + id.slice(0, 40); if (!MA.test(id) || !v || !/^#[0-9a-f]{6}$/i.test(v.mau)) hong(cho, cho); m.vl[id] = { ten: hai(v.ten), mau: v.mau, kho: so(v.kho === undefined ? 0 : v.kho, cho, 0, 20000), uoc: v.uoc ? 1 : 0, x: v.x ? [so(v.x[0], cho, -1e5, 4e5), so(v.x[1], cho, -1e5, 4e5)] : [0, m.dai], cuon: gt(v.cuon), viec: hai(v.viec, 600) }; });
    m.cum = bang();
    ds(j.cum || [], 'cum', GIOI.cum).forEach((c, i) => { const cho = 'cum ' + (i + 1); if (!c || typeof c.id !== 'string' || !MA.test(c.id) || m.cum[c.id]) hong(cho, cho); m.cum[c.id] = { id: c.id, loai: LOAI[c.loai] ? c.loai : 'khac', ngan: hai(c.ngan), ten: hai(c.ten), ma: chu(c.ma, 60), ts: ts(c.ts, cho), vl: ds(c.vl || [], cho, GIOI.vl).filter((v) => m.vl[v]), x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, z1: 0 }; });
    m.khoi = ds(j.khoi, 'khoi', GIOI.khoi);
    return m;
  }
  // Loại cụm: [tên Việt, tên Trung, thứ tự giữ chỗ khi nhãn chen nhau (nhỏ được trước), 1 = cụm phụ]
  const LOAI = bang({
    in: ['Máy in phun', '喷码机', 0], cat: ['Dao, ép, hàn', '切刀·压合站', 0], keo: ['Phun, quét keo', '喷胶·刮胶', 3], jp: ['Chỉnh lệch', '纠偏器', 3], cam: ['Camera', '相机', 3], banh: ['Bánh chuyển, trống', '转移轮·转鼓', 2], gap: ['Gấp, dán', '折叠·贴合', 1],
    xa: ['Trục xả cuộn', '放卷轴', 1], noi: ['Nối cuộn', '接料机构', 5], tru: ['Giàn trữ', '储料架', 4], bang: ['Băng tải, băng hút', '输送带·吸附带', 5], loai: ['Loại phế', '剔废', 2], xep: ['Xếp chồng, băng ra', '理片·出料', 1],
    lk: ['Lô kéo', '牵引辊', 8, 1], tay: ['Tay căng', '张力臂', 7, 1], hut: ['Miệng hút', '吸口', 9, 1], khi: ['Lọc khí', '气源处理', 9, 1], khac: ['Cụm khác', '其他', 5]
  });

  // Đoạn tiếp tuyến từ vòng a sang vòng b. r > 0: tâm nằm bên trái hướng đi (quấn ngược kim đồng hồ), r < 0: bên phải, r = 0: điểm gãy
  function tiep(a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy), k = Math.max(-1, Math.min(1, (a[2] - b[2]) / (d || 1))), c = Math.sqrt(1 - k * k), ux = dx / (d || 1), uy = dy / (d || 1);
    const tx = c * ux - k * uy, ty = c * uy + k * ux;
    return [[a[0] + a[2] * ty, a[1] - a[2] * tx], [b[0] + b[2] * ty, b[1] - b[2] * tx]];
  }
  // Danh sách lô [x, y, ±r] → đường gấp khúc ôm qua các lô, mỗi điểm kèm quãng đường từ đầu dải. kin: vòng kín (dây đai)
  function tuyen(ds, kin) {
    const n = ds.length, m = kin ? n : n - 1, seg = [], p = [];
    for (let i = 0; i < m; i++) seg.push(tiep(ds[i], ds[(i + 1) % n]));
    const cung = (q, a, b) => {                                        // cung ôm lô q từ điểm a tới điểm b
      if (!q[2]) return;
      const g0 = Math.atan2(a[1] - q[1], a[0] - q[0]), r = Math.abs(q[2]); let g = Math.atan2(b[1] - q[1], b[0] - q[0]) - g0;
      if (q[2] > 0) while (g < -1e-6) g += 2 * Math.PI; else while (g > 1e-6) g -= 2 * Math.PI;
      if (Math.abs(g) > 6.2) return;
      const k = Math.ceil(Math.abs(g) / 0.26);
      for (let i = 1; i < k; i++) p.push([q[0] + r * Math.cos(g0 + g * i / k), q[1] + r * Math.sin(g0 + g * i / k)]);
    };
    seg.forEach((s, i) => { if (i) cung(ds[i], seg[i - 1][1], s[0]); p.push(s[0], s[1]); });
    if (kin) { cung(ds[0], seg[n - 1][1], seg[0][0]); p.push(seg[0][0].slice()); }
    const o = p.filter((q, i) => !i || Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) > 0.5);
    let s = 0; o.forEach((q, i) => { if (i) s += Math.hypot(q[0] - o[i - 1][0], q[1] - o[i - 1][1]); q[2] = s; });
    return o;
  }

  // Chạy các lệnh của file → danh sách khối theo từng lưới vẽ. Lệnh lạ, số hỏng, màu lạ: báo lỗi kèm số thứ tự khối
  function boDo(m) {
    const o = Object.assign(m, { hop: [], kinh: [], tru: [], tang: [], cuon: [], qhop: [], qtru: [], banh: [], mem: [], sp: [], kep: [] }), ten = bang();
    let cum = '', vl = '', nenO = 0, thu = 0, diem = 0;
    const loi = () => hong('khối ' + (thu + 1), '第' + (thu + 1) + '块');
    const so = (v) => (typeof v === 'number' && v > -1e6 && v < 1e6 ? v : loi()), sos = (b, a, n) => { for (let i = a; i < a + n; i++) so(b[i]); return b; };
    const mau = (c) => (typeof c === 'string' && (MAU[c] || m.vl[c] || /^#[0-9a-f]{6}$/i.test(c)) ? c : loi());
    const duong = (ds, it) => { if (!Array.isArray(ds) || ds.length < it || (diem += ds.length) > GIOI.diem) loi(); return ds.map((q) => (Array.isArray(q) ? [so(q[0]), so(q[1]), so(q[2] || 0)] : loi())); };
    const doanCua = (x) => { const i = m.doan.findIndex((d) => x < d.x1); return i < 0 ? m.doan.length - 1 : i; };
    const mo = (x0, x1, y0, y1, z1) => { const c = m.cum[cum]; if (!c) return; c.x0 = Math.min(c.x0, x0); c.x1 = Math.max(c.x1, x1); c.y0 = Math.min(c.y0, y0); c.y1 = Math.max(c.y1, y1); c.z1 = Math.max(c.z1, z1); };
    const them = (ds, b, rx, ry) => { b.cum = cum; b.vl = vl; b.nen = nenO; b.d = doanCua(b.x); ds.push(b); mo(b.x - rx, b.x + rx, b.y - ry, b.y + ry, b.z + b.sz / 2); };
    const LENH = bang({
      nen: (b) => { nenO = b[1] ? 1 : 0; },
      cum: (b) => { if (b[1] && !(typeof b[1] === 'string' && m.cum[b[1]])) loi(); cum = b[1] || ''; },
      h: (b) => { const [, x0, x1, y0, y1, z0, z1] = sos(b, 1, 6); them(b[8] ? o.kinh : o.hop, { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2, sx: x1 - x0, sy: y1 - y0, sz: z1 - z0, g: 0, c: mau(b[7]) }, (x1 - x0) / 2, (y1 - y0) / 2); },
      g: (b) => { const [, x, y, z0, z1, sx, sy, g] = sos(b, 1, 7), c = Math.abs(Math.cos(g * RAD)), s = Math.abs(Math.sin(g * RAD)); them(b[9] ? o.kinh : o.hop, { x, y, z: (z0 + z1) / 2, sx, sy, sz: z1 - z0, g: g * RAD, c: mau(b[8]) }, (sx * c + sy * s) / 2, (sx * s + sy * c) / 2); },
      // Trụ to vẽ nhiều cạnh hơn trụ nhỏ
      t: (b) => { const [, x, y, z0, z1, d] = sos(b, 1, 5); them(d >= 130 ? o.tang : o.tru, { x, y, z: (z0 + z1) / 2, sx: d / 2, sy: d / 2, sz: z1 - z0, tr: 1, c: mau(b[6]) }, d / 2, d / 2); },
      o: (b) => { const [, xa, ya, xb, yb, z, d] = sos(b, 1, 6), g = Math.atan2(yb - ya, xb - xa), l = Math.hypot(xb - xa, yb - ya), c = Math.abs(Math.cos(g)), s = Math.abs(Math.sin(g)); them(d >= 130 ? o.tang : o.tru, { x: (xa + xb) / 2, y: (ya + yb) / 2, z, sx: l, sy: d / 2, sz: d, g, tr: 2, c: mau(b[7]) }, (l * c + d * s) / 2, (l * s + d * c) / 2); },
      q: (b) => {
        const [, x, y, chieu, n] = sos(b, 1, 4); if (n <= 0 || !Array.isArray(b[6]) || (b[5] && !Array.isArray(b[5]))) loi(); if (b[5]) so(b[5][1]);
        const i = o.banh.push({ x, y, chieu, n, theo: b[5] || null, thu }) - 1, chung = { i, cum, vl: '', d: doanCua(x) };
        b[6].forEach((e) => { if (!Array.isArray(e)) loi();
          if (e[0] === 'h') { const [, dx, dy, z0, z1, sx, sy, g] = sos(e, 1, 7); o.qhop.push(Object.assign({ x: dx, y: dy, z: (z0 + z1) / 2, sx, sy, sz: z1 - z0, g: g * RAD, c: mau(e[8]) }, chung)); }
          else if (e[0] === 't') { const [, dx, dy, z0, z1, d] = sos(e, 1, 5); o.qtru.push(Object.assign({ x: dx, y: dy, z: (z0 + z1) / 2, sx: d / 2, sy: d / 2, sz: z1 - z0, tr: 1, c: mau(e[6]) }, chung)); } else loi(); });
      },
      c: (b) => { const [, x, y, d, w] = sos(b, 1, 4); if (!m.vl[b[5]] || !(d > 0)) loi(); vl = b[5]; them(o.cuon, { x, y, z: m.tam, sx: d / 2, sy: d / 2, sz: w, tr: 1, c: b[5], q: { chieu: so(b[6] || 0), r: d / 2 } }, d / 2, d / 2); vl = ''; },
      d: (b) => {
        const u = b[4] || {}, ds = duong(b[1], 2), hoi = so(u.hoi || 1.5), z = so(u.z || m.tam), r = Array.isArray(b[2]) ? sos(b[2], 0, b[2].length === 4 ? 4 : 2) : [z - so(b[2]) / 2, z + b[2] / 2], p = tuyen(ds.map((q) => [q[0], q[1], q[2] ? q[2] + Math.sign(q[2]) * hoi : 0]), u.kin);
        if (u.vl && !m.vl[u.vl] || p.length < 2) loi();
        o.mem.push({ p, r: r.length > 2 ? r : r.concat(r), c: mau(b[3]), cum, vl: u.vl || '', buoc: u.im ? 0 : Math.max(1, so(u.buoc || m.buoc)), d: doanCua(p[0][0]) });
        if (!u.vl) p.forEach((q) => mo(q[0], q[0], q[1], q[1], r[1]));
      },
      s: (b) => {
        const u = b[5] || {}, p = tuyen(duong(b[1], 2)), kt = Array.isArray(b[3]) ? sos(b[3], 0, 3) : loi(); if (!(so(b[2]) >= 1) || p.length < 2 || (u.ten && !MA.test(u.ten))) loi();
        (u.theo ? o.kep : o.sp).push({ p, buoc: b[2], kt, c: mau(b[4]), z: so(u.z || m.tam), noi: so(u.noi || 0), xoay: u.xoay && sos(u.xoay, 0, 2), dau: !!u.dau, gap: u.gap, ten: u.ten, theo: u.theo, d: doanCua(p[0][0]), cum, vl: '', thu });
      }
    });
    m.khoi.forEach((b, i) => { thu = i; const f = Array.isArray(b) && typeof b[0] === 'string' && LENH[b[0]]; if (!f) loi(); f(b); });
    delete m.khoi;
    Object.keys(m.cum).forEach((id) => { const c = m.cum[id]; if (c.x0 > c.x1) delete m.cum[id]; else c.d = doanCua((c.x0 + c.x1) / 2); });   // cụm khai mà không có khối nào thì bỏ
    // Nối nhịp: miếng rời đoạn trước đúng lúc vào đoạn sau; má kẹp và bánh quay khớp với miếng nằm trên nó
    const co = (t, x) => { thu = x.thu; return ten[t] || loi(); };
    const toi = (s, x) => { const i = Math.max(1, s.p.findIndex((q) => q[0] >= x)), a = s.p[i - 1], b = s.p[i]; return a[2] + (b[2] - a[2]) * (x - a[0]) / ((b[0] - a[0]) || 1); };
    let l = 0;
    o.sp.forEach((s) => {
      s.l = s.p[s.p.length - 1][2]; if (s.dau) l = 0; if (s.gap) { const t = co(s.gap[0], s); l = t.lech + toi(t, so(s.gap[1])) / t.buoc - s.l / s.buoc; }
      s.lech = l; l += s.l / s.buoc; if (s.ten) ten[s.ten] = s;
    });
    o.kep.forEach((s) => { s.l = s.p[s.p.length - 1][2]; s.lech = co(s.theo, s).lech; });
    let dem = 0; o.sp.concat(o.kep).forEach((s) => { thu = s.thu; s.n = Math.ceil(s.l / s.buoc) + 1; if ((dem += s.n) > GIOI.mieng) loi(); });
    o.banh.forEach((w) => { w.g0 = w.theo ? w.theo[1] * RAD - (w.chieu * co(w.theo[0], w).lech + 0.5) * 2 * Math.PI / w.n : 0; });
    return o;
  }

  // ---------- Khung cảnh ----------
  function khoiTao() {
    T = window.THREE; T.ColorManagement.legacyMode = false;
    goc = document.createElement('div'); goc.className = 'x3dgoc';
    R = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    R.outputEncoding = T.sRGBEncoding; R.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.shadowMap.autoUpdate = false;
    goc.appendChild(R.domElement); R.domElement.setAttribute('aria-hidden', 'true');
    lopNhan = document.createElement('div'); lopNhan.className = 'x3dnhan'; goc.appendChild(lopNhan);
    scene = new T.Scene(); cam = new T.PerspectiveCamera(26, 1, 0.3, 160);
    hemi = new T.HemisphereLight('#FFFFFF', '#8D97A3', 0.22); scene.add(hemi);
    sun = new T.DirectionalLight('#FFF8EE', 0.4); sun.castShadow = true; sun.shadow.mapSize.set(4096, 1024); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.012; scene.add(sun, sun.target);
    scene.environment = moiTruong();
    taoCtl();
    // Chạm (không kéo, không chụm hai ngón) → chọn cụm / vật liệu / đoạn. Chọn ở sự kiện click là sự kiện cuối của một lần chạm:
    // chọn sớm hơn thì nhãn vừa dời tới dưới ngón tay sẽ nhận luôn cú bấm đó
    let d = null;
    R.domElement.addEventListener('pointerdown', (e) => { d = e.isPrimary === false ? null : { x: e.clientX, y: e.clientY }; });
    R.domElement.addEventListener('pointercancel', () => { d = null; keo = false; });
    R.domElement.addEventListener('click', (e) => {
      const b = d; d = null; if (!b || !R || Math.hypot(e.clientX - b.x, e.clientY - b.y) > 7) return;
      const k = trung(e.clientX, e.clientY); if (chonGoi && k) chonGoi(k);
    });
    // Mất WebGL (iPhone thu hồi bộ nhớ khi app nằm nền): dựng lại từ đầu ở lần gắn sau
    R.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); const cha = goc && goc.parentNode; huy(); if (cha) cha.dispatchEvent(new CustomEvent('x3dmat', { bubbles: true })); });
    if (window.ResizeObserver) new ResizeObserver(() => { if (doCo()) { canh(false); ve(); } }).observe(goc);
    document.addEventListener('visibilitychange', () => hen());
  }
  // Phòng sáng nhẹ để kim loại có ánh, dựng ngay trong máy nên không phải tải ảnh
  function moiTruong() {
    const s = new T.Scene(), g = new T.BoxGeometry(1, 1, 1), rac = [g];
    const tam = (x, y, z, a, b, c, sang) => { const v = new T.MeshBasicMaterial({ color: new T.Color(sang, sang, sang), side: T.DoubleSide }), q = new T.Mesh(g, v); q.position.set(x, y, z); q.scale.set(a, b, c); s.add(q); rac.push(v); };
    tam(0, 0, 0, 20, 12, 20, 0.62); tam(0, -5.8, 0, 19, 0.2, 19, 0.35); tam(-4, 5.6, 2, 3, 0.2, 14, 3.2); tam(4, 5.6, 2, 3, 0.2, 14, 3.2); tam(0, 1, 9.6, 14, 3, 0.2, 1.5);
    const p = new T.PMREMGenerator(R), e = p.fromScene(s, 0.035).texture; p.dispose(); rac.forEach((x) => x.dispose()); return e;
  }
  function taoCtl() {
    const cu = ctl && ctl.target; if (ctl) ctl.dispose();
    ctl = new T.OrbitControls(cam, R.domElement); keo = false; if (cu) ctl.target.copy(cu);
    ctl.enableDamping = false; ctl.maxPolarAngle = 1.565; ctl.screenSpacePanning = true; ctl.zoomSpeed = 1.2; cheDo();
    ctl.addEventListener('change', () => { giu(); ban = true; hen(); });
    ctl.addEventListener('start', () => { bay = null; keo = true; });
    ctl.addEventListener('end', () => { keo = false; });
    if (cu) ctl.update();
  }
  // Nhìn thẳng (toàn cảnh: nhìn từ trên): kéo là trượt như xem bản vẽ; bình thường kéo là xoay
  // Ống kính dài (góc nhìn 8°) cho gần giống hình chiếu trên bản vẽ; đổi ống kính thì lùi máy quay để hình không giật.
  function cheDo() {
    if (!ctl) return; const p = !!D.thang, f = p ? 8 : 26, to = Math.max(1, (xg ? xg.rong : may ? may.tong : 0) / 30000);        // rộng hơn 30 m thì được lùi xa hơn
    if (cam.fov !== f || cam._to !== to) { const k = Math.tan(cam.fov * RAD / 2) / Math.tan(f * RAD / 2); cam.position.sub(ctl.target).multiplyScalar(k).add(ctl.target); cam.fov = f; cam._to = to; cam.near = (p ? 2 : 0.3) * to; cam.far = (p ? 700 : 160) * to; cam.updateProjectionMatrix(); }
    ctl.minDistance = p ? 4 : 1; ctl.maxDistance = (p ? 500 : 90) * to; ctl.enableRotate = !p; ctl.screenSpacePanning = !xg || p; ctl.mouseButtons.LEFT = p ? T.MOUSE.PAN : T.MOUSE.ROTATE; ctl.touches.ONE = p ? T.TOUCH.PAN : T.TOUCH.ROTATE;
    if (L.thuoc) { const h = L.thuoc.geometry.parameters.height; nen.visible = !p; L.thuoc.rotation.x = p ? 0 : -Math.PI / 2; L.thuoc.position.set(may.dai / 2, p ? -h / 2 - 30 : 2, p ? 130 : 1450); }
  }
  // Không để kéo lạc ra ngoài máy / ngoài xưởng
  function giu() {
    const b = xg ? xg.bien : may && [-0.5, may.tong * MM + 0.5, 0, may.cao * MM + 0.2, -1, 1.2]; if (!b) return;
    const t = ctl.target, v = new T.Vector3(Math.min(b[1], Math.max(b[0], t.x)), Math.min(b[3], Math.max(b[2], t.y)), Math.min(b[5], Math.max(b[4], t.z))).sub(t);
    if (v.lengthSq() > 1e-9) { t.add(v); cam.position.add(v); }
  }
  function don() { if (may3) { scene.remove(may3); may3.traverse((m) => { if (m.geometry) m.geometry.dispose(); [].concat(m.material || []).forEach((v) => { if (v.map) v.map.dispose(); v.dispose(); }); if (m.isInstancedMesh) m.dispose(); }); may3 = null; } L = {}; }
  function huy() { if (ctl) ctl.dispose(); if (R) R.dispose(); if (goc) goc.remove(); R = goc = scene = ctl = may3 = null; keo = false; khoa = gocNhin = ''; L = {}; nhD = []; nhC = {}; nhX = []; may = xg = null; }
  function doCo() {
    if (!goc || !goc.isConnected) return false;
    const w = goc.clientWidth, h = goc.clientHeight; if (!w || !h) return false;
    if (goc._w === w && goc._h === h) return false;
    goc._w = w; goc._h = h; R.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); return true;
  }

  // ---------- Dựng lưới ----------
  function luoiDai(ds) {
    const P = [], N = [], U = [], I = [], kh = []; let n = 0;
    ds.forEach((d) => {
      const p = d.p, a = I.length / 3, v0 = n, dl = p[p.length - 1][2] || 1;
      p.forEach((q, i) => {
        const x = p[Math.max(0, i - 1)], y = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(y[0] - x[0], y[1] - x[1]) || 1, nx = -(y[1] - x[1]) / l, ny = (y[0] - x[0]) / l;
        [0, 1].forEach((j) => { P.push(q[0], q[1], d.r[j] + (d.r[j + 2] - d.r[j]) * q[2] / dl); N.push(nx, ny, 0); U.push(d.buoc ? q[2] / d.buoc : 0.4, j); }); if (i) I.push(n - 2, n - 1, n, n, n - 1, n + 1); n += 2;
      });
      kh.push({ a, b: I.length / 3, v0, v1: n, c: d.c, cum: d.cum, vl: d.vl, d: d.d });
    });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(n * 3), 3)); g.setIndex(I);
    return { g, kh };
  }
  const Q = () => (Q.q = Q.q || { m: new T.Matrix4(), v: new T.Vector3(), s: new T.Vector3(), q: new T.Quaternion(), e: new T.Euler(), z: new T.Vector3(0, 0, 1) });
  // Trụ chuẩn: bán kính 1, cao 1, trục z. tr = 2: trục nằm theo hướng g trong mặt đứng
  function maTran(b, m) {
    const q = Q();
    if (b.tr === 2) { q.e.set(0, Math.PI / 2, 0); q.q.setFromAxisAngle(q.z, b.g).multiply(new T.Quaternion().setFromEuler(q.e)); q.s.set(b.sy, b.sy, b.sx); }
    else { q.q.setFromAxisAngle(q.z, b.g || 0); q.s.set(b.sx, b.sy, b.sz); }
    return m.compose(q.v.set(b.x, b.y, b.z), q.q, q.s);
  }
  function vanMay(rong, cao, ve2) { const c = document.createElement('canvas'); c.width = rong; c.height = cao; ve2(c.getContext('2d'), rong, cao); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; return t; }
  function tao(ten, ds, geo, mat, u = {}) {
    if (!ds.length) { geo.dispose(); return; }
    const x = new T.InstancedMesh(geo, mat, ds.length), a = new T.Matrix4(), c = new T.Color('#fff'); x.frustumCulled = false; x.userData.ds = ds;
    ds.forEach((b, i) => { x.setMatrixAt(i, maTran(b, a)); x.setColorAt(i, c); }); x.castShadow = !u.khongBong; x.receiveShadow = !u.trong; if (u.trong) x.renderOrder = 3;
    L[ten] = x; may3.add(x);
  }
  const hop = () => new T.BoxGeometry(1, 1, 1), tru = (n) => new T.CylinderGeometry(1, 1, 1, n).rotateX(Math.PI / 2), vat = (r, k, u) => new T.MeshStandardMaterial(Object.assign({ roughness: r, metalness: k, envMapIntensity: 0.62 }, u));
  // Nắng chiếu từ hướng h tới tâm t; bóng đổ phủ vừa vùng đang dựng (nửa rộng, nửa cao theo phương nhìn của nắng). Đơn vị m
  function nang(t, h, rong, cao, lech) {
    sun.target.position.set(t[0], t[1], t[2]); sun.position.set(t[0] + h[0], t[1] + h[1], t[2] + h[2]); sun.shadow.normalBias = lech;
    Object.assign(sun.shadow.camera, { left: -rong, right: rong, top: cao, bottom: -cao, near: 1, far: Math.hypot(h[0], h[1], h[2]) * 2 + 1 }); sun.shadow.camera.updateProjectionMatrix();
  }
  function dung() {
    don(); const m = may; may3 = new T.Group(); may3.scale.setScalar(MM); scene.add(may3);
    tao('hop', m.hop, hop(), vat(0.55, 0.15)); tao('tru', m.tru, tru(18), vat(0.36, 0.42)); tao('tang', m.tang, tru(48), vat(0.4, 0.35));
    tao('kinh', m.kinh, hop(), vat(0.15, 0, { transparent: true, opacity: 0.32, depthWrite: false }), { trong: 1, khongBong: 1 });
    // Cuộn vật liệu: mặt bên có vân các lớp quấn
    const van = vanMay(256, 256, (g, w) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, w); for (let r = 14; r < 128; r += 3) { g.strokeStyle = `rgba(60,70,90,${0.07 + 0.09 * ((r * 7) % 5) / 5})`; g.beginPath(); g.arc(128, 128, r, 0, 7); g.stroke(); } g.strokeStyle = 'rgba(60,70,90,.5)'; g.beginPath(); g.moveTo(128, 128); g.lineTo(128, 2); g.stroke(); });
    tao('cuon', m.cuon, tru(72), [vat(0.9, 0), vat(0.9, 0, { map: van }), vat(0.9, 0, { map: van })]);
    tao('qhop', m.qhop, hop(), vat(0.5, 0.2), { khongBong: 1 }); tao('qtru', m.qtru, tru(14), vat(0.5, 0.2), { khongBong: 1 });
    // Mọi dải mềm (vật liệu, băng tải, dây đai) chung một lưới; màu theo đỉnh, vân chạy dọc dải mỗi bước sản phẩm một vạch
    const { g, kh } = luoiDai(m.mem);
    const vach = vanMay(64, 8, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(30,45,70,.38)'; c.fillRect(0, 0, 5, h); }); vach.wrapS = T.RepeatWrapping;
    const dai = new T.Mesh(g, new T.MeshStandardMaterial({ map: vach, vertexColors: true, side: T.DoubleSide, roughness: 0.75, metalness: 0 })); dai.castShadow = dai.receiveShadow = true; dai.frustumCulled = false; dai.userData.kh = kh; L.dai = dai; may3.add(dai);
    // Sản phẩm: miếng bo góc
    const s = new T.Shape(), e = 0.22; s.moveTo(-0.5 + e, -0.5); s.lineTo(0.5 - e, -0.5); s.quadraticCurveTo(0.5, -0.5, 0.5, -0.5 + e); s.lineTo(0.5, 0.5 - e); s.quadraticCurveTo(0.5, 0.5, 0.5 - e, 0.5); s.lineTo(-0.5 + e, 0.5); s.quadraticCurveTo(-0.5, 0.5, -0.5, 0.5 - e); s.lineTo(-0.5, -0.5 + e); s.quadraticCurveTo(-0.5, -0.5, -0.5 + e, -0.5);
    const gs = new T.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, curveSegments: 4 }).translate(0, 0, -0.5).rotateX(Math.PI / 2);
    [['sp', m.sp], ['kep', m.kep]].forEach(([ten, ds]) => {
      const dem = []; ds.forEach((x) => { for (let j = 0; j < x.n; j++) dem.push(x); });
      const x = new T.InstancedMesh(gs, new T.MeshStandardMaterial({ roughness: 0.8, metalness: 0 }), Math.max(1, dem.length)), c = new T.Color(); x.frustumCulled = false; x.userData.ds = dem; x.userData.sp = ds; x.receiveShadow = true;
      dem.forEach((q, j) => x.setColorAt(j, c.set('#fff'))); if (!dem.length) { x.setColorAt(0, c.set('#fff')); x.count = 0; } L[ten] = x; may3.add(x);
    });
    // Nền xưởng nhạt dần ra mép, và thước kích thước từng đoạn vẽ trên sàn như trên bản vẽ
    const nhoa = vanMay(512, 160, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'destination-in'; [[0, 0, w, 0, 0.075], [0, 0, 0, h, 0.24]].forEach(([x0, y0, x1, y1, m2]) => { const g2 = c.createLinearGradient(x0, y0, x1, y1); [[0, 0], [m2, 1], [1 - m2, 1], [1, 0]].forEach(([p, o]) => g2.addColorStop(p, `rgba(0,0,0,${o})`)); c.fillStyle = g2; c.fillRect(0, 0, w, h); }); });
    const W = m.tong + 5000, san = new T.Mesh(new T.PlaneGeometry(W, 9000), vat(0.95, 0, { envMapIntensity: 0.3, transparent: true, depthWrite: false, map: nhoa })); san.rotation.x = -Math.PI / 2; san.position.set(m.tong / 2, -2, 0); san.receiveShadow = true; nen = san; may3.add(san);
    const k = 4096 / (m.dai + 800), thuoc = vanMay(4096, 128, (c) => {
      c.strokeStyle = c.fillStyle = '#fff'; c.lineWidth = 4; c.font = '700 50px ui-monospace,SFMono-Regular,Menlo,monospace'; c.textAlign = 'center'; c.textBaseline = 'middle';
      m.doan.forEach((d) => {
        const a = (d.x0 + 400) * k, b = (d.x1 + 400) * k; c.beginPath(); c.moveTo(a, 0); c.lineTo(a, 70); c.moveTo(b, 0); c.lineTo(b, 70); c.moveTo(a, 34); c.lineTo(b, 34); c.stroke();
        [[a, 1], [b, -1]].forEach(([x, s2]) => { c.beginPath(); c.moveTo(x, 34); c.lineTo(x + s2 * 22, 24); c.lineTo(x + s2 * 22, 44); c.fill(); }); c.fillText(String(d.x1 - d.x0), (a + b) / 2, 92);
      });
    });
    const th = new T.Mesh(new T.PlaneGeometry(m.dai + 800, (m.dai + 800) / 32), new T.MeshBasicMaterial({ map: thuoc, transparent: true, depthWrite: false })); th.rotation.x = -Math.PI / 2; th.position.set(m.dai / 2, 2, 1450); L.thuoc = th; may3.add(th);
    const X = m.tong * MM, Y = m.cao * MM; nang([X / 2, Y / 2, 0], [-3, 7, 15], X / 2 + 1.5, Y / 2 + 1.18, 0.012);
    taoNhan(); bong = true;
  }

  // ---------- Toàn cảnh xưởng ----------
  // d.khu: [{ ten: [vi, zh], x0, x1, z0, z1 }] sàn từng xưởng; d.may: [{ ma, khoa, x, z, dai, so, nhan: [vi, zh], tt: 1 chạy | 0 dừng | null }]; mm, x là đầu vào của máy.
  // Máy nào đã đọc file mô hình (khoa) thì vẽ bản rút gọn, đứng yên; chưa có thì vẽ khối chờ có viền.
  const CHO = { cao: 2200, z0: -350, z1: 750 };
  function dungXuong() {
    don(); may3 = new T.Group(); may3.scale.setScalar(MM); scene.add(may3);
    const o = { hop: [], tru: [], tang: [], cuon: [] }, cho = [], de = [], cham = [], vien = [];
    xg.may.forEach((x, k) => {
      const m = nap.get(x.khoa), chuyen = (b) => Object.assign({}, b, { x: b.x + x.x, z: b.z + x.z, k, m });
      // Nhìn từ xa không thấy chi tiết nhỏ: chỉ lấy khối đủ to
      if (m) {
        const to = (b) => (b.tr ? Math.max(b.sx, b.sz) > 260 && b.sy > 32 : [b.sx, b.sy, b.sz].sort((p, q) => q - p)[0] > 300 && [b.sx, b.sy, b.sz].sort((p, q) => q - p)[1] > 70);
        Object.keys(o).forEach((t) => m[t].forEach((b) => { if (t === 'cuon' || to(b)) o[t].push(chuyen(b)); }));
        m.qhop.concat(m.qtru).forEach((e) => { if (Math.max(e.sx, e.sy) > (e.tr ? 60 : 200)) o[e.tr ? 'tru' : 'hop'].push(chuyen(Object.assign({}, e, { x: e.x + m.banh[e.i].x, y: e.y + m.banh[e.i].y }))); });
        const { g, kh } = luoiDai(m.mem), v = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.8, metalness: 0 })); v.position.set(x.x, 0, x.z); v.castShadow = true; v.frustumCulled = false; v.userData = { kh, k, m }; (L.dais = L.dais || []).push(v); may3.add(v);
      } else {
        const b = { x: x.x + x.dai / 2, y: CHO.cao / 2, z: x.z + (CHO.z0 + CHO.z1) / 2, sx: x.dai, sy: CHO.cao, sz: CHO.z1 - CHO.z0, g: 0, c: 'lung2', k }; cho.push(b);
        const X = [x.x, x.x + x.dai], Y = [0, CHO.cao], Z = [x.z + CHO.z0, x.z + CHO.z1];
        [0, 1].forEach((i) => [0, 1].forEach((j) => { vien.push(X[0], Y[i], Z[j], X[1], Y[i], Z[j], X[i], Y[0], Z[j], X[i], Y[1], Z[j], X[i], Y[j], Z[0], X[i], Y[j], Z[1]); }));
      }
      de.push({ x: x.x + x.dai / 2, y: 8, z: x.z + 200, sx: x.dai + 900, sy: 16, sz: 2700, g: 0, k });
      cham.push({ x: x.x + x.dai / 2, y: 1300, z: x.z + 200, sx: x.dai + 900, sy: 2600, sz: 2700, g: 0, k });
    });
    tao('hop', o.hop, hop(), vat(0.55, 0.15)); tao('tru', o.tru, tru(10), vat(0.36, 0.42)); tao('tang', o.tang, tru(20), vat(0.4, 0.35)); tao('cuon', o.cuon, tru(24), vat(0.9, 0));
    tao('cho', cho, hop(), vat(0.9, 0, { transparent: true, opacity: 0.42, depthWrite: false }), { trong: 1, khongBong: 1 }); tao('de', de, hop(), vat(0.95, 0, { envMapIntensity: 0.3 }), { khongBong: 1 });
    tao('cham', cham, hop(), new T.MeshBasicMaterial(), { khongBong: 1 }); if (L.cham) L.cham.visible = false;          // khối vô hình để bắt điểm chạm cho dễ
    if (vien.length) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(vien, 3)); L.vien = new T.LineSegments(g, new T.LineBasicMaterial({ color: '#8A9096' })); L.vien.frustumCulled = false; may3.add(L.vien); }
    // Sàn từng xưởng, tên xưởng viết ngay trên sàn
    L.san = xg.khu.map((x) => {
      const w = x.x1 - x.x0, h = x.z1 - x.z0, s = new T.Mesh(new T.PlaneGeometry(w, h), vat(0.95, 0, { envMapIntensity: 0.3 })); s.rotation.x = -Math.PI / 2; s.position.set((x.x0 + x.x1) / 2, -12, (x.z0 + x.z1) / 2); s.receiveShadow = true; may3.add(s);
      const cao = 2300, t = vanMay(2048, Math.max(64, Math.round(2048 * cao / w)), (c, a, b) => { c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.font = `700 ${Math.round(b * 0.62)}px system-ui,sans-serif`; c.fillText(x.ten[0], b * 0.3, b / 2); const l = c.measureText(x.ten[0]).width; c.font = `500 ${Math.round(b * 0.5)}px system-ui,sans-serif`; if (x.ten[1]) c.fillText(x.ten[1], b * 0.3 + l + b * 0.35, b / 2); });
      const chu = new T.Mesh(new T.PlaneGeometry(w, cao), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); chu.rotation.x = -Math.PI / 2; chu.position.set((x.x0 + x.x1) / 2, 4, x.z1 - cao / 2 - 250); may3.add(chu); return { s, chu };
    });
    const b = xg.bien, xa = (b[5] - b[4]) / 2 + 20; nang([(b[0] + b[1]) / 2, 0, (b[4] + b[5]) / 2], [-xa * 0.25, xa, xa * 0.6], (b[1] - b[0]) / 2 + 3, (b[5] - b[4]) / 2 + 5, 0.05); bong = true;
  }
  function nhanXuong() {
    lopNhan.textContent = '';
    nhX = xg.may.map((x) => { const e = nutNhan('x3dl' + (x.tt === 1 ? ' chay' : x.tt === 0 ? ' dung' : '') + (nap.has(x.khoa) ? '' : ' cho'), x.nhan, x.so, () => chonGoi && chonGoi({ may: x.ma })); const cao = (nap.has(x.khoa) ? nap.get(x.khoa).cao : CHO.cao) * MM + 0.2;
      return { el: e, ma: x.ma, ps: [0.05, 0.2, 0.35, 0.5, 0.65, 0.8, 0.95].map((k) => new T.Vector3((x.x + x.dai * k) * MM, cao, (x.z + 200) * MM)) }; });
  }
  function toXuong() {
    const bg = new T.Color(D.toi ? '#22262E' : '#ECEBE7'), mo2 = new T.Color(D.toi ? '#3A404B' : '#D5D4CF'), a = new T.Color(), chon = xg.may.findIndex((x) => x.ma === D.chon);
    scene.background = bg; hemi.intensity = D.toi ? 0.12 : 0.22; sun.intensity = D.toi ? 0.34 : 0.4;
    // Đang chọn một máy: các máy khác nhạt đi. Máy dừng ca này cũng nhạt hơn máy chạy
    const mau = (c, m, k) => { a.set(MAU[c] || (m && (m.vl[c] || {}).mau) || c); if (D.toi) a.multiplyScalar(0.82); if (chon >= 0 ? k !== chon : xg.may[k].tt === 0) a.lerp(mo2, chon >= 0 ? 0.6 : 0.42); return a; };
    ['hop', 'tru', 'tang', 'cuon', 'cho'].forEach((n) => { const x = L[n]; if (!x) return; x.userData.ds.forEach((b, i) => x.setColorAt(i, mau(b.c, b.m, b.k))); x.instanceColor.needsUpdate = true; });
    (L.dais || []).forEach((x) => { const v = x.geometry.attributes.color, u = x.userData; u.kh.forEach((d) => { mau(d.c, u.m, u.k); for (let i = d.v0; i < d.v1; i++) v.setXYZ(i, a.r, a.g, a.b); }); v.needsUpdate = true; });
    if (L.de) { L.de.userData.ds.forEach((b, i) => { const t = xg.may[b.k].tt; L.de.setColorAt(i, a.set(b.k === chon ? NHAN : t === 1 ? (D.toi ? '#2C5B4B' : '#A9D9C4') : D.toi ? '#3A404B' : '#C9C7C0')); }); L.de.instanceColor.needsUpdate = true; }
    L.san.forEach((x, i) => { x.s.material.color.set(D.toi ? '#2B303A' : '#DFDDD7'); x.chu.material.color.set(D.toi ? '#9AA2AF' : '#6B7079'); x.chu.material.opacity = D.xem === undefined || D.xem === i ? 1 : 0.35; });
    nhX.forEach((x) => x.el.classList.toggle('on', x.ma === D.chon)); lopNhan.classList.toggle('toi', !!D.toi); ban = true;
  }

  // ---------- Nhãn chữ ----------
  // Nhãn hai dòng: chữ Việt, dưới là chữ Trung. Chữ trong file đưa vào bằng textContent nên không chạy được mã HTML
  function nutNhan(cls, chu, so, f) {
    const the = (cha, loai, t) => { const e = document.createElement(loai); if (t) e.textContent = t; cha.appendChild(e); return e; };
    const b = the(lopNhan, 'button'); b.type = 'button'; b.className = cls; if (so) the(b, 'b', so);
    if (chu[0]) { const t = the(b, 'span'); the(t, 'span', chu[0]); if (chu[1] && chu[1] !== chu[0]) the(t, 'small', chu[1]).lang = 'zh-CN'; } b.addEventListener('click', f); return b;
  }
  function taoNhan() {
    lopNhan.textContent = ''; nhD = []; nhC = {}; nhX = [];
    may.doan.forEach((d, i) => nhD.push({ el: nutNhan('x3dl', d.ngan, String(i + 1), () => chonGoi && chonGoi({ doan: i })), p: new T.Vector3((d.x0 + d.x1) / 2 * MM, (d.cao + 90) * MM, 0) }));
    Object.values(may.cum).forEach((c) => { nhC[c.id] = { el: nutNhan('x3dm', c.ngan, '', () => chonGoi && chonGoi({ cum: c.id })), p: new T.Vector3((c.x0 + c.x1) / 2 * MM, (c.y1 + 12) * MM, Math.min(c.z1, 420) * MM), uu: LOAI[c.loai][2], d: c.d, id: c.id, loai: c.loai, vl: c.vl }; });
  }
  function datNhan() {
    const w = goc._w, h = goc._h, v = new T.Vector3(), px = h / (2 * Math.tan(cam.fov * RAD / 2) * cam.position.distanceTo(ctl.target)), sau = cam.position.z < 0;   // px: số điểm ảnh cho 1 m
    // Chỗ đã có chữ: nút bấm app đặt trên hình, rồi tới từng nhãn
    const da = [...goc.parentNode.children].filter((e) => e !== goc).map((e) => ({ x: e.offsetLeft + e.offsetWidth / 2, y: e.offsetTop + e.offsetHeight, w: e.offsetWidth, h: e.offsetHeight }));
    goc.classList.toggle('xg', !!xg); goc.classList.toggle('gon', gon || w < 600 || (!xg && !!D.thang && px < 60));     // chật: nhãn đoạn chỉ còn số
    const dat = (x, muon, ghim, yen) => {                              // trả về true: muốn hiện mà hết chỗ. yen: không đẩy lên, chật thì thôi
      let hien = muon, het = false; if (hien) { v.copy(x.p).project(cam); hien = v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1.06; }
      if (hien) {
        x.w = x.el.offsetWidth || x.w || 60; x.h = x.el.offsetHeight || x.h || 20;
        const nx = Math.min(w - x.w / 2 - 2, Math.max(x.w / 2 + 2, (v.x + 1) / 2 * w)); let y = Math.max(x.h + 2, (1 - v.y) / 2 * h);
        const dung2 = () => da.find((q) => Math.abs(q.x - nx) < (q.w + x.w) / 2 + 3 && y > q.y - q.h - 2 && y - x.h - 2 < q.y);
        // Nhãn chồng nhau: đẩy lên một chút, vẫn chồng thì ẩn (phóng to sẽ hiện)
        for (let i = 0; i < 3 && !yen; i++) { const b = dung2(); if (!b) break; y = b.y - b.h - 3; }
        if ((dung2() || y < x.h) && !ghim) { hien = false; het = true; } else { da.push({ x: nx, y, w: x.w, h: x.h }); x.el.style.transform = `translate(${nx.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`; }
      }
      x.el.style.visibility = hien ? 'visible' : 'hidden'; return het;
    };
    // Toàn cảnh: máy đang chọn trước, rồi máy gần người xem trước. Chỗ đầu máy đã có nhãn khác thì dời dọc theo máy, luôn nằm ngay trên máy của nó
    if (xg) { nhX.slice().sort((p, q) => (q.ma === D.chon) - (p.ma === D.chon) || q.ps[0].z - p.ps[0].z || p.ps[0].x - q.ps[0].x).forEach((x) => { const c = x.ma === D.chon; x.ps.some((p) => { x.p = p; dat(x, D.nhan || c, c, 1); return x.el.style.visibility === 'visible'; }); }); return; }
    const c = D.chon || {}, gan = px > 105 && !sau;
    if (c.cum && nhC[c.cum]) dat(nhC[c.cum], true, true);
    // Nhãn đoạn: không đủ chỗ cho tên của mọi đoạn thì tất cả chuyển sang số, giữ vậy tới lần canh góc nhìn sau để khỏi nhấp nháy khi xoay
    const n0 = da.length, datDoan = () => nhD.filter((x, i) => dat(x, D.nhan && px < 330 && !(gan && c.doan === i) && !c.cum && !c.loai && !c.vl)).length;
    if (datDoan() && !bay && !goc.classList.contains('gon')) { gon = true; goc.classList.add('gon'); da.length = n0; datDoan(); }
    Object.values(nhC).filter((x) => x.id !== c.cum).sort((a, b) => a.uu - b.uu || a.p.x - b.p.x).forEach((x) => dat(x, D.nhan && !c.cum && (c.loai ? c.loai === x.loai : c.vl ? x.vl.includes(c.vl) && (x.uu < 7 || px > 380) : gan && (x.uu < 7 || px > 380) && (c.doan === undefined || c.doan === x.d))));
  }

  // ---------- Màu theo lựa chọn ----------
  function to() {
    const c = D.chon || {}, bg = new T.Color(D.toi ? '#22262E' : '#ECEBE7'), mo2 = new T.Color(D.toi ? '#3A404B' : '#DAD9D5'), nh = new T.Color(NHAN), a = new T.Color(), hs = {};
    scene.background = bg; nen.material.color.set(D.toi ? '#2B303A' : '#CFCDC7'); L.thuoc.material.color.set(D.toi ? '#9AA2AF' : '#5B616C'); hemi.intensity = D.toi ? 0.12 : 0.22; sun.intensity = D.toi ? 0.34 : 0.4;
    const noi = (k) => { a.getHSL(hs); if (hs.s < 0.25) a.lerp(nh, k); return a; };      // phần có màu giữ màu thật, phần xám ngả màu nhấn
    const mau = (x) => {
      a.set(MAU[x.c] || (may.vl[x.c] || {}).mau || x.c); if (D.toi) a.multiplyScalar(0.82);
      if (c.cum || c.loai) { if (x.cum && may.cum[x.cum] && (c.cum ? x.cum === c.cum : may.cum[x.cum].loai === c.loai)) noi(c.cum ? 0.4 : 0.55); else a.lerp(mo2, x.vl ? 0.55 : 0.68); }
      else if (c.vl) { if (!x.vl) a.lerp(mo2, 0.62); else if (x.vl !== c.vl) a.lerp(mo2, 0.72); }
      else if (c.doan !== undefined && x.d !== c.doan && !x.vl) a.lerp(mo2, 0.6);
      return a;
    };
    ['hop', 'tru', 'tang', 'kinh', 'cuon', 'qhop', 'qtru', 'sp', 'kep'].forEach((k) => { const x = L[k]; if (!x) return; x.userData.ds.forEach((b, i) => x.setColorAt(i, mau(b))); x.instanceColor.needsUpdate = true; });
    const v = L.dai.geometry.attributes.color, an = !D.vatLieu;
    L.dai.userData.kh.forEach((x) => { mau(x); for (let i = x.v0; i < x.v1; i++) v.setXYZ(i, a.r, a.g, a.b); }); v.needsUpdate = true;
    // Tắt lớp vật liệu: bỏ phần dải vật liệu, vẫn giữ băng tải và dây đai
    if (L.dai.userData.an !== an) { const g = L.dai.geometry, i0 = L.dai.userData.i0 = L.dai.userData.i0 || g.index.array.slice(), i1 = i0.slice(); if (an) L.dai.userData.kh.forEach((x) => { if (x.vl) i1.fill(0, x.a * 3, x.b * 3); }); g.index.array.set(i1); g.index.needsUpdate = true; L.dai.userData.an = an; bong = true; }
    L.sp.visible = !an; lopNhan.classList.toggle('toi', !!D.toi); duongDi(c.vl);
    nhD.forEach((x, i) => x.el.classList.toggle('on', c.doan === i && !c.cum)); Object.values(nhC).forEach((x) => x.el.classList.toggle('on', c.cum === x.id));
    ban = true;
  }

  // Đường đi của vật liệu đang chọn: dải mỏng nằm trong mặt đứng, vẽ đè lên mọi thứ, mũi tên theo chiều chạy
  function duongDi(id) {
    if (L.duong) { may3.remove(L.duong); L.duong.geometry.dispose(); L.duong.material.map.dispose(); L.duong.material.dispose(); L.duong = null; } if (!id) return;
    const P = [], U = [], I = [], C = [], c = new T.Color(may.vl[id].mau), w = 17; let n = 0; c.offsetHSL(0, 0.12, D.toi ? 0 : -0.16);
    may.mem.filter((d) => d.vl === id).forEach((d) => d.p.forEach((q, i) => {
      const x = d.p[Math.max(0, i - 1)], y = d.p[Math.min(d.p.length - 1, i + 1)], l = Math.hypot(y[0] - x[0], y[1] - x[1]) || 1, nx = -(y[1] - x[1]) / l * w, ny = (y[0] - x[0]) / l * w;
      [-1, 1].forEach((s, j) => { P.push(q[0] + s * nx, q[1] + s * ny, Math.max(d.r[1], d.r[3]) + 6); U.push(q[2] / 150, j); C.push(c.r, c.g, c.b); }); if (i) I.push(n - 2, n - 1, n, n, n - 1, n + 1); n += 2;
    }));
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I);
    const mui = vanMay(64, 32, (k) => { k.fillStyle = '#fff'; k.fillRect(0, 0, 64, 32); k.strokeStyle = 'rgba(10,20,40,.75)'; k.lineWidth = 6; k.beginPath(); k.moveTo(24, 5); k.lineTo(38, 16); k.lineTo(24, 27); k.stroke(); }); mui.wrapS = T.RepeatWrapping;
    L.duong = new T.Mesh(g, new T.MeshBasicMaterial({ map: mui, vertexColors: true, side: T.DoubleSide, depthTest: false, transparent: true, opacity: 0.92 })); L.duong.renderOrder = 5; L.duong.frustumCulled = false; may3.add(L.duong);
  }

  // ---------- Chạm vào hình ----------
  function trung(cx, cy) {
    const r = R.domElement.getBoundingClientRect(), ray = new T.Raycaster(); ray.setFromCamera(new T.Vector2((cx - r.left) / r.width * 2 - 1, 1 - (cy - r.top) / r.height * 2), cam);
    if (xg) { const q = L.cham && ray.intersectObject(L.cham)[0]; return q ? { may: xg.may[L.cham.userData.ds[q.instanceId].k].ma } : null; }
    const h = ray.intersectObjects(['hop', 'tru', 'tang', 'cuon', 'qhop', 'dai'].map((k) => L[k]).filter(Boolean)).map((x) => {
      if (x.object === L.dai) return L.dai.userData.kh.find((q) => x.faceIndex >= q.a && x.faceIndex < q.b && !(D.vatLieu === false && q.vl)); return x.object.userData.ds[x.instanceId];
    }).filter(Boolean);
    if (!h.length) return null;
    // Con lăn, giá đỡ lẻ đứng trước cụm một chút thì vẫn lấy cụm ngay sau nó; tấm lưng, khung → chọn đoạn
    const b = h[0], sau = h.slice(1, 4).find((x) => x.cum);
    if (b.cum) return { cum: b.cum }; if (b.vl) return { vl: b.vl }; if (b.nen) return { doan: b.d };
    return sau ? { cum: sau.cum } : { doan: b.d };
  }

  // ---------- Máy quay ----------
  // Đặt máy quay vừa khít các điểm ds (mm) khi nhìn từ phương vị az, độ cao el; chừa mép [trên, phải, dưới, trái] điểm ảnh
  function khung(ds, az, el, le, san) {
    const h = new T.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)), r = new T.Vector3(Math.cos(az), 0, -Math.sin(az)), u = h.clone().cross(r);
    const tv = Math.tan(cam.fov * RAD / 2), th = tv * cam.aspect, W = goc._w || 800, H = goc._h || 500, t = [tv * (1 - 2 * le[0] / H), th * (1 - 2 * le[1] / W), tv * (1 - 2 * le[2] / H), th * (1 - 2 * le[3] / W)].map((x) => Math.max(0.02, x)), m = [-1e9, -1e9, -1e9, -1e9];
    ds.forEach((q) => { const p = new T.Vector3(q[0], q[1], q[2]).multiplyScalar(MM), x = p.dot(r), y = p.dot(u), s = p.dot(h); [y, x, -y, -x].forEach((v, i) => { m[i] = Math.max(m[i], v + t[i] * s); }); });
    const d = Math.max((m[0] + m[2]) / (t[0] + t[2]), (m[1] + m[3]) / (t[1] + t[3])), giua = (i) => (m[i] - t[i] * d + t[i + 2] * d - m[i + 2]) / 2;
    const vt = r.multiplyScalar(giua(1)).add(u.multiplyScalar(giua(0))).addScaledVector(h, d);
    return { vt, tam: vt.clone().addScaledVector(h, san ? -(vt.y - 0.8) / h.y : -(vt.z - may.tam * MM) / h.z) };   // tâm nhìn: chỗ tia giữa chạm mặt phẳng tâm sản phẩm (toàn cảnh: mặt ngang cách sàn 0,8 m)
  }
  const goc8 = (x0, x1, y0, y1, z0, z1) => { const o = []; [x0, x1].forEach((x) => [y0, y1].forEach((y) => [z0, z1].forEach((z) => o.push([x, y, z])))); return o; };
  function canhXuong() {
    const x = xg.may.find((m) => m.ma === D.chon), k = D.xem !== undefined && xg.khu[D.xem], b = xg.bien, doc = cam.aspect < 1.15;
    if (x) return khung(goc8(x.x - 900, x.x + x.dai + 900, 0, 2800, x.z - 1800, x.z + 2600), D.thang ? 0 : -24 * RAD, (D.thang ? 89.9 : 30) * RAD, D.le, 1);
    const ds = k ? goc8(k.x0, k.x1, 0, 1500, k.z0, k.z1) : goc8(b[0] / MM, b[1] / MM, 0, 1500, b[4] / MM, b[5] / MM);
    return khung(ds, D.thang ? 0 : (doc ? -20 : -26) * RAD, (D.thang ? 89.9 : doc ? 50 : 40) * RAD, D.le, 1);
  }
  function canh(muot) {
    if (xg) { bayToi(canhXuong(), muot); return; }
    if (!may) return; gon = false;
    const c = D.chon || {}, doc = cam.aspect < 1, th = D.thang; let b, az, el;
    const cu = c.cum && may.cum[c.cum], day = th ? -520 : 0, sau = may.tam + 170, X = may.tong;
    if (cu) { const x = (cu.x0 + cu.x1) / 2, y = (cu.y0 + cu.y1) / 2, w = Math.max(cu.x1 - cu.x0, 700) * 0.62 + 150, h = Math.max(cu.y1 - cu.y0, 600) * 0.6 + 120; b = goc8(x - w, x + w, Math.max(0, y - h), y + h, 0, sau); az = -20; el = 12; }
    else if (c.vl && may.vl[c.vl]) { const [p, q] = may.vl[c.vl].x; b = goc8(p - 100, q + 100, 0, may.cao, 0, sau); az = doc ? -42 : -14; el = 9; }
    else if (c.doan !== undefined) { const d = may.doan[c.doan]; b = goc8(d.x0 - 40, d.x1 + 40, day, d.cao, 0, sau); az = -16; el = 9; }
    else if (th && doc) b = goc8(-100, Math.min(X, 5000) + 100, day, may.cao, 0, sau);        // điện thoại, nhìn thẳng: 5 m đầu máy, rồi kéo ngang
    else {
      // Cả máy: chiều cao chung lấy theo đoạn thấp nhất, đoạn nào cao hơn thì tính riêng
      const thap = Math.min(...may.doan.map((d) => d.cao)); b = goc8(0, X, 0, thap + 50, -100, sau); may.doan.forEach((d) => { if (d.cao > thap) b.push(...goc8(d.x0, d.x1, 0, d.cao, -100, sau)); });
      b.push(...(th ? [[0, day, 0]] : [[0, 0, 1700], [may.dai, 0, 1700]])); az = -Math.min(60, Math.max(30, 74 - cam.aspect * 20)); el = doc ? 18 : 16;
      if (X < 12000) az = Math.max(az, -34);                                                  // máy ngắn thì không cần nhìn xéo nhiều
    }
    if (th) az = el = 0;
    bayToi(khung(b, az * RAD, el * RAD, D.le || [46, 14, 14, 14]), muot);
  }
  function bayToi(k, muot) {
    if (!muot || it) { bay = null; cam.position.copy(k.vt); ctl.target.copy(k.tam); ctl.update(); ban = true; hen(); return; }
    bay = { t: 0, v0: cam.position.clone(), t0: ctl.target.clone(), v1: k.vt, t1: k.tam }; hen();
  }

  // ---------- Vẽ và chuyển động (chậm hơn thật nhiều lần để nhìn kịp; pha tính bằng số sản phẩm) ----------
  function dong() {
    const q = Q(), a = new T.Matrix4(), b = new T.Matrix4();
    ['qhop', 'qtru'].forEach((k) => {
      const x = L[k]; if (!x) return;
      x.userData.ds.forEach((e, i) => { const w = may.banh[e.i]; a.makeRotationZ(w.g0 + w.chieu * 2 * Math.PI * pha / w.n).setPosition(w.x, w.y, 0); x.setMatrixAt(i, a.multiply(maTran(e, b))); }); x.instanceMatrix.needsUpdate = true;
    });
    if (L.cuon) { L.cuon.userData.ds.forEach((e, i) => { e.g = e.q.chieu * pha * may.buoc / e.q.r; L.cuon.setMatrixAt(i, maTran(e, b)); }); L.cuon.instanceMatrix.needsUpdate = true; }
    L.dai.material.map.offset.x = -(pha % 1); if (L.duong) L.duong.material.map.offset.x = -(pha * 1.5 % 1);
    const vx = new T.Vector3(), vy = new T.Vector3(), vz = new T.Vector3(0, 0, 1);
    ['sp', 'kep'].forEach((ten) => {
      const luoi = L[ten]; let i = 0;
      luoi.userData.sp.forEach((s) => {
        const f = ((pha - s.lech) % 1 + 1) % 1; let j = 1;
        for (let n = 0; n < s.n; n++) {
          const u = (n + f) * s.buoc;
          if (u > s.l) { b.makeScale(0, 0, 0); luoi.setMatrixAt(i++, b); continue; }
          while (j < s.p.length - 1 && s.p[j][2] < u) j++;
          const p0 = s.p[j - 1], p1 = s.p[j], t = (u - p0[2]) / ((p1[2] - p0[2]) || 1), l = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1;
          vx.set((p1[0] - p0[0]) / l, (p1[1] - p0[1]) / l, 0); vy.set(-vx.y, vx.x, 0); b.makeBasis(vx, vy, vz);
          if (s.xoay) b.multiply(a.makeRotationY((s.xoay[0] + (s.xoay[1] - s.xoay[0]) * Math.min(1, Math.max(0, (u / s.l - 0.12) / 0.76))) * RAD));
          q.v.set(p0[0] + (p1[0] - p0[0]) * t + vy.x * s.noi, p0[1] + (p1[1] - p0[1]) * t + vy.y * s.noi, s.z); b.scale(q.s.set(s.kt[0], s.kt[1], s.kt[2])).setPosition(q.v); luoi.setMatrixAt(i++, b);
        }
      });
      luoi.instanceMatrix.needsUpdate = true;
    });
  }
  function ve() { if (!may3) return; if (!xg) dong(); if (bong) { R.shadowMap.needsUpdate = true; bong = false; } R.render(scene, cam); if (ban) datNhan(); ban = false; }
  function hen() { if (!chay && goc && goc.isConnected && !document.hidden) chay = requestAnimationFrame(vong); }
  function vong(t) {
    chay = 0;
    if (!goc || !goc.isConnected || document.hidden) return;      // rời màn thì tự dừng, không tốn pin
    if (bay) {
      bay.t = Math.min(1, bay.t + Math.min(50, t - (bay.luc || t)) / 700); bay.luc = t; const b = bay, e = 1 - Math.pow(1 - b.t, 3);
      cam.position.lerpVectors(b.v0, b.v1, e); ctl.target.lerpVectors(b.t0, b.t1, e); ctl.update(); ban = true; if (b.t >= 1) bay = null;
    }
    const cd = !!D.chay;
    if (ban || (cd && t - cuoi > 30)) { if (cd) pha = (pha + Math.min(100, t - cuoi) / 1000 * 1.6) % 27720; cuoi = t; ve(); }
    if (bay || cd) hen();
  }

  const nap = new Map();
  return {
    LOAI,
    // Trình duyệt có WebGL không. Thử một lần rồi trả ngữ cảnh lại ngay, vì trình duyệt chỉ cho mở ít ngữ cảnh cùng lúc
    hoTro() {
      if (R) return true;
      if (coGL === null) { try { const c = document.createElement('canvas'), g = c.getContext('webgl2') || c.getContext('webgl'), x = g && g.getExtension('WEBGL_lose_context'); coGL = !!g; if (x) x.loseContext(); } catch (e) { coGL = false; } }
      return coGL;
    },
    // Đọc và kiểm tra một file mô hình (đã JSON.parse); khoaMay: tên để gọi lại (mã phiên bản tài liệu). File hỏng thì ném lỗi có chữ hai thứ tiếng. Không cần WebGL
    doc(khoaMay, j) { const m = boDo(kiem(j)); if (khoaMay) nap.set(khoaMay, m); return m; },
    may: (khoaMay) => nap.get(khoaMay) || null,
    quen(khoaMay) { nap.delete(khoaMay); },
    // Gắn vào ô chứa. d: { ma: khoaMay, chon: { doan | cum | vl | loai }, nhan, vatLieu, thang, chay, toi, khiChon, le }
    dat(cho, d) {
      const m = nap.get(d.ma); if (!m) return;
      if (!R) khoiTao();
      const g = JSON.stringify([d.ma, d.chon, !!d.thang]), dau = khoa !== d.ma || may !== m, doiGoc = gocNhin !== g;
      D = d; chonGoi = d.khiChon; xg = null;
      if (goc.parentNode !== cho) { if (keo) taoCtl(); cho.appendChild(goc); }
      if (dau) { may = m; dung(); khoa = d.ma; }
      cheDo(); const co = doCo(); to(); gocNhin = g;
      if (dau || co || doiGoc) canh(!dau && !co);
      ve(); hen();
    },
    // Toàn cảnh. d: { khu, may (xem dungXuong), chon: mã máy, xem: số thứ tự xưởng muốn nhìn gần, nhan, thang: nhìn từ trên, toi, khiChon, le }
    xuong(cho, d) {
      if (!R) khoiTao();
      const k = 'xuong|' + JSON.stringify([d.khu, d.may.map((x) => [x.ma, nap.has(x.khoa) ? x.khoa : '', x.x, x.z, x.dai])]), g = JSON.stringify([d.chon, d.xem, !!d.thang]), dau = khoa !== k, tu = !!xg, doiGoc = gocNhin !== g;
      const m = (a, f, c) => a.reduce((o, x) => Math[f](o, c(x)), f === 'min' ? 1e9 : -1e9), cu = xg && String(xg.bien);
      D = d; chonGoi = d.khiChon; may = null; xg = { khu: d.khu, may: d.may }; xg.bien = [m(d.khu, 'min', (x) => x.x0) * MM, m(d.khu, 'max', (x) => x.x1) * MM, 0, 3, m(d.khu, 'min', (x) => x.z0) * MM, m(d.khu, 'max', (x) => x.z1) * MM]; xg.rong = Math.max(xg.bien[1] - xg.bien[0], xg.bien[5] - xg.bien[4]) / MM;
      if (goc.parentNode !== cho) { if (keo) taoCtl(); cho.appendChild(goc); }
      if (dau) { dungXuong(); khoa = k; }
      nhanXuong(); cheDo(); const co = doCo(); toXuong(); gocNhin = g;
      const doiSan = cu !== String(xg.bien); if (doiSan || co || doiGoc) canh(tu && !co && !doiSan);     // máy vừa tải xong mà sàn không đổi thì giữ góc nhìn đang xem
      ve(); hen();
    },
    canhLai() { canh(true); },
    thu(k) { if (!R) return; const v = cam.position.clone().sub(ctl.target).multiplyScalar(k); bay = null; cam.position.copy(ctl.target).add(v); ctl.update(); ban = true; hen(); },
    // Đang giữ tay trên hình: app hoãn vẽ lại màn cho tới lần sau
    get dangKeo() { return keo; },
    get soLenh() { return R ? R.info.render.calls : 0; },
    // Cho kiểm thử
    _: { get cam() { return cam; }, get ctl() { return ctl; }, get R() { return R; }, get scene() { return scene; }, get L() { return L; }, get xg() { return xg; }, trung }
  };
})();
