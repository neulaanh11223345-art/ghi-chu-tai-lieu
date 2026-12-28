// v1.55 – v1.62: kiểm thử màn Mô hình 3D trên bản xem thử (docs/demo.html) bằng Playwright, có vẽ WebGL thật.
// Bấm như người dùng: toàn cảnh xưởng → chọn chuyền → mở máy → chọn đoạn, cụm, vật liệu → nhập file mô hình → bản mới → mở từ Tài liệu.
// Dữ liệu là máy mẫu TEST tự nghĩ ra (moHinhMau trong src/demo/demo-extra.js).
// Chạy: node tools/build.mjs && node tests/e2e-3d.mjs [thư-mục-ảnh] [phần]. Phần: 1 xem máy và nhập file, 2 kín màn hình trên điện thoại, 3 máy tính, 4 không có WebGL, 5 phóng to, thu nhỏ, kéo trên điện thoại, 6 trên máy tính;
// ghi liền nhiều số (vd 34) thì chạy các phần đó, bỏ trống thì chạy hết. Các phần không phụ thuộc nhau nên mở nhiều cửa sổ chạy cùng lúc được. Không cần ảnh thì ghi - ở chỗ thư mục
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mkdirSync, readFileSync } from 'node:fs';
import vm from 'node:vm';

const pw = await import('playwright').catch(() => import('/opt/node22/lib/node_modules/playwright/index.mjs'));
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), URL_DEMO = pathToFileURL(join(ROOT, 'docs/demo.html')).href, SHOTS = process.argv[2] === '-' ? '' : process.argv[2] || '', PHAN = process.argv[3] || '123456';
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
  // Lời chào sau khi đăng nhập nằm đè lên góc dưới của hình vài giây: chờ nó tắt rồi mới chạm
  const d6 = await diem(p, mx + md / 2, 1500, mz); await p.waitForFunction(([x, y]) => { const e = document.elementFromPoint(x, y); return e && e.closest('.x3dgoc'); }, d6); await p.touchscreen.tap(...d6); await p.waitForFunction(() => /VKY06/.test((document.querySelector('#m3dBen .x3dben h2') || {}).textContent)); await yen(p);
  assert.match(await chu('#m3dBen .x3dben'), /TEST Xưởng 1[\s\S]*dài 9,6 m, cao 2,15 m[\s\S]*Mở mô hình 3D/); await anh(p, '2-chon'); ok('Chọn chuyền bằng nhãn và bằng cách chạm vào khối trên hình');

  // 3. Mở máy: số đầu màn, các đoạn, bảng thông số có số liệu app
  await p.click('#m3dBen [data-act="m3dMo"]'); await xong3d(p, 'may'); await yen(p);
  assert.match(await chu('.x3dtop'), /Toàn cảnh全景VKY06/); assert.match(await chu('.x3dso'), /TEST 500miếng\/phút/); assert.equal(await p.locator('#m3dDoan button').count(), 5);
  assert.match(await chu('#m3dBen'), /Bản vẽ图纸TEST-3D-01/); assert.match(await chu('#m3dBen .x3dapp'), /Sản phẩm đang chạy[\s\S]*TEST SIZE A[\s\S]*Thông số HMI[\s\S]*1200[\s\S]*PLC, HMI, mật khẩu/); await anh(p, '3-may');
  // Miếng mềm đi vòng lô cuối băng tải (tâm 9250, 480) thì cong theo lô: điểm nào trên miếng cũng cách tâm 60 mm ± nửa bề dày. Lúc đó hình đang chạy nên chờ một miếng tới nơi
  const [om0, om1] = await (await p.waitForFunction(() => { const u = X3D._.L.uon, g = u ? u.geometry.attributes.position.array : [], o = []; for (let i = 0; i < g.length; i += 3) if (g[i] > 9255 && g[i + 1] > 485) o.push(Math.hypot(g[i] - 9250, g[i + 1] - 480)); return o.length > 60 && [Math.min(...o), Math.max(...o)]; })).jsonValue();
  assert.ok(om0 > 54 && om1 < 66, 'miếng ôm sát lô: ' + [om0, om1]);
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
  await p.click('.x3dzoom [data-k="0.6"]'); await yen(p); assert.ok(await xa() < x0 * 0.8); await p.click('.x3dzoom [data-k="0"]'); await yen(p); assert.ok(Math.abs(await xa() - x0) < 0.05);
  assert.ok((await hienNhan(p, '.x3dl')).length === 4); await p.click('#m3dCC [data-k="nhan"]'); await yen(p); assert.equal((await hienNhan(p, '.x3dl')).length, 0); await p.click('#m3dCC [data-k="nhan"]');
  await p.click('#m3dCC [data-k="thang"]'); await yen(p); assert.ok(await p.evaluate(() => Math.abs(X3D._.cam.position.x - X3D._.ctl.target.x) < 1e-3 && !X3D._.ctl.enableRotate)); await p.click('#m3dCC [data-k="thang"]');
  await p.click('.x3dtop [data-act="m3dXuong"]'); await xong3d(p, 'xuong'); await p.click('#m3dCC [data-k="tren"]'); await yen(p); assert.ok(await p.evaluate(() => X3D._.cam.position.y > 50)); await p.click('#m3dCC [data-k="tren"]');
  await p.click('.x3dbar [data-x="TEST Xưởng 2"]'); assert.equal(await p.locator('#m3dBen .x3dds button').count(), 1); await p.click('.x3dbar button:first-child'); ok('Phóng to, về góc đầu, nhãn, nhìn thẳng, nhìn từ trên, xem từng xưởng');

  // 6. Nhập file: sai thì báo rõ và không cho lưu; đúng thì lưu vào Tài liệu và hiện ngay ở chỗ của chuyền
  await p.evaluate(() => m3dCv('VKY23')); await p.click('#m3dBen .x3dben [data-act="m3dForm"]');
  const nap = (ten, buf) => p.setInputFiles('#m3dTep', { name: ten, mimeType: 'application/json', buffer: buf }), khoa = () => p.isDisabled('#m3dLuuNut');
  await nap('a.json', Buffer.from('không phải json')); await p.waitForFunction(() => /Đây không phải file mô hình 3D/.test(document.querySelector('#m3dErr').textContent)); assert.ok(await khoa());
  await nap('b.json', mau((j) => { j.khoi[4][1] = 'x'; })); await p.waitForFunction(() => /File mô hình hỏng ở khối 5/.test(document.querySelector('#m3dErr').textContent)); assert.ok(await khoa());
  await nap('c.json', mau((j) => { j.chuyen = 'VKY23'; j.ten = ['TEST <b>máy</b> hai', 'TEST 二']; j.khoi.push(['s', [[1000, 3000, 0], [3000, 3000, 0]], 400, [120, 12, 60], 'trang', { ten: 'ng', nghieng: 30 }]); })); await p.waitForSelector('#m3dMaSel'); assert.equal(await p.inputValue('#m3dMaSel'), 'VKY23'); assert.equal(await chu('#m3dErr'), '');
  assert.match(await chu('#m3dTom'), /TEST <b>máy<\/b> hai[\s\S]*4 đoạn, 25 cụm, 2 vật liệu/); await anh(p, '5-nhap'); await p.click('#m3dLuuNut'); await p.waitForFunction(() => m3dS().mo === 'VKY23' && !document.querySelector('#m3dTep')); await xong3d(p, 'may');
  assert.match(await chu('.x3dtop'), /VKY23/); assert.equal(await p.locator('.x3dtop .chips button').count(), 2, 'đã có hai máy: hàng số để chuyển nhanh'); assert.match(await chu('#m3dBen'), /TEST <b>máy<\/b> hai/);
  // Miếng ghi nghieng 30 (gói trong khe bánh xếp chồng) chạy ngang ở độ cao 3000: miếng nào hiện trên hình cũng chếch đúng 30 độ
  const chech = await p.evaluate(() => { const l = X3D._.L.sp, m = new THREE.Matrix4(), o = []; for (let i = 0; i < l.count; i++) { l.getMatrixAt(i, m); const e = m.elements; if (Math.abs(e[13] - 3000) < 1 && Math.hypot(e[0], e[1]) > 1) o.push(Math.atan2(e[1], e[0]) * 180 / Math.PI); } return o; });
  assert.ok(chech.length >= 4 && chech.every((g) => Math.abs(g - 30) < 0.01), 'miếng nghiêng: ' + chech);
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
  const camZ = () => p.evaluate(() => X3D._.cam.position.z), hien = (f) => p.evaluate((g) => { const h = new Function('u', 'return ' + g), q = X3D._.L.luoi.concat(X3D._.L.gop, X3D._.L.cuon).filter((x) => h(x.userData)).map((x) => x.visible); return q.length ? [q.some(Boolean), q.every(Boolean)].join() : 'không có'; }, f), nut = (k) => p.click(`#m3dCC [data-k="${k}"]`), chon = () => p.evaluate(() => JSON.stringify(m3dS().chon));
  await p.click('#m3dDoan button:first-child'); await yen(p); assert.ok(await camZ() < 0, 'vừa xem giá cuộn đứng sau máy thì vẫn ở phía sau'); await nut('sau'); await yen(p); assert.ok(await camZ() > 0, 'bấm lại Mặt sau thì về phía trước'); const xa1 = await xa(); assert.equal(await hien('u.lop === 4'), 'true,true', 'ống gió bật sẵn');
  await nut('ong'); await yen(p); assert.equal(await hien('u.lop === 4'), 'false,false'); assert.ok(await xa() < xa1 * 0.95, 'tắt ống gió thì máy to ra'); await nut('ong'); await yen(p); assert.ok(Math.abs(await xa() - xa1) < 0.05);
  await nut('sau'); await yen(p); assert.ok(await camZ() < 0, 'ra phía sau'); assert.equal(await hien('u.roi === 1 && u.xa !== 0 && u.lop < 2'), 'true,true', 'nhìn cả máy: thấy tủ điện'); await anh(p, '9-mat-sau');
  await p.click('#m3dDoan [data-doan="0"]'); await yen(p); assert.ok(await camZ() < 0, 'chọn đoạn thì vẫn ở phía sau'); assert.equal(await hien('u.roi === 1'), 'false,false', 'soi đoạn: đồ đứng rời ẩn đi'); assert.match(await chu('#m3dBen'), /đang ẩn để nhìn rõ[\s\S]*Phía sau máy[\s\S]*TEST trục kéo 1[\s\S]*Cụm máy trong đoạn[\s\S]*Ống gió, quạt[\s\S]*TEST quạt gió/); await anh(p, '9-sau-doan');
  await p.click('#m3dBen [data-cum="tu1"]'); await yen(p); assert.ok((await hien('u.roi === 1 && u.xa !== 1 && u.lop < 2')).startsWith('true'), 'chọn tủ điện thì hiện lại'); assert.match(await chu('#m3dBen'), /1,4 m từ đầu vào, phía sau máy/);
  // Cửa tủ quay vào máy: đứng ở lối đi nhìn vào mặt cửa, máy và ống gió tạm ẩn; xoay ra sau lưng tủ thì hiện lại
  assert.ok(await camZ() > -1.3, 'nhìn vào mặt cửa tủ'); assert.equal(await hien('!u.roi && u.lop !== 4 && !u.sp'), 'false,false', 'máy không che tủ'); assert.equal(await hien('u.lop === 4'), 'false,false', 'ống gió không che tủ'); assert.ok(await p.locator('#m3dCC [data-k="ong"].on').count(), 'nút Ống gió vẫn bật'); await anh(p, '9-mat-tu');
  await p.evaluate(() => { const { cam, ctl } = X3D._; cam.position.z = 2 * ctl.target.z - cam.position.z; ctl.update(); X3D.thu(1); }); await yen(p); assert.ok((await hien('!u.roi && u.lop < 2 && u.xa !== 1')).startsWith('true'), 'ra sau lưng tủ thì máy hiện lại'); assert.equal(await hien('u.lop === 4'), 'true,true', 'ống gió cũng hiện lại');
  // Chạm trên hình từ phía sau; chọn cụm mặt trước thì tự quay về phía trước; bấm Mặt sau lúc đó thì xem đoạn chứa cụm
  await p.click('#m3dDoan [data-doan="2"]'); await yen(p); await p.evaluate(() => window.scrollTo(0, 0)); await p.mouse.click(...(await diem(p, 5580, 630, -330))); await p.waitForFunction(() => m3dS().chon.cum === 'truc2'); await yen(p); assert.ok(await camZ() < 0); await anh(p, '9-truc');
  await p.click('#m3dDoan [data-doan="1"]'); await p.click('#m3dBen [data-cum="ep1"]'); await yen(p); assert.ok(await camZ() > 0, 'cụm mặt trước'); await nut('sau'); await yen(p); assert.equal(await chon(), '{"doan":1}'); assert.ok(await camZ() < 0);
  // Tắt ống gió rồi chọn quạt trong bảng: tự bật lại. Đang chọn quạt mà tắt thì thôi chọn. Đổi sang máy khác thì lại đứng phía trước
  await nut('ong'); await p.click('#m3dDoan button:first-child'); await p.click('#m3dLoai [data-loai="ong"]'); assert.equal(await p.locator('#m3dBen [data-cum]').count(), 3); await p.click('#m3dBen [data-cum="quat1"]'); await yen(p); assert.equal(await hien('u.lop === 4'), 'true,true'); assert.match(await chu('#m3dBen'), /TEST 5,5[\s\S]*trước đầu vào 1,1 m, cao 4,6 m/); await anh(p, '9-quat');
  await nut('ong'); assert.equal(await chon(), '{}'); await nut('ong'); await p.evaluate(() => m3dMo('VKY23')); await xong3d(p, 'may'); await yen(p); assert.ok(await camZ() > 0, 'mở máy khác thì đứng phía trước'); await p.evaluate(() => m3dMo('VKY06')); await xong3d(p, 'may'); await yen(p); ok('Khung ngoài, mặt sau, ống gió: bật tắt, đứng đúng phía của cụm, đồ che thì ẩn');

  // 9c. Khung cuộn đứng trước máy: xem cả máy thì thấy; soi một đoạn từ phía trước thì ẩn cho khỏi che, có lời báo và tên để bấm; chọn đúng nó, chọn vật liệu, hay ra phía sau thì hiện lại
  const truocMay = async () => (await hien('u.roi === 2 && !u.lop')).split(',')[0], gocX = () => p.evaluate(() => (X3D._.cam.position.x - X3D._.ctl.target.x) / (X3D._.cam.position.z - X3D._.ctl.target.z));
  assert.equal(await truocMay(), 'true', 'xem cả máy: thấy khung cuộn trước máy'); await anh(p, '9-truoc-may');
  await p.click('#m3dDoan [data-doan="2"]'); await yen(p); assert.equal(await hien('u.roi === 2'), 'false,false', 'soi đoạn: khung trước máy ẩn đi'); assert.match(await chu('#m3dBen'), /Khung cuộn đứng trước máy đang ẩn[\s\S]*Đứng trước máy[\s\S]*TEST khung cuộn trước máy/); assert.ok(Math.abs(await gocX()) < 0.4); await anh(p, '9-truoc-doan');
  await p.click('#m3dBen [data-cum="xa4"]'); await yen(p); assert.equal(await truocMay(), 'true', 'chọn khung cuộn thì hiện lại'); assert.match(await chu('#m3dBen'), /TEST-3D-xa4[\s\S]*5,4 m từ đầu vào, đứng trước máy/); assert.ok(await gocX() < -0.7, 'khung quay ngang với máy: đứng chếch hẳn về phía mặt khung'); await anh(p, '9-truoc-cum');
  await p.click('#m3dBen .x3dds [data-vl="giay"]'); await yen(p); assert.equal(await truocMay(), 'true', 'xem vật liệu thì thấy cả cuộn ở khung trước máy');
  await p.click('#m3dDoan [data-doan="2"]'); await nut('sau'); await yen(p); assert.equal(await truocMay(), 'true', 'đứng phía sau thì khung trước máy không che, để nguyên'); await nut('sau'); await yen(p); assert.equal(await hien('u.roi === 2'), 'false,false');
  await p.click('#m3dDoan button:first-child'); await yen(p); assert.equal(await truocMay(), 'true'); ok('Khung cuộn trước máy: tạm ẩn khi soi một đoạn, chọn đúng nó thì hiện');

  // 9d. Khung cửa sau: đứng phía sau mới có hai nút của nó. Cửa đóng mà soi một đoạn, hay soi một cụm khác, thì cả khung ẩn để thấy truyền động; mở cửa ra thì để nguyên
  const cua = async () => (await Promise.all([5, 6, 7].map((l) => hien('u.lop === ' + l)))).map((x) => +x.startsWith('true')).join(''), coNut = () => p.locator('#m3dCC [data-k="cua"], #m3dCC [data-k="mo"]').count();        // [khung, cánh đóng, cánh mở] có hiện không
  assert.equal(await coNut(), 0, 'đứng phía trước: không có nút cửa sau'); await nut('sau'); await yen(p); assert.equal(await coNut(), 2); assert.equal(await cua(), '110', 'ra phía sau: cửa hiện và đang đóng'); await anh(p, '9-cua-dong');
  await nut('mo'); await yen(p); assert.equal(await cua(), '101', 'mở cửa'); await anh(p, '9-cua-mo'); await p.click('#m3dDoan [data-doan="0"]'); await yen(p); assert.equal(await cua(), '101', 'cửa mở: soi đoạn vẫn để khung'); assert.doesNotMatch(await chu('#m3dBen'), /Cửa sau, tủ điện/); await anh(p, '9-cua-doan');
  await nut('mo'); await yen(p); assert.equal(await cua(), '000', 'cửa đóng: soi đoạn thì ẩn'); assert.match(await chu('#m3dBen'), /Cửa sau, tủ điện, máy keo đứng rời phía sau đang ẩn[\s\S]*Phía sau máy[\s\S]*TEST cửa sau 1/);
  await p.click('#m3dBen [data-cum="cua1"]'); await yen(p); assert.equal(await cua(), '110', 'chọn đúng cửa thì hiện lại'); assert.match(await chu('#m3dBen'), /TEST-3D-cua1[\s\S]*1,3 m từ đầu vào, phía sau máy/); await nut('mo'); await yen(p); assert.equal(await cua(), '101'); await anh(p, '9-cua-cum');
  await nut('cua'); await yen(p); assert.equal(await chon(), '{}', 'tắt cửa sau lúc đang chọn cửa: thôi chọn'); assert.equal(await cua(), '000'); await nut('mo'); await yen(p); assert.equal(await cua(), '101', 'bấm mở lúc đang tắt: tự bật lại');
  // Soi trục truyền động thì khung ẩn dù cửa đang mở; chọn cửa trong bảng loại cụm thì tự bật; chạm vào cánh cửa trên hình cũng chọn được
  await p.click('#m3dDoan [data-doan="2"]'); await p.click('#m3dBen [data-cum="truc2"]'); await yen(p); assert.equal(await cua(), '000'); await nut('mo'); await nut('cua'); await p.click('#m3dDoan button:first-child'); await yen(p); assert.equal(await cua(), '000');
  await p.click('#m3dLoai [data-loai="cua"]'); await yen(p); assert.equal(await cua(), '110'); assert.equal(await p.locator('#m3dBen [data-cum]').count(), 2); await p.click('#m3dBen .x3ddan button'); await yen(p); await p.evaluate(() => window.scrollTo(0, 0)); await p.mouse.click(...(await diem(p, 5450, 400, -464))); await p.waitForFunction(() => m3dS().chon.cum === 'cua3'); await yen(p);
  await p.evaluate(() => m3dMo('VKY06')); await xong3d(p, 'may'); await yen(p); assert.ok(await camZ() > 0); ok('Khung cửa sau: hiện, ẩn, mở, đóng; soi truyền động thì tạm ẩn');

  // 9e. Hình gọn khi nhìn xa: cánh cửa mở và đồ đứng rời nhìn được từ mọi phía nên tấm cắt phải đủ cả mặt sau. Khối kín thì các mặt có hướng của nó cộng lại bằng 0
  const ho = () => p.evaluate(() => X3D._.L.gop.filter((x) => x.userData.xa === 1 && (x.userData.lop > 5 || x.userData.roi) && x.geometry.attributes.aCh).map((x) => {
    const P = x.geometry.attributes.position.array, I = x.geometry.index.array, s = [0, 0, 0]; let dt = 0;
    for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [I[i] * 3, I[i + 1] * 3, I[i + 2] * 3], u = [0, 1, 2].map((k) => P[b + k] - P[a + k]), v = [0, 1, 2].map((k) => P[c + k] - P[a + k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; n.forEach((q, k) => { s[k] += q; }); dt += Math.hypot(...n); }
    return Math.hypot(...s) / dt;
  }));
  const hoMay = await ho(); assert.ok(hoMay.length >= 4 && hoMay.every((v) => v < 0.01), 'tấm thủng mặt sau khi nhìn xa: ' + hoMay.map((v) => v.toFixed(3))); ok('Nhìn xa: cánh cửa và đồ đứng rời kín cả mặt sau');

  // 9f. Chọn quạt trong bảng: bị khối to che trước mặt thì đi vòng ra góc nhìn thấy quạt; không bị che thì giữ góc quen thuộc
  const gocQuat = async (che) => {
    await p.evaluate((h) => { const m = X3D.may('TLTEST3D'), c = m.cum.quat1; m.che0 = m.che0 || m.che; m.che = m.che0.concat(h ? [['', c.x0 - 4000, c.x1 + 4000, 0, 9000, c.z1 + 300, c.z1 + 500]] : []); }, che);
    await p.click('#m3dDoan button:first-child'); await yen(p); await p.click('#m3dLoai [data-loai="ong"]'); await p.click('#m3dBen [data-cum="quat1"]'); await yen(p); return p.evaluate(() => { const c = X3D._.cam.position, t = X3D._.ctl.target; return Math.atan2(c.x - t.x, c.z - t.z) * 180 / Math.PI; });
  };
  const gq = [await gocQuat(0), await gocQuat(1), await gocQuat(0)]; assert.ok(Math.abs(gq[0] + 28) < 1 && Math.abs(gq[2] - gq[0]) < 0.1, 'không bị che: ' + gq); assert.ok(Math.abs(gq[1]) > 80, 'bị che phía trước thì đứng sang bên hay ra sau: ' + gq); await p.click('#m3dDoan button:first-child'); await yen(p); ok('Chọn quạt bị khối khác che thì đi vòng ra góc nhìn thấy');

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
  const [ma0, ...cham] = await p.evaluate(() => { const g = document.querySelector('.x3dgoc'), r = g.getBoundingClientRect(); for (const m of X3D._.xg.may) { if (X3D.may(m.khoa)) continue; const u = new THREE.Vector3((m.x + m.dai / 2) / 1000, 1.2, m.z / 1000).project(X3D._.cam), x = (u.x + 1) / 2 * g.clientWidth, y = (1 - u.y) / 2 * g.clientHeight, t = X3D._.trung(r.top + x, innerWidth - r.right + y), e = document.elementFromPoint(r.right - y, r.top + x); if (t && t.may === m.ma && e && e.tagName === 'CANVAS' && !X3D._.nhanTai(r.top + x, innerWidth - r.right + y)) return [m.ma, r.right - y, r.top + x]; } return []; }); assert.ok(ma0);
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
  await chamK(4000, -900, 2600); await p.waitForFunction(() => !document.querySelector('#m3dTen').textContent); await p.click('.x3dzoom [data-k="0.6"]'); await p.click('.x3dzoom [data-k="0.6"]'); await yen(p); const g2 = await goc3();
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
// Đồ đo dùng chung cho phần 5 và 6, chạy trong trang
const doPhong = (p) => p.evaluate(() => {
  const goc = () => document.querySelector('.x3dgoc'), hop = () => goc().getBoundingClientRect(), xoay = () => !!document.querySelector('.x3dman.xoay'), { cam, ctl } = X3D._, h = (v) => new THREE.Vector3(...v);
  window._z = {
    co: () => [goc().clientWidth, goc().clientHeight], man: (x, y) => { const r = hop(); return xoay() ? [r.right - y, r.top + x] : [r.left + x, r.top + y]; },         // toạ độ trong khung → trên màn
    neo: (x, y) => { const r = hop(); return (xoay() ? X3D._.layNeo(r.top + x, innerWidth - r.right + y) : X3D._.layNeo(r.left + x, r.top + y)).toArray(); },          // chỗ của máy nằm dưới điểm đó (m)
    chieu: (v) => { cam.updateMatrixWorld(); const q = h(v).project(cam); return [(q.x + 1) / 2 * goc().clientWidth, (1 - q.y) / 2 * goc().clientHeight]; },
    tt: (v) => ({ sau: h(v).sub(cam.position).dot(h([0, 0, -1]).applyQuaternion(cam.quaternion)), huong: cam.quaternion.toArray(), tam: ctl.target.toArray(), may: cam.position.toArray() })      // sau: khoảng cách tới điểm v theo hướng nhìn; may: chỗ đặt máy quay
  };
});
lam[5] = async () => {
  // 16. Phóng, kéo trên điện thoại: chỗ của máy nằm dưới ngón tay thì nằm yên dưới ngón tay, nhìn từ góc nào cũng vậy
  const p = await moTrang(390, 844, true); await p.evaluate(() => { Element.prototype.requestFullscreen = Element.prototype.webkitRequestFullscreen = undefined; Object.defineProperty(screen, 'orientation', { value: {}, configurable: true }); go('m3d'); });
  await xong3d(p, 'xuong'); await yen(p); await doPhong(p); const cdp = await p.context().newCDPSession(p), z = (ham, ...a) => p.evaluate(([f, q]) => _z[f](...q), [ham, a]), gui = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  // Hai ngón cách nhau d0 rồi d1, điểm giữa đi từ (x, y) thêm (dx, dy); nga: góc nghiêng của hai ngón
  const chum = async (x, y, d0, d1, dx = 0, dy = 0, nga = 0.6) => {
    const hai = async (t) => { const d = (d0 + (d1 - d0) * t) / 2, m = [x + dx * t, y + dy * t]; return Promise.all([-1, 1].map(async (s, id) => { const [X, Y] = await z('man', m[0] + s * d * Math.cos(nga), m[1] + s * d * Math.sin(nga)); return { x: X, y: Y, id }; })); };
    const a = await hai(0); await gui('touchStart', a.slice(0, 1)); await gui('touchStart', a); for (let i = 1; i <= 5; i++) await gui('touchMove', await hai(i / 5)); await gui('touchEnd', []); await yen(p);
  };
  const thu = async (ten, x, y, d0, d1, dx = 0, dy = 0, nga = 0.6) => {
    const v = await z('neo', x, y), c0 = await z('chieu', v), t0 = await z('tt', v); await chum(x, y, d0, d1, dx, dy, nga); const c1 = await z('chieu', v), t1 = await z('tt', v);
    assert.ok(Math.hypot(c1[0] - c0[0] - dx, c1[1] - c0[1] - dy) < 1.5, `${ten}: chỗ dưới ngón tay bị trôi ${JSON.stringify([c0, c1])}`); assert.ok(t0.huong.every((q, i) => Math.abs(q - t1.huong[i]) < 1e-4), `${ten}: hình bị xoay`); return { lan: t0.sau / t1.sau, t0, t1 };
  };
  for (const [ten, tren] of [['toàn cảnh', false], ['nhìn từ trên', true]]) { await p.evaluate((v) => { m3dS().bat.tren = v; m3dVe(); X3D.canhLai(); }, tren); await yen(p); const [w, h] = await z('co'), r = await thu(ten, w * 0.35, h * 0.6, 60, 150); assert.ok(Math.abs(r.lan - 2.5) < 0.05, `${ten}: phóng ${r.lan}`); }
  await p.evaluate(() => { m3dS().bat.tren = false; m3dMo('VKY06'); }); await xong3d(p, 'may'); await yen(p);
  const GOC = [['nghiêng', {}], ['thẳng', { thang: true }], ['mặt sau', { sau: true }], ['ống gió', { ong: true }]], dat = async (o) => { await p.evaluate((x) => { Object.assign(m3dS().bat, { thang: false, sau: false, ong: false, dong: false }, x); m3dVe(); X3D.canhLai(); }, o); await yen(p); };
  for (const [ten, o] of GOC) for (const k of [0.3, 0.75]) { await dat(o); const [w, h] = await z('co'), r = await thu(`${ten} ${k}`, w * k, h * 0.5, 60, 150); assert.ok(Math.abs(r.lan - 2.5) < 0.05, `${ten} ${k}: phóng ${r.lan}`); }
  // Kéo hai ngón lúc nhìn nghiêng: đi dọc theo máy, không xích ra xa hay lại gần mặt máy
  await dat({}); { const [w, h] = await z('co'); await chum(w / 2, h / 2, 60, 200); for (const dx of [-80, 60]) { const r = await thu('kéo', w / 2, h / 2, 90, 90, dx, 12); assert.ok(Math.abs(r.t0.may[2] - r.t1.may[2]) < 1e-3, 'kéo thì máy quay chạy song song với mặt máy'); assert.ok(Math.abs(r.t0.may[0] - r.t1.may[0]) > 0.1); }
    // Thu nhỏ: hết cỡ thì cả máy nằm gọn trong khung
    for (let i = 0; i < 6; i++) await chum(w / 2, h / 2, 230, 70); for (const x of [0, 9.6]) { const c = await z('chieu', [x, 1, 0]); assert.ok(c[0] > 4 && c[0] < w - 4 && c[1] > 4 && c[1] < h - 4, `thu hết cỡ mà đầu máy ở ngoài khung: ${c}`); } }
  ok('Chụm hai ngón vào đâu phóng đúng vào đó ở mọi góc nhìn; kéo hai ngón thì đi dọc theo máy; thu nhỏ hết cỡ thấy cả máy');

  // 17. Một ngón đặt trúng nhãn hay trúng nút trên hình vẫn là chụm; chạm vào nhãn vẫn chọn được
  await dat({}); const nhan = () => p.evaluate(() => { const n = [...document.querySelectorAll('.x3dl')].filter((x) => x.style.visibility === 'visible')[1].getBoundingClientRect(), g = document.querySelector('.x3dgoc').getBoundingClientRect(); return [n.left + n.width / 2 - g.left, n.top + n.height / 2 - g.top]; });
  { const [x, y] = await nhan(), r = await thu('một ngón trên nhãn', x + 40, y + 40, Math.hypot(80, 80), 200, 0, 0, Math.PI / 4); assert.ok(r.lan > 1.6, 'có phóng'); assert.equal(await p.evaluate(() => JSON.stringify(m3dS().chon)), '{}'); }
  { await dat({}); const c = await p.evaluate(() => { const n = document.querySelector('.x3dzoom [data-k="0.6"]').getBoundingClientRect(), g = document.querySelector('.x3dgoc').getBoundingClientRect(); return [n.left + n.width / 2 - g.left, n.top + n.height / 2 - g.top]; }), r = await thu('một ngón trên nút', c[0], c[1] - 30, 60, 150, 0, 0, Math.PI / 2); assert.ok(Math.abs(r.lan - 2.5) < 0.05); }
  { await dat({}); const c = await nhan(); await p.touchscreen.tap(...(await z('man', ...c))); await p.waitForFunction(() => m3dS().chon.doan !== undefined); await p.evaluate(() => { m3dS().chon = {}; m3dVe(); }); await yen(p); }
  // 18. Kín màn hình, khung tự xoay ngang: chụm vẫn đúng chỗ; chạm hai lần thì phóng vào chỗ chạm; chọn cụm rồi bấm + thì cụm đó lại gần và về giữa
  await p.click('.x3dkin'); await p.waitForFunction(() => document.querySelector('#x3dMan').classList.contains('xoay')); await p.waitForTimeout(200); await yen(p); const [W, H] = await z('co'); assert.ok(W > H);
  for (const k of [0.3, 0.7]) { await p.evaluate(() => X3D.canhLai()); await yen(p); assert.ok(Math.abs((await thu('khung xoay', W * k, H * 0.5, 60, 150)).lan - 2.5) < 0.05); }
  await p.evaluate(() => X3D.canhLai()); await yen(p); { const x = W * 0.3, y = H * 0.55, v = await z('neo', x, y), c0 = await z('chieu', v), t0 = await z('tt', v), m = await z('man', x, y); await p.touchscreen.tap(...m); await p.touchscreen.tap(...m); await yen(p); const c1 = await z('chieu', v), r = t0.sau / (await z('tt', v)).sau; assert.ok(Math.abs(r - 2.5) < 0.05 && Math.hypot(c1[0] - c0[0], c1[1] - c0[1]) < 1.5, `chạm hai lần: phóng ${r}`); }
  await p.evaluate(() => { X3D.canhLai(); m3dChon({ cum: 'xa1' }, 1); }); await yen(p); { const v = (await tamCum(p, 'VKY06', 'xa1')).map((x) => x / 1000), c0 = await z('chieu', v); for (let i = 0; i < 3; i++) { await p.click('.x3dzoom [data-k="0.6"]'); await yen(p); } const c1 = await z('chieu', v), lech = (c) => Math.hypot(c[0] - W / 2, c[1] - H / 2); assert.ok(lech(c1) < lech(c0) * 0.35, `bấm + ba lần: cụm chưa về giữa ${c0} → ${c1}`); }
  await anh(p, '13-phong-cum'); await p.context().close(); ok('Ngón tay đặt trúng nhãn, trúng nút vẫn chụm được; khung xoay ngang, chạm hai lần, nút + đều phóng đúng chỗ');

};
lam[6] = async () => {
  // 19. Máy tính: lăn chuột phóng vào chỗ con trỏ, chuột phải thì trượt theo máy, chuột trái thì xoay
  const q = await moTrang(1440, 900); await q.evaluate(() => { m3dS().bat.dong = false; m3dMo('VKY06'); }); await xong3d(q, 'may'); await yen(q); await doPhong(q); const zq = (ham, ...a) => q.evaluate(([f, b]) => _z[f](...b), [ham, a]), [w, h] = await zq('co');
  for (const k of [0.25, 0.7]) { await q.evaluate(() => X3D.canhLai()); await yen(q); const m = (await zq('man', w * k, h * 0.5)).map(Math.round), o = await zq('man', 0, 0), x = m[0] - o[0], y = m[1] - o[1], v = await zq('neo', x, y), c0 = await zq('chieu', v), t0 = await zq('tt', v); await q.mouse.move(...m); for (let i = 0; i < 5; i++) await q.mouse.wheel(0, -100); await yen(q); const c1 = await zq('chieu', v), r = t0.sau / (await zq('tt', v)).sau; assert.ok(Math.abs(r - Math.exp(1.1)) < 0.06 && Math.hypot(c1[0] - c0[0], c1[1] - c0[1]) < 2, `lăn chuột: phóng ${r}, lệch ${c0} → ${c1}`);
    const v2 = await zq('neo', x, y), d0 = await zq('chieu', v2), s0 = await zq('tt', v2); await q.mouse.down({ button: 'right' }); await q.mouse.move(m[0] - 120, m[1] + 20, { steps: 4 }); await q.mouse.up({ button: 'right' }); await yen(q); const d1 = await zq('chieu', v2), s1 = await zq('tt', v2); assert.ok(Math.hypot(d1[0] - d0[0] + 120, d1[1] - d0[1] - 20) < 1.5, `chuột phải: ${d0} → ${d1}`); assert.ok(Math.abs(s0.may[2] - s1.may[2]) < 1e-3);
    await q.mouse.move(...m); await q.mouse.down(); await q.mouse.move(m[0] + 60, m[1], { steps: 3 }); await q.mouse.up(); await yen(q); const s2 = await zq('tt', v2); assert.ok(s2.huong.some((a, i) => Math.abs(a - s1.huong[i]) > 0.02), 'chuột trái vẫn xoay'); assert.ok(s2.tam.every((a, i) => Math.abs(a - s1.tam[i]) < 1e-3), 'xoay thì tâm nhìn đứng yên'); }
  await q.context().close(); ok('Máy tính: lăn chuột phóng vào chỗ con trỏ, chuột phải trượt theo máy, chuột trái xoay');
};

try {
  for (const k of PHAN) await lam[k]();
  assert.deepEqual(errs, []); console.log('Không có lỗi JavaScript.');
} catch (e) { console.error('✗ Hỏng ở bước', buoc + 1, '\n', e); if (errs.length) console.error('Lỗi JS:', errs.join('\n')); process.exitCode = 1; } finally { await browser.close(); }
