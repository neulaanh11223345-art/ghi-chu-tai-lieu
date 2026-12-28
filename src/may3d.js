// ===================== Mô hình 3D của chuyền · 产线3D模型 — phần dựng hình (v1.55, chi tiết hơn từ v1.56, v1.57; mặt sau và đường ống gió từ v1.59; đồ đứng trước máy từ v1.61; khung cửa phía sau từ v1.62) =====================
// Đọc một file mô hình (.json) gồm các khối đơn giản (hộp, trụ, tấm cắt, ống, nhãn, dải vật liệu…) rồi vẽ bằng three.js. Không biết gì về dữ liệu app:
// màn VIEWS.m3d trong app.html đưa vào qua X3D.doc() và X3D.dat(). tools/build.mjs ghép file này vào app ở chỗ /*@@MAY3D@@*/.
// Repo để công khai nên Ở ĐÂY KHÔNG CÓ số liệu máy thật: mỗi máy là một file .json do người dùng nhập trong app (README, mục Mô hình 3D).
// Cần window.THREE (three.js r147) và THREE.OrbitControls, để ở src/lib.
//
// Trục của máy, đơn vị mm: x dọc máy, tăng từ trái sang phải khi đứng ở phía người vận hành; y từ mặt sàn lên; z từ mặt tấm lưng ra phía người vận hành.
// Máy thường chạy từ trái sang phải, nguyên liệu vào ở x = 0. Máy chạy từ phải sang trái thì file ghi chieu: -1, nguyên liệu vào ở x = dai.
const X3D = (function () {
  const RAD = Math.PI / 180, MM = 0.001, bang = (o) => Object.assign(Object.create(null), o);
  // Tên màu dùng trong file mô hình: [màu, độ nhám, độ kim loại]. Thân máy một tông ghi, chi tiết nhỏ có màu riêng
  const MAU = bang({
    lung: ['#CDD1D4', 0.55, 0.15], lung2: ['#BFC4C8', 0.55, 0.15], cot: ['#A3AAB0', 0.55, 0.15], noc: ['#B6BCC1', 0.55, 0.15], be: ['#81898F', 0.5, 0.25], nhom: ['#DDE1E4', 0.4, 0.4], thep: ['#A2A9AF', 0.36, 0.42], thep2: ['#B9BFC4', 0.34, 0.45], den: ['#3A4046', 0.5, 0.15], cao: ['#474B50', 0.8, 0],
    xanh: ['#2C6BD1', 0.45, 0.1], vang: ['#E3A41C', 0.5, 0.05], cam: ['#E27A2B', 0.5, 0.05], trang: ['#F3F5F6', 0.5, 0], tu: ['#D9DDE0', 0.55, 0.1], dai: ['#3F7F8A', 0.75, 0], curoa: ['#2D3236', 0.8, 0], kinh: ['#A9C9EE', 0.15, 0], coc: ['#7FB4E8', 0.3, 0], luc: ['#23A455', 0.45, 0.05], do: ['#D93025', 0.45, 0.05]
  });
  const NHAN = '#13A594';
  let T, R, scene, cam, ctl, goc, lopNhan, sun, hemi, may = null, xg = null, may3 = null, L = {}, nhD = [], nhC = {}, nhX = [], nen = null;
  let D = {}, bay = null, chay = 0, cuoi = 0, pha = 0, ban = true, keo = false, bong = false, gon = false, tuTay = false, khoa = '', gocNhin = '', chonGoi = null, coGL = null, xoay90 = false, nam = null, lan = null, dau1 = null;
  const tay = new Map();
  const it = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- File mô hình ----------
  // { loai: 'mo-hinh-3d', phienBan: 1 | 2 | 3 | 4, chuyen: 'mã chuyền', ten: [vi, zh], dai, tong, cao (mm), buoc (một miếng dọc dải, mm), tam (z của tâm sản phẩm, mm), chieu: 1 | -1,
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
  //   ['s', [[x, y, r]], bước, [dài, dày, rộng], màu, { ten, dau, gap: [tên đoạn, x], theo, xoay: [đầu, cuối], noi, z, nghieng }]  miếng chạy minh hoạ;
  //        dau: bắt đầu luồng mới; gap: tới cuối đường thì gặp miếng của đoạn đó tại x; theo: là má kẹp của máy, chạy cùng nhịp đoạn có tên đó.
  //        Miếng mỏng đi qua lô, qua bánh thì tự cong theo đường (từ v1.64.3). Má kẹp và miếng nằm trên bánh xoay (đường có xoay, các đường cùng vòng tròn với nó) thì để phẳng;
  //        đường khác muốn để phẳng (miếng nằm trên đệm phẳng của bánh) thì ghi phang: 1.
  //        nghieng (từ v1.64.5): miếng phẳng nằm lệch từng ấy độ so với hướng chạy, dương là ngược kim đồng hồ (gói nằm trong khe của bánh xếp chồng)
  // Từ v1.56, file ghi phienBan: 2 thì dùng thêm được các phần và lệnh sau để dựng tới từng chi tiết:
  //   son:  { tên: ['#rrggbb', nhám 0…1, kim loại 0…1] }     màu riêng của máy, dùng như các tên màu có sẵn
  //   mau:  { tên: [[lệnh h | g | t | o | p | l | m | n | i]] }  bộ chi tiết dùng lại nhiều lần, toạ độ quanh gốc của nó
  //   hinh: { tên: { v: viền, lo: [viền] } }                 biên dạng tấm cắt. Viền: [[x, y, r bo góc], …], hoặc [[x, y, d]] là vòng tròn, [[x, y, dài, rộng, góc]] là rãnh đầu tròn
  //   nhan: { tên: { kt: [rộng, cao], ve: [nét vẽ] } }        nhãn dán, mặt đồng hồ, hình khắc. Gốc ở góc trên bên trái, y xuống dưới, mm. Nét vẽ:
  //         ['o', x, y, rộng, cao, màu, bo] · ['tron', x, y, d, màu, nét] · ['cung', x, y, d, từ, đến, nét, màu] · ['net', [[x, y], …], nét, màu] · ['chu', x, y, cỡ, chữ, màu, căn -1 | 0 | 1, đậm]
  //   ['i', tên mẫu, x, y, góc, z]  đặt một bộ chi tiết      ['p', tên hình, x, y, z0, z1, góc, màu, kính]  tấm cắt theo biên dạng
  //   ['l', x, y, [[z, d], …], màu]  chi tiết tiện tròn, trục vuông góc tấm lưng     ['m', [[x, y, z], …], d, màu]  ống mềm, dây
  //   ['n', tên nhãn, x, y, z, góc]  dán nhãn, tâm nhãn ở x, y      ['nen', 2]  khung che phía ngoài máy: chỉ hiện khi bật "Khung ngoài"
  //   Rộng của 'c' ghi được [z0, z1]; 'd' có thêm xoan: [góc đầu, góc cuối] cho một đoạn thẳng bị vặn; trong 'q' dùng thêm được g, p, l, i
  // Từ v1.57, file ghi phienBan: 3 thì dùng thêm được:
  //   ['e', màu, z0, z1, [viền, …]]  nhiều miếng nổi cùng màu, cùng độ dày, mặt sau tựa vào khối khác nên không vẽ; nhẹ hơn 'p' nhiều lần. Dùng được trong mẫu.
  //         Viền ghi gọn: [x, y, dx, dy, dx, dy, …], điểm đầu rồi tới các bước đi (mm). Miếng có lỗ thì ghi [viền ngoài, lỗ, …]
  //   ['y', x, z, góc, [lệnh, …]]  cả bộ quay quanh trục đứng đi qua (x, z), cho phần đứng vuông góc với máy. Trong đó dùng được mọi lệnh trừ q, s, y
  // Từ v1.59 có thêm (vẫn phienBan: 3; app cũ hơn vẫn mở được, chỉ không tắt riêng được phần này):
  //   ['nen', 3]  phần nằm ngoài khuôn máy, như đường ống gió và quạt đặt ở tầng khác: bật tắt bằng nút "Ống gió", không vào toàn cảnh, không tính vào khổ máy. Không dùng q, c, d, s ở phần này
  //   Cụm loại 'dc' (mô tơ, dây đai) nằm hẳn sau mặt tấm lưng (z ≤ 0): có ít nhất một cụm như vậy thì app hiện nút "Mặt sau". Khi đó cụm loại khác lùi sâu quá 200 mm cũng tính là cụm phía sau:
  //   nhãn hiện khi đứng ở phía sau, chọn cụm đó thì máy quay ra sau. Đứng lùi ra ngoài cả khung máy (khối 'nen' 1) là đồ đứng rời, tạm ẩn lúc soi một đoạn từ phía sau
  // Từ v1.62, file ghi phienBan: 4 thì dựng thêm được khung cửa phía sau máy, bật tắt bằng nút "Cửa sau", mở đóng bằng nút "Mở cửa sau":
  //   ['nen', 4]  phần đứng yên của khung: cột, dầm, tủ gắn trong khung, tấm kín. Không dùng q, c, d, s ở phần này
  //   Cụm đứng rời phía sau mà mặt chính quay vào máy (tủ điện, máy keo) thì ghi thêm mat: 1. Chọn nó thì đứng ở lối đi nhìn thẳng vào mặt chính, máy và ống gió tạm ẩn cho khỏi che
  //   ['k', x, z, góc đóng, góc mở, [lệnh, …]]  một cánh cửa quay quanh bản lề đứng ở (x, z); toạ độ trong cánh tính từ bản lề, góc như lệnh 'y'. Tự thuộc khung cửa sau, dùng được các lệnh của mẫu
  //   Soi một đoạn từ phía sau lúc cửa đang đóng, hay soi một cụm khác ở phía sau, thì cả khung cửa tạm ẩn cho khỏi che
  const GIOI = { khoi: 60000, diem: 180000, o: 120000, net: 600000, mieng: 40000, cum: 800, doan: 60, vl: 60, son: 80, bo: 600, hinh: 4000, nhan: 300, luoi: 5000, sau: 5 }, MA = /^[a-z][a-z0-9_-]{0,39}$/i, TRUOC = 1200;          // TRUOC: cụm nào cách mặt tấm lưng ra phía trước hơn bấy nhiêu mm là đồ đứng rời trước máy
  const hong = (vi, zh) => { throw new Error('File mô hình hỏng ở ' + vi + ' · 模型文件有误：' + zh); };
  const hopRong = () => ({ x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, z0: 1e9, z1: -1e9 });       // khoảng trống, gặp khối nào thì nới ra theo khối đó
  function kiem(j) {
    if (!j || typeof j !== 'object' || j.loai !== 'mo-hinh-3d') throw new Error('Đây không phải file mô hình 3D · 不是3D模型文件');
    if (![1, 2, 3, 4].includes(j.phienBan)) throw new Error('File mô hình cần bản app mới hơn · 模型文件需要更新的应用版本');
    const so = (v, cho, a, b) => (typeof v === 'number' && v >= a && v <= b ? v : hong(cho, cho)), ds = (v, cho, n) => (Array.isArray(v) && v.length <= n ? v : hong(cho, cho));
    const chu = (v, n) => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '').slice(0, n || 120), hai = (v, n) => (Array.isArray(v) ? [chu(v[0], n), chu(v[1], n)] : [chu(v, n), '']), gt = (v) => (Array.isArray(v) ? hai(v, 400) : chu(v, 400));
    const ts = (v, cho) => ds(v || [], cho, 60).filter(Array.isArray).map((r) => [hai(r[0]), gt(r[1]), hai(r[2]), r[3] ? 1 : 0]);
    const m = { chuyen: chu(j.chuyen, 40).trim(), ten: hai(j.ten), dai: so(j.dai, 'dai', 500, 300000), cao: so(j.cao, 'cao', 200, 20000), buoc: so(j.buoc, 'buoc', 5, 5000), tam: so(j.tam === undefined ? 250 : j.tam, 'tam', -5000, 5000), thongSo: ts(j.thongSo, 'thongSo'), ghiChu: ds(j.ghiChu || [], 'ghiChu', 20).map((x) => hai(x, 1200)) };
    m.tong = so(j.tong === undefined ? m.dai : j.tong, 'tong', m.dai, 400000); m.chieu = j.chieu === undefined || j.chieu === 1 ? 1 : j.chieu === -1 ? -1 : hong('chieu', 'chieu');
    m.doan = ds(j.doan, 'doan', GIOI.doan).map((d, i) => ({ x0: so(d && d.x0, 'doan ' + (i + 1), -1e5, 4e5), x1: so(d.x1, 'doan ' + (i + 1), d.x0 + 1, 4e5), cao: so(d.cao, 'doan ' + (i + 1), 1, 20000), ngan: hai(d.ngan), ten: hai(d.ten) }));
    if (!m.doan.length) hong('doan', 'doan');
    m.vl = bang(); const vls = Object.keys(j.vl || {}); if (vls.length > GIOI.vl) hong('vl', 'vl');
    vls.forEach((id) => { const v = j.vl[id], cho = 'vl ' + id.slice(0, 40); if (!MA.test(id) || !v || !/^#[0-9a-f]{6}$/i.test(v.mau)) hong(cho, cho); m.vl[id] = { ten: hai(v.ten), mau: v.mau, kho: so(v.kho === undefined ? 0 : v.kho, cho, 0, 20000), uoc: v.uoc ? 1 : 0, x: v.x ? [so(v.x[0], cho, -1e5, 4e5), so(v.x[1], cho, -1e5, 4e5)] : [0, m.dai], cuon: gt(v.cuon), viec: hai(v.viec, 600) }; });
    m.cum = bang();
    ds(j.cum || [], 'cum', GIOI.cum).forEach((c, i) => { const cho = 'cum ' + (i + 1); if (!c || typeof c.id !== 'string' || !MA.test(c.id) || m.cum[c.id]) hong(cho, cho); m.cum[c.id] = Object.assign({ id: c.id, loai: LOAI[c.loai] ? c.loai : 'khac', ngan: hai(c.ngan), ten: hai(c.ten), ma: chu(c.ma, 60), mat: c.mat === 1 ? 1 : 0, ts: ts(c.ts, cho), vl: ds(c.vl || [], cho, GIOI.vl).filter((v) => m.vl[v]) }, hopRong()); });
    m.khoi = ds(j.khoi, 'khoi', GIOI.khoi);
    // Bảng tên của phienBan 2. f nhận từng phần, trả về undefined là phần đó hỏng
    const muc = (ten, n, f) => { const o = bang(), v = j[ten] || {}, k = Object.keys(v); if (typeof v !== 'object' || k.length > n) hong(ten, ten); k.forEach((x) => { const r = MA.test(x) && v[x] ? f(v[x]) : undefined; if (r === undefined) hong(ten + ' ' + x.slice(0, 40), ten + ' ' + x.slice(0, 40)); o[x] = r; }); return o; };
    const laSo = (v) => typeof v === 'number' && v > -1e6 && v < 1e6;
    m.son = muc('son', GIOI.son, (v) => (Array.isArray(v) && /^#[0-9a-f]{6}$/i.test(v[0]) && [v[1], v[2]].every((x) => laSo(x) && x >= 0 && x <= 1) ? v.slice(0, 3) : undefined));
    m.mau = muc('mau', GIOI.bo, (v) => (Array.isArray(v) && v.length <= 4000 ? v : undefined));
    m.hinh = muc('hinh', GIOI.hinh, (v) => {
      const vien = (q) => Array.isArray(q) && q.length && q.length <= 600 && q.every((p) => Array.isArray(p) && p.length >= 2 && p.length < 6 && p.every(laSo)) && (q.length > 2 || (q.length === 1 && q[0][2] > 0 && !(q[0][3] <= 0)));
      if (!vien(v.v) || !Array.isArray(v.lo || []) || (v.lo || []).length > 300 || !(v.lo || []).every(vien)) return undefined;
      const vg = [vienTam(v.v, 1)].concat((v.lo || []).map((q) => vienTam(q, -1))), x = vg[0].map((p) => p[0]), y = vg[0].map((p) => p[1]), b = [Math.min(...x), Math.max(...x), Math.min(...y), Math.max(...y)];
      return vg.every((q) => q.length > 2) && b[1] > b[0] && b[3] > b[2] ? { vg, b, n: vg.reduce((a, q) => a + q.length, 0) } : undefined;
    });
    const NET = { o: 'sssscS', tron: 'ssscS', cung: 'ssssssc', net: 'dsc', chu: 'ssstcSS' };         // s số, S số có thể bỏ, c màu, t chữ, d danh sách điểm
    m.nhan = muc('nhan', GIOI.nhan, (v) => {
      if (!Array.isArray(v.kt) || ![v.kt[0], v.kt[1]].every((x) => laSo(x) && x > 0.5 && x < 3000) || !Array.isArray(v.ve) || v.ve.length > 400) return undefined;
      const ve = v.ve.map((e) => {
        const k = Array.isArray(e) && typeof e[0] === 'string' && Object.prototype.hasOwnProperty.call(NET, e[0]) && NET[e[0]]; if (!k) return null;
        return [...k].every((t, i) => { const x = e[i + 1]; return t === 's' ? laSo(x) : t === 'S' ? x === undefined || laSo(x) : t === 'c' ? typeof x === 'string' && !!sac(x, m) : t === 't' ? typeof x === 'string' && x.length <= 200 : Array.isArray(x) && x.length <= 400 && x.every((p) => Array.isArray(p) && laSo(p[0]) && laSo(p[1])); }) ? e : null;
      });
      return ve.every(Boolean) ? { kt: [v.kt[0], v.kt[1]], ve } : undefined;
    });
    return m;
  }
  // Màu theo tên: màu riêng của máy, tên có sẵn, vật liệu, hoặc mã #rrggbb → [màu, nhám, kim loại]
  function sac(c, m) { return (m && m.son && m.son[c]) || MAU[c] || (m && m.vl[c] ? [m.vl[c].mau, 0.75, 0] : /^#[0-9a-f]{6}$/i.test(c) ? [c, 0.5, 0.15] : null); }
  // Loại cụm: [tên Việt, tên Trung, thứ tự giữ chỗ khi nhãn chen nhau (nhỏ được trước), 1 = cụm phụ]
  const LOAI = bang({
    in: ['Máy in phun', '喷码机', 0], cat: ['Dao, ép, hàn', '切刀·压合站', 0], keo: ['Phun, quét keo', '喷胶·刮胶', 3], jp: ['Chỉnh lệch', '纠偏器', 3], cam: ['Camera', '相机', 3], banh: ['Bánh chuyển, trống', '转移轮·转鼓', 2], gap: ['Gấp, dán', '折叠·贴合', 1],
    xa: ['Trục xả cuộn', '放卷轴', 1], noi: ['Nối cuộn', '接料机构', 5], tru: ['Giàn trữ', '储料架', 4], bang: ['Băng tải, băng hút', '输送带·吸附带', 5], loai: ['Loại phế', '剔废', 2], xep: ['Xếp chồng, băng ra', '理片·出料', 1],
    dc: ['Mô tơ, dây đai', '电机·传动', 6], dien: ['Tủ điện', '电控柜', 4], ong: ['Ống gió, quạt', '风管·风机', 2],
    lk: ['Lô kéo', '牵引辊', 8, 1], tay: ['Tay căng', '张力臂', 7, 1], hut: ['Miệng hút', '吸口', 9, 1], khi: ['Lọc khí', '气源处理', 9, 1], cua: ['Cửa sau, khung che', '后门·护框', 8, 1], khac: ['Cụm khác', '其他', 5]
  });

  // Bộ quay quanh trục đứng { g: góc, x, z: chỗ đứng của trục }: điểm trong bộ → điểm của máy; hai bộ lồng nhau → một bộ
  const raF = (F, x, y, z) => { const c = Math.cos(F.g), s = Math.sin(F.g); return [F.x + x * c + z * s, y, F.z - x * s + z * c]; };
  const noiF = (A, B) => { const q = raF(A, B.x, 0, B.z); return { g: A.g + B.g, x: q[0], z: q[2] }; };
  // Đoạn tiếp tuyến từ vòng a sang vòng b. r > 0: tâm nằm bên trái hướng đi (quấn ngược kim đồng hồ), r < 0: bên phải, r = 0: điểm gãy
  function tiep(a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy), k = Math.max(-1, Math.min(1, (a[2] - b[2]) / (d || 1))), c = Math.sqrt(1 - k * k), ux = dx / (d || 1), uy = dy / (d || 1);
    const tx = c * ux - k * uy, ty = c * uy + k * ux;
    return [[a[0] + a[2] * ty, a[1] - a[2] * tx], [b[0] + b[2] * ty, b[1] - b[2] * tx]];
  }
  // Danh sách lô [x, y, ±r] → đường gấp khúc ôm qua các lô, mỗi điểm kèm quãng đường từ đầu dải. kin: vòng kín (dây đai)
  function tuyen(ds, kin) {
    const n = ds.length, m = kin ? n : n - 1, seg = [], p = [], dai = (s) => Math.hypot(s[1][0] - s[0][0], s[1][1] - s[0][1]);
    for (let i = 0; i < m; i++) seg.push(tiep(ds[i], ds[(i + 1) % n]));
    const cung = (q, A, B) => {                                        // cung ôm lô q, từ cuối đoạn A tới đầu đoạn B
      if (!q[2]) return; const a = A[1], b = B[0];
      const g0 = Math.atan2(a[1] - q[1], a[0] - q[0]), r = Math.abs(q[2]); let g = Math.atan2(b[1] - q[1], b[0] - q[0]) - g0;
      if (q[2] > 0) while (g < -1e-6) g += 2 * Math.PI; else while (g > 1e-6) g -= 2 * Math.PI;
      // Dải hơi lõm ở lô này (tới 28°) là không tì vào lô, không phải quấn gần trọn một vòng: hai đoạn nối thẳng nhau ở chỗ chúng gặp nhau
      if (Math.abs(g) > 5.8) { const t = Math.tan(Math.PI - Math.abs(g) / 2), k = q[2] > 0 ? t : -t, x = a[0] + (a[1] - q[1]) * k, y = a[1] - (a[0] - q[0]) * k; if (Math.min(dai(A), dai(B)) > r * t) { a[0] = b[0] = x; a[1] = b[1] = y; } return; }
      const k = Math.ceil(Math.abs(g) / Math.min(0.26, Math.sqrt(4 / r)));                  // dây cung cách cung thật không quá nửa mm
      for (let i = 1; i < k; i++) p.push([q[0] + r * Math.cos(g0 + g * i / k), q[1] + r * Math.sin(g0 + g * i / k)]);
    };
    seg.forEach((s, i) => { if (i) cung(ds[i], seg[i - 1], s); p.push(s[0], s[1]); });
    if (kin) { cung(ds[0], seg[n - 1], seg[0]); p.push(seg[0][0].slice()); }
    const o = p.filter((q, i) => !i || Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) > 0.5);
    let s = 0; o.forEach((q, i) => { if (i) s += Math.hypot(q[0] - o[i - 1][0], q[1] - o[i - 1][1]); q[2] = s; });
    return o;
  }

  // Miếng sản phẩm mềm, đi qua lô hay bánh thì cong theo. Đường chạy của miếng kéo dài thêm nửa miếng ở hai đầu cho phần thò ra: đi tiếp theo đường nối liền với nó
  // (hai đầu cách nhau dưới 12 mm, lệch hướng dưới 20°), không có thì đi thẳng. Mỗi điểm: [x, y, quãng đường tính từ đầu đường của miếng, pháp tuyến bên trái (2 số)]
  const huongDi = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }, doiHuong = (a, b) => Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]), lechHuong = (a, b) => Math.abs(doiHuong(a, b));
  // Vòng tròn qua ba điểm: [x, y, bán kính]; ba điểm gần thẳng hàng thì null
  function vong3(a, b, c) {
    const x1 = b[0] - a[0], y1 = b[1] - a[1], x2 = c[0] - a[0], y2 = c[1] - a[1], m = 2 * (x1 * y2 - y1 * x2), p = x1 * x1 + y1 * y1, q = x2 * x2 + y2 * y2; if (Math.abs(m) < 0.02 * q) return null;
    const x = (y2 * p - y1 * q) / m, y = (x1 * q - x2 * p) / m; return [a[0] + x, a[1] + y, Math.hypot(x, y)];
  }
  function keoDai(s, ds) {
    const them = (k) => {                                               // k = 1: từ cuối đường đi tới; -1: từ đầu đường lùi về
      const ra = [], xuoi = (x) => (k > 0 ? x.p : x.p.slice().reverse()); let x = s, con = s.kt[0] / 2 + 1, dx = 0, dy = 0;
      for (let vong = 0; con > 0 && vong < 9; vong++) {
        const p = xuoi(x), e = p[p.length - 1], h = huongDi(p[p.length - 2], e); let noi = null, gan = 12;
        ds.forEach((y) => { const c = k > 0 ? y.p[0] : y.p[y.p.length - 1], d = y === x ? 99 : Math.hypot(c[0] - e[0], c[1] - e[1]); if (d < gan && lechHuong(h, huongDi(...xuoi(y))) < 0.35) { gan = d; noi = y; } });
        if (!noi) { ra.push([e[0] + dx + h[0] * con, e[1] + dy + h[1] * con]); break; }
        const q = xuoi(noi); dx += e[0] - q[0][0]; dy += e[1] - q[0][1]; x = noi;
        for (let i = 1; i < q.length && con > 0; i++) { const a = q[i - 1], b = q[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = Math.min(1, con / (l || 1)); ra.push([a[0] + (b[0] - a[0]) * t + dx, a[1] + (b[1] - a[1]) * t + dy]); con -= l; }
      }
      return ra;
    };
    const n = s.p.length - 1, them1 = (k) => { let e = s.p[k > 0 ? n : 0], u = e[2]; return them(k).map((q) => { u += k * Math.hypot(q[0] - e[0], q[1] - e[1]); e = q; return [q[0], q[1], u]; }); }, o = [];
    // Đường ghi trong file có khi lẫn một bậc hay một đoạn lùi vài mm ở chỗ nối: bỏ đi, không thì miếng bị gập, bị lật ở đó
    [...them1(-1).reverse(), ...s.p.map((q) => [q[0], q[1], q[2]]), ...them1(1)].forEach((q, i, tat) => {
      const k = o.length, a = o[k - 1], b = o[k - 2], c = tat[i + 1];
      if (b && c && Math.hypot(q[0] - a[0], q[1] - a[1]) < 10) { const h = huongDi(a, q), t = doiHuong(huongDi(b, a), h), v = doiHuong(h, huongDi(q, c)); if (Math.abs(t) > 0.8 && Math.abs(v) > 0.8 && (t * v < 0 || Math.abs(t) > 2.6)) return; }
      o.push(q);
    });
    o.forEach((q, i) => { const a = huongDi(o[Math.max(0, i - 1)], o[Math.max(1, i)]), b = huongDi(o[Math.min(o.length - 2, i)], o[Math.min(o.length - 1, i + 1)]), l = Math.hypot(a[0] + b[0], a[1] + b[1]), h = l > 0.2 ? [(a[0] + b[0]) / l, (a[1] + b[1]) / l] : b; q[3] = -h[1]; q[4] = h[0]; });
    return o;
  }
  // Các lát ngang của một miếng dài 1, rộng 1, bốn góc bo như miếng phẳng: [chỗ dọc miếng -0,5…0,5, nửa bề rộng, hướng mặt bên (2 số, dọc và ngang)]. Đường gần như thẳng thì trả về null: cứ vẽ miếng phẳng
  function chiaLat(s) {
    const q = s.q, n = q.length, re = q.map((p, i) => (i && i < n - 1 ? lechHuong(huongDi(q[i - 1], p), huongDi(p, q[i + 1])) : 0)); let a = 1, g = 0, max = 0, r = 1e4;
    for (let i = 1; i < n - 1; i++) { g += re[i]; while (q[i][2] - q[a][2] > s.kt[0]) g -= re[a++]; max = Math.max(max, g); if (re[i] > 0.02) r = Math.min(r, (q[i + 1][2] - q[i - 1][2]) / 2 / re[i]); }
    if (max < 0.12) return null;
    const e = 0.22, buoc = Math.max(4, r * 0.2) / s.kt[0], m = Math.min(10, Math.max(4, Math.ceil(2 * e / buoc))), k = Math.min(24, Math.max(4, Math.ceil((1 - 2 * e) / buoc))), dau = [], giua = [];
    for (let i = 0; i <= m; i++) { const t = i / m, x = t * s.kt[2], z = (1 - t) * s.kt[0], l = Math.hypot(x, z); dau.push([0.5 - e * (1 - t) * (1 - t), 0.5 - e * t * t, x / l, z / l]); }
    for (let i = 1; i < k; i++) giua.push([(1 - 2 * e) * (i / k - 0.5), 0.5, 0, 1]);
    return [...dau.map(([x, h, nx, nz]) => [-x, h, -nx, nz]).reverse(), ...giua, ...dau];
  }

  // Viền của tấm cắt → vòng điểm [x, y, pháp tuyến cạnh trước (2 số), pháp tuyến cạnh sau (2 số)], pháp tuyến hướng ra khỏi phần đặc.
  // Góc bo và vòng tròn chia thành cung, hai pháp tuyến bằng nhau nên nhìn tròn đều. chieu 1: viền ngoài (ngược kim đồng hồ), -1: lỗ
  function vienTam(v, chieu) {
    const p = [], cung = (x, y, r, g0, g, dau) => { const n = Math.max(2, Math.ceil(Math.abs(g) / Math.min(0.8, Math.max(0.07, 0.95 / Math.sqrt(r))))); for (let i = 0; i <= n; i++) { const c = Math.cos(g0 + g * i / n), s = Math.sin(g0 + g * i / n); p.push([x + r * c, y + r * s, dau * c, dau * s, dau * c, dau * s]); } };
    if (v.length === 1) {
      const [x, y, d, w, g] = v[0];
      if (w === undefined || w >= d) { cung(x, y, d / 2, 0, 2 * Math.PI * chieu, chieu); p.pop(); return p; }
      const a = (g || 0) * RAD, l = (d - w) / 2, c = Math.cos(a) * l, s = Math.sin(a) * l; cung(x + c, y + s, w / 2, a - chieu * Math.PI / 2, chieu * Math.PI, chieu); cung(x - c, y - s, w / 2, a + chieu * Math.PI / 2, chieu * Math.PI, chieu); return p;
    }
    let q = v.filter((a, i) => { const b = v[(i + 1) % v.length]; return Math.hypot(a[0] - b[0], a[1] - b[1]) > 1e-6; }), dt = 0; const n = q.length; if (n < 3) return p;
    q.forEach((a, i) => { const b = q[(i + 1) % n]; dt += a[0] * b[1] - b[0] * a[1]; }); if (dt * chieu < 0) q = q.slice().reverse();
    q.forEach((o, i) => {
      const a = q[(i + n - 1) % n], b = q[(i + 1) % n], la = Math.hypot(a[0] - o[0], a[1] - o[1]), lb = Math.hypot(b[0] - o[0], b[1] - o[1]), ux = (a[0] - o[0]) / la, uy = (a[1] - o[1]) / la, vx = (b[0] - o[0]) / lb, vy = (b[1] - o[1]) / lb;
      const c = Math.max(-1, Math.min(1, ux * vx + uy * vy)), nua = Math.acos(c) / 2, re = ux * vy - uy * vx, t = Math.min((o[2] || 0) / Math.tan(nua || 1e-3), la / 2, lb / 2), r = t * Math.tan(nua);
      if (!(r > 0.05) || Math.abs(re) < 1e-3) { p.push([o[0], o[1], -uy, ux, vy, -vx]); return; }
      const k = re < 0 ? 1 : -1, d = r / Math.sin(nua), m = Math.hypot(ux + vx, uy + vy), x = o[0] + (ux + vx) / m * d, y = o[1] + (uy + vy) / m * d, g0 = Math.atan2(o[1] + uy * t - y, o[0] + ux * t - x); let g = Math.atan2(o[1] + vy * t - y, o[0] + vx * t - x) - g0;
      while (g > Math.PI) g -= 2 * Math.PI; while (g < -Math.PI) g += 2 * Math.PI; cung(x, y, r, g0, g, k);
    });
    return p;
  }

  // Chạy các lệnh của file → danh sách khối theo từng lưới vẽ. Lệnh lạ, số hỏng, màu lạ: báo lỗi kèm số thứ tự khối
  // khoi: mọi khối đặc { h: hình, x, y, z, sx, sy, sz, g, tr, c: màu, lop, trong, i }. h: 'hop', 'tru' + số cạnh, hoặc khoá của m.luoi (tấm cắt, chi tiết tiện).
  // lop: 0 to, 1 vừa, 2 nhỏ (nhìn xa thì khỏi vẽ), 3 khung ngoài, 4 đường ống gió, 5 khung cửa sau, 6 cánh cửa lúc đóng, 7 cánh cửa lúc mở (ba lớp này có nho: chi tiết nhỏ). roi: thuộc cụm đứng rời, 1 sau khung máy (tủ điện, máy keo, giá cuộn), 2 trước máy (khung cuộn ngoài). i: bánh quay mà khối đó nằm trên
  function boDo(m) {
    const lenh = m.khoi, o = Object.assign(m, { khoi: [], cuon: [], banh: [], mem: [], ong: [], tem: [], net: [], sp: [], kep: [], luoi: new Map(), ngoai: 0, sau: 0, khung: 0, gio: [], che: [], lung: 0, cua: 0 }), ten = bang(), oGio = new Map();       // sau: máy lùi ra sau mặt tấm lưng bao nhiêu mm, khung: riêng khung máy; gio: hộp bao [x0, x1, y0, y1, z0, z1] của đường ống gió, mỗi 2 m dọc máy một hộp; lung: số trục truyền động ở mặt sau máy; cua: số khối của khung cửa sau; che: hộp bao của từng khối to và đục [mã cụm, x0, x1, y0, y1, z0, z1], để biết đứng đâu thì cụm đang soi bị khuất
    let cum = '', vl = '', nenO = 0, thu = 0, diem = 0, dem = 0, soO = 0, net = 0, sau = '', quay = -1, F = null, canh2 = 0, khoK = null, H = { x: 0, y: 0, z: 0, g: 0, c: 1, s: 0 };
    const loi = () => hong('khối ' + (thu + 1) + (sau && ' (mẫu ' + sau + ')'), '第' + (thu + 1) + '块' + (sau && '（组件 ' + sau + '）'));
    const so = (v) => (typeof v === 'number' && v > -1e6 && v < 1e6 ? v : loi()), sos = (b, a, n) => { for (let i = a; i < a + n; i++) so(b[i]); return b; };
    const mau = (c) => (typeof c === 'string' && sac(c, m) ? c : loi());
    const duong = (ds, it) => { if (!Array.isArray(ds) || ds.length < it || (diem += ds.length) > GIOI.diem) loi(); return ds.map((q) => (Array.isArray(q) ? [so(q[0]), so(q[1]), so(q[2] || 0)] : loi())); };
    const doanCua = (x) => { let k = 0, gan = 1e9; for (let i = 0; i < m.doan.length; i++) { const d = m.doan[i], l = x < d.x0 ? d.x0 - x : x < d.x1 ? 0 : x - d.x1 + 0.001; if (l < gan) { gan = l; k = i; } } return k; };       // máy chạy phải sang trái thì đoạn 1 có x lớn nhất
    const doanF = (x, z) => doanCua(F ? raF(F, x, 0, z)[0] : x), oCua = (x, y, z) => Math.floor((F ? raF(F, x, 0, z)[0] : x) / 1600) + (y > 1350 ? 'a' : 'b');       // oCua: ô 1,6 m dọc máy, chia trên dưới, để bỏ vẽ phần ngoài khung hình
    const noi = (c, x0, x1, y0, y1, z0, z1) => { c.x0 = Math.min(c.x0, x0); c.x1 = Math.max(c.x1, x1); c.y0 = Math.min(c.y0, y0); c.y1 = Math.max(c.y1, y1); c.z0 = Math.min(c.z0, z0); c.z1 = Math.max(c.z1, z1); return c; }, o2m = (x) => Math.max(-250, Math.min(250, Math.floor(x / 2000)));
    const mo = (x0, x1, y0, y1, z1, z0, duc) => { if (quay >= 0) { const w = o.banh[quay], r = Math.hypot(Math.max(-x0, x1), Math.max(-y0, y1)); x0 = w.x - r; x1 = w.x + r; y0 = w.y - r; y1 = w.y + r; }
      if (F) { const q = [[x0, z0], [x1, z0], [x0, z1], [x1, z1]].map(([x, z]) => raF(F, x, 0, z)), X = q.map((p) => p[0]); x0 = Math.min(...X); x1 = Math.max(...X); z0 = Math.min(...q.map((p) => p[2])); z1 = Math.max(...q.map((p) => p[2])); }
      if (duc && nenO !== 4 && Math.max(x1 - x0, y1 - y0, z1 - z0) > 200) o.che.push([cum, x0, x1, y0, y1, z0, z1]);
      if (canh2 === 2) return; if (canh2) khoK = khoK ? [Math.min(khoK[0], x0), Math.max(khoK[1], x1)] : [x0, x1]; const c = m.cum[cum]; if (c) { noi(c, x0, x1, y0, y1, z0, z1); if (nenO === 3) c.gio = 1; else if (nenO === 4) c.cua = 1; }        // cánh mở không tính vào khổ máy
      if (nenO !== 3) { o.sau = Math.max(o.sau, -z0); if (nenO === 1) o.khung = Math.max(o.khung, -z0); return; }
      const a = o2m(x0), n = o2m(x1); for (let k = a; k <= n; k++) oGio.set(k, noi(oGio.get(k) || hopRong(), k === a ? x0 : k * 2000, k === n ? x1 : (k + 1) * 2000, y0, y1, z0, z1)); };
    const ra = (x, y) => [H.x + x * H.c - y * H.s, H.y + x * H.s + y * H.c];           // toạ độ trong mẫu → toạ độ của máy
    // Thân ống che tầm nhìn theo từng khúc giữa hai điểm, khúc nằm xéo thì chia nhỏ cho hộp bao khỏi to hơn hẳn ống
    const cheOng = (p, d) => { const q = F ? p.map((a) => raF(F, ...a)) : p; for (let i = 1; i < q.length; i++) { const a = q[i - 1], v = q[i].map((e, k) => e - a[k]), l = Math.hypot(...v); if (d * Math.max(l, d) < 2e4) continue;
      const n = v.filter((e) => Math.abs(e) > d / 2).length > 1 ? Math.min(40, Math.ceil(l / d)) : 1; for (let j = 0; j < n; j++) o.che.push([cum, ...v.flatMap((e, k) => { const s = a[k] + e * j / n, t = s + e / n; return [Math.min(s, t) - d / 2, Math.max(s, t) + d / 2]; })]); } };
    const lopCua = (lon) => (nenO > 1 ? nenO + 1 + canh2 : lon < 28 ? 2 : lon < 90 ? 1 : 0), nho = (lon) => (nenO === 4 && ++o.cua && lon < 28 ? 1 : 0);       // canh2: đang dựng cánh cửa ở tư thế đóng (1), mở (2)
    // Đặt một khối: b tính trong mẫu đang mở; w, h: bề rộng, cao của khối trước khi xoay; cx, cy: tâm hình so với gốc khối
    const them = (ds, b, w, h, dz, cx, cy) => {
      if (++dem > GIOI.khoi) loi();
      const [x, y] = ra(b.x, b.y), g = (b.g || 0) + H.g, c = Math.cos(g), s = Math.sin(g), rx = (w * Math.abs(c) + h * Math.abs(s)) / 2, ry = (w * Math.abs(s) + h * Math.abs(c)) / 2, X = x + (cx || 0) * c - (cy || 0) * s, Y = y + (cx || 0) * s + (cy || 0) * c, z1 = b.z + H.z + (b.sz && !b.day ? dz / 2 : dz), lon = Math.max(w, h, dz);
      Object.assign(b, { x, y, z: b.z + H.z, g, cum, vl, nen: nenO, d: quay < 0 ? doanF(X, z1) : doanCua(o.banh[quay].x), o: oCua(X, Y, z1), lop: lopCua(lon), nho: nho(lon) }); if (quay >= 0) b.i = quay; if (F) b.F = F; if (b.h === 'hop' && (b.lop === 2 || b.nho)) b.h = 'hopn'; if (nenO === 2) o.ngoai++;
      else {
        // Khối dài nằm xéo: cộng khổ theo từng khúc, khỏi thành một hộp bao to hơn hẳn khối thật
        const dai = Math.max(w, h), n = dai > 700 && Math.abs(c * s) > 0.1 ? Math.min(40, Math.ceil(dai / 300)) : 1, ux = w < h ? -s : c, uy = w < h ? c : s, hx = n > 1 ? (dai / n * Math.abs(ux) + Math.min(w, h) * Math.abs(uy)) / 2 : rx, hy = n > 1 ? (dai / n * Math.abs(uy) + Math.min(w, h) * Math.abs(ux)) / 2 : ry;
        for (let i = 0; i < n; i++) { const t = ((i + 0.5) / n - 0.5) * dai, a = X + (n > 1 ? t * ux : 0), e = Y + (n > 1 ? t * uy : 0); mo(a - hx, a + hx, e - hy, e + hy, z1, z1 - dz, !b.trong); }
      }
      ds.push(b);
    };
    const canh = (d) => (d < 13 ? 8 : d < 34 ? 12 : d < 90 ? 20 : d < 220 ? 30 : 48);       // khối tròn to thì chia nhiều cạnh hơn
    const luoi = (k, f) => { if (!o.luoi.has(k)) { if (o.luoi.size >= GIOI.luoi) loi(); o.luoi.set(k, f()); } return k; };
    const hop = (x, y, z0, z1, sx, sy, g, c, trong) => them(o.khoi, { h: 'hop', x, y, z: (z0 + z1) / 2, sx, sy, sz: z1 - z0, g: g * RAD, c: mau(c), trong: trong ? 1 : 0 }, sx, sy, z1 - z0);
    // Lệnh dựng khối đặc: dùng được ở ngoài, trong mẫu và trong phần quay
    const DAC = {
      h: (b) => { const [, x0, x1, y0, y1, z0, z1] = sos(b, 1, 6); hop((x0 + x1) / 2, (y0 + y1) / 2, z0, z1, x1 - x0, y1 - y0, 0, b[7], b[8]); },
      g: (b) => { const [, x, y, z0, z1, sx, sy, g] = sos(b, 1, 7); hop(x, y, z0, z1, sx, sy, g, b[8], b[9]); },
      t: (b) => { const [, x, y, z0, z1, d] = sos(b, 1, 5); them(o.khoi, { h: 'trt' + canh(d), x, y, z: (z0 + z1) / 2, sx: d / 2, sy: d / 2, sz: z1 - z0, tr: 1, c: mau(b[6]), trong: b[7] ? 1 : 0 }, d, d, z1 - z0); },
      o: (b) => { const [, xa, ya, xb, yb, z, d] = sos(b, 1, 6), l = Math.hypot(xb - xa, yb - ya); them(o.khoi, { h: 'tru' + canh(d), x: (xa + xb) / 2, y: (ya + yb) / 2, z, sx: l, sy: d / 2, sz: d, g: Math.atan2(yb - ya, xb - xa), tr: 2, c: mau(b[7]), trong: 0 }, l, d, d); },
      p: (b) => { const f = typeof b[1] === 'string' && m.hinh[b[1]]; if (!f) loi(); const [, , x, y, z0, z1] = sos(b, 2, 4), day = +(z1 - z0).toFixed(3); if (!(day > 0) || (diem += f.n) > GIOI.diem) loi();
        them(o.khoi, { h: luoi('p|' + b[1] + '|' + day, () => ({ vg: f.vg, day })), x, y, z: z0, sx: 1, sy: 1, sz: 1, day, g: so(b[6] || 0) * RAD, c: mau(b[7]), trong: b[8] ? 1 : 0 }, f.b[1] - f.b[0], f.b[3] - f.b[2], day, (f.b[0] + f.b[1]) / 2, (f.b[2] + f.b[3]) / 2); },
      l: (b) => { sos(b, 1, 2); const q = b[3]; if (!Array.isArray(q) || q.length < 2 || q.length > 60 || !q.every((a) => Array.isArray(a) && so(a[1]) >= 0 && (so(a[0]) || 1))) loi();
        const z0 = q[0][0], tien = q.map((a) => [+(a[0] - z0).toFixed(3), a[1]]), d = Math.max(...tien.map((a) => a[1])), day = Math.max(...tien.map((a) => a[0])); if (!(d > 0)) loi();
        them(o.khoi, { h: luoi('l|' + JSON.stringify(tien), () => ({ tien, canh: canh(d) })), x: b[1], y: b[2], z: z0, sx: 1, sy: 1, sz: 1, day, g: 0, c: mau(b[4]), trong: b[5] ? 1 : 0 }, d, d, day); },
      i: (b) => {
        const f = typeof b[1] === 'string' && m.mau[b[1]], cu = H, cuSau = sau; if (!f || sau.split(' › ').length >= GIOI.sau) loi(); sos(b, 2, 2);
        const [x, y] = ra(b[2], b[3]), g = H.g + so(b[4] || 0) * RAD; H = { x, y, z: H.z + so(b[5] || 0), g, c: Math.cos(g), s: Math.sin(g) }; sau = (sau ? sau + ' › ' : '') + b[1];
        f.forEach((e) => { const l = Array.isArray(e) && typeof e[0] === 'string' && MAU_DUNG[e[0]]; if (!l || (quay >= 0 && !QUAY_DUNG[e[0]])) loi(); l(e); }); H = cu; sau = cuSau;
      }
    };
    // Dây, ống mềm, nhãn, miếng nổi: gộp chung một lưới, không dùng trong phần quay
    const GOP = {
      m: (b) => { const d = so(b[2]); if (!Array.isArray(b[1]) || b[1].length < 2 || b[1].length > 60 || !(d > 0) || (diem += b[1].length * 8) > GIOI.diem || ++dem > GIOI.khoi) loi();
        const p = b[1].map((q) => { if (!Array.isArray(q)) loi(); sos(q, 0, 3); const [x, y] = ra(q[0], q[1]); return [x, y, q[2] + H.z]; }); if (nenO === 2) o.ngoai++; else { p.forEach((q) => mo(q[0] - d / 2, q[0] + d / 2, q[1] - d / 2, q[1] + d / 2, q[2] + d / 2, q[2] - d / 2)); if (nenO !== 4) cheOng(p, d); }
        o.ong.push({ p, dk: d, c: mau(b[3]), cum, vl: '', nen: nenO, lop: nenO > 1 ? lopCua(0) : 0, d: doanF(p[0][0], p[0][2]), F }); },
      n: (b) => { const f = typeof b[1] === 'string' && m.nhan[b[1]]; if (!f || ++dem > GIOI.khoi) loi(); sos(b, 2, 3); const [x, y] = ra(b[2], b[3]), z = b[4] + H.z; if (nenO === 2) o.ngoai++; else mo(x - f.kt[0] / 2, x + f.kt[0] / 2, y - f.kt[1] / 2, y + f.kt[1] / 2, z, z);
        o.tem.push({ ten: b[1], x, y, z, w: f.kt[0], h: f.kt[1], g: H.g + so(b[5] || 0) * RAD, c: '#FFFFFF', cum, vl: '', nen: nenO, lop: nenO > 1 ? lopCua(0) : 0, d: doanF(x, z), F }); },
      // Miếng nổi: đổi viền ghi gọn ra toạ độ của máy, xếp đúng chiều (viền ngoài ngược kim đồng hồ, lỗ thuận kim)
      e: (b) => {
        const c = mau(b[1]), day = so(b[3]) - so(b[2]); if (!(day > 0) || !Array.isArray(b[4])) loi();
        const vien = (r, chieu) => {
          if (!Array.isArray(r) || r.length < 6 || r.length > 4000 || r.length % 2 || (net += r.length / 2) > GIOI.net) loi();
          const q = []; let x = 0, y = 0, s = 0; for (let i = 0; i < r.length; i += 2) { x += so(r[i]); y += so(r[i + 1]); q.push(ra(x, y)); }
          q.forEach((a, i) => { const k = q[(i + 1) % q.length]; s += a[0] * k[1] - k[0] * a[1]; }); return s * chieu < 0 ? q.reverse() : q;
        };
        b[4].forEach((v) => {
          if (!Array.isArray(v) || ++soO > GIOI.o) loi(); const vg = Array.isArray(v[0]) ? v.map((r, i) => vien(r, i ? -1 : 1)) : [vien(v, 1)];
          let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; vg[0].forEach(([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
          const z0 = b[2] + H.z, z1 = b[3] + H.z; if (nenO === 2) o.ngoai++; else mo(x0, x1, y0, y1, z1, z0);
          o.net.push({ vg, z0, z1, w: x1 - x0, h: y1 - y0, c, cum, vl: '', nen: nenO, d: doanF((x0 + x1) / 2, z1), o: oCua((x0 + x1) / 2, (y0 + y1) / 2, z1), lop: lopCua(Math.max(x1 - x0, y1 - y0, day)), nho: nho(Math.max(x1 - x0, y1 - y0, day)), F });
        });
      }
    };
    const MAU_DUNG = bang(Object.assign({}, DAC, GOP)), QUAY_DUNG = bang(DAC);
    const LENH = bang(Object.assign({}, DAC, GOP, {
      nen: (b) => { nenO = b[1] === 2 || b[1] === 3 || b[1] === 4 ? b[1] : b[1] ? 1 : 0; },
      cum: (b) => { if (b[1] && !(typeof b[1] === 'string' && m.cum[b[1]])) loi(); cum = b[1] || ''; },
      // Phần quay: toạ độ tính từ tâm bánh. Trong đây 'h' là hộp xoay quanh tâm, cùng cách ghi với 'g'
      q: (b) => {
        const [, x, y, chieu, n] = sos(b, 1, 4); if (n <= 0 || !Array.isArray(b[6]) || (b[5] && !Array.isArray(b[5]))) loi(); if (b[5]) so(b[5][1]);
        quay = o.banh.push({ x, y, chieu, n, theo: b[5] || null, thu }) - 1;
        b[6].forEach((e) => { const f = Array.isArray(e) && typeof e[0] === 'string' && QUAY_DUNG[e[0] === 'h' ? 'g' : e[0]]; if (!f) loi(); f(e); }); quay = -1;
      },
      c: (b) => { const [, x, y, d] = sos(b, 1, 3), w = Array.isArray(b[4]) ? sos(b[4], 0, 2) : [m.tam - so(b[4]) / 2, m.tam + b[4] / 2]; if (typeof b[5] !== 'string' || !m.vl[b[5]] || !(d > 0)) loi(); vl = b[5]; them(o.cuon, { x, y, z: (w[0] + w[1]) / 2, sx: d / 2, sy: d / 2, sz: w[1] - w[0], tr: 1, c: b[5], q: { chieu: so(b[6] || 0), r: d / 2 } }, d, d, w[1] - w[0]); vl = ''; },
      d: (b) => {
        const u = b[4] || {}, ds = duong(b[1], 2), hoi = so(u.hoi || 1.5), z = so(u.z || m.tam), r = Array.isArray(b[2]) ? sos(b[2], 0, b[2].length === 4 ? 4 : 2) : [z - so(b[2]) / 2, z + b[2] / 2]; let p = tuyen(ds.map((q) => [q[0], q[1], q[2] ? q[2] + Math.sign(q[2]) * hoi : 0]), u.kin);
        if (u.vl && !m.vl[u.vl] || p.length < 2) loi();
        // Đoạn bị vặn chia nhỏ ra cho mềm
        if (u.xoan) { sos(u.xoan, 0, 2); const [a, c] = [p[0], p[p.length - 1]]; if ((diem += 25) > GIOI.diem) loi(); p = Array.from({ length: 25 }, (_, i) => a.map((v, k) => v + (c[k] - v) * i / 24)); }
        o.mem.push({ p, r: r.length > 2 ? r : r.concat(r), c: mau(b[3]), cum, vl: u.vl || '', xoan: u.xoan ? [u.xoan[0] * RAD, u.xoan[1] * RAD] : null, buoc: u.im ? 0 : Math.max(1, so(u.buoc || m.buoc)), d: doanF(p[0][0], r[0]), F });
        if (!u.vl) p.forEach((q) => mo(q[0], q[0], q[1], q[1], r[1], r[0]));
      },
      s: (b) => {
        const u = b[5] || {}, p = tuyen(duong(b[1], 2)), kt = Array.isArray(b[3]) ? sos(b[3], 0, 3) : loi(); if (!(so(b[2]) >= 1) || p.length < 2 || (u.ten && !MA.test(u.ten))) loi();
        (u.theo ? o.kep : o.sp).push({ p, buoc: b[2], kt, c: mau(b[4]), z: so(u.z || m.tam), noi: so(u.noi || 0), xoay: u.xoay && sos(u.xoay, 0, 2), dau: !!u.dau, phang: !!(u.phang || u.nghieng), nghieng: so(u.nghieng || 0) * RAD, gap: u.gap, ten: u.ten, theo: u.theo, d: doanCua(p[0][0]), cum, vl: '', thu });
      }
    }));
    // Bộ quay quanh trục đứng: không lồng nhau, không có phần chạy theo nhịp máy
    const Y_DUNG = bang(Object.assign({}, DAC, GOP, { nen: LENH.nen, cum: LENH.cum, c: LENH.c, d: LENH.d }));
    LENH.y = (b) => { sos(b, 1, 3); if (!Array.isArray(b[4])) loi(); F = { g: b[3] * RAD, x: b[1], z: b[2] }; b[4].forEach((e) => { const f = Array.isArray(e) && typeof e[0] === 'string' && Y_DUNG[e[0]]; if (!f) loi(); f(e); }); F = null; };
    // Cánh cửa: dựng sẵn cả hai tư thế, mỗi lúc chỉ hiện một. Cánh mở thò sang đoạn bên vẫn thuộc đoạn của nó lúc đóng
    LENH.k = (b) => { sos(b, 1, 4); if (!Array.isArray(b[5])) loi(); const cu = nenO, ds = [o.khoi, o.net, o.ong, o.tem], dau = ds.map((a) => a.length); nenO = 4; khoK = null; [1, 2].forEach((t) => { canh2 = t; F = { g: b[2 + t] * RAD, x: b[1], z: b[2] }; b[5].forEach((e) => { const f = Array.isArray(e) && typeof e[0] === 'string' && MAU_DUNG[e[0]]; if (!f) loi(); f(e); }); }); F = null; canh2 = 0; nenO = cu; if (khoK) { const d = doanCua((khoK[0] + khoK[1]) / 2); ds.forEach((a, i) => { for (let j = dau[i]; j < a.length; j++) a[j].d = d; }); } };
    lenh.forEach((b, i) => { thu = i; const f = Array.isArray(b) && typeof b[0] === 'string' && LENH[b[0]]; if (!f) loi(); f(b); });
    Object.keys(m.cum).forEach((id) => { const c = m.cum[id]; if (c.x0 > c.x1) { delete m.cum[id]; return; } c.d = doanCua((c.x0 + c.x1) / 2); c.gio = c.gio || 0; });   // cụm khai mà không có khối nào thì bỏ
    // Cụm phía sau (sau): nằm hẳn sau mặt tấm lưng. Đứng ngoài cả khung máy là đồ đứng rời (roi); thứ chỉ gắn chìm trong tấm lưng (camera, đồng hồ khí) vẫn là cụm mặt trước
    const lung = Object.values(m.cum).filter((c) => !c.gio && c.z1 <= 0); o.lung = lung.filter((c) => c.loai === 'dc').length;
    // Cụm đứng cách hẳn mặt trước của máy (khung cuộn ngoài, tủ kéo ra trước), hay bắt đầu sát máy mà vươn ra trước rất xa (cầu thang) cũng là đồ đứng rời, thuộc phía trước
    Object.values(m.cum).forEach((c) => { const q = lung.includes(c); c.cua = c.cua || 0; c.roi = c.cua ? 0 : q && o.khung && c.z0 + c.z1 < -2 * o.khung ? 1 : !c.gio && (c.z0 > TRUOC || c.z0 + c.z1 > 3 * TRUOC) ? 2 : 0; c.sau = c.cua || c.roi === 1 || (q && o.lung && (c.loai === 'dc' || c.z0 < -200)) ? 1 : 0; if (c.roi !== 1) c.mat = 0; });
    [o.khoi, o.net, o.ong, o.tem, o.cuon, o.mem].forEach((ds) => ds.forEach((b) => { const c = m.cum[b.cum]; if (c && c.roi && b.nen !== 3) b.roi = c.roi; }));
    o.truoc = Math.max(0, ...Object.values(m.cum).map((c) => (c.gio ? 0 : c.z1)));
    o.gio = [...oGio.values()].map((q) => [q.x0, q.x1, q.y0, q.y1, q.z0, q.z1]); o.khoGio = o.gio.length ? [0, 1, 2, 3, 4, 5].map((i) => Math[i % 2 ? 'max' : 'min'](...o.gio.map((q) => q[i]))) : null; o.kho = o.khoGio ? [Math.min(0, o.khoGio[0]), Math.max(m.tong, o.khoGio[1])] : [0, m.tong];
    // Nối nhịp: miếng rời đoạn trước đúng lúc vào đoạn sau; má kẹp và bánh quay khớp với miếng nằm trên nó
    const co = (t, x) => { thu = x.thu; return ten[t] || loi(); };
    const toi = (s, x) => { const i = Math.max(1, s.p.findIndex((q, k) => k && (s.p[k - 1][0] - x) * (q[0] - x) <= 0)), a = s.p[i - 1], b = s.p[i]; return a[2] + (b[2] - a[2]) * (x - a[0]) / ((b[0] - a[0]) || 1); };
    let l = 0;
    o.sp.forEach((s) => {
      s.l = s.p[s.p.length - 1][2]; if (s.dau) l = 0; if (s.gap) { const t = co(s.gap[0], s); l = t.lech + toi(t, so(s.gap[1])) / t.buoc - s.l / s.buoc; }
      s.lech = l; l += s.l / s.buoc; if (s.ten) ten[s.ten] = s;
    });
    o.kep.forEach((s) => { s.l = s.p[s.p.length - 1][2]; s.lech = co(s.theo, s).lech; });
    dem = 0; o.sp.concat(o.kep).forEach((s) => { thu = s.thu; s.n = Math.ceil(s.l / s.buoc) + 1; if ((dem += s.n) > GIOI.mieng) loi(); });
    // Miếng mỏng đi trên đường cong thì uốn theo đường. Để phẳng: má kẹp (đồ cứng), miếng đang nằm trên mâm của bánh xoay (đường có xoay và các đường cùng vòng tròn với nó).
    // File ghi quá nhiều miếng thì thôi không uốn
    const mam = o.sp.filter((s) => s.xoay).map((s) => vong3(s.p[0], s.p[s.p.length >> 1], s.p[s.p.length - 1])).filter(Boolean), trenMam = (s) => s.xoay || mam.some(([x, y, r]) => s.p.every((q) => Math.abs(Math.hypot(q[0] - x, q[1] - y) - r) < 3));
    let lat = 0; if (o.sp.length < 300) o.sp.forEach((s) => { if (s.phang || s.kt[1] * 3 > s.kt[0] || trenMam(s)) return; s.q = keoDai(s, o.sp); const x = chiaLat(s); if (x && (lat += x.length * s.n) < 9000) s.lat = x; });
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
    let d = null, c0 = null;
    // Khung đang bị xoay 90° bằng CSS (điện thoại không cho app xoay màn hình): đổi toạ độ ngón tay sang khung đã xoay trước khi tới các chỗ nghe bên dưới
    ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'click'].forEach((k) => goc.addEventListener(k, (e) => {
      if (!xoay90) return; const x = e.clientY, y = innerWidth - e.clientX; Object.entries({ clientX: x, clientY: y, pageX: x, pageY: y }).forEach(([ten, value]) => Object.defineProperty(e, ten, { value, configurable: true }));
    }, true));
    R.domElement.addEventListener('pointerdown', (e) => { d = e.isPrimary === false ? null : { x: e.clientX, y: e.clientY }; });
    R.domElement.addEventListener('pointercancel', () => { d = null; keo = false; });
    R.domElement.addEventListener('click', (e) => {
      const b = d, x = e.clientX, y = e.clientY, c = c0; d = c0 = null; if (!b || !R || Math.hypot(x - b.x, y - b.y) > 7) return;
      // Chạm hai lần liền một chỗ: phóng vào chỗ đó. Lần chạm đầu đã đưa máy quay bay tới cụm vừa chọn (da) thì lần sau bỏ qua
      if (c && e.timeStamp - c.t < 320 && Math.hypot(x - c.x, y - c.y) < 26) { if (!c.da) phongDan(layNeo(x, y), 0.4); return; }
      const n = nhanTai(x, y), k = n ? null : trung(x, y); c0 = { t: e.timeStamp, x, y, da: !D.hinh && !!(n || k) };
      if (n) n.el.click(); else if (chonGoi && (k || D.hinh)) chonGoi(k || {});
    });
    ngheTay();
    // Mất WebGL (iPhone thu hồi bộ nhớ khi app nằm nền): dựng lại từ đầu ở lần gắn sau
    R.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); const cha = goc && goc.parentNode; huy(); if (cha) cha.dispatchEvent(new CustomEvent('x3dmat', { bubbles: true })); });
    if (window.ResizeObserver) new ResizeObserver(() => { if (doCo()) { if (!tuTay) canh(false); ban = true; ve(); } }).observe(goc);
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
    tay.clear(); nam = lan = null; toc(); ctl.enableDamping = false; ctl.maxPolarAngle = 1.565; ctl.enableZoom = ctl.enablePan = false; cheDo();        // phóng, kéo làm riêng ở ngheTay
    ctl.addEventListener('change', () => { giu(); if (keo) tuTay = true; ban = true; hen(); });
    ctl.addEventListener('start', () => { bay = lan = null; keo = true; });
    ctl.addEventListener('end', () => { keo = false; });
    if (cu) ctl.update();
  }
  // Nhìn thẳng (toàn cảnh: nhìn từ trên): kéo là trượt như xem bản vẽ; bình thường kéo là xoay (xem ngheTay)
  // Ống kính dài (góc nhìn 8°) cho gần giống hình chiếu trên bản vẽ; đổi ống kính thì lùi máy quay để hình không giật.
  function cheDo() {
    if (!ctl) return; const p = !!D.thang, f = p ? 8 : 26, to = Math.max(1, (xg ? xg.rong : may ? may.kho[1] - may.kho[0] : 0) / 30000);        // rộng hơn 30 m thì được lùi xa hơn
    if (cam.fov !== f || cam._to !== to) { const k = Math.tan(cam.fov * RAD / 2) / Math.tan(f * RAD / 2); cam.position.sub(ctl.target).multiplyScalar(k).add(ctl.target); cam.fov = f; cam._to = to; cam.far = (p ? 700 : 160) * to; cam.updateProjectionMatrix(); }
    ctl.minDistance = p ? 1.2 : 0.4; ctl.maxDistance = (p ? 500 : 90) * to; ctl.enableRotate = !p;
    if (L.thuoc) {
      // Thước trên sàn nằm ở phía đang nhìn. Nhìn từ sau thì quay nửa vòng và dùng tấm chữ xếp ngược, đọc vẫn xuôi mà đoạn nào vẫn đứng dưới đoạn đó
      const h = L.thuoc.geometry.parameters.height, s = D.sau ? 1 : 0, v = L.thuoc.userData.v; if (!v[s]) v[s] = veThuoc(may, s); L.thuoc.material.map = v[s];
      nen.visible = !p; L.thuoc.rotation.set(p ? 0 : -Math.PI / 2, s * Math.PI, 0, 'YXZ'); L.thuoc.position.set(may.dai / 2, p ? -h / 2 - 30 : 2, (p ? 130 : 1450 + s * Math.max(0, may.sau - 850)) * (s ? -1 : 1)); L.thuoc.visible = !D.hinh;
    }
  }
  // Không để kéo lạc ra ngoài máy / ngoài xưởng: tâm nhìn (cũng là tâm xoay) luôn nằm trong hộp bao máy, đang bật ống gió thì trong hộp bao cả ống và quạt
  function hopNhin() {
    if (xg) return xg.bien; if (!may) return null;
    const h = [-500, may.tong + 500, 0, may.cao + 200, -Math.max(1500, may.sau), Math.max(1200, may.truoc)], g = D.ong && may.khoGio; return (g ? h.map((v, i) => Math[i % 2 ? 'max' : 'min'](v, g[i])) : h).map((v) => v * MM);
  }
  const kep = (v, a, b) => Math.min(b, Math.max(a, v)), kepHop = (p, b) => new T.Vector3(kep(p.x, b[0], b[1]), kep(p.y, b[2], b[3]), kep(p.z, b[4], b[5]));
  function giu() { const b = hopNhin(), v = b && kepHop(ctl.target, b).sub(ctl.target); if (v && v.lengthSq() > 1e-9) { ctl.target.add(v); cam.position.add(v); } }
  function don() { if (L.thuoc) L.thuoc.userData.v.forEach((t) => t && t.dispose()); if (may3) { scene.remove(may3); may3.traverse((m) => { if (m.geometry) m.geometry.dispose(); [].concat(m.material || []).forEach((v) => { if (v.map) v.map.dispose(); v.dispose(); }); if (m.isInstancedMesh) m.dispose(); }); may3 = null; } L = {}; }
  function huy() { if (ctl) ctl.dispose(); if (R) R.dispose(); if (goc) goc.remove(); R = goc = scene = ctl = may3 = null; keo = false; khoa = gocNhin = ''; L = {}; nhD = []; nhC = {}; nhX = []; may = xg = null; tuTay = false; }
  const toc = () => { if (ctl && goc) ctl.rotateSpeed = Math.min(1, Math.max(0.42, (goc._h || 700) / 760)); };       // khung thấp (điện thoại nằm ngang) thì xoay chậm lại cho dễ dừng đúng chỗ
  function doCo() {
    if (!goc || !goc.isConnected) return false;
    const w = goc.clientWidth, h = goc.clientHeight; if (!w || !h) return false;
    if (goc._w === w && goc._h === h) return false;
    goc._w = w; goc._h = h; R.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); toc(); return true;
  }

  // ---------- Dựng lưới ----------
  function luoiDai(ds) {
    const P = [], N = [], U = [], I = [], kh = []; let n = 0;
    ds.forEach((d) => {
      const p = d.p, a = I.length / 3, v0 = n, dl = p[p.length - 1][2] || 1;
      p.forEach((q, i) => {
        const x = p[Math.max(0, i - 1)], y = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(y[0] - x[0], y[1] - x[1]) || 1, nx = -(y[1] - x[1]) / l, ny = (y[0] - x[0]) / l, t = q[2] / dl;
        const z = [0, 1].map((j) => d.r[j] + (d.r[j + 2] - d.r[j]) * t), a = d.xoan ? d.xoan[0] + (d.xoan[1] - d.xoan[0]) * t : 0, c = Math.cos(a), s = Math.sin(a), m = (z[0] + z[1]) / 2, w = (z[1] - z[0]) / 2;   // a: góc vặn của bề rộng quanh hướng đi
        [-1, 1].forEach((j) => { P.push(q[0] + nx * s * w * j, q[1] + ny * s * w * j, m + c * w * j); N.push(nx * c, ny * c, -s); U.push(d.buoc ? q[2] / d.buoc : 0.4, (j + 1) / 2); }); if (i) I.push(n - 2, n - 1, n, n, n - 1, n + 1); n += 2;
      });
      xoayF(d.F, P, N, v0); kh.push({ a, b: I.length / 3, v0, v1: n, c: d.c, cum: d.cum, vl: d.vl, d: d.d });
    });
    return { g: hinh3(P, N, I, U, 1), kh };
  }
  // Phần nằm trong bộ quay quanh trục đứng: đỉnh từ thứ v0 trở đi đổi ra toạ độ của máy
  function xoayF(F, P, N, v0) { if (F) for (let i = v0 * 3; i < P.length; i += 3) { const p = raF(F, P[i], 0, P[i + 2]); P[i] = p[0]; P[i + 2] = p[2]; if (N) { const c = Math.cos(F.g), s = Math.sin(F.g), x = N[i], z = N[i + 2]; N[i] = x * c + z * s; N[i + 2] = z * c - x * s; } } }
  // mau: 1 chỗ cho màu từng đỉnh; 2: cũng vậy nhưng gói mỗi số một byte, cho lưới to
  function hinh3(P, N, I, U, mau) {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); if (N) g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setIndex(I);
    if (U) g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); if (mau) g.setAttribute('color', mau === 2 ? new T.BufferAttribute(new Uint8Array(P.length / 3 * 4).fill(255), 4, true) : new T.Float32BufferAttribute(new Float32Array(P.length), 3)); return g;
  }
  // Hộp và trụ đơn vị có cạnh vát. aBo: hướng dời của đỉnh để vát, tính ra mm trong shader nên khối to nhỏ đều vát như nhau
  function hopVat() {
    const P = [], N = [], B = [], I = [], h = Math.SQRT1_2, h3 = 1 / Math.sqrt(3);
    const mat = (ds, n) => {                                             // ds: [góc (±1), dời]; tự xếp chiều cho mặt ngửa ra ngoài
      const v = ds.map(([g, b]) => g.map((x, i) => x / 2 + b[i] * 0.1)), a = v[1].map((x, i) => x - v[0][i]), c = v[2].map((x, i) => x - v[1][i]), k = P.length / 3;
      const thuan = (a[1] * c[2] - a[2] * c[1]) * n[0] + (a[2] * c[0] - a[0] * c[2]) * n[1] + (a[0] * c[1] - a[1] * c[0]) * n[2] > 0;
      ds.forEach(([g, b]) => { P.push(g[0] / 2, g[1] / 2, g[2] / 2); B.push(b[0], b[1], b[2]); N.push(n[0], n[1], n[2]); }); for (let i = 2; i < ds.length; i++) I.push(k, thuan ? k + i - 1 : k + i, thuan ? k + i : k + i - 1);
    };
    const dat3 = (a, x, b, y, c, z) => { const o = [0, 0, 0]; o[a] = x; o[b] = y; o[c] = z; return o; }, HAI = [-1, 1];
    [[0, 1, 2], [1, 2, 0], [2, 0, 1]].forEach(([a, b, c]) => {
      HAI.forEach((s) => mat([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [dat3(a, s, b, u, c, v), dat3(a, 0, b, -u, c, -v)]), dat3(a, s, b, 0, c, 0)));
      HAI.forEach((s) => HAI.forEach((t) => mat([[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([u, k]) => [dat3(a, s, b, t, c, u), k ? dat3(a, -s, b, 0, c, -u) : dat3(a, 0, b, -t, c, -u)]), dat3(a, s * h, b, t * h, c, 0))));
    });
    HAI.forEach((x) => HAI.forEach((y) => HAI.forEach((z) => mat([[0, -y, -z], [-x, 0, -z], [-x, -y, 0]].map((b) => [[x, y, z], b]), [x * h3, y * h3, z * h3]))));
    const g = hinh3(P, N, I); g.setAttribute('aBo', new T.Float32BufferAttribute(B, 3)); return g;
  }
  // haiDau: vát cả hai đầu (ống nằm trong mặt đứng). Trụ vuông góc tấm lưng chỉ vát đầu phía trước; trụ nhỏ (dưới 16 cạnh) không vát
  function truVat(n, haiDau, tho) {
    const P = [], N = [], B = [], I = [], h = Math.SQRT1_2, to = n > 16 && !tho, dinh = (c, s, r, z, b, k, nr, nz) => { P.push(c * r, s * r, z); B.push(-c * b, -s * b, k); N.push(c * nr, s * nr, nz); return P.length / 3 - 1; };
    const dai = (a, b) => { const k = P.length / 3; for (let j = 0; j <= n; j++) { const t = j / n * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t); dinh(c, s, ...a); dinh(c, s, ...b); if (j) I.push(k + 2 * j - 2, k + 2 * j, k + 2 * j + 1, k + 2 * j - 2, k + 2 * j + 1, k + 2 * j - 1); } };
    const nap = (z, v) => { const k = dinh(1, 0, 0, z / 2, 0, 0, 0, z); for (let j = 0; j <= n; j++) { const t = j / n * 2 * Math.PI; dinh(Math.cos(t), Math.sin(t), 1, z / 2, v, 0, 0, z); if (j) I.push(k, z > 0 ? k + j : k + j + 1, z > 0 ? k + j + 1 : k + j); } };
    const v0 = to && haiDau ? 1 : 0, v1 = to ? 1 : 0;
    nap(-1, v0); if (v0) dai([1, -0.5, 1, 0, h, -h], [1, -0.5, 0, 1, h, -h]); dai([1, -0.5, 0, v0, 1, 0], [1, 0.5, 0, -v1, 1, 0]); if (v1) dai([1, 0.5, 0, -1, h, h], [1, 0.5, 1, 0, h, h]); nap(1, v1);
    const g = hinh3(P, N, I); g.setAttribute('aBo', new T.Float32BufferAttribute(B, 3)); return g;
  }
  // Bớt điểm của đường gấp khúc (hở, kín) mà hình lệch không quá e mm: cho hình nhìn từ xa
  function rutDuong(q, e) {
    const n = q.length, giu = new Uint8Array(n); giu[0] = giu[n - 1] = 1;
    const chia = (a, b) => { const p = q[a], dx = q[b][0] - p[0], dy = q[b][1] - p[1], l = Math.hypot(dx, dy); let m = -1, lon = e; for (let i = a + 1; i < b; i++) { const x = q[i][0] - p[0], y = q[i][1] - p[1], t = l ? Math.abs(x * dy - y * dx) / l : Math.hypot(x, y); if (t > lon) { lon = t; m = i; } } if (m > 0) { giu[m] = 1; chia(a, m); chia(m, b); } };
    chia(0, n - 1); return q.filter((p, i) => giu[i]);
  }
  function rutVien(q, e) {
    if (q.length < 5) return q; let k = 0, xa = -1; q.forEach((p, i) => { const l = Math.hypot(p[0] - q[0][0], p[1] - q[0][1]); if (l > xa) { xa = l; k = i; } });
    return rutDuong(q.slice(0, k + 1), e).concat(rutDuong(q.slice(k).concat([q[0]]), e).slice(1, -1));
  }
  // Viền thô của một miếng: bỏ lỗ nhỏ hơn 25 mm
  const vienTho = (vg) => vg.map((q) => rutVien(q, 1.2)).filter((q, i) => !i || (q.length > 2 && Math.max(...q.map((p) => p[0])) - Math.min(...q.map((p) => p[0])) > 25));
  // Chi tiết tiện: quay biên dạng [[z, d], …] quanh trục z. Giữa hai bậc là cạnh sắc, quanh trục thì mượt
  function luoiTien(ds, n) {
    const P = [], N = [], I = [], q = ds.map(([z, d]) => [z, d / 2]); if (q[0][1] > 0) q.unshift([q[0][0], 0]); if (q[q.length - 1][1] > 0) q.push([q[q.length - 1][0], 0]);
    for (let i = 1; i < q.length; i++) {
      const [z0, r0] = q[i - 1], [z1, r1] = q[i], l = Math.hypot(z1 - z0, r1 - r0), k = P.length / 3; if (l < 1e-6) continue; const nr = (z1 - z0) / l, nz = (r0 - r1) / l;
      for (let j = 0; j <= n; j++) { const t = j / n * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t); P.push(r0 * c, r0 * s, z0, r1 * c, r1 * s, z1); N.push(nr * c, nr * s, nz, nr * c, nr * s, nz); if (j && r0 > 0) I.push(k + 2 * j - 2, k + 2 * j, k + 2 * j + 1); if (j && r1 > 0) I.push(k + 2 * j - 2, k + 2 * j + 1, k + 2 * j - 1); }
    }
    return hinh3(P, N, I);
  }
  // Tấm cắt: hai mặt, thành bên theo pháp tuyến của viền, mép vát khoảng 1 mm để bắt sáng.
  // Bản thô (tho) của tấm áp trên mặt máy bỏ mặt sau vì không ai nhìn thấy; kin: giữ cả mặt sau, cho tấm của đồ đứng rời, cánh cửa
  function luoiTam(vg, day, tho, kin) {
    const P = [], N = [], I = [], v = Math.min(1, day * 0.18), h = Math.SQRT1_2, dinh = (x, y, z, a, b, c) => { P.push(x, y, z); N.push(a, b, c); return P.length / 3 - 1; }, tu = (a, b, c, d) => I.push(a, b, c, a, c, d);
    if (tho) {
      const q = vienTho(vg); q.forEach((r) => r.forEach((a, i) => { const b = r[(i + 1) % r.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = (b[1] - a[1]) / l, y = (a[0] - b[0]) / l; tu(dinh(a[0], a[1], 0, x, y, 0), dinh(b[0], b[1], 0, x, y, 0), dinh(b[0], b[1], day, x, y, 0), dinh(a[0], a[1], day, x, y, 0)); }));
      const c = q.map((r) => r.map((p) => new T.Vector2(p[0], p[1]))), ds = [].concat(...c), f = T.ShapeUtils.triangulateShape(c[0], c.slice(1)), mat = (z, s) => { const k = P.length / 3; ds.forEach((p) => dinh(p.x, p.y, z, 0, 0, s)); f.forEach(([a, b, e]) => { const thuan = (ds[b].x - ds[a].x) * (ds[e].y - ds[a].y) - (ds[b].y - ds[a].y) * (ds[e].x - ds[a].x) > 0 === s > 0; I.push(k + a, k + (thuan ? b : e), k + (thuan ? e : b)); }); };
      mat(day, 1); if (kin) mat(0, -1); return hinh3(P, N, I);
    }
    const mep = vg.map((q) => q.map(([x, y, a, b, c, d]) => { const k = v / Math.max(0.35, 1 + a * c + b * d); return [x - (a + c) * k, y - (b + d) * k]; }));
    vg.forEach((q, j) => q.forEach((a, i) => {
      const n = (i + 1) % q.length, b = q[n], a1 = mep[j][i], b1 = mep[j][n], a4 = a[4], a5 = a[5], b2 = b[2], b3 = b[3];
      tu(dinh(a[0], a[1], v, a4, a5, 0), dinh(b[0], b[1], v, b2, b3, 0), dinh(b[0], b[1], day - v, b2, b3, 0), dinh(a[0], a[1], day - v, a4, a5, 0));
      tu(dinh(a[0], a[1], day - v, a4 * h, a5 * h, h), dinh(b[0], b[1], day - v, b2 * h, b3 * h, h), dinh(b1[0], b1[1], day, b2 * h, b3 * h, h), dinh(a1[0], a1[1], day, a4 * h, a5 * h, h));
      tu(dinh(a1[0], a1[1], 0, a4 * h, a5 * h, -h), dinh(b1[0], b1[1], 0, b2 * h, b3 * h, -h), dinh(b[0], b[1], v, b2 * h, b3 * h, -h), dinh(a[0], a[1], v, a4 * h, a5 * h, -h));
    }));
    const ds = [].concat(...mep), c = mep.map((q) => q.map((p) => new T.Vector2(p[0], p[1]))), f = T.ShapeUtils.triangulateShape(c[0], c.slice(1));
    [[day, 1], [0, -1]].forEach(([z, s]) => { const k = P.length / 3; ds.forEach((p) => dinh(p[0], p[1], z, 0, 0, s)); f.forEach(([a, b, e]) => { const thuan = (ds[b][0] - ds[a][0]) * (ds[e][1] - ds[a][1]) - (ds[b][1] - ds[a][1]) * (ds[e][0] - ds[a][0]) > 0; if (thuan === s > 0) I.push(k + a, k + b, k + e); else I.push(k + a, k + e, k + b); }); });
    return hinh3(P, N, I);
  }
  // Hình của một khối đơn vị. tho: bản ít cạnh, không vát, cho lưới nhìn từ xa
  const CANH_THO = { 8: 6, 12: 8, 20: 12, 30: 20, 48: 36 };
  function hinhCua(k, m, tho, kin) {
    const x = m && m.luoi.get(k), n = (v) => (tho && CANH_THO[v]) || v;
    if (k === 'hopn' || (tho && k === 'hop')) { const g = hop(); g.setAttribute('aBo', new T.Float32BufferAttribute(new Float32Array(72), 3)); return g; }
    if (k === 'hop') return hopVat(); if (x) return x.vg ? luoiTam(x.vg, x.day, tho, kin) : luoiTien(tho ? rutDuong(x.tien, 0.8) : x.tien, n(x.canh)); return truVat(n(+k.slice(3)), k[2] === 'u', tho);
  }
  // Dây và ống mềm: đường cong qua các điểm, mọi dây chung một lưới
  // Đường tâm của ống cong: chỗ uốn thì chia dày, chỗ thẳng chỉ cần hai đầu, nên ống nào cũng tròn đều mà lưới nhẹ
  function tamOng(p, goc1) {
    if (p.length < 3) return { duong: new T.LineCurve3(p[0], p[1]), n: 1 };
    const c = new T.CatmullRomCurve3(p, false, 'centripetal'), k = (p.length - 1) * 12, q = Array.from({ length: k + 1 }, (_, i) => [c.getPoint(i / k), c.getTangent(i / k)]), s = [q[0]];
    for (let i = 1; i < k; i++) if (s[s.length - 1][1].angleTo(q[i + 1][1]) > goc1) s.push(q[i]); s.push(q[k]);
    const n = s.length - 1, o = Object.create(T.Curve.prototype); o.getPointAt = (u, v) => v.copy(s[Math.round(u * n)][0]); o.getTangentAt = (u, v) => v.copy(s[Math.round(u * n)][1]); return { duong: o, n };
  }
  function luoiOng(ds) {
    const P = [], N = [], I = [], kh = [];
    ds.forEach((d) => {
      const n = d.dk < 14 ? 7 : d.dk < 100 ? 12 : 28, t = tamOng(d.p.map((q) => new T.Vector3(q[0], q[1], q[2])), d.dk < 14 ? 0.3 : 0.17), g = new T.TubeGeometry(t.duong, t.n, d.dk / 2, n, false), v0 = P.length / 3, a = I.length / 3;
      const x = g.attributes.position.array, y = g.attributes.normal.array, z = g.index.array; for (let i = 0; i < x.length; i++) { P.push(x[i]); N.push(y[i]); } for (let i = 0; i < z.length; i++) I.push(z[i] + v0); g.dispose(); xoayF(d.F, P, N, v0);
      kh.push({ a, b: I.length / 3, v0, v1: P.length / 3, c: d.c, cum: d.cum, vl: '', d: d.d });
    });
    return { g: hinh3(P, N, I, null, 1), kh };
  }
  // Nhãn: mỗi loại nhãn vẽ một lần vào ảnh chung, mỗi chỗ dán là một ô chữ nhật mỏng
  function veNhan(m, ten) {
    const W = 2048, o = {}, ds = ten.map((t) => ({ t, w: m.nhan[t].kt[0], h: m.nhan[t].kt[1] })).map((x) => Object.assign(x, { k: Math.min(6, Math.max(1.5, 430 / Math.max(x.w, x.h))) })).sort((a, b) => b.h * b.k - a.h * a.k); let cao = 0;
    for (let ti = 1; ti > 0.02; ti *= 0.85) {
      let x = 3, y = 3, hang = 0; ds.forEach((d) => { const w = Math.ceil(d.w * d.k * ti), h = Math.ceil(d.h * d.k * ti); if (x + w + 3 > W) { x = 3; y += hang + 6; hang = 0; } o[d.t] = [x, y, w, h, d.k * ti]; x += w + 6; hang = Math.max(hang, h); }); cao = y + hang + 3; if (cao <= W && !ds.some((d) => o[d.t][2] + 6 > W)) break;
    }
    const H = Math.pow(2, Math.ceil(Math.log2(Math.max(64, cao)))), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    ds.forEach(({ t }) => {
      const [x, y, w, h, k] = o[t], to = (v) => { g.fillStyle = g.strokeStyle = sac(v, m)[0]; }; g.save(); g.beginPath(); g.rect(x - 1, y - 1, w + 2, h + 2); g.clip(); g.translate(x, y); g.scale(k, k); g.lineJoin = g.lineCap = 'round';
      m.nhan[t].ve.forEach((e) => {
        const [l, a, b, d, f, i, n, r] = e; g.beginPath();
        if (l === 'o') { const u = Math.min(n || 0, d / 2, f / 2); to(i); g.moveTo(a + u, b); g.arcTo(a + d, b, a + d, b + f, u); g.arcTo(a + d, b + f, a, b + f, u); g.arcTo(a, b + f, a, b, u); g.arcTo(a, b, a + d, b, u); g.fill(); }
        else if (l === 'tron') { to(f); g.arc(a, b, Math.max(0.01, d / 2), 0, 7); if (i) { g.lineWidth = i; g.stroke(); } else g.fill(); }
        else if (l === 'cung') { to(r); g.lineWidth = n; g.arc(a, b, Math.max(0.01, d / 2), f * RAD, i * RAD); g.stroke(); }
        else if (l === 'net') { to(d); g.lineWidth = b; a.forEach((q, j) => (j ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.stroke(); }
        else { to(i); g.font = `${r ? 700 : 500} ${d}px system-ui,-apple-system,"PingFang SC","Microsoft YaHei","WenQuanYi Zen Hei",sans-serif`; g.textBaseline = 'middle'; g.textAlign = n < 0 ? 'left' : n > 0 ? 'right' : 'center'; g.fillText(f, a, b); }
      }); g.restore();
    });
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; ten.forEach((x) => { const q = o[x]; o[x] = [q[0] / W, 1 - (q[1] + q[3]) / H, (q[0] + q[2]) / W, 1 - q[1] / H]; }); return { t, o };
  }
  function luoiNhan(ds, o) {
    const P = [], N = [], U = [], I = [], kh = [];
    ds.forEach((d) => { const v0 = P.length / 3, a = I.length / 3, c = Math.cos(d.g), s = Math.sin(d.g), u = o[d.ten]; [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([i, j]) => { const x = i * d.w / 2, y = j * d.h / 2; P.push(d.x + x * c - y * s, d.y + x * s + y * c, d.z); N.push(0, 0, 1); U.push(u[i < 0 ? 0 : 2], u[j < 0 ? 1 : 3]); }); I.push(v0, v0 + 1, v0 + 2, v0, v0 + 2, v0 + 3); xoayF(d.F, P, N, v0); kh.push({ a, b: a + 2, v0, v1: v0 + 4, c: d.c, cum: d.cum, vl: '', d: d.d }); });
    return { g: hinh3(P, N, I, U, 1), kh };
  }
  const Q = () => (Q.q = Q.q || { m: new T.Matrix4(), v: new T.Vector3(), s: new T.Vector3(), q: new T.Quaternion(), e: new T.Euler(), z: new T.Vector3(0, 0, 1) });
  // Trụ chuẩn: bán kính 1, cao 1, trục z. tr = 2: trục nằm theo hướng g trong mặt đứng
  function maTran(b, m) {
    const q = Q();
    if (b.tr === 2) { q.e.set(0, Math.PI / 2, 0); q.q.setFromAxisAngle(q.z, b.g).multiply(new T.Quaternion().setFromEuler(q.e)); q.s.set(b.sy, b.sy, b.sx); }
    else { q.q.setFromAxisAngle(q.z, b.g || 0); q.s.set(b.sx, b.sy, b.sz); }
    m.compose(q.v.set(b.x, b.y, b.z), q.q, q.s); if (b.F) m.premultiply(b.F.m = b.F.m || new T.Matrix4().makeRotationY(b.F.g).setPosition(b.F.x, 0, b.F.z)); return m;
  }
  function vanMay(rong, cao, ve2) { const c = document.createElement('canvas'); c.width = rong; c.height = cao; ve2(c.getContext('2d'), rong, cao); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; return t; }
  function tao(ten, ds, geo, mat, u = {}) {
    if (!ds.length) { geo.dispose(); return null; }
    const x = new T.InstancedMesh(geo, mat, ds.length), a = new T.Matrix4(), c = new T.Color('#fff'); x.frustumCulled = false; x.userData.ds = ds;
    ds.forEach((b, i) => { x.setMatrixAt(i, maTran(b, a)); x.setColorAt(i, c); }); x.castShadow = !u.khongBong; x.receiveShadow = !u.trong; if (u.trong) x.renderOrder = 3;
    if (u.cat) catKhung(x);
    if (ten) L[ten] = x; may3.add(x); return x;
  }
  // Khối lặp được bỏ vẽ khi cả nhóm nằm ngoài khung hình: three.js xét theo hình cầu bao của một khối nên phải đưa hình cầu bao cả nhóm vào; lúc dò điểm chạm thì trả lại hình cầu riêng
  function catKhung(x) {
    const g = x.geometry, a = new T.Matrix4(), q = new T.Sphere(), bao = new T.Box3(), chung = new T.Sphere(); g.computeBoundingSphere(); const rieng = g.boundingSphere;
    for (let i = 0; i < x.count; i++) { x.getMatrixAt(i, a); q.copy(rieng).applyMatrix4(a); bao.expandByPoint(q.center.clone().addScalar(q.radius)); bao.expandByPoint(q.center.addScalar(-q.radius)); }
    bao.getBoundingSphere(chung); g.boundingSphere = chung; x.frustumCulled = true;
    x.raycast = function (tia, ra) { if (!tia.ray.intersectsSphere(q.copy(chung).applyMatrix4(x.matrixWorld))) return; g.boundingSphere = rieng; T.InstancedMesh.prototype.raycast.call(x, tia, ra); g.boundingSphere = chung; };
  }
  const hop = () => new T.BoxGeometry(1, 1, 1), tru = (n) => new T.CylinderGeometry(1, 1, 1, n).rotateX(Math.PI / 2), vat = (r, k, u) => new T.MeshStandardMaterial(Object.assign({ roughness: r, metalness: k, envMapIntensity: 0.62 }, u));
  // Chất liệu chung cho mọi khối đặc: độ nhám, độ kim loại đi theo từng khối (aCh); cạnh vát rộng khoảng 1 mm. don: cho lưới gộp, hình đã đứng đúng chỗ
  function chat(u, don) {
    const v = vat(0.5, 0.2, u); v.customProgramCacheKey = () => (don ? 'x3dgop' : 'x3dkhoi');
    v.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aBo;\nattribute vec2 aCh;\nvarying vec2 vCh;');
      if (don) s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vCh = aCh;\n#include <begin_vertex>');
      else s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 co = max(vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)), 1e-3);\nvCh = aCh;\n#include <beginnormal_vertex>\nobjectNormal *= co;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += aBo * min(1.3, 0.14 * min(co.x, min(co.y, co.z))) / co;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vCh;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vCh.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vCh.y;');
    };
    return v;
  }
  // Đặt sẵn từng khối vào đúng chỗ rồi dồn chung một lưới: ít lệnh vẽ hơn khối lặp, đổi lại tốn đỉnh hơn nên chỉ dùng cho nhóm nhẹ và cho hình nhìn từ xa.
  // lay(b): hình đơn vị của khối. Hướng mặt và độ nhám, kim loại gói mỗi số một byte
  function luoiLe(ds, m, lay) {
    const P = [], N = [], C = [], I = [], kh = [], a = new T.Matrix4();
    ds.forEach((b) => {
      const g = lay(b), p = g.attributes.position.array, n = g.attributes.normal.array, bo = g.attributes.aBo && g.attributes.aBo.array, i0 = g.index.array, e = maTran(b, a).elements, co = (b.tr === 2 ? [b.sy, b.sy, b.sx] : [b.sx, b.sy, b.sz]).map((v) => v || 1);
      const k = co.map((v) => 1 / (v * v)), vat = Math.min(1.3, 0.14 * Math.min(...co)), v0 = P.length / 3, t0 = I.length / 3, c = sac(b.c, m), nham = Math.round(c[1] * 255), kim = Math.round(c[2] * 255);
      for (let i = 0; i < p.length; i += 3) {
        let x = p[i], y = p[i + 1], z = p[i + 2]; if (bo) { x += bo[i] * vat / co[0]; y += bo[i + 1] * vat / co[1]; z += bo[i + 2] * vat / co[2]; }
        const u = n[i] * k[0], v = n[i + 1] * k[1], w = n[i + 2] * k[2], X = e[0] * u + e[4] * v + e[8] * w, Y = e[1] * u + e[5] * v + e[9] * w, Z = e[2] * u + e[6] * v + e[10] * w, l = 127 / (Math.hypot(X, Y, Z) || 1);
        P.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]); N.push(Math.round(X * l), Math.round(Y * l), Math.round(Z * l), 0); C.push(nham, kim, 0, 0);
      }
      for (let i = 0; i < i0.length; i++) I.push(i0[i] + v0); kh.push({ a: t0, b: I.length / 3, v0, v1: P.length / 3, c: b.c, cum: b.cum, vl: b.vl, nen: b.nen, d: b.d });
    });
    const g = hinh3(P, null, I, null, 2); g.setAttribute('normal', new T.BufferAttribute(new Int8Array(N), 4, true)); g.setAttribute('aCh', new T.BufferAttribute(new Uint8Array(C), 4, true)); return { g, kh };
  }
  // Miếng nổi: thành bên, mép vát hẹp rồi tới mặt trước. Các mặt dùng chung đỉnh, hướng của từng mặt tính lúc tô nên nhẹ hơn tấm cắt khoảng 8 lần.
  // aNe: [nhám, kim loại, độ sáng, hướng mặt trước]. Chân khối tối, mép tối nhẹ: nhìn thẳng vẫn thấy rõ từng lớp
  function luoiNet(ds, m, tho) {
    const P = [], A = [], I = [], kh = [];
    ds.forEach((b) => {
      const v0 = P.length / 3, a = I.length / 3, [, nham, kim] = sac(b.c, m), day = b.z1 - b.z0, v = tho || b.lop === 2 ? 0 : Math.min(1.3, day * 0.3), huong = Math.round(((b.F ? b.F.g / (2 * Math.PI) : 0) % 1 + 1) % 1 * 255), tren = [];
      const dinh = (x, y, z, sang) => { P.push(x, y, z); A.push(Math.round(nham * 255), Math.round(kim * 255), Math.round(sang * 255), huong); };
      (tho ? vienTho(b.vg) : b.vg).forEach((r) => {
        const n = r.length, k = P.length / 3, vong = v ? [[b.z0, 0, 0.6], [b.z1 - v, 0, 0.8], [b.z1, v, 1]] : [[b.z0, 0, 0.6], [b.z1, 0, tho ? 1 : 0.94]];
        const lech = v ? r.map((p, i) => { const t = r[(i + n - 1) % n], s = r[(i + 1) % n], l1 = Math.hypot(p[0] - t[0], p[1] - t[1]) || 1, l2 = Math.hypot(s[0] - p[0], s[1] - p[1]) || 1, x1 = (p[1] - t[1]) / l1, y1 = (t[0] - p[0]) / l1, x2 = (s[1] - p[1]) / l2, y2 = (p[0] - s[0]) / l2, c = 1 / Math.max(0.35, 1 + x1 * x2 + y1 * y2); return [(x1 + x2) * c, (y1 + y2) * c]; }) : null;
        vong.forEach(([z, vat, sang]) => r.forEach((p, i) => dinh(p[0] - (vat ? lech[i][0] * vat : 0), p[1] - (vat ? lech[i][1] * vat : 0), z, sang)));
        for (let j = 1; j < vong.length; j++) for (let i = 0; i < n; i++) { const d0 = k + (j - 1) * n, t0 = k + j * n, e = (i + 1) % n; I.push(d0 + i, d0 + e, t0 + e, d0 + i, t0 + e, t0 + i); }
        const dau = k + (vong.length - 1) * n; tren.push(Array.from({ length: n }, (_, i) => dau + i));
      });
      const so = [].concat(...tren), c = tren.map((q) => q.map((i) => new T.Vector2(P[3 * i], P[3 * i + 1])));
      T.ShapeUtils.triangulateShape(c[0], c.slice(1)).forEach(([x, y, z]) => { const p = so[x], q = so[y], r = so[z], thuan = (P[3 * q] - P[3 * p]) * (P[3 * r + 1] - P[3 * p + 1]) - (P[3 * q + 1] - P[3 * p + 1]) * (P[3 * r] - P[3 * p]) > 0; I.push(p, thuan ? q : r, thuan ? r : q); });
      xoayF(b.F, P, null, v0); const e = kh[kh.length - 1], v1 = P.length / 3, b1 = I.length / 3;
      if (e && e.c === b.c && e.cum === b.cum && e.d === b.d && e.nen === b.nen) { e.b = b1; e.v1 = v1; } else kh.push({ a, b: b1, v0, v1, c: b.c, cum: b.cum, vl: '', nen: b.nen, d: b.d });
    });
    const g = hinh3(P, null, I, null, 2); g.setAttribute('aNe', new T.BufferAttribute(new Uint8Array(A), 4, true)); return { g, kh };
  }
  function chatNet() {
    const v = vat(0.5, 0.2, { vertexColors: true, flatShading: true, shadowSide: T.FrontSide }); v.customProgramCacheKey = () => 'x3dnet';
    v.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aNe;\nvarying vec3 vNe;').replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(sin(aNe.w * 6.2831853), 0.0, cos(aNe.w * 6.2831853));').replace('#include <begin_vertex>', 'vNe = aNe.xyz;\n#include <begin_vertex>');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vNe;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vNe.z;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vNe.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vNe.y;');
    };
    return v;
  }
  // Miếng uốn theo đường cong: mỗi lát 8 đỉnh (mặt trên 2, mặt dưới 2, hai mặt bên 4), chỗ đứng tính lại theo nhịp máy ở uonMieng
  function luoiUon(ds) {
    const I = [], kh = []; let v = 0;
    ds.forEach((s) => {
      const v0 = v, a = I.length / 3, k = s.lat.length;
      for (let n = 0; n < s.n; n++, v += 8 * k) {
        for (let i = 1; i < k; i++) { const p = v + 8 * i - 8, q = p + 8; I.push(p + 1, p, q + 1, p, q, q + 1, p + 3, q + 3, p + 2, p + 2, q + 3, q + 2, p + 5, q + 5, p + 4, q + 5, q + 4, p + 4, p + 7, p + 6, q + 7, q + 7, p + 6, q + 6); }
        const e = v + 8 * k - 8; I.push(e + 7, e + 6, e + 5, e + 6, e + 4, e + 5, v + 7, v + 5, v + 6, v + 6, v + 5, v + 4);
      }
      kh.push({ a, b: I.length / 3, v0, v1: v, c: s.c, cum: s.cum, vl: '', d: s.d });
    });
    return { g: hinh3(new Float32Array(3 * v), new Float32Array(3 * v), I, null, 2), kh };
  }
  // Hai mức chi tiết. Nhìn xa (1 m trên máy dưới GAN điểm ảnh): mọi khối đứng yên là vài lưới thô gộp theo đoạn máy (xa: 1). Nhìn gần: hình đủ nét (xa: 0),
  // chia theo ô nhỏ (b.o) để phần ngoài khung hình khỏi vẽ. Khối nhỏ (lớp 2) chỉ có ở mức gần
  const GAN = 100, chiaNhom = (ds, theo) => { const o = new Map(); ds.forEach((b) => { const k = b.lop + '|' + (b.roi || 0) + '|' + b[theo]; if (!o.has(k)) o.set(k, []); o.get(k).push(b); }); return [...o.values()]; };
  // Khối cùng hình và cùng lớp thì chung một lưới. m: máy của khối (toàn cảnh thì mỗi khối mang máy của nó ở b.m)
  function dungKhoi(ds, m) {
    const nhom = new Map(), le = [], rieng = [], net = new Map(), tho = new Map(), dac = chat(), kinh = chat({ transparent: true, opacity: 0.32, depthWrite: false }), yen = (b) => m && b.i === undefined && !b.trong && b.lop < 3, mucGan = (b) => (yen(b) && b.lop < 2 ? 0 : undefined); L.luoi = []; L.gop = [];
    const lay = (kho, t) => (b) => { const kin = t && b.F ? 1 : 0, k = b.h + (kin ? '|kin' : ''); if (!kho.has(k)) kho.set(k, hinhCua(b.h, m || b.m, t, kin)); return kho.get(k); }, layNet = lay(net), layTho = lay(tho, 1);
    ds.forEach((b) => { const k = b.h + '|' + b.lop + '|' + b.trong + (b.i === undefined ? '' : '|q') + '|' + (b.roi || 0); if (!nhom.has(k)) nhom.set(k, []); nhom.get(k).push(b); });
    const lap = (g, cat) => {
      // Các ô của cùng một hình dùng chung mảng đỉnh, mỗi ô chỉ có thêm màu và hình cầu bao riêng
      const b = g[0], a = layNet(b), geo = new T.BufferGeometry(), ch = new Float32Array(g.length * 2); geo.setIndex(a.index); Object.keys(a.attributes).forEach((t) => geo.setAttribute(t, a.attributes[t]));
      g.forEach((x, i) => { const c = sac(x.c, m || x.m); ch[2 * i] = c[1]; ch[2 * i + 1] = c[2]; }); geo.setAttribute('aCh', new T.InstancedBufferAttribute(ch, 2));
      const x = tao('', g, geo, b.trong ? kinh : dac, { trong: b.trong, khongBong: b.trong || b.lop > 1 || b.i !== undefined, cat }); Object.assign(x.userData, { lop: b.lop, trong: b.trong, quay: b.i !== undefined, xa: mucGan(b), roi: b.roi }); L.luoi.push(x);
    };
    nhom.forEach((g) => { if (m && g[0].lop > 3 && !g[0].trong && g[0].i === undefined) { rieng.push(...g); return; } if (!yen(g[0])) { lap(g); return; } const n = layNet(g[0]).index.count / 3; chiaNhom(g, 'o').forEach((x) => { if (x.length > 1 && n * x.length > 1000) lap(x, 1); else le.push(...x); }); });
    chiaNhom(le, 'o').forEach((g, i, q) => gop(luoiLe(g, m, layNet), q.v = q.v || chat({ vertexColors: true }, 1), g[0].lop, { khongBong: g[0].lop > 1, cat: 1, xa: mucGan(g[0]), roi: g[0].roi }));
    // Đường ống gió: một mức chi tiết. Khung cửa sau: hai mức, nhìn xa bỏ chi tiết nhỏ. Đều gộp theo đoạn máy
    if (rieng.length) { const v = chat({ vertexColors: true }, 1); chiaNhom(rieng, 'd').forEach((g) => { const l = g[0].lop, cua = l > 4, to = cua ? g.filter((b) => !b.nho) : []; gop(luoiLe(g, m, layNet), v, l, { khongBong: !cua, cat: 1, xa: cua ? 0 : undefined }); if (to.length) gop(luoiLe(to, m, layTho), v, l, { cat: 1, xa: 1 }); }); }
    if (m) { const v = chat({ vertexColors: true, shadowSide: T.FrontSide }, 1); chiaNhom(ds.filter((b) => yen(b) && b.lop < 2), 'd').forEach((g) => gop(luoiLe(g, m, layTho), v, g[0].lop, { cat: 1, xa: 1, roi: g[0].roi })); }
    L.quay = L.luoi.filter((x) => x.userData.quay);
  }
  // Lưới gộp (dải, dây, nhãn): màu theo đỉnh, kh ghi khoảng đỉnh của từng phần
  function gop({ g, kh }, mat, lop, u = {}) { const x = new T.Mesh(g, mat); x.castShadow = !u.khongBong; x.receiveShadow = true; x.frustumCulled = !!u.cat; x.renderOrder = u.sau || 0; Object.assign(x.userData, { kh, lop, xa: u.xa, roi: u.roi }); may3.add(x); L.gop.push(x); return x; }
  // Nắng chiếu từ hướng h tới tâm t; bóng đổ phủ vừa vùng đang dựng (nửa rộng, nửa cao theo phương nhìn của nắng). Đơn vị m
  function nang(t, h, rong, cao, lech) {
    sun.target.position.set(t[0], t[1], t[2]); sun.position.set(t[0] + h[0], t[1] + h[1], t[2] + h[2]); sun.shadow.normalBias = lech;
    Object.assign(sun.shadow.camera, { left: -rong, right: rong, top: cao, bottom: -cao, near: 1, far: Math.hypot(h[0], h[1], h[2]) * 2 + 1 }); sun.shadow.camera.updateProjectionMatrix();
  }
  // Thước kích thước từng đoạn vẽ trên sàn như trên bản vẽ. nguoc: xếp ngược từ phải sang trái, cho tấm quay nửa vòng ở phía sau máy
  function veThuoc(m, nguoc) {
    const k = 4096 / (m.dai + 800); return vanMay(4096, 128, (c) => {
      c.strokeStyle = c.fillStyle = '#fff'; c.lineWidth = 4; c.font = '700 50px ui-monospace,SFMono-Regular,Menlo,monospace'; c.textAlign = 'center'; c.textBaseline = 'middle';
      m.doan.forEach((d) => {
        const [a, b] = (nguoc ? [m.dai - d.x1, m.dai - d.x0] : [d.x0, d.x1]).map((x) => (x + 400) * k); c.beginPath(); c.moveTo(a, 0); c.lineTo(a, 70); c.moveTo(b, 0); c.lineTo(b, 70); c.moveTo(a, 34); c.lineTo(b, 34); c.stroke();
        [[a, 1], [b, -1]].forEach(([x, s2]) => { c.beginPath(); c.moveTo(x, 34); c.lineTo(x + s2 * 22, 24); c.lineTo(x + s2 * 22, 44); c.fill(); }); c.fillText(String(d.x1 - d.x0), (a + b) / 2, 92);
      });
    });
  }
  function dung() {
    don(); const m = may; may3 = new T.Group(); may3.scale.setScalar(MM); scene.add(may3);
    dungKhoi(m.khoi, m); const net = chatNet(); chiaNhom(m.net.filter((b) => b.lop < 5), 'o').forEach((g) => gop(luoiNet(g, m), net, g[0].lop, { khongBong: g[0].lop > 1, cat: 1, xa: g[0].lop < 2 ? 0 : undefined, roi: g[0].roi })); chiaNhom(m.net.filter((b) => b.lop < 2), 'd').forEach((g) => gop(luoiNet(g, m, 1), net, g[0].lop, { cat: 1, xa: 1, roi: g[0].roi }));
    chiaNhom(m.net.filter((b) => b.lop > 4), 'd').forEach((g) => { const to = g.filter((b) => !b.nho); gop(luoiNet(g, m), net, g[0].lop, { cat: 1, xa: 0 }); if (to.length) gop(luoiNet(to, m, 1), net, g[0].lop, { cat: 1, xa: 1 }); });
    // Dây và ống mềm; nhãn dán. Khung ngoài, đường ống gió, khung cửa sau và đồ đứng rời để riêng lưới vì bật tắt được
    const temCua = m.tem.filter((x) => x.lop > 4), anhCua = temCua.length ? veNhan(m, [...new Set(temCua.map((x) => x.ten))]) : null;       // ba lớp của khung cửa dùng chung một ảnh nhãn
    [[0, 0], [0, 1], [0, 2], [3, 0], [3, 1], [3, 2], [4, 0], [5, 0], [6, 0], [7, 0]].forEach(([lop, roi]) => {
      const loc = (x) => x.lop === lop && (x.roi || 0) === roi, ong = m.ong.filter(loc), tem = m.tem.filter(loc);
      if (ong.length) gop(luoiOng(ong), vat(0.5, 0.05, { vertexColors: true }), lop || 1, { khongBong: lop > 2, roi });
      if (tem.length) { const { t, o } = lop > 4 ? anhCua : veNhan(m, [...new Set(tem.map((x) => x.ten))]); gop(luoiNhan(tem, o), vat(0.7, 0, { map: t, vertexColors: true, transparent: true, depthWrite: false }), lop || 2, { khongBong: 1, sau: 1, roi }); }
    });
    // Cuộn vật liệu: mặt bên có vân các lớp quấn
    const van = vanMay(256, 256, (g, w) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, w); for (let r = 14; r < 128; r += 3) { g.strokeStyle = `rgba(60,70,90,${0.07 + 0.09 * ((r * 7) % 5) / 5})`; g.beginPath(); g.arc(128, 128, r, 0, 7); g.stroke(); } g.strokeStyle = 'rgba(60,70,90,.5)'; g.beginPath(); g.moveTo(128, 128); g.lineTo(128, 2); g.stroke(); });
    L.cuon = [0, 1, 2].map((roi) => { const x = tao('', m.cuon.filter((b) => (b.roi || 0) === roi), tru(72), [vat(0.9, 0), vat(0.9, 0, { map: van }), vat(0.9, 0, { map: van })]); if (x) x.userData.roi = roi; return x; }).filter(Boolean);
    // Mọi dải mềm (vật liệu, băng tải, dây đai) chung một lưới; màu theo đỉnh, vân chạy dọc dải mỗi bước sản phẩm một vạch
    const vach = vanMay(64, 8, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(30,45,70,.38)'; c.fillRect(0, 0, 5, h); }); vach.wrapS = T.RepeatWrapping;
    const vDai = new T.MeshStandardMaterial({ map: vach, vertexColors: true, side: T.DoubleSide, roughness: 0.75, metalness: 0 }); L.dai = [0, 1, 2].filter((roi) => !roi || m.mem.some((b) => b.roi === roi)).map((roi) => gop(luoiDai(m.mem.filter((b) => (b.roi || 0) === roi)), vDai, 0, { roi }));
    // Sản phẩm: miếng bo góc
    const s = new T.Shape(), e = 0.22; s.moveTo(-0.5 + e, -0.5); s.lineTo(0.5 - e, -0.5); s.quadraticCurveTo(0.5, -0.5, 0.5, -0.5 + e); s.lineTo(0.5, 0.5 - e); s.quadraticCurveTo(0.5, 0.5, 0.5 - e, 0.5); s.lineTo(-0.5 + e, 0.5); s.quadraticCurveTo(-0.5, 0.5, -0.5, 0.5 - e); s.lineTo(-0.5, -0.5 + e); s.quadraticCurveTo(-0.5, -0.5, -0.5 + e, -0.5);
    const gs = new T.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, curveSegments: 4 }).translate(0, 0, -0.5).rotateX(Math.PI / 2);
    const uon = m.sp.filter((x) => x.lat); L.uon = null; if (uon.length) { const { g, kh } = luoiUon(uon); g.attributes.position.setUsage(T.DynamicDrawUsage); g.attributes.normal.setUsage(T.DynamicDrawUsage); L.uon = new T.Mesh(g, new T.MeshStandardMaterial({ roughness: 0.8, metalness: 0, vertexColors: true })); L.uon.frustumCulled = false; L.uon.receiveShadow = true; Object.assign(L.uon.userData, { kh, sp: uon }); may3.add(L.uon); }
    [['sp', m.sp.filter((x) => !x.lat)], ['kep', m.kep]].forEach(([ten, ds]) => {
      const dem = []; ds.forEach((x) => { for (let j = 0; j < x.n; j++) dem.push(x); });
      const x = new T.InstancedMesh(gs, new T.MeshStandardMaterial({ roughness: 0.8, metalness: 0 }), Math.max(1, dem.length)), c = new T.Color(); x.frustumCulled = false; x.userData.ds = dem; x.userData.sp = ds; x.receiveShadow = true;
      dem.forEach((q, j) => x.setColorAt(j, c.set('#fff'))); if (!dem.length) { x.setColorAt(0, c.set('#fff')); x.count = 0; } L[ten] = x; may3.add(x);
    });
    // Nền xưởng nhạt dần ra mép, và thước trên sàn
    const nhoa = vanMay(512, 160, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'destination-in'; [[0, 0, w, 0, 0.075], [0, 0, 0, h, 0.24]].forEach(([x0, y0, x1, y1, m2]) => { const g2 = c.createLinearGradient(x0, y0, x1, y1); [[0, 0], [m2, 1], [1 - m2, 1], [1, 0]].forEach(([p, o]) => g2.addColorStop(p, `rgba(0,0,0,${o})`)); c.fillStyle = g2; c.fillRect(0, 0, w, h); }); });
    const q = m.khoGio || [0, 0, 0, 0, 0, 0], san = new T.Mesh(new T.PlaneGeometry(m.kho[1] - m.kho[0] + 5000, 2 * Math.max(4500, m.sau + 2200, m.truoc + 2200, 2500 - q[4], 2500 + q[5])), vat(0.95, 0, { envMapIntensity: 0.3, transparent: true, depthWrite: false, map: nhoa })); san.rotation.x = -Math.PI / 2; san.position.set((m.kho[0] + m.kho[1]) / 2, -2, 0); san.receiveShadow = true; nen = san; may3.add(san);
    const th = new T.Mesh(new T.PlaneGeometry(m.dai + 800, (m.dai + 800) / 32), new T.MeshBasicMaterial({ map: veThuoc(m, 0), transparent: true, depthWrite: false })); th.userData.v = [th.material.map, null]; L.thuoc = th; may3.add(th);          // chỗ đứng: xem cheDo
    vungBong = ''; taoNhan(); bong = true;
  }
  // Nhìn cả máy thì bóng đổ tính cho cả máy; nhìn gần thì chỉ tính vùng đang nhìn nên nét hơn. Chi tiết nhỏ chỉ vẽ khi đủ gần để thấy
  let vungBong = '', anCu = '';
  // Soi một đoạn hay một cụm: đồ đứng rời nằm giữa người xem và máy tạm ẩn cho khỏi che. Đứng sau lưng máy thì ẩn tủ điện, máy keo (1), đứng phía trước thì ẩn khung cuộn ngoài (2).
  // Đang chọn đúng đồ đứng rời phía đó thì không ẩn gì (0). Chọn tủ có mặt chính quay vào máy (mat) mà đứng ở phía mặt chính: ẩn cả máy và ống gió, chỉ để lại đồ đứng sau máy (3)
  function anRoi() {
    const c = D.chon || {}, q = c.cum ? [may.cum[c.cum]] : c.loai ? Object.values(may.cum).filter((x) => x.loai === c.loai) : [], k = cam.position.z > 0 ? 2 : may.lung ? 1 : 0;
    if (q.length && q.every((x) => x && x.mat)) return cam.position.z > q[0].z1 * MM ? 3 : 0;
    return (c.doan !== undefined || q.length > 0) && !q.some((x) => !x || x.roi === k || x.gio) ? k : 0;
  }
  // Khung cửa sau: 0 ẩn, 1 cửa đóng, 2 cửa mở. Đứng phía sau mà soi một đoạn lúc cửa đóng, hay soi một cụm khác, thì tạm ẩn
  function anCua() {
    const c = D.chon || {}, q = c.cum ? [may.cum[c.cum]] : c.loai ? Object.values(may.cum).filter((x) => x.loai === c.loai) : [], mo = D.mo ? 2 : 1; if (!D.cua || !may.cua) return 0;
    return cam.position.z > 0 || q.some((x) => x && x.cua) ? mo : q.length || (c.doan !== undefined && mo < 2) ? 0 : mo;
  }
  function theoTam() {
    const d = cam.position.distanceTo(ctl.target), nua = Math.tan(cam.fov * RAD / 2) * d, px = (goc._h || 500) / (2 * nua), gan = Math.max(0.05, Math.min(cam.fov < 20 ? 2 : 0.3, d * 0.12)) * (cam._to || 1);
    if (Math.abs(cam.near / gan - 1) > 0.15) { cam.near = gan; cam.updateProjectionMatrix(); } if (xg) return;
    const an = anRoi(), cua = anCua(); if (an + '|' + cua !== anCu) { anCu = an + '|' + cua; bong = true; }
    L.luoi.concat(L.gop, L.cuon).forEach((x) => { const l = x.userData.lop || 0, xa = x.userData.xa; x.visible = an && (an === 3 ? x.userData.roi !== 1 : x.userData.roi === an) ? false : l === 3 ? !!D.ngoai : l === 4 ? !!D.ong : l === 2 ? px > 95 : (l > 4 ? cua > 0 && (l === 5 || l === 5 + cua) : l !== 1 || px > 32) && (xa === undefined || (px > GAN) !== !!xa); });
    L.sp.visible = an !== 3 && D.vatLieu !== false; if (L.uon) L.uon.visible = L.sp.visible; L.kep.visible = an !== 3;
    // Nắng chiếu từ phía người xem đang đứng: ra sau máy thì mặt sau sáng
    const X = may.tong * MM, Y = may.cao * MM, w = nua * Math.max(1, cam.aspect) * 1.35 + 0.5, to = w > X / 3, c = 0.6 * w, phia = cam.position.z < 0 ? -1 : 1, k = phia + (to ? 'het' : [Math.round(ctl.target.x / c), Math.round(ctl.target.y / c), Math.round(Math.log2(w) * 2)].join()), huong = [-3, 7, 15 * phia]; if (k === vungBong) return;
    vungBong = k; bong = true; if (to) { nang([X / 2, Y / 2, 0], huong, X / 2 + 1.5, Y / 2 + Math.max(1.18, phia > 0 ? may.truoc * MM * 0.42 + 0.2 : 0), 0.012); return; }
    const r = Math.pow(2, Math.round(Math.log2(w) * 2) / 2) * 1.2 + c / 2, h = Math.min(Y / 2 + 1.18, r / Math.max(1, cam.aspect) + 0.7); nang([Math.round(ctl.target.x / c) * c, h > Y / 2 + 1 ? Y / 2 : Math.round(ctl.target.y / c) * c, 0], huong, r, h, 0.003);
  }

  // ---------- Toàn cảnh xưởng ----------
  // d.khu: [{ ten: [vi, zh], x0, x1, z0, z1 }] sàn từng xưởng; mm.
  // d.may: [{ ma, khoa, x, z, dai, nguoc, di, so, nhan: [vi, zh], tt: 1 chạy | 0 dừng | null }]; x là mép trái, z là đường tim của máy;
  //   nguoc: máy quay nửa vòng, phía người vận hành quay ra sau; di: chiều chạy trên hình, 1 sang phải, -1 sang trái.
  //   Máy nào đã đọc file mô hình (khoa) thì vẽ bản rút gọn, đứng yên; chưa có thì vẽ khối chờ có viền.
  // d.doc: màn dựng đứng thì đứng ở bên phải (90) hay bên trái (-90) nhìn sang.
  const CHO = { cao: 2200, rong: 1100 }, LUNG = 200;                 // LUNG: tấm lưng của máy nằm sau đường tim bấy nhiêu mm
  const lui = (m) => (m ? Math.max(0, m.sau - 1100) : 0), toi = (m) => (m ? Math.max(0, m.truoc - 1500) : 0);       // máy có đồ đứng rời thì cần thêm bấy nhiêu mm chỗ ở sau lưng (lui), ở phía trước (toi)
  function dungXuong() {
    don(); may3 = new T.Group(); may3.scale.setScalar(MM); scene.add(may3);
    const o = [], cuon = [], cho = [], de = [], cham = [], ten = [], vien = [], tam = [[], []];
    xg.may.forEach((x, k) => {
      const m = nap.get(x.khoa), them = lui(m) + toi(m), zs = x.z + (toi(m) - lui(m)) / 2 * (x.nguoc ? -1 : 1), FM = x.nguoc ? { g: Math.PI, x: x.x + x.dai, z: x.z + LUNG } : { g: 0, x: x.x, z: x.z - LUNG }, chuyen = (b) => (b.F ? Object.assign({}, b, { F: noiF(FM, b.F), k, m }) : Object.assign({}, b, x.nguoc ? { x: x.x + x.dai - b.x, z: x.z + LUNG - b.z, g: -(b.g || 0) } : { x: x.x + b.x, z: x.z - LUNG + b.z }, { k, m }));
      // Nhìn từ xa không thấy chi tiết nhỏ: chỉ lấy khối đủ to
      if (m) {
        m.cuon.forEach((b) => cuon.push(chuyen(b)));
        m.khoi.forEach((b) => {
          if (b.trong || b.lop > 1) return; let e = b;
          if (b.nen && !b.F && b.h === 'hop' && b.sz < 60 && Math.min(b.sx, b.sy) > 300) { tam[x.nguoc ? 1 : 0].push(chuyen(Object.assign({}, b, { z: b.z + b.sz / 2, lop: 0 }))); return; }
          if (b.day) { const q = m.luoi.get(b.h); if (!q.vg) return; const x = q.vg[0].map((p) => p[0]), y = q.vg[0].map((p) => p[1]), x0 = Math.min(...x), x1 = Math.max(...x), y0 = Math.min(...y), y1 = Math.max(...y), c = Math.cos(b.g), s = Math.sin(b.g), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; e = Object.assign({}, b, { h: 'hop', x: b.x + cx * c - cy * s, y: b.y + cx * s + cy * c, z: b.z + b.day / 2, sx: x1 - x0, sy: y1 - y0, sz: b.day }); }   // tấm cắt: từ xa chỉ cần hình hộp bao
          const [n1, n2] = [e.sx, e.sy, e.sz].sort((p, q) => q - p); if (b.i !== undefined ? Math.max(e.sx, e.sy) <= (e.tr ? 60 : 200) : e.tr ? Math.max(e.sx, e.sz) <= 260 || e.sy <= 32 : n1 <= 300 || n2 <= 70) return;
          const w = b.i === undefined ? null : m.banh[b.i]; o.push(chuyen(Object.assign({}, e, { h: e.tr ? (e.sy > 65 ? 'tru20' : 'tru10') : 'hop', lop: 0, i: undefined }, w ? { x: e.x + w.x, y: e.y + w.y } : null)));
        });
        const dat = ({ g, kh }, chat3) => { const v = new T.Mesh(g, chat3); v.position.set(FM.x, 0, FM.z); v.rotation.y = FM.g; v.castShadow = true; v.frustumCulled = false; v.userData = { kh, k, m }; (L.dais = L.dais || []).push(v); may3.add(v); };
        dat(luoiDai(m.mem), new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.8, metalness: 0 }));
        const to = m.net.filter((b) => !b.lop && b.w > 180 && b.h > 180 && b.z1 - b.z0 > 8); if (to.length) dat(luoiNet(to, m), chatNet());
      } else {
        cho.push({ x: x.x + x.dai / 2, y: CHO.cao / 2, z: x.z, sx: x.dai, sy: CHO.cao, sz: CHO.rong, g: 0, c: 'lung2', k });
        const X = [x.x, x.x + x.dai], Y = [0, CHO.cao], Z = [x.z - CHO.rong / 2, x.z + CHO.rong / 2];
        [0, 1].forEach((i) => [0, 1].forEach((j) => { vien.push(X[0], Y[i], Z[j], X[1], Y[i], Z[j], X[i], Y[0], Z[j], X[i], Y[1], Z[j], X[i], Y[j], Z[0], X[i], Y[j], Z[1]); }));
      }
      de.push({ x: x.x + x.dai / 2, y: 8, z: zs, sx: x.dai + 900, sy: 16, sz: 2700 + them, g: 0, k });
      ten.push({ x: x.x + x.dai / 2, y: 18, z: x.z + (x.nguoc ? -960 : 960), sx: 4200, sy: 620, sz: 1, g: x.di < 0 ? Math.PI : 0, k });
      cham.push({ x: x.x + x.dai / 2, y: 1300, z: zs, sx: x.dai + 900, sy: 2600, sz: 2700 + them, g: 0, k });
    });
    dungKhoi(o); tao('cuon', cuon, tru(24), vat(0.9, 0));
    // Tấm lưng chỉ vẽ mặt phía người vận hành: đứng ở phía sau vẫn nhìn được vào máy
    tam.forEach((ds, i) => { const x = tao('', ds, new T.PlaneGeometry(1, 1).rotateY(i * Math.PI), vat(0.55, 0.15), { khongBong: 1 }); if (x) L.luoi.push(x); });
    tao('cho', cho, hop(), vat(0.9, 0, { transparent: true, opacity: 0.42, depthWrite: false }), { trong: 1, khongBong: 1 }); tao('de', de, hop(), vat(0.95, 0, { envMapIntensity: 0.3 }), { khongBong: 1 });
    // Mũi tên chiều chạy nằm trên sàn, phía người vận hành
    const mui = vanMay(512, 76, (c, w, h) => { c.strokeStyle = '#fff'; c.lineWidth = 15; c.lineJoin = 'miter'; c.beginPath(); c.moveTo(4, h / 2); c.lineTo(w - 14, h / 2); c.moveTo(w - 62, 9); c.lineTo(w - 12, h / 2); c.lineTo(w - 62, h - 9); c.stroke(); });
    tao('ten', ten, new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: mui, transparent: true, depthWrite: false }), { khongBong: 1, trong: 1 }); if (L.ten) { const a = new T.Matrix4(), n = new T.Matrix4().makeRotationX(-Math.PI / 2); ten.forEach((b, i) => { a.makeRotationZ(b.g).premultiply(n).scale(new T.Vector3(b.sx, b.sy, 1)).setPosition(b.x, b.y, b.z); L.ten.setMatrixAt(i, a); }); }
    tao('cham', cham, hop(), new T.MeshBasicMaterial(), { khongBong: 1 }); if (L.cham) L.cham.visible = false;          // khối vô hình để bắt điểm chạm cho dễ
    if (vien.length) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(vien, 3)); L.vien = new T.LineSegments(g, new T.LineBasicMaterial({ color: '#8A9096' })); L.vien.frustumCulled = false; may3.add(L.vien); }
    // Sàn từng xưởng, tên xưởng viết ngay trên sàn ở mép gần người xem. Hai bản chữ cho hai hướng nhìn (xem canhXuong)
    const ben = D.doc < 0 ? -1 : 1;
    L.san = xg.khu.map((x) => {
      const w = x.x1 - x.x0, h = x.z1 - x.z0, s = new T.Mesh(new T.PlaneGeometry(w, h), vat(0.95, 0, { envMapIntensity: 0.3 })); s.rotation.x = -Math.PI / 2; s.position.set((x.x0 + x.x1) / 2, -12, (x.z0 + x.z1) / 2); s.receiveShadow = true; may3.add(s);
      const chu = [[w, 1900], [h, 2500]].map(([dai, cao], i) => {
        const t = vanMay(2048, Math.max(64, Math.round(2048 * cao / dai)), (c, a, b) => { c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.font = `700 ${Math.round(b * 0.66)}px system-ui,sans-serif`; c.fillText(x.ten[0], b * 0.3, b / 2); const l = c.measureText(x.ten[0]).width; c.font = `500 ${Math.round(b * 0.52)}px system-ui,sans-serif`; if (x.ten[1]) c.fillText(x.ten[1], b * 0.3 + l + b * 0.35, b / 2); });
        const e = new T.Mesh(new T.PlaneGeometry(dai, cao), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); e.rotation.set(-Math.PI / 2, i * ben * Math.PI / 2, 0, 'YXZ');
        if (i) e.position.set(ben > 0 ? x.x1 - cao / 2 - 200 : x.x0 + cao / 2 + 200, 4, (x.z0 + x.z1) / 2); else e.position.set((x.x0 + x.x1) / 2, 4, x.z1 - cao / 2 - 200); may3.add(e); return e;
      });
      return { s, chu };
    });
    const b = xg.bien, xa = (b[5] - b[4]) / 2 + 20; nang([(b[0] + b[1]) / 2, 0, (b[4] + b[5]) / 2], [-xa * 0.25, xa, xa * 0.6], (b[1] - b[0]) / 2 + 3, (b[5] - b[4]) / 2 + 5, 0.05); bong = true;
  }
  function nhanXuong() {
    lopNhan.textContent = ''; const giua = (xg.bien[0] + xg.bien[1]) / 2 / MM;
    nhX = xg.may.map((x) => { const e = nutNhan('x3dl' + (x.tt === 1 ? ' chay' : x.tt === 0 ? ' dung' : '') + (nap.has(x.khoa) ? '' : ' cho'), x.nhan, x.so, () => chonGoi && chonGoi({ may: x.ma })); const cao = (nap.has(x.khoa) ? nap.get(x.khoa).cao : CHO.cao) * MM + 0.2;
      return { el: e, ma: x.ma, ps: [0.05, 0.2, 0.35, 0.5, 0.65, 0.8, 0.95].map((k) => new T.Vector3((x.x + x.dai * (Math.abs(x.x + x.dai - giua) < Math.abs(x.x - giua) - 1 ? 1 - k : k)) * MM, cao, x.z * MM)) }; });   // số đứng ở đầu máy phía lối đi giữa, hai xưởng thành hai hàng số nhìn vào nhau
  }
  function toXuong() {
    const bg = new T.Color(D.toi ? '#22262E' : '#ECEBE7'), mo2 = new T.Color(D.toi ? '#3A404B' : '#D5D4CF'), a = new T.Color(), chon = xg.may.findIndex((x) => x.ma === D.chon);
    scene.background = bg; hemi.intensity = D.toi ? 0.12 : 0.22; sun.intensity = D.toi ? 0.34 : 0.4;
    // Đang chọn một máy: các máy khác nhạt đi (lúc chỉ còn hình thì không). Máy dừng ca này cũng nhạt hơn máy chạy
    const mo = chon >= 0 && !D.hinh;
    const mau = (c, m, k) => { a.set(sac(c, m)[0]); if (D.toi) a.multiplyScalar(0.82); if (mo ? k !== chon : xg.may[k].tt === 0) a.lerp(mo2, mo ? 0.6 : 0.42); return a; };
    L.luoi.concat(L.cuon || [], L.cho || []).forEach((x) => { x.userData.ds.forEach((b, i) => x.setColorAt(i, mau(b.c, b.m, b.k))); x.instanceColor.needsUpdate = true; });
    (L.dais || []).forEach((x) => { const v = x.geometry.attributes.color, u = x.userData; u.kh.forEach((d) => { mau(d.c, u.m, u.k); for (let i = d.v0; i < d.v1; i++) v.setXYZ(i, a.r, a.g, a.b); }); v.needsUpdate = true; });
    if (L.de) { L.de.userData.ds.forEach((b, i) => { const t = xg.may[b.k].tt; L.de.setColorAt(i, a.set(b.k === chon ? NHAN : t === 1 ? (D.toi ? '#2C5B4B' : '#A9D9C4') : D.toi ? '#3A404B' : '#C9C7C0')); }); L.de.instanceColor.needsUpdate = true; }
    if (L.ten) { L.ten.userData.ds.forEach((b, i) => L.ten.setColorAt(i, a.set(b.k === chon ? '#FFFFFF' : D.toi ? '#8A93A1' : '#8B8E93'))); L.ten.instanceColor.needsUpdate = true; }
    L.san.forEach((x, i) => { x.s.material.color.set(D.toi ? '#2B303A' : '#DFDDD7'); x.chu.forEach((e) => { e.material.color.set(D.toi ? '#9AA2AF' : '#6B7079'); e.material.opacity = D.xem === undefined || D.xem === i ? 1 : 0.35; }); });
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
    Object.values(may.cum).forEach((c) => { nhC[c.id] = { el: nutNhan('x3dm', c.ngan, '', () => chonGoi && chonGoi({ cum: c.id })), p: new T.Vector3((c.x0 + c.x1) / 2 * MM, (c.y1 + 12) * MM, (c.gio || c.roi === 2 ? (c.z0 + c.z1) / 2 : c.sau ? Math.max(c.z0, -1200) : Math.min(c.z1, 420)) * MM), uu: LOAI[c.loai][2], d: c.d, id: c.id, loai: c.loai, vl: c.vl, sau: c.sau, gio: c.gio, roi: c.roi, cua: c.cua }; });
  }
  function datNhan() {
    const w = goc._w, h = goc._h, v = new T.Vector3(), px = h / (2 * Math.tan(cam.fov * RAD / 2) * cam.position.distanceTo(ctl.target)), sau = cam.position.z < 0;   // px: số điểm ảnh cho 1 m
    // Chỗ đã có chữ: nút bấm app đặt trên hình, rồi tới từng nhãn
    const da = [...goc.parentNode.children].filter((e) => e !== goc).map((e) => ({ x: e.offsetLeft + e.offsetWidth / 2, y: e.offsetTop + e.offsetHeight, w: e.offsetWidth, h: e.offsetHeight }));
    if (D.hinh && !xg) { nhD.concat(Object.values(nhC)).forEach((x) => { x.el.style.visibility = 'hidden'; }); return; }        // chỉ còn hình
    goc.classList.toggle('xg', !!xg); goc.classList.toggle('gon', gon || w < 600 || (xg ? px * 4.3 < 46 || !!D.hinh : !!D.thang && px < 60));     // chật: nhãn đoạn chỉ còn số
    const dat = (x, muon, ghim, yen) => {                              // trả về true: muốn hiện mà hết chỗ. yen: không đẩy lên, chật thì thôi
      let hien = muon, het = false; if (hien) { v.copy(x.p).project(cam); hien = v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1.06; }
      if (hien) {
        x.w = x.el.offsetWidth || x.w || 60; x.h = x.el.offsetHeight || x.h || 20;
        const nx = Math.min(w - x.w / 2 - 2, Math.max(x.w / 2 + 2, (v.x + 1) / 2 * w)); let y = Math.max(x.h + 2, (1 - v.y) / 2 * h);
        const dung2 = () => da.find((q) => Math.abs(q.x - nx) < (q.w + x.w) / 2 + 3 && y > q.y - q.h - 2 && y - x.h - 2 < q.y);
        // Nhãn chồng nhau: đẩy lên một chút, vẫn chồng thì ẩn (phóng to sẽ hiện)
        for (let i = 0; i < 3 && !yen; i++) { const b = dung2(); if (!b) break; y = b.y - b.h - 3; }
        if (ghim && y < x.h + 2) { y = x.h + 2; for (let i = 0; i < 3; i++) { const b = dung2(); if (!b) break; y = b.y + x.h + 4; } }        // nhãn của cụm đang chọn luôn phải đọc được: hết chỗ phía trên thì xuống dưới nút
        if ((dung2() || y < x.h) && !ghim) { hien = false; het = true; } else { da.push(x.o = { x: nx, y, w: x.w, h: x.h }); x.el.style.transform = `translate(${nx.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`; }
      }
      x.el.style.visibility = hien ? 'visible' : 'hidden'; return het;
    };
    // Toàn cảnh: máy đang chọn trước, rồi máy gần người xem trước. Chỗ đầu máy đã có nhãn khác thì dời dọc theo máy, luôn nằm ngay trên máy của nó
    if (xg) { nhX.slice().sort((p, q) => (q.ma === D.chon) - (p.ma === D.chon) || p.ps[0].distanceToSquared(cam.position) - q.ps[0].distanceToSquared(cam.position)).forEach((x) => { const c = x.ma === D.chon; x.ps.some((p) => { x.p = p; dat(x, D.nhan || c, c, 1); return x.el.style.visibility === 'visible'; }); }); return; }
    // Nhãn cụm chỉ hiện ở phía nhìn thấy cụm đó: cụm sau lưng máy thì phải đứng ở phía sau; ống gió, quạt thì phía nào cũng thấy nhưng phải đang bật
    const c = D.chon || {}, gan = px > 105, an = anRoi(), thay = (x) => (an === 3 ? x.roi === 1 : x.gio ? !!D.ong : !!x.sau === sau && !(x.roi && x.roi === an) && !(x.cua && !anCua()));
    if (c.cum && nhC[c.cum]) dat(nhC[c.cum], true, true);
    // Nhãn đoạn: không đủ chỗ cho tên của mọi đoạn thì tất cả chuyển sang số, giữ vậy tới lần canh góc nhìn sau để khỏi nhấp nháy khi xoay
    const n0 = da.length, datDoan = () => nhD.filter((x, i) => dat(x, D.nhan && px < 330 && !(gan && c.doan === i && (!sau || may.lung)) && !c.cum && !c.loai && !c.vl)).length;
    if (datDoan() && !bay && !goc.classList.contains('gon')) { gon = true; goc.classList.add('gon'); da.length = n0; datDoan(); }
    Object.values(nhC).filter((x) => x.id !== c.cum).sort((a, b) => a.uu - b.uu || a.p.x - b.p.x).forEach((x) => dat(x, D.nhan && !c.cum && thay(x) && (c.loai ? c.loai === x.loai : c.vl ? x.vl.includes(c.vl) && (x.uu < 7 || px > 380) : gan && (x.uu < 7 || px > 380) && (c.doan === undefined || c.doan === x.d))));
  }

  // ---------- Màu theo lựa chọn ----------
  function to() {
    const c = D.chon || {}, bg = new T.Color(D.toi ? '#22262E' : '#ECEBE7'), mo2 = new T.Color(D.toi ? '#3A404B' : '#DAD9D5'), nh = new T.Color(NHAN), a = new T.Color(), hs = {}, nho = new Map();
    scene.background = bg; nen.material.color.set(D.toi ? '#2B303A' : '#CFCDC7'); L.thuoc.material.color.set(D.toi ? '#9AA2AF' : '#5B616C'); hemi.intensity = D.toi ? 0.12 : 0.22; sun.intensity = D.toi ? 0.34 : 0.4;
    const noi = (k) => { a.getHSL(hs); if (hs.s < 0.25) a.lerp(nh, k); return a; };      // phần có màu giữ màu thật, phần xám ngả màu nhấn
    const mau = (x) => {
      const h = sac(x.c, may)[0]; if (!nho.has(h)) nho.set(h, new T.Color(h)); a.copy(nho.get(h)); if (D.toi) a.multiplyScalar(0.82);
      if (D.hinh) { if (c.cum && x.cum === c.cum) noi(0.6); }                                  // chỉ còn hình: không làm mờ phần nào, cụm vừa chạm ngả màu nhấn
      else if (c.cum || c.loai) { if (x.cum && may.cum[x.cum] && (c.cum ? x.cum === c.cum : may.cum[x.cum].loai === c.loai)) { if (!c.cum || !may.cum[c.cum].mat) noi(c.cum ? 0.4 : 0.55); } else a.lerp(mo2, x.vl ? 0.55 : 0.68); }
      else if (c.vl) { if (!x.vl) a.lerp(mo2, 0.62); else if (x.vl !== c.vl) a.lerp(mo2, 0.72); }
      else if (c.doan !== undefined && x.d !== c.doan && !x.vl) a.lerp(mo2, 0.6);
      return a;
    };
    L.luoi.concat(L.cuon, L.sp, L.kep).forEach((x) => { x.userData.ds.forEach((b, i) => x.setColorAt(i, mau(b))); x.instanceColor.needsUpdate = true; });
    L.gop.concat(L.uon || []).forEach((l) => { const v = l.geometry.attributes.color, q = v.array, n = v.itemSize, k = v.normalized ? 255 : 1; l.userData.kh.forEach((x) => { const { r, g, b } = mau(x).multiplyScalar(k); for (let i = x.v0 * n; i < x.v1 * n; i += n) { q[i] = r; q[i + 1] = g; q[i + 2] = b; } }); v.needsUpdate = true; });
    const an = !D.vatLieu;
    // Tắt lớp vật liệu: bỏ phần dải vật liệu, vẫn giữ băng tải và dây đai
    L.dai.forEach((l) => { const u = l.userData, g = l.geometry; if (u.an === an) return; u.i0 = u.i0 || g.index.array.slice(); const i1 = u.i0.slice(); if (an) u.kh.forEach((x) => { if (x.vl) i1.fill(0, x.a * 3, x.b * 3); }); g.index.array.set(i1); g.index.needsUpdate = true; u.an = an; bong = true; });
    L.sp.visible = !an; if (L.uon) L.uon.visible = !an; lopNhan.classList.toggle('toi', !!D.toi); duongDi(D.hinh ? '' : c.vl);
    nhD.forEach((x, i) => x.el.classList.toggle('on', c.doan === i && !c.cum)); Object.values(nhC).forEach((x) => x.el.classList.toggle('on', c.cum === x.id));
    ban = true;
  }

  // Đường đi của vật liệu đang chọn: dải mỏng nằm trong mặt đứng, vẽ đè lên mọi thứ, mũi tên theo chiều chạy
  function duongDi(id) {
    if (L.duong) { may3.remove(L.duong); L.duong.geometry.dispose(); L.duong.material.map.dispose(); L.duong.material.dispose(); L.duong = null; } if (!id) return;
    const P = [], U = [], I = [], C = [], c = new T.Color(may.vl[id].mau), w = 17; let n = 0; c.offsetHSL(0, 0.12, D.toi ? 0 : -0.16);
    may.mem.filter((d) => d.vl === id).forEach((d) => d.p.forEach((q, i) => {
      const x = d.p[Math.max(0, i - 1)], y = d.p[Math.min(d.p.length - 1, i + 1)], l = Math.hypot(y[0] - x[0], y[1] - x[1]) || 1, nx = -(y[1] - x[1]) / l * w, ny = (y[0] - x[0]) / l * w;
      [-1, 1].forEach((s, j) => { P.push(...(d.F ? raF(d.F, q[0] + s * nx, q[1] + s * ny, Math.max(d.r[1], d.r[3]) + 6) : [q[0] + s * nx, q[1] + s * ny, Math.max(d.r[1], d.r[3]) + 6])); U.push(q[2] / 150, j); C.push(c.r, c.g, c.b); }); if (i) I.push(n - 2, n - 1, n, n, n - 1, n + 1); n += 2;
    }));
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I);
    const mui = vanMay(64, 32, (k) => { k.fillStyle = '#fff'; k.fillRect(0, 0, 64, 32); k.strokeStyle = 'rgba(10,20,40,.75)'; k.lineWidth = 6; k.beginPath(); k.moveTo(24, 5); k.lineTo(38, 16); k.lineTo(24, 27); k.stroke(); }); mui.wrapS = T.RepeatWrapping;
    L.duong = new T.Mesh(g, new T.MeshBasicMaterial({ map: mui, vertexColors: true, side: T.DoubleSide, depthTest: false, transparent: true, opacity: 0.92 })); L.duong.renderOrder = 5; L.duong.frustumCulled = false; may3.add(L.duong);
  }

  // ---------- Chạm vào hình ----------
  // Mép khung hình trên màn, tính theo khung đã xoay (toạ độ ngón tay cũng đã đổi như vậy, xem khoiTao)
  const mep = () => { const q = R.domElement.getBoundingClientRect(); return xoay90 ? { left: q.top, top: innerWidth - q.right, width: q.height, height: q.width } : q; };
  const xy = (e) => (xoay90 ? { x: e.clientY, y: innerWidth - e.clientX } : { x: e.clientX, y: e.clientY });
  const tia = (cx, cy) => { const r = mep(), t = new T.Raycaster(); cam.updateMatrixWorld(); t.setFromCamera(new T.Vector2((cx - r.left) / r.width * 2 - 1, 1 - (cy - r.top) / r.height * 2), cam); return t; };
  // Những phần đang hiện nằm dưới điểm (cx, cy) của màn, gần trước xa sau: [{ p: chỗ trúng, x: phần đó }]
  const duoi = (cx, cy) => tia(cx, cy).intersectObjects(L.luoi.concat(L.cuon || [], L.gop).filter((x) => x.visible && x.userData.lop !== 3 && !x.userData.trong)).map((x) => {
    const u = x.object.userData; return { p: x.point, x: u.kh ? u.kh.find((q) => x.faceIndex >= q.a && x.faceIndex < q.b && !(D.vatLieu === false && q.vl)) : u.ds[x.instanceId] };
  }).filter((q) => q.x);
  function trung(cx, cy) {
    if (xg) { const q = L.cham && tia(cx, cy).intersectObject(L.cham)[0]; return q ? { may: xg.may[L.cham.userData.ds[q.instanceId].k].ma } : null; }
    const h = duoi(cx, cy).map((q) => q.x).filter((x) => x.nen !== 3 || x.cum);          // đường ống gió không thuộc cụm nào thì chạm xuyên qua
    if (!h.length) return null;
    // Con lăn, giá đỡ lẻ đứng trước cụm một chút thì vẫn lấy cụm ngay sau nó; tấm lưng, khung → chọn đoạn
    const b = h[0], sau = h.slice(1, 4).find((x) => x.cum);
    if (b.cum) return { cum: b.cum }; if (b.vl) return { vl: b.vl }; if (b.nen) return { doan: b.d };
    return sau ? { cum: sau.cum } : { doan: b.d };
  }
  // Nhãn nằm dưới điểm (cx, cy). Nhãn không tự bắt ngón tay (pointer-events: none), nên đặt ngón tay lên nhãn mà kéo, chụm thì vẫn là kéo, chụm vào hình
  function nhanTai(cx, cy) {
    const q = mep(), x = cx - q.left, y = cy - q.top; return [nhX, nhD, Object.values(nhC)].flat().find((n) => n.o && n.el.style.visibility === 'visible' && Math.abs(x - n.o.x) < n.o.w / 2 + 2 && y < n.o.y + 2 && y > n.o.y - n.o.h - 2);
  }

  // ---------- Phóng to, thu nhỏ, kéo ----------
  // Thư viện chỉ lo việc xoay. Phóng và kéo làm ở đây: chỗ của máy nằm dưới ngón tay (hay con trỏ) thì luôn nằm yên dưới đó, nên chụm vào đâu là phóng đúng vào chỗ đó, nhìn nghiêng góc nào cũng vậy.
  // Kéo thì máy quay chạy song song với mặt máy, như đi dọc theo máy: nhìn nghiêng kéo mãi cũng không trôi ra xa máy.
  const GAN_NHAT = 0.28;                                                 // máy quay không tới gần chỗ đang phóng hơn mức này (m)
  // Điểm neo: chỗ của máy nằm dưới điểm (cx, cy) của màn. Không trúng gì thì lấy chỗ của máy (toàn cảnh: của xưởng) gần đó nhất, chụm hơi lệch ra ngoài vẫn phóng vào máy
  function layNeo(cx, cy) {
    const q = xg ? L.cham && tia(cx, cy).intersectObject(L.cham)[0] : duoi(cx, cy)[0]; if (q) return (q.point || q.p).clone();
    const { origin: o, direction: h } = tia(cx, cy).ray, t = ctl.target, k = xg ? 'y' : 'z', b = xg ? xg.bien : [0, may.tong * MM, 0, may.cao * MM, t.z, t.z]; let l = (t[k] - o[k]) / h[k];
    if (!(l > 0) || Math.abs(h[k]) < 0.12) l = t.clone().sub(o).dot(h); return kepHop(o.clone().addScaledVector(h, l), b);
  }
  // Cả máy (toàn cảnh: cả xưởng) vừa khung khi vẫn nhìn theo hướng đang nhìn: tâm nhìn và khoảng cách
  function vuaKhung() {
    const t = ctl.target, h = cam.position.clone().sub(t).normalize(), k = xg ? 'y' : 'z', b = hopNhin(), vt = khung(xg ? goc8(b[0] / MM, b[1] / MM, 0, 1500, b[4] / MM, b[5] / MM) : caMay(h.z < 0), Math.atan2(h.x, h.z), Math.asin(kep(h.y, -1, 1)), D.le || [46, 14, 14, 14], xg ? 1 : 0).vt; let r = (vt[k] - t[k]) / h[k];
    if (!(r > 0) || Math.abs(h[k]) < 0.25) r = vt.clone().sub(new T.Vector3((b[0] + b[1]) / 2, xg ? t.y : may.cao * MM / 2, xg ? (b[4] + b[5]) / 2 : t.z)).dot(h); return { tam: vt.addScaledVector(h, -r), r };
  }
  // o: { A: điểm neo, xa: khoảng cách nhìn xa nhất từ lúc đặt neo }. Khoảng cách tới A nhân s (nhỏ hơn 1 là phóng to), rồi trượt cho A dời đi (dx, dy) trên khung (cả khung rộng 2, cao 2).
  // Hướng nhìn giữ nguyên. Trả về s đã làm được
  const datNeo = (A) => ({ A, xa: cam.position.distanceTo(ctl.target) });
  function quanhNeo(o, s, dx, dy) {
    const A = o.A;
    const P = cam.position, G = ctl.target, [r, u, f] = [[1, 0, 0], [0, 1, 0], [0, 0, -1]].map((v) => new T.Vector3(...v).applyQuaternion(cam.quaternion)), v = A.clone().sub(P), R0 = P.distanceTo(G), k = xg ? 'y' : 'z'; let sau = v.dot(f); if (sau < 0.02) return 1;
    const vua = s > 1 && vuaKhung(); s = s > 1 ? Math.min(s, Math.max(1, Math.min(ctl.maxDistance, vua.r * 1.12) / R0)) : Math.max(s, Math.min(1, Math.max(ctl.minDistance / R0, GAN_NHAT / v.length())));
    [P, G].forEach((x) => x.sub(A).multiplyScalar(s).add(A)); v.multiplyScalar(s); sau *= s;
    if (dx || dy) {
      // w: tia nhìn mới tới A. Mặt trượt là mặt máy (toàn cảnh: mặt sàn); tia nhìn gần như nằm trong mặt đó thì trượt theo mặt màn hình, khỏi vọt đi xa
      const tv = Math.tan(cam.fov * RAD / 2), w = v.clone().divideScalar(sau), c = w[k] / w.length(), l = kep((Math.abs(c) - 0.2) / 0.25, 0, 1), n = f.clone().multiplyScalar(1 - l); n[k] += l * Math.sign(c);
      w.addScaledVector(r, dx * tv * cam.aspect).addScaledVector(u, dy * tv); v.addScaledVector(w, -kep(v.dot(n) / w.dot(n), sau * 0.6, sau * 1.6)); P.add(v); G.add(v);
    }
    // Thu nhỏ tới lúc gần thấy cả máy thì máy tự về giữa khung. Chỉ tính phần thu nhỏ thêm so với o.xa: hai ngón lúc kéo hay xê dịch chút ít, không vì vậy mà hình trôi
    const R1 = P.distanceTo(G); if (R1 > o.xa) { if (vua) { const x = kep((R1 / vua.r - 0.3) / 0.6, 0, 1), e = vua.tam.sub(G).multiplyScalar(1 - Math.pow(R1 / o.xa, -4 * x * x * (3 - 2 * x))); P.add(e); G.add(e); } o.xa = R1; }
    // Tâm xoay đặt ngang chiều sâu của A trên tia giữa khung (hình không đổi), để lát nữa xoay quanh đúng chỗ đang xem
    const l = (A[k] - P[k]) / f[k], g = P.clone().addScaledVector(f, l), b = hopNhin(); if (Math.abs(f[k]) > 0.25 && l > ctl.minDistance && l < ctl.maxDistance && kepHop(g, b).distanceTo(g) < 1e-4) G.copy(g);
    ctl.update(); tuTay = true; ban = true; hen(); return s;
  }
  // Phóng dần cho mắt kịp theo (lăn chuột, nút + và −). ve: vừa phóng vừa đưa điểm neo về giữa khung
  function phongDan(A, k, ve) {
    bay = null; if (!lan || lan.A !== A) lan = Object.assign(datNeo(A), { con: 1, luc: 0 }); lan.con *= k; lan.ve = ve; tuTay = true; if (it) buocPhong(1e9); else hen();
  }
  function buocPhong(t) {
    const b = lan, m = Math.log(b.con) * (1 - Math.exp(-Math.min(50, t - (b.luc || t - 16)) / 65)), xong = Math.abs(Math.log(b.con) - m) < 0.004 || t === 1e9, s = xong ? b.con : Math.exp(m); let dx = 0, dy = 0; b.luc = xong ? 0 : t;
    if (b.ve && s < 1) { cam.updateMatrixWorld(); const v = b.A.clone().project(cam), g = Math.pow(s, 2.5) - 1; dx = v.x * g; dy = v.y * g; }
    const lam = quanhNeo(b, s, dx, dy); b.con = xong || Math.abs(lam / s - 1) > 1e-6 ? 1 : b.con / s;         // chạm mức gần nhất, xa nhất thì dừng luôn
  }
  const giuaTay = () => { const [a, b = a] = [...tay.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: a === b ? 0 : Math.max(24, Math.hypot(a.x - b.x, a.y - b.y)) }; };
  // Đưa hình theo ngón tay, mỗi khung hình một lần: hai ngón báo chỗ mới lần lượt từng ngón, gộp lại mới ra đúng điểm giữa
  function theoTay() {
    if (!nam || !nam.moi) return; const g = giuaTay(), q = mep(); nam.moi = false;
    quanhNeo(nam, g.d && nam.d ? nam.d / g.d : 1, (g.x - nam.x) * 2 / q.width, (nam.y - g.y) * 2 / q.height); Object.assign(nam, g);
  }
  // Hai ngón: chụm để phóng, kéo để trượt, làm cùng lúc được. Một ngón, chuột trái: xoay; lúc nhìn thẳng thì trượt. Chuột phải, chuột giữa hay giữ Shift: trượt. Lăn chuột: phóng vào chỗ con trỏ.
  // Nghe ở document để ngón tay thứ hai đặt trúng nút nằm trên hình (nút: nut) vẫn tính là một ngón của cú chụm
  function ngheTay() {
    const cv = R.domElement; cv.addEventListener('wheel', (e) => {
      e.preventDefault(); if (keo || !e.deltaY) return; const { x, y } = xy(e), m = kep(e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1) * (e.ctrlKey ? 0.012 : 0.0022), -0.7, 0.7);        // ctrlKey: chụm trên bàn di chuột
      const cu = lan && lan.x !== undefined && Math.hypot(x - lan.x, y - lan.y) < 3; phongDan(cu ? lan.A : layNeo(x, y), Math.exp(m)); if (!cu) Object.assign(lan, { x, y });
    }, { passive: false });
    goc.addEventListener('gesturestart', (e) => e.preventDefault());      // iPhone đời cũ: chụm trên hình thì chỉ phóng hình, không phóng cả trang
    if (ngheTay.roi) return; ngheTay.roi = 1;
    const batDau = () => { const g = giuaTay(); bay = lan = null; keo = true; ctl.enabled = false; nam = Object.assign(g, datNeo(layNeo(g.x, g.y))); };
    const nghe = (k, f) => document.addEventListener(k, (e) => { if (R && ctl && goc.parentNode && (may || xg)) f(e); }, true);
    nghe('pointerdown', (e) => {
      if (!goc.parentNode.contains(e.target)) return; const chuot = e.pointerType !== 'touch', nut = !goc.contains(e.target); if (e.isPrimary && (tay.size || !ctl.enabled)) { tay.clear(); nam = null; keo = false; ctl.enabled = true; }
      if (chuot && (nut || !(e.button === 1 || e.button === 2 || (e.button === 0 && (D.thang || e.shiftKey || e.ctrlKey || e.metaKey))))) return;
      tay.set(e.pointerId, Object.assign(xy(e), { nut })); if (tay.size > 2) return;
      // Hai ngón ít khi chạm cùng lúc: ngón thứ nhất vừa làm hình xoay đi một chút thì trả lại
      if (tay.size === 1) dau1 = { t: e.timeStamp, p: cam.position.clone(), g: ctl.target.clone() }; else if (e.timeStamp - dau1.t < 250) { cam.position.copy(dau1.p); ctl.target.copy(dau1.g); ctl.update(); }
      if (tay.size === 2 || ((chuot || D.thang) && !nut)) batDau(); if (chuot) R.domElement.setPointerCapture(e.pointerId);
    });
    nghe('pointermove', (e) => {
      const p = tay.get(e.pointerId), c = R.domElement; if (!p) { if (e.target === c && e.pointerType === 'mouse' && !e.buttons) { const { x, y } = xy(e); c.style.cursor = nhanTai(x, y) ? 'pointer' : ''; } return; }
      Object.assign(p, xy(e)); if (nam) { nam.moi = keo = true; hen(); }
    });
    ['pointerup', 'pointercancel'].forEach((k) => nghe(k, (e) => {
      if (!tay.has(e.pointerId)) return; theoTay(); tay.delete(e.pointerId); const [a] = tay.values(); if (tay.size > 1 || (a && D.thang && !a.nut)) { batDau(); return; }
      nam = null; keo = false; if (!a) ctl.enabled = true;                 // còn một ngón trên hình thì chờ nhấc nốt rồi mới cho xoay, khỏi giật hình
    }));
  }

  // ---------- Máy quay ----------
  // Đặt máy quay vừa khít các điểm ds (mm) khi nhìn từ phương vị az, độ cao el; chừa mép [trên, phải, dưới, trái] điểm ảnh. zt: tâm nhìn (tâm xoay) nằm ở chiều sâu nào của máy
  function khung(ds, az, el, le, san, zt) {
    const h = new T.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)), r = new T.Vector3(Math.cos(az), 0, -Math.sin(az)), u = h.clone().cross(r);
    const tv = Math.tan(cam.fov * RAD / 2), th = tv * cam.aspect, W = goc._w || 800, H = goc._h || 500, t = [tv * (1 - 2 * le[0] / H), th * (1 - 2 * le[1] / W), tv * (1 - 2 * le[2] / H), th * (1 - 2 * le[3] / W)].map((x) => Math.max(0.02, x)), m = [-1e9, -1e9, -1e9, -1e9];
    ds.forEach((q) => { const p = new T.Vector3(q[0], q[1], q[2]).multiplyScalar(MM), x = p.dot(r), y = p.dot(u), s = p.dot(h); [y, x, -y, -x].forEach((v, i) => { m[i] = Math.max(m[i], v + t[i] * s); }); });
    const d = Math.max((m[0] + m[2]) / (t[0] + t[2]), (m[1] + m[3]) / (t[1] + t[3])), giua = (i) => (m[i] - t[i] * d + t[i + 2] * d - m[i + 2]) / 2;
    const vt = r.multiplyScalar(giua(1)).add(u.multiplyScalar(giua(0))).addScaledVector(h, d);
    return { vt, tam: vt.clone().addScaledVector(h, san ? -(vt.y - 0.8) / h.y : -(vt.z - (zt === undefined ? may.tam : zt) * MM) / h.z) };   // tâm nhìn: chỗ tia giữa chạm mặt phẳng tâm sản phẩm (toàn cảnh: mặt ngang cách sàn 0,8 m)
  }
  const goc8 = (x0, x1, y0, y1, z0, z1) => { const o = []; [x0, x1].forEach((x) => [y0, y1].forEach((y) => [z0, z1].forEach((z) => o.push([x, y, z])))); return o; };
  // Toàn cảnh có hai hướng nhìn: ngang (máy nằm ngang trên màn) và dọc (nhìn dọc theo máy, xưởng này ở trên, xưởng đối diện ở dưới).
  // Chọn hướng vừa với khung hình hơn: màn máy tính thường ngang, điện thoại dựng đứng thường dọc. Chọn một máy thì ra đứng ở phía người vận hành của máy đó
  function canhXuong() {
    const x0 = xg.may.find((m) => m.ma === D.chon), x = x0 && !nap.has(x0.khoa) ? Object.assign({}, x0, { nguoc: false, di: 1 }) : x0, k = D.xem !== undefined && xg.khu[D.xem], b = xg.bien, w = b[1] - b[0], h = b[5] - b[4], lech = (a) => Math.abs(Math.log(a / cam.aspect));
    const doc = xg.doc = cam.aspect < 1.05 && lech(h / (w * 0.7)) < lech(w / (h * 0.7)), goc = doc ? (D.doc < 0 ? -90 : 90) : 0; L.san.forEach((e) => e.chu.forEach((c, i) => { c.visible = !!i === doc; }));
    if (x) return khung(goc8(x.x - 900, x.x + x.dai + 900, 0, 2800, x.z - 1900, x.z + 1900), (D.thang ? goc : doc ? goc + (x.nguoc ? 32 : -32) * Math.sign(goc) : (x.nguoc ? 180 : 0) - 24 * x.di * (x.nguoc ? -1 : 1)) * RAD, (D.thang ? 89.9 : doc ? 36 : 30) * RAD, D.le, 1);
    const ds = k ? goc8(k.x0, k.x1, 0, 1500, k.z0, k.z1) : goc8(b[0] / MM, b[1] / MM, 0, 1500, b[4] / MM, b[5] / MM);
    if (D.thang) return khung(ds, goc * RAD, 89.9 * RAD, D.le, 1);
    // Khung hình còn thừa chiều cao thì nhìn từ cao hơn một chút: các máy giãn ra, số đỡ chen nhau
    const nhin = [42, 46, 50, 54, 58, 62].map((el) => khung(ds, (goc - (doc ? 4 * Math.sign(goc) : 9)) * RAD, el * RAD, D.le, 1)), xa = nhin.map((q) => q.vt.distanceTo(q.tam)), gan = Math.min(...xa); return nhin.filter((q, i) => xa[i] < gan * 1.03).pop();
  }
  // Chiều sâu [z0, z1, tâm xoay] của phần đang xem. Phía trước là từ tấm lưng ra tới sản phẩm, phía sau là các trục truyền động
  const chieuSau = (sau) => (sau ? [-(may.khung || Math.min(1400, Math.max(300, may.sau))), 100, -500] : [0, may.tam + 170, may.tam]);
  // Các điểm bao cả máy: chiều cao chung lấy theo đoạn thấp nhất, đoạn nào cao hơn thì tính riêng. Đang bật ống gió thì lấy cả đường ống và quạt
  function caMay(sau) {
    const [z0, z1] = chieuSau(sau), th = D.thang, thap = Math.min(...may.doan.map((d) => d.cao)), za = sau ? z0 : -100, b = goc8(0, may.tong, 0, thap + 50, za, z1); may.doan.forEach((d) => { if (d.cao > thap) b.push(...goc8(d.x0, d.x1, 0, d.cao, za, z1)); });
    Object.values(may.cum).forEach((x) => { if (sau ? x.sau : x.roi) b.push(...goc8(x.x0, x.x1, x.y0, x.y1, x.z0, x.z1)); }); if (D.ong && may.khoGio) may.gio.forEach((q) => b.push(...goc8(...q)));
    const t = L.thuoc && !th ? L.thuoc.position.z + (sau ? -250 : 250) : 0; b.push(...(th ? [[0, D.hinh ? 0 : -520, 0]] : [[0, 0, t], [may.dai, 0, t]])); return b;
  }
  // Soi quạt, ống gió: các quạt đứng sát nhau, ống xả to vắt ngang trước mặt. Góc quen thuộc mà khuất quá thì đi vòng quanh cụm, lấy góc nhìn thấy cụm rõ nhất
  function gocThoang(cu, b, az0, el0, zt) {
    const mat = (h) => { const [x, y, z] = [h[2] - h[1], h[4] - h[3], h[6] - h[5]]; return Math.max(x * y, x * z, y * z); }, ta = may.che.filter((h) => h[0] === cu.id).sort((p, q) => mat(q) - mat(p)).slice(0, 20); if (!ta.length) return [az0, el0];
    const mat0 = (az, el) => { const v = khung(b, az * RAD, el * RAD, D.le || [46, 14, 14, 14], 0, zt).vt; return [v.x / MM, v.y / MM, v.z / MM]; }, giua = ['x', 'y', 'z'].map((k) => (cu[k + 0] + cu[k + 1]) / 2), xa = 1.2 * Math.hypot(...mat0(az0, el0).map((v, i) => v - giua[i]));
    const khac = may.che.filter((h) => h[0] !== cu.id && mat(h) > 2e4 && Math.hypot(...giua.map((v, i) => Math.max(0, h[1 + 2 * i] - v, v - h[2 + 2 * i]))) < xa), nang = ta.map(mat), tong = nang.reduce((p, q) => p + q, 0);
    // Đi từ mắt c tới điểm g thì gặp hộp h ở quãng nào (0 là ngay mắt, 1 là ở g, 2 là không gặp)
    const gap = (c, g, h) => { let a = 0, e = 1; for (let i = 0; i < 3; i++) { const d = g[i] - c[i], p = h[1 + 2 * i] - c[i], q = h[2 + 2 * i] - c[i]; if (Math.abs(d) < 1e-6) { if (p > 0 || q < 0) return 2; } else { a = Math.max(a, Math.min(p / d, q / d)); e = Math.min(e, Math.max(p / d, q / d)); if (a >= e) return 2; } } return a; };
    // Mỗi khối của cụm lấy tâm và bốn điểm quanh tâm trên mặt rộng nhất. Lượt đầu chỉ chấm bằng tâm cho nhanh, các góc khá nhất mới chấm lại bằng cả năm điểm
    const mau5 = ta.map((h) => { const g = [1, 3, 5].map((i) => (h[i] + h[i + 1]) / 2), k = [1, 3, 5].map((i) => (h[i + 1] - h[i]) * 0.34), n = k.indexOf(Math.min(...k)), p = n ? 0 : 1, q = 3 - n - p; return [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]].map(([u, v]) => g.map((w, i) => w + (i === p ? u * k[i] : i === q ? v * k[i] : 0))); });
    const ro = (az, el, n) => { const c = mat0(az, el); return ta.reduce((t, h, i) => t + nang[i] / n * mau5[i].slice(0, n).filter((g) => { const toi = gap(c, g, h) - 0.01; return !khac.some((k) => gap(c, g, k) < toi); }).length, 0) / tong; };
    const quen = ro(az0, el0, 5); if (quen > 0.7) return [az0, el0];
    // Đi vòng xa hay nhìn từ trên cao xuống thì trừ điểm dần, chỉ đổi góc khi hơn hẳn góc quen thuộc
    const thu = []; for (let i = 0; i < 12; i++) [0, 0.04, 0.12].forEach((phat, j) => { const lech = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 30 * may.chieu; phat += Math.abs(lech) / 1500; thu.push({ az: az0 + lech, el: el0 + 18 * j, phat, d: ro(az0 + lech, el0 + 18 * j, 1) - phat }); });
    const tot = thu.sort((p, q) => q.d - p.d).slice(0, 8).map((q) => Object.assign(q, { d: ro(q.az, q.el, 5) - q.phat })).sort((p, q) => q.d - p.d)[0]; return tot.d > quen + 0.05 ? [tot.az, tot.el] : [az0, el0];
  }
  function canh(muot) {
    tuTay = false;
    if (xg) { bayToi(canhXuong(), muot); return; }
    if (!may) return; gon = false;
    const c = D.chon || {}, doc = cam.aspect < 1, th = D.thang, sau = !!D.sau, X = may.tong, day = th && !D.hinh ? -520 : 0; let b, az, el, [z0, z1, zt] = chieuSau(sau);
    const cu = c.cum && may.cum[c.cum];
    if (cu) {
      const x = (cu.x0 + cu.x1) / 2, y = (cu.y0 + cu.y1) / 2, w = Math.max(cu.x1 - cu.x0, 700) * 0.62 + 150, h = Math.max(cu.y1 - cu.y0, 600) * 0.6 + 120; if (cu.sau || cu.gio || cu.roi) { z0 = cu.z0; z1 = cu.z1; zt = (z0 + z1) / 2; }
      b = goc8(x - w, x + w, Math.max(0, y - h), y + h, z0, z1); az = cu.gio ? -28 : -20; el = cu.gio ? 14 : 12;
      // Khung cuộn đứng trước máy thường quay ngang với máy: ra đứng chếch hẳn về phía thoáng, là phía không có đồ đứng rời khác nằm sát bên. Đứng một mình thì nhìn vào mặt trước của khung
      if (cu.roi === 2) {
        const ke = Object.values(may.cum).filter((q) => q.roi === 2 && q !== cu).map((q) => (q.x0 + q.x1) / 2 - x).sort((p, q) => Math.abs(p) - Math.abs(q))[0], k = may.khoi.find((q) => q.cum === cu.id && q.F);
        az = ((ke === undefined ? k && Math.sin(k.F.g) < 0 : ke > 0) ? -43 : 43) * may.chieu;
      }
    }
    else if (c.vl && may.vl[c.vl]) { const [p, q] = may.vl[c.vl].x; b = goc8(p - 100, q + 100, 0, may.cao, z0, z1); az = doc ? -42 : -14; el = 9; }
    else if (c.doan !== undefined) { const d = may.doan[c.doan]; b = goc8(d.x0 - 40, d.x1 + 40, day, d.cao, z0, z1); az = sau ? -11 : -16; el = 9; }
    else if (th && doc) { const r = Math.min(X, 5000); b = may.chieu > 0 ? goc8(-100, r + 100, day, may.cao, z0, z1) : goc8(may.dai - r - 100, may.dai + 100, day, may.cao, z0, z1); }        // điện thoại, nhìn thẳng: 5 m đầu máy, rồi kéo ngang
    else {
      b = caMay(sau); az = -Math.min(60, Math.max(30, 74 - cam.aspect * 20)); el = doc ? 18 : 16;
      if (X < 12000) az = Math.max(az, -34);                                                  // máy ngắn thì không cần nhìn xéo nhiều
    }
    if (th) az = el = 0; az *= may.chieu; if (sau && !(cu && cu.mat)) az = 180 - az;                             // ra sau máy vẫn đứng về phía đầu vào
    if (cu && cu.gio && !th && cu.x1 - cu.x0 < 6000) [az, el] = gocThoang(cu, b, az, el, zt);         // đường ống dài thì cứ nhìn dọc máy như thường
    bayToi(khung(b, az * RAD, el * RAD, D.le || [46, 14, 14, 14], 0, zt), muot);
  }
  function bayToi(k, muot) {
    lan = null; if (!muot || it) { bay = null; cam.position.copy(k.vt); ctl.target.copy(k.tam); ctl.update(); ban = true; hen(); return; }
    // Đi theo cung quanh tâm nhìn: quay sang phía sau máy cũng không xuyên qua hình
    const cau = (v, t) => { const x = v.x - t.x, y = v.y - t.y, z = v.z - t.z, r = Math.hypot(x, y, z) || 1; return [Math.atan2(x, z), Math.asin(y / r), r]; }, a = cau(cam.position, ctl.target), b = cau(k.vt, k.tam);
    a[0] -= 2 * Math.PI * Math.round((a[0] - b[0]) / (2 * Math.PI)); bay = { t: 0, a, b, t0: ctl.target.clone(), t1: k.tam, lau: 700 + 250 * Math.abs(a[0] - b[0]) }; hen();
  }

  // ---------- Vẽ và chuyển động (chậm hơn thật nhiều lần để nhìn kịp; pha tính bằng số sản phẩm) ----------
  function dong() {
    const q = Q(), a = new T.Matrix4(), b = new T.Matrix4();
    L.quay.forEach((x) => {
      x.userData.ds.forEach((e, i) => { const w = may.banh[e.i]; a.makeRotationZ(w.g0 + w.chieu * 2 * Math.PI * pha / w.n).setPosition(w.x, w.y, 0); x.setMatrixAt(i, a.multiply(maTran(e, b))); }); x.instanceMatrix.needsUpdate = true;
    });
    L.cuon.forEach((x) => { x.userData.ds.forEach((e, i) => { e.g = e.q.chieu * pha * may.buoc / e.q.r; x.setMatrixAt(i, maTran(e, b)); }); x.instanceMatrix.needsUpdate = true; });
    L.dai[0].material.map.offset.x = -(pha % 1); if (L.duong) L.duong.material.map.offset.x = -(pha * 1.5 % 1);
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
          if (s.nghieng) b.multiply(a.makeRotationZ(s.nghieng));
          q.v.set(p0[0] + (p1[0] - p0[0]) * t + vy.x * s.noi, p0[1] + (p1[1] - p0[1]) * t + vy.y * s.noi, s.z); b.scale(q.s.set(s.kt[0], s.kt[1], s.kt[2])).setPosition(q.v); luoi.setMatrixAt(i++, b);
        }
      });
      luoi.instanceMatrix.needsUpdate = true;
    });
    if (L.uon) uonMieng();
  }
  // Uốn từng miếng theo đường: lát nào đứng ở chỗ của lát đó trên đường chạy, hướng mặt đổi đều giữa hai điểm của đường
  function uonMieng() {
    const o = L.uon, { position: vt, normal: ph } = o.geometry.attributes, P = vt.array, N = ph.array; let i = 0; if (o.userData.pha === pha) return; o.userData.pha = pha;
    const dinh = (x, y, z, a, b, c) => { P[i] = x; P[i + 1] = y; P[i + 2] = z; N[i] = a; N[i + 1] = b; N[i + 2] = c; i += 3; };
    o.userData.sp.forEach((s) => {
      const f = ((pha - s.lech) % 1 + 1) % 1, [dai, day, rong] = s.kt, q = s.q, tren = s.noi + day / 2, duoi = s.noi - day / 2; let j = 1;
      for (let n = 0; n < s.n; n++) {
        const g = (n + f) * s.buoc; if (g > s.l) { P.fill(0, i, i += 24 * s.lat.length); continue; }          // miếng đã sang đường sau
        while (j < q.length - 1 && q[j][2] < g - dai / 2) j++; let k = j;
        s.lat.forEach(([x, h, nx, nz]) => {
          const v = g + x * dai; while (k < q.length - 1 && q[k][2] < v) k++;
          const a = q[k - 1], b = q[k], t = (v - a[2]) / ((b[2] - a[2]) || 1), X = a[0] + (b[0] - a[0]) * t, Y = a[1] + (b[1] - a[1]) * t, mx = a[3] + (b[3] - a[3]) * t, my = a[4] + (b[4] - a[4]) * t, l = Math.hypot(mx, my) || 1, ux = mx / l, uy = my / l;
          const x1 = X + ux * tren, y1 = Y + uy * tren, x0 = X + ux * duoi, y0 = Y + uy * duoi, z1 = s.z + h * rong, z0 = s.z - h * rong, sx = uy * nx, sy = -ux * nx;
          dinh(x1, y1, z1, ux, uy, 0); dinh(x1, y1, z0, ux, uy, 0); dinh(x0, y0, z1, -ux, -uy, 0); dinh(x0, y0, z0, -ux, -uy, 0);
          dinh(x1, y1, z1, sx, sy, nz); dinh(x0, y0, z1, sx, sy, nz); dinh(x1, y1, z0, sx, sy, -nz); dinh(x0, y0, z0, sx, sy, -nz);
        });
      }
    });
    vt.needsUpdate = ph.needsUpdate = true;
  }
  function ve() { if (!may3) return; theoTam(); if (!xg) dong(); if (bong) { R.shadowMap.needsUpdate = true; bong = false; } R.render(scene, cam); if (ban) datNhan(); ban = false; }
  function hen() { if (!chay && goc && goc.isConnected && !document.hidden) chay = requestAnimationFrame(vong); }
  function vong(t) {
    chay = 0;
    if (!goc || !goc.isConnected || document.hidden) return;      // rời màn thì tự dừng, không tốn pin
    if (bay) {
      bay.t = Math.min(1, bay.t + Math.min(50, t - (bay.luc || t)) / bay.lau); bay.luc = t; const b = bay, e = 1 - Math.pow(1 - b.t, 3), [az, el, r] = b.a.map((v, i) => v + (b.b[i] - v) * e);
      ctl.target.lerpVectors(b.t0, b.t1, e); cam.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(r).add(ctl.target); ctl.update(); ban = true; if (b.t >= 1) bay = null;
    }
    if (lan && lan.con !== 1) buocPhong(t); theoTay();
    const cd = !!D.chay;
    if (ban || (cd && t - cuoi > 30)) { if (cd) pha = (pha + Math.min(100, t - cuoi) / 1000 * 1.6) % 27720; cuoi = t; ve(); }
    if (bay || cd || (lan && lan.con !== 1)) hen();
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
    may: (khoaMay) => nap.get(khoaMay) || null, lui, toi,
    quen(khoaMay) { nap.delete(khoaMay); },
    // Gắn vào ô chứa. d: { ma: khoaMay, chon: { doan | cum | vl | loai }, nhan, vatLieu, thang, chay, toi, khiChon, le, xoay, hinh }; xoay: khung đang bị CSS xoay 90° theo chiều kim đồng hồ;
    // hinh: chỉ còn hình, không nhãn, không thước, không làm mờ; chọn cụm thì máy quay đứng yên. Đổi cỡ khung mà người xem đã tự xoay, phóng thì giữ nguyên chỗ đang nhìn
    // sau: đứng ở phía sau máy; ngoai, ong, cua: hiện khung ngoài, đường ống gió, khung cửa sau; mo: cửa sau đang mở. Bật tắt ống gió chỉ canh lại khi đang xem cả máy và người xem chưa tự xoay
    dat(cho, d) {
      const m = nap.get(d.ma); if (!m) return;
      if (!R) khoiTao();
      const g = JSON.stringify([d.ma, d.chon, !!d.thang, !!d.sau]), dau = khoa !== d.ma || may !== m, doiGoc = gocNhin !== g, doiOng = !D.ong !== !d.ong && !tuTay && !Object.keys(d.chon || {}).length;
      D = d; chonGoi = d.khiChon; xoay90 = !!d.xoay; xg = null;
      if (goc.parentNode !== cho) { if (keo) taoCtl(); cho.appendChild(goc); }
      if (dau) { may = m; dung(); khoa = d.ma; }
      cheDo(); const co = doCo(); to(); gocNhin = g;
      if (dau || (co && !tuTay) || (doiGoc && !d.hinh) || doiOng) canh(!dau && !co);
      ve(); hen();
    },
    // Toàn cảnh. d: { khu, may (xem dungXuong), chon: mã máy, xem: số thứ tự xưởng muốn nhìn gần, nhan, thang: nhìn từ trên, toi, khiChon, le }
    xuong(cho, d) {
      if (!R) khoiTao();
      const k = 'xuong|' + JSON.stringify([d.khu, d.may.map((x) => [x.ma, nap.has(x.khoa) ? x.khoa : '', x.x, x.z, x.dai, !!x.nguoc, x.di]), d.doc < 0]), g = JSON.stringify([d.chon, d.xem, !!d.thang]), dau = khoa !== k, tu = !!xg, doiGoc = gocNhin !== g;
      const m = (a, f, c) => a.reduce((o, x) => Math[f](o, c(x)), f === 'min' ? 1e9 : -1e9), cu = xg && String(xg.bien);
      D = d; chonGoi = d.khiChon; xoay90 = !!d.xoay; may = null; xg = { khu: d.khu, may: d.may }; xg.bien = [m(d.khu, 'min', (x) => x.x0) * MM, m(d.khu, 'max', (x) => x.x1) * MM, 0, 3, m(d.khu, 'min', (x) => x.z0) * MM, m(d.khu, 'max', (x) => x.z1) * MM]; xg.rong = Math.max(xg.bien[1] - xg.bien[0], xg.bien[5] - xg.bien[4]) / MM;
      if (goc.parentNode !== cho) { if (keo) taoCtl(); cho.appendChild(goc); }
      if (dau) { dungXuong(); khoa = k; }
      nhanXuong(); cheDo(); const co = doCo(); toXuong(); gocNhin = g;
      const doiSan = cu !== String(xg.bien); if (doiSan || (co && !tuTay) || (doiGoc && !d.hinh)) canh(tu && !co && !doiSan);     // máy vừa tải xong mà sàn không đổi thì giữ góc nhìn đang xem
      ve(); hen();
    },
    canhLai() { canh(true); },
// Nút + và −. Vừa chạm chọn một cụm, cụm đó còn trong khung thì + phóng vào cụm đó và đưa dần nó về giữa; không thì phóng vào giữa khung
    thu(k) {
      if (!R || !(may || xg)) return; const c = k < 1 && may && D.chon && may.cum[D.chon.cum], v = c && new T.Vector3((c.x0 + c.x1) / 2, (c.y0 + c.y1) / 2, (c.z0 + c.z1) / 2).multiplyScalar(MM), q = mep(); cam.updateMatrixWorld();
      const p = v && v.clone().project(cam), vao = p && Math.abs(p.z) < 1 && Math.max(Math.abs(p.x), Math.abs(p.y)) < 1 ? D.chon.cum : ''; if (!lan || lan.nut !== vao) lan = null;
      phongDan(lan ? lan.A : vao ? v : layNeo(q.left + q.width / 2, q.top + q.height / 2), k, !!vao); lan.nut = vao;
    },
    // Người xem đang đứng phía sau máy (tự xoay ra hay bấm nút đều tính)
    get phiaSau() { return !!cam && !xg && (cam.position.z < 0 || anRoi() === 3); },
    // Đang giữ tay trên hình: app hoãn vẽ lại màn cho tới lần sau
    get dangKeo() { return keo; },
    get soLenh() { return R ? R.info.render.calls : 0; },
    // Cho kiểm thử
    _: { get cam() { return cam; }, get ctl() { return ctl; }, get R() { return R; }, get scene() { return scene; }, get L() { return L; }, get xg() { return xg; }, trung, nhanTai, layNeo }
  };
})();
