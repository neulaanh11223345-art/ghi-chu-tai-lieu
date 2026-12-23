// v1.55: kiểm thử phần đọc file mô hình 3D (src/may3d.js) và cách xếp các chuyền trong toàn cảnh. Chạy trong vm, không cần trình duyệt hay three.js.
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
  const dem = { hop: 1, tru: 1, tang: 1, cuon: 2, kinh: 1, qhop: 1, qtru: 1, mem: 3, sp: 1, kep: 1, banh: 1 };
  Object.keys(dem).forEach((k) => assert.ok(m[k].length >= dem[k], k + ': ' + m[k].length));
  ['hop', 'tru', 'tang', 'cuon', 'kinh', 'qhop', 'qtru'].forEach((k) => m[k].forEach((b, i) => ['x', 'y', 'z', 'sx', 'sy', 'sz'].forEach((f) => assert.ok(Number.isFinite(b[f]), `${k}[${i}].${f} = ${b[f]}`))));
  m.mem.concat(m.sp, m.kep).forEach((d) => d.p.forEach((q) => assert.ok(q.every(Number.isFinite), 'điểm hỏng ' + q)));
  // Mỗi cụm có chỗ đứng thật trên máy (để đặt nhãn và đưa máy quay tới)
  Object.values(m.cum).forEach((c) => { assert.ok(c.x1 > c.x0 && c.y1 > c.y0 && c.x0 > -500 && c.x1 < m.tong + 500, c.id + ' ' + [c.x0, c.x1, c.y0, c.y1]); assert.ok(c.d >= 0 && c.d < 4); assert.ok(X3D.LOAI[c.loai]); });
});

test('mô hình 3D: không phải file mô hình, file của bản app mới hơn thì báo rõ hai thứ tiếng', () => {
  [null, undefined, 5, 'x', [], {}, { loai: 'khac' }, { loai: ['mo-hinh-3d'] }].forEach((j) => assert.match(loi(j), /^Đây không phải file mô hình 3D · 不是3D模型文件$/));
  assert.match(sua((j) => { j.phienBan = 2; }), /cần bản app mới hơn · /); assert.match(sua((j) => { delete j.phienBan; }), /cần bản app mới hơn/);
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
  assert.match(nho({ khoi: Array(700).fill(['d', Array(100).fill([0, 0, 0]).map((q, i) => [i * 10, 0, 0]), 50, 'thep']) }), /hỏng ở khối 60\d/);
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
  const c2 = vm.createContext({});
  vm.runInContext(app.slice(app.indexOf('const m3dHai = '), app.indexOf('const m3dTx = ')) + app.slice(app.indexOf('function m3dXuong(ds)'), app.indexOf('// Đọc file mô hình: bản đã giữ trên máy')) + ';globalThis.F={m3dXuong,m3dXep};', c2);
  const ds = Array.from({ length: 16 }, (_, i) => ({ ma: 'TEST' + String(i + 1).padStart(2, '0'), so: String(i + 1), xu: i > 13 ? '' : 'TEST Xưởng ' + (i % 2 + 1) + ' · ' + (i % 2 + 1) + '#车间', tt: null, m: i === 3 ? { tong: 31000 } : null, tl: i === 3 ? { id: 'T4' } : null }));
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
