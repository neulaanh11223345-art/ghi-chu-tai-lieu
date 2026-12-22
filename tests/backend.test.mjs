// Kiểm thử máy chủ (Code.gs) — chạy: npm test
// Code.gs chạy trong sandbox vm với bộ giả lập Apps Script (src/demo/gas-shim.js), giống hệt bản xem thử.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadBackend } from './harness.mjs';
import { readFileSync } from 'node:fs';

const CFG = JSON.parse(readFileSync(new URL('../src/config.json', import.meta.url), 'utf8'));
const PKG = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const ok = (r) => { assert.equal(r.ok, true, JSON.stringify(r)); return r.data; };
const err = (r, code) => { assert.equal(r.ok, false, 'phải lỗi ' + code + ': ' + JSON.stringify(r)); assert.equal(r.code, code, JSON.stringify(r)); return r; };
const setup = (seed) => { const b = loadBackend({ seed: seed || 'empty' }); return Object.assign(b, { tk: b.login('111111') }); };
const rawRows = (b, ten) => { const sh = b.ctx.SpreadsheetApp.getActive().getSheetByName(ten); return sh.data.slice(1).filter((r) => r && r[0]); };
const b64 = (s) => Buffer.from(s).toString('base64');

test('phiên bản trong Code.gs khớp config.json và package.json', () => {
  const b = loadBackend();
  assert.equal(ok(b.call('ping')).phienBan, CFG.version);
  assert.equal(PKG.version, CFG.version);
});

test('đăng nhập bằng PIN; sai PIN báo lỗi, sai 5 lần thì khoá', () => {
  const b = loadBackend();
  const d = ok(b.call('login', { pin: '111111' }));
  assert.ok(d.token); assert.equal(d.macDinh, true, 'PIN mặc định phải nhắc đổi');
  err(b.call('login', { pin: '222222' }), 'PIN_SAI');
  err(b.call('login', { pin: 'abc' }), 'PIN_SAI');
  for (let i = 0; i < 4; i++) b.call('login', { pin: '000000' });
  err(b.call('login', { pin: '111111' }), 'KHOA');
});

test('mọi thao tác trừ ping/đăng nhập đều cần token hợp lệ', () => {
  const b = loadBackend();
  for (const a of ['data', 'noteSave', 'docGet', 'photo', 'wireImport', 'audit']) err(b.call(a, {}, 'gia.mao.token'), 'HET_PHIEN');
  err(b.call('data', {}, ''), 'HET_PHIEN');
  const tk = b.login();
  err(b.call('khongCo', {}, tk), 'KHONG_HIEU');
});

test('token hết hạn sau 30 ngày', () => {
  const b = setup();
  b.setNow('2026-11-25T03:00:00Z');
  err(b.call('data', {}, b.tk), 'HET_PHIEN');
});

test('đổi PIN: PIN mới đăng nhập được, phiên cũ tự hết hiệu lực, chặn PIN yếu', () => {
  const b = setup();
  err(b.call('changePin', { cu: '000000', moi: '135790' }, b.tk), 'PIN_SAI');
  err(b.call('changePin', { cu: '111111', moi: '12345' }, b.tk), 'PIN_6');
  err(b.call('changePin', { cu: '111111', moi: '111111' }, b.tk), 'PIN_YEU');
  for (const yeu of ['222222', '123456', '654321', '345678']) err(b.call('changePin', { cu: '111111', moi: yeu }, b.tk), 'PIN_YEU');
  const moi = ok(b.call('changePin', { cu: '111111', moi: '135790' }, b.tk)).token;
  err(b.call('data', {}, b.tk), 'HET_PHIEN');
  ok(b.call('data', {}, moi));
  err(b.call('login', { pin: '111111' }), 'PIN_SAI');
  assert.equal(ok(b.call('login', { pin: '135790' })).macDinh, false);
});

test('lần đầu tải dữ liệu: tự tạo các trang, 4 nhóm mẫu và bộ thông số máy in', () => {
  const b = setup();
  const d = ok(b.call('data', {}, b.tk));
  assert.equal(d.nhom.length, 4);
  assert.equal(d.nhom[0].tenZh, '设备手册');
  assert.equal(d.cauHinh.length, 1);
  assert.equal(d.cauHinh[0].divider, 6);
  for (const t of ['GhiChu', 'NhomTL', 'TaiLieu', 'DayDien', 'CauHinhMay', 'NhatKy', 'NguoiDung', 'Chuyen', 'SanPham', 'ChuyenSP', 'ChaySP', 'ThongSo']) assert.ok(b.ctx.SpreadsheetApp.getActive().getSheetByName(t), t);
});

test('nâng cấp: trang cũ thiếu cột cuối được thêm cột, dữ liệu cũ đọc đúng', () => {
  const b = setup();
  ok(b.call('data', {}, b.tk));
  const sh = b.ctx.SpreadsheetApp.getActive().getSheetByName('GhiChu');
  // Giả lập sheet bản cũ chưa có cột DichTay
  sh.data[0] = sh.data[0].slice(0, 12);
  sh.data[1] = ['GCCU0001', 'Ghi chú cũ', '', 'nội dung', '', '', '', '', '2026-01-01 08:00:00', '2026-01-01 08:00:00', '', 0];
  const d = ok(b.call('data', {}, b.tk));
  assert.equal(sh.data[0].length, 15);
  assert.equal(sh.data[0][12], 'DichTay'); assert.equal(sh.data[0][14], 'Chuyen', 'v1.14 thêm cột Loai, Chuyen');
  assert.equal(d.ghiChu[0].tieuDe, 'Ghi chú cũ');
  assert.deepEqual(d.ghiChu[0].dichTay, {}); assert.equal(d.ghiChu[0].loai, '');
});

test('ghi chú: tự dịch tiêu đề và nội dung sang tiếng Trung, thẻ không trùng', () => {
  const b = setup('demo');
  const x = ok(b.call('noteSave', { tieuDe: 'Thay lọc mực', noiDung: 'Kiểm tra áp suất meniscus', the: 'lọc, #Lọc, đầu in' }, b.tk, 'op-a1')).ghiChu;
  assert.equal(x.tieuDeDich, '更换墨水过滤器');
  assert.equal(x.noiDungDich, '检查弯月面压力');
  assert.deepEqual(x.the, ['lọc', 'đầu in']);
  assert.equal(x.id, 'GCOPA1');
  err(b.call('noteSave', { tieuDe: '', noiDung: '' }, b.tk), 'TRONG');
});

test('ghi chú: gửi lại cùng opId không tạo bản trùng (hàng chờ mất mạng gửi lại)', () => {
  const b = setup();
  const a = ok(b.call('noteSave', { tieuDe: 'Ghi chú thử', noiDung: 'x' }, b.tk, 'op-dup'));
  const c = ok(b.call('noteSave', { tieuDe: 'Ghi chú thử', noiDung: 'x' }, b.tk, 'op-dup'));
  assert.equal(c.dup, true);
  assert.equal(c.ghiChu.id, a.ghiChu.id);
  assert.equal(ok(b.call('data', {}, b.tk)).ghiChu.length, 1);
});

test('ghi chú: bản dịch sửa tay không bị dịch đè khi sửa chữ gốc; xoá bản dịch thì dịch lại', () => {
  const b = setup('demo');
  const x = ok(b.call('noteSave', { tieuDe: 'Ghi chú thử', noiDung: 'abc' }, b.tk)).ghiChu;
  assert.equal(x.tieuDeDich, '测试笔记');
  const tay = ok(b.call('noteSave', { id: x.id, tieuDe: 'Ghi chú thử', tieuDeDich: '我改的翻译', noiDung: 'abc' }, b.tk)).ghiChu;
  assert.equal(tay.tieuDeDich, '我改的翻译');
  assert.equal(tay.dichTay.tieuDe, 1);
  const sua = ok(b.call('noteSave', { id: x.id, tieuDe: 'Thay lọc mực', noiDung: 'abc' }, b.tk)).ghiChu;
  assert.equal(sua.tieuDeDich, '我改的翻译', 'đã sửa tay thì không dịch đè');
  const lai = ok(b.call('noteSave', { id: x.id, tieuDe: 'Thay lọc mực', tieuDeDich: '', noiDung: 'abc' }, b.tk)).ghiChu;
  assert.equal(lai.tieuDeDich, '更换墨水过滤器');
  assert.equal(lai.dichTay.tieuDe, undefined);
});

test('ghi chú: chữ bắt đầu bằng = + - @ được chèn dấu nháy trên sheet, app vẫn thấy đúng chữ gõ', () => {
  const b = setup();
  const x = ok(b.call('noteSave', { tieuDe: '=HYPERLINK("x")', noiDung: '-24V nối J53', the: ['+tag'] }, b.tk)).ghiChu;
  // Dòng gửi xuống sheet phải có dấu nháy đứng trước (Sheets coi là chữ, không chạy công thức)
  const dong = b.ctx.thanhDong('GhiChu', { tieuDe: '=HYPERLINK("x")', noiDung: '-24V', maMay: '@abc', the: '+1' });
  assert.equal(dong[1], '\'=HYPERLINK("x")');
  assert.equal(dong[3], "'-24V");
  assert.equal(dong[7], "'@abc");
  assert.equal(rawRows(b, 'GhiChu')[0][1], '=HYPERLINK("x")', 'ô lưu đúng chữ đã gõ');
  assert.equal(x.tieuDe, '=HYPERLINK("x")');
  assert.equal(ok(b.call('data', {}, b.tk)).ghiChu[0].noiDung, '-24V nối J53');
});

test('ghi chú: ảnh lưu Drive riêng tư, đọc qua máy chủ, xoá bớt ảnh được, không đọc được tệp lạ', () => {
  const b = setup();
  const x = ok(b.call('noteSave', { tieuDe: 'Có ảnh', anhMoi: [{ mime: 'image/jpeg', b64: b64('anh-1') }, { mime: 'image/png', b64: b64('anh-2') }] }, b.tk)).ghiChu;
  assert.equal(x.anh.length, 2);
  const f = b.ctx.DriveApp.getFileById(x.anh[0]);
  assert.equal(f.shared, false, 'ảnh không được chia sẻ công khai');
  const a = ok(b.call('photo', { id: x.anh[0] }, b.tk));
  assert.equal(Buffer.from(a.b64, 'base64').toString(), 'anh-1');
  const bot = ok(b.call('noteSave', { id: x.id, tieuDe: 'Có ảnh', anh: [x.anh[1]] }, b.tk)).ghiChu;
  assert.deepEqual(bot.anh, [x.anh[1]]);
  err(b.call('photo', { id: x.anh[0] }, b.tk), 'KHONG_THAY');
  err(b.call('noteSave', { tieuDe: 'Ảnh rỗng', anhMoi: [{ mime: 'image/jpeg', b64: '' }] }, b.tk), 'ANH_RONG');
});

test('ghi chú: xoá chỉ đánh dấu Xoa = 1, dòng vẫn còn trên sheet; sửa ghi chú đã xoá bị chặn', () => {
  const b = setup();
  const x = ok(b.call('noteSave', { tieuDe: 'Sẽ xoá' }, b.tk)).ghiChu;
  ok(b.call('noteDelete', { id: x.id }, b.tk));
  assert.equal(ok(b.call('noteDelete', { id: x.id }, b.tk)).dup, true);
  assert.equal(rawRows(b, 'GhiChu').length, 1);
  assert.equal(rawRows(b, 'GhiChu')[0][11], 1);
  assert.equal(ok(b.call('data', {}, b.tk)).ghiChu.length, 0);
  err(b.call('noteSave', { id: x.id, tieuDe: 'Sửa lại' }, b.tk), 'DA_XOA');
  err(b.call('noteDelete', { id: 'GCKHONGCO' }, b.tk), 'KHONG_THAY');
});

test('nhật ký sửa đổi ghi đủ trước/sau cho tạo, sửa, xoá', () => {
  const b = setup();
  const x = ok(b.call('noteSave', { tieuDe: 'Bản 1' }, b.tk)).ghiChu;
  ok(b.call('noteSave', { id: x.id, tieuDe: 'Bản 2' }, b.tk));
  ok(b.call('noteDelete', { id: x.id }, b.tk));
  const nk = ok(b.call('audit', { bang: 'GhiChu', khoa: x.id }, b.tk)).nhatKy;
  assert.deepEqual(nk.map((n) => n.hanhDong), ['xoa', 'sua', 'tao']);
  assert.match(nk[1].truoc, /Bản 1/);
  assert.match(nk[1].sau, /Bản 2/);
  assert.equal(nk[2].truoc, '');
});

test('nhóm tài liệu: thêm có tự dịch, chặn trùng tên, không ẩn được nhóm còn tài liệu', () => {
  const b = setup('demo');
  const n = ok(b.call('groupSave', { ten: 'Bảo trì' }, b.tk, 'op-g1')).nhom;
  assert.equal(n.tenZh, '维护');
  assert.equal(ok(b.call('groupSave', { ten: 'Bảo trì' }, b.tk, 'op-g1')).dup, true);
  err(b.call('groupSave', { ten: 'bảo trì' }, b.tk), 'TRUNG');
  err(b.call('groupSave', { id: 'NH02', ten: 'Bản vẽ điện', hoatDong: 0 }, b.tk), 'CON_TL');
  ok(b.call('groupSave', { id: n.id, ten: 'Bảo trì', hoatDong: 0 }, b.tk));
  assert.ok(!ok(b.call('data', {}, b.tk)).nhom.some((x) => x.id === n.id));
});

test('tài liệu: tải tệp lên Drive riêng tư, tự dịch tên, chặn tệp rỗng, quá lớn, sai nhóm', () => {
  const b = setup('demo');
  const t = ok(b.call('docUpload', { ten: 'Quy trình thay lọc mẫu', nhom: 'NH03', tenTep: 'quy-trinh.pdf', mime: 'application/pdf', b64: b64('%PDF-1.4 test'), the: 'lọc' }, b.tk, 'op-u1')).taiLieu;
  assert.equal(t.tenDich, '换滤芯规程样本');
  assert.equal(t.kieu, 'FILE');
  assert.equal(t.phienBan, 1);
  assert.equal(t.hienHanh, true);
  assert.equal(b.ctx.DriveApp.getFileById(t.fileId).shared, false);
  assert.equal(Buffer.from(ok(b.call('docGet', { id: t.id }, b.tk)).b64, 'base64').toString(), '%PDF-1.4 test');
  assert.equal(ok(b.call('docUpload', { ten: 'x', nhom: 'NH03', b64: b64('y') }, b.tk, 'op-u1')).dup, true);
  err(b.call('docUpload', { ten: 'Rỗng', nhom: 'NH03', b64: '' }, b.tk), 'TEP_RONG');
  err(b.call('docUpload', { ten: 'Sai nhóm', nhom: 'NH99', b64: b64('a') }, b.tk), 'NHOM');
  const lon = Buffer.alloc(25 * 1024 * 1024 + 1).toString('base64');
  err(b.call('docUpload', { ten: 'Quá lớn', nhom: 'NH03', b64: lon }, b.tk), 'TEP_LON');
});

test('tài liệu: phiên bản mới thành bản hiệu lực; chọn lại bản cũ; xoá bản hiệu lực thì bản mới nhất còn lại lên thay', () => {
  const b = setup('demo');
  const v3 = ok(b.call('docUpload', { maTL: 'MTTEST01', ten: 'Sơ đồ đi dây mẫu', nhom: 'NH02', tenTep: 'v3.pdf', mime: 'application/pdf', b64: b64('v3') }, b.tk)).taiLieu;
  assert.equal(v3.phienBan, 3);
  let ds = ok(b.call('data', {}, b.tk)).taiLieu.filter((x) => x.maTL === 'MTTEST01');
  assert.deepEqual(ds.filter((x) => x.hienHanh).map((x) => x.id), [v3.id], 'chỉ một bản hiệu lực');
  ds = ok(b.call('docCurrent', { id: 'TLTEST01' }, b.tk)).taiLieu;
  assert.deepEqual(ds.filter((x) => x.hienHanh).map((x) => x.id), ['TLTEST01']);
  ds = ok(b.call('docDelete', { id: 'TLTEST01' }, b.tk)).taiLieu;
  assert.deepEqual(ds.filter((x) => x.hienHanh).map((x) => x.id), [v3.id]);
  assert.equal(rawRows(b, 'TaiLieu').filter((r) => r[0] === 'TLTEST01')[0][17], 1, 'không xoá dòng, chỉ đánh dấu Xoa');
  err(b.call('docGet', { id: 'TLTEST01' }, b.tk), 'KHONG_THAY');
  err(b.call('docUpload', { maTL: 'MTKHONGCO', ten: 'x', nhom: 'NH02', b64: b64('a') }, b.tk), 'KHONG_THAY');
});

test('tài liệu: link Drive, sửa tên/nhóm/thẻ, link sai báo lỗi, link không tải tệp được', () => {
  const b = setup('demo');
  err(b.call('docLink', { ten: 'Link sai', nhom: 'NH01', url: 'javascript:alert(1)' }, b.tk), 'LINK');
  const l = ok(b.call('docLink', { ten: 'Sổ tay đầu in mẫu', nhom: 'NH01', url: 'https://drive.google.com/file/d/TEST-2/view' }, b.tk)).taiLieu;
  assert.equal(l.kieu, 'LINK');
  err(b.call('docGet', { id: l.id }, b.tk), 'KHONG_TEP');
  const s = ok(b.call('docSave', { id: l.id, ten: 'Tên mới', tenDich: '新名称', nhom: 'NH04', the: ['a', 'b'] }, b.tk)).taiLieu;
  assert.equal(s.ten, 'Tên mới'); assert.equal(s.tenDich, '新名称'); assert.equal(s.nhom, 'NH04'); assert.deepEqual(s.the, ['a', 'b']);
  const s2 = ok(b.call('docSave', { id: l.id, ten: 'Tên khác nữa' }, b.tk)).taiLieu;
  assert.equal(s2.tenDich, '新名称', 'tên dịch sửa tay giữ nguyên');
  err(b.call('docSave', { id: l.id, nhom: 'NH99' }, b.tk), 'NHOM');
  err(b.call('docSave', { id: l.id, ten: '' }, b.tk), 'TRONG');
});

test('bảng dây: thêm có tự dịch tín hiệu, chặn trùng số dây trên cùng tờ, chặn tài liệu không tồn tại', () => {
  const b = setup('demo');
  const d = ok(b.call('wireSave', { soDay: 'TEST-201', banVe: 'TEST-BV01', to: '7', tuDiem: 'A1', denDiem: 'B2', mau: 'Đỏ', tinHieu: 'Mass chung', taiLieuId: 'TLTEST02', trang: 1 }, b.tk, 'op-w1')).day;
  assert.equal(d.tinHieuZh, '公共地线');
  assert.equal(ok(b.call('wireSave', { soDay: 'khác' }, b.tk, 'op-w1')).dup, true);
  err(b.call('wireSave', { soDay: 'test-201', banVe: 'TEST-BV01', to: '7' }, b.tk), 'TRUNG');
  ok(b.call('wireSave', { soDay: 'TEST-201', banVe: 'TEST-BV01', to: '8' }, b.tk));
  err(b.call('wireSave', { soDay: '' }, b.tk), 'TRONG');
  err(b.call('wireSave', { soDay: 'X1', taiLieuId: 'TLKHONGCO' }, b.tk), 'KHONG_THAY');
  const sua = ok(b.call('wireSave', { id: d.id, soDay: 'TEST-201', banVe: 'TEST-BV01', to: '7', tinHieu: 'Nối đất' }, b.tk)).day;
  assert.equal(sua.tinHieuZh, '接地');
  ok(b.call('wireDelete', { id: d.id }, b.tk));
  assert.ok(!ok(b.call('data', {}, b.tk)).dayDien.some((x) => x.id === d.id));
});

test('bảng dây: nhập Excel cập nhật dòng trùng, thêm dòng mới, báo dòng lỗi mà không dừng cả lượt', () => {
  const b = setup('demo');
  const r = ok(b.call('wireImport', { tenTep: 'TEST-day.xlsx', rows: [
    { soDay: 'TEST-101', banVe: 'TEST-BV01', to: '5', tuDiem: 'PS2-L', denDiem: 'TB1-2', mau: 'Cam/Đen', tinHieu: 'Nguồn 24 VDC' },
    { soDay: 'TEST-301', banVe: 'TEST-BV01', to: '9', tuDiem: 'X1', denDiem: 'X2', tinHieu: 'Nối đất', tinHieuZh: '手改翻译' },
    { soDay: '', banVe: 'TEST-BV01' },
    { soDay: '=CMD()', banVe: 'TEST-BV01', to: '9' }
  ] }, b.tk, 'op-i1'));
  assert.equal(r.them, 2); assert.equal(r.sua, 1);
  assert.deepEqual(r.loi.map((x) => x.dong), [4]);
  const ds = r.dayDien;
  assert.equal(ds.find((x) => x.soDay === 'TEST-101').denDiem, 'TB1-2');
  const moi = ds.find((x) => x.soDay === 'TEST-301');
  assert.equal(moi.tinHieuZh, '手改翻译');
  assert.equal(moi.dichTay.tinHieu, 1);
  assert.ok(ds.some((x) => x.soDay === '=CMD()'), 'số dây dạng công thức vẫn lưu như chữ');
  assert.equal(b.ctx.thanhDong('DayDien', { soDay: '=CMD()' })[1], "'=CMD()");
  assert.equal(ok(b.call('wireImport', { rows: [{ soDay: 'Z' }] }, b.tk, 'op-i1')).dup, true);
  err(b.call('wireImport', { rows: [] }, b.tk), 'TRONG');
});

test('bộ thông số tính toán: lưu được, chặn số vô lý, không xoá bộ cuối cùng', () => {
  const b = setup();
  const c0 = ok(b.call('data', {}, b.tk)).cauHinh[0];
  const p = Object.assign({}, c0, { id: '', ten: 'Chạy 800', tocDo: 800 });
  const c = ok(b.call('cfgSave', p, b.tk, 'op-c1')).cauHinh;
  assert.equal(c.tocDo, 800);
  assert.equal(ok(b.call('cfgSave', p, b.tk, 'op-c1')).dup, true);
  err(b.call('cfgSave', Object.assign({}, p, { divider: 0 }), b.tk), 'SO');
  err(b.call('cfgSave', Object.assign({}, p, { soCanh: 3 }), b.tk), 'SO');
  err(b.call('cfgSave', Object.assign({}, p, { duongKinh: 'abc' }), b.tk), 'SO');
  err(b.call('cfgSave', Object.assign({}, p, { ten: '' }), b.tk), 'TRONG');
  ok(b.call('cfgDelete', { id: c.id }, b.tk));
  err(b.call('cfgDelete', { id: c0.id }, b.tk), 'CON_MOT');
});

// ===== v1.1.0: chuyền → sản phẩm → thông số (theo màn hình bộ điều khiển), có lịch sử =====
const TS1 = { apDung: '2026-11-03', encDir: 'Forward', encDecode: 'All Four Edges', encDPI: '112,3', divider: '6', triggerMode: 'Once per Image', fireMode: 'External',
  formDelay: '0.5', align: '0, 121 243/364', registration: '0', volt: '98/98/99/98', meniscus: '5,02', purgeShort: '1.5', purgeLong: '3.5', nhietTam: '125',
  nhietBinh1: '120', lois1: '50', muc1: 'TEST-MUC', tocDo: '900' };
const spMoi = (b, ma, op) => ok(b.call('productSave', { ma, ten: 'Băng 330 mm', daiSP: '330' }, b.tk, op)).sanPham;

test('chuyền: lần đầu tạo sẵn 9 chuyền (1 màu 01/09/21/16, 2 màu 23/06/08/27/18), mã giữ số 0 đầu, 2 màu có PB1 xanh/PB2 tím', () => {
  const b = setup();
  const d = ok(b.call('data', {}, b.tk));
  assert.deepEqual(d.chuyen.map((c) => c.ma), ['01', '09', '21', '16', '23', '06', '08', '27', '18']);
  assert.deepEqual(d.chuyen.map((c) => c.soMau), [1, 1, 1, 1, 2, 2, 2, 2, 2]);
  assert.match(d.chuyen[4].mauPB2, /Tím/);
  assert.deepEqual([d.sanPham, d.thongSo, d.chaySP, d.chuyenSP], [[], [], [], []]);
  ok(b.call('data', {}, b.tk));
  assert.equal(rawRows(b, 'Chuyen').length, 9, 'tải lại không tạo thêm chuyền');
});

test('chuyền: thêm, chặn trùng mã, số màu 1|2, ghi seri/ngày thay đầu in (nhật ký giữ bản cũ), ngừng dùng thì ẩn', () => {
  const b = setup();
  ok(b.call('data', {}, b.tk));
  const c = ok(b.call('lineSave', { ma: '30', soMau: 1, mauPB2: 'Tím' }, b.tk, 'op-l1')).chuyen;
  assert.equal(c.mauPB2, '', 'máy 1 màu không có PB2');
  assert.equal(ok(b.call('lineSave', { ma: '30', soMau: 2 }, b.tk, 'op-l1')).dup, true);
  err(b.call('lineSave', { ma: '01', soMau: 1 }, b.tk), 'TRUNG');
  err(b.call('lineSave', { ma: '31', soMau: 3 }, b.tk), 'SO');
  err(b.call('lineSave', { ma: '', soMau: 1 }, b.tk), 'TRONG');
  err(b.call('lineSave', { id: c.id, ma: '30', soMau: 1, thayDau: '2026-13-01' }, b.tk), 'NGAY');
  ok(b.call('lineSave', { id: c.id, ma: '30', soMau: 1, seriDau: 'TEST-SN-1', thayDau: '2026-10-01' }, b.tk));
  ok(b.call('lineSave', { id: c.id, ma: '30', soMau: 1, seriDau: 'TEST-SN-2', thayDau: '2026-11-01' }, b.tk));
  const nk = ok(b.call('audit', { bang: 'Chuyen', khoa: c.id }, b.tk)).nhatKy;
  assert.match(nk[0].truoc, /TEST-SN-1/); assert.match(nk[0].sau, /TEST-SN-2/);
  ok(b.call('lineSave', { id: c.id, ma: '30', soMau: 1, hoatDong: 0 }, b.tk));
  assert.ok(!ok(b.call('data', {}, b.tk)).chuyen.some((x) => x.ma === '30'));
});

test('sản phẩm: mã + tên, tự dịch tên, chặn trùng mã, chiều dài phải là số; gửi lại cùng opId không trùng', () => {
  const b = setup('demo');
  const x = spMoi(b, 'TEST-SP09', 'op-s1');
  assert.equal(x.id, 'SPOPS1'); assert.equal(x.tenDich, '330毫米卫生巾'); assert.equal(x.daiSP, '330');
  assert.equal(ok(b.call('productSave', { ma: 'TEST-SP09', ten: 'x' }, b.tk, 'op-s1')).dup, true);
  err(b.call('productSave', { ma: 'test-sp09', ten: 'Khác' }, b.tk), 'TRUNG');
  err(b.call('productSave', { ma: 'TEST-SP10', ten: '' }, b.tk), 'TRONG');
  err(b.call('productSave', { ma: 'TEST-SP10', ten: 'A', daiSP: 'dài' }, b.tk), 'SO');
  const y = ok(b.call('productSave', { id: x.id, ma: 'TEST-SP09', ten: 'Băng 330 mm', tenDich: '夜用330（手改）', daiSP: '330' }, b.tk)).sanPham;
  assert.deepEqual(y.dichTay, { ten: 1 });
  assert.equal(ok(b.call('productSave', { id: x.id, ma: 'TEST-SP09', ten: 'Băng 290 mm', daiSP: '290' }, b.tk)).sanPham.tenDich, '夜用330（手改）', 'sửa tay thì không dịch đè');
});

test('gắn sản phẩm vào chuyền, chuyển sản phẩm đang chạy (có lịch sử), không gỡ được sản phẩm đang chạy', () => {
  const b = setup('demo');
  const x = spMoi(b, 'TEST-SP09');
  ok(b.call('lineProduct', { chuyen: 'CV16', sanPham: x.id }, b.tk));
  ok(b.call('lineProduct', { chuyen: 'CV16', sanPham: x.id }, b.tk));
  let d = ok(b.call('data', {}, b.tk));
  assert.equal(d.chuyenSP.filter((l) => l.chuyen === 'CV16').length, 1, 'gắn lại không tạo trùng');
  const r = ok(b.call('runSet', { chuyen: 'CV16', sanPham: x.id, tuNgay: '2026-11-03' }, b.tk, 'op-r1')).chaySP;
  assert.equal(ok(b.call('runSet', { chuyen: 'CV16', sanPham: x.id, tuNgay: '2026-11-03' }, b.tk, 'op-r1')).dup, true);
  assert.equal(r.sanPham, x.id);
  err(b.call('lineProduct', { chuyen: 'CV16', sanPham: x.id, hoatDong: 0 }, b.tk), 'DANG_CHAY');
  // Chuyển chuyền 23 sang SP07 (chưa từng chạy) rồi gỡ SP06 khỏi chuyền
  ok(b.call('runSet', { chuyen: 'CV23', sanPham: 'SPTEST07', tuNgay: '2026-11-04' }, b.tk));
  ok(b.call('lineProduct', { chuyen: 'CV23', sanPham: 'SPTEST06', hoatDong: 0 }, b.tk));
  d = ok(b.call('data', {}, b.tk));
  assert.ok(!d.chuyenSP.some((l) => l.chuyen === 'CV23' && l.sanPham === 'SPTEST06'));
  assert.equal(d.chaySP.filter((c) => c.chuyen === 'CV23').length, 3, 'lịch sử chạy giữ đủ');
  err(b.call('runSet', { chuyen: 'CV23', sanPham: 'SPKHONG', tuNgay: '2026-11-04' }, b.tk), 'KHONG_THAY');
  err(b.call('runSet', { chuyen: 'CV23', sanPham: 'SPTEST05', tuNgay: '' }, b.tk), 'TRONG');
});

test('thông số: mỗi lần lưu là một dòng mới theo chuyền + sản phẩm, chuẩn hoá số/dãy JA, tự dịch lý do, opId không trùng', () => {
  const b = setup('demo');
  const truoc = rawRows(b, 'ThongSo').length;
  const x = ok(b.call('paramSave', Object.assign({ chuyen: 'CV21', sanPham: 'SPTEST01', ghiChu: 'Thông số ban đầu' }, TS1), b.tk, 'op-t1')).thongSo;
  assert.equal(x.id, 'TSOPT1');
  assert.equal(x.meniscus, '5.02'); assert.equal(x.encDPI, '112.3');
  assert.equal(x.align, '0/121/243/364');
  assert.equal(x.ghiChuDich, '初始参数');
  assert.equal(x.lungVac, '', 'ô trống giữ trống, không thành 0');
  assert.equal(ok(b.call('paramSave', Object.assign({ chuyen: 'CV21', sanPham: 'SPTEST01' }, TS1), b.tk, 'op-t1')).dup, true);
  ok(b.call('paramSave', Object.assign({ chuyen: 'CV21', sanPham: 'SPTEST01' }, TS1, { volt: '100/100/100/100' }), b.tk, 'op-t2'));
  assert.equal(rawRows(b, 'ThongSo').length, truoc + 2, 'không sửa dòng cũ, chỉ thêm dòng');
  const ds = ok(b.call('data', {}, b.tk)).thongSo.filter((t) => t.chuyen === 'CV21' && t.sanPham === 'SPTEST01');
  assert.deepEqual(ds.map((t) => t.volt), ['98/98/99/98', '100/100/100/100']);
  // Cùng sản phẩm ở chuyền khác là bộ thông số khác; lưu thông số cho SP chưa gắn thì tự gắn vào chuyền
  ok(b.call('paramSave', Object.assign({ chuyen: 'CV16', sanPham: 'SPTEST01' }, TS1), b.tk));
  assert.ok(ok(b.call('data', {}, b.tk)).chuyenSP.some((l) => l.chuyen === 'CV16' && l.sanPham === 'SPTEST01'));
});

test('thông số: máy 1 màu chỉ JA1–4 và bỏ PB2; máy 2 màu đủ JA1–8 và 2 bình; bản dịch lý do sửa tay được giữ', () => {
  const b = setup('demo');
  err(b.call('paramSave', Object.assign({ chuyen: 'CV01', sanPham: 'SPTEST01' }, TS1, { align: '1/2/3/4/5' }), b.tk), 'SO');
  const m1 = ok(b.call('paramSave', Object.assign({ chuyen: 'CV01', sanPham: 'SPTEST01' }, TS1, { nhietBinh2: '130', muc2: 'TEST-TIM' }), b.tk)).thongSo;
  assert.equal(m1.nhietBinh2, ''); assert.equal(m1.muc2, ''); assert.equal(m1.soMau, 1);
  const m2 = ok(b.call('paramSave', Object.assign({ chuyen: 'CV23', sanPham: 'SPTEST05' }, TS1, { align: '0/121/243/364/520/641/763/884', volt: '98/98/99/98/104/103/104/103',
    nhietBinh2: '121', lois2: '50', muc2: 'TEST-TIM', ghiChu: 'PB2 in mờ, tăng áp', ghiChuDich: '手改' }), b.tk)).thongSo;
  assert.equal(m2.soMau, 2); assert.equal(m2.volt.split('/').length, 8); assert.equal(m2.nhietBinh2, '121'); assert.equal(m2.muc2, 'TEST-TIM');
  assert.equal(m2.ghiChuDich, '手改'); assert.deepEqual(m2.dichTay, { ghiChu: 1 });
  err(b.call('paramSave', Object.assign({ chuyen: 'CV23', sanPham: 'SPTEST05' }, TS1, { align: '1/2/3/4/5/6/7/8/9' }), b.tk), 'SO');
});

test('thông số: chặn số ngoài khoảng, lựa chọn lạ, ngày sai, chuyền/SP không có; chữ = + - @ được chèn nháy', () => {
  const b = setup('demo');
  const p = (o) => Object.assign({ chuyen: 'CV01', sanPham: 'SPTEST01' }, TS1, o);
  err(b.call('paramSave', p({ volt: '98/500' }), b.tk), 'SO');
  err(b.call('paramSave', p({ align: '12.5' }), b.tk), 'SO');
  err(b.call('paramSave', p({ meniscus: 'năm' }), b.tk), 'SO');
  err(b.call('paramSave', p({ divider: '0' }), b.tk), 'SO');
  err(b.call('paramSave', p({ purgeLong: '30' }), b.tk), 'SO');
  err(b.call('paramSave', p({ encDecode: 'Three Edges' }), b.tk), 'SO');
  err(b.call('paramSave', p({ apDung: '' }), b.tk), 'TRONG');
  err(b.call('paramSave', p({ apDung: '2026-02-31' }), b.tk), 'NGAY');
  err(b.call('paramSave', p({ chuyen: 'CVKHONG' }), b.tk), 'KHONG_THAY');
  err(b.call('paramSave', p({ sanPham: 'SPKHONG' }), b.tk), 'KHONG_THAY');
  const x = ok(b.call('paramSave', p({ muc1: '=TEST', ghiChu: '-5V' }), b.tk)).thongSo;
  assert.equal(x.muc1, '=TEST'); assert.equal(x.ghiChu, '-5V');
  const cot = b.ctx.BANG.ThongSo, dong = b.ctx.thanhDong('ThongSo', x);
  assert.equal(dong[cot.indexOf('Muc1')], "'=TEST");
  assert.equal(dong[cot.indexOf('GhiChu')], "'-5V");
});

test('thông số: xoá lần ghi nhầm chỉ đánh dấu Xoa = 1, có nhật ký; mọi thao tác mới đều cần đăng nhập', () => {
  const b = setup('demo');
  const x = ok(b.call('paramSave', Object.assign({ chuyen: 'CV01', sanPham: 'SPTEST01' }, TS1), b.tk)).thongSo;
  ok(b.call('paramDelete', { id: x.id }, b.tk));
  assert.ok(!ok(b.call('data', {}, b.tk)).thongSo.some((t) => t.id === x.id));
  assert.ok(rawRows(b, 'ThongSo').some((r) => r[0] === x.id), 'dòng vẫn còn trên sheet');
  err(b.call('paramDelete', { id: 'TSKHONG' }, b.tk), 'KHONG_THAY');
  const nk = ok(b.call('audit', { bang: 'ThongSo', khoa: x.id }, b.tk)).nhatKy;
  assert.deepEqual(nk.map((n) => n.hanhDong), ['xoa', 'tao']);
  for (const a of ['paramSave', 'paramDelete', 'lineSave', 'productSave', 'lineProduct', 'runSet']) err(b.call(a, {}, 'gia.mao'), 'HET_PHIEN');
});

// ===== v1.2.0: bảng chương trình PLC theo chuyền + dịch một dòng =====
const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
test('bảng chương trình: tải lên cho chuyền, tự tạo nhóm "Chương trình PLC", tải lại cùng chuyền thành phiên bản mới, opId không trùng', () => {
  const b = setup();
  ok(b.call('data', {}, b.tk));
  const r1 = ok(b.call('plcUpload', { chuyen: 'PL06', tenTep: 'VKY06.xlsx', mime: XLSX_MIME, b64: b64('PK-gia') }, b.tk, 'op-p1'));
  assert.equal(r1.bangMay.chuyen, 'PL06'); assert.equal(r1.taiLieu.phienBan, 1); assert.equal(r1.taiLieu.ten, 'Bảng chương trình 06');
  assert.equal(ok(b.call('plcUpload', { chuyen: 'PL06', tenTep: 'VKY06.xlsx', mime: XLSX_MIME, b64: b64('PK-gia') }, b.tk, 'op-p1')).dup, true);
  let d = ok(b.call('data', {}, b.tk));
  const nh = d.nhom.find((n) => n.ten === 'Chương trình PLC');
  assert.ok(nh, 'phải có nhóm Chương trình PLC'); assert.equal(nh.tenZh, 'PLC程序'); assert.equal(r1.taiLieu.nhom, nh.id);
  const r2 = ok(b.call('plcUpload', { chuyen: 'PL06', tenTep: 'VKY06-moi.xlsx', mime: XLSX_MIME, b64: b64('PK-moi') }, b.tk));
  assert.equal(r2.bangMay.id, r1.bangMay.id); assert.equal(r2.taiLieu.maTL, r1.taiLieu.maTL); assert.equal(r2.taiLieu.phienBan, 2);
  d = ok(b.call('data', {}, b.tk));
  assert.equal(d.bangMay.length, 1); assert.equal(d.nhom.filter((n) => n.ten === 'Chương trình PLC').length, 1, 'không tạo nhóm trùng');
  assert.equal(d.taiLieu.find((t) => t.maTL === r1.taiLieu.maTL && t.hienHanh).tenTep, 'VKY06-moi.xlsx');
  err(b.call('plcUpload', { chuyen: 'PLKHONG', tenTep: 'a.xlsx', mime: XLSX_MIME, b64: b64('x') }, b.tk), 'KHONG_THAY');
  err(b.call('plcUpload', { chuyen: 'PL23', tenTep: 'a.xlsx', mime: XLSX_MIME, b64: '' }, b.tk), 'TEP_RONG');
});

test('bảng chương trình: gỡ khỏi chuyền chỉ đánh dấu xoá (tệp vẫn ở Tài liệu), có nhật ký; cần đăng nhập', () => {
  const b = setup('demo');
  let d = ok(b.call('data', {}, b.tk));
  assert.deepEqual(d.bangMay.map((x) => x.chuyen).sort(), ['PL06', 'PL23']);
  ok(b.call('plcDelete', { id: 'BMTEST01' }, b.tk));
  d = ok(b.call('data', {}, b.tk));
  assert.deepEqual(d.bangMay.map((x) => x.chuyen), ['PL23']);
  assert.ok(d.taiLieu.some((t) => t.id === 'TLPLC01'), 'tệp vẫn còn ở Tài liệu');
  assert.ok(rawRows(b, 'BangMay').some((r) => r[0] === 'BMTEST01'));
  assert.deepEqual(ok(b.call('audit', { bang: 'BangMay', khoa: 'BMTEST01' }, b.tk)).nhatKy.map((n) => n.hanhDong), ['xoa']);
  err(b.call('plcDelete', { id: 'BMKHONG' }, b.tk), 'KHONG_THAY');
  for (const a of ['plcUpload', 'plcDelete', 'translate']) err(b.call(a, {}, 'gia.mao'), 'HET_PHIEN');
});

test('dịch một dòng: chữ Trung sang tiếng Việt; rỗng báo lỗi; Google Dịch lỗi thì báo rõ, không trả chữ rỗng', () => {
  const b = setup('demo');
  assert.equal(ok(b.call('translate', { text: 'X1002 | 粉碎机异常 | Y1002 | 粉碎机启动' }, b.tk)).dich, 'X1002 | Máy nghiền lỗi | Y1002 | Khởi động máy nghiền');
  err(b.call('translate', { text: '  ' }, b.tk), 'TRONG');
  b.ctx.__dich.loi = true;
  err(b.call('translate', { text: '粉碎机异常' }, b.tk), 'DICH');
});

// ===== v1.3.0: chuyền PLC tách riêng khỏi chuyền máy in =====
test('chuyền PLC: lần đầu tạo sẵn 16 chuyền theo đúng thứ tự, tách riêng 9 chuyền máy in', () => {
  const b = setup();
  const d = ok(b.call('data', {}, b.tk));
  assert.deepEqual(d.chuyenPLC.map((c) => c.ma), ['01', '02', '03', '04', '09', '10', '15', '21', '23', '06', '08', '12', '17', '18', '16', '13']);
  assert.equal(d.chuyen.length, 9, 'chuyền máy in giữ nguyên 9');
  ok(b.call('data', {}, b.tk));
  assert.equal(rawRows(b, 'ChuyenPLC').length, 16, 'tải lại không tạo thêm');
  err(b.call('plcUpload', { chuyen: 'CV06', tenTep: 'a.xlsx', mime: XLSX_MIME, b64: b64('x') }, b.tk), 'KHONG_THAY');
});

test('nâng cấp từ v1.2.0: bảng đã gắn với chuyền máy in (CV06) tự chuyển sang chuyền PLC cùng mã, không phải tải lại', () => {
  const b = setup();
  ok(b.call('data', {}, b.tk));
  // Giả lập dữ liệu v1.2.0: dòng BangMay trỏ vào chuyền máy in CV06 và CV27 (27 chưa có trong danh sách PLC)
  const r = ok(b.call('plcUpload', { chuyen: 'PL06', tenTep: 'VKY06.xlsx', mime: XLSX_MIME, b64: b64('PK') }, b.tk)).bangMay;
  const sh = b.ctx.SpreadsheetApp.getActive().getSheetByName('BangMay'), cot = b.ctx.BANG.BangMay.indexOf('Chuyen');
  sh.data[1][cot] = 'CV06';
  sh.data[2] = ['BMCU27', 'CV27', 'MTCU27', '2026-11-04 10:00:00', '', 0];
  const d = ok(b.call('data', {}, b.tk));
  assert.equal(d.bangMay.find((x) => x.id === r.id).chuyen, 'PL06');
  const c27 = d.chuyenPLC.find((c) => c.ma === '27');
  assert.ok(c27, 'chuyền 27 được thêm vào danh sách PLC');
  assert.equal(d.bangMay.find((x) => x.id === 'BMCU27').chuyen, c27.id);
  assert.deepEqual(ok(b.call('audit', { bang: 'BangMay', khoa: r.id }, b.tk)).nhatKy.map((n) => n.hanhDong)[0], 'nang_cap');
  ok(b.call('data', {}, b.tk));
  assert.equal(rawRows(b, 'ChuyenPLC').length, 17, 'chạy lại không thêm trùng');
});

test('chuyền PLC: thêm/sửa, chặn trùng mã, không ngừng dùng chuyền còn bảng chương trình', () => {
  const b = setup('demo');
  const c = ok(b.call('plcLineSave', { ma: '30' }, b.tk, 'op-c1')).chuyenPLC;
  assert.equal(ok(b.call('plcLineSave', { ma: '30' }, b.tk, 'op-c1')).dup, true);
  err(b.call('plcLineSave', { ma: '06' }, b.tk), 'TRUNG');
  err(b.call('plcLineSave', { ma: '' }, b.tk), 'TRONG');
  err(b.call('plcLineSave', { id: 'PL06', ma: '06', hoatDong: 0 }, b.tk), 'CON_BANG');
  ok(b.call('plcLineSave', { id: c.id, ma: '30', hoatDong: 0 }, b.tk));
  assert.ok(!ok(b.call('data', {}, b.tk)).chuyenPLC.some((x) => x.ma === '30'));
  err(b.call('plcLineSave', {}, 'gia.mao'), 'HET_PHIEN');
});

// ===== v1.4.0: ghi chú theo địa chỉ PLC, có lịch sử =====
test('ghi chú địa chỉ PLC: mỗi lần lưu là một dòng mới (lịch sử), địa chỉ viết hoa bỏ dấu cách, tự dịch, opId không trùng', () => {
  const b = setup('demo');
  const x = ok(b.call('plcNoteSave', { chuyen: 'PL06', diaChi: ' m 570 ', noiDung: 'Đã đổi sang cảm biến mới' }, b.tk, 'op-g1')).ghiChuPLC;
  assert.equal(x.id, 'GPOPG1'); assert.equal(x.diaChi, 'M570'); assert.equal(x.noiDungDich, '已更换为新传感器');
  assert.equal(ok(b.call('plcNoteSave', { chuyen: 'PL06', diaChi: 'M570', noiDung: 'x' }, b.tk, 'op-g1')).dup, true);
  ok(b.call('plcNoteSave', { chuyen: 'PL06', diaChi: 'M570', noiDung: 'Thêm nút dừng phụ' }, b.tk));
  ok(b.call('plcNoteSave', { chuyen: 'PL23', diaChi: 'M570', noiDung: 'Chuyền khác' }, b.tk));
  const ds = ok(b.call('data', {}, b.tk)).ghiChuPLC.filter((g) => g.chuyen === 'PL06' && g.diaChi === 'M570');
  assert.deepEqual(ds.map((g) => g.noiDung), ['Đã đổi sang cảm biến mới', 'Thêm nút dừng phụ'], 'giữ cả hai lần ghi');
  assert.equal(rawRows(b, 'GhiChuPLC').length, 3);
  const tay = ok(b.call('plcNoteSave', { chuyen: 'PL06', diaChi: 'X1002', noiDung: 'abc', noiDungDich: '手改' }, b.tk)).ghiChuPLC;
  assert.deepEqual(tay.dichTay, { noiDung: 1 });
});

test('ghi chú địa chỉ PLC: chặn rỗng, chuyền không có; xoá lần ghi nhầm chỉ đánh dấu, có nhật ký; cần đăng nhập', () => {
  const b = setup('demo');
  err(b.call('plcNoteSave', { chuyen: 'PL06', diaChi: '', noiDung: 'a' }, b.tk), 'TRONG');
  err(b.call('plcNoteSave', { chuyen: 'PL06', diaChi: 'M1', noiDung: '  ' }, b.tk), 'TRONG');
  err(b.call('plcNoteSave', { chuyen: 'CV06', diaChi: 'M1', noiDung: 'a' }, b.tk), 'KHONG_THAY');
  const x = ok(b.call('plcNoteSave', { chuyen: 'PL06', diaChi: '=M1', noiDung: '-24V' }, b.tk)).ghiChuPLC;
  const cot = b.ctx.BANG.GhiChuPLC, dong = b.ctx.thanhDong('GhiChuPLC', x);
  assert.equal(dong[cot.indexOf('NoiDung')], "'-24V");
  ok(b.call('plcNoteDelete', { id: x.id }, b.tk));
  assert.ok(!ok(b.call('data', {}, b.tk)).ghiChuPLC.some((g) => g.id === x.id));
  assert.ok(rawRows(b, 'GhiChuPLC').some((r) => r[0] === x.id));
  assert.deepEqual(ok(b.call('audit', { bang: 'GhiChuPLC', khoa: x.id }, b.tk)).nhatKy.map((n) => n.hanhDong), ['xoa', 'tao']);
  err(b.call('plcNoteDelete', { id: 'GPKHONG' }, b.tk), 'KHONG_THAY');
  for (const a of ['plcNoteSave', 'plcNoteDelete']) err(b.call(a, {}, 'gia.mao'), 'HET_PHIEN');
});

// ===== v1.12.0: danh mục sản phẩm của chuyền PLC (nhập từ Excel) và sản phẩm đang chạy =====
test('sản phẩm PLC: nhập danh mục (thêm / sửa theo tên + chuyền, ẩn cái không còn), sửa một sản phẩm, đổi sản phẩm đang chạy có lịch sử', () => {
  const b = setup('demo');
  const rows = [
    { chuyen: 'VKY06', nhom: 'TEST-A', ten: 'TEST SP 1', thuocTinh: { '周封': 'TEST-周封1', '成型': 'TEST-成型1', 'la': 'bo' }, quyCach: 'TEST_SIZE_A' },
    { chuyen: 'VKY06, VKY23', nhom: 'TEST-B', ten: 'TEST SP 2', thuocTinh: { '胶': 'TEST-胶' } },
    { chuyen: '', ten: 'Thiếu chuyền' }
  ];
  const r = ok(b.call('plcSpImport', { rows }, b.tk));
  assert.equal(r.them, 2); assert.equal(r.loiDong.length, 1); assert.equal(r.loiDong[0].dong, 3);
  const sp1 = r.sanPhamPLC.find((x) => x.ten === 'TEST SP 1');
  assert.equal(sp1.chuyen, 'VKY06'); assert.equal(sp1.thuocTinh['周封'], 'TEST-周封1'); assert.equal(sp1.thuocTinh.la, undefined);
  assert.equal(r.sanPhamPLC.find((x) => x.ten === 'TEST SP 2').chuyen, 'VKY06,VKY23');
  const r2 = ok(b.call('plcSpImport', { rows: [Object.assign({}, rows[0], { thuocTinh: { '周封': 'TEST-周封1b' } })], thayHet: true }, b.tk));
  assert.equal(r2.them, 0); assert.equal(r2.sua, 1); assert.equal(r2.an, 4, 'TEST SP 2 + 3 sản phẩm mẫu của bản xem thử');
  assert.deepEqual(r2.sanPhamPLC.map((x) => x.ten), ['TEST SP 1']);
  assert.equal(r2.sanPhamPLC[0].id, sp1.id, 'cùng tên + chuyền thì sửa dòng cũ');
  const e = ok(b.call('plcSpSave', { id: sp1.id, chuyen: 'VKY06', ten: 'TEST SP 1', nhom: 'TEST-A', thuocTinh: { '其他': 'Ghi thêm' }, quyCach: 'TEST_SIZE_B' }, b.tk)).sanPhamPLC;
  assert.equal(e.quyCach, 'TEST_SIZE_B'); assert.equal(e.thuocTinh['其他'], 'Ghi thêm');
  const c1 = ok(b.call('plcRun', { chuyen: 'PL06', sanPham: sp1.id, ghiChu: 'đổi ca sáng' }, b.tk, 'op-r1')).chaySPPLC;
  assert.equal(c1.ten, 'TEST SP 1'); assert.equal(ok(b.call('plcRun', { chuyen: 'PL06', sanPham: sp1.id }, b.tk, 'op-r1')).dup, true);
  const d = ok(b.call('data', {}, b.tk));
  assert.equal(d.chaySPPLC.filter((x) => x.chuyen === 'PL06').length, 2, 'lần đổi mẫu + lần vừa đổi');
  err(b.call('plcRun', { chuyen: 'PL06', sanPham: 'SQKHONG' }, b.tk), 'KHONG_THAY');
  err(b.call('plcRun', { chuyen: 'CV06', sanPham: sp1.id }, b.tk), 'KHONG_THAY');
  err(b.call('plcSpImport', { rows: [] }, b.tk), 'TRONG');
  err(b.call('plcSpSave', { chuyen: 'VKY06', ten: ' ' }, b.tk), 'TRONG');
  for (const a of ['plcSpImport', 'plcSpSave', 'plcRun']) err(b.call(a, {}, 'gia.mao'), 'HET_PHIEN');
});

// ===== v1.20.0: kế hoạch sản xuất theo ca dùng chung mọi máy =====
test('kế hoạch theo ca: nhập gộp theo ngày trên file, giữ xác nhận / ca đang chạy, mã chọn tay dùng chung', () => {
  const b = setup('demo');
  assert.deepEqual(ok(b.call('data', {}, b.tk)).keHoach, []);
  const ca1 = [{ ngay: '2026-10-19', dem: true, nhan: 'CA ĐÊM', theo: { VKY06: [{ ma: 'T001', ten: 'TEST SIZE A', sl: 40 }] } },
    { ngay: '2026-10-20', dem: false, nhan: 'CA NGÀY', theo: { VKY06: [{ ma: 'T001', ten: 'TEST SIZE A' }, { ma: 'T002', ten: 'TEST SIZE B', vang: true }] } }];
  let k = ok(b.call('khImport', { ca: ca1, tep: 'TEST-1.xlsx', ghiChu: { VKY06: 'TEST ghi chú' } }, b.tk, 'op-kh1')).keHoach;
  assert.deepEqual(k.map((x) => x.id), ['2026-10-19|dem', '2026-10-20|ngay']);
  assert.equal(k[1].theo.VKY06[1].vang, true); assert.equal(k[0].ghiChu.VKY06, 'TEST ghi chú'); assert.equal(k[0].dem, true);
  // Xác nhận chạy ca ngày 20/10
  err(b.call('khConfirm', { id: '2026-10-21|ngay' }, b.tk), 'KHONG_THAY');
  k = ok(b.call('khConfirm', { id: '2026-10-20|ngay', ds: [{ m: 'VKY06', ten: 'TEST SIZE A' }] }, b.tk)).keHoach;
  assert.equal(k[1].dangChay, true); assert.equal(k[1].xacNhan.ds[0].ten, 'TEST SIZE A'); assert.equal(k[1].xacNhan.luc, '2026-10-20 10:00:00');
  // File ngày hôm sau: ca ngày 20/10 (trùng) cập nhật kế hoạch nhưng giữ xác nhận; thêm ca đêm 20/10 + ca ngày 21/10
  const ca2 = [{ ngay: '2026-10-20', dem: false, nhan: 'CA NGÀY', theo: { VKY06: [{ ma: 'T003', ten: 'TEST SP chung 06/23' }] } },
    { ngay: '2026-10-20', dem: true, nhan: 'CA ĐÊM', theo: { VKY23: [{ ma: 'T009', ten: 'TEST' }] } }, { ngay: 'xx', dem: false, theo: {} }];
  k = ok(b.call('khImport', { ca: ca2, tep: 'TEST-2.xlsx' }, b.tk)).keHoach;
  assert.deepEqual(k.map((x) => x.id), ['2026-10-19|dem', '2026-10-20|dem', '2026-10-20|ngay'], 'ca 19/10 vẫn còn, ngày lỗi bỏ qua');
  assert.equal(k[2].theo.VKY06[0].ma, 'T003'); assert.equal(k[2].dangChay, true); assert.equal(k[2].xacNhan.ds.length, 1); assert.equal(k[2].tep, 'TEST-2.xlsx');
  k = ok(b.call('khConfirm', { id: '2026-10-20|dem', ds: [] }, b.tk)).keHoach;
  assert.deepEqual(k.filter((x) => x.dangChay).map((x) => x.id), ['2026-10-20|dem'], 'chỉ một ca đang chạy');
  // Quá 7 ngày thì không gửi về nữa
  b.setNow('2026-10-28T03:00:00Z');
  assert.deepEqual(ok(b.call('data', {}, b.tk)).keHoach, []);
  // Mã chọn tay: v1.21 lưu TÊN sản phẩm (bảng dùng chung với app Bảo dưỡng); app cũ gửi ID thì đổi ra tên
  assert.deepEqual(ok(b.call('khMap', { ma: 'T009', sanPham: 'SQTEST03' }, b.tk)).khMa, { T009: 'TEST SP chung 06/23' });
  ok(b.call('khMap', { ma: 'T009', sanPham: 'TEST SIZE B' }, b.tk));
  assert.deepEqual(ok(b.call('data', {}, b.tk)).khMa, { T009: 'TEST SIZE B' });
  err(b.call('khMap', { ma: 'T009', sanPham: ' ' }, b.tk), 'THIEU');
  err(b.call('khImport', { ca: [] }, b.tk), 'THIEU');
});

test('máy in đổi theo sản phẩm PLC: khớp tên, chọn tay (MayInMa) rồi tự đổi', () => {
  const b = setup('demo');
  b.ctx.PropertiesService.getScriptProperties().deleteProperty('CMMS_SHEET');
  let r = ok(b.call('plcRun', { chuyen: 'PL06', sanPham: 'SQTEST02' }, b.tk));
  assert.equal(r.mayIn.ok, false); assert.equal(r.mayIn.chuyen, 'CV06'); assert.match(r.mayIn.loi, /chưa có sản phẩm tương ứng với TEST SIZE B/);
  r = ok(b.call('mayInMap', { plcSp: 'SQTEST02', sanPham: 'SPTEST05', chuyen: 'CV06' }, b.tk));
  assert.deepEqual(r.mayInMa, { SQTEST02: 'SPTEST05' }); assert.equal(r.chaySP.sanPham, 'SPTEST05'); assert.equal(r.chaySP.chuyen, 'CV06');
  r = ok(b.call('plcRun', { chuyen: 'PL06', sanPham: 'SQTEST01' }, b.tk));
  assert.equal(r.mayIn.ok, false, 'TEST SIZE A chưa có bên máy in');
  ok(b.call('mayInMap', { plcSp: 'SQTEST01', sanPham: 'SPTEST06' }, b.tk));
  r = ok(b.call('plcRun', { chuyen: 'PL06', sanPham: 'SQTEST01' }, b.tk));
  assert.equal(r.mayIn.ok, true); assert.equal(r.chaySP.sanPham, 'SPTEST06', 'đã nhớ thì tự chuyển máy in');
  r = ok(b.call('plcRun', { chuyen: 'PL06', sanPham: 'SQTEST02' }, b.tk));
  assert.equal(r.chaySP.sanPham, 'SPTEST05');
  r = ok(b.call('plcRun', { chuyen: 'PL06', sanPham: 'SQTEST02' }, b.tk));
  assert.equal(r.mayIn.ok, true); assert.equal(r.chaySP, undefined, 'máy in đang chạy đúng thì không ghi thêm');
  // Khớp theo tên / mã sản phẩm máy in (bỏ dấu cách, gạch ngang, hoa thường)
  ok(b.call('plcSpSave', { chuyen: 'VKY01', ten: 'test sp02', thuocTinh: {} }, b.tk));
  const sp = ok(b.call('data', {}, b.tk)).sanPhamPLC.find((x) => x.ten === 'test sp02');
  r = ok(b.call('plcRun', { chuyen: 'PL01', sanPham: sp.id }, b.tk));
  assert.equal(r.mayIn.ok, true); assert.equal(r.chaySP.chuyen, 'CV01'); assert.equal(r.chaySP.sanPham, 'SPTEST02', 'TEST-SP02 = test sp02');
  assert.deepEqual(ok(b.call('data', {}, b.tk)).mayInMa, { SQTEST02: 'SPTEST05', SQTEST01: 'SPTEST06' });
  err(b.call('mayInMap', { plcSp: 'X', sanPham: 'SPTEST05' }, b.tk), 'KHONG_THAY');
});

// ===== v1.53.0: ghi chú sửa thông số driver và monitor, cùng cách với PLC / HMI =====
test('ghi chú sửa driver / monitor: lưu được loại DRV, MON, gắn chuyền, đọc lại đúng', () => {
  const b = setup('demo');
  err(b.call('noteSave', { tieuDe: 'TEST sửa driver', loai: 'DRV' }, b.tk), 'KHONG_THAY');
  const dv = ok(b.call('noteSave', { tieuDe: 'TEST trục 3 Pr.PA06 10 → 12', noiDung: 'TEST lý do', loai: 'DRV', chuyen: 'PL06' }, b.tk, 'op-dv1')).ghiChu;
  assert.equal(dv.loai, 'DRV'); assert.equal(dv.chuyen, 'PL06');
  const mo = ok(b.call('noteSave', { tieuDe: 'TEST D100 1500 → 1550', loai: 'MON', chuyen: 'PL06' }, b.tk)).ghiChu;
  assert.equal(mo.loai, 'MON');
  const mo2 = ok(b.call('noteSave', { id: mo.id, tieuDe: 'TEST D100 1500 → 1560' }, b.tk)).ghiChu;
  assert.equal(mo2.loai, 'MON', 'sửa lại không gửi loại thì giữ'); assert.equal(mo2.lucTao, mo.lucTao);
  const d = ok(b.call('data', {}, b.tk));
  assert.deepEqual(d.ghiChu.filter((x) => x.loai).map((x) => x.loai).sort(), ['DRV', 'MON']);
});

// ===== v1.14.0: ghi chú sửa chương trình PLC / HMI — gắn chuyền, ngày sửa = lúc nhập =====
test('ghi chú sửa PLC/HMI: bắt buộc chuyền, ngày sửa lấy lúc nhập (giờ máy khi gửi sau), sửa lại không đổi ngày; ghi chú thường giữ nguyên', () => {
  const b = setup('demo');
  err(b.call('noteSave', { tieuDe: 'TEST sửa PLC', loai: 'PLC' }, b.tk), 'KHONG_THAY');
  const a = ok(b.call('noteSave', { tieuDe: 'TEST thêm bước chờ trục T-1', noiDung: 'Sửa gì: TEST', loai: 'PLC', chuyen: 'PL06', maMay: 'TEST trạm 1' }, b.tk, 'op-p1')).ghiChu;
  assert.equal(a.loai, 'PLC'); assert.equal(a.chuyen, 'PL06'); assert.equal(a.lucTao, '2026-10-20 10:00:00');
  // Ghi khi mất mạng lúc 09:30, gửi lúc 10:00 → ngày sửa là 09:30; giờ lạ / quá cũ / tương lai thì lấy giờ máy chủ
  const h = ok(b.call('noteSave', { tieuDe: 'TEST đổi màn HMI', loai: 'HMI', chuyen: 'PL06', lucNhap: '2026-10-20 09:30:00' }, b.tk)).ghiChu;
  assert.equal(h.lucTao, '2026-10-20 09:30:00'); assert.equal(h.loai, 'HMI');
  assert.equal(ok(b.call('noteSave', { tieuDe: 'x', loai: 'HMI', chuyen: 'PL06', lucNhap: '2026-09-01 09:30:00' }, b.tk)).ghiChu.lucTao, '2026-10-20 10:00:00');
  assert.equal(ok(b.call('noteSave', { tieuDe: 'y', loai: 'HMI', chuyen: 'PL06', lucNhap: '2026-10-21 09:30:00' }, b.tk)).ghiChu.lucTao, '2026-10-20 10:00:00');
  assert.equal(ok(b.call('noteSave', { tieuDe: 'z', lucNhap: 'hôm nay' }, b.tk)).ghiChu.lucTao, '2026-10-20 10:00:00');
  b.setNow('2026-10-22T03:00:00Z');
  const a2 = ok(b.call('noteSave', { id: a.id, tieuDe: 'TEST thêm bước chờ trục T-1 (bổ sung)', loai: 'PLC', chuyen: 'PL06', lucNhap: '2026-10-22 10:00:00' }, b.tk)).ghiChu;
  assert.equal(a2.lucTao, '2026-10-20 10:00:00', 'sửa lại ghi chú không đổi ngày sửa chương trình'); assert.equal(a2.capNhat, '2026-10-22 10:00:00');
  const a3 = ok(b.call('noteSave', { id: a.id, tieuDe: 'TEST app cũ không gửi loại' }, b.tk)).ghiChu;
  assert.equal(a3.loai, 'PLC', 'app cũ không gửi loại thì giữ'); assert.equal(a3.chuyen, 'PL06');
  const a4 = ok(b.call('noteSave', { id: a.id, tieuDe: 'TEST thành ghi chú thường', loai: '' }, b.tk)).ghiChu;
  assert.equal(a4.loai, ''); assert.equal(a4.chuyen, '');
  assert.equal(ok(b.call('noteSave', { tieuDe: 'TEST loại lạ', loai: 'ABC', chuyen: 'PL06' }, b.tk)).ghiChu.loai, '');
  const d = ok(b.call('data', {}, b.tk));
  assert.equal(d.ghiChu.find((x) => x.id === h.id).chuyen, 'PL06');
  assert.ok(d.ghiChu.every((x) => typeof x.loai === 'string'), 'ghi chú cũ có loai rỗng');
});

// ===== v1.13.0: đồng bộ sản phẩm đang chạy với app Bảo dưỡng (mở thẳng file Google Sheet bên kia) =====
function taoCmms(b) {
  const SA = b.ctx.SpreadsheetApp, bk = SA.create('CMMS TEST'), id = 'CMMSTEST' + 'x'.repeat(30);
  delete SA.__books[bk.id]; bk.id = id; SA.__books[id] = bk;
  const ch = bk.insertSheet('Chuyen'), sp = bk.insertSheet('SanPham'), nk = bk.insertSheet('NhatKy');
  ch.appendRow(['Ma', 'Ten', 'HoatDong', 'CapNhat', 'SpDang', 'SpTu']);
  ch.appendRow(['VKY06', 'Chuyền 06', 1, '', 'SPC1', '2026-10-01 08:00:00 · Tổ trưởng']);
  ch.appendRow(['VKY23', 'Chuyền 23', 1, '', '', '']);
  sp.appendRow(['ID', 'Ma', 'Nhom', 'Chuyen', 'ThongSo', 'NgaySX', 'GhiChu', 'Anh', 'NguoiSua', 'CapNhat', 'Xoa']);
  sp.appendRow(['SPC1', 'TEST-SIZE-A', 'A', 'VKY06', '[]', '', '', '', '', '', '']);
  sp.appendRow(['SPC2', 'test size b', 'B', 'VKY06', '[]', '', '', '', '', '', '']);
  sp.appendRow(['SPC3', 'TEST SP chung 06/23', 'B', 'VKY06, VKY23', '[]', '', '', '', '', '', '']);
  sp.appendRow(['SPC9', 'TEST SIZE B', 'B', 'VKY06', '[]', '', '', '', '', '', 1]);
  nk.appendRow(['ID', 'ThoiGian', 'UID', 'Nguoi', 'HanhDong', 'Bang', 'Khoa', 'Truoc', 'Sau', 'LyDo']);
  return { id, ch, sp, nk };
}
test('đồng bộ app Bảo dưỡng: nối bằng link, đổi ở đây ghi sang bên kia, đổi bên kia thì lần tải sau ghi theo', () => {
  const b = setup('demo'), c = taoCmms(b);
  assert.equal(ok(b.call('data', {}, b.tk)).cmms.ok, true, 'bản xem thử nối sẵn file TEST');
  assert.equal(ok(b.call('cmmsLink', { bo: 1 }, b.tk)).cmms.lienKet, false);
  assert.equal(ok(b.call('data', {}, b.tk)).cmms.lienKet, false);
  err(b.call('cmmsLink', { link: 'abc' }, b.tk), 'CMMS');
  err(b.call('cmmsLink', { link: 'https://docs.google.com/spreadsheets/d/' + 'z'.repeat(30) + '/edit' }, b.tk), 'CMMS');
  const n = ok(b.call('cmmsLink', { link: 'https://docs.google.com/spreadsheets/d/' + c.id + '/edit#gid=0' }, b.tk));
  assert.equal(n.soChuyen, 2); assert.equal(n.soSanPham, 3, 'sản phẩm đã xoá bên kia không tính');
  // Bên kia đang chạy TEST-SIZE-A (cùng tên đã chuẩn hoá với TEST SIZE A ở đây) → không ghi gì thêm
  let d = ok(b.call('data', {}, b.tk));
  assert.equal(d.cmms.ok, true, JSON.stringify(d.cmms)); assert.equal(d.cmms.theo.length, 0); assert.equal(d.cmms.day.length, 0);
  // Đổi ở đây → bên kia đổi theo + có nhật ký
  b.setNow('2026-10-20T04:00:00Z');
  const r = ok(b.call('plcRun', { chuyen: 'PL06', sanPham: 'SQTEST02' }, b.tk, 'op-cm1'));
  assert.deepEqual(r.cmms, { lienKet: true, ok: true });
  assert.equal(c.ch.data[1][4], 'SPC2', 'khớp "test size b" chưa xoá, bỏ qua bản đã xoá');
  assert.match(c.ch.data[1][5], /^2026-10-20 11:00:00 · .*Ghi chú & TL/);
  assert.equal(c.ch.data[1][3], '2026-10-20 11:00:00');
  const nk = c.nk.data[c.nk.data.length - 1];
  assert.deepEqual([nk[4], nk[5], nk[6], nk[7], nk[8]], ['DOI_SP_CHUYEN', 'Chuyen', 'VKY06', 'SPC1', 'SPC2']);
  // Sản phẩm bên kia không có (v1.22: một danh mục) → thêm vào danh mục bên kia rồi đổi
  ok(b.call('plcSpSave', { chuyen: 'VKY06', ten: 'TEST chỉ có ở đây', thuocTinh: {} }, b.tk));
  const rieng = ok(b.call('data', {}, b.tk)).sanPhamPLC.find((x) => x.ten === 'TEST chỉ có ở đây');
  const r2 = ok(b.call('plcRun', { chuyen: 'PL06', sanPham: rieng.id }, b.tk));
  assert.equal(r2.chaySPPLC.ten, 'TEST chỉ có ở đây'); assert.equal(r2.cmms.ok, true); assert.equal(r2.cmms.spMoi, 'TEST chỉ có ở đây');
  const spMoi = c.sp.data[c.sp.data.length - 1];
  assert.match(spMoi[0], /^SP\d{15}$/); assert.deepEqual([spMoi[1], spMoi[3], spMoi[4]], ['TEST chỉ có ở đây', 'VKY06', '[]']);
  assert.match(spMoi[6], /app Ghi chú/); assert.equal(c.ch.data[1][4], spMoi[0]);
  b.ctx.CacheService.getScriptCache().__clear();
  assert.equal(ok(b.call('data', {}, b.tk)).cmms.spDay.length, 0, 'đã có bên kia thì không thêm lần nữa');
  // Đổi bên kia sau đó → lần tải sau ở đây ghi theo (giữ giờ đổi bên kia, ghi người đổi)
  b.setNow('2026-10-20T05:00:00Z');
  c.ch.data[1][4] = 'SPC3'; c.ch.data[1][5] = '2026-10-20 11:30:00 · Tổ trưởng B';
  b.ctx.CacheService.getScriptCache().__clear();
  d = ok(b.call('data', {}, b.tk));
  assert.deepEqual(d.cmms.theo.map((x) => x.ten), ['TEST SP chung 06/23']);
  const moi = d.chaySPPLC.filter((x) => x.chuyen === 'PL06').sort((a, b2) => a.lucTao < b2.lucTao ? -1 : 1).pop();
  assert.equal(moi.sanPham, 'SQTEST03'); assert.equal(moi.lucTao, '2026-10-20 11:30:00'); assert.match(moi.ghiChu, /Tổ trưởng B/);
  b.ctx.CacheService.getScriptCache().__clear();
  d = ok(b.call('data', {}, b.tk));
  assert.equal(d.cmms.theo.length + d.cmms.day.length, 0, 'đã giống nhau thì không ghi lặp');
  // Chuyền 23: bên kia chưa chọn, ở đây chọn → đẩy sang
  c.ch.data[2][0] = 'VKY23X';
  const r3 = ok(b.call('plcRun', { chuyen: 'PL23', sanPham: 'SQTEST03' }, b.tk));
  assert.equal(r3.cmms.ok, false); assert.match(r3.cmms.loi, /chưa có chuyền VKY23/);
  c.ch.data[2][0] = 'VKY23';
  b.ctx.CacheService.getScriptCache().__clear();
  d = ok(b.call('data', {}, b.tk));
  assert.deepEqual(d.cmms.day.map((x) => x.ma), ['VKY23']); assert.equal(c.ch.data[2][4], 'SPC3');
  // Bên kia chọn sản phẩm không có ở đây (v1.22) → thêm vào danh mục PLC ở đây rồi ghi theo
  c.ch.data[1][4] = 'SPC1'; c.ch.data[1][5] = '2026-10-20 12:00:00 · X';
  c.sp.data[1][1] = 'TEST chỉ có bên kia';
  b.ctx.CacheService.getScriptCache().__clear();
  d = ok(b.call('data', {}, b.tk));
  assert.equal(d.cmms.lech.length, 0); assert.deepEqual(d.cmms.spThem, ['TEST chỉ có bên kia']);
  assert.deepEqual(d.cmms.theo.map((x) => x.ten), ['TEST chỉ có bên kia']);
  const spDay = d.sanPhamPLC.find((x) => x.ten === 'TEST chỉ có bên kia');
  assert.equal(spDay.chuyen, 'VKY06'); assert.match(spDay.ghiChu, /app Bảo dưỡng/);
  b.ctx.CacheService.getScriptCache().__clear();
  d = ok(b.call('data', {}, b.tk));
  assert.equal(d.cmms.spThem.length + d.cmms.theo.length, 0, 'đã thêm rồi thì không thêm lại');
  // File bên kia mất trang → báo lỗi nhưng app vẫn tải được
  c.sp.name = 'SanPham_cu';
  b.ctx.CacheService.getScriptCache().__clear();
  d = ok(b.call('data', {}, b.tk));
  assert.equal(d.cmms.ok, false); assert.match(d.cmms.loi, /thiếu trang SanPham/);
  assert.equal(ok(b.call('cmmsLink', { bo: 1 }, b.tk)).cmms.lienKet, false);
  assert.equal(ok(b.call('data', {}, b.tk)).cmms.lienKet, false);
  err(b.call('cmmsLink', {}, 'gia.mao'), 'HET_PHIEN');
});

// ===== v1.22.0: một danh mục sản phẩm với app Bảo dưỡng =====
test('danh mục sản phẩm chung: nút đồng bộ thêm hai chiều sản phẩm còn thiếu, chỉ chuyền có ở cả hai app, không thêm trùng', () => {
  const b = setup('demo'), c = taoCmms(b);
  err(b.call('spChung', {}, 'gia.mao'), 'HET_PHIEN');
  ok(b.call('cmmsLink', { bo: 1 }, b.tk));
  err(b.call('spChung', {}, b.tk), 'CMMS');
  ok(b.call('cmmsLink', { link: 'https://docs.google.com/spreadsheets/d/' + c.id + '/edit' }, b.tk));
  // Bên kia thêm một sản phẩm của chuyền 23 và một của chuyền không có ở app này (bỏ qua)
  c.sp.appendRow(['SPC4', 'TEST mới bên kia', 'B', 'VKY23', '[]', '', '', '', '', '', '']);
  c.sp.appendRow(['SPC5', 'TEST chuyền lạ', 'B', 'VKY99', '[]', '', '', '', '', '', '']);
  // Ở đây thêm một sản phẩm PLC cho chuyền 06 (bên kia chưa có)
  ok(b.call('plcSpSave', { chuyen: 'VKY06', ten: 'TEST mới ở đây', thuocTinh: {} }, b.tk));
  const truocBen = c.sp.data.length;
  const r = ok(b.call('spChung', {}, b.tk));
  assert.deepEqual(r.sangBen, ['TEST mới ở đây']);
  assert.ok(r.veDay.includes('TEST mới bên kia') && !r.veDay.includes('TEST chuyền lạ'), JSON.stringify(r.veDay));
  assert.equal(c.sp.data.length, truocBen + 1);
  const ben = c.sp.data[c.sp.data.length - 1];
  assert.deepEqual([ben[1], ben[3]], ['TEST mới ở đây', 'VKY06']);
  const moi = r.sanPhamPLC.find((x) => x.ten === 'TEST mới bên kia');
  assert.equal(moi.chuyen, 'VKY23');
  // Bấm lần nữa: không thêm gì
  const r2 = ok(b.call('spChung', {}, b.tk));
  assert.deepEqual([r2.sangBen.length, r2.veDay.length], [0, 0]);
  assert.equal(c.sp.data.length, truocBen + 1);
  // Bên kia đã xoá thì không lấy về
  assert.ok(!r.sanPhamPLC.some((x) => x.ten === 'TEST SIZE B' && x.ghiChu && /app Bảo dưỡng/.test(x.ghiChu)));
});

// ===== v1.22.1: mã chuyền gõ ngắn (06) vẫn khớp đúng chuyền khi bên kia đổi sản phẩm =====
test('đồng bộ sản phẩm đang chạy: hai sản phẩm cùng tên ở hai chuyền, chuyền gõ ngắn "06" — lấy đúng sản phẩm của chuyền 06', () => {
  const b = setup('demo'), c = taoCmms(b);
  ok(b.call('cmmsLink', { link: 'https://docs.google.com/spreadsheets/d/' + c.id + '/edit' }, b.tk));
  const r23 = ok(b.call('plcSpSave', { chuyen: 'VKY23', ten: 'TEST trùng tên', thuocTinh: {} }, b.tk)).sanPhamPLC;
  const r06 = ok(b.call('plcSpSave', { chuyen: '06', ten: 'TEST trùng tên', thuocTinh: {} }, b.tk)).sanPhamPLC;
  assert.notEqual(r06.id, r23.id); assert.equal(r06.chuyen, '06');
  c.sp.appendRow(['SPC8', 'TEST trùng tên', 'B', 'VKY06', '[]', '', '', '', '', '', '']);
  b.setNow('2026-10-21T05:00:00Z');
  c.ch.data[1][4] = 'SPC8'; c.ch.data[1][5] = '2026-10-21 11:00:00 · TEST';
  b.ctx.CacheService.getScriptCache().__clear();
  const d = ok(b.call('data', {}, b.tk));
  assert.deepEqual(d.cmms.spThem, [], 'đã có ở đây thì không thêm');
  const moi = d.chaySPPLC.filter((x) => x.chuyen === 'PL06').sort((a, b2) => a.lucTao < b2.lucTao ? -1 : 1).pop();
  assert.equal(moi.sanPham, r06.id, 'phải là sản phẩm của chuyền 06, không phải của chuyền 23');
});

// ===== v1.10.0: tỉ số truyền servo đã xác nhận, mỗi lần là một dòng (giữ số trước đây) =====
test('tỉ số servo: lưu lần xác nhận theo chuyền PLC + mã trục, giữ lịch sử, opId không trùng, kiểm tra số, xoá chỉ đánh dấu', () => {
  const b = setup('demo');
  const p = { chuyen: 'PL06', truc: 'T-1', tenTruc: 'TEST-轴1', cheDo: '位置', ampli: 'J4B', banhRang: [1, 4, 50, 186, 1, 1, 1, 1], soSP: 10, duongKinh: '0', diChuyen: 360, quyCach: 'TEST_SIZE_A',
    ketQua: { z1: '25', z2: '372', donVi: '2: degree', xung: '65011712', diVong: '375', pa03: '1', pa27: '0', mtTu: '1', mtMau: '10', camChuKy: '360', camHanhTrinh: '360', toiDa: '1344.086', donViToiDa: 'pcs/min', la: 'bo qua' } };
  const x = ok(b.call('servoSave', p, b.tk, 'op-s1')).tiSoServo;
  assert.equal(x.id, 'SVOPS1'); assert.equal(x.banhRang, '1,4,50,186,1,1,1,1'); assert.equal(x.ketQua.z2, '372'); assert.equal(x.ketQua.la, undefined);
  assert.equal(ok(b.call('servoSave', p, b.tk, 'op-s1')).dup, true);
  const y = ok(b.call('servoSave', Object.assign({}, p, { banhRang: '1,4,50,200,1,1,1,1', ketQua: { z1: '1', z2: '16' }, ghiChu: 'Đổi bánh răng' }), b.tk)).tiSoServo;
  assert.ok(y.ghiChuDich !== undefined);
  const ds = ok(b.call('data', {}, b.tk)).tiSoServo.filter((t) => t.chuyen === 'PL06' && t.truc === 'T-1');
  assert.deepEqual(ds.map((t) => t.ketQua.z2), ['372', '16'], 'giữ cả hai lần');
  err(b.call('servoSave', Object.assign({}, p, { banhRang: [1, 4, 0, 186, 1, 1, 1, 1] }), b.tk), 'SO');
  err(b.call('servoSave', Object.assign({}, p, { banhRang: [1, 4] }), b.tk), 'SO');
  err(b.call('servoSave', Object.assign({}, p, { cheDo: 'abc' }), b.tk), 'SO');
  err(b.call('servoSave', Object.assign({}, p, { truc: ' ' }), b.tk), 'TRONG');
  err(b.call('servoSave', Object.assign({}, p, { ketQua: {} }), b.tk), 'TRONG');
  err(b.call('servoSave', Object.assign({}, p, { chuyen: 'CV06' }), b.tk), 'KHONG_THAY');
  ok(b.call('servoDelete', { id: y.id }, b.tk));
  assert.ok(!ok(b.call('data', {}, b.tk)).tiSoServo.some((t) => t.id === y.id));
  assert.ok(rawRows(b, 'TiSoServo').some((r) => r[0] === y.id));
  assert.deepEqual(ok(b.call('audit', { bang: 'TiSoServo', khoa: y.id }, b.tk)).nhatKy.map((n) => n.hanhDong), ['xoa', 'tao']);
  err(b.call('servoDelete', { id: 'SVKHONG' }, b.tk), 'KHONG_THAY');
  for (const a of ['servoSave', 'servoDelete']) err(b.call(a, {}, 'gia.mao'), 'HET_PHIEN');
});

// ===== v1.36.0: công cụ Tính tốc độ — trục do người dùng khai, số giả =====
test('tính tốc độ: lưu trục theo chuyền PLC, chỉ giữ ô nhập của đúng kiểu, sửa ghi đè có nhật ký, xoá chỉ đánh dấu', () => {
  const b = setup('demo');
  const p = { chuyen: 'PL06', ten: 'TEST-Trục kéo', loai: 'A', nhan: 'TEST-R1', thongSo: { l: '100', d: '50', z1: '10', z2: '20', lRef: '99,5', toiDa: '', d0: '999', la: 'x' } };
  const x = ok(b.call('speedSave', p, b.tk, 'op-v1')).tocDoTruc;
  assert.equal(x.id, 'VTOPV1'); assert.equal(x.chuyen, 'PL06'); assert.equal(x.loai, 'A'); assert.equal(x.nhan, 'TEST-R1');
  assert.deepEqual(x.thongSo, { l: '100', d: '50', z1: '10', z2: '20', lRef: '99.5' }, 'bỏ ô trống và ô không thuộc kiểu A');
  assert.equal(ok(b.call('speedSave', p, b.tk, 'op-v1')).dup, true);
  const y = ok(b.call('speedSave', { id: x.id, chuyen: 'PL23', ten: 'TEST-Trục kéo 2', loai: 'b', thongSo: { z1: '1', z2: '3', p: '2' } }, b.tk, 'op-v2')).tocDoTruc;
  assert.equal(y.id, x.id, 'sửa thì giữ ID'); assert.equal(y.chuyen, 'PL06', 'sửa không đổi chuyền'); assert.equal(y.loai, 'B');
  assert.deepEqual(y.thongSo, { z1: '1', z2: '3', p: '2' });
  const z = ok(b.call('speedSave', { chuyen: 'PL06', ten: 'TEST-Cuộn', loai: 'C', thongSo: { l: '100', d0: '600', t: '0.5', k: '1000', s: '0', can: '10', canBang: '0', tangToc: '1', moMen: '50' } }, b.tk)).tocDoTruc;
  const ds = ok(b.call('data', {}, b.tk)).tocDoTruc;
  assert.deepEqual(ds.map((t) => t.ten).sort(), ['TEST-Cuộn', 'TEST-Trục kéo 2']);
  assert.equal(rawRows(b, 'TocDoTruc').length, 2, 'sửa không thêm dòng');
  err(b.call('speedSave', Object.assign({}, p, { ten: ' ' }), b.tk), 'TRONG');
  err(b.call('speedSave', Object.assign({}, p, { loai: 'E' }), b.tk), 'SO');
  err(b.call('speedSave', Object.assign({}, p, { thongSo: { l: 'abc' } }), b.tk), 'SO');
  err(b.call('speedSave', Object.assign({}, p, { thongSo: { d: '1e12' } }), b.tk), 'SO');
  err(b.call('speedSave', Object.assign({}, p, { chuyen: 'KHONG' }), b.tk), 'KHONG_THAY');
  err(b.call('speedSave', Object.assign({}, p, { id: 'VTKHONG' }), b.tk), 'KHONG_THAY');
  ok(b.call('speedDelete', { id: z.id }, b.tk));
  assert.equal(ok(b.call('speedDelete', { id: z.id }, b.tk)).dup, true);
  assert.ok(!ok(b.call('data', {}, b.tk)).tocDoTruc.some((t) => t.id === z.id));
  assert.ok(rawRows(b, 'TocDoTruc').some((r) => r[0] === z.id));
  err(b.call('speedSave', { id: z.id, ten: 'TEST', loai: 'C' }, b.tk), 'KHONG_THAY', 'trục đã xoá không sửa được');
  assert.deepEqual(ok(b.call('audit', { bang: 'TocDoTruc', khoa: x.id }, b.tk)).nhatKy.map((n) => n.hanhDong), ['sua', 'tao']);
  for (const a of ['speedSave', 'speedDelete']) err(b.call(a, {}, 'gia.mao'), 'HET_PHIEN');
});

// ===== v1.52.0: thông số HMI theo chuyền + sản phẩm — số giả TEST =====
test('thông số HMI: lưu theo chuyền + sản phẩm, mỗi lần một dòng, làm sạch dữ liệu, xoá chỉ đánh dấu', () => {
  const b = setup('demo');
  const du = { tocDo: ' 1550 ', hmi: 'TEST HMI', la: 'x', man: [
    { loai: 'servo', ten: 'TEST-伺服', vi: 'TEST servo', doan: [{ ten: 'TEST-段A', vi: 'TEST đoạn A', kenh: '156,0', truc: [
      { so: '2-9', ten: 'TEST-牵引', vi: 'TEST kéo', bat: 1, vc: '8.00' }, { so: '2-10', ten: 'TEST-输送', bat: 0, vc: '-0.80' },
      { so: '1-2', ten: 'TEST-切', bat: true, vc: '99', kd: 1 }, { so: '', ten: '', vi: '' }] }] },
    { loai: 'bang', ten: 'TEST-开卷', cot: [{ ten: 'TEST-系数' }, { ten: 'TEST-时间' }], dong: [{ ten: 'TEST-纸', v: ['10.186', '1.00', 'thừa'] }, { ten: '', v: ['', ''] }],
      cong: [{ ten: 'TEST-摆杆', bat: 1 }, { ten: '' }] }] };
  const x = ok(b.call('hmiSave', { chuyen: 'PL06', sanPham: 'SQTEST01', tenSP: 'bị bỏ', duLieu: du, ghiChu: 'TEST lần 1' }, b.tk, 'op-h1')).thongSoHMI;
  assert.equal(x.id, 'HMOPH1'); assert.equal(x.chuyen, 'PL06'); assert.equal(x.sanPham, 'SQTEST01'); assert.equal(x.tenSP, 'TEST SIZE A', 'tên lấy theo danh mục');
  const d = x.duLieu;
  assert.equal(d.tocDo, '1550'); assert.equal(d.hmi, 'TEST HMI'); assert.equal(d.la, undefined);
  assert.equal(d.man[0].doan[0].kenh, '156.0', 'dấu phẩy thành dấu chấm, giữ đúng chữ số');
  assert.deepEqual(d.man[0].doan[0].truc.map((t) => [t.so, t.bat, t.vc, t.kd]), [['2-9', 1, '8.00', 0], ['2-10', 0, '-0.80', 0], ['1-2', 1, '', 1]], 'bỏ trục trống; trục không có ô chiều dài thì bỏ vi chỉnh');
  assert.deepEqual(d.man[1].dong, [{ ten: 'TEST-纸', vi: '', v: ['10.186', '1.00'] }], 'ô theo số cột, bỏ dòng trống');
  assert.deepEqual(d.man[1].cong, [{ ten: 'TEST-摆杆', vi: '', bat: 1 }]);
  assert.equal(ok(b.call('hmiSave', { chuyen: 'PL06', sanPham: 'SQTEST01', duLieu: du }, b.tk, 'op-h1')).dup, true);
  // lần 2: cùng cặp → dòng mới; sản phẩm chỉ có tên (chưa có trong danh mục)
  const du2 = JSON.parse(JSON.stringify(du)); du2.man[0].doan[0].truc[0].vc = '8.50';
  const y = ok(b.call('hmiSave', { chuyen: 'PL06', sanPham: 'SQTEST01', duLieu: du2 }, b.tk, 'op-h2')).thongSoHMI;
  const z = ok(b.call('hmiSave', { chuyen: 'PL23', tenSP: 'TEST sản phẩm ngoài danh mục', duLieu: { man: [], tocDo: '900' } }, b.tk)).thongSoHMI;
  assert.equal(z.sanPham, ''); assert.equal(z.tenSP, 'TEST sản phẩm ngoài danh mục');
  assert.equal(rawRows(b, 'ThongSoHMI').length, 5, 'mỗi lần lưu một dòng (2 dòng mẫu + 3)');
  assert.deepEqual(ok(b.call('data', {}, b.tk)).thongSoHMI.map((t) => t.id).sort(), ['HMTEST01', 'HMTEST02', x.id, y.id, z.id].sort());
  err(b.call('hmiSave', { chuyen: 'PL06', sanPham: 'SQTEST01', duLieu: { man: [] } }, b.tk), 'TRONG');
  err(b.call('hmiSave', { chuyen: 'PL06', duLieu: du }, b.tk), 'TRONG');
  err(b.call('hmiSave', { chuyen: 'PL06', sanPham: 'SQKHONG', duLieu: du }, b.tk), 'KHONG_THAY');
  err(b.call('hmiSave', { chuyen: 'KHONG', sanPham: 'SQTEST01', duLieu: du }, b.tk), 'KHONG_THAY');
  err(b.call('hmiSave', { chuyen: 'PL06', sanPham: 'SQTEST01', duLieu: { man: [{ loai: 'servo', ten: 'A', doan: [{ ten: 'B', kenh: 'abc' }] }] } }, b.tk), 'SO');
  err(b.call('hmiSave', { chuyen: 'PL06', sanPham: 'SQTEST01', duLieu: { man: [{ loai: 'servo', ten: 'A', doan: [{ ten: 'B', truc: [{ so: '1', vc: '1e12' }] }] }] } }, b.tk), 'SO');
  err(b.call('hmiSave', { chuyen: 'PL06', sanPham: 'SQTEST01', duLieu: { man: [{ loai: 'servo', ten: '', vi: '' }] } }, b.tk), 'TRONG');
  const bangDai = (ten) => ({ loai: 'bang', ten, cot: Array.from({ length: 12 }, () => ({ ten: 'x'.repeat(40), vi: 'y'.repeat(60) })), dong: Array.from({ length: 80 }, () => ({ ten: 'z'.repeat(60), vi: 'w'.repeat(80), v: Array(12).fill('9'.repeat(20)) })) }), dai = { man: [bangDai('A'), bangDai('B')] };
  err(b.call('hmiSave', { chuyen: 'PL06', sanPham: 'SQTEST01', duLieu: dai }, b.tk), 'DAI');
  ok(b.call('hmiDelete', { id: y.id }, b.tk));
  assert.equal(ok(b.call('hmiDelete', { id: y.id }, b.tk)).dup, true);
  assert.ok(!ok(b.call('data', {}, b.tk)).thongSoHMI.some((t) => t.id === y.id));
  assert.ok(rawRows(b, 'ThongSoHMI').some((r) => r[0] === y.id), 'xoá chỉ đánh dấu');
  err(b.call('hmiDelete', { id: 'HMKHONG' }, b.tk), 'KHONG_THAY');
  assert.deepEqual(ok(b.call('audit', { bang: 'ThongSoHMI', khoa: y.id }, b.tk)).nhatKy.map((n) => n.hanhDong), ['xoa', 'tao']);
  for (const a of ['hmiSave', 'hmiDelete']) err(b.call(a, {}, 'gia.mao'), 'HET_PHIEN');
});

// ===== v1.5.0: bảng tính Encoder/Delay/Alignment lưu theo đầu in, có lịch sử =====
const TINH1 = { encoderPPR: '2500', duongKinh: '120', soCanh: 4, divider: '49', kheHoPB1: '0', lechPB2: '1,8', daiSP: '190', tocDo: '850', dpiMoi: '74.86', dpiLapTrinh: '1200' };
test('bảng tính đầu in: lưu đúng các ô xanh, mỗi lần lưu một dòng mới (lịch sử), máy 2 màu nhận JA1–8, opId không trùng', () => {
  const b = setup('demo');
  const x = ok(b.call('calcSave', Object.assign({ chuyen: 'CV23', sanPham: 'SPTEST05', thucTe: '0/15/30/45/64/79/94/109', tinhRa: '0/15/30/45/63.97/78.97/93.97/108.97', ghiChu: 'Thông số ban đầu' }, TINH1), b.tk, 'op-t1')).tinhDauIn;
  assert.equal(x.id, 'TDOPT1'); assert.equal(x.lechPB2, '1.8'); assert.equal(x.soCanh, '4'); assert.equal(x.divider, '49');
  assert.equal(x.thucTe.split('/').length, 8); assert.equal(x.tinhRa.split('/')[4], '63.97'); assert.equal(x.ghiChuDich, '初始参数');
  assert.equal(ok(b.call('calcSave', Object.assign({ chuyen: 'CV23' }, TINH1), b.tk, 'op-t1')).dup, true);
  ok(b.call('calcSave', Object.assign({ chuyen: 'CV23' }, TINH1, { divider: '12' }), b.tk));
  const ds = ok(b.call('data', {}, b.tk)).tinhDauIn.filter((t) => t.chuyen === 'CV23');
  assert.deepEqual(ds.map((t) => t.divider), ['49', '12']);
  assert.equal(ds[1].dpiMoi, '74.86'); assert.equal(ds[1].kheHoPB1, '0');
});

test('bảng tính đầu in: máy 1 màu chỉ JA1–4; chặn ô bắt buộc trống, số sai, edges lạ, chuyền/SP không có; xoá chỉ đánh dấu; cần đăng nhập', () => {
  const b = setup('demo');
  const p = (o) => Object.assign({ chuyen: 'CV01' }, TINH1, o);
  err(b.call('calcSave', p({ thucTe: '1/2/3/4/5' }), b.tk), 'SO');
  err(b.call('calcSave', p({ divider: '' }), b.tk), 'TRONG');
  err(b.call('calcSave', p({ duongKinh: 'abc' }), b.tk), 'SO');
  err(b.call('calcSave', p({ soCanh: 3 }), b.tk), 'SO');
  err(b.call('calcSave', p({ thucTe: '0/15.5' }), b.tk), 'SO');
  err(b.call('calcSave', p({ chuyen: 'PL06' }), b.tk), 'KHONG_THAY');
  err(b.call('calcSave', p({ sanPham: 'SPKHONG' }), b.tk), 'KHONG_THAY');
  const x = ok(b.call('calcSave', p({ thucTe: '0/15/30/45' }), b.tk)).tinhDauIn;
  ok(b.call('calcDelete', { id: x.id }, b.tk));
  assert.ok(!ok(b.call('data', {}, b.tk)).tinhDauIn.some((t) => t.id === x.id));
  assert.ok(rawRows(b, 'TinhDauIn').some((r) => r[0] === x.id));
  assert.deepEqual(ok(b.call('audit', { bang: 'TinhDauIn', khoa: x.id }, b.tk)).nhatKy.map((n) => n.hanhDong), ['xoa', 'tao']);
  for (const a of ['calcSave', 'calcDelete']) err(b.call(a, {}, 'gia.mao'), 'HET_PHIEN');
});

// ===== v1.6.0: mạch điện, số dòng → tờ, cột mới của bảng dây =====
const MACH = { banVe: 'TEST-BV09', ten: 'TEST-PS9 L', capCho: 'Nguồn 24 VDC', dienAp: '24 V', mau: 'Cam', nguon: 'TEST-PS9 đầu ra L', capDi: 'Cam · cáp TEST-C9',
  cauChi: 'TEST-F9 4 A', kepDuong: 'TB91', den: 'TEST-J9 chân 1', kepAm: 'TB95', diemVe: 'TEST-J9 chân 2', dayVe: 'Đen-cặp-cam', to: '6', dong: '211' };

test('mạch điện: lưu có tự dịch "cấp cho", chặn trùng tên trên cùng bản vẽ, chặn thiếu tên / thiếu đường đi / tài liệu không có', () => {
  const b = setup('demo');
  const m = ok(b.call('circuitSave', MACH, b.tk, 'op-m1')).mach;
  assert.equal(m.capChoDich, '24 VDC 电源');
  assert.equal(m.kepDuong, 'TB91'); assert.equal(m.den, 'TEST-J9 chân 1'); assert.equal(m.to, '6');
  assert.equal(ok(b.call('circuitSave', MACH, b.tk, 'op-m1')).dup, true, 'gửi lại cùng opId không tạo bản trùng');
  err(b.call('circuitSave', Object.assign({}, MACH, { ten: 'test-ps9 l' }), b.tk), 'TRUNG');
  ok(b.call('circuitSave', Object.assign({}, MACH, { banVe: 'TEST-BV10' }), b.tk));
  err(b.call('circuitSave', Object.assign({}, MACH, { ten: '' }), b.tk), 'TRONG');
  err(b.call('circuitSave', { ten: 'TEST-RONG' }, b.tk), 'TRONG');
  err(b.call('circuitSave', Object.assign({}, MACH, { ten: 'X', taiLieuId: 'TLKHONGCO' }), b.tk), 'KHONG_THAY');
  err(b.call('circuitSave', Object.assign({}, MACH, { id: 'MDKHONGCO' }), b.tk), 'KHONG_THAY');
  const d = ok(b.call('data', {}, b.tk));
  assert.ok(d.machDien.some((x) => x.id === m.id));
  assert.ok(d.machDien.some((x) => x.id === 'MDTEST03'), 'mạch mẫu của bản xem thử');
  assert.equal(d.toi.ten, 'Chủ app');
});

test('mạch điện: sửa tay bản dịch thì lưu lại không dịch đè; xoá chỉ đánh dấu và ghi nhật ký', () => {
  const b = setup('demo');
  const m = ok(b.call('circuitSave', MACH, b.tk)).mach;
  const tay = ok(b.call('circuitSave', Object.assign({}, MACH, { id: m.id, capChoDich: '手改电源' }), b.tk)).mach;
  assert.equal(tay.capChoDich, '手改电源'); assert.equal(tay.dichTay.capCho, 1);
  const lai = ok(b.call('circuitSave', Object.assign({}, MACH, { id: m.id, cauChi: 'TEST-F9 6 A' }), b.tk)).mach;
  assert.equal(lai.capChoDich, '手改电源', 'không dịch đè bản đã sửa tay');
  assert.equal(lai.cauChi, 'TEST-F9 6 A');
  ok(b.call('circuitDelete', { id: m.id }, b.tk));
  assert.equal(ok(b.call('circuitDelete', { id: m.id }, b.tk)).dup, true);
  err(b.call('circuitDelete', { id: 'MDKHONGCO' }, b.tk), 'KHONG_THAY');
  assert.ok(!ok(b.call('data', {}, b.tk)).machDien.some((x) => x.id === m.id));
  assert.ok(rawRows(b, 'MachDien').some((r) => r[0] === m.id), 'không xoá dòng trên Sheet');
  assert.deepEqual(ok(b.call('audit', { bang: 'MachDien', khoa: m.id }, b.tk)).nhatKy.map((n) => n.hanhDong).sort(), ['sua', 'sua', 'tao', 'xoa']);
  err(b.call('circuitSave', MACH, 'gia.mao.token'), 'HET_PHIEN');
});

test('nhập Excel v1.6: một file gồm dây (cột mới), mạch và dòng → tờ; trùng khoá thì cập nhật; dòng lỗi báo đúng trang', () => {
  const b = setup('demo');
  const r = ok(b.call('wireImport', { tenTep: 'TEST-nguon.xlsx',
    rows: [{ soDay: '08-01', banVe: 'TEST-BV02', to: '8', tuDiem: 'PS2 J-K', denDiem: 'FB2 → TB23', mau: 'Đỏ', tinHieu: 'Gia nhiệt 1', dong: '262', mach: 'PS2 J-K',
      cap: 'cáp TEST-C23', capVoi: 'Đen-cặp-đỏ → TB27', dienAp: '48 VDC', baoVe: 'FB2 10 A', canKiemTra: '' }],
    mach: [Object.assign({}, MACH, { banVe: 'TEST-BV02' }), { banVe: 'TEST-BV01', ten: 'TEST-PSC JK', capCho: 'Gia nhiệt 1', kepDuong: 'TB23', den: 'J60 chân 1', cauChi: 'TEST-F2 8 A' },
      { banVe: 'TEST-BV02', ten: '' }],
    dongTo: [{ banVe: 'TEST-BV02', to: '8', dai: '260–279', noiDung: 'Gia nhiệt 1' }, { banVe: 'TEST-BV02', to: '9', tuDong: '280', denDong: '299', noiDung: 'Nhánh 24 VDC', noiDungDich: '手改' },
      { banVe: 'TEST-BV01', to: '5', dai: '100-119', noiDung: 'Nhánh 24 VDC' }, { banVe: 'TEST-BV02', to: '10', dai: 'abc' }, { banVe: 'TEST-BV02', to: '', dai: '1-2' },
      { banVe: 'TEST-BV02', to: '11', tuDong: '320', denDong: '300' }]
  }, b.tk, 'op-n1'));
  assert.equal(r.them, 1); assert.equal(r.machThem, 1); assert.equal(r.machSua, 1); assert.equal(r.dongThem, 2); assert.equal(r.dongSua, 1);
  assert.deepEqual(r.loi.map((l) => (l.trang || 'day') + ':' + l.dong), ['mach:4', 'dongTo:5', 'dongTo:6', 'dongTo:7']);
  const w = r.dayDien.find((x) => x.soDay === '08-01');
  assert.equal(w.dienAp, '48 VDC'); assert.equal(w.baoVe, 'FB2 10 A'); assert.equal(w.dong, '262'); assert.equal(w.capVoi, 'Đen-cặp-đỏ → TB27');
  assert.equal(r.machDien.find((x) => x.id === 'MDTEST03').cauChi, 'TEST-F2 8 A', 'mạch trùng bản vẽ + tên được cập nhật');
  const d8 = r.dongTo.find((x) => x.banVe === 'TEST-BV02' && x.to === '8');
  assert.equal(d8.tuDong, 260); assert.equal(d8.denDong, 279); assert.equal(d8.noiDungDich, '加热 1');
  const d9 = r.dongTo.find((x) => x.banVe === 'TEST-BV02' && x.to === '9');
  assert.equal(d9.tuDong, 280); assert.equal(d9.noiDungDich, '手改'); assert.equal(d9.dichTay.noiDung, 1);
  assert.equal(r.dongTo.filter((x) => x.banVe === 'TEST-BV01' && x.to === '5').length, 1, 'tờ đã có thì cập nhật, không thêm dòng');
  assert.equal(ok(b.call('wireImport', { mach: [MACH] }, b.tk, 'op-n1')).dup, true, 'gửi lại cùng opId không nhập hai lần');
  // File chỉ có trang mạch (không có trang dây) vẫn nhập được; cả ba trang trống thì báo lỗi
  assert.equal(ok(b.call('wireImport', { mach: [Object.assign({}, MACH, { ten: 'TEST-CHI-MACH' })] }, b.tk)).machThem, 1);
  err(b.call('wireImport', { rows: [], mach: [], dongTo: [] }, b.tk), 'TRONG');
});

test('nâng cấp v1.6: trang DayDien cũ (16 cột) được thêm 7 cột ở cuối, dây cũ giữ nguyên; tạo trang MachDien và DongTo', () => {
  const b = setup('demo');
  const sh = b.ctx.SpreadsheetApp.getActive().getSheetByName('DayDien');
  sh.data = sh.data.map((r) => r.slice(0, 16));
  const d = ok(b.call('data', {}, b.tk));
  assert.equal(sh.data[0].length, 23);
  assert.deepEqual(Array.from(sh.data[0].slice(16)), ['Dong', 'Mach', 'Cap', 'CapVoi', 'DienAp', 'BaoVe', 'CanKiemTra']);
  assert.equal(d.dayDien.find((x) => x.soDay === 'TEST-101').tuDiem, 'PS2-L');
  for (const t of ['MachDien', 'DongTo']) assert.ok(b.ctx.SpreadsheetApp.getActive().getSheetByName(t), t);
  // Chữ bắt đầu bằng - (vd "-24V") vẫn lưu như chữ
  assert.equal(b.ctx.thanhDong('MachDien', { ten: '-24V' })[2], "'-24V");
});

// ===== v1.6.0: encoder và trục của máy in trên từng chuyền =====
test('chuyền lưu encoder / đường kính trục / Edges; kiểm số; form không gửi các ô này thì giữ nguyên', () => {
  const b = setup('demo');
  const c = ok(b.call('lineSave', { id: 'CV16', ma: '16', soMau: 1, encoderPPR: '2500', duongKinhTruc: '120,5', soCanh: '4', encoderGhiChu: 'TEST-ENC' }, b.tk)).chuyen;
  assert.equal(c.encoderPPR, '2500'); assert.equal(c.duongKinhTruc, '120.5'); assert.equal(c.soCanh, '4'); assert.equal(c.encoderGhiChu, 'TEST-ENC');
  const giu = ok(b.call('lineSave', { id: 'CV16', ma: '16', soMau: 1, ghiChu: 'đổi ghi chú' }, b.tk)).chuyen;
  assert.equal(giu.encoderPPR, '2500', 'không gửi ô encoder thì không xoá số cũ'); assert.equal(giu.duongKinhTruc, '120.5');
  const trong = ok(b.call('lineSave', { id: 'CV16', ma: '16', soMau: 1, encoderPPR: '', duongKinhTruc: '', soCanh: '' }, b.tk)).chuyen;
  assert.equal(trong.encoderPPR, ''); assert.equal(trong.soCanh, '');
  err(b.call('lineSave', { id: 'CV16', ma: '16', soMau: 1, soCanh: '3' }, b.tk), 'SO');
  err(b.call('lineSave', { id: 'CV16', ma: '16', soMau: 1, encoderPPR: '0' }, b.tk), 'SO');
  err(b.call('lineSave', { id: 'CV16', ma: '16', soMau: 1, duongKinhTruc: 'abc' }, b.tk), 'SO');
  assert.equal(ok(b.call('data', {}, b.tk)).chuyen.find((x) => x.id === 'CV01').duongKinhTruc, '120', 'số mẫu của bản xem thử');
});

test('lưu bảng tính với encoder / trục khác số của chuyền thì chuyền được cập nhật và ghi nhật ký; giống thì không đụng', () => {
  const b = setup('demo');
  const r1 = ok(b.call('calcSave', Object.assign({ chuyen: 'CV23' }, TINH1, { encoderPPR: '5000', duongKinh: '119.5', soCanh: '2' }), b.tk));
  assert.equal(r1.chuyen.encoderPPR, '5000'); assert.equal(r1.chuyen.duongKinhTruc, '119.5'); assert.equal(r1.chuyen.soCanh, '2');
  const nk = ok(b.call('audit', { bang: 'Chuyen', khoa: 'CV23' }, b.tk)).nhatKy;
  assert.ok(nk.some((n) => n.hanhDong === 'sua' && /119\.5/.test(JSON.stringify(n.sau))), 'nhật ký ghi số mới');
  const r2 = ok(b.call('calcSave', Object.assign({ chuyen: 'CV23' }, TINH1, { encoderPPR: '5000', duongKinh: '119.5', soCanh: '2', divider: '10' }), b.tk));
  assert.equal(r2.chuyen, undefined, 'cùng phần cứng thì không sửa chuyền');
  assert.equal(ok(b.call('data', {}, b.tk)).chuyen.find((x) => x.id === 'CV23').encoderPPR, '5000');
});

test('nâng cấp v1.6: trang Chuyen cũ (13 cột) được thêm 4 cột encoder ở cuối, chuyền cũ giữ nguyên', () => {
  const b = setup('demo');
  const sh = b.ctx.SpreadsheetApp.getActive().getSheetByName('Chuyen');
  sh.data = sh.data.map((r) => r.slice(0, 13));
  const d = ok(b.call('data', {}, b.tk));
  assert.deepEqual(Array.from(sh.data[0].slice(13)), ['EncoderPPR', 'DuongKinhTruc', 'SoCanh', 'EncoderGhiChu']);
  assert.equal(d.chuyen.find((x) => x.id === 'CV01').seriDau, 'TEST-SN-01');
  assert.equal(d.chuyen.find((x) => x.id === 'CV01').encoderPPR, '');
});

// ===== v1.21.0: kế hoạch ca dùng chung một bảng với app Bảo dưỡng (bảng nằm trong file Google Sheet của app Bảo dưỡng) =====
test('kế hoạch ca dùng chung với app Bảo dưỡng: đọc / ghi bảng bên kia, gộp dữ liệu cũ một lần, link lỗi không làm hỏng app', () => {
  const b = setup('demo'), SA = b.ctx.SpreadsheetApp, ps = b.ctx.PropertiesService.getScriptProperties();
  const KHC = ['ID', 'Ngay', 'Dem', 'Nhan', 'Theo', 'GhiChu', 'Tep', 'XacNhan', 'DangChay', 'CapNhat', 'OpId'];
  const dong = (bk, ten) => { const sh = bk.getSheetByName(ten); return sh ? sh.data.slice(1).filter((r) => r && r[0]) : []; };
  // Trước khi nối: kế hoạch + mã đã chọn tay ở file của app này (bản 1.20 lưu ID sản phẩm)
  ps.deleteProperty('CMMS_SHEET');
  ok(b.call('data', {}, b.tk));
  ok(b.call('khImport', { ca: [{ ngay: '2026-10-19', dem: true, nhan: 'CA ĐÊM', theo: { VKY06: [{ ma: 'T001', ten: 'TEST SIZE A' }] } },
    { ngay: '2026-10-20', dem: false, nhan: 'CA NGÀY', theo: { VKY06: [{ ma: 'T002', ten: 'TEST SIZE B' }] } }], tep: 'TEST-cu.xlsx' }, b.tk));
  ok(b.call('khConfirm', { id: '2026-10-19|dem', ds: [] }, b.tk));
  SA.getActive().getSheetByName('KhMa').appendRow(['T009', 'SQTEST03', '2026-10-19 08:00:00']);
  assert.equal(rawRows(b, 'KeHoachCa').length, 2);
  // File app Bảo dưỡng đã có bảng do app Bảo dưỡng ghi: ca ngày 20/10 (đang chạy) + mã T001
  const c = taoCmms(b), bk = SA.openById(c.id), kh = bk.insertSheet('KeHoachCa'), km = bk.insertSheet('KhMa');
  kh.appendRow(KHC); km.appendRow(['ID', 'SanPham', 'CapNhat']);
  kh.appendRow(['2026-10-20|ngay', '2026-10-20', 0, 'CA  NGÀY白班', JSON.stringify({ VKY23: [{ ma: 'T777', ten: 'TEST SP chung 06/23', sl: 12.3, vang: false }] }),
    JSON.stringify({ VKY23: 'TEST ghi chú bên kia' }), 'TEST-bao-duong.xlsx', JSON.stringify({ luc: '2026-10-20 07:40:00', nguoi: 'TEST Tổ trưởng', ds: [{ m: 'VKY23', ten: 'TEST SP chung 06/23' }] }),
    1, '2026-10-20 07:40:00', '']);
  km.appendRow(['T001', 'TEST SIZE A', '2026-10-20 07:00:00']);
  ok(b.call('cmmsLink', { link: 'https://docs.google.com/spreadsheets/d/' + c.id + '/edit' }, b.tk));
  let d = ok(b.call('data', {}, b.tk));
  assert.equal(d.khChung, true); assert.equal(d.khLoi, '');
  assert.deepEqual(d.keHoach.map((x) => x.id), ['2026-10-19|dem', '2026-10-20|ngay'], 'ca cũ ở đây được chép sang, ca trùng giữ của bên kia');
  assert.equal(d.keHoach[1].theo.VKY23[0].ma, 'T777'); assert.equal(d.keHoach[1].ghiChu.VKY23, 'TEST ghi chú bên kia');
  assert.equal(d.keHoach[1].xacNhan.nguoi, 'TEST Tổ trưởng');
  assert.deepEqual(d.keHoach.filter((x) => x.dangChay).map((x) => x.id), ['2026-10-20|ngay'], 'bên kia đã có ca đang chạy → ca chép sang không chạy');
  assert.deepEqual(d.khMa, { T001: 'TEST SIZE A', T009: 'TEST SP chung 06/23' }, 'mã cũ lưu ID được đổi ra tên khi chép sang');
  assert.equal(dong(bk, 'KeHoachCa').length, 2); assert.equal(dong(bk, 'KhMa').length, 2);
  ok(b.call('data', {}, b.tk));
  assert.equal(dong(bk, 'KeHoachCa').length, 2, 'chỉ chép một lần');
  // Nhập / xác nhận / nhớ mã ở app này → ghi vào bảng bên kia, file của app này không đổi
  b.setNow('2026-10-20T13:00:00Z');
  ok(b.call('khImport', { ca: [{ ngay: '2026-10-20', dem: true, nhan: 'CA ĐÊM', theo: { VKY06: [{ ma: 'T002', ten: 'TEST SIZE B' }] } }], tep: 'TEST-moi.xlsx', ghiChu: {} }, b.tk));
  let k = ok(b.call('khConfirm', { id: '2026-10-20|dem', ds: [{ m: 'VKY06', ten: 'TEST SIZE B' }] }, b.tk)).keHoach;
  assert.deepEqual(k.filter((x) => x.dangChay).map((x) => x.id), ['2026-10-20|dem']);
  const rows = dong(bk, 'KeHoachCa'), cot = (r, ten) => r[KHC.indexOf(ten)];
  assert.deepEqual(JSON.parse(JSON.stringify(rows.map((r) => [cot(r, 'ID'), Number(cot(r, 'DangChay'))]))), [['2026-10-20|ngay', 0], ['2026-10-19|dem', 0], ['2026-10-20|dem', 1]], 'ghi vào bảng bên kia, chỉ một ca đang chạy');
  assert.equal(JSON.parse(cot(rows[2], 'XacNhan')).ds[0].m, 'VKY06');
  assert.equal(rawRows(b, 'KeHoachCa').length, 2, 'bảng trong file app này không đổi');
  ok(b.call('khMap', { ma: 'T778', sanPham: 'SQTEST02' }, b.tk));
  assert.deepEqual(Array.from(dong(bk, 'KhMa').find((r) => r[0] === 'T778').slice(0, 2)), ['T778', 'TEST SIZE B']);
  // App Bảo dưỡng xác nhận ca khác (ghi thẳng vào bảng) → lần tải sau ở đây thấy ngay
  const sh = bk.getSheetByName('KeHoachCa');
  sh.getRange(2, KHC.indexOf('DangChay') + 1).setValue(1); sh.getRange(4, KHC.indexOf('DangChay') + 1).setValue(0);
  d = ok(b.call('data', {}, b.tk));
  assert.deepEqual(d.keHoach.filter((x) => x.dangChay).map((x) => x.id), ['2026-10-20|ngay']);
  // Link hỏng (mất quyền / file bị xoá): app vẫn mở được, phần kế hoạch báo lỗi, ghi kế hoạch thì báo lỗi
  ps.setProperty('CMMS_SHEET', 'z'.repeat(40));
  d = ok(b.call('data', {}, b.tk));
  assert.deepEqual(d.keHoach, []); assert.match(d.khLoi, /Không mở được file Google Sheet của app Bảo dưỡng/); assert.ok(d.ghiChu.length > 0);
  err(b.call('khConfirm', { id: '2026-10-20|ngay', ds: [] }, b.tk), 'CMMS');
  // Bỏ nối → quay về bảng trong file của app này
  ok(b.call('cmmsLink', { bo: 1 }, b.tk));
  d = ok(b.call('data', {}, b.tk));
  assert.equal(d.khChung, false); assert.deepEqual(d.keHoach.map((x) => x.id), ['2026-10-19|dem', '2026-10-20|ngay']);
});

test('hướng dẫn máy in theo module: nhập file (thêm / thay theo ID), kiểm khung, xoá', () => {
  const b = setup();
  const mod = (id, ten, n) => ({ id, ten: [ten, ten + ' 中'], tom: ['TEST tóm tắt', 'TEST 摘要'], nguon: 'TEST nguồn',
    muc: Array.from({ length: n || 1 }, (_, i) => ({ loai: 'ds', ten: ['Mục ' + i, '节 ' + i], ds: [['TEST câu', 'TEST 句']] })) });
  let r = ok(b.call('hdImport', { module: [mod('test-bo', 'TEST bo mạch'), mod('test-dau', 'TEST đầu in', 2)] }, b.tk));
  assert.equal(r.moi, 2); assert.deepEqual(r.huongDan.map((m) => m.id), ['test-bo', 'test-dau']);
  // Nhập lại cùng ID: thay nội dung, giữ thứ tự; module mới xếp cuối
  r = ok(b.call('hdImport', { module: [mod('test-bo', 'TEST bo mạch v2', 3), mod('test-muc', 'TEST mực')] }, b.tk));
  assert.equal(r.moi, 1); assert.equal(r.sua, 1);
  assert.deepEqual(r.huongDan.map((m) => m.id), ['test-bo', 'test-dau', 'test-muc']);
  assert.equal(r.huongDan[0].ten[0], 'TEST bo mạch v2'); assert.equal(r.huongDan[0].muc.length, 3);
  assert.equal(rawRows(b, 'HuongDan').length, 3);
  // Có trong dữ liệu tải về
  assert.equal(ok(b.call('data', {}, b.tk)).huongDan.length, 3);
  // Kiểm khung
  err(b.call('hdImport', { module: [] }, b.tk), 'THIEU');
  err(b.call('hdImport', { module: [Object.assign(mod('a b', 'x'))] }, b.tk), 'SAI');
  err(b.call('hdImport', { module: [Object.assign(mod('ok', 'x'), { muc: [{ loai: '<script>' }] })] }, b.tk), 'SAI');
  err(b.call('hdImport', { module: [Object.assign(mod('ok', 'x'), { muc: [{}] })] }, b.tk), 'SAI');
  // Loại mục mới (vd 'giac' — sơ đồ giắc) không cần sửa máy chủ
  ok(b.call('hdImport', { module: [Object.assign(mod('test-giac', 'TEST giắc'), { muc: [{ loai: 'giac', giac: [] }] })] }, b.tk));
  ok(b.call('hdDelete', { id: 'test-giac' }, b.tk));
  err(b.call('hdImport', { module: [Object.assign(mod('ok', 'x'), { ten: [] })] }, b.tk), 'SAI');
  // Xoá
  r = ok(b.call('hdDelete', { id: 'test-dau' }, b.tk));
  assert.deepEqual(r.huongDan.map((m) => m.id), ['test-bo', 'test-muc']);
  err(b.call('hdDelete', { id: 'khong-co' }, b.tk), 'KHONG_THAY');
});

test('ảnh hướng dẫn máy in: lưu chia khúc, đọc ghép lại, ghi đè ngắn hơn thì xoá khúc thừa', () => {
  const b = setup();
  const anh = (n) => 'data:image/png;base64,' + 'A'.repeat(n);
  let r = ok(b.call('hdAnhLuu', { id: 'test-anh', du: anh(100000) }, b.tk));
  assert.equal(r.khuc, 3);
  assert.equal(ok(b.call('hdAnh', { id: 'test-anh' }, b.tk)).du, anh(100000));
  r = ok(b.call('hdAnhLuu', { id: 'test-anh', du: anh(20) }, b.tk));
  assert.equal(r.khuc, 1);
  assert.equal(ok(b.call('hdAnh', { id: 'test-anh' }, b.tk)).du, anh(20));
  assert.equal(rawRows(b, 'HuongDanAnh').filter((x) => x[0] === 'test-anh').length, 1, 'khúc thừa đã xoá trắng ID');
  err(b.call('hdAnh', { id: 'khong-co' }, b.tk), 'KHONG_THAY');
  err(b.call('hdAnhLuu', { id: 'x y', du: anh(10) }, b.tk), 'SAI');
  err(b.call('hdAnhLuu', { id: 'ok', du: 'data:text/html;base64,AAAA' }, b.tk), 'SAI');
  err(b.call('hdAnhLuu', { id: 'ok', du: '<script>' }, b.tk), 'SAI');
});

// ===================== v1.48 Thiết bị · Mật khẩu =====================
test('thiết bị chương trình: mật khẩu ở trang riêng (ẩn), tải về ở trường matKhau, không có trong nhật ký', () => {
  const b = setup();
  const x = ok(b.call('tbSave', { maMay: 'vky06', tenMay: 'Thân dây chuyền VKY06', chuyen: '06', loai: 'PLC', ten: 'PLC 1', hang: 'Mitsubishi', mkDoc: ' TEST-doc ', mkGhi: 'TEST-ghi' }, b.tk, 'opTB1')).thietBi;
  assert.equal(x.id, 'TBOPTB1'); assert.equal(x.maMay, 'VKY06'); assert.equal(x.chuyen, 'VKY06');
  assert.equal(x.coMkDoc, 1); assert.equal(x.coMkGhi, 1); assert.equal(x.mkDoc, undefined);
  assert.equal(ok(b.call('tbSave', { maMay: 'VKY06', ten: 'PLC 1', mkDoc: 'khác' }, b.tk, 'opTB1')).dup, true, 'gửi lại cùng opId không tạo trùng');
  const d = ok(b.call('data', {}, b.tk));
  assert.equal(d.thietBi.length, 1);
  assert.equal(JSON.stringify(d.matKhau), JSON.stringify({ TBOPTB1: { mkDoc: 'TEST-doc', mkGhi: 'TEST-ghi' } }), 'v1.50: mật khẩu tải về cùng dữ liệu (luôn hiện)');
  assert.equal(JSON.stringify(d.thietBi).indexOf('TEST-doc'), -1, 'danh sách thiết bị vẫn không chứa mật khẩu');
  const nk = JSON.stringify(rawRows(b, 'NhatKy')); assert.ok(nk.indexOf('TEST-doc') < 0 && nk.indexOf('TEST-ghi') < 0, 'nhật ký không có mật khẩu');
  assert.ok(nk.indexOf('doiMatKhau') >= 0);
  assert.equal(JSON.stringify(rawRows(b, 'MatKhauCT').map((r) => [r[0], r[1], r[2]])), JSON.stringify([['TBOPTB1', 'TEST-doc', 'TEST-ghi']]), 'cắt khoảng trắng hai đầu');
  assert.equal(JSON.stringify(rawRows(b, 'ThietBiCT')).indexOf('TEST-doc'), -1, 'trang ThietBiCT không chứa mật khẩu');
  const mk = ok(b.call('tbPw', { id: x.id }, b.tk));
  assert.deepEqual([mk.mkDoc, mk.mkGhi], ['TEST-doc', 'TEST-ghi']);
  assert.ok(JSON.stringify(rawRows(b, 'NhatKy')).indexOf('xemMatKhau') >= 0, 'lần xem được ghi nhật ký');
  err(b.call('tbPw', { id: x.id }, 'gia.mao.token'), 'HET_PHIEN');
  assert.equal(ok(b.call('tbSave', { maMay: 'VKY06', ten: 'PLC 9', diaChiIP: '192,168,0,10' }, b.tk)).thietBi.diaChiIP, '192.168.0.10', 'IP gõ dấu phẩy thành dấu chấm');
  err(b.call('tbSave', { maMay: 'VKY06', ten: 'plc  1' }, b.tk), 'TRUNG');
  err(b.call('tbSave', { ten: 'PLC 2' }, b.tk), 'TRONG');
  err(b.call('tbSave', { maMay: 'VKY06', ten: 'PLC 2', loai: 'XYZ' }, b.tk), 'SO');
  err(b.call('tbSave', { maMay: 'VKY06', ten: 'PLC 2', mkDoc: 'a'.repeat(65) }, b.tk), 'SO');
});

test('thiết bị chương trình: đối chiếu từng mật khẩu, đổi mật khẩu thì về chưa kiểm, sửa không gửi mật khẩu thì giữ nguyên', () => {
  const b = setup();
  const x = ok(b.call('tbSave', { maMay: 'O01001', tenMay: 'Máy đóng gói', chuyen: 'VKY01', loai: 'HMI', ten: 'HMI', mkDoc: 'TEST-a', mkGhi: 'TEST-b', kiemDoc: 'Đúng' }, b.tk)).thietBi;
  assert.equal(x.kiemDoc, 'dung'); assert.equal(x.ngayKiem, '2026-10-20'); assert.equal(x.nguoiKiem, 'Chủ app');
  let y = ok(b.call('tbCheck', { id: x.id, kiemGhi: 'sai' }, b.tk)).thietBi;
  assert.equal(y.kiemGhi, 'sai'); assert.equal(y.kiemDoc, 'dung');
  err(b.call('tbCheck', { id: x.id, kiemGhi: 'abc' }, b.tk), 'SO');
  y = ok(b.call('tbSave', { id: x.id, model: 'TEST-GT27' }, b.tk)).thietBi;
  assert.equal(y.model, 'TEST-GT27'); assert.equal(y.coMkDoc, 1); assert.equal(y.kiemGhi, 'sai');
  assert.equal(ok(b.call('tbPw', { id: x.id }, b.tk)).mkGhi, 'TEST-b', 'không gửi mật khẩu thì giữ nguyên');
  y = ok(b.call('tbSave', { id: x.id, mkGhi: 'TEST-c' }, b.tk)).thietBi;
  assert.equal(y.kiemGhi, '', 'đổi mật khẩu ghi → chưa kiểm'); assert.equal(y.kiemDoc, 'dung');
  y = ok(b.call('tbSave', { id: x.id, mkDoc: '' }, b.tk)).thietBi;
  assert.equal(y.coMkDoc, 0, 'xoá trắng mật khẩu đọc');
  y = ok(b.call('tbCheck', { id: x.id, kiemDoc: 'khong' }, b.tk)).thietBi;
  assert.equal(y.kiemDoc, 'khong');
  ok(b.call('tbDelete', { id: x.id }, b.tk));
  assert.equal(ok(b.call('data', {}, b.tk)).thietBi.length, 0);
  err(b.call('tbPw', { id: x.id }, b.tk), 'KHONG_THAY');
});

test('thiết bị chương trình: tạo khung bỏ qua máy đã có; nhập Excel khớp theo mã hoặc máy + tên, ô trống giữ nguyên, có dòng lỗi thì không ghi gì', () => {
  const b = setup();
  ok(b.call('tbSave', { maMay: 'VKY06', tenMay: 'Thân dây chuyền VKY06', chuyen: 'VKY06', loai: 'PLC', ten: 'PLC 1', hang: 'Mitsubishi', mkDoc: 'TEST-giu' }, b.tk));
  const k = ok(b.call('tbFrame', { ds: [{ maMay: 'VKY06', tenMay: 'x', chuyen: 'VKY06', loai: 'PLC', ten: 'PLC 1' }, { maMay: 'VKY06', chuyen: 'VKY06', loai: 'HMI', ten: 'HMI' },
    { maMay: 'VKY23', chuyen: 'VKY23', loai: 'TV', ten: 'Màn TV' }] }, b.tk, 'opK'));
  assert.equal(k.them, 2); assert.equal(k.bo, 1); assert.equal(k.thietBi.length, 3);
  assert.equal(ok(b.call('tbFrame', { ds: [{ maMay: 'VKY99', ten: 'HMI' }] }, b.tk, 'opK')).dup, true);
  const hmi = k.thietBi.find((x) => x.ten === 'HMI');
  const r1 = ok(b.call('tbImport', { rows: [{ id: hmi.id, model: 'TEST-GT25', mkDoc: 'TEST-n1', kiemDoc: 'OK' }, { maMay: 'VKY06', ten: 'plc 1', diaChiIP: '192.168.0.10', mkDoc: '', kiemDoc: 'đúng' },
    { maMay: 'VKY12', tenMay: 'Thân dây chuyền VKY12', chuyen: '12', loai: 'Điều khiển chuyển động', ten: 'Motion', hang: 'Haina' }] }, b.tk));
  assert.deepEqual([r1.them, r1.sua, r1.soMatKhau, r1.doiChieu], [1, 2, 1, 2]);
  assert.equal(r1.matKhau[hmi.id].mkDoc, 'TEST-n1', 'nhập Excel trả mật khẩu mới về app');
  const plc = r1.thietBi.find((x) => x.ten.toUpperCase() === 'PLC 1'), mo = r1.thietBi.find((x) => x.ten === 'Motion');
  assert.equal(plc.diaChiIP, '192.168.0.10'); assert.equal(plc.hang, 'Mitsubishi'); assert.equal(plc.kiemDoc, 'dung');
  assert.equal(ok(b.call('tbPw', { id: plc.id }, b.tk)).mkDoc, 'TEST-giu', 'mật khẩu trống trong file = giữ nguyên');
  assert.equal(ok(b.call('tbPw', { id: hmi.id }, b.tk)).mkDoc, 'TEST-n1');
  assert.equal(mo.loai, 'CD'); assert.equal(mo.chuyen, 'VKY12');
  assert.ok(JSON.stringify(rawRows(b, 'NhatKy')).indexOf('TEST-n1') < 0);
  const truoc = rawRows(b, 'ThietBiCT').length;
  const r2 = ok(b.call('tbImport', { rows: [{ maMay: 'VKY13', ten: 'PLC', hang: 'Delta' }, { maMay: 'VKY13', ten: 'HMI', loai: 'XYZ' }] }, b.tk));
  assert.equal(r2.loi.length, 1); assert.equal(r2.loi[0].dong, 3);
  assert.equal(rawRows(b, 'ThietBiCT').length, truoc, 'có dòng lỗi thì không ghi dòng nào');
});

test('lịch sử sửa chương trình: lưu có tự dịch, bản sau thành bản hiện tại của thiết bị, sửa và xoá chỉ đánh dấu; xuất PDF', () => {
  const b = setup('demo');
  const x = ok(b.call('tbSave', { maMay: 'VKY09', chuyen: 'VKY09', ten: 'PLC 1', banCT: 'TEST-v1' }, b.tk)).thietBi;
  err(b.call('tbEditSave', { thietBi: x.id, ngay: '2026-10-19' }, b.tk), 'TRONG');
  err(b.call('tbEditSave', { thietBi: x.id, ngay: '2030-01-01', noiDung: 'Ghi chú thử' }, b.tk), 'SO');
  err(b.call('tbEditSave', { thietBi: 'TBKHONG', ngay: '2026-10-19', noiDung: 'Ghi chú thử' }, b.tk), 'KHONG_THAY');
  const r = ok(b.call('tbEditSave', { thietBi: x.id, ngay: '2026-10-19', noiDung: 'Ghi chú thử', lyDo: 'Bảo trì', banTruoc: 'TEST-v1', banSau: 'TEST-v2' }, b.tk, 'opSC1'));
  assert.equal(r.suaCT.id, 'SCOPSC1'); assert.equal(r.suaCT.noiDungDich, '测试笔记'); assert.equal(r.suaCT.lyDoDich, '维护');
  assert.equal(r.suaCT.chuyen, 'VKY09'); assert.equal(r.suaCT.tenTB, 'PLC 1'); assert.equal(r.suaCT.nguoi, 'Chủ app');
  assert.equal(r.thietBi.banCT, 'TEST-v2');
  // lần sửa cũ hơn không đè bản hiện tại
  const r2 = ok(b.call('tbEditSave', { thietBi: x.id, ngay: '2026-10-01', noiDung: 'Ghi chú thử', banSau: 'TEST-v0' }, b.tk));
  assert.equal(r2.thietBi, undefined);
  ok(b.call('tbEditSave', { id: r.suaCT.id, thietBi: x.id, ngay: '2026-10-19', noiDung: 'Ghi chú thử', ghiChu: 'TEST sửa' }, b.tk));
  ok(b.call('tbEditDelete', { id: r2.suaCT.id }, b.tk));
  const d = ok(b.call('data', {}, b.tk));
  assert.equal(JSON.stringify(d.suaCT.map((y) => y.id).filter((i) => i !== 'SCTEST01')), JSON.stringify(['SCOPSC1'])); assert.equal(d.suaCT.find((y) => y.id === 'SCOPSC1').ghiChu, 'TEST sửa');
  assert.equal(rawRows(b, 'SuaCT').length, 3, 'xoá chỉ đánh dấu');
  const pdf = ok(b.call('pdf', { html: '<p>TEST</p>', ten: 'Lich su/06' }, b.tk));
  assert.equal(pdf.ten, 'Lich su-06.pdf'); assert.ok(Buffer.from(pdf.b64, 'base64').toString().startsWith('%PDF'));
  err(b.call('pdf', { html: '' }, b.tk), 'TRONG');
});

test('danh sách máy theo app Bảo dưỡng: chuyền + máy, bỏ máy đã xoá, chưa nối thì báo chưa nối', () => {
  const b = setup('demo');
  const d = ok(b.call('tbMachines', {}, b.tk));
  assert.equal(d.lienKet, true); assert.equal(d.chuyen.map((x) => x.ma).join(','), 'VKY06,VKY23'); assert.equal(d.chuyen[0].viTri, 'TEST Xưởng 1');
  assert.ok(d.may.some((x) => x.ma === 'G06001' && x.chuyen === 'VKY06' && x.nhom === 'Máy đóng gói'));
  b.ctx.PropertiesService.getScriptProperties().deleteProperty('CMMS_SHEET');
  assert.equal(ok(b.call('tbMachines', { moi: 1 }, b.tk)).lienKet, false);
});
