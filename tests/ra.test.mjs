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
vm.runInContext(src + ';globalThis.raTinh=raTinh;globalThis.raDocSheets=raDocSheets;globalThis.raTxtSheets=raTxtSheets;globalThis.raBieuDo=raBieuDo;', ctx);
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
    '## Sheet: Velocity', 'Freq. (kHz)\tVelocity (m/s)', '1\t8.9', '2\t8.8'].join('\n');
  const bang = ctx.raDocSheets(ctx.raTxtSheets(txt));
  assert.equal(bang.dm.length, 12); assert.equal(bang.vt.length, 2); assert.equal(bang.coPL, true);
  const k = ctx.raTinh(VD, bang);
  assert.equal(k.thap.g.f, 21.75); assert.equal(k.thap.g.m8, 33); assert.equal(k.thap.g.m10, 43);   // D2 ở dòng 21,75
  assert.equal(k.cao.g.f, 23); assert.equal(k.cao.g.m8, 38);
  const d = ctx.raTinh(Object.assign({}, VD, { may: 'D' }), bang); assert.equal(d.thap.g.m8, 13);
  gan(k.thap.pm8, 34 * k.thap.dpi / 25.4);
  const svg = ctx.raBieuDo({ id: 'x', tieuDe: 't', x: [21, 24], xNhan: 'kHz', yNhan: 'ng', series: [{ ten: 'a', mau: '#000', pts: bang.dm.map((r) => [r[0], r[3]]) }], vach: [{ x: 22, mau: '#f00', nhan: 'v' }], vungDo: 23 });
  assert.ok(svg.startsWith('<svg') && !/NaN/.test(svg));
});
