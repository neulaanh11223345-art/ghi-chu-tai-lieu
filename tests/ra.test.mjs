// v1.44: kiểm thử công thức Resolution Aid (màn Tính toán). Lấy đúng đoạn mã trong src/app.html rồi chạy trong vm.
// Bảng khối lượng giọt thật là số liệu của nhà cung cấp, không để trong repo: ở đây dùng bảng giả 3 dòng.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const app = readFileSync(new URL('../src/app.html', import.meta.url), 'utf8');
const src = app.slice(app.indexOf('// ============ v1.44: Resolution Aid'), app.indexOf('function histTinh('));
const ctx = { so: (v, n) => Number(v).toFixed(n ?? 2), esc: String, L: (v) => v, Math, JSON, Number, String, isFinite };
vm.createContext(ctx);
vm.runInContext(src + ';globalThis.raTinh=raTinh;globalThis.raDocSheets=raDocSheets;globalThis.raTxtSheets=raTxtSheets;globalThis.raBieuDoGiot=raBieuDoGiot;globalThis.raBangMuc=raBangMuc;', ctx);
const gan = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≠ ${b}`);
const VD = { dpi: 93.6, enc: 5000, d: 4, donVi: 'in', ppm: 1000, pitch: 374, may: 'D2' };   // ví dụ trong file Resolution Aid V3.3

test('Resolution Aid: fpm, DPI hai phía, tần số, divider 4/2/1 cạnh như ví dụ của file', () => {
  const k = ctx.raTinh(VD, null);
  gan(k.fpm, 1000 * 374 / 304.8);
  gan(k.thap.dpi, 5000 * 4 / (Math.PI * 4) / 18); gan(k.cao.dpi, 5000 * 4 / (Math.PI * 4) / 17);
  assert.equal(Math.round(k.thap.dpi * 1e6) / 1e6, 88.419413); assert.equal(Math.round(k.cao.dpi * 1e6) / 1e6, 93.620555);
  assert.equal(Math.round(k.thap.khz * 1e6) / 1e6, 21.698727); assert.equal(Math.round(k.cao.khz * 1e6) / 1e6, 22.975123);
  assert.deepEqual([k.thap.dv, k.thap.e2, k.thap.e1, k.cao.dv, k.cao.e2, k.cao.e1], [18, 9, 0, 17, 0, 0]);
  assert.deepEqual(JSON.parse(JSON.stringify(k.ds.map((r) => r.dv))), [13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24]);
});
test('Resolution Aid: đường kính mm cho cùng kết quả như inch; DPI quá cao báo lỗi', () => {
  const a = ctx.raTinh(VD, null), b = ctx.raTinh(Object.assign({}, VD, { d: 101.6, donVi: 'mm' }), null);
  gan(a.thap.dpi, b.thap.dpi);
  assert.equal(ctx.raTinh(Object.assign({}, VD, { dpi: 5000 }), null).loi, 'cao');
  const tron = ctx.raTinh(Object.assign({}, VD, { dpi: 5000 * 4 / (Math.PI * 4) / 16 }), null);
  assert.equal(tron.thap.dv, 16); assert.equal(tron.cao.dv, 16); assert.equal(tron.thap.e1, 4);
});
test('Resolution Aid: tra khối lượng giọt ở tần số làm tròn lên 0,25 kHz; đọc bảng từ bản .txt', () => {
  const txt = ['## Sheet: Drop Mass Model', '\tD (ng)\t\tD2 (ng)\t\tD (pL)\t\tD2 (pL)\t', 'Frequency (kHz)\t2-8-2\t2-10-2\t2-8-2\t2-10-2\t2-8-2\t2-10-2\t2-8-2\t2-10-2',
    ...Array.from({ length: 12 }, (_, i) => { const f = 21 + i * 0.25; return [f, 10 + i, 20 + i, 30 + i, 40 + i, 11 + i, 21 + i, 31 + i, 41 + i].join('\t'); }),
    '## Sheet: New Data', '', '\tDrop Mass (ng)', '\tTEST-D2\t\tTEST-D', 'Frequency (kHz)\t2-8-2\t2-10-2\t2-8-2\t2-10-2',
    '2\t45\t53\t50\t58', '4\t46\t54\t52\t60', '6\t47\t55\t55\t65', '', 'GHI CHÚ', 'Frequency (kHz)\t2 8 2\t2 10 2', '4\t1\t2'].join('\n');
  const bang = ctx.raDocSheets(ctx.raTxtSheets(txt));
  assert.equal(bang.dm.length, 12);
  assert.deepEqual(JSON.parse(JSON.stringify(bang.nd)), [[2, 50, 58, 45, 53], [4, 52, 60, 46, 54], [6, 55, 65, 47, 55]]);   // cột D trước, D2 sau như bảng mô hình assert.equal(bang.coPL, true);
  const k = ctx.raTinh(VD, bang);
  assert.equal(k.thap.g.f, 21.75); assert.equal(k.thap.g.m8, 33); assert.equal(k.thap.g.m10, 43);   // D2 ở dòng 21,75
  assert.equal(k.cao.g.f, 23); assert.equal(k.cao.g.m8, 38);
  const d = ctx.raTinh(Object.assign({}, VD, { may: 'D' }), bang); assert.equal(d.thap.g.m8, 13);
  gan(k.thap.pm8, 34 * k.thap.dpi / 25.4);
  const svg = ctx.raBieuDoGiot(bang, ctx.raTinh(Object.assign({}, VD, { ppm: 200 }), bang));
  assert.equal((svg.match(/<path d="[^"]*" fill="none"/g) || []).length, 4, 'đủ 4 đường như Excel');
  assert.ok(/class="ra-lo"/.test(svg) && /class="ra-hi"/.test(svg), 'có vạch HI và LO');
  const cu = ctx.raBieuDoGiot({ dm: [2, 3, 4, 6].map((f) => [f, 50 + f, 58 + f, 45 + f, 53 + f, 0, 0, 0, 0]) }, null);   // bảng nhập từ bản cũ: vẽ theo mô hình ở mức chẵn, có lời nhắc
  assert.ok(/<svg/.test(cu) && !/NaN/.test(cu) && /New Data/.test(cu));
  assert.ok(svg.startsWith('<svg') && !/NaN/.test(svg));
});
test('Resolution Aid V3.6: VKY09 (1700 / 1500 ppm) và trường hợp 1500 ppm, 175 mm, divider 19 ra đúng DPI, kHz, divider', () => {
  const V = { dpi: 92, enc: 5000, d: 4.921, donVi: 'in', ppm: 1700, pitch: 150, may: 'D' };
  const a = ctx.raTinh(V, null);
  assert.equal(Math.round(a.fpm * 10) / 10, 836.6); assert.equal(Math.round(a.mph * 10) / 10, 255);
  assert.deepEqual([a.thap.dv, a.thap.e2, a.cao.dv, a.cao.e2], [15, 0, 14, 7]);
  assert.deepEqual([a.thap.dpi, a.cao.dpi, a.thap.khz, a.cao.khz].map((x) => Math.round(x * 10) / 10), [86.2, 92.4, 14.4, 15.5]);
  const b = ctx.raTinh(Object.assign({}, V, { ppm: 1500 }), null);
  assert.deepEqual([b.fpm, b.mph, b.thap.khz, b.cao.khz].map((x) => Math.round(x * 10) / 10), [738.2, 225, 12.7, 13.6]);
  const c = ctx.raTinh({ dpi: 5000 * 4 / (Math.PI * 125 / 25.4) / 19, enc: 5000, d: 4.724, donVi: 'in', ppm: 1500, pitch: 175, may: 'D' }, null);
  assert.deepEqual([c.thap.dv, c.thap.e2, c.thap.e1, c.cao.dv], [20, 10, 5, 19]);
  assert.equal(Math.round(c.thap.dpi * 1e6) / 1e6, 67.381432); assert.equal(Math.round(c.cao.khz * 1e6) / 1e6, 12.216899);
});
test('Resolution Aid V3.6: Laydown, Add-on, Ink Cost theo công thức của file; đọc giá mực từ trang Add-on', () => {
  // bảng giả: khối lượng giọt = 40 + f (ng) cho cả D và D2, mỗi 0,25 kHz từ 2 đến 32
  const dong = Array.from({ length: 121 }, (_, k) => { const f = 2 + k * 0.25; return [f, 40 + f, 50 + f, 40 + f, 50 + f, 1, 1, 1, 1].join('\t'); });
  const txt = ['## Sheet: Drop Mass Model', '\tD (ng)\t\tD2 (ng)\t\tD (pL)\t\tD2 (pL)\t', 'Frequency (kHz)\t2-8-2\t2-10-2\t2-8-2\t2-10-2\t2-8-2\t2-10-2\t2-8-2\t2-10-2', ...dong,
    '## Sheet: Add-on - Ink Cost Calculator', 'Product pitch\t150', 'ink cost/L\t50', 'ink cost/g\t0.05'].join('\n');
  const bang = ctx.raDocSheets(ctx.raTxtSheets(txt));
  assert.deepEqual(JSON.parse(JSON.stringify(bang.gia)), { L: 50, gl: 1000 });
  const k = ctx.raTinh({ dpi: 92, enc: 5000, d: 4.921, donVi: 'in', ppm: 1700, pitch: 150, may: 'D', px: 1000000, gia: 50, gl: 1000 }, bang), r = k.thap;
  const ngTron = 40 + Math.ceil(r.khz * 4) / 4, ngDung = 40 + r.khz;   // Drop Mass làm tròn lên 0,25 kHz; Add-on dùng đúng tần số
  gan(r.g.m8, ngTron); gan(r.gsm8, r.dpi * 400 / 0.000645 * ngTron / 1e9);
  assert.ok(Math.abs(r.ad8 - ngDung * 1e6 / 1e9 * r.dpi / 400) < 1e-12);
  assert.ok(Math.abs(r.tien8 - r.ad8 * 50 / 1000 * 1000) < 1e-12);
  const html = ctx.raBangMuc(k, { px: 1000000, gia: 50, gl: 1000, may: 'D' }, bang);
  assert.ok(/Laydown/.test(html) && /Add-on/.test(html) && /Ink Cost/.test(html) && !/NaN/.test(html));
  const khongPx = ctx.raTinh({ dpi: 92, enc: 5000, d: 4.921, donVi: 'in', ppm: 1700, pitch: 150, may: 'D' }, bang);
  assert.equal(khongPx.thap.ad8, undefined); assert.ok(khongPx.thap.gsm8 > 0);
});
