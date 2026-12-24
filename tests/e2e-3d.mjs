// v1.55 – v1.59: kiểm thử màn Mô hình 3D trên bản xem thử (docs/demo.html) bằng Playwright, có vẽ WebGL thật.
// Bấm như người dùng: toàn cảnh xưởng → chọn chuyền → mở máy → chọn đoạn, cụm, vật liệu → nhập file mô hình → bản mới → mở từ Tài liệu.
// Dữ liệu là máy mẫu TEST tự nghĩ ra (moHinhMau trong src/demo/demo-extra.js).
// Chạy: node tools/build.mjs && node tests/e2e-3d.mjs [thư-mục-ảnh] [phần]. Phần: 1 xem máy và nhập file, 2 kín màn hình trên điện thoại, 3 máy tính, 4 không có WebGL;
// ghi liền nhiều số (vd 34) thì chạy các phần đó, bỏ trống thì chạy hết. Bốn phần không phụ thuộc nhau nên mở nhiều cửa sổ chạy cùng lúc được. Không cần ảnh thì ghi - ở chỗ thư mục
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mkdirSync, readFileSync } from 'node:fs';
import vm from 'node:vm';

const pw = await import('playwright').catch(() => import('/opt/node22/lib/node_modules/playwright/index.mjs'));
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), URL_DEMO = pathToFileURL(join(ROOT, 'docs/demo.html')).href, SHOTS = process.argv[2] === '-' ? '' : process.argv[2] || '', PHAN = process.argv[3] || '1234';
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const extra = readFileSync(join(ROOT, 'src/demo/demo-extra.js'), 'utf8'), vmc = vm.createContext({});
vm.runInContext(extra.slice(extra.indexOf('function moHinhMau()'), extra.indexOf('(function napMau()')) + ';globalThis.chu = moHinhMau();', vmc);
const mau = (f) => { const j = JSON.parse(vmc.chu); if (f) f(j); return Buffer.from(JSON.stringify(j)); };

const browser = await pw.chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox'] } : {});
const errs = [];
async function moTrang(w, h, cham, truoc) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: !!cham, isMobile: !!cham, timezoneId: 'Asia/Ho_Chi_Minh' }), page = await ctx.newPage();
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  page.on('dialog', (d) => d.accept()); page.setDefaultTimeout(15000); if (truoc) await page.addInitScript(truoc);
  await page.goto(URL_DEMO); await page.waitForSelector('#pinPad'); for (let i = 0; i < 6; i++) await page.click('#pinPad button[data-k="1"]');
  await page.waitForSelector('#main'); return page;
}
const xong3d = (p, dk) => p.waitForFunction((k) => window.THREE && X3D._.R && !document.querySelector('#x3dCho .empty') && (k === 'xuong' ? !!X3D._.xg && !!X3D.may('TLTEST3D') : !X3D._.xg) && X3D.soLenh > 0, dk);
const hienNhan = (p, sel) => p.$$eval(sel, (a) => a.filter((x) => x.style.visibility === 'visible').map((x) => x.textContent));
// Toạ độ trên màn của một điểm (mm) trong hình
const diem = (p, x, y, z) => p.evaluate((q) => { const v = new THREE.Vector3(q[0], q[1], q[2]).multiplyScalar(0.001).project(X3D._.cam), r = document.querySelector('.x3dgoc').getBoundingClientRect(); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]; }, [x, y, z]);
const tamCum = (p, ma, id) => p.evaluate(([m, i]) => { const c = X3D.may(m3dDs().find((x) => x.ma === m).tl.id).cum[i]; return [(c.x0 + c.x1) / 2, (c.y0 + c.y1) / 2, c.z1]; }, [ma, id]);
// Chờ máy quay đứng yên: ba lần đo liền nhau như nhau, mỗi lần cách ít nhất hai khung hình (máy chậm cũng không đo nhầm lúc chưa kịp quay)
const yen = async (p) => { let cu = '', n = 0; for (let i = 0; i < 60; i++) { const m = await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(X3D._.cam.position.toArray().map((v) => v.toFixed(3)).join()))))); n = m === cu ? n + 1 : 0; if (n > 1) return; cu = m; await p.waitForTimeout(80); } };
let buoc = 0; const ok = (t) => console.log(`✓ ${++buoc}. ${t}`), anh = async (p, n) => { if (SHOTS) await p.screenshot({ path: join(SHOTS, n + '.png') }); };

const lam = [];
lam[1] = async () => {
  const p = await moTrang(390, 844, true), chu = (s) => p.textContent(s);
  // 1. Vào từ khu Sản xuất: toàn cảnh có đủ 16 chuyền, chia theo xưởng của app Bảo dưỡng; chuyền chưa có bản vẽ hiện chỗ chờ
  await p.click('.tabs .tab[data-v="khu:sx"]'); await p.click('.seg.khu-seg button[data-v="m3d"]'); await xong3d(p, 'xuong');
  await p.waitForFunction(() => /TEST Xưởng 1/.test(document.querySelector('#m3dBen').textContent)); await yen(p);
  assert.match(await chu('.x3dso'), /Dây chuyền产线162 xưởng[\s\S]*Đã dựng 3D已建模1[\s\S]*Chờ bản vẽ待图纸15/);
  assert.equal(await p.locator('#m3dBen .x3dds button').count(), 16); assert.deepEqual(await p.locator('#m3dBen .tbxu-h b > .vi').allTextContents(), ['TEST Xưởng 1', 'TEST Xưởng 2', 'Chưa rõ xưởng']);
  assert.ok((await hienNhan(p, '.x3dl')).length >= 14, 'nhãn số của các chuyền hiện trên hình');
  assert.match(await chu('#m3dGhi'), /xếp tạm theo số chuyền\. Bấm "Xếp vị trí máy"/); await anh(p, '1-xuong'); ok('Toàn cảnh: 16 chuyền chia theo xưởng, chuyền chưa có bản vẽ là chỗ chờ');

  // 2. Chọn chuyền bằng nhãn, bằng cách chạm vào khối trên hình, bằng danh sách
  await p.evaluate(() => [...document.querySelectorAll('.x3dl')].find((x) => x.textContent === '23').click());
  assert.match(await chu('#m3dBen .x3dben h2'), /VKY23/); assert.match(await chu('#m3dBen .x3dben'), /Chờ bản vẽ\. Cần bản vẽ tổng thể[\s\S]*Nhập file mô hình/); await yen(p);
  const [mx, mz, md] = await p.evaluate(() => { const x = X3D._.xg.may.find((y) => y.ma === 'VKY06'); return [x.x, x.z, x.dai]; });
  await p.click('.x3dzoom [data-k="0"]'); await p.evaluate(() => { m3dS().cv = ''; m3dVe(); }); await yen(p);
  await p.touchscreen.tap(...(await diem(p, mx + md / 2, 1500, mz))); await p.waitForFunction(() => /VKY06/.test((document.querySelector('#m3dBen .x3dben h2') || {}).textContent)); await yen(p);
  assert.match(await chu('#m3dBen .x3dben'), /TEST Xưởng 1[\s\S]*dài 9,6 m, cao 2,15 m[\s\S]*Mở mô hình 3D/); await anh(p, '2-chon'); ok('Chọn chuyền bằng nhãn và bằng cách chạm vào khối trên hình');

  // 3. Mở máy: số đầu màn, các đoạn, bảng thông số có số liệu app
  await p.click('#m3dBen [data-act="m3dMo"]'); await xong3d(p, 'may'); await yen(p);
  assert.match(await chu('.x3dtop'), /Toàn cảnh全景VKY06/); assert.match(await chu('.x3dso'), /TEST 500miếng\/phút/); assert.equal(await p.locator('#m3dDoan button').count(), 5);
  assert.match(await chu('#m3dBen'), /Bản vẽ图纸TEST-3D-01/); assert.match(await chu('#m3dBen .x3dapp'), /Sản phẩm đang chạy[\s\S]*TEST SIZE A[\s\S]*Thông số HMI[\s\S]*1200[\s\S]*PLC, HMI, mật khẩu/); await anh(p, '3-may');
  // Đang chạy thì hình tự vẽ tiếp; tắt Chuyển động thì đứng yên
  const khung = () => p.evaluate(() => X3D._.R.info.render.frame); let f0 = await khung(); await p.waitForTimeout(500); assert.ok(await khung() > f0, 'mô hình đang chạy');
  await p.click('#m3dCC [data-k="dong"]'); await p.waitForTimeout(150); f0 = await khung(); await p.waitForTimeout(400); assert.equal(await khung(), f0, 'tắt chuyển động thì không vẽ nữa, đỡ tốn pin'); ok('Mở máy: thông số, số liệu app, bật tắt chuyển động');

  // 4. Đoạn → cụm → vật liệu → loại cụm; bấm thẳng vào cụm trên hình
  await p.click('#m3dDoan [data-doan="1"]'); assert.match(await chu('#m3dBen h2'), /Đoạn 2/); assert.match(await chu('#m3dBen'), /2,40 m[\s\S]*TEST trục ép[\s\S]*TEST màng đáy/); await yen(p);
  await p.click('#m3dBen [data-cum="ep1"]'); assert.match(await chu('#m3dBen'), /TEST trục ép[\s\S]*TEST-3D-ep1[\s\S]*TEST vừa[\s\S]*4,0 m từ đầu vào/); await yen(p); await anh(p, '4-cum');
  await p.click('#m3dBen .x3dds [data-vl="giay"]'); assert.match(await chu('#m3dBen'), /TEST giấy lót[\s\S]*khoảng 180 mm \(ước lượng\)[\s\S]*Đi qua các cụm[\s\S]*TEST phun keo/);
  await p.click('#m3dBen .x3ddan button'); await p.click('#m3dLoai [data-loai="cat"]'); assert.equal(await p.locator('#m3dBen [data-cum]').count(), 2); await p.click('#m3dBen .x3ddan button'); await yen(p);
  await p.evaluate(() => window.scrollTo(0, 0)); await p.mouse.click(...(await diem(p, ...(await tamCum(p, 'VKY06', 'xa1'))))); await p.waitForFunction(() => /TEST trục xả màng/.test(document.querySelector('#m3dBen').textContent)); ok('Đoạn, cụm, vật liệu, loại cụm; bấm cụm ngay trên hình');

  // 5. Nhãn, phóng to, nhìn thẳng, quay lại toàn cảnh
  await p.click('#m3dDoan button:first-child'); await yen(p); const xa = () => p.evaluate(() => X3D._.cam.position.distanceTo(X3D._.ctl.target)), x0 = await xa();
  await p.click('.x3dzoom [data-k="0.75"]'); await yen(p); assert.ok(await xa() < x0 * 0.8); await p.click('.x3dzoom [data-k="0"]'); await yen(p); assert.ok(Math.abs(await xa() - x0) < 0.05);
  assert.ok((await hienNhan(p, '.x3dl')).length === 4); await p.click('#m3dCC [data-k="nhan"]'); await yen(p); assert.equal((await hienNhan(p, '.x3dl')).length, 0); await p.click('#m3dCC [data-k="nhan"]');
  await p.click('#m3dCC [data-k="thang"]'); await yen(p); assert.ok(await p.evaluate(() => Math.abs(X3D._.cam.position.x - X3D._.ctl.target.x) < 1e-3 && !X3D._.ctl.enableRotate)); await p.click('#m3dCC [data-k="thang"]');
  await p.click('.x3dtop [data-act="m3dXuong"]'); await xong3d(p, 'xuong'); await p.click('#m3dCC [data-k="tren"]'); await yen(p); assert.ok(await p.evaluate(() => X3D._.cam.position.y > 50)); await p.click('#m3dCC [data-k="tren"]');
  await p.click('.x3dbar [data-x="TEST Xưởng 2"]'); assert.equal(await p.locator('#m3dBen .x3dds button').count(), 1); await p.click('.x3dbar button:first-child'); ok('Phóng to, về góc đầu, nhãn, nhìn thẳng, nhìn từ trên, xem từng xưởng');

  // 6. Nhập file: sai thì báo rõ và không cho lưu; đúng thì lưu vào Tài liệu và hiện ngay ở chỗ của chuyền
  await p.evaluate(() => m3dCv('VKY23')); await p.click('#m3dBen .x3dben [data-act="m3dForm"]');
  const nap = (ten, buf) => p.setInputFiles('#m3dTep', { name: ten, mimeType: 'application/json', buffer: buf }), khoa = () => p.isDisabled('#m3dLuuNut');
  await nap('a.json', Buffer.from('không phải json')); await p.waitForFunction(() => /Đây không phải file mô hình 3D/.test(document.querySelector('#m3dErr').textContent)); assert.ok(await khoa());
  await nap('b.json', mau((j) => { j.khoi[4][1] = 'x'; })); await p.waitForFunction(() => /File mô hình hỏng ở khối 5/.test(document.querySelector('#m3dErr').textContent)); assert.ok(await khoa());
  await nap('c.json', mau((j) => { j.chuyen = 'VKY23'; j.ten = ['TEST <b>máy</b> hai', 'TEST 二']; })); await p.waitForSelector('#m3dMaSel'); assert.equal(await p.inputValue('#m3dMaSel'), 'VKY23'); assert.equal(await chu('#m3dErr'), '');
  assert.match(await chu('#m3dTom'), /TEST <b>máy<\/b> hai[\s\S]*4 đoạn, 22 cụm, 2 vật liệu/); await anh(p, '5-nhap'); await p.click('#m3dLuuNut'); await p.waitForFunction(() => m3dS().mo === 'VKY23' && !document.querySelector('#m3dTep')); await xong3d(p, 'may');
  assert.match(await chu('.x3dtop'), /VKY23/); assert.equal(await p.locator('.x3dtop .chips button').count(), 2, 'đã có hai máy: hàng số để chuyển nhanh'); assert.match(await chu('#m3dBen'), /TEST <b>máy<\/b> hai/);
  // Nhập lại: thành bản mới của đúng tài liệu đó, bản cũ còn nguyên
  await p.click('#m3dBen > .card > .btns [data-act="m3dForm"]'); await nap('d.json', mau((j) => { j.chuyen = 'VKY23'; j.thongSo[0][1] = 'TEST 777'; })); await p.waitForSelector('#m3dMaSel'); assert.match(await chu('#m3dMoi'), /đã có mô hình/); await p.click('#m3dLuuNut'); await p.waitForFunction(() => /TEST 777/.test(document.querySelector('.x3dso').textContent));
  const ban = await p.evaluate(() => S.data.taiLieu.filter((x) => (x.the || []).includes('VKY23') && x.the.includes('3D')).map((x) => [x.maTL, x.phienBan, x.hienHanh, x.tenTep])); assert.equal(ban.length, 2); assert.equal(ban[0][0], ban[1][0]); assert.deepEqual(ban.map((x) => x[1] + ':' + (x[2] ? 1 : 0)).sort(), ['1:0', '2:1']); assert.equal(ban[0][3], 'mo-hinh-3d-VKY23.json');
  await p.click('.x3dtop [data-act="m3dXuong"]'); await xong3d(p, 'xuong'); assert.match(await chu('.x3dso'), /Đã dựng 3D已建模2[\s\S]*Chờ bản vẽ待图纸14/); ok('Nhập file mô hình: file sai bị chặn, file đúng vào đúng chuyền, nhập lại thành bản mới');

  // 7. Bấm tài liệu mô hình trong Tài liệu thì mở thẳng hình; lần sau đọc bản đã giữ trên máy, không cần tải lại
  await p.evaluate(() => go('tl')); await p.evaluate(() => moTL(S.data.taiLieu.find((x) => x.id === 'TLTEST3D').id)); await p.waitForFunction(() => S.view === 'm3d' && m3dS().mo === 'VKY06'); await xong3d(p, 'may');
  await p.evaluate(() => { layBlob = () => Promise.reject(new Error('không được tải lại · x')); X3D.quen('TLTEST3D'); m3dNap(m3dTls().find((x) => x.id === 'TLTEST3D')); });
  await p.waitForFunction(() => X3D.may('TLTEST3D')); await xong3d(p, 'may'); ok('Mở từ Tài liệu; đọc lại từ bộ nhớ của máy');

  // 8. Hai mức chi tiết: nhìn cả máy thì vẽ lưới gọn đã gộp, lại gần thì đủ nét; chạm ở mức nào cũng trúng cụm. Bộ đứng vuông góc sau máy cũng chọn được
  const muc = () => p.evaluate(() => { const o = [0, 0]; X3D._.L.luoi.concat(X3D._.L.gop).forEach((x) => { if (x.visible && x.userData.xa !== undefined) o[x.userData.xa]++; }); return o; });      // [số lưới đủ nét, số lưới gọn] đang vẽ
  const chamIn = async () => { await p.evaluate(() => window.scrollTo(0, 0)); await p.mouse.click(...(await diem(p, 4480, 1180, 428))); await p.waitForFunction(() => m3dS().chon && m3dS().chon.cum === 'in1'); };
  await p.click('.x3dzoom [data-k="0"]'); await yen(p); let mu = await muc(); assert.ok(mu[0] === 0 && mu[1] > 0, 'nhìn cả máy: ' + mu); await chamIn(); await yen(p); mu = await muc(); assert.ok(mu[0] > 0 && mu[1] === 0, 'lại gần: ' + mu); await anh(p, '7-lai-gan');
  await chamIn(); await p.click('#m3dBen .x3ddan button'); await p.click('#m3dDoan [data-doan="1"]'); await p.click('#m3dBen [data-cum="xa3"]'); assert.match(await chu('#m3dBen'), /TEST giá cuộn ngoài[\s\S]*TEST-3D-xa3/); await yen(p); await p.click('#m3dBen .x3ddan button'); ok('Hai mức chi tiết: nhìn xa vẽ bản gọn, lại gần đủ nét, chạm vẫn trúng cụm');

  // 9. Khung ngoài của máy: mặc định ẩn, bấm thì hiện
  const ngoai = () => p.evaluate(() => X3D._.L.luoi.concat(X3D._.L.gop).filter((x) => x.userData.lop === 3).map((x) => x.visible)); let ng = await ngoai(); assert.ok(ng.length && ng.every((v) => !v)); await p.click('#m3dCC [data-k="ngoai"]'); await yen(p); assert.ok((await ngoai()).every(Boolean)); await p.click('#m3dCC [data-k="ngoai"]');

  // 9b. Mặt sau và ống gió. Bấm Mặt sau thì máy quay ra đứng phía sau; soi một đoạn thì tủ điện đứng rời ẩn đi cho khỏi che, chọn đúng nó thì hiện lại
  const camZ = () => p.evaluate(() => X3D._.cam.position.z), hien = (f) => p.evaluate((g) => { const h = new Function('u', 'return ' + g), q = X3D._.L.luoi.concat(X3D._.L.gop, X3D._.L.cuonR || []).filter((x) => h(x.userData)).map((x) => x.visible); return q.length ? [q.some(Boolean), q.every(Boolean)].join() : 'không có'; }, f), nut = (k) => p.click(`#m3dCC [data-k="${k}"]`), chon = () => p.evaluate(() => JSON.stringify(m3dS().chon));
  await p.click('#m3dDoan button:first-child'); await yen(p); assert.ok(await camZ() < 0, 'vừa xem giá cuộn đứng sau máy thì vẫn ở phía sau'); await nut('sau'); await yen(p); assert.ok(await camZ() > 0, 'bấm lại Mặt sau thì về phía trước'); const xa1 = await xa(); assert.equal(await hien('u.lop === 4'), 'true,true', 'ống gió bật sẵn');
  await nut('ong'); await yen(p); assert.equal(await hien('u.lop === 4'), 'false,false'); assert.ok(await xa() < xa1 * 0.95, 'tắt ống gió thì máy to ra'); await nut('ong'); await yen(p); assert.ok(Math.abs(await xa() - xa1) < 0.05);
  await nut('sau'); await yen(p); assert.ok(await camZ() < 0, 'ra phía sau'); assert.equal(await hien('u.roi === 1 && u.xa !== 0 && u.lop < 2'), 'true,true', 'nhìn cả máy: thấy tủ điện'); await anh(p, '9-mat-sau');
  await p.click('#m3dDoan [data-doan="0"]'); await yen(p); assert.ok(await camZ() < 0, 'chọn đoạn thì vẫn ở phía sau'); assert.equal(await hien('u.roi === 1'), 'false,false', 'soi đoạn: đồ đứng rời ẩn đi'); assert.match(await chu('#m3dBen'), /đang ẩn để nhìn rõ[\s\S]*Phía sau máy[\s\S]*TEST trục kéo 1[\s\S]*Cụm máy trong đoạn[\s\S]*Ống gió, quạt[\s\S]*TEST quạt gió/); await anh(p, '9-sau-doan');
  await p.click('#m3dBen [data-cum="tu1"]'); await yen(p); assert.ok((await hien('u.roi === 1 && u.xa !== 1 && u.lop < 2')).startsWith('true'), 'chọn tủ điện thì hiện lại'); assert.match(await chu('#m3dBen'), /1,4 m từ đầu vào, phía sau máy/);
  // Chạm trên hình từ phía sau; chọn cụm mặt trước thì tự quay về phía trước; bấm Mặt sau lúc đó thì xem đoạn chứa cụm
  await p.click('#m3dDoan [data-doan="2"]'); await yen(p); await p.evaluate(() => window.scrollTo(0, 0)); await p.mouse.click(...(await diem(p, 5580, 630, -330))); await p.waitForFunction(() => m3dS().chon.cum === 'truc2'); await yen(p); assert.ok(await camZ() < 0); await anh(p, '9-truc');
  await p.click('#m3dDoan [data-doan="1"]'); await p.click('#m3dBen [data-cum="ep1"]'); await yen(p); assert.ok(await camZ() > 0, 'cụm mặt trước'); await nut('sau'); await yen(p); assert.equal(await chon(), '{"doan":1}'); assert.ok(await camZ() < 0);
  // Tắt ống gió rồi chọn quạt trong bảng: tự bật lại. Đang chọn quạt mà tắt thì thôi chọn. Đổi sang máy khác thì lại đứng phía trước
  await nut('ong'); await p.click('#m3dDoan button:first-child'); await p.click('#m3dLoai [data-loai="ong"]'); assert.equal(await p.locator('#m3dBen [data-cum]').count(), 3); await p.click('#m3dBen [data-cum="quat1"]'); await yen(p); assert.equal(await hien('u.lop === 4'), 'true,true'); assert.match(await chu('#m3dBen'), /TEST 5,5[\s\S]*trước đầu vào 1,1 m, cao 4,6 m/); await anh(p, '9-quat');
  await nut('ong'); assert.equal(await chon(), '{}'); await nut('ong'); await p.evaluate(() => m3dMo('VKY23')); await xong3d(p, 'may'); await yen(p); assert.ok(await camZ() > 0, 'mở máy khác thì đứng phía trước'); await p.evaluate(() => m3dMo('VKY06')); await xong3d(p, 'may'); await yen(p); ok('Khung ngoài, mặt sau, ống gió: bật tắt, đứng đúng phía của cụm, đồ che thì ẩn');

  // 10. Xếp vị trí máy: ghi tay theo thứ tự trong xưởng; mã lạ, ghi hai lần thì chặn; nhập file cũng vào đúng bảng này
  await p.click('.x3dtop [data-act="m3dXuong"]'); await xong3d(p, 'xuong'); await p.click('#m3dBen [data-act="m3dMbForm"]'); const o = p.locator('#ov [data-may]'); assert.equal(await o.count(), 2, 'mỗi xưởng một ô ghi thứ tự máy');
  await o.nth(0).fill('15 > 06, 01 VKY15'); assert.match(await chu('#m3dMbTom'), /Ghi hai lần: VKY15/); assert.ok(await p.isDisabled('#m3dMbNut'), 'ghi hai lần thì chưa cho lưu');
  await o.nth(0).fill('15 > 06, 99'); assert.match(await chu('#m3dMbTom'), /App không có chuyền này: VKY99/); assert.ok(await p.isDisabled('#m3dMbNut'), 'mã lạ thì chưa cho lưu'); await p.evaluate(() => closeSheet());
  await p.click('#m3dBen > .btns [data-act="m3dForm"]'); await nap('mb.json', Buffer.from(JSON.stringify({ loai: 'mat-bang-3d', phienBan: 1, xuong: [{ ten: ['TEST Xưởng 1', '1#车间'], may: ['VKY15', 'VKY06'] }, { ten: ['TEST Xưởng 2', '2#车间'], may: ['VKY18', 'VKY01', 'VKY12'] }], dauDay: 'xa', dauGiua: 'vao' })));
  await p.waitForSelector('#ov [data-act="m3dMbLuu"]'); assert.match(await o.nth(0).inputValue(), /15\D+06/); assert.match(await o.nth(1).inputValue(), /18\D+01\D+12/); await anh(p, '8-vi-tri'); await p.click('#ov [data-act="m3dMbLuu"]');
  await p.waitForFunction(() => !document.querySelector('#ov') && m3dMb() && X3D._.xg && !document.querySelector('#x3dCho .empty')); await yen(p);
  const vt = () => p.evaluate(() => Object.fromEntries(X3D._.xg.may.map((x) => [x.ma, [x.x, x.z, x.di]]))), v = await vt(); assert.equal(Object.keys(v).length, 16);
  assert.ok(v.VKY15[1] < v.VKY06[1] && v.VKY18[1] < v.VKY01[1] && v.VKY01[1] < v.VKY12[1], 'máy đầu dãy ở phía xa'); assert.ok(v.VKY15[0] < v.VKY18[0] && v.VKY15[2] === -v.VKY18[2], 'hai xưởng quay mặt vào nhau');
  assert.match(await chu('#m3dGhi'), /đúng thứ tự đã khai/); await p.evaluate(() => { layBlob = () => Promise.reject(new Error('không được tải lại · x')); M3D_MB_NHO.id = ''; M3D_MB_NHO.v = null; m3dVe(); }); await p.waitForFunction(() => m3dMb() && X3D._.xg && !document.querySelector('#x3dCho .empty')); assert.deepEqual(await vt(), v);
  await anh(p, '9-xuong-dung-cho'); ok('Xếp vị trí máy: ghi tay có kiểm tra, nhập file, mở lại từ bộ nhớ');

  await p.context().close();
};
lam[2] = async () => {
  const p = await moTrang(390, 844, true), chu = (s) => p.textContent(s);
  await p.evaluate(() => go('m3d')); await xong3d(p, 'xuong'); await yen(p);
  // 11. Kín màn hình trên điện thoại: nằm ngang. Máy không cho khoá hướng (iPhone) thì khung tự xoay, chạm vẫn trúng; cầm ngang thật thì thôi xoay
  const lop = () => p.evaluate(() => [...document.querySelector('#x3dMan').classList].filter((x) => x !== 'x3dman' && x !== 'khongts').sort().join(' ')), hopMan = () => p.evaluate(() => { const r = document.querySelector('#x3dMan').getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round); });
  await p.evaluate(() => { Object.defineProperty(document.documentElement, 'requestFullscreen', { value: undefined, configurable: true }); document.documentElement.webkitRequestFullscreen = undefined; Object.defineProperty(screen, 'orientation', { value: {}, configurable: true }); m3dS().cv = ''; m3dVe(); });
  await p.click('.x3dkin'); await p.waitForTimeout(300); await yen(p); assert.equal(await lop(), 'hinh kin ngang xoay'); assert.deepEqual(await hopMan(), [0, 0, 390, 844]); assert.ok(await p.evaluate(() => X3D._.cam.aspect) > 2, 'mở ra chỉ còn hình, hình chiếm hết màn'); await anh(p, '10-kin-ngang');
  const an = () => p.evaluate(() => ['#m3dDau', '#m3dCC', '#m3dBen'].map((s) => document.querySelector(s).offsetHeight === 0).join()); assert.equal(await an(), 'true,true,true', 'thanh chọn, nút lớp và bảng thông số đều ẩn');
  // Chỗ chạm: giữa thân một chuyền chưa có bản vẽ, không bị máy khác hay nhãn che
  const [ma0, ...cham] = await p.evaluate(() => { const g = document.querySelector('.x3dgoc'), r = g.getBoundingClientRect(); for (const m of X3D._.xg.may) { if (X3D.may(m.khoa)) continue; const u = new THREE.Vector3((m.x + m.dai / 2) / 1000, 1.2, m.z / 1000).project(X3D._.cam), x = (u.x + 1) / 2 * g.clientWidth, y = (1 - u.y) / 2 * g.clientHeight, t = X3D._.trung(r.top + x, innerWidth - r.right + y), e = document.elementFromPoint(r.right - y, r.top + x); if (t && t.may === m.ma && e && e.tagName === 'CANVAS') return [m.ma, r.right - y, r.top + x]; } return []; }); assert.ok(ma0);
  const goc3 = () => p.evaluate(() => X3D._.cam.position.toArray().concat(X3D._.ctl.target.toArray()).map((v) => Math.round(v * 1000))), g0 = await goc3();
  await p.touchscreen.tap(...cham); await p.waitForFunction((m) => m3dS().cv === m, ma0); await yen(p); assert.equal(await chu('#m3dTen'), ma0 + 'Chờ bản vẽ待图纸'); assert.deepEqual(await goc3(), g0, 'chạm lúc chỉ còn hình: máy quay đứng yên'); assert.equal(await an(), 'true,true,true');
  // Bấm vào tên: chú thích mở ra đúng máy đó. Tắt chú thích thì lại chỉ còn hình
  await p.click('#m3dTen button'); assert.equal(await lop(), 'kin ngang xoay'); assert.equal(await an(), 'false,false,false'); assert.equal((await chu('#m3dBen .x3dben h2')).trim(), ma0); assert.equal(await p.getAttribute('.x3dchu', 'aria-pressed'), 'true'); await yen(p); await anh(p, '10-chu-thich'); await p.click('.x3dchu'); assert.equal(await lop(), 'hinh kin ngang xoay'); await yen(p);
  await p.setViewportSize({ width: 844, height: 390 }); await p.waitForTimeout(250); assert.equal(await lop(), 'hinh kin ngang'); await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(250); assert.equal(await lop(), 'hinh kin ngang xoay');
  await p.evaluate(() => m3dForm('')); assert.equal(await lop(), '', 'mở bảng nhập thì thôi kín màn hình'); await p.evaluate(() => closeSheet()); await p.click('.x3dkin'); await p.click('.x3dkin'); assert.equal(await lop(), ''); await p.click('.x3dkin'); await p.evaluate(() => go('home')); assert.equal(await p.evaluate(() => m3dS().kin), 0);
  // Máy cho khoá hướng (Android): chỉ khoá, không xoay thêm khung; thu về thì mở khoá
  await p.exposeFunction('_xoayMay', (n) => p.setViewportSize(n ? { width: 844, height: 390 } : { width: 390, height: 844 }));
  await p.evaluate(() => { window._nk = []; window._lop = []; Object.defineProperty(screen, 'orientation', { value: { lock: async (h) => { _nk.push(h); await _xoayMay(1); }, unlock: () => { _nk.push('mo'); _xoayMay(0); } }, configurable: true }); go('m3d'); }); await xong3d(p, 'xuong');
  await p.evaluate(() => new MutationObserver(() => _lop.push(document.querySelector('#x3dMan').className)).observe(document.querySelector('#x3dMan'), { attributes: true })); await p.click('.x3dkin'); await p.waitForFunction(() => document.querySelector('#x3dMan').classList.contains('ngang')); await p.waitForTimeout(600); assert.equal(await lop(), 'hinh kin ngang'); assert.ok(!(await p.evaluate(() => _lop.some((x) => /xoay/.test(x)))), 'không xoay khung lần nào');
  await p.click('.x3dkin'); await p.waitForFunction(() => innerHeight > innerWidth); assert.deepEqual(await p.evaluate(() => _nk), ['landscape', 'mo']); assert.equal(await lop(), '');
  // Một máy: chỉ còn hình thì không nhãn, không thước; chạm cụm chỉ hiện tên, chạm ra ngoài thì thôi. Tự phóng rồi bật tắt chú thích, thu về: vẫn nhìn đúng chỗ đó
  await p.evaluate(() => { Object.defineProperty(screen, 'orientation', { value: {}, configurable: true }); m3dMo('VKY06'); }); await xong3d(p, 'may'); await yen(p); await p.click('.x3dkin'); await p.waitForTimeout(300); await yen(p);
  assert.equal(await lop(), 'hinh kin ngang xoay'); assert.equal((await hienNhan(p, '.x3dl, .x3dm')).length, 0); assert.equal(await p.evaluate(() => X3D._.L.thuoc.visible), false); await anh(p, '12-chi-hinh');
  const chamK = async (x, y, z) => { const v = await p.evaluate((q) => { const g = document.querySelector('.x3dgoc'), u = new THREE.Vector3(...q).multiplyScalar(0.001).project(X3D._.cam), r = g.getBoundingClientRect(); return [r.right - (1 - u.y) / 2 * g.clientHeight, r.top + (u.x + 1) / 2 * g.clientWidth]; }, [x, y, z]); await p.touchscreen.tap(...v); };
  const g1 = await goc3(); await chamK(...(await tamCum(p, 'VKY06', 'xa1'))); await p.waitForFunction(() => /TEST trục xả màng/.test(document.querySelector('#m3dTen').textContent)); await yen(p); assert.deepEqual(await goc3(), g1); assert.equal(await an(), 'true,true,true'); await anh(p, '12-cham-cum');
  await chamK(4000, -900, 2600); await p.waitForFunction(() => !document.querySelector('#m3dTen').textContent); await p.click('.x3dzoom [data-k="0.75"]'); await p.click('.x3dzoom [data-k="0.75"]'); await yen(p); const g2 = await goc3();
  await p.click('.x3dchu'); await yen(p); assert.deepEqual(await goc3(), g2, 'bật chú thích: vẫn nhìn đúng chỗ đã phóng'); assert.equal(await lop(), 'kin ngang xoay'); assert.equal(await p.evaluate(() => X3D._.L.thuoc.visible), true); const hang = await p.$$eval('#m3dCC button', (a) => new Set(a.map((x) => x.offsetTop)).size); assert.equal(hang, 1, 'nút lớp gọn một hàng'); await anh(p, '12-chu-thich');
  await p.click('.x3dchu'); await p.click('.x3dkin'); await yen(p); assert.deepEqual(await goc3(), g2, 'thu về: vẫn nhìn đúng chỗ đã phóng'); await p.click('.x3dkin'); await p.click('.x3dzoom [data-k="0"]'); await yen(p); assert.ok((await goc3()).some((v, i) => Math.abs(v - g2[i]) > 50)); await p.click('.x3dlui'); await xong3d(p, 'xuong'); assert.equal(await lop(), 'hinh kin ngang xoay'); await p.click('.x3dkin');
  ok('Kín màn hình trên điện thoại: nằm ngang, chỉ còn hình; chú thích bật tắt được, chạm vẫn trúng, thu về thì đứng lại');
  await p.context().close();

};
lam[3] = async () => {
  // 12. Màn hình máy tính: mục ở thanh bên; không cỡ màn nào bị tràn ngang; nhãn không đè lên nhau
  const q = await moTrang(1440, 900); await q.click('.side [data-v="m3d"], aside [data-v="m3d"], nav [data-v="m3d"]'); await xong3d(q, 'xuong');
  for (const [w, h] of [[360, 740], [375, 667], [768, 1024], [1024, 768], [1180, 820], [1340, 768], [1920, 1080]]) {
    await q.setViewportSize({ width: w, height: h });
    for (const ma of ['', 'VKY06']) {
      await q.evaluate((m) => { if (m) m3dMo(m); else ACT.m3dXuong(); }, ma); await xong3d(q, ma ? 'may' : 'xuong'); await q.waitForTimeout(250); await yen(q);
      const r = await q.evaluate(() => { const o = [...document.querySelectorAll('.x3dl')].filter((x) => x.style.visibility === 'visible').map((x) => x.getBoundingClientRect()), c = document.querySelector('#x3dCho').getBoundingClientRect(); let de = 0; o.forEach((a, i) => o.slice(i + 1).forEach((b) => { if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) de++; }));
        return { tran: document.documentElement.scrollWidth - innerWidth, n: o.length, de, ngoai: o.filter((a) => a.left < c.left - 1 || a.right > c.right + 1 || a.top < c.top - 1).length, cat: [...document.querySelectorAll('.x3dso b, .x3dcc button, .x3dtop b')].filter((x) => x.scrollWidth > x.clientWidth + 1).length }; });
      assert.deepEqual([r.tran, r.de, r.ngoai, r.cat], [0, 0, 0, 0], `${w}×${h} ${ma || 'toàn cảnh'}: ${JSON.stringify(r)}`); assert.ok(r.n >= (ma ? 4 : 14), `${w}×${h} ${ma}: chỉ ${r.n} nhãn`);
    }
  }
  await anh(q, '6-1920'); ok('Bảy cỡ màn hình: không tràn ngang, nhãn không đè nhau, chữ không bị cắt');

  // 13. Kín màn hình trên máy tính: không xoay, có bảng bên; phím Esc thoát
  await q.setViewportSize({ width: 1440, height: 900 }); await q.evaluate(() => m3dMo('VKY06')); await xong3d(q, 'may'); await q.click('.x3dkin'); await q.waitForTimeout(300); await yen(q); assert.deepEqual(await q.evaluate(() => [document.querySelector('.x3dgoc').clientWidth, document.querySelector('.x3dgoc').clientHeight, document.querySelector('#m3dBen').offsetWidth]), [1440, 900, 0], 'chỉ còn hình'); await anh(q, '11-chi-hinh'); await q.click('.x3dchu'); await yen(q); const kinQ = () => q.evaluate(() => [...document.querySelector('#x3dMan').classList].filter((x) => x !== 'x3dman' && x !== 'khongts').join(' '));
  assert.equal(await kinQ(), 'kin'); assert.ok(await q.evaluate(() => { const r = document.querySelector('.x3dgoc').getBoundingClientRect(), b = document.querySelector('#m3dBen').getBoundingClientRect(); return r.width > 1000 && r.height > 700 && b.left >= r.right - 1 && b.width > 300; })); await anh(q, '11-kin-may-tinh'); await q.keyboard.press('Escape'); await q.waitForFunction(() => !document.querySelector('#x3dMan').classList.contains('kin')); ok('Kín màn hình trên máy tính: chỉ còn hình, bật chú thích thì có bảng bên, Esc thì thu về');

  // 14. iPhone thu hồi bộ nhớ hình (mất WebGL): tự dựng lại. Chưa nối app Bảo dưỡng: vẫn đủ 16 chuyền, báo vì sao chưa chia được theo xưởng
  await q.evaluate(() => { window._R = X3D._.R; X3D._.R.forceContextLoss(); }); await q.waitForFunction(() => X3D._.R && X3D._.R !== window._R && !document.querySelector('#x3dCho .empty') && X3D.soLenh > 0);
  assert.equal(await q.locator('#x3dCho canvas').count(), 1); assert.equal((await hienNhan(q, '.x3dl')).length, 4);
  await q.evaluate(async () => { await api('cmmsLink', { bo: 1 }); TB_MAY.ds = null; localStorage.removeItem('gctl_tbMay'); S.m3hoi = 0; ACT.m3dXuong(); go('home'); go('m3d'); });
  await q.waitForFunction(() => /Chưa nối app Bảo dưỡng/.test(document.querySelector('#m3dGhi').textContent)); assert.equal(await q.locator('#m3dBen .x3dds button').count(), 16); assert.equal(await q.locator('.x3dbar').count(), 0);
  await q.context().close(); ok('Mất WebGL thì tự dựng lại; chưa nối app Bảo dưỡng vẫn xem được');

};
lam[4] = async () => {
  // 15. Máy không có WebGL: báo rõ, vẫn xem được thông số
  const k = await moTrang(390, 844, true, () => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (l, ...a) { return /webgl/.test(l) ? null : g.call(this, l, ...a); }; });
  await k.evaluate(() => m3dMo('VKY06')); await k.waitForFunction(() => /không hiện được hình 3D/.test(document.querySelector('#x3dCho').textContent) && /TEST 500/.test(document.querySelector('.x3dso').textContent)); await k.click('#m3dDoan [data-doan="0"]'); assert.match(await k.textContent('#m3dBen'), /Đoạn 1[\s\S]*TEST trục xả màng/); ok('Không có WebGL: báo rõ, vẫn xem được thông số');
};

try {
  for (const k of PHAN) await lam[k]();
  assert.deepEqual(errs, []); console.log('Không có lỗi JavaScript.');
} catch (e) { console.error('✗ Hỏng ở bước', buoc + 1, '\n', e); if (errs.length) console.error('Lỗi JS:', errs.join('\n')); process.exitCode = 1; } finally { await browser.close(); }
