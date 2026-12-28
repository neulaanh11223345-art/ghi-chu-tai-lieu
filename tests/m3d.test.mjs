// v1.55 – v1.64.4: kiểm thử phần đọc file mô hình 3D (src/may3d.js) và cách xếp các chuyền trong toàn cảnh. Chạy trong vm, không cần trình duyệt hay three.js.
// File mô hình là file người dùng nhập vào nên phải chịu được mọi thứ sai: báo lỗi rõ hai thứ tiếng, không treo, không vẽ ra số hỏng.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const doc = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const app = doc('../src/app.html'), demo = doc('../src/demo/demo-extra.js');
const ctx = vm.createContext({ matchMedia: () => ({ matches: false }) });
vm.runInContext(doc('../src/may3d.js') + ';globalThis.X3D=X3D;', ctx);
vm.runInContext(demo.slice(demo.indexOf('function moHinhMau()'), demo.indexOf('(function napMau()')) + ';globalThis.chuMau=moHinhMau();', ctx);
const { X3D } = ctx, mau = () => JSON.parse(ctx.chuMau);
const loi = (j) => { try { X3D.doc('', j); return ''; } catch (e) { return e.message; } };
// Đổi một chỗ của máy mẫu rồi đọc, trả về câu báo lỗi ('' là đọc được)
const sua = (f) => { const j = mau(); f(j); return loi(j); };
const NHO = { loai: 'mo-hinh-3d', phienBan: 1, chuyen: 'TEST', ten: ['TEST', 'TEST'], dai: 1000, cao: 1000, buoc: 100, doan: [{ x0: 0, x1: 1000, cao: 1000, ngan: ['a', 'b'], ten: ['a', 'b'] }], khoi: [] };
const nho = (them) => loi(Object.assign(JSON.parse(JSON.stringify(NHO)), them));

test('mô hình 3D: đọc máy mẫu ra đủ đoạn, cụm, vật liệu; mọi khối và đường đi đều là số thật', () => {
  const m = X3D.doc('TEST-1', mau());
  assert.equal(X3D.may('TEST-1'), m); X3D.quen('TEST-1'); assert.equal(X3D.may('TEST-1'), null);
  assert.equal(m.doan.length, 4); assert.equal(Object.keys(m.vl).join(), 'mang,giay'); assert.equal(m.dai, 9600);
  const dem = { khoi: 150, cuon: 3, mem: 4, sp: 2, kep: 1, banh: 3, ong: 1, tem: 4, net: 3 };
  Object.keys(dem).forEach((k) => assert.ok(m[k].length >= dem[k], k + ': ' + m[k].length));
  ['khoi', 'cuon'].forEach((k) => m[k].forEach((b, i) => ['x', 'y', 'z', 'sx', 'sy', 'sz'].forEach((f) => assert.ok(Number.isFinite(b[f]), `${k}[${i}].${f} = ${b[f]}`))));
  assert.ok(m.khoi.some((b) => b.h === 'hop') && m.khoi.some((b) => /^tru\d+$/.test(b.h)) && m.khoi.some((b) => /^trt\d+$/.test(b.h)) && m.khoi.some((b) => b.trong) && m.khoi.some((b) => b.i !== undefined) && m.luoi.size >= 3); assert.ok(m.ngoai >= 12, 'có khung ngoài');
  m.mem.concat(m.sp, m.kep).forEach((d) => d.p.forEach((q) => assert.ok(q.every(Number.isFinite), 'điểm hỏng ' + q)));
  // Mỗi cụm có chỗ đứng thật trên máy (để đặt nhãn và đưa máy quay tới)
  Object.values(m.cum).forEach((c) => { assert.ok(c.x1 > c.x0 && c.y1 > c.y0 && c.x0 > (c.gio ? -2500 : -500) && c.x1 < m.tong + 500, c.id + ' ' + [c.x0, c.x1, c.y0, c.y1]); assert.ok(c.d >= 0 && c.d < 4); assert.ok(X3D.LOAI[c.loai]); });
});

test('mô hình 3D: không phải file mô hình, file của bản app mới hơn thì báo rõ hai thứ tiếng', () => {
  [null, undefined, 5, 'x', [], {}, { loai: 'khac' }, { loai: ['mo-hinh-3d'] }].forEach((j) => assert.match(loi(j), /^Đây không phải file mô hình 3D · 不是3D模型文件$/));
  assert.match(sua((j) => { j.phienBan = 5; }), /cần bản app mới hơn · /); assert.match(sua((j) => { delete j.phienBan; }), /cần bản app mới hơn/);
});

test('mô hình 3D: số hỏng, thiếu phần, quá lớn đều bị chặn, câu báo lỗi chỉ đúng chỗ', () => {
  [undefined, null, '9600', NaN, Infinity, -5, 0, 1e9].forEach((v) => assert.match(sua((j) => { j.dai = v; }), /hỏng ở dai · /, 'dai = ' + v));
  assert.match(sua((j) => { j.cao = '2000'; }), /hỏng ở cao/); assert.match(sua((j) => { j.buoc = 0; }), /hỏng ở buoc/); assert.match(sua((j) => { j.tong = 100; }), /hỏng ở tong/);
  assert.match(sua((j) => { j.doan = []; }), /hỏng ở doan/); assert.match(sua((j) => { j.doan = null; }), /hỏng ở doan/); assert.match(sua((j) => { j.doan[1] = null; }), /hỏng ở doan 2/); assert.match(sua((j) => { j.doan[2].x1 = j.doan[2].x0; }), /hỏng ở doan 3/);
  assert.match(sua((j) => { j.vl.mang.mau = 'red'; }), /hỏng ở vl mang/); assert.match(sua((j) => { j.vl.mang.mau = '#fff;background:url(x)'; }), /hỏng ở vl mang/); assert.match(sua((j) => { j.vl.mang.x = [0, 'x']; }), /hỏng ở vl mang/);
  assert.match(sua((j) => { j.vl = JSON.parse('{"__proto__":{"ten":"x","mau":"#ffffff"}}'); }), /hỏng ở vl __proto__/);
  assert.match(sua((j) => { j.cum[1].id = j.cum[0].id; }), /hỏng ở cum 2/); assert.match(sua((j) => { j.cum[0].id = '"><b>'; }), /hỏng ở cum 1/); assert.match(sua((j) => { j.cum[0].id = ['xa1']; }), /hỏng ở cum 1/);
  assert.match(sua((j) => { j.khoi = {}; }), /hỏng ở khoi/); assert.match(nho({ khoi: Array(60001).fill(['nen', 1]) }), /hỏng ở khoi/);
});

test('mô hình 3D: khối sai báo đúng số thứ tự; tên lệnh, tên màu lạ không lọt', () => {
  const kh = (...k) => nho({ khoi: [['h', 0, 10, 0, 10, 0, 10, 'thep'], ...k] });
  assert.equal(kh(), '');
  [['x'], ['constructor'], ['__proto__'], ['toString'], [], null, 5, 'h', {}, ['h'], ['h', 0, 10, 0, 10, 0, 10], ['h', 0, 10, 0, 10, 0, NaN, 'thep'], ['h', 0, 10, 0, 10, 0, 1e9, 'thep'], ['h', '0', 10, 0, 10, 0, 10, 'thep'],
    ['h', 0, 10, 0, 10, 0, 10, 'constructor'], ['h', 0, 10, 0, 10, 0, 10, '__proto__'], ['h', 0, 10, 0, 10, 0, 10, 'red'], ['h', 0, 10, 0, 10, 0, 10, { a: 1 }], ['cum', 'khongco'], ['cum', '__proto__'],
    ['t', 0, 0, 0, 10, 'x', 'thep'], ['o', 0, 0, 0, null, 5, 5, 'thep'], ['g', 0, 0, 0, 10, 5, 5, 'x', 'thep'], ['c', 0, 0, 100, 50, 'thep', 1], ['d', [], 50, 'thep'], ['d', [[0, 0, 0]], 50, 'thep'], ['d', [[0, 0, 0], 5], 50, 'thep'], ['d', 'abc', 50, 'thep'],
    ['s', [[0, 0, 0], [100, 0, 0]], 0, [1, 1, 1], 'thep'], ['s', [[0, 0, 0], [100, 0, 0]], 50, 5, 'thep'], ['q', 0, 0, 1, 0, null, []], ['q', 0, 0, 1, 2, null, [['z']]], ['q', 0, 0, 1, 2, ['khongco', 0], [['t', 0, 0, 0, 10, 5, 'thep']]]
  ].forEach((k) => assert.match(kh(k), /hỏng ở khối 2 · 模型文件有误：第2块/, JSON.stringify(k)));
  // Bước chạy nhỏ xíu trên đường rất dài: không được sinh ra hàng triệu miếng làm treo máy
  assert.match(kh(['s', [[0, 0, 0], [9e5, 0, 0]], 1, [1, 1, 1], 'thep']), /hỏng ở khối 2/);
  assert.match(nho({ khoi: Array(1900).fill(['d', Array(100).fill([0, 0, 0]).map((q, i) => [i * 10, 0, 0]), 50, 'thep']) }), /hỏng ở khối 180\d/);
});

test('mô hình 3D: chữ trong file giữ nguyên là chữ, cắt bớt nếu quá dài; phần tuỳ chọn thiếu vẫn đọc được', () => {
  const m = X3D.doc('', Object.assign(JSON.parse(JSON.stringify(NHO)), { ten: '<img src=x onerror=alert(1)>', thongSo: [[['a', 'b'], 5, ['mm', 'mm'], 1], 'x', [null, null]], ghiChu: ['x'.repeat(5000)] }));
  assert.equal(m.ten[0], '<img src=x onerror=alert(1)>'); assert.equal(m.ten[1], ''); assert.equal(m.thongSo.length, 2); assert.equal(m.thongSo[0][1], '5'); assert.equal(m.ghiChu[0][0].length, 1200);
  assert.equal(m.tong, 1000); assert.equal(m.tam, 250); assert.equal(Object.keys(m.cum).length, 0);
  // Chữ của file ra màn phải qua esc hoặc textContent: khối mã màn 3D không được nối thẳng ten/ngan/ma vào HTML
  const ma = app.slice(app.indexOf('// ============ v1.55 Mô hình 3D của các chuyền'), app.indexOf('// ============ Khởi động ============'));
  assert.deepEqual(ma.match(/\$\{[a-z]+\.(ten|ngan|ma|cuon|viec|chuyen)(\[\d\])?\}/g), null);
});

test('mô hình 3D: xếp các chuyền theo xưởng, không chồng nhau, chuyền chưa rõ xưởng nằm sau cùng', () => {
  const c2 = vm.createContext({ X3D });
  vm.runInContext(app.slice(app.indexOf('const m3dHai = '), app.indexOf('const m3dTx = ')) + app.slice(app.indexOf('function m3dXuong(ds)'), app.indexOf('// Đọc file mô hình: bản đã giữ trên máy')) + ';globalThis.F={m3dXuong,m3dXep};', c2);
  const ds = Array.from({ length: 16 }, (_, i) => ({ ma: 'TEST' + String(i + 1).padStart(2, '0'), so: String(i + 1), xu: i > 13 ? '' : 'TEST Xưởng ' + (i % 2 + 1) + ' · ' + (i % 2 + 1) + '#车间', tt: null, m: i === 3 ? { tong: 31000, sau: 0, truoc: 0 } : null, tl: i === 3 ? { id: 'T4' } : null }));
  const xs = c2.F.m3dXuong(ds);
  assert.equal(xs.map((g) => g.ten[0] + ':' + g.ds.length).join(), 'TEST Xưởng 1:7,TEST Xưởng 2:7,Chưa rõ xưởng:2'); assert.equal(xs[1].ten[1], '2#车间');
  [false, true].forEach((doc) => {
    const { khu, may } = c2.F.m3dXep(xs, doc); assert.equal(khu.length, 3); assert.equal(may.length, 16);
    may.forEach((a, i) => {
      assert.ok(khu.some((k) => a.x >= k.x0 && a.x + a.dai <= k.x1 && a.z - 700 >= k.z0 && a.z + 1400 <= k.z1), a.ma + ' nằm trong sàn xưởng');
      may.slice(i + 1).forEach((b) => assert.ok(a.x + a.dai < b.x || b.x + b.dai < a.x || Math.abs(a.z - b.z) >= 2700, a.ma + ' chồng ' + b.ma));
    });
    khu.forEach((a, i) => khu.slice(i + 1).forEach((b) => assert.ok(a.x1 <= b.x0 || b.x1 <= a.x0 || a.z1 <= b.z0 || b.z1 <= a.z0, 'sàn chồng nhau')));
    assert.equal(may.find((x) => x.ma === 'TEST04').dai, 31000); assert.equal(may.find((x) => x.ma === 'TEST04').khoa, 'T4'); assert.equal(may.find((x) => x.ma === 'TEST01').khoa, '');
  });
  assert.equal(c2.F.m3dXep(c2.F.m3dXuong(ds.slice(0, 1)), false).may.length, 1);
});

// ---- v1.56: phần dựng tới từng chi tiết (phienBan 2) ----
const HAI = { phienBan: 2, son: { ghi1: ['#8C949A', 0.45, 0.3] }, hinh: { tam: { v: [[0, 0], [100, 0], [100, 50, 10], [0, 50]], lo: [[[20, 25, 10]], [[60, 25, 40, 8, 0]]] } }, nhan: { n1: { kt: [40, 20], ve: [['o', 0, 0, 40, 20, 'trang', 2], ['chu', 20, 10, 8, '<b>TEST</b>', 'den']] } },
  mau: { a: [['t', 10, 0, 0, 5, 8, 'thep'], ['p', 'tam', 0, 0, 5, 8, 0, 'ghi1']], b: [['i', 'a', 100, 0, 90, 20], ['l', 0, 0, [[0, 30], [10, 30], [10, 12], [40, 12]], 'nhom'], ['m', [[0, 0, 0], [50, 0, 20], [50, 80, 20]], 6, 'den'], ['n', 'n1', 0, 30, 12]] } };
const hai = (them) => Object.assign(JSON.parse(JSON.stringify(NHO)), JSON.parse(JSON.stringify(HAI)), them);

test('mô hình 3D: bộ chi tiết lồng nhau đặt đúng chỗ, đúng góc; tấm cắt, chi tiết tiện dùng chung hình', () => {
  const m = X3D.doc('', hai({ khoi: [['i', 'b', 500, 300, 90, 10], ['i', 'b', 700, 300]] })), gan = (a, b, t) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-6, `${t}: ${a} khác ${b}`));
  assert.equal(m.khoi.length, 6); assert.equal(m.luoi.size, 2, 'mỗi hình một lưới, đặt bao nhiêu chỗ cũng vậy');
  // b xoay 90° tại (500, 300): a nằm ở (500, 400), xoay tiếp thành 180°, nên trụ lệch 10 mm sang trái; z cộng dồn 10 + 20
  const [tr, tam, tien] = m.khoi; gan([tr.x, tr.y, tr.z], [490, 400, 32.5], 'trụ'); gan([tam.x, tam.y, tam.z, tam.g], [500, 400, 35, Math.PI], 'tấm'); gan([tien.x, tien.y, tien.z, tien.day], [500, 300, 10, 40], 'tiện');
  gan(m.ong[0].p[1], [500, 350, 30], 'ống'); gan([m.tem[0].x, m.tem[0].y, m.tem[0].z, m.tem[0].g], [470, 300, 22, Math.PI / 2], 'nhãn');
  const { vg } = m.luoi.get(tam.h); assert.equal(vg.length, 3); vg.forEach((q) => q.forEach((p) => assert.ok(p.every(Number.isFinite))));
});

test('mô hình 3D: phần của phienBan 2 ghi sai đều bị chặn, mẫu gọi chính nó không treo', () => {
  const k2 = (them, ...k) => loi(hai(Object.assign({ khoi: k.length ? k : [['i', 'b', 500, 300]] }, them)));
  assert.equal(k2({}), '');
  [['son', { a: ['red', 0, 0] }], ['son', { a: ['#ffffff', 2, 0] }], ['son', JSON.parse('{"__proto__":["#ffffff",0,0]}')], ['mau', { a: 5 }], ['hinh', { a: { v: [[0, 0], [1, 1]] } }], ['hinh', { a: { v: [[0, 0], [100, 0], [100, 'x']] } }], ['hinh', { a: { v: [[0, 0, -5]] } }], ['hinh', { a: { v: [[0, 0], [100, 0], [0, 50]], lo: [[5]] } }],
    ['nhan', { a: { kt: [0, 5], ve: [] } }], ['nhan', { a: { kt: [5, 5], ve: [['constructor', 1]] } }], ['nhan', { a: { kt: [5, 5], ve: [['o', 0, 0, 5, 5, 'url(x)']] } }], ['nhan', { a: { kt: [5, 5], ve: [['chu', 0, 0, 5, { a: 1 }, 'den']] } }]
  ].forEach(([ten, v]) => assert.match(k2({ [ten]: v }, ['nen', 0]), new RegExp('hỏng ở ' + ten), ten + ' ' + JSON.stringify(v)));
  [['i', 'khongco', 0, 0], ['i', '__proto__', 0, 0], ['i', 'b', 0, NaN], ['p', 'khongco', 0, 0, 0, 5, 0, 'thep'], ['p', 'tam', 0, 0, 5, 5, 0, 'thep'], ['p', 'tam', 0, 0, 5, 0, 0, 'thep'], ['l', 0, 0, [[0, 5]], 'thep'], ['l', 0, 0, [[0, 0], [5, 0]], 'thep'], ['l', 0, 0, [[0, -5], [5, 5]], 'thep'], ['m', [[0, 0, 0]], 5, 'den'], ['m', [[0, 0, 0], [1, 1, 1]], 0, 'den'], ['n', 'khongco', 0, 0, 0],
    ['c', 0, 0, 100, [0], 'thep', 1], ['d', [[0, 0, 0], [100, 0, 0]], [0, 50], 'thep', { xoan: [0] }], ['q', 0, 0, 1, 2, null, [['m', [[0, 0, 0], [1, 1, 1]], 5, 'den']]]
  ].forEach((k) => assert.match(k2({}, ['nen', 0], k), /hỏng ở khối 2/, JSON.stringify(k)));
  const vong = hai({ khoi: [['i', 'x', 0, 0]] }); vong.mau.x = [['i', 'y', 0, 0]]; vong.mau.y = [['i', 'x', 0, 0]]; assert.match(loi(vong), /hỏng ở khối 1 \(mẫu x › y/);
  // Mẫu lồng nhau nhân lên rất nhanh: phải dừng ở giới hạn chứ không chạy mãi
  const no = hai({ khoi: Array(200).fill(['i', 'c', 0, 0]) }); no.mau.c = Array(40).fill(['i', 'd', 0, 0]); no.mau.d = Array(40).fill(['t', 0, 0, 0, 5, 5, 'thep']); assert.match(loi(no), /hỏng ở khối 38 /);
});

test('mô hình 3D: khung ngoài để riêng, dải vặn, máy chạy phải sang trái', () => {
  const m = X3D.doc('', hai({ cum: [{ id: 'c1', loai: 'cat', ngan: ['a', 'b'], ten: ['a', 'b'] }], khoi: [['cum', 'c1'], ['h', 100, 200, 0, 50, 0, 50, 'thep'], ['nen', 2], ['h', 0, 1000, 0, 900, 700, 750, 'nhom'], ['nen', 0], ['d', [[100, 500, 0], [600, 500, 0]], [200, 260], 'vang', { xoan: [0, 90] }]] }));
  assert.equal(m.ngoai, 1); assert.equal(m.khoi[1].lop, 3); assert.equal(m.cum.c1.z1, 260, 'khung ngoài không tính vào chỗ đứng của cụm'); assert.equal(m.mem[0].p.length, 25); assert.ok(Math.abs(m.mem[0].xoan[1] - Math.PI / 2) < 1e-9);
  assert.equal(m.chieu, 1); const j = JSON.parse(JSON.stringify(NHO)); j.chieu = -1; j.doan = [{ x0: 600, x1: 1000, cao: 900, ngan: ['a', 'b'], ten: ['a', 'b'] }, { x0: 0, x1: 600, cao: 900, ngan: ['a', 'b'], ten: ['a', 'b'] }]; j.khoi = [['h', 700, 800, 0, 50, 0, 50, 'thep'], ['h', 100, 200, 0, 50, 0, 50, 'thep']];
  const n = X3D.doc('', j); assert.equal(n.chieu, -1); assert.equal(n.khoi.map((b) => b.d).join(), '0,1'); assert.match(loi(Object.assign({}, j, { chieu: 2 })), /hỏng ở chieu/); assert.match(loi(Object.assign({}, j, { chieu: '-1' })), /hỏng ở chieu/);
});

// ---- v1.57: miếng nổi và bộ quay quanh trục đứng (phienBan 3) ----
const CUM1 = [{ id: 'c1', loai: 'cat', ngan: ['a', 'b'], ten: ['a', 'b'] }], ba = (khoi, them) => Object.assign(hai({ phienBan: 3, cum: CUM1, khoi }), them);
const dtVong = (q) => q.reduce((s, a, i) => { const b = q[(i + 1) % q.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2, gan6 = (a, b, t) => assert.ok(a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 1e-6), `${t}: ${a} khác ${b}`);

test('mô hình 3D: miếng nổi đọc đúng chỗ, tự xếp chiều viền, có lỗ, đặt được trong mẫu', () => {
  // Viền ghi theo các bước đi. Miếng 1 ghi thuận kim đồng hồ, miếng 2 có lỗ ghi cùng chiều với viền ngoài: đọc xong viền ngoài luôn ngược kim, lỗ thuận kim
  const m = X3D.doc('', ba([['cum', 'c1'], ['e', 'ghi1', 10, 40, [[100, 200, 0, 50, 120, 0, 0, -50], [[300, 200, 20, 0, 0, 20, -20, 0], [305, 205, 10, 0, 0, 10, -10, 0]]]]])), [a, b] = m.net;
  assert.equal(m.net.length, 2); assert.equal(m.khoi.length, 0); assert.ok(dtVong(a.vg[0]) > 0); assert.equal(dtVong(a.vg[0]), 6000); assert.equal(b.vg.length, 2); assert.equal(dtVong(b.vg[0]), 400); assert.equal(dtVong(b.vg[1]), -100);
  assert.deepEqual([a.z0, a.z1, a.w, a.h, a.lop, a.d, a.cum], [10, 40, 120, 50, 0, 0, 'c1']); assert.equal(b.lop, 1, 'miếng nhỏ (dày 30 mm) thuộc lớp vừa'); const c = m.cum.c1; assert.deepEqual([c.x0, c.x1, c.y0, c.y1, c.z1], [100, 320, 200, 250, 40]);
  // Trong mẫu: xoay và dời cùng mẫu
  const j = ba([['i', 'x', 500, 300, 90, 7]]); j.mau.x = [['e', 'thep', 0, 5, [[0, 0, 30, 0, 0, 10, -30, 0]]]]; const e = X3D.doc('', j).net[0]; gan6([].concat(...e.vg[0]), [500, 300, 500, 330, 490, 330, 490, 300], 'miếng trong mẫu'); assert.deepEqual([e.z0, e.z1], [7, 12]);
  // Khung ngoài cũng dùng được miếng nổi: để riêng, không tính vào chỗ đứng của cụm
  const n = X3D.doc('', ba([['cum', 'c1'], ['h', 0, 100, 0, 100, 0, 50, 'thep'], ['nen', 2], ['e', 'thep', 600, 640, [[0, 0, 900, 0, 0, 900]]]])); assert.equal(n.net[0].lop, 3); assert.equal(n.ngoai, 1); assert.equal(n.cum.c1.z1, 50);
});

test('mô hình 3D: miếng nổi ghi sai, quá dài, quá nhiều đều bị chặn', () => {
  const o = [0, 0, 100, 0, 0, 50, -100, 0], k = (b) => loi(ba([['nen', 0], b])); assert.equal(k(['e', 'thep', 0, 5, [o]]), '');
  [['e'], ['e', 'mauLa', 0, 5, [o]], ['e', 'thep', 5, 5, [o]], ['e', 'thep', 5, 0, [o]], ['e', 'thep', 0, 'x', [o]], ['e', 'thep', 0, 5], ['e', 'thep', 0, 5, 'abc'], ['e', 'thep', 0, 5, [5]], ['e', 'thep', 0, 5, [null]], ['e', 'thep', 0, 5, [[]]], ['e', 'thep', 0, 5, [[0, 0, 9, 0]]], ['e', 'thep', 0, 5, [[0, 0, 9, 0, 9]]],
    ['e', 'thep', 0, 5, [[0, 0, 9, 0, 9, NaN]]], ['e', 'thep', 0, 5, [[0, 0, 9, 0, '9', 9]]], ['e', 'thep', 0, 5, [[o, [1, 2]]]], ['e', 'thep', 0, 5, [[o, 'x']]], ['e', 'thep', 0, 5, [Array(4002).fill(1)]], ['q', 0, 0, 1, 2, null, [['e', 'thep', 0, 5, [o]]]]
  ].forEach((b) => assert.match(k(b), /hỏng ở khối 2 · /, JSON.stringify(b).slice(0, 90)));
  const dai = [0, 0].concat(...Array.from({ length: 1999 }, (_, i) => [Math.cos(i), Math.sin(i)])); assert.match(loi(ba(Array(400).fill(['e', 'thep', 0, 5, [dai]]))), /hỏng ở khối 301 /); assert.match(loi(ba(Array(130).fill(['e', 'thep', 0, 5, Array(1000).fill([0, 0, 9, 0, 0, 9])]))), /hỏng ở khối 121 /);
});

test('mô hình 3D: bộ quay quanh trục đứng đặt đúng chỗ, đúng đoạn, đúng khoảng của cụm', () => {
  // Quay 90° quanh trục đứng qua (600, −400): x trong bộ chạy ra phía sau máy, z trong bộ chạy dọc máy
  const doan = [{ x0: 0, x1: 650, cao: 1000, ngan: ['a', 'b'], ten: ['a', 'b'] }, { x0: 650, x1: 1000, cao: 1000, ngan: ['a', 'b'], ten: ['a', 'b'] }], vl = { giay: { ten: ['a', 'b'], mau: '#ffffff' } };
  const bo = [['h', 0, 200, 0, 300, 0, 100, 'thep'], ['e', 'thep', 100, 120, [[0, 0, 200, 0, 0, 300]]], ['c', 100, 150, 120, [100, 180], 'giay', 0], ['d', [[0, 10, 0], [200, 10, 0]], [0, 60], 'giay', { vl: 'giay' }], ['i', 'a', 50, 50], ['m', [[0, 0, 0], [50, 0, 20]], 6, 'den'], ['n', 'n1', 60, 60, 101]];
  const m = X3D.doc('', ba([['cum', 'c1'], ['y', 600, -400, 90, bo], ['h', 0, 10, 0, 10, 0, 10, 'thep']], { doan, vl })), c = m.cum.c1, F = { g: Math.PI / 2, x: 600, z: -400 };
  [m.khoi[0], m.net[0], m.cuon[0], m.mem[0], m.khoi[1], m.ong[0], m.tem[0]].forEach((b, i) => assert.deepEqual(JSON.parse(JSON.stringify(b.F)), F, 'phần ' + i + ' đi theo bộ')); assert.equal(m.khoi[m.khoi.length - 1].F, undefined, 'hết bộ thì thôi quay');
  // Hộp trong bộ: x 0…200 → z −400…−600; z 0…100 → x 600…700. Cuộn z tới 180 → x tới 780. Khối cuối cùng ở gốc máy kéo khoảng của cụm về x = 0
  gan6([c.x0, c.x1, c.y0, c.y1, c.z1], [0, 780, -3, 300, 10], 'khoảng của cụm'); assert.equal(m.sau, 600, 'máy lùi ra sau tấm lưng 600 mm'); assert.equal(m.net[0].d, 1, 'miếng ở x = 720 thuộc đoạn 2'); assert.equal(m.khoi[0].d, 1);
  // Bộ quay nửa vòng hoặc góc lệch vẫn là số thật; đổi cụm, đổi khung ngay trong bộ cũng được
  const n = X3D.doc('', ba([['y', 500, 0, 180, [['cum', 'c1'], ['h', 0, 100, 0, 50, 0, 40, 'thep'], ['nen', 1], ['h', 0, 100, 0, 50, 0, 40, 'thep'], ['nen', 0]]]])); gan6([n.cum.c1.x0, n.cum.c1.x1, n.cum.c1.z1], [400, 500, 0], 'nửa vòng'); assert.equal(n.khoi[1].nen, 1);
});

test('mô hình 3D: bộ quay quanh trục đứng ghi sai bị chặn, không lồng nhau, không chứa phần chạy', () => {
  const k = (...b) => loi(ba([['nen', 0], ['y', ...b]])), h = ['h', 0, 10, 0, 10, 0, 10, 'thep']; assert.equal(k(0, 0, 45, [h]), ''); assert.equal(k(0, 0, 45, []), '');
  [[], [0, 0, 45], [0, 0, 'x', [h]], [0, NaN, 0, [h]], [0, 0, 45, 'h'], [0, 0, 45, [5]], [0, 0, 45, [['x']]], [0, 0, 45, [['constructor']]], [0, 0, 45, [['y', 0, 0, 0, [h]]]], [0, 0, 45, [['q', 0, 0, 1, 2, null, [['t', 0, 0, 0, 10, 5, 'thep']]]]], [0, 0, 45, [['s', [[0, 0, 0], [100, 0, 0]], 50, [1, 1, 1], 'thep']]], [0, 0, 45, [['h', 0, 10, 0, 10, 0, 10, 'red']]]
  ].forEach((b) => assert.match(k(...b), /hỏng ở khối 2 · /, JSON.stringify(b)));
});

test('mô hình 3D: đọc file vị trí máy; xếp hai xưởng đối diện đúng thứ tự, đúng đầu dãy, đúng chiều chạy', () => {
  const c2 = vm.createContext({ X3D }), khuc = (a, b) => { const i = app.indexOf(a), k = app.indexOf(b, i); assert.ok(i > 0 && k > i, a); return app.slice(i, k); };
  const dong = (a) => app.split('\n').find((x) => x.startsWith(a)) + '\n';
  vm.runInContext(dong('const maCmms = ') + dong('const m3dMbTen = ') + khuc('const m3dHai = ', 'const m3dTx = ') + khuc('function m3dMbDoc', '\n}\n') + '\n}\n' + khuc('function m3dXuong(ds)', '// Đọc file mô hình: bản đã giữ trên máy') + ';globalThis.F={m3dMbDoc,m3dMbTen,m3dXuong,m3dXep};', c2);
  const F = c2.F, mb = (them) => F.m3dMbDoc(Object.assign({ loai: 'mat-bang-3d', phienBan: 1, xuong: [{ ten: ['TEST A', 'TEST 甲'], may: ['T3', 'T1', 'T2'] }, { ten: ['TEST B', 'TEST 乙'], may: ['T6', 'T4', 'T5'] }], dauDay: 'xa', dauGiua: 'vao' }, them));
  [null, 5, [], {}, { loai: 'mo-hinh-3d' }].forEach((j) => assert.throws(() => F.m3dMbDoc(j)));
  assert.throws(() => mb({ phienBan: 2 })); assert.throws(() => mb({ xuong: [] })); assert.throws(() => mb({ xuong: [{ ten: ['A'], may: ['T1', 'T1'] }] }), /File vị trí máy hỏng · /); assert.throws(() => mb({ xuong: [{ ten: ['A'], may: [{}] }] }));
  // Gắn chỗ đứng vào từng máy như m3dDs của app làm: [tên xưởng, thứ tự xưởng, thứ tự máy]
  const xep = (b, sau) => F.m3dXep(F.m3dXuong(['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'].map((ma, i) => { const k = b.xuong.findIndex((g) => g.may.includes(ma)), cho = k < 0 ? null : [F.m3dMbTen(b.xuong[k]), k, b.xuong[k].may.indexOf(ma)]; return { ma, so: String(i + 1), xu: cho ? cho[0] : '', cho, tt: null, m: (sau || {})[ma] ? Object.assign({ tong: 30000, chieu: 1, sau: 0, truoc: 0 }, sau[ma]) : null, tl: { id: ma } }; })), b), z = (r, ma) => r.may.find((x) => x.ma === ma);
  const a = xep(mb({}));
  assert.ok(z(a, 'T3').z < z(a, 'T1').z && z(a, 'T1').z < z(a, 'T2').z, 'máy đầu dãy ở phía xa'); assert.ok(z(a, 'T6').z < z(a, 'T4').z && z(a, 'T4').z < z(a, 'T5').z); assert.ok(z(a, 'T3').x + z(a, 'T3').dai < z(a, 'T6').x, 'xưởng thứ nhất bên trái, xưởng thứ hai bên phải');
  assert.equal(z(a, 'T3').di, -z(a, 'T6').di, 'hai xưởng quay mặt vào nhau'); assert.ok(a.may.some((x) => x.ma === 'T7'), 'máy chưa khai vị trí vẫn có mặt');
  const g = xep(mb({ dauDay: 'gan' })); assert.ok(z(g, 'T3').z > z(g, 'T1').z && z(g, 'T1').z > z(g, 'T2').z); const d = xep(mb({ doiBen: true })); assert.ok(z(d, 'T3').x > z(d, 'T6').x); const r = xep(mb({ dauGiua: 'ra' })); assert.equal(z(r, 'T3').di, -z(a, 'T3').di);
  [a, g, d, r].forEach((k) => k.may.forEach((x, i) => k.may.slice(i + 1).forEach((y) => assert.ok(x.x + x.dai < y.x || y.x + y.dai < x.x || Math.abs(x.z - y.z) >= 2700, x.ma + ' chồng ' + y.ma))));
  // Máy có khung đứng phía sau hay phía trước: hàng máy giãn ra cho đủ chỗ ở đúng phía đó của đúng máy đó, vẫn nằm trong sàn; máy khác đứng cách như cũ
  const SAU = { T3: { sau: 3400, truoc: 800 }, T1: { sau: 2600, truoc: 3900, chieu: -1 }, T4: { sau: 3000, truoc: 3300 }, T5: { sau: 900, truoc: 1500 }, T6: { sau: 0, truoc: 2600, chieu: -1 } };
  [{}, { dauDay: 'gan' }, { dauGiua: 'ra' }, { dauDay: 'gan', dauGiua: 'ra', doiBen: true }].forEach((b) => {
    const k = xep(mb(b), SAU), cho = (x) => { const s = X3D.lui(SAU[x.ma]), t = X3D.toi(SAU[x.ma]); return [x.z - 1350 - (x.nguoc ? t : s), x.z + 1350 + (x.nguoc ? s : t)]; }; assert.deepEqual([X3D.lui(SAU.T3), X3D.lui(SAU.T5), X3D.lui(null)], [2300, 0, 0]); assert.deepEqual([X3D.toi(SAU.T1), X3D.toi(SAU.T5), X3D.toi(null)], [2400, 0, 0]);
    k.may.forEach((x, i) => { const p = cho(x); assert.ok(k.khu.some((q) => x.x >= q.x0 && x.x + x.dai <= q.x1 && p[0] >= q.z0 && p[1] <= q.z1), x.ma + ' nằm trong sàn ' + JSON.stringify(b)); k.may.slice(i + 1).forEach((y) => { const q = cho(y); assert.ok(x.x + x.dai < y.x || y.x + y.dai < x.x || p[1] < q[0] || q[1] < p[0], x.ma + ' chồng ' + y.ma + ' ' + JSON.stringify(b)); }); });
    assert.notEqual(z(k, 'T1').nguoc, z(k, 'T3').nguoc, 'hai máy cùng dãy chạy ngược chiều bản vẽ thì quay lưng khác phía');
  });
});

// ---- v1.59: mặt sau máy, đồ đứng rời sau khung, ống gió và quạt ở ngoài khuôn máy ----
const CUM9 = ['tr:dc', 'tu:dien', 'og:ong', 'cm:cam', 'th:khac'].map((x) => { const [id, l] = x.split(':'); return { id, loai: l, ngan: ['a', 'b'], ten: ['a', 'b'] }; });
const MSAU = [['nen', 1], ['h', 0, 1000, 0, 900, -800, 0, 'lung'], ['nen', 0], ['cum', 'tr'], ['h', 100, 200, 300, 400, -300, -10, 'den'], ['cum', 'tu'], ['h', 300, 700, 0, 800, -2000, -1500, 'trang'], ['cum', 'cm'], ['h', 400, 450, 500, 550, -50, -1, 'den'], ['cum', 'th'], ['h', 600, 700, 0, 800, -700, -100, 'nhom']];
const MGIO = [['nen', 3], ['cum', 'og'], ['m', [[800, 1500, -400], [-3000, 1500, -400], [-3000, 4000, -400]], 200, 'tu'], ['h', -3500, -2500, 4000, 4500, -900, 300, 'be'], ['nen', 0]];

test('mô hình 3D: ống gió, quạt là phần ngoài khuôn máy: không tính vào khổ máy, có hộp bao riêng để đưa máy quay ra tới nơi', () => {
  const m = X3D.doc('', ba([...MSAU, ...MGIO], { cum: CUM9 })), k = X3D.doc('', ba(MSAU, { cum: CUM9 }));
  assert.equal(m.sau, 2000); assert.equal(m.sau, k.sau, 'ống gió không làm máy dày thêm'); assert.equal(m.tong, 1000); assert.deepEqual([...m.kho], [-3500, 1000]); assert.deepEqual([...k.kho], [0, 1000]);
  assert.deepEqual([...m.khoGio], [-3500, 900, 1400, 4500, -900, 300]); assert.equal(k.khoGio, null); assert.equal(k.gio.length, 0); assert.ok(m.gio.length >= 2 && m.gio.every((q) => q[1] >= q[0] && q[1] - q[0] <= 2000 && q[0] >= -3500 && q[1] <= 900), 'mỗi hộp dài nhất 2 m');
  assert.ok(m.khoi.filter((b) => b.nen === 3).every((b) => b.lop === 4) && m.khoi.filter((b) => b.nen < 2).every((b) => b.lop < 3)); assert.equal(m.ong[0].nen, 3); assert.equal(m.cum.og.gio, 1); assert.equal(m.cum.og.sau, 0); assert.equal(m.cum.og.d, 0);
  // Bản app cũ coi mọi số lạ là khung: số 3 vẫn đọc được, không phải tăng phienBan
  assert.equal(loi(ba(MGIO, { cum: CUM9 })), '');
});

test('mô hình 3D: hộp bao từng khối to và đục, để biết cụm nào bị khuất; tấm trong, khối nhỏ, khung ngoài và khung cửa thì bỏ qua', () => {
  const m = X3D.doc('', ba([['h', 0, 500, 0, 400, -300, 0, 'lung'], ['h', 0, 500, 0, 400, 100, 110, 'kinh', 1], ['h', 0, 90, 0, 90, 0, 90, 'thep'], ['nen', 2], ['h', 0, 800, 0, 800, 700, 710, 'thep'], ['nen', 4], ['cum', 'cs'], ['h', 0, 900, 0, 900, -900, -880, 'thep'], ['nen', 3], ['cum', 'og'], ['t', 2000, 3000, -400, 600, 300, 'tu'], ['g', 5000, 3000, 0, 100, 1500, 100, 45, 'tu'], ['nen', 0]], { phienBan: 4, cum: [...CUM9, { id: 'cs', loai: 'cua', ngan: ['a', 'b'], ten: ['a', 'b'] }] })), tron = (h) => [...h].map((v) => (typeof v === 'number' ? Math.round(v) : v));
  assert.deepEqual(tron(m.che[0]), ['', 0, 500, 0, 400, -300, 0]); assert.deepEqual(tron(m.che[1]), ['og', 1850, 2150, 2850, 3150, -400, 600]);
  // Thanh nằm xéo chia thành khúc: khít thanh thật, gộp lại đúng bằng khổ cả thanh
  const x = m.che.slice(2); assert.equal(x.length, 5); assert.ok(x.every((h) => h[0] === 'og' && h[2] - h[1] < 300 && h[4] - h[3] < 300)); const n = 1600 / Math.SQRT2 / 2; assert.ok(Math.abs(Math.min(...x.map((h) => h[1])) - (5000 - n)) < 1 && Math.abs(Math.max(...x.map((h) => h[4])) - (3000 + n)) < 1); assert.ok(Math.abs(m.cum.og.x1 - (5000 + n)) < 1);
  // Ống thẳng dài thì cả thân ống che tầm nhìn, không phải chỉ hai đầu; ống nằm xéo chia khúc cho khít; ống mảnh, ống ở khung cửa thì bỏ qua; ống trong bộ quay ngang (lệnh y) nằm đúng chỗ sau khi quay
  const q = X3D.doc('', ba([['nen', 3], ['cum', 'og'], ['m', [[0, 500, 900], [0, 3500, 900]], 300, 'tu'], ['m', [[2000, 0, 0], [2000, 900, 900]], 100, 'tu'], ['m', [[0, 0, 0], [1500, 0, 0]], 10, 'tu'], ['y', 5000, 200, 90, [['m', [[0, 1000, 0], [2000, 1000, 0]], 200, 'tu']]], ['nen', 4], ['cum', 'cs'], ['m', [[0, 0, -900], [0, 2000, -900]], 100, 'tu']], { phienBan: 4, cum: [...CUM9, { id: 'cs', loai: 'cua', ngan: ['a', 'b'], ten: ['a', 'b'] }] })), xeo = q.che.slice(1, -1);
  assert.deepEqual(tron(q.che[0]), ['og', -150, 150, 350, 3650, 750, 1050]); assert.deepEqual(tron(q.che.at(-1)), ['og', 4900, 5100, 900, 1100, -1900, 300]);
  assert.ok(xeo.length > 5 && xeo.every((h) => h[0] === 'og' && h[4] - h[3] < 200 && h[6] - h[5] < 200), 'khúc xéo: ' + xeo.length); assert.deepEqual([Math.min(...xeo.map((h) => h[3])), Math.max(...xeo.map((h) => h[4])), Math.max(...xeo.map((h) => h[6]))].map(Math.round), [-50, 950, 950]);
});

test('mô hình 3D: cụm ở mặt sau, đồ đứng rời sau khung; camera chìm trong tấm lưng vẫn là mặt trước', () => {
  const m = X3D.doc('', ba(MSAU, { cum: CUM9 })), co = (x, k) => Object.values(x.cum).filter((c) => c[k]).map((c) => c.id).join();
  assert.equal(m.khung, 800); assert.equal(m.lung, 1); assert.equal(co(m, 'sau'), 'tr,tu,th'); assert.equal(co(m, 'roi'), 'tu'); assert.deepEqual([...new Set(m.khoi.filter((b) => b.roi).map((b) => b.cum))], ['tu']);
  // Chưa dựng truyền động phía sau thì không có mặt sau để xem; đồ đứng rời vẫn chọn được từ phía sau
  const n = X3D.doc('', ba(MSAU.filter((b, i) => i !== 3 && i !== 4), { cum: CUM9 })); assert.equal(n.lung, 0); assert.equal(co(n, 'sau'), 'tu');
  // Tủ có mặt chính quay vào máy (mat: 1): chỉ có nghĩa với đồ đứng rời phía sau
  const mat = (v) => Object.values(X3D.doc('', ba(MSAU, { cum: CUM9.map((c) => Object.assign({ mat: v }, c)) })).cum).filter((c) => c.mat).map((c) => c.id + c.mat).join(); assert.deepEqual([mat(1), mat(undefined), mat(7), mat('1')], ['tu1', '', '', '']);
  // Trong bộ quay nửa vòng và trong mẫu cũng vậy
  const q = X3D.doc('', ba([['nen', 1], ['h', 0, 1000, 0, 900, -800, 0, 'lung'], ['nen', 0], ['y', 1000, 0, 180, [['cum', 'tr'], ['h', 100, 200, 300, 400, 10, 300, 'den']]]], { cum: CUM9 })); assert.equal(q.lung, 1); assert.deepEqual([Math.round(q.cum.tr.x0), Math.round(q.cum.tr.x1), q.cum.tr.sau], [800, 900, 1]);
});

// ---- v1.61: khung cuộn đứng trước máy ----
test('mô hình 3D: cụm đứng cách hẳn mặt trước máy là đồ đứng rời phía trước; cụm vươn ra từ máy thì không', () => {
  const them = [{ id: 'kt', loai: 'xa', ngan: ['a', 'b'], ten: ['a', 'b'] }, { id: 'vuon', loai: 'khac', ngan: ['a', 'b'], ten: ['a', 'b'] }, { id: 'quat', loai: 'ong', ngan: ['a', 'b'], ten: ['a', 'b'] }], vl = { giay: { ten: ['a', 'b'], mau: '#ffffff' } };
  const truoc = [['cum', 'kt'], ['y', 500, 2000, -90, [['h', 0, 900, 0, 700, 0, 300, 'thep'], ['nen', 2], ['h', 0, 900, 0, 700, 300, 310, 'kinh', 1], ['nen', 0], ['c', 400, 300, 200, [50, 200], 'giay', 0], ['d', [[0, 10, 0], [200, 10, 0]], [0, 60], 'giay', { vl: 'giay' }], ['n', 'n1', 60, 60, 1], ['m', [[0, 0, 0], [50, 0, 20]], 6, 'den'], ['e', 'thep', 0, 5, [[0, 0, 100, 0, 0, 50, -100, 0]]]]],
    ['cum', 'vuon'], ['h', 100, 200, 300, 400, 0, 1900, 'thep'], ['nen', 3], ['cum', 'quat'], ['h', 0, 100, 900, 990, 2500, 2600, 'thep'], ['nen', 0]];
  const m = X3D.doc('', ba([...MSAU, ...truoc], { cum: [...CUM9, ...them], vl })), roi = (k) => [...new Set([m.khoi, m.net, m.ong, m.tem, m.cuon, m.mem].flatMap((ds) => ds.filter((b) => b.roi === k).map((b) => b.cum)))].join();
  assert.deepEqual(['kt', 'vuon', 'quat', 'tu', 'tr'].map((k) => [k, m.cum[k].roi, m.cum[k].sau]), [['kt', 2, 0], ['vuon', 0, 0], ['quat', 0, 0], ['tu', 1, 1], ['tr', 0, 1]]);
  assert.equal(roi(1), 'tu'); assert.equal(roi(2), 'kt'); [m.khoi, m.net, m.ong, m.tem, m.cuon, m.mem].forEach((ds, i) => assert.ok(ds.some((b) => b.roi === 2), 'nhóm ' + i)); assert.ok(m.khoi.filter((b) => b.cum === 'kt').every((b) => b.roi === 2), 'cả tấm che của khung đó cũng ẩn theo');
  assert.equal(m.truoc, 2900); assert.equal(X3D.toi(m), 1400); assert.equal(X3D.toi(X3D.doc('', ba(MSAU, { cum: CUM9 }))), 0, 'máy không có đồ phía trước thì đứng cách như cũ');
});

test('mô hình 3D: cầu thang bắt đầu sát máy nhưng vươn ra trước rất xa cũng là đồ đứng rời, soi một đoạn thì ẩn cho khỏi che', () => {
  const cum = [{ id: 'th', loai: 'khac', ngan: ['a', 'b'], ten: ['a', 'b'] }], z = (a, b) => X3D.doc('', ba([['cum', 'th'], ['h', 100, 900, 0, 900, a, b, 'thep']], { cum })).cum.th.roi;
  assert.deepEqual([z(600, 4000), z(0, 3700), z(0, 3500), z(100, 2000), z(1250, 1400)], [2, 2, 0, 0, 2]);
});

// ---- v1.64.4: dải vải, dây băng hơi lõm ở một lô ----
const daiVai = (p, them) => X3D.doc('', ba([['d', p, 60, 'vang', them || {}]])).mem[0].p, quangDuong = (p) => p.reduce((s, q, i) => s + (i ? Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0);
test('mô hình 3D: dải hơi lõm ở một lô thì đi thẳng qua sát lô, không bị vẽ quấn trọn vòng quanh lô', () => {
  // Lô bán kính 50 tâm (500, 450), dải đi qua phía trên lô. Hai đầu cao hơn đỉnh lô: dải lõm xuống ở lô, càng cao càng lõm
  [2, 5, 20, 60, 100].forEach((h) => [1, -1].forEach((k) => {
    const p = daiVai([[0, 500 + k * h, 0], [500, 500 - k * 50, -k * 50], [1000, 500 + k * h, 0]]), thang = 2 * Math.hypot(500, h);
    assert.ok(quangDuong(p) < thang + 1, `cao ${h}: dài ${quangDuong(p)} so với ${thang}`); p.forEach((q, i) => { assert.ok(!i || q[0] > p[i - 1][0], 'không lùi lại'); assert.ok(Math.hypot(q[0] - 500, q[1] - 500 + k * 50) > 49.9, 'không chìm vào lô'); });
  }));
  // Dải tì vào lô thì vẫn ôm; ôm quá nửa vòng (lô căng dây băng) cũng vẫn ôm đủ
  const om = daiVai([[0, 300, 0], [500, 450, -50], [1000, 300, 0]]); assert.ok(om.length > 5 && om.every((q) => q[1] < 502)); assert.ok(Math.max(...om.map((q) => q[1])) > 501);
  const nua = daiVai([[400, 0, 0], [500, 450, -50], [600, 0, 0]]), gan = daiVai([[480, 380, 0], [500, 450, -50], [520, 380, 0]]); assert.ok(quangDuong(gan) > 230, 'ôm hơn ba phần tư vòng'); assert.ok(quangDuong(nua) > 900 + Math.PI * 50 - 30);
  // Vòng kín: chỗ lõm nằm ngay ở lô đầu của dây cũng vậy
  const kin = daiVai([[500, 455, 50], [900, 500, 100], [100, 500, 100]], { kin: 1 }), l = quangDuong(kin); assert.ok(l > 1600 + 2 * Math.PI * 101 && l < 1600 + 2 * Math.PI * 103, 'dây kín dài ' + l); assert.deepEqual([...kin[0]].slice(0, 2), [...kin[kin.length - 1]].slice(0, 2));
});

// ---- v1.64.3: miếng sản phẩm mềm, cong theo lô và bánh ----
const LO = [[0, 500, 0], [500, 400, -100], [600, 0, 0]];                 // đi sang phải, ôm nửa trên bên phải của lô bán kính 100 tâm (500, 400) rồi đi xuống
const mieng = (p, them, kt) => ['s', p, 200, kt || [160, 4, 60], 'trang', them || {}], spCua = (...k) => X3D.doc('', ba(k)).sp;
const cungTron = (a, b, n = 12) => Array.from({ length: n + 1 }, (x, i) => { const g = (a + (b - a) * i / n) * Math.PI / 180; return [500 + 300 * Math.cos(g), 400 + 300 * Math.sin(g), 0]; });
test('mô hình 3D: miếng sản phẩm đi qua lô thì chia lát để cong theo; pháp tuyến luôn quay ra ngoài lô', () => {
  const [s] = spCua(mieng(LO)), q = s.q, l = s.lat, dai = s.p[s.p.length - 1][2];
  assert.ok(l.length >= 9 && l.length <= 45, 'số lát ' + l.length); gan6([l[0][0], l[l.length - 1][0], Math.max(...l.map((x) => x[1])), l[0][1]], [-0.5, 0.5, 0.5, 0.28], 'hai đầu và bề rộng'); l.forEach((x, i) => { assert.ok(!i || x[0] > l[i - 1][0]); assert.ok(Math.abs(Math.hypot(x[2], x[3]) - 1) < 1e-9); });
  assert.ok(q[0][2] < -80 && q[q.length - 1][2] > dai + 80, 'đường kéo dài đủ nửa miếng ở hai đầu'); q.forEach((x, i) => { assert.ok(!i || x[2] > q[i - 1][2]); assert.ok(Math.abs(Math.hypot(x[3], x[4]) - 1) < 1e-9); });
  const om = q.filter((x) => x[0] > 501 && x[1] > 401); assert.ok(om.length > 5); om.forEach((x) => { assert.ok(Math.abs(Math.hypot(x[0] - 500, x[1] - 400) - 100) < 0.6); assert.ok(((x[0] - 500) * x[3] + (x[1] - 400) * x[4]) / 100 > 0.99, 'quay ra ngoài lô'); });
  // Lô to thì cung chia mịn hơn, dây cung cách cung thật không quá nửa mm
  const to = spCua(mieng([[0, 1400, 0], [500, 400, -1000], [1500, 0, 0]]))[0].p; for (let i = 2; i < to.length - 1; i++) assert.ok(Math.hypot((to[i][0] + to[i - 1][0]) / 2 - 500, (to[i][1] + to[i - 1][1]) / 2 - 400) > 999.45);
});

test('mô hình 3D: đường thẳng, miếng dày, má kẹp, miếng nằm trên mâm của bánh xoay, đường ghi phang thì để phẳng', () => {
  assert.ok(!spCua(mieng([[0, 500, 0], [900, 500, 0]]))[0].lat); assert.ok(!spCua(mieng(LO, {}, [160, 60, 60]))[0].lat); assert.ok(!spCua(mieng(LO, { phang: 1 }))[0].lat);
  const k = X3D.doc('', ba([mieng(LO, { ten: 'a' }), mieng(LO, { theo: 'a' })])); assert.ok(k.sp[0].lat); assert.equal(k.kep.length, 1); assert.ok(!k.kep[0].lat);
  // Ba đường nối nhau trên cùng một bánh, chỉ đường giữa ghi xoay: cả ba đều nằm trên mâm phẳng. Bỏ xoay đi thì cả ba đều cong
  const ba3 = (x) => spCua(mieng(cungTron(180, 120)), mieng(cungTron(120, 60), x), mieng(cungTron(60, 0)), mieng(LO)).map((s) => (s.lat ? 1 : 0)).join('');
  assert.equal(ba3({ xoay: [0, 90] }), '0001'); assert.equal(ba3({}), '1111');
});

test('mô hình 3D: miếng ghi nghieng thì để phẳng và lệch đúng số độ đó so với hướng chạy; ghi 0 hay không ghi thì vẫn cong theo lô', () => {
  [12, -30].forEach((n) => { const [s] = spCua(mieng(LO, { nghieng: n })); assert.ok(!s.lat, 'để phẳng'); gan6([s.nghieng], [n * Math.PI / 180], 'góc lệch'); });
  [{}, { nghieng: 0 }].forEach((u) => { const [s] = spCua(mieng(LO, u)); assert.ok(s.lat); assert.equal(s.nghieng, 0); });
  assert.throws(() => spCua(mieng(LO, { nghieng: 'x' })), /File mô hình hỏng/);
});

test('mô hình 3D: phần miếng thò quá cuối đường đi tiếp theo đường nối liền; bậc nhỏ trong đường không làm miếng lật', () => {
  const [a] = spCua(mieng([[0, 500, 0], [499, 500, 0]]), mieng(LO.map((q, i) => (i ? q : [500, 500, 0])))), cuoi = a.q[a.q.length - 1]; assert.ok(cuoi[0] > 540 && cuoi[1] < 480, 'cong xuống theo lô ' + cuoi.slice(0, 2)); assert.ok(a.lat, 'đầu miếng cong nên cả đường được uốn');
  const [b] = spCua(mieng([[0, 500, 0], [460, 500, 0]]), mieng(LO.map((q, i) => (i ? q : [500, 500, 0])))); gan6(b.q[b.q.length - 1].slice(0, 2), [541, 500], 'cách 40 mm thì không phải đường nối liền'); assert.ok(!b.lat);
  // Đoạn lùi 3 mm, bậc 5 mm: bỏ đi; góc vuông thật thì giữ
  const lui = spCua(mieng([[0, 500, 0], [300, 500, 0], [297, 500, 0], [700, 380, 0]]))[0].q, bac = spCua(mieng([[0, 500, 0], [300, 500, 0], [301, 505, 0], [700, 380, 0]]))[0].q, goc = spCua(mieng([[0, 500, 0], [300, 500, 0], [300, 200, 0]]))[0].q;
  [lui, bac].forEach((q) => { assert.equal(q.length, 5); q.forEach((x, i) => assert.ok(!i || x[3] * q[i - 1][3] + x[4] * q[i - 1][4] > 0.9)); }); assert.equal(goc.length, 5); assert.ok(goc.some((x) => x[0] === 300 && x[1] === 500));
});

test('mô hình 3D: file ghi quá nhiều miếng thì không uốn, khỏi làm chậm máy', () => {
  assert.ok(spCua(...Array(299).fill(mieng(LO))).reduce((o, s) => o + (s.lat ? s.lat.length * s.n : 0), 0) < 9000); assert.ok(spCua(...Array(300).fill(mieng(LO))).every((s) => !s.lat));
});

// ---- v1.62: khung cửa phía sau máy (phienBan 4) ----
const CUMC = [...CUM9, { id: 'cs', loai: 'cua', ngan: ['a', 'b'], ten: ['a', 'b'] }], MLUNG = MSAU.slice(0, 5);        // khung máy lùi ra sau 800 mm và một trục truyền động
const CANH = [['h', 0, 400, 0, 900, 0, 24, 'lung'], ['h', 100, 300, 300, 800, 8, 12, 'kinh', 1], ['h', 360, 380, 400, 500, 24, 44, 'den'], ['t', 380, 450, 24, 30, 12, 'thep'], ['e', 'den', 24, 26, [[50, 50, 100, 0, 0, 100, -100, 0]]], ['m', [[10, 300, 0], [40, 280, -30], [80, 300, 0]], 8, 'den'], ['n', 'n1', 200, 700, 24.5]];
const MCUA = [['cum', 'cs'], ['nen', 4], ['h', 440, 500, 0, 1000, -940, -900, 'thep'], ['k', 900, -940, 180, 90, CANH], ['h', 900, 960, 0, 1000, -940, -900, 'thep'], ['nen', 0]];

test('mô hình 3D: khung cửa sau dựng sẵn cả hai tư thế đóng, mở; cánh mở không làm máy dày thêm, khung cửa không thành đồ đứng rời', () => {
  const m = X3D.doc('', ba([...MLUNG, ...MCUA], { phienBan: 4, cum: CUMC })), k = X3D.doc('', ba(MLUNG, { cum: CUMC })), lop = (ds) => [5, 6, 7].map((l) => ds.filter((b) => b.lop === l).length).join(), kx = (l) => { const b = m.khoi.find((q) => q.lop === l); return [b.F.g, b.F.x, b.F.z]; };
  assert.deepEqual([m.khoi, m.net, m.ong, m.tem].map(lop), ['2,4,4', '0,1,1', '0,1,1', '0,1,1']); assert.equal(m.cua, 12); assert.equal(k.cua, 0); assert.equal(m.khoi.filter((b) => b.nho).map((b) => b.lop).join(), '6,7', 'chi tiết nhỏ: nhìn xa thì bỏ'); assert.ok(k.khoi.every((b) => !b.nho && b.lop < 3));
  gan6(kx(6), [Math.PI, 900, -940], 'lúc đóng'); gan6(kx(7), [Math.PI / 2, 900, -940], 'lúc mở'); assert.equal(m.khoi[m.khoi.length - 1].F, undefined, 'hết cánh cửa thì thôi quay');
  // Đóng: cánh từ x 900 về 500, mặt ngoài ở z −964, tay nắm tới −984. Mở: cánh thò ra tới z −1340 nhưng không tính
  const c = m.cum.cs; gan6([c.x0, c.x1, c.y0, c.y1, c.z0, c.z1], [440, 960, 0, 1000, -984, -900], 'khoảng của cụm cửa'); assert.deepEqual([c.cua, c.roi, c.sau, m.khung, m.cum.tr.cua], [1, 0, 1, 800, 0]); assert.equal(m.sau, 984); assert.equal(m.lung, 1);
  // Máy chưa dựng truyền động mà có khung cửa thì vẫn có mặt sau để xem; cụm cửa đứng xa khung máy cũng không coi là đồ rời
  const n = X3D.doc('', ba([...MSAU.slice(0, 3), ['cum', 'cs'], ['k', 900, -2400, 180, 90, CANH]], { phienBan: 4, cum: CUMC })); assert.deepEqual([n.lung, n.cua > 0, n.cum.cs.roi, n.cum.cs.sau], [0, true, 0, 1]); assert.equal(n.khoi[n.khoi.length - 1].nen, 4, 'cánh cửa tự thuộc khung cửa sau');
  // Cánh ở sát mép đoạn: mở ra thò sang đoạn bên vẫn thuộc đoạn của nó lúc đóng
  const doan = [{ x0: 0, x1: 890, cao: 1000, ngan: ['a', 'b'], ten: ['a', 'b'] }, { x0: 890, x1: 1000, cao: 1000, ngan: ['a', 'b'], ten: ['a', 'b'] }], g = X3D.doc('', ba([...MLUNG, ...MCUA], { phienBan: 4, cum: CUMC, doan })); [g.khoi, g.net, g.ong, g.tem].forEach((ds) => assert.ok(ds.filter((b) => b.lop > 5).every((b) => b.d === 0)));
});

test('mô hình 3D: cánh cửa ghi sai bị chặn, chỉ chứa lệnh của mẫu', () => {
  const h = ['h', 0, 10, 0, 10, 0, 10, 'thep'], k = (...b) => loi(ba([['nen', 4], ['k', ...b]], { phienBan: 4 })); assert.equal(k(0, 0, 180, 90, [h]), ''); assert.equal(k(0, 0, 180, 90, []), '');
  [[], [0, 0, 180, [h]], [0, 0, 180, 'x', [h]], [0, NaN, 180, 90, [h]], [0, 0, 180, 90], [0, 0, 180, 90, 'h'], [0, 0, 180, 90, [5]], [0, 0, 180, 90, [['constructor']]], [0, 0, 180, 90, [['k', 0, 0, 180, 90, [h]]]], [0, 0, 180, 90, [['y', 0, 0, 0, [h]]]], [0, 0, 180, 90, [['nen', 0]]], [0, 0, 180, 90, [['cum', 'c1']]],
    [0, 0, 180, 90, [['q', 0, 0, 1, 2, null, [['t', 0, 0, 0, 10, 5, 'thep']]]]], [0, 0, 180, 90, [['d', [[0, 0, 0], [100, 0, 0]], [0, 50], 'thep']]], [0, 0, 180, 90, [['h', 0, 10, 0, 10, 0, 10, 'red']]]
  ].forEach((b) => assert.match(k(...b), /hỏng ở khối 2 · /, JSON.stringify(b))); assert.match(loi(ba([['nen', 0], ['y', 0, 0, 0, [['k', 0, 0, 180, 90, [h]]]]], { phienBan: 4 })), /hỏng ở khối 2 · /);
});
