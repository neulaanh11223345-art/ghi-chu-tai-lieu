// Kiểm thử toàn luồng trên bản xem thử (docs/demo.html) bằng Playwright, khổ iPhone 390×844.
// Bấm thật như người dùng: đăng nhập PIN, ghi chú có ảnh, mất mạng rồi có mạng, tải tài liệu + phiên bản,
// tra dây → mở bản vẽ, nhập Excel, máy tính DPI/tần số/delay, xuất Excel song ngữ. Không được có lỗi JavaScript.
// Chạy: node tools/build.mjs && node tests/e2e.mjs [thư-mục-ảnh]
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mkdirSync, readFileSync } from 'node:fs';

const pw = await import('playwright').catch(() => import('/opt/node22/lib/node_modules/playwright/index.mjs'));
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const URL_DEMO = pathToFileURL(join(ROOT, 'docs/demo.html')).href;
const SHOTS = process.argv[2] || '';
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const browser = await pw.chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox', '--disable-gpu', '--no-zygote', '--single-process'] } : {});
const errs = [];
// Giờ trình duyệt theo giờ Việt Nam như máy thật ở nhà máy: máy chủ ghi giờ VN, còn "giờ máy" lấy theo trình duyệt,
// chạy theo UTC thì từ 0h đến 7h sáng hai bên lệch ngày và bước chọn tay sản phẩm máy in hỏng oan
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, acceptDownloads: true, timezoneId: 'Asia/Ho_Chi_Minh' });
const page = await ctx.newPage();
page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
// Hộp "Xoá mục này?" — người dùng bấm Đồng ý
page.on('dialog', (d) => d.accept());
const shot = async (n) => { if (SHOTS) { await page.waitForTimeout(250); await page.screenshot({ path: join(SHOTS, n + '.png') }); } };
const wait = (ms) => page.waitForTimeout(ms || 400);
const text = (sel) => page.textContent(sel);
// v1.12: chọn chuyền PLC qua thẻ đầu màn Chương trình (bảng chọn chuyền)
const chonCv = async (cv) => { await page.click('#ctHeroBox [data-act="ctLinePick"]'); await page.click(`#ov [data-act="ctLineSet"][data-cv="${cv}"]`); await wait(); };
let step = 0;
const ok = (msg) => console.log(`✓ ${++step}. ${msg}`);
// v1.41: thanh dưới = Trang chủ · Chương trình · Sản xuất · Máy in · Tài liệu (4 khu). Máy in có hàng nút con
// Thông số / Tính toán / Tra dây / Hướng dẫn; Tài liệu có Tài liệu / Ghi chú. Tìm ở thanh trên, Cài đặt mở từ hình tròn chữ cái.
const KHU_CUA = { ct: 'ct', tbct: 'ct', sx: 'sx', may: 'mi', tinh: 'mi', day: 'mi', hd: 'mi', tl: 'tl', gc: 'tl' };
const tab = async (v) => {
  if (v === 'home') await page.click('.tabs .tab[data-v="home"]');
  else if (v === 'tim') await page.click('#timBtn');
  else if (v === 'them' || v === 'cai') await page.click('#caiBtn');
  else {
    const k = KHU_CUA[v]; await page.click(`.tabs .tab[data-v="khu:${k}"]`); await wait();
    if (await page.$(`.seg.khu-seg button[data-v="${v}"]`)) await page.click(`.seg.khu-seg button[data-v="${v}"]`);
  }
  await wait();
};
const bamPin = async (pin) => { for (const k of pin) await page.click(`#pinPad button[data-k="${k}"]`); await wait(700); };
// Ảnh PNG 1×1 làm "ảnh chụp tại chỗ"
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n');

try {
  await page.goto(URL_DEMO);
  await wait(600);

  // 1. Đăng nhập: sai PIN báo lỗi song ngữ; đúng PIN mặc định thì nhắc đổi PIN
  await bamPin('000000');
  assert.match(await text('#lErr'), /PIN/);
  await shot('01-dang-nhap');
  await bamPin('111111');
  await page.waitForSelector('#main');
  assert.match(await text('.toast'), /PIN mặc định/);
  assert.match(await text('.toast'), /默认PIN/);
  ok('Đăng nhập PIN; sai PIN báo lỗi; PIN mặc định được nhắc đổi');

  // 1b. v1.42 Trang chủ: lời chào + chỉ 4 ô biểu tượng (Chương trình · Sản xuất · Máy in · Tài liệu); bấm ô mới mở danh mục các mục bên trong;
  // thanh dưới 5 nút ngang nhau theo 4 khu; Tìm ở thanh trên, Cài đặt mở từ hình tròn chữ cái
  assert.match(await text('header.bar h1'), /Trang chủ/);
  assert.match(await text('header.bar h1'), /首页/);
  assert.equal(await page.locator('#caiBtn .avdot:not([hidden])').count(), 1, 'đã đồng bộ: chấm xanh trên hình tròn chữ cái');
  assert.deepEqual(await page.locator('#main .khuo').evaluateAll((a) => a.map((x) => x.id)), ['khu_ct', 'khu_sx', 'khu_mi', 'khu_tl']);
  assert.equal(await page.locator('#main .khm-i').count(), 0, 'trang chủ chỉ hiện ô biểu tượng, chưa hiện danh mục');
  assert.equal(await page.locator('#main .row.note').count(), 0, 'trang chủ điện thoại bỏ Ghi chú gần đây');
  assert.equal(await page.locator('#main .mtile').count(), 0, 'bỏ lưới ô lối tắt cũ');
  assert.match(await text('#khu_ct .khuo-so'), /\/16/);
  assert.match(await text('#khu_sx'), /Sản xuất[\s\S]*1\s*\/16/);
  assert.equal(await page.locator('#khu_mi .khuo-can').count(), 1, 'ô Máy in có số việc cần xem');
  await page.click('#khu_ct'); await wait();
  assert.equal(await page.locator('#ov .khm-i[data-a="khuCt"]').count(), 7, 'danh mục Chương trình có đủ 7 mục');
  await page.click('#ov [data-act="close"]'); await wait(300);
  await page.click('#khu_sx'); await wait();
  assert.match(await text('#ov .khm'), /Chưa nhập kế hoạch/);
  await page.click('#ov [data-act="close"]'); await wait(300);
  await page.click('#khu_mi'); await wait();
  for (const v of ['may', 'tinh', 'day', 'hd']) assert.equal(await page.locator(`#ov .khm-i[data-v="${v}"]`).count(), 1, 'danh mục Máy in thiếu ' + v);
  assert.match(await text('#ov .khm-i[data-v="may"] em'), /2/, '2 chuyền thiếu encoder');
  assert.match(await text('#ov .khm-i[data-v="day"] em'), /1/, '1 dây cần kiểm tra');
  await page.click('#ov [data-act="close"]'); await wait(300);
  await page.click('#khu_tl'); await wait();
  for (const v of ['tl', 'gc']) assert.equal(await page.locator(`#ov .khm-i[data-v="${v}"]`).count(), 1, 'danh mục Tài liệu thiếu ' + v);
  await page.click('#ov [data-act="close"]'); await wait(300);
  assert.match(await text('#main .hello'), /Chủ app/);
  assert.equal(await page.locator('#main .sxo').count(), 0);
  assert.equal(await page.locator('#main .lnc').count(), 0, 'không hiện lưới các chuyền trên màn chính');
  assert.equal((await text('#caiBtn')).trim(), 'C');
  assert.deepEqual(await page.locator('.tabs .tab').evaluateAll((a) => a.map((x) => x.dataset.v)), ['home', 'khu:ct', 'khu:sx', 'khu:mi', 'khu:tl']);
  assert.equal(await page.locator('.tabs .tab.sc').count(), 0, 'không còn nút Tìm nổi giữa thanh dưới');
  assert.equal(await page.locator('header.bar #timBtn').count(), 1, 'nút Tìm ở thanh trên');
  assert.equal(await page.locator('.tabs .bdg:visible').count(), 0, 'không có việc chờ thì không hiện số');
  await shot('01b-trang-chu');
  // Khu Sản xuất: bấm ô → danh mục → "Mở Sản xuất" → màn Sản xuất (3 ô + Nhập kế hoạch + Danh mục sản phẩm), thanh dưới sáng nút Sản xuất
  await page.click('#khu_sx'); await wait(); await page.click('#ov .khm-top'); await wait();
  assert.equal(await page.locator('#ov').count(), 0, 'chọn mục thì danh mục đóng lại');
  assert.match(await text('header.bar h1'), /Sản xuất/);
  assert.equal(await page.locator('.tabs .tab.on[data-v="khu:sx"]').count(), 1);
  assert.equal(await page.locator('#main .sxo').count(), 3);
  assert.equal(await page.locator('#main #khBtn').count(), 1);
  assert.equal(await page.locator('#main #sxDmBtn').count(), 1);
  assert.match(await text('#sxCaBtn'), /Chưa nhập kế hoạch/);
  await page.click('#sxLinesBtn'); await wait();
  assert.equal(await page.locator('#ov .lnc').count(), 16);
  assert.match(await text('#ov .lnc[data-cv="PL06"]'), /TEST SIZE A/);
  await page.click('#ov .lnc[data-cv="PL06"]'); await wait();
  assert.match(await text('#ctHeroBox'), /06[\s\S]*TEST SIZE A/, 'bấm ô chuyền mở màn Chương trình đúng chuyền');
  assert.equal(await page.locator('.tabs .tab.on[data-v="khu:ct"]').count(), 1);
  assert.equal(await page.locator('#fabPLC').count(), 0, 'bỏ nút Tải bảng nổi che chữ');
  // Khu Chương trình: nút mục ở trang chủ mở thẳng đúng mục
  await tab('home');
  await page.click('#khu_ct'); await wait(); await page.click('#ov .khm-i[data-m="tocdo"]'); await wait();
  assert.equal(await page.locator('#ctMuc [data-m="tocdo"].on').count(), 1);
  // Khu Máy in: nút Tra dây mở đúng màn con, hàng nút con có Thông số · Tính toán · Tra dây · Hướng dẫn
  await tab('home');
  await page.click('#khu_mi'); await wait(); await page.click('#ov .khm-i[data-v="day"]'); await wait();
  assert.equal(await page.locator('.seg.khu-seg button.on[data-v="day"]').count(), 1);
  assert.deepEqual(await page.locator('.seg.khu-seg button').evaluateAll((a) => a.map((x) => x.dataset.v)), ['may', 'tinh', 'day', 'hd']);
  await tab('tl');
  assert.deepEqual(await page.locator('.seg.khu-seg button').evaluateAll((a) => a.map((x) => x.dataset.v)), ['tl', 'gc']);
  // Bấm lại nút khu thì về màn con đã mở lần trước
  await tab('day'); await tab('tl'); await page.click('.tabs .tab[data-v="khu:mi"]'); await wait();
  assert.equal(await page.locator('.seg.khu-seg button.on[data-v="day"]').count(), 1);
  // Tìm (thanh trên) có nút quay lại về màn trước
  await page.click('#timBtn'); await wait();
  assert.equal(await page.locator('header.bar .back').count(), 1);
  await page.click('header.bar .back'); await wait();
  assert.equal(await page.locator('.seg.khu-seg button.on[data-v="day"]').count(), 1);
  // Cài đặt: tiêu đề Cài đặt, có nút quay lại, không còn danh sách "Các mục"; nút Cập nhật ở đây
  await tab('them');
  assert.match(await text('header.bar h1'), /Cài đặt/);
  assert.equal(await page.locator('header.bar .back').count(), 1);
  assert.equal(await page.locator('#main .row[data-act="goV"][data-v="ct"]').count(), 0);
  await page.click('#capNhatBtn2');
  await page.waitForSelector('.toast:has-text("Đã cập nhật")', { timeout: 5000 });
  assert.match(await text('.toast'), /Đã cập nhật dữ liệu mới nhất/);
  assert.match(await text('.toast'), /已更新/);
  await wait(300);
  assert.equal(await page.locator('#capNhatBtn2[disabled]').count(), 0, 'xong thì nút bấm lại được');
  await tab('home');
  // Nhắc dán lại Code.gs chỉ khi máy chủ cũ hơn bản app cần (bản chỉ đổi giao diện thì không nhắc)
  assert.equal(await page.locator('#lechBan').count(), 0);
  await page.evaluate(() => { S.data.phienBan = '1.22.1'; render(); });
  assert.match(await text('#lechBan'), /Máy chủ đang chạy bản 1\.22\.1, app cần từ bản 1\.36\.0/);
  await page.evaluate(() => { S.data.phienBan = '1.36.0'; render(); });
  assert.equal(await page.locator('#lechBan').count(), 0, 'Code.gs 1.36.0 (thêm trang TocDoTruc của Tính tốc độ) thì không nhắc');
  ok('Trang chủ 4 khu, thanh dưới 5 nút theo khu, Tìm ở thanh trên, Cài đặt từ hình tròn chữ cái, nút Cập nhật tải lại dữ liệu');

  // 2. Trang Tìm: gõ không dấu ra cả ghi chú, tài liệu, dây
  await tab('tim');
  await page.fill('#q', 'nguon 24');
  await wait(500);
  assert.equal(await page.locator('#main .row.wire').count(), 1);
  assert.match(await text('#main .row.wire'), /TEST-101/);
  await page.fill('#q', 'dau in');
  await wait(500);
  assert.ok(await page.locator('#main .row.note').count() >= 2, 'tìm "dau in" phải ra ghi chú mẫu');
  assert.ok(await page.locator('#main .row.doc').count() >= 1, 'tìm "dau in" phải ra tài liệu "Sổ tay đầu in mẫu"');
  assert.ok(await page.locator('#main mark').count() > 0, 'chữ khớp phải được tô');
  await shot('02-tim-kiem');
  await page.fill('#q', '编码器');
  await wait(500);
  assert.equal(await page.locator('#main .row.wire').count(), 2);
  await page.fill('#q', 'khongcogi-xyz');
  await wait(500);
  assert.match(await text('#main'), /Không thấy kết quả/);
  await page.fill('#q', '');
  ok('Một ô tìm cho ghi chú + tài liệu + dây, không dấu và chữ Trung đều tìm được');

  // 3. Ghi chú mới có ảnh, tự dịch tiếng Trung
  await tab('gc');
  await page.click('#fabNote');
  await page.fill('#nTitle', 'Thay lọc mực');
  await page.fill('#nBody', 'Thay lọc mực');
  await page.fill('#nTags', 'TEST-03, bảo trì');
  await page.setInputFiles('#nPhoto', { name: 'anh.png', mimeType: 'image/png', buffer: PNG });
  await wait(600);
  assert.equal(await page.locator('#nThumbs .th').count(), 1);
  await shot('03-ghi-chu-moi');
  await page.click('#nSave');
  await wait(800);
  const moi = page.locator('#main .row.note', { hasText: 'Thay lọc mực' });
  assert.equal(await moi.count(), 1);
  assert.match(await moi.textContent(), /更换墨水过滤器/);
  ok('Ghi chú có ảnh chụp tại chỗ, tiêu đề tự dịch sang tiếng Trung');

  // 4. Mở ghi chú: ảnh tải qua máy chủ; sửa tay bản dịch → lưu lại vẫn giữ bản sửa tay
  await moi.click();
  await wait(800);
  assert.ok(await page.locator('#ov .thumbs img[src^="data:image"]').count() === 1, 'ảnh phải hiện');
  await page.click('#ov [data-act="noteEdit"]');
  await wait();
  await page.fill('#nTitleZh', '更换过滤器（手改）');
  await page.click('#nSave');
  await wait(700);
  await page.locator('#main .row.note', { hasText: 'Thay lọc mực' }).click();
  await wait(500);
  await page.click('#ov [data-act="noteEdit"]');
  await wait();
  await page.fill('#nBody', 'Thay lọc mực — lần 2');
  await page.click('#nSave');
  await wait(700);
  assert.match(await page.locator('#main .row.note', { hasText: 'Thay lọc mực' }).textContent(), /更换过滤器（手改）/);
  ok('Sửa tay bản dịch tiếng Trung thì lần lưu sau không bị dịch đè');

  // 5. Lọc theo thẻ
  await page.click('.chips button[data-t="TEST-03"]');
  await wait();
  assert.equal(await page.locator('#main .row.note').count(), 1);
  await page.click('.chips button[data-t=""]');
  await wait();
  ok('Lọc ghi chú theo thẻ');

  // 6. Mất mạng: ghi chú vào hàng chờ, hiện "chờ gửi"; có mạng tự gửi, không trùng
  await page.click('#caiBtn');
  await wait();
  await page.click('[data-act="simOff"]');
  await wait();
  assert.match(await text('#netInfo'), /Mất mạng/);
  await tab('gc');
  const truoc = await page.locator('#main .row.note').count();
  await page.click('#fabNote');
  await page.fill('#nTitle', 'Ghi chú thử');
  await page.fill('#nBody', 'Viết khi mất mạng');
  await page.click('#nSave');
  await wait(700);
  assert.equal(await page.locator('#main .row.note').count(), truoc + 1);
  assert.match(await text('#qBtn'), /1 chờ gửi/);
  assert.match(await page.locator('#main .row.note', { hasText: 'Ghi chú thử' }).textContent(), /chờ gửi/);
  await shot('04-mat-mang');
  // Sửa luôn ghi chú còn trong hàng chờ (mã đã biết trước nhờ opId)
  await page.locator('#main .row.note', { hasText: 'Ghi chú thử' }).click();
  await wait();
  await page.click('#ov [data-act="noteEdit"]');
  await wait();
  await page.fill('#nBody', 'Viết khi mất mạng — đã sửa');
  await page.click('#nSave');
  await wait(600);
  assert.match(await text('#qBtn'), /2 chờ gửi/);
  // v1.6: số việc chờ hiện trên nút Trang chủ; bấm Cập nhật lúc mất mạng thì báo lỗi, việc chờ vẫn giữ nguyên
  assert.equal((await text('.tabs .tab[data-v="home"] .bdg')).trim(), '2');
  await page.click('.tabs .tab[data-v="home"]');
  await wait();
  assert.match(await text('#main .alert'), /2 việc đang chờ gửi/);
  // v1.43.1: nút Cập nhật hiện trên thanh trên điện thoại, bấm thật được
  assert.ok(await page.locator('#capNhatBtn').isVisible(), 'điện thoại có nút Cập nhật ở thanh trên');
  await page.click('#capNhatBtn');
  await page.waitForSelector('.toast.bad', { timeout: 5000 });
  assert.match(await text('.toast.bad'), /Không kết nối được máy chủ/);
  assert.match(await text('#qBtn'), /2 chờ gửi/);
  await page.click('#caiBtn');
  await wait();
  assert.equal(await page.locator('.qitem').count(), 2);
  await page.click('[data-act="simOff"]');
  await wait(2000);
  assert.equal(await page.locator('#qBtn').count(), 0, 'hàng chờ phải gửi hết');
  await tab('gc');
  const gcThu = page.locator('#main .row.note', { hasText: 'Ghi chú thử' });
  assert.equal(await gcThu.count(), 1, 'không được tạo trùng');
  assert.match(await gcThu.textContent(), /测试笔记/);
  assert.doesNotMatch(await gcThu.textContent(), /chờ gửi/);
  ok('Mất mạng vẫn ghi và sửa được; có mạng tự gửi theo opId, không trùng');

  // 7. Xoá ghi chú (đánh dấu xoá)
  await gcThu.click();
  await wait();
  await page.click('#ov [data-act="noteDel"]');
  await wait(700);
  assert.equal(await page.locator('#main .row.note', { hasText: 'Ghi chú thử' }).count(), 0);
  ok('Xoá ghi chú');

  // 8. Tài liệu: tải PDF lên, tự dịch tên, rồi tải phiên bản 2 và đổi bản hiệu lực
  await tab('tl');
  assert.ok(await page.locator('#main .row.doc').count() >= 2);
  await page.click('.chips button[data-n="NH03"]');
  await wait();
  await page.click('#fabDoc');
  await wait();
  await page.setInputFiles('#dFile', { name: 'Quy-trinh.pdf', mimeType: 'application/pdf', buffer: PDF });
  await page.fill('#dName', 'Quy trình thay lọc mẫu');
  await page.fill('#dTags', 'TEST-QT');
  await page.click('#dSave');
  await wait(900);
  assert.match(await text('#ov'), /换滤芯规程样本/);
  assert.match(await text('#ov'), /v1/);
  await page.click('#ov [data-act="docNewVer"]');
  await wait();
  await page.setInputFiles('#dFile', { name: 'Quy-trinh-v2.pdf', mimeType: 'application/pdf', buffer: PDF });
  await page.click('#dSave');
  await wait(900);
  assert.equal(await page.locator('#ov .ver').count(), 2);
  assert.match(await page.locator('#ov .ver').first().textContent(), /v2.*Đang hiệu lực/);
  await shot('05-tai-lieu-phien-ban');
  await page.locator('#ov .ver', { hasText: 'v1' }).locator('[data-act="verCurrent"]').click();
  await wait(800);
  assert.match(await page.locator('#ov .ver', { hasText: 'v1' }).textContent(), /Đang hiệu lực/);
  await page.click('#ov [data-act="close"]');
  await wait();
  assert.match(await page.locator('#main .row.doc', { hasText: 'Quy trình thay lọc mẫu' }).textContent(), /v1.*2 bản/);
  ok('Tải PDF, tên tự dịch; nhiều phiên bản, đặt bản hiệu lực');

  // 9. Dán link Drive; link sai bị chặn
  await page.click('#fabDoc');
  await wait();
  await page.click('#dKieu button[data-k="LINK"]');
  await page.fill('#dName', 'Link thử');
  await page.fill('#dUrl', 'ftp://sai');
  await page.click('#dSave');
  await wait();
  assert.match(await text('.toast'), /https/);
  await page.fill('#dUrl', 'https://drive.google.com/file/d/TEST-LINK-02/view');
  await page.click('#dSave');
  await wait(800);
  assert.match(await text('#ov'), /Link/);
  await page.click('#ov [data-act="close"]');
  await page.click('.chips button[data-n=""]');
  await wait();
  ok('Dán link Drive, link không https bị chặn');

  // 10. Mở PDF xem trong app và lưu xem khi mất mạng
  await page.locator('#main .row.doc', { hasText: 'Sơ đồ đi dây mẫu' }).click();
  await wait();
  await page.locator('#ov .ver').first().locator('[data-act="verOffline"]').click();
  await wait(900);
  assert.match(await page.locator('#ov .ver').first().textContent(), /offline/);
  await page.locator('#ov .ver').first().locator('[data-act="verOpen"]').click();
  await page.waitForSelector('#viewer #vFrame');
  await page.click('#viewer [data-act="viewClose"]');
  await page.click('#ov [data-act="close"]');
  await wait();
  ok('Mở PDF trong app; lưu tài liệu để xem khi mất mạng');

  // 11. Tra dây → Mở bản vẽ đúng trang
  await tab('day');
  await page.fill('#wq', 'J53');
  await wait(500);
  assert.equal(await page.locator('#main .row.wire').count(), 3);
  await page.fill('#wq', 'test-103');
  await wait(500);
  assert.equal(await page.locator('#main .row.wire').count(), 1);
  await shot('06-tra-day');
  await page.click('#main .row.wire');
  await wait();
  assert.match(await text('#ov'), /编码器A相信号/);
  await page.click('#ov [data-act="wireOpenDoc"]');
  await page.waitForSelector('#viewer #vFrame');
  assert.match(await page.getAttribute('#vFrame', 'src'), /#page=1$/);
  await page.click('#viewer [data-act="viewClose"]');
  await page.click('#ov [data-act="close"]');
  ok('Tra dây theo số/điểm, mở bản vẽ PDF đúng trang');

  // 12. Thêm dây tay; trùng số dây cùng tờ bị chặn
  await page.fill('#wq', '');
  await wait(400);
  await page.click('#fabWire');
  await wait();
  await page.fill('#wSo', 'TEST-150');
  await page.fill('#wBanVe', 'TEST-BV01');
  await page.fill('#wTo', '15');
  await page.fill('#wTu', 'J53-20');
  await page.fill('#wDen', 'gSDP');
  await page.fill('#wTin', 'Mass chung');
  await page.selectOption('#wDoc', 'TLTEST02');
  await page.fill('#wTrang', '1');
  await page.click('#wSave');
  await wait(700);
  assert.match(await page.locator('#main .row.wire', { hasText: 'TEST-150' }).textContent(), /公共地线/);
  await page.click('#fabWire');
  await wait();
  await page.fill('#wSo', 'TEST-150');
  await page.fill('#wBanVe', 'TEST-BV01');
  await page.fill('#wTo', '15');
  await page.click('#wSave');
  await wait(500);
  assert.match(await text('.toast'), /Đã có dây/);
  await page.click('#ov [data-act="close"]');
  ok('Thêm dây, tín hiệu tự dịch; trùng số dây trên cùng tờ bị chặn');

  // 13. Nhập dây từ Excel (file .xlsx nén thật): thêm 1, cập nhật 1, 1 dòng lỗi
  await page.click('[data-act="wireImport"]');
  await wait();
  await page.setInputFiles('#wImport', join(ROOT, 'tests/fixtures/TEST-day.xlsx'));
  await page.waitForSelector('#wImpOk', { timeout: 8000 });
  const kq = await text('#wImpOk');
  assert.match(kq, /Thêm 1 · Cập nhật 1 · Lỗi 1/);
  assert.match(kq, /Dòng · 行 4/);
  await shot('07-nhap-excel');
  await page.click('#ov [data-act="close"]');
  await page.fill('#wq', 'TEST-201');
  await wait(500);
  assert.equal(await page.locator('#main .row.wire').count(), 1);
  await page.fill('#wq', 'TB1-2');
  await wait(500);
  assert.match(await text('#main .row.wire'), /TEST-101/);
  ok('Nhập bảng dây từ Excel, báo đúng dòng lỗi');

  // 14. File mẫu nhập dây tải về được
  const [dlTpl] = await Promise.all([page.waitForEvent('download'), page.click('[data-act="wireTpl"]')]);
  assert.match(dlTpl.suggestedFilename(), /\.xlsx$/);
  ok('Tải file mẫu nhập dây');

  // 14b. v1.6 Tra theo mạch: gõ hàng kẹp ra cả mạch (điểm khớp tô vàng), lọc theo điện áp, gõ số dòng ra tờ nào
  await page.fill('#wq', 'TB23');
  await wait(500);
  assert.equal(await page.locator('#main .card.mach').count(), 1);
  const m1 = page.locator('#main .card.mach').first();
  assert.match(await m1.textContent(), /TEST-PSC JK/);
  assert.match(await m1.textContent(), /TEST-F2 10 A/);
  assert.match(await m1.locator('.st.hit').textContent(), /TB23/);
  assert.match(await m1.locator('.path.ve').textContent(), /TB27/);
  assert.match(await m1.textContent(), /Dây về/);
  await shot('07b-tra-mach');
  await page.fill('#wq', '');
  await wait(400);
  assert.equal(await page.locator('#bangNguon tr[data-act="machView"]').count(), 3);
  await page.click('.chips.ap button[data-ap="48 V"]');
  await wait();
  assert.equal(await page.locator('#bangNguon tr[data-act="machView"]').count(), 1);
  await page.click('.chips.ap button[data-ap=""]');
  await wait();
  await page.click('#bangNguon tr[data-act="machView"]:has-text("TEST-PSB H")');
  await wait();
  assert.match(await text('#ov'), /TEST-J53 chân 1/);
  assert.match(await text('#ov .canlo'), /bản vẽ ghi lẫn/);
  await page.click('#ov [data-act="machOpenDoc"]');
  await page.waitForSelector('#viewer #vFrame');
  await page.click('#viewer [data-act="viewClose"]');
  await page.click('#ov [data-act="close"]');
  await page.fill('#wq', '261');
  await wait(500);
  assert.match(await text('#dtKq'), /Dòng 261 nằm ở tờ 8/);
  assert.match(await text('#dtKq'), /第261行在第8页/);
  await page.click('#dtKq [data-act="dtOpen"]');
  await page.waitForSelector('#viewer #vFrame');
  await page.click('#viewer [data-act="viewClose"]');
  await page.fill('#wq', '367');
  await wait(500);
  assert.match(await text('#main'), /TEST-PSC JK/, 'mạch có điểm đến "→ dòng 367"');
  ok('Tra theo mạch: hàng kẹp → cả đường đi + dây về; lọc điện áp; số dòng → tờ, mở bản vẽ');

  // 14c. Thêm mạch tay, ghi chú điện áp đo cho mạch (ghi chú thường, mã máy = tên mạch)
  await page.fill('#wq', '');
  await wait(400);
  await page.click('[data-act="machNew"]');
  await wait();
  await page.click('#mSave');
  await wait();
  assert.match(await text('.toast'), /tên mạch/);
  await page.fill('#m_ten', 'TEST-PSE Q');
  await page.fill('#m_capCho', 'Gia nhiệt 2');
  await page.fill('#m_dienAp', '48 VDC');
  await page.fill('#m_nguon', 'TEST-PSE đầu ra Q-R');
  await page.fill('#m_cauChi', 'TEST-F5 10 A');
  await page.fill('#m_kepDuong', 'TB26');
  await page.fill('#m_den', 'TEST-J60 chân 1');
  await page.fill('#m_kepAm', 'TB30');
  await page.fill('#m_banVe', 'TEST-BV01');
  await page.click('#mSave');
  await wait(700);
  await page.fill('#wq', 'TB30');
  await wait(500);
  const m2 = page.locator('#main .card.mach', { hasText: 'TEST-PSE Q' });
  assert.match(await m2.textContent(), /加热 2/, '"cấp cho" tự dịch');
  await m2.locator('[data-act="machNote"]').click();
  await wait();
  assert.equal(await page.inputValue('#nMay'), 'TEST-PSE Q');
  assert.match(await page.inputValue('#nTitle'), /Đo TEST-PSE Q/);
  await page.fill('#nBody', 'Đo giữa TB26 và TB30: 47,8 V');
  await page.click('#nSave');
  await wait(700);
  await tab('day');
  await page.fill('#wq', 'TB30');
  await wait(500);
  assert.equal(await page.locator('#main .card.mach', { hasText: 'TEST-PSE Q' }).locator('[data-act="noteView"]').count(), 1, 'ghi chú hiện dưới mạch');
  await page.fill('#wq', '');
  await wait(400);
  ok('Thêm mạch tay, tự dịch; ghi chú điện áp đo gắn với mạch');

  // 14d. Nhập một file 3 trang: Dây điện + Mạch + Dòng → Tờ; trang khác bị bỏ qua; dòng lỗi báo đúng trang
  await page.click('[data-act="wireImport"]');
  await wait();
  await page.setInputFiles('#wImport', join(ROOT, 'tests/fixtures/TEST-nguon.xlsx'));
  await page.waitForSelector('#wImpOk', { timeout: 8000 });
  assert.match(await text('#wImpOk'), /Thêm 1 · Cập nhật 0 · Lỗi 1/);
  assert.match(await text('#wImpMach'), /Mạch: thêm 1 · cập nhật 1/);
  assert.match(await text('#wImpDong'), /Dòng → Tờ: thêm 1 · cập nhật 0/);
  assert.match(await text('#wImpOk'), /Bỏ qua trang跳过工作表: Cách đọc/);
  assert.match(await text('#wImpOk'), /Dòng → Tờ · 行号→图页 — Dòng · 行 3/);
  await page.click('#ov [data-act="close"]');
  await page.fill('#wq', '290');
  await wait(500);
  assert.match(await text('#dtKq'), /tờ 9/);
  await page.fill('#wq', 'TB17');
  await wait(500);
  assert.match(await text('#main .card.mach'), /TEST-PSD I/);
  assert.match(await text('#main .row.wire'), /TEST-801/);
  assert.match(await text('#main .row.wire'), /15 V/);
  await page.fill('#wq', 'TB23');
  await wait(500);
  assert.match(await text('#main .card.mach'), /TEST-F2 8 A/, 'mạch trùng tên được cập nhật');
  await page.fill('#wq', '');
  ok('Nhập file Excel 3 trang (dây, mạch, dòng → tờ) một lần');

  // 15. Tính toán = bảng tính Encoder/Delay/Alignment của nhà cung cấp: nhập đúng các ô xanh của file mẫu,
  //     mọi số phải trùng với số Excel tính ra trong file (DPI 13,75; JA PB2 lẻ 63,97…; DPI mới 74,86 → 348…)
  await tab('tinh');
  await page.click('.chips.plcl button[data-cv="CV23"]');
  await wait();
  const xanh = { encoderPPR: '2500', duongKinh: '120', divider: '49', kheHoPB1: '0', lechPB2: '1.8', daiSP: '190', tocDo: '850', dpiMoi: '74.86', dpiLapTrinh: '1200' };
  for (const [k, v] of Object.entries(xanh)) await page.fill('#t_' + k, v);
  await page.selectOption('#t_soCanh', '4');
  await wait();
  assert.equal(await text('#tDpi'), '13,75');
  assert.equal(await text('#tF'), '1,457 kHz');
  assert.equal(await page.getAttribute('#tStatus', 'data-muc'), 'ok');
  const cot = async (n) => (await page.locator(`#tJA tr[data-ja] td:nth-child(${n})`).allTextContents()).map((v) => v.trim().split(/\s/)[0]);
  assert.deepEqual(await cot(2), ['0', '15', '30', '45', '63', '78', '93', '108'], 'Delays without alignment (N5:N8, Q5:Q8)');
  assert.deepEqual(await cot(3), ['0', '15', '30', '45', '63,97', '78,97', '93,97', '108,97'], 'PB1/PB2 alignment (Q21:Q24, W21:W24)');
  assert.deepEqual(await cot(4), ['0', '15', '30', '45', '64', '79', '94', '109'], 'số nhập máy');
  assert.deepEqual(await page.locator('#tMoi td').allTextContents(), ['0', '82', '163', '245', '348', '430', '512', '593'], 'New DPI (T5:T8, W5:W8)');
  assert.equal(await text('#tFMoi'), '7,933 kHz');
  assert.equal(await text('#tQ14'), '17.810,17');
  // So JA thực tế trên máy với số tính ra: JA7 lệch +2 chấm (đỏ), ghi lại; sửa JA7 rồi lưu lần nữa → khớp
  for (const [i, v] of ['0', '15', '30', '45', '64', '79', '96', '109'].entries()) await page.fill('#t_tt' + i, v);
  await wait();
  assert.equal(await page.getAttribute('#tJA tr[data-ja="7"] td.lech', 'data-d'), '2');
  assert.match(await page.getAttribute('#tJA tr[data-ja="7"] td.lech', 'class'), /bad/);
  assert.match(await text('#tJA tr[data-ja="7"] td.lech'), /\+3,69 mm/);
  assert.match(await text('#tLechSo'), /1 JA/);
  await shot('08-bang-tinh-dau-in');
  await page.fill('#t_ghiChu', 'Thông số ban đầu');
  await page.click('#tSave');
  await wait(800);
  assert.match(await text('#main .tinhh'), /Lệch.*JA7 \+2/);
  assert.match(await text('#main .tinhh'), /初始参数/);
  assert.equal(await page.inputValue('#t_divider'), '49', 'mở lại điền sẵn lần lưu mới nhất');
  await page.fill('#t_tt6', '94');
  await page.click('#tSave');
  await wait(800);
  assert.equal(await page.locator('#main .tinhh').count(), 2);
  assert.match(await page.locator('#main .tinhh').first().textContent(), /khớp số tính ra/);
  // Máy 1 màu chỉ có JA1–4; bảng tra DPI theo divider tô đúng dòng
  await page.click('.chips.plcl button[data-cv="CV01"]');
  await wait();
  assert.equal(await page.locator('.tt-ja input').count(), 4);
  assert.equal(await page.locator('#tJA tr[data-ja]').count(), 4);
  await page.fill('#t_divider', '');
  await wait();
  assert.match(await text('#tKq'), /Divider/);
  await page.fill('#t_divider', '3');
  await page.selectOption('#t_soCanh', '2');
  await page.click('#tBangDPIBox summary');
  await wait();
  assert.equal(await text('#tBangDPI td.hl'), '112,3');
  ok('Tính toán theo đúng bảng tính nhà cung cấp; so JA1–8 thực tế với số tính ra; lưu theo đầu in có lịch sử');

  // 15b. v1.6 Encoder và trục theo chuyền: danh sách báo chuyền chưa nhập, sửa ở form chuyền, Tính toán lấy số của chuyền,
  // lưu bảng tính với trục khác thì chuyền cập nhật theo; nhập sai bị chặn
  await tab('may');
  assert.equal(await page.locator('#main .row.line[data-id="CV01"] .enc').count(), 0, 'v1.34: đủ encoder / trục thì thẻ chuyền không nhắc');
  assert.match(await text('#main .row.line[data-id="CV16"] .enc'), /Chưa nhập encoder/);
  await page.click('#encBtn');
  await wait();
  assert.equal(await page.locator('#encTbl tr').count(), 10, '9 chuyền + tiêu đề');
  assert.match(await text('#encTbl'), /5000/);
  await page.click('#encTbl button[data-id="CV16"]');
  await wait();
  await page.fill('#lEnc', '0');
  await page.click('#lSave');
  await page.waitForSelector('.toast.bad', { timeout: 5000 });
  assert.match(await text('.toast.bad'), /Encoder resolution/);
  await page.fill('#lEnc', '2500');
  await page.fill('#lTruc', '120,5');
  await page.selectOption('#lCanh', '4');
  await page.fill('#lEncGhi', 'TEST-ENC-16');
  await page.click('#lSave');
  await wait(700);
  assert.match(await text('#lvEnc'), /2500/);
  assert.match(await text('#lvEnc'), /120,5 mm/);
  assert.match(await text('#lvEnc'), /TEST-ENC-16/);
  await page.click('#ov [data-act="close"]');
  await tab('tinh');
  await page.click('.chips.plcl button[data-cv="CV16"]');
  await wait();
  assert.equal(await page.inputValue('#t_encoderPPR'), '2500');
  assert.equal(await page.inputValue('#t_duongKinh'), '120.5', 'Tính toán lấy trục của chuyền');
  assert.match(await text('#tPhanCung'), /trục\/辊径 120,5 mm/);
  await page.fill('#t_duongKinh', '119.8');
  await page.click('#tSave');
  await page.waitForSelector('.toast:has-text("cũng được cập nhật")', { timeout: 5000 });
  await wait(300);
  assert.match(await text('#tPhanCung'), /trục\/辊径 119,8 mm/);
  await tab('may');
  assert.equal(await page.locator('#main .row.line[data-id="CV16"] .enc').count(), 0, 'nhập đủ rồi thì hết nhắc');
  await page.click('#main .row.line[data-id="CV16"]'); await wait();
  assert.match(await text('#lvEnc'), /119,8 mm/, 'màn chuyền → Phần cứng có trục mới');
  await page.click('#ov [data-act="close"]'); await wait(300);
  await page.click('.tabs .tab[data-v="home"]');
  await wait();
  await page.click('#khu_mi'); await wait();
  assert.match(await text('#ov .khm-i[data-v="may"] em'), /^1$/, 'trang chủ: còn 1 chuyền thiếu encoder');
  await page.click('#ov [data-act="close"]'); await wait(300);
  ok('Encoder và trục lưu theo từng chuyền; Tính toán dùng số của chuyền và cập nhật ngược khi đổi');

  // 16a. Thông số máy: danh sách chuyền có sản phẩm đang chạy
  await tab('may');
  assert.equal(await page.locator('#main .row.line').count(), 9);
  assert.match(await page.locator('#main .row.line[data-id="CV01"]').textContent(), /TEST-SP01/);
  assert.match(await page.locator('#main .row.line[data-id="CV16"]').textContent(), /Chưa chọn sản phẩm/);
  await page.click('.chips button[data-m="2"]');
  await wait();
  assert.equal(await page.locator('#main .row.line').count(), 5);
  await page.click('.chips button[data-m="0"]');
  await wait();
  await shot('11-thong-so-chuyen');
  ok('Thông số: 9 chuyền, lọc 1/2 màu, thấy sản phẩm đang chạy');

  // 16b. Xem thông số máy 2 màu theo màn hình bộ điều khiển: PB1 JA1–4, PB2 JA5–8
  await page.click('#main .row.line[data-id="CV23"]');
  await wait();
  await page.click('#ov .card.spl.on [data-act="tsView"]');
  await wait();
  for (const t of ['Encoders', 'Print Control', 'Form Specification', 'Head Alignments', 'Fire Pulses', 'Pneumatics', 'Heads']) assert.match(await text('#ov'), new RegExp(t));
  assert.match(await page.locator('#ov .scr[data-k="fp"]').textContent(), /JA8/);
  assert.match(await page.locator('#ov .scr[data-k="fs"]').textContent(), /7,48 in/, 'Length = 190 mm đổi ra inch');
  assert.equal(await page.locator('#ov .scr[data-k="hd"] table.pbt th .chip').count(), 2, 'Heads có 2 bình mực PB1/PB2');
  ok('Máy 2 màu: chia theo màn hình bộ điều khiển, PB1/PB2 tách riêng, Length theo dài SP');

  // 16c. Cập nhật: ô sửa tô cam, liệt kê thay đổi, lưu thành lần ghi mới, lịch sử giữ lần cũ
  await page.click('#tsNewBtn');
  await wait();
  assert.equal(await page.locator('#ov .chg').count(), 0);
  await page.fill('#f_volt_4', '104');
  await page.fill('#f_volt_5', '103');
  await page.fill('#f_ghiChu', 'PB2 in mờ, tăng áp');
  await wait();
  assert.equal(await page.locator('#ov input.chg').count(), 2);
  const diff = await text('#f_diff');
  assert.match(diff, /Fire Pulses JA5: 102 → 104/);
  assert.match(diff, /JA6: 101 → 103/);
  await page.fill('#f_volt_2', '');
  await page.click('#tsSave');
  await wait();
  assert.match(await text('.toast'), /ô ở giữa/, 'bỏ trống ô JA ở giữa phải bị chặn');
  await page.fill('#f_volt_2', '99');
  await shot('12-cap-nhat-thong-so');
  await page.click('#tsSave');
  await wait(800);
  assert.equal(await page.locator('#ov .hist').count(), 2);
  assert.match(await page.locator('#ov .hist').first().textContent(), /PB2喷印模糊，提高电压/);
  assert.match(await page.locator('#ov .hist').first().textContent(), /JA5: 102 → 104/);
  assert.match(await page.locator('#ov .scr[data-k="fp"]').textContent(), /104/);
  // Xem lại lần ghi cũ: ô khác lần trước được tô
  await page.locator('#ov .hist').nth(0).locator('[data-act="tsDel"]').waitFor();
  ok('Cập nhật thông số: tô ô sửa, liệt kê thay đổi, lưu lần ghi mới, giữ lịch sử, lý do tự dịch');

  // 16d. Sản phẩm mới cho chuyền 1 màu: chép từ chuyền khác, máy 1 màu chỉ có PB1; chuyển sang chạy SP đó
  await page.click('#ov [data-act="close"]');
  await page.click('.chips button[data-m="9"]');
  await wait();
  await page.click('#fabSP');
  await wait();
  await page.fill('#spMa', 'TEST-SP09');
  await page.fill('#spTen', 'Băng 190 mm');
  await page.fill('#spDai', '190');
  await page.click('#spSave');
  await wait(700);
  assert.match(await text('#ov'), /190毫米卫生巾/);
  await page.click('#ov [data-act="close"]');
  await page.click('.chips button[data-m="0"]');
  await wait();
  await page.click('#main .row.line[data-id="CV16"]');
  await wait();
  await page.click('#lineAddSp');
  await wait();
  await page.selectOption('#addSp', await page.$eval('#addSp', (s) => [...s.options].find((o) => /TEST-SP09/.test(o.textContent)).value));
  await page.click('#addSpOk');
  await wait(700);
  await page.selectOption('#f_chep', 'CV01|SPTEST01');
  await wait();
  assert.equal(await page.inputValue('#f_volt_0'), '98');
  assert.equal(await page.locator('#f_volt_4').count(), 0, 'máy 1 màu không có JA5–8');
  assert.equal(await page.locator('#f_nhietBinh2').count(), 0, 'máy 1 màu không có PB2');
  await page.click('#tsSave');
  await wait(800);
  assert.match(await text('#ov'), /Chép từ Chuyền 01/);
  await page.click('#ov [data-act="lineView"]');
  await wait();
  await page.click('#ov [data-act="runForm"]');
  await wait();
  await page.click('#runSave');
  await wait(700);
  assert.match(await page.locator('#ov .card.spl.on').textContent(), /TEST-SP09/);
  await page.click('#ov [data-act="close"]');
  await wait();
  assert.match(await page.locator('#main .row.line[data-id="CV16"]').textContent(), /TEST-SP09/);
  ok('Sản phẩm mới, gắn vào chuyền, chép thông số từ chuyền khác (máy 1 màu chỉ PB1), chuyển sang chạy');

  // 16e. So sánh các chuyền
  await page.click('[data-act="tsCompare"]');
  await wait();
  assert.match(await text('#tsCmp'), /TEST-SP09/);
  await page.click('#ov [data-act="close"]');
  ok('So sánh thông số các chuyền');

  // 20a. Tab Máy in gom Thông số / Tính toán / Tra dây
  await page.click('.tabs .tab[data-v="khu:mi"]');
  await wait();
  assert.equal(await page.locator('.seg.khu-seg button').count(), 4);
  assert.match(await text('header.bar h1'), /Máy in/);
  ok('Tab Máy in gom Thông số, Tính toán, Tra dây, Hướng dẫn');

  // 20a2. Hướng dẫn máy in: tách theo module (dữ liệu TEST); sơ đồ đèn đổi theo chờ in / đang in; nhập file .json thêm / thay module; xoá module
  await page.click('.seg button[data-v="hd"]');
  await wait();
  assert.equal(await page.locator('#main .hdmo').count(), 3, 'module tổng quan không nằm trong lưới ô');
  assert.match(await text('#main'), /TEST sơ đồ tổng quan[\s\S]*TEST bo mạch[\s\S]*TEST đầu in/);
  // v1.27 Ảnh tổng quan có điểm bấm: ảnh tải từ máy chủ, bấm ô mở đúng module / mục / giắc
  await page.waitForSelector('#main .hdan:not(.cho) img[src^="data:image/png"]', { timeout: 5000 });
  assert.equal(await page.locator('#main .hdhs').count(), 2);
  await page.click('#main [data-act="hdZoom"]'); await wait(200);
  assert.equal(await page.locator('#main .hdanw.zoom').count(), 1, 'phóng to ảnh');
  await page.click('#main .hdhs[data-toi="test-bo#4@1"]'); await wait(300);
  assert.match(await text('#main .hdtop'), /TEST bo mạch/);
  assert.equal(await page.locator('#main .hdcg button.on', { hasText: 'TJ2' }).count(), 1, 'điểm bấm chọn sẵn giắc TJ2');
  await page.click('#main .hdback'); await wait(300);
  await page.click('#main .hdmo[data-m="test-bo"]');
  await wait();
  assert.equal(await page.locator('#main .hdnav button').count(), 7);
  assert.equal(await page.locator('#main .hdds b', { hasText: 'đậm' }).count(), 1, '**đậm** phải thành chữ đậm');
  // v1.25 Sơ đồ giắc: bấm nhóm làm nổi giắc cùng nhóm, bấm giắc xem nó nối gì
  assert.equal(await page.locator('#main .hdbd .hdj').count(), 3);
  await page.click('#main [data-act="hdGN"][data-g="nhiet"]'); await wait(200);
  assert.equal(await page.locator('#main .hdbd.loc .hdj.noi').count(), 2, 'nhóm gia nhiệt có 2 giắc');
  await page.click('#main .hdj:has-text("TJ1")'); await wait(200);
  assert.match(await text('#main .hdjc'), /TJ1[\s\S]*TEST ra gia nhiệt[\s\S]*TEST mang 3 vùng nhiệt/);
  assert.equal(await page.locator('#main .hdj.chon').count(), 1);
  await shot('20a-so-do-giac');
  // v1.26 Sơ đồ chân: chọn giắc, bấm chân xem dây / tín hiệu / chân đi cặp; đổi chế độ màu dây; lọc nhóm
  await page.click('#main [data-act="hdCG"][data-i="0"]'); await wait(200);
  // v1.27 Giắc có ảnh riêng; phần Hướng dẫn chỉ hiện tiếng Việt
  assert.equal(await page.locator('#main .hdvi').count(), 1);
  assert.equal(await page.locator('#main .hdang img[data-anh="test-tq"]').count(), 1, 'giắc TJ1 có ảnh');
  assert.equal(await page.locator('#main .hdvi .zh:visible').count(), 0, 'không còn chữ Trung hiển thị');
  await page.click('#main [data-act="hdCP"][data-p="1"]'); await wait(200);
  assert.match(await text('#main .hdjc >> nth=1'), /TJ1-1[\s\S]*Đỏ[\s\S]*TP-A[\s\S]*TEST gia nhiệt \+[\s\S]*TJ1-4/);
  await page.click('#main [data-act="hdCL"][data-v="cb"]'); await wait(200);
  assert.equal(await page.locator('#main .hdp[data-act="hdCP"][opacity="0.2"]').count(), 2, 'lọc nhóm cảm biến: 2 chân gia nhiệt mờ');
  await page.click('#main [data-act="hdCM"][data-v="mau"]'); await wait(200);
  assert.match(await text('#main .hdgl >> nth=1'), /Đỏ[\s\S]*Trắng[\s\S]*Đen/);
  await page.click('#main [data-act="hdCG"][data-i="1"]'); await wait(200);
  assert.equal(await page.locator('#main [data-act="hdCP"]').count(), 1, 'giắc TJ2 có 1 chân có dây');
  // Đường dây: chọn nhóm, bấm một dây xem đường đi qua các giắc
  await page.click('#main [data-act="hdDA"][data-i="0"]'); await wait(200);
  assert.equal(await page.locator('#main .hdag button.on').count(), 1);
  assert.equal(await page.locator('#main .hdag + .hdang img[data-anh="test-tq"]').count(), 1, 'bấm ảnh đầu giắc của đường dây thì hiện ảnh');
  await page.click('#main [data-act="hdDS"][data-i="0"]'); await wait(200);
  assert.match(await text('#main .hdjc >> nth=2'), /TA-1[\s\S]*Đỏ[\s\S]*TB-1[\s\S]*Đen[\s\S]*TC-7/);
  await page.click('#main [data-act="hdDN"][data-i="1"]'); await wait(200);
  assert.equal(await page.locator('#main [data-act="hdDS"]').count(), 1);
  await shot('20a2-so-do-chan');
  assert.match(await text('#main .hdt'), /TEST L3[\s\S]*16384/);
  const denPrint = () => page.locator('#hdBo .hdl', { hasText: 'TEST PRINT' }).getAttribute('class');
  assert.match(await denPrint(), /s-t/);
  await page.click('[data-act="hdDen"][data-v="in"]');
  await wait();
  assert.match(await denPrint(), /s-s/);
  assert.match(await text('#main .hdb'), /TEST dấu hiệu[\s\S]*TEST xử lý/);
  // v1.46 Cột đèn: 2 cột × 4 ô; chờ in thì tắt hết, đang in thì cột xanh sáng; bấm ô cột đỏ thì ô đó đỏ và hiện lỗi, cách kiểm tra
  assert.equal(await page.locator('#main .hdcd-o').count(), 8, 'cột đèn có 2 × 4 ô');
  assert.equal(await page.locator('#main .hdcd.ngang .hdcd-r').count(), 3, 'nằm ngang: hàng số + 2 hàng đèn');
  assert.equal(await page.locator('#main .hdcd-o.xanh, #main .hdcd-o.do').count(), 0, 'chờ in: tắt hết');
  await page.click('#main [data-act="hdCDM"][data-v="in"]'); await wait(200);
  assert.equal(await page.locator('#main .hdcd-o.xanh').count(), 4, 'đang in: cột xanh sáng 4 ô');
  await page.click('#main .hdcd-o[aria-label="TEST TEMP 3"]'); await wait(200);
  assert.equal(await page.locator('#main .hdcd-o.do.chon').count(), 1);
  assert.match(await text('#main .hdcd + .hdjc'), /TEST TEMP[\s\S]*TEST kênh 3[\s\S]*TEST quá nhiệt[\s\S]*TEST kiểm tra quạt/);
  await page.click('#main .hdcd-t >> nth=0'); await wait(200);
  assert.match(await text('#main .hdcd + .hdjc'), /TEST ACT[\s\S]*TEST xanh khi in/);
  // v1.47 Tra dây theo tín hiệu: chọn chức năng → cluster → vùng, thấy từng dây qua các trạm; tìm theo chân / số dây
  assert.equal(await page.locator('#main .hdtr-d').count(), 2, 'gia nhiệt A có 2 dây');
  assert.match(await text('#main .hdtr'), /TEST tủ[\s\S]*TB J3[\s\S]*TM5-3[\s\S]*Đỏ · dây 21[\s\S]*TJ1A-12/);
  assert.equal(await page.locator('#main .hdtr .hdtc', { hasText: 'TB J3' }).count(), 1, 'hai dây cùng giắc trong tủ thì gộp một ô');
  assert.equal(await page.locator('#main .hdtr .hdtc.gia').count(), 2, 'trạm giả định viền đứt');
  assert.match(await text('#main .hdtrh'), /TEST bộ gia nhiệt A[\s\S]*TEST đo 48 V/);
  await page.click('#main .hdseg button:has-text("Cluster 2")'); await wait(200);
  assert.match(await text('#main .hdtr'), /TB J7[\s\S]*TM6-1[\s\S]*dây 25/);
  await page.click('#main .hdtcn button:has-text("TEST gia nhiệt")'); await wait(200);
  await page.click('#main .hdseg button:has-text("Cluster 1")'); await wait(200);
  await page.click('#main .hdcg button:has-text("TEST vùng B")'); await wait(200);
  assert.match(await text('#main .hdtr'), /TM5-1[\s\S]*Xanh dương · dây 33[\s\S]*TJ1-1/);
  await page.fill('#main .hdtraq', 'tj1a-11'); await wait(400);
  assert.equal(await page.locator('#main .hdtrr').count(), 1, 'tìm chân TJ1A-11 ra 1 dây');
  await page.click('#main .hdtrr'); await wait(300);
  assert.match(await text('#main .hdtrh'), /TEST cảm biến · cluster 1/);
  assert.equal(await page.locator('#main .hdtr-d.on').count(), 1, 'dây tìm thấy được tô đậm');
  await page.fill('#main .hdtraq', 'dây 22'); await wait(400);
  assert.match(await text('#main .hdtrk'), /dây 22[\s\S]*TEST gia nhiệt A · cluster 1[\s\S]*TEST nhiệt −/);
  await page.click('#main .hdback');
  await wait();
  // v1.28 Cáp nhiều đoạn: chọn đoạn → giắc trên ảnh → MOD → chân đặt trên ảnh; nút nối sang đoạn kia; khuôn không có toạ độ thì chọn theo danh sách
  await page.click('#main .hdmo[data-m="test-cap"]'); await wait(300);
  assert.equal(await page.locator('#main .hdkd button').count(), 2, 'màn đầu có 2 đoạn');
  await page.click('#main .hdkd button >> nth=0'); await wait(200);
  assert.equal(await page.locator('#main .hdan .hdhs').count(), 2, 'ảnh đoạn 1 có 2 giắc');
  await page.click('#main .hdhs:has-text("TA")'); await wait(200);
  await page.click('#main .hdhs:has-text("MOD1")'); await wait(200);
  assert.equal(await page.locator('#main .hdkp').count(), 6, 'khuôn 6 chân đặt trên ảnh');
  assert.equal(await page.locator('#main .hdkp.trong').count(), 3, '3 chân trống');
  await page.click('#main .hdkp[aria-label="4"]'); await wait(200);
  assert.match(await text('#main .hdkg .hdjc'), /TA-MOD1-4[\s\S]*TEST cảm biến[\s\S]*Xanh dương[\s\S]*TJ-MOD1-3[\s\S]*TEST đoạn 2[\s\S]*TP-MOD1-3[\s\S]*Xanh lá/);
  assert.match(await text('#main .hdkb'), /Cả cáp[\s\S]*TEST đoạn 1[\s\S]*TA[\s\S]*MOD1/);
  await page.click('#main .hdkt'); await wait(200);
  assert.match(await text('#main .hdkb'), /TEST đoạn 2[\s\S]*TP[\s\S]*MOD1/);
  assert.match(await text('#main .hdkc'), /TEST số chân mờ/);
  assert.equal(await page.locator('#main .hdkq polygon').count(), 1, 'MOD vẽ nghiêng: ô bấm là đa giác');
  assert.match(await text('#main .hdkg .hdjc'), /TP-MOD1-3[\s\S]*TK-MOD1-3[\s\S]*Cắm sang[\s\S]*TEST đoạn 1[\s\S]*TJ-MOD1-3/);
  assert.equal(await page.locator('#main .hdkl button').count(), 2, 'danh sách: 2 chân có dây');
  await page.click('#main .hdkb .lk >> nth=0'); await wait(200);
  assert.equal(await page.locator('#main .hdkd button').count(), 2, 'về màn chọn đoạn');
  await page.click('#main .hdback');
  await wait();
  await page.setInputFiles('#hdFile', fileURLToPath(new URL('./fixtures/TEST-huong-dan.json', import.meta.url)));
  await wait(800);
  await page.waitForFunction(() => /2 mới, 1 cập nhật/.test((document.querySelector('.toast') || {}).textContent || ''), null, { timeout: 8000 });
  assert.equal(await page.locator('#main .hdmo').count(), 4);
  // Ảnh trong file .json đã lên máy chủ: xoá bản trên máy rồi mở lại vẫn tải được
  await page.evaluate(() => { Object.keys(localStorage).filter((k) => k.startsWith('hdA:')).forEach((k) => localStorage.removeItem(k)); });
  await page.click('#main .hdmo[data-m="test-khi"]'); await wait(300);
  // v1.45 Module con ("trong": test-khi) không đứng riêng trong lưới, hiện thành ô trong module cha; nút quay lại về module cha
  assert.equal(await page.locator('#main .hdcon .hdmo').count(), 1, 'module con hiện trong module cha');
  await page.click('#main .hdcon .hdmo[data-m="test-con"]'); await wait(300);
  assert.match(await text('#main .hdtop'), /TEST bo con trong tủ/);
  assert.equal(await page.locator('#main .hdback[data-m="test-khi"]').count(), 1, 'quay lại về module cha');
  await page.click('#main .hdback'); await wait(300);
  assert.equal(await page.locator('#main .hdback[data-m=""]').count(), 1);
  await page.waitForSelector('#main .hdan:not(.cho) img[src^="data:image/png"]', { timeout: 5000 });
  // Ô có thông tin: bấm hiện thông tin tại chỗ, nút "Mở chi tiết" mới chuyển trang
  await page.click('#main .hdhs:has-text("TJ9")'); await wait(200);
  assert.match(await text('#main .hdc .hdjc'), /TJ9[\s\S]*TEST giắc ảnh[\s\S]*TEST giắc này cấp nguồn/);
  await page.click('#main [data-act="hdHT"]'); await wait(300);
  assert.match(await text('#main .hdtop'), /TEST bo mạch/);
  await page.click('#main .hdback'); await wait(300);
  await page.click('#main .hdmo[data-m="test-dau"]');
  await wait();
  assert.match(await text('#main'), /TEST đầu in v2[\s\S]*22,222/);
  await page.click('[data-act="hdXoa"]');
  await wait();
  assert.equal(await page.locator('#main .hdmo').count(), 3);
  ok('Hướng dẫn máy in theo module: xem, sơ đồ đèn, cáp nhiều đoạn, nhập file .json, xoá module');

  // 20b. Chương trình: 16 chuyền PLC riêng (khác 9 chuyền máy in); chọn chuyền rồi gõ địa chỉ → ra ngay chú thích
  await tab('ct');
  assert.match(await text('header.bar h1'), /Chương trình/);
  assert.equal(await page.locator('.tabs .tab.on[data-v="khu:ct"]').count(), 1);
  await page.click('#ctHeroBox [data-act="ctLinePick"]');
  assert.equal(await page.locator('#ov .ctlc').count(), 16);
  assert.match((await text('#ov .ctlg')).replace(/\s+/g, ' '), /01.*02.*03.*04.*09.*10.*15.*21.*23.*06.*08.*12.*17.*18.*16.*13/);
  await page.click('#ov [data-act="close"]');
  // v1.12: mục mặc định là Sản phẩm; tra địa chỉ ở mục Kiểm tra I/O
  assert.equal(await page.locator('#ctMuc .ctmo').count(), 7, 'ô mục: Sản phẩm, Kiểm tra I/O, Tỉ lệ truyền động, Tham số driver, Cuộn nguyên liệu, Tốc độ trục, Lịch sử sửa');
  // v1.29.1 Cuộn nguyên liệu (mục của Chương trình PLC): lệch đường kính màn hình / đo thật → độ dày cần cài, theo chiều dài hoặc số vòng; hình cuộn vẽ lại khi nhập
  await page.click('#ctMuc [data-m="cuon"]'); await wait();
  assert.equal(await page.locator('#cuHinh svg circle.cm').count(), 1, 'hình cuộn có vòng màn hình báo');
  assert.match(await text('#cuT'), /0,00447 mm/);
  assert.match(await text('#cuKq'), /\+48 mm[\s\S]*độ dày cài đang nhỏ/);
  await page.click('[data-act="cuCach"][data-v="vong"]'); await wait();
  assert.match(await text('#cuT'), /0,004756 mm/);
  assert.match(await text('#cuB_dai'), /0,00447/, 'nút chọn cách tính hiện luôn kết quả');
  await page.fill('#cu_p', '50'); await page.click('.cuoncard + details summary'); await page.fill('#cu_n', '10000'); await page.fill('#cu_k0', '1.2'); await wait(200);
  assert.match(await text('#cuCon'), /Còn tới lõi[\s\S]*phút/);
  assert.match(await text('#cuThang'), /Độ dày thật[\s\S]*950 m/);
  assert.match(await text('#cuK'), /1,583[\s\S]*1,585[\s\S]*lệch là do đổi hệ số/);
  const rCu = await page.locator('#cuHinh circle.ct1').getAttribute('r');
  await page.fill('#cu_dt', '300'); await wait(200);
  assert.ok(Number(await page.locator('#cuHinh circle.ct1').getAttribute('r')) < Number(rCu), 'gõ trên hình: vòng đo thật vẽ lại nhỏ hơn');
  await page.click('[data-act="cuCach"][data-v="dai"]'); await wait();
  assert.equal(await page.inputValue('#cu_dt'), '300', 'đổi cách tính vẫn giữ số đã nhập');
  await page.click('#ctMuc [data-m="io"]');
  assert.equal(await page.locator('#psheet').count(), 0, 'không còn ô chọn sheet');
  await chonCv('PL06');
  await page.waitForFunction(() => /7 sheet/.test((document.querySelector('#plcTT') || {}).textContent || ''), null, { timeout: 15000 });
  await page.fill('#pq', 'x1002');
  await wait(600);
  assert.equal(await page.locator('#plcKq .plch').count(), 1, 'chỉ tìm trong chuyền đang chọn');
  const kqPLC = page.locator("#plcKq .plch").first();
  assert.match(await kqPLC.locator('.traloi').textContent(), /X1002 → 粉碎机异常/);
  assert.match(await kqPLC.textContent(), /远程IO · A4/);
  await shot('13-chuong-trinh');
  await kqPLC.locator('[data-act="plcDich"]').click();
  await wait(800);
  assert.match(await kqPLC.locator('.dichkq').textContent(), /Máy nghiền lỗi/);
  await kqPLC.locator('[data-act="plcMo"]').click();
  await wait(600);
  assert.equal(await page.locator('#ov table.plct td.on').textContent(), 'X1002');
  await page.click('#ov [data-act="close"]');
  // Đổi sang chuyền 23: cùng chữ đang gõ, ra kết quả của chuyền 23; chuyền chưa có bảng thì mời tải bảng
  await chonCv('PL23');
  await page.waitForFunction(() => document.querySelectorAll('#plcKq .plch').length === 1, null, { timeout: 15000 });
  assert.match(await text('#plcTT'), /Chuyền 23/);
  await chonCv('PL01');
  await wait();
  assert.match(await text('#plcTT'), /chưa có bảng/);
  assert.equal(await page.isDisabled('#pq'), false, 'chuyền chưa có bảng vẫn gõ được để ghi chú địa chỉ');
  ok('Chương trình: 16 chuyền PLC riêng, chọn chuyền rồi tra địa chỉ ra chú thích, dịch, mở đúng ô');

  // 20b2. Tra đúng tên: M1 chỉ ra ô "M1" (không ra M10, M11, M100…); ghi chú theo địa chỉ có lịch sử
  await chonCv('PL06');
  await page.waitForFunction(() => /7 sheet/.test((document.querySelector('#plcTT') || {}).textContent || ''), null, { timeout: 15000 });
  await page.fill('#pq', 'm1');
  await wait(600);
  const oKhop = await page.locator('#plcKq .plch .cell.on').allTextContents();
  assert.ok(oKhop.length >= 1, 'phải có ô M1');
  assert.ok(oKhop.every((v) => v === 'M1'), 'chỉ ô đúng tên M1, không ra M10/M100: ' + oKhop.join(','));
  assert.match(await text('#plcKq .traloi'), /M1 → 主机停止_1#/);
  await page.click('#gcpAdd');
  await wait();
  await page.fill('#gcpND', 'Đã đổi sang cảm biến mới');
  await page.click('#gcpSave');
  await wait(700);
  assert.match(await text('#plcKq .card.gcp'), /Đã đổi sang cảm biến mới/);
  assert.match(await text('#plcKq .card.gcp'), /已更换为新传感器/);
  await page.click('#gcpEdit');
  await wait();
  assert.equal(await page.inputValue('#gcpND'), 'Đã đổi sang cảm biến mới', 'điền sẵn ghi chú mới nhất');
  await page.fill('#gcpND', 'Thêm nút dừng phụ');
  await page.click('#gcpSave');
  await wait(700);
  assert.match(await text('#plcKq .card.gcp'), /Thêm nút dừng phụ/);
  assert.match(await text('#plcKq .card.gcp'), /Lịch sử: 2 lần/);
  await page.click('#gcpEdit');
  await wait();
  assert.equal(await page.locator('#ov .gcph').count(), 2);
  assert.match(await page.locator('#ov .gcph').nth(1).textContent(), /Đã đổi sang cảm biến mới/);
  await shot('14-ghi-chu-dia-chi');
  await page.click('#ov [data-act="close"]');
  // Địa chỉ không có trong bảng vẫn thêm ghi chú được (địa chỉ mới thêm vào chương trình)
  await page.fill('#pq', 'M5999');
  await wait(600);
  assert.match(await text('#plcKq'), /Không có ô nào đúng tên M5999/);
  assert.equal(await page.locator('#gcpAdd').count(), 1);
  // v1.7 Tìm theo chữ mô tả: tiếng Việt tự dịch sang tiếng Trung rồi tìm trong bảng; ghi chú của bạn cũng khớp; gõ thẳng tiếng Trung được
  await page.fill('#pq', 'dừng máy');
  await page.waitForFunction(() => (document.querySelector('#pqZh') || {}).value === '停止', null, { timeout: 5000 });
  await wait(300);
  const kqChu = await page.locator('#plcKq .traloi').allTextContents();
  assert.ok(kqChu.some((t) => /M1 → 主机停止_1#/.test(t)), 'M1 có chữ 停止: ' + kqChu.join(' | '));
  assert.ok(kqChu.some((t) => /M2 → 主机停止_2#/.test(t)));
  await page.fill('#pq', 'cam bien');
  await wait(600);
  const gcpk = page.locator('#plcKq .row.gcpk');
  assert.equal(await gcpk.count(), 1);
  assert.match(await gcpk.textContent(), /M1 → Đã đổi sang cảm biến mới/, 'tìm cả lần ghi chú cũ');
  await page.fill('#pq', 'nut dung');
  await wait(600);
  assert.match(await text('#plcKq .row.gcpk'), /M1 → Thêm nút dừng phụ/);
  await page.click('#plcKq .row.gcpk');
  await wait(400);
  assert.equal(await page.inputValue('#pq'), 'M1', 'bấm ghi chú → tra đúng địa chỉ');
  assert.match(await text('#plcKq .traloi'), /M1 → 主机停止_1#/);
  await page.fill('#pq', '异常');
  await wait(600);
  assert.equal(await page.locator('#pqZh').count(), 0, 'gõ tiếng Trung thì tìm thẳng');
  assert.ok((await page.locator('#plcKq .traloi').allTextContents()).some((t) => /X1002 → 粉碎机异常/.test(t)));
  // Không dịch được (bản xem thử chỉ biết vài câu): báo, cho gõ chữ Trung tay; chữ đó được nhớ cho lần sau
  await page.fill('#pq', 'quat gio');
  await page.waitForFunction(() => /Không dịch được/.test((document.querySelector('#pqZh') || {}).placeholder || ''), null, { timeout: 5000 });
  await page.fill('#pqZh', '风机');
  await wait(800);
  assert.ok((await page.locator('#plcKq .traloi').allTextContents()).some((t) => /X1000 → 输送风机异常/.test(t)));
  await page.fill('#pq', '');
  await wait(300);
  await page.fill('#pq', 'quat gio');
  await wait(600);
  assert.equal(await page.inputValue('#pqZh'), '风机', 'nhớ chữ Trung đã sửa');
  await page.fill('#pq', '');
  await chonCv('PL01');
  await wait();
  ok('Tra đúng tên (M1 không ra M10); tìm theo chữ mô tả (tự dịch sang tiếng Trung); ghi chú địa chỉ có lịch sử; địa chỉ mới vẫn ghi chú được');

  // 20b3. v1.9 Tỉ số servo: đọc sheet J4伺服配置 trong bảng chuyền 06, tính lại từng trục, so với số trong sheet; bấm trục để đổi bánh răng tính thử
  await chonCv('PL06');
  await page.waitForFunction(() => /7 sheet/.test((document.querySelector('#plcTT') || {}).textContent || ''), null, { timeout: 15000 });
  // v1.12 Sản phẩm: thẻ đầu màn hiện sản phẩm đang chạy; đổi sản phẩm liệt kê việc phải làm (thông số, trục đổi số sp/vòng, thay bánh răng)
  assert.match(await text('#ctHeroBox'), /TEST SIZE A/);
  assert.match(await text('#ctHeroBox'), /TEST_SIZE_A/, 'khớp quy cách J4 theo tên sản phẩm');
  assert.match(await text('#ctHeroBox .cth-sync'), /Đồng bộ với app Bảo dưỡng/, 'v1.13: bản xem thử nối sẵn file TEST của app Bảo dưỡng');
  await page.click('#ctMuc [data-m="sp"]');
  await wait();
  assert.equal(await page.locator('#spBox .row.spc').count(), 3);
  assert.match(await text('#spBox'), /TEST-周封A 网格/);
  await page.locator('#spBox .row.spc', { hasText: 'TEST SIZE B' }).click();
  await wait();
  assert.match(await text('#ov .spviec'), /6 việc/);
  assert.match(await text('#ov .spviec'), /T-1/);
  assert.match(await text('#ov .spviec'), /TEST-工位1/);
  assert.match(await text('#ov .spviec'), /60\/40/);
  assert.match(await text('#ov .spviec'), /50\/40/);
  await shot('14a-doi-san-pham');
  await page.fill('#spGhi', 'đổi thử');
  await page.click('#spChayBtn');
  await page.waitForSelector('.toast:has-text("app Bảo dưỡng cũng đổi theo")', { timeout: 5000 });
  await wait(800);
  assert.equal(await page.locator('#ov').count(), 0);
  assert.match(await text('#ctHeroBox'), /TEST SIZE B/);
  assert.match(await text('#spBox .splog'), /đổi thử/);
  await page.click('#ctMuc [data-m="tiso"]');
  await page.waitForFunction(() => document.querySelectorAll('#svBox .row.svr2').length === 6, null, { timeout: 15000 });
  assert.equal(await page.inputValue('#svSp'), '1', 'quy cách theo sản phẩm đang chạy');
  // v1.17 Tốc độ trục theo tốc độ máy / tốc độ motor
  const td = await page.evaluate(() => [svTocDo({ mode: '位置', r: 1 / 8, pcs: 4, dia: 0, S: 1000 }), svTocDo({ mode: '凸轮1', r: 0.5, pcs: 2, dia: 100, S: 1200 }),
    svTocDo({ mode: '张力', r: 0.45, pcs: 1, dia: 125, S: 1700, L: 300, nIn: 2000 }), svTocDo({ mode: '速度', r: 0.5, pcs: 1, dia: 120, S: 1020 })]);
  assert.ok(td[3].gia && Math.abs(td[3].v - 1020 * Math.PI * 120 / 60) < 1e-6 && Math.abs(td[3].n - 2040) < 1e-9, 'trục 速度 chưa nhập chiều dài liệu: ước tính π·D mỗi sp');
  assert.equal(td[0].truc, 250); assert.equal(td[0].n, 2000); assert.equal(td[0].v, undefined, 'không có đường kính thì không ra mm/s');
  assert.equal(td[1].n, 1200); assert.ok(Math.abs(td[1].v - 600 * Math.PI * 100 / 60) < 1e-6); assert.ok(Math.abs(td[1].mmSp - 50 * Math.PI) < 1e-6);
  assert.equal(td[2].v, 8500, 'trục 张力: tốc độ máy × chiều dài liệu ÷ 60'); assert.ok(Math.abs(td[2].tuMotor.v - 2000 * 0.45 * Math.PI * 125 / 60) < 1e-6);
  await page.fill('#svTdS', '1000'); await wait(600);
  assert.match(await text('#svBox .svleg'), /1\.000 sp\/phút/);
  assert.ok(await page.locator('#svBox .row.svr2 .tg.pri, #svBox .row.svr2 .tg.warn').count() > 0, 'danh sách trục hiện vòng/phút motor ở tốc độ máy');
  await page.click('#svBox .row.svr2 >> nth=0'); await wait();
  await page.click('#ov [data-act="dTab"][data-p="td"]'); await wait(300);
  assert.equal(await page.inputValue('#tdS'), '1000', 'tốc độ máy nhớ theo chuyền');
  await page.fill('#tdN', '1500'); await wait(300);
  assert.match(await text('#svTd'), /Motor 1\.500 vòng\/phút[\s\S]*Trục ra/);
  assert.match(await text('#svTd'), /Ở 1\.000 sp\/phút[\s\S]*1\.860 v\/ph[\s\S]*125 v\/ph/, 'trục đồng bộ T-1: 1000 ÷ 8 sp/vòng = 125 v/ph trục ra');
  // v1.24 Chuỗi truyền động: motor → cặp bánh răng → trục ra, mỗi khâu có vòng/phút; kéo thanh tốc độ máy thì cả chuỗi đổi theo
  assert.equal(await page.locator('#svTd .sch').count(), 1);
  assert.match(await text('#svTd .sch-motor .sch-v'), /1\.860/);
  assert.match(await text('#svTd .sch-ra .sch-v'), /125/);
  assert.ok(await page.locator('#svTd .sch-cap').count() >= 1, 'có ít nhất một cặp bánh răng');
  assert.ok(await page.locator('#svTd .svq').count() >= 3, 'motor, bánh răng, trục ra đang quay');
  assert.equal(await page.locator('#svTd .sch-lieu.chay').count(), 1, 'liệu chạy');
  assert.equal(await page.locator('#svTd .sch-motor.vuot').count(), 0);
  await page.evaluate(() => { const r = document.querySelector('#tdSR'); r.value = '1200'; r.dispatchEvent(new Event('input', { bubbles: true })); });
  await wait(300);
  assert.equal(await page.inputValue('#tdS'), '1200', 'thanh kéo đổi ô tốc độ máy');
  assert.match(await text('#svTd .sch-motor .sch-v'), /2\.232/);
  assert.equal(await page.locator('#svTd .sch-motor.vuot').count(), 1, 'motor trên 2000 v/ph: báo đỏ');
  assert.match(await text('#svTd .sch-warn'), /Motor trên 2000/);
  await page.fill('#tdS', '1000'); await wait(300);
  assert.equal(await page.inputValue('#tdSR'), '1000', 'ô tốc độ máy đổi thanh kéo');
  if (SHOTS) await page.locator('#svTd .sch').screenshot({ path: join(SHOTS, '14h-chuoi-truyen-dong.png') });
  await shot('14g-toc-do-truc');
  await page.click('#ov [data-act="close"]'); await wait(300);
  await page.fill('#svTdS', ''); await wait(600);
  await page.click('#ctMuc [data-m="sp"]');
  await page.locator('#spBox .row.spc', { hasText: 'TEST SIZE A' }).click();
  await wait();
  await page.click('#spChayBtn');
  await wait(800);
  assert.match(await text('#ctHeroBox'), /TEST SIZE A/);
  // v1.14 Lịch sử sửa: ghi lần sửa PLC / HMI của chuyền; ngày sửa tự lấy lúc nhập; hiện cả ở mục Ghi chú
  await page.click('#ctMuc [data-m="sua"]'); await wait();
  assert.match(await text('#suaBox'), /Chưa ghi lần sửa nào/);
  await page.click('#suaBox [data-act="noteSuaPLC"][data-loai="PLC"]'); await wait();
  assert.equal(await page.inputValue('#nCv'), 'PL06', 'chuyền đang xem được chọn sẵn');
  assert.match(await text('#nSuaBox'), /Ngày sửa[\s\S]*\d{4}-\d{2}-\d{2} \d{2}:\d{2}/);
  await page.fill('#nTitle', 'TEST thêm bước chờ trục T-1');
  await page.fill('#nBody', 'TEST M570 → M571');
  await page.fill('#nMay', 'TEST trạm 1');
  await shot('14e-ghi-sua-plc');
  await page.click('#nSave'); await wait(800);
  await page.click('#suaBox [data-act="noteSuaPLC"][data-loai="HMI"]'); await wait();
  await page.click('#ov [data-act="nLoai"][data-v=""]');
  assert.equal(await page.locator('#nSuaBox').isHidden(), true, 'chọn Ghi chú thường thì ẩn ô chuyền / ngày sửa');
  await page.click('#ov [data-act="nLoai"][data-v="HMI"]');
  await page.fill('#nTitle', 'TEST đổi nút màn hình chính');
  await page.click('#nSave'); await wait(800);
  assert.equal(await page.locator('#suaBox .sui').count(), 2);
  assert.match(await text('#suaBox'), /2 lần sửa · PLC 1 · HMI 1/);
  assert.match(await text('#suaBox .sui.plc'), /Sửa PLC · Chuyền 06/);
  await shot('14f-lich-su-sua');
  await tab('gc');
  await page.click('.chips [data-act="theChon"][data-t="§sua"]'); await wait();
  assert.equal(await page.locator('#main .row.note').count(), 2, 'lọc Sửa PLC / HMI ở mục Ghi chú');
  assert.match(await text('#main .row.note'), /Sửa (PLC|HMI) · Chuyền 06/);
  await page.click('.chips [data-act="theChon"][data-t=""]'); await wait();
  // v1.41 Trang chủ: khu Tài liệu có nút Sửa PLC/HMI kèm số lần sửa; bấm → Ghi chú lọc Sửa PLC/HMI
  await tab('home');
  await page.click('#khu_tl'); await wait();
  assert.match(await text('#ov .khm-i[data-a="homeSua"] i'), /^2$/);
  await page.click('#ov .khm-i[data-a="homeSua"]'); await wait();
  assert.equal(await page.locator('#main .row.note').count(), 2, 'ô lịch sử sửa mở Ghi chú lọc sẵn Sửa PLC/HMI');
  await page.click('.chips [data-act="theChon"][data-t=""]'); await wait();
  await tab('ct'); await wait(600);
  // Nhập danh mục từ Excel: cùng tên + chuyền thì cập nhật, chưa có thì thêm
  await page.click('#ctMuc [data-m="sp"]');
  await page.click('#spBox [data-act="spDanhMuc"]');
  await wait();
  await page.setInputFiles('#spFile', join(ROOT, 'tests/fixtures/TEST-san-pham.xlsx'));
  await page.waitForSelector('#spNhapBtn', { timeout: 15000 });
  assert.match(await text('#spXem'), /2 sản phẩm, 3 chuyền/);
  await page.click('#spNhapBtn');
  await page.waitForFunction(() => !document.querySelector('#ov'), null, { timeout: 15000 });
  await wait(600);
  assert.match(await text('#spBox'), /TEST-周封A 网格 \(mới\)/, 'cập nhật sản phẩm cũ');
  assert.equal(await page.locator('#spBox .row.spc').count(), 3, 'sản phẩm nhập cho chuyền 23 / 01 không hiện ở chuyền 06');
  await page.click('#ctMuc [data-m="tiso"]');
  await page.waitForFunction(() => document.querySelectorAll('#svBox .row.svr2').length === 6, null, { timeout: 15000 });
  assert.equal(await page.locator('#pq').count(), 0, 'chế độ servo không có ô tra địa chỉ');
  assert.match(await text('#svBox .ckpi.ok'), /6\/6/, 'ô số tóm tắt: khớp sheet 6/6');
  const t1 = () => page.locator('#svBox .row.svr2', { hasText: 'T-1' });
  assert.match(await t1().textContent(), /25\/372/);
  assert.match(await t1().textContent(), /65\.011\.712/);
  await page.fill('#svq', 'T-3');
  await wait(400);
  assert.equal(await page.locator('#svBox .row.svr2').count(), 1);
  await page.fill('#svq', '');
  await wait(400);
  await page.click('#svBox .chips button[data-m="凸轮1"]');
  await wait();
  assert.equal(await page.locator('#svBox .row.svr2').count(), 1);
  await page.click('#svBox .chips button[data-m=""]');
  await wait();
  await shot('14b-ti-so-servo');
  await t1().click();
  await wait();
  assert.match(await text('#svKq'), /25\/372/);
  assert.equal(await page.locator('#svKq td.doi').count(), 0, 'chưa đổi gì thì khớp sheet');
  // v1.9.1: kết quả tỉ số ở đầu kèm phép tính bằng số; hình bộ truyền; cặp không dùng (1/1) ẩn, có nút hiện / ẩn
  assert.match(await text('#svTop'), /\(1 × 50\) ÷ \(4 × 186\) = 50\/744 = 25\/372/);
  assert.match(await text('#svTop'), /Khớp số trước đây \(sheet\)/);
  assert.equal(await page.locator('#svHinh .svhinh svg').count(), 1);
  assert.equal(await page.locator('#ov .svpair.an').count(), 2, 'cặp 3, 4 không dùng bị ẩn');
  assert.match(await text('#svAnBtn'), /Hiện cặp không dùng \(2\)/);
  await page.click('#svAnBtn');
  assert.equal(await page.locator('#ov .svpair.an').count(), 0);
  assert.equal(await page.locator('#ov .svpair.vang').count(), 2, 'cặp không dùng tô vàng');
  await shot('14b2-servo-hien-cap');
  await page.click('#svAnBtn');
  assert.equal(await page.locator('#ov .svpair.an').count(), 2);
  // Hộp giảm tốc: cặp 1 dạng 1 : N được nhận là hộp giảm tốc (vẽ hộp sau motor); tắt thì bỏ hộp, dời các cặp lên; bật lại thì dời xuống
  assert.equal(await page.locator('#svHgtCk').isChecked(), true);
  assert.equal(await page.locator('#ov .svpair.hgt').count(), 1);
  assert.match(await text('#svHinh .svhinh'), /Hộp giảm tốc/);
  await page.click('#svHgtCk');
  await wait();
  assert.equal(await page.inputValue('#sv_g0'), '50');
  assert.match(await text('#svTop'), /25\/93/);
  await page.click('#svHgtCk');
  await wait();
  assert.equal(await page.inputValue('#sv_g2'), '50');
  assert.equal(await page.locator('#ov .svpair.hgt.trong').count(), 1, 'nhắc nhập tỉ số hộp giảm tốc');
  await page.fill('#sv_g1', '4');
  await wait();
  assert.match(await text('#svTop'), /25\/372/);
  assert.match(await text('#svTop'), /Khớp số trước đây \(sheet\)/);
  await shot('14b3-servo-hop-giam-toc');
  // Đổi 50/186 → 50/200: 1/4 × 50/200 = 1/16 → 1转脉冲数 8.388.608, 1转移动量 45
  await page.fill('#sv_g3', '200');
  await wait();
  assert.match(await text('#svKq'), /1\/16/);
  assert.match(await text('#svTop'), /Khác số trước đây \(25\/372, sheet\)/);
  assert.match(await text('#svKq'), /8\.388\.608/);
  assert.ok(await page.locator('#svKq td.doi').count() >= 3, 'ô khác sheet được tô');
  assert.equal(await page.locator('#sv_g3.chg').count(), 1);
  await shot('14c-servo-tinh-thu');
  await page.click('#ov [data-act="svGoc"]');
  await wait();
  assert.match(await text('#svKq'), /25\/372/);
  // v1.10 Xác nhận & lưu: lưu thành số đang dùng, số trong sheet thành "số trước đây"; dùng lại số cũ; xoá lần lưu nhầm
  assert.equal(await page.locator('#svLuu .svls').count(), 1, 'chưa lưu: chỉ có số trong sheet');
  await page.fill('#sv_g3', '200');
  await wait();
  await page.click('#ov [data-act="dTab"][data-p="luu"]');
  await page.fill('#svGhi', 'Đổi bánh răng 50/200');
  await page.click('#svLuuBtn');
  await page.waitForFunction(() => document.querySelectorAll('#svLuu .svls').length === 2, null, { timeout: 15000 });
  assert.equal(await page.inputValue('#sv_g3'), '200', 'mở lại theo số vừa lưu');
  assert.match(await text('#svTop'), /Khớp số trước đây \(đã lưu/);
  assert.match(await text('#svLuu'), /Đang dùng/);
  assert.match(await text('#svLuu'), /1\/16/);
  assert.match(await text('#svLuu'), /Đổi bánh răng 50\/200/);
  await shot('14c2-servo-da-luu');
  await page.click('#ov [data-act="close"]');
  await wait();
  assert.match(await t1().textContent(), /Đã đổi so với sheet/);
  assert.match(await t1().textContent(), /1\/16/);
  await t1().click();
  await wait();
  assert.equal(await page.inputValue('#sv_g3'), '200');
  assert.equal(await page.locator('#ov .dtabs button.on[data-p="br"]').count(), 1, 'mở trục từ danh sách: thẻ Bánh răng');
  await page.click('#ov [data-act="dTab"][data-p="luu"]');
  await page.click('#svLuu [data-act="svDung"][data-id=""]');
  await wait();
  assert.equal(await page.inputValue('#sv_g3'), '186');
  assert.match(await text('#svTop'), /Khác số trước đây \(1\/16/);
  await page.click('#ov [data-act="dTab"][data-p="luu"]');
  await page.click('#svLuu [data-act="svXoa"]');
  await page.waitForFunction(() => document.querySelectorAll('#svLuu .svls').length === 1, null, { timeout: 15000 });
  assert.equal(await page.inputValue('#sv_g3'), '186', 'xoá lần lưu thì về số trong sheet');
  await page.click('#ov [data-act="dTab"][data-p="br"]');
  await page.fill('#sv_g0', '0');
  await wait();
  assert.match(await text('#svTop'), /số nguyên dương/);
  await page.click('#ov [data-act="close"]');
  // Quy cách khác (cột BL): tính theo số sp/vòng của quy cách đó, nhắc sheet tính theo quy cách đầu
  await page.selectOption('#svSp', '1');
  await wait();
  assert.match(await text('#svBox'), /quy cách đầu \(TEST_SIZE_A\)/);
  await page.selectOption('#svSp', '0');
  // v1.10 Tham số driver: nối trục J4 (SMxx, 轴) với cột trục trong MT伺服数据, so với tỉ lệ truyền động, địa chỉ PLC bấm sang Kiểm tra I/O
  await page.click('#ctMuc [data-m="driver"]');
  await page.waitForFunction(() => document.querySelectorAll('#dvBox .row.svr2').length === 6, null, { timeout: 15000 });
  assert.match(await text('#dvBox .ckpi.warn'), /5\/6/, 'khớp tỉ lệ 5/6');
  assert.match(await page.locator('#dvBox .row.svr2', { hasText: 'T-6' }).textContent(), /≠ tỉ lệ \(1\)/);
  await page.fill('#dvq', '3');
  await wait(400);
  assert.equal(await page.locator('#dvBox .row.svr2').count(), 1, 'gõ số trục 3 ra trục T-3');
  await page.fill('#dvq', '');
  await wait(400);
  await page.locator('#dvBox .row.svr2', { hasText: 'T-1' }).click();
  await wait();
  assert.match(await text('#ov'), /SM01/);
  assert.match(await text('#ov'), /25\/372/);
  assert.match(await text('#ov'), /65\.011\.712/);
  assert.match(await text('#ov'), /Khớp tỉ lệ/);
  await shot('14d-tham-so-driver');
  await page.click('#ov [data-act="dTab"][data-p="dc"]');
  await page.click('#ov [data-act="goPLC"][data-dc="L5000"]');
  await wait();
  assert.equal(await page.locator('#ov').count(), 0);
  assert.equal(await page.inputValue('#pq'), 'L5000', 'bấm địa chỉ thì mở Kiểm tra I/O');
  assert.equal(await page.locator('#ctMuc .ctmo.on[data-m="io"]').count(), 1);
  await page.fill('#pq', '');
  // v1.30 Sheet "伺服配置" kiểu cũ (chuyền 23, 6 trục TEST): 3 cặp bánh răng, 功能 trống tính như 输送, cách tính MT theo từng trục, trục T1-6 cố ý sai Z2
  await chonCv('PL23');
  await page.click('#ctMuc [data-m="tiso"]');
  await page.waitForFunction(() => document.querySelectorAll('#svBox .row.svr2').length === 6, null, { timeout: 15000 });
  assert.match(await text('#svBox'), /5\/6/, 'khớp sheet 5/6 (T1-6 sai Z2 trong sheet)');
  assert.match(await page.locator('#svBox .row.svr2', { hasText: 'T1-1' }).textContent(), /27\/760/);
  assert.match(await page.locator('#svBox .row.svr2', { hasText: 'T1-4' }).textContent(), /输送/, '功能 trống → 输送');
  const svCu = await page.evaluate(() => { const d = svCua('PL23'); return [d.cu, d.specs.map((s) => s.ten).join('|'), d.truc.find((a) => a.code === 'T1-5').bien.mt]; });
  assert.deepEqual(svCu, [true, 'TEST-238|TEST-278', 'zs'], 'quy cách lấy dòng dưới tiêu đề; T1-5 dùng MT = Z1×sp / Z2 như trong sheet');
  await page.locator('#svBox .row.svr2', { hasText: 'T1-6' }).click(); await wait();
  await page.click('#ov .dtabs[data-nhom="sv"] button[data-p="mt"]'); await wait(200);
  assert.match(await text('#svKq'), /1\/6[\s\S]*1\/1/, 'tính ra Z1/Z2 = 1/6, sheet ghi 1/1');
  assert.ok(await page.locator('#svKq td.doi').count() >= 2, 'ô khác sheet tô cam');
  assert.doesNotMatch(await text('#svKq'), /PA03|凸轮一周期/, 'sheet cũ không có PA03/PA27 và cam');
  assert.equal(await page.locator('#ov .svpair[data-k="3"]:visible').count(), 0, 'chỉ 3 cặp bánh răng');
  await page.click('#ov [data-act="close"]'); await wait();
  await page.click('#ctMuc [data-m="io"]'); await wait();
  await chonCv('PL01');
  await wait();
  ok('Tỉ số servo: đọc sheet J4伺服配置, khớp sheet 6/6, lọc trục, đổi bánh răng tính thử, quy cách khác; sheet 伺服配置 kiểu cũ');

  // 20c. Tải bảng cho chuyền 01 (file .xlsx thật, nén); file hỏng bị báo trước khi tải lên; thêm chuyền PLC mới
  await page.click('#plcTT [data-act="plcForm"]');
  await wait();
  assert.equal(await page.inputValue('#plcCv'), 'PL01');
  await page.setInputFiles('#plcFile', { name: 'hong.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: Buffer.from('khong phai xlsx') });
  await page.click('#plcSave');
  await wait(500);
  assert.match(await text('#plcMsg'), /xlsx/);
  await page.setInputFiles('#plcFile', join(ROOT, 'tests/fixtures/TEST-day.xlsx'));
  await page.click('#plcSave');
  await page.waitForFunction(() => !document.querySelector('#ov'), null, { timeout: 15000 });
  await wait(600);
  assert.equal(await text('#ctHeroBox .cth-line b'), '01');
  await page.fill('#pq', 'TEST-201');
  await wait(600);
  assert.match(await text('#plcKq'), /K1-13/);
  await page.click('#ctHeroBox [data-act="ctLinePick"]');
  await page.click('#ov [data-act="plcLines"]');
  await wait();
  await page.fill('#plcLineMa', '30');
  await page.click('#plcLineAdd');
  await wait(600);
  await page.click('#ov [data-act="close"]');
  await page.click('#ctHeroBox [data-act="ctLinePick"]');
  assert.equal(await page.locator('#ov .ctlc').count(), 17);
  await page.click('#ov [data-act="close"]');
  ok('Tải bảng chương trình cho chuyền 01; file hỏng bị chặn; thêm chuyền PLC mới');

  // 20d. Ô Tìm chung cũng ra kết quả bảng chương trình
  await tab('tim');
  await page.fill('#q', 'M600');
  await wait(600);
  assert.match(await text('#main'), /Chương trình/);
  assert.ok(await page.locator('#main .plch').count() >= 1);
  await page.fill('#q', '');
  ok('Ô tìm chung có cả kết quả bảng chương trình');

  // 20e. v1.7 Tìm bằng ghi chú: ra cả ghi chú ở thông số, bảng tính, địa chỉ PLC…, ghi rõ ở đâu, bấm vào mở đúng chỗ; chip "Chỉ ghi chú"
  await page.fill('#q', 'cam bien moi');
  await wait(600);
  const gck = page.locator('#main .row.gck', { hasText: 'Đã đổi sang cảm biến mới' });
  assert.equal(await gck.count(), 1);
  assert.match(await gck.textContent(), /Địa chỉ PLC/);
  assert.match(await gck.textContent(), /PLC chuyền 06/);
  await gck.click();
  await wait();
  assert.match(await text('header.bar h1'), /Chương trình/);
  assert.equal(await page.inputValue('#pq'), 'M1');
  await page.waitForFunction(() => /M1 →/.test((document.querySelector('#plcKq') || {}).textContent || ''), null, { timeout: 15000 });
  await tab('tim');
  await page.click('#timLoai button[data-v="gc"]');
  await page.fill('#q', 'in mo');
  await wait(600);
  assert.equal(await page.locator('#main .row.line, #main .row.wire, #main .plch').count(), 0, 'chỉ ghi chú: không ra chuyền, dây, bảng PLC');
  const ts1 = page.locator('#main .row.gck', { hasText: 'Tăng điện áp vì in mờ' });
  assert.match(await ts1.textContent(), /Thông số/);
  assert.match(await ts1.textContent(), /因喷印模糊提高电压/);
  await ts1.click();
  await wait();
  assert.match(await text('#ov'), /2026-10-28/);
  assert.match(await text('#ov'), /Tăng điện áp vì in mờ/);
  await page.click('#ov [data-act="close"]');
  await page.fill('#q', 'khong co ghi chu nay');
  await wait(600);
  assert.match(await text('#main .card.empty'), /Không/);
  await page.click('#timLoai button[data-v=""]');
  await page.fill('#q', '');
  ok('Tìm bằng ghi chú ở mọi mục (thông số, PLC…), bấm vào mở đúng chỗ; lọc "Chỉ ghi chú"');

  // 19a. v1.19 Kế hoạch sản xuất: nhập file → Chọn ca sản xuất (ca đang làm + 2 ca sau) → Xác nhận đổi cả xưởng; Thay đổi mã: từ mã → mã
  // Máy chủ bỏ kế hoạch quá 7 ngày theo giờ thật của nó; file mẫu có ngày cố định 02–03/12 nên trong test cho máy chủ giả giữ lâu hơn, để test không phụ thuộc ngày chạy
  await page.evaluate(() => { window.__gioThu = '2026-12-02 20:00:00'; DemoBackend.giuKH(3650); });   // giữ đến hết test
  await page.click('.tabs .tab[data-v="home"]'); await wait();
  await page.click('#khu_sx'); await wait(); await page.click('#ov .khm-top'); await wait();
  await page.click('#khBtn'); await wait();
  assert.deepEqual(await page.evaluate(() => [khNgay('26/12/03'), khNgay('03/12/26'), khNgay('02/12/2026'), khNgay('2026/12/02'), khNgay('2026-12-2')]),
    ['2026-12-03', '2026-12-03', '2026-12-02', '2026-12-02', '2026-12-02'], 'đọc ngày trên file: yy/mm/dd, dd/mm/yy (chọn cách gần hôm nay), dd/mm/yyyy, yyyy/mm/dd');
  await page.setInputFiles('#khFile', join(ROOT, 'tests/fixtures/TEST-ke-hoach.xlsx'));
  await page.waitForSelector('#khXem .sxr', { timeout: 10000 });
  assert.match(await text('#khXem'), /Đêm nay · Ca đêm 02\/12[\s\S]*mới[\s\S]*Ngày mai · Ca ngày 03\/12[\s\S]*mới/, 'ngày ca lấy theo ô ngày trên file');
  await page.click('#khXem [data-act="sxCa"]');
  await page.waitForSelector('#sxCaBtns', { timeout: 10000 }); await wait(300);
  const nCv = await page.evaluate(() => dsCPLC().length), d2 = nCv - 2, d3 = nCv - 3;
  const caTxt = await page.locator('#sxCaBtns button').evaluateAll((a) => a.map((x) => x.innerText.replace(/\s+/g, ' ').trim()));
  assert.match(caTxt[0], new RegExp('^Đêm nay 今晚 Ca đêm 02/12 02/12 夜班 19:30 02/12 → 07:30 03/12 2 chạy · ' + d2 + ' dừng'));
  assert.match(caTxt[1], new RegExp('^Ngày mai 明天 Ca ngày 03/12 03/12 白班 07:30 → 19:30 3 chạy · ' + d3 + ' dừng'));
  assert.match(caTxt[2], /Ca đêm 03\/12[\s\S]*Chưa có kế hoạch/);
  assert.equal(await page.locator('#sxCaBox .sxr').count(), 2, 'ca đêm 02/12: VKY06, VKY23 (VKYC4 không phải chuyền trong app)');
  await page.click('#sxCaBtns [data-k="1"]'); await wait(300);
  assert.equal(await page.locator('#sxCaBox .sxr').count(), 3);
  assert.match(await text('#sxCaBox .sxr:has(b:text-is("06"))'), /giữ[\s\S]*T001/, 'đầu ca chạy mã không tô vàng');
  assert.match(await text('#sxCaBox'), /1 chuyền cần chọn sản phẩm/);
  // v1.20.2: số chuyền hoạt động / dừng (chuyền không có sản phẩm trên biểu = dừng)
  assert.match(await text('#sxCaBox .sxtt'), new RegExp('3[\\s\\S]*Chuyền hoạt động[\\s\\S]*' + d3 + '[\\s\\S]*Chuyền dừng'));
  assert.match(await text('#sxCaBox .sxdung'), /Dừng[\s\S]*01[\s\S]*16/);
  assert.doesNotMatch(await text('#sxCaBox .sxdung'), /\b06\b|\b23\b|\b09\b/);
  await page.selectOption('#sxCaBox select[data-sxsp="PL23"]', 'SQTEST03'); await wait(300);
  assert.match(await text('#sxXacNhan'), /Xác nhận đổi sang Ngày mai · Ca ngày 03\/12/);
  await shot('19a-chon-ca');
  await page.click('#sxXacNhan');
  await page.waitForSelector('.toast:has-text("Đã đổi sang Ca ngày 03/12")', { timeout: 10000 }); await wait(500);
  assert.match(await text('#sxCaBtn'), new RegExp('Đang: Ngày mai · Ca ngày 03/12[\\s\\S]*当前：明天 · 03/12 白班[\\s\\S]*3 chạy · ' + d3 + ' dừng'));
  assert.match(await text('#sxDoiBtn'), /3 chuyền đổi mã/);
  await shot('19a2-trang-chu-san-xuat');
  await page.click('#sxDoiBtn'); await wait();
  assert.equal(await page.locator('#khDoiBox .khd').count(), 3);
  // v1.20.1: chia theo ca — Đêm nay / Ngày mai / Đêm mai
  assert.match(await text('#khDoiBox .sdtt'), /0[\s\S]*Đêm nay[\s\S]*3[\s\S]*Ngày mai[\s\S]*0[\s\S]*Đêm mai/);
  assert.match(await text('#sdt1'), /3[\s\S]*Ngày mai[\s\S]*Ca ngày 03\/12/);
  assert.match(await text('#sdInfo'), /Ca ngày 03\/12 · 03\/12 白班 · 07:30 → 19:30[\s\S]*3 chuyền đổi mã[\s\S]*3条线换料[\s\S]*1 chỉ đóng gói[\s\S]*1条仅包装/, 'mặc định mở ca đầu tiên có đổi mã');
  assert.match(await text('#sxDoiBtn'), /Đêm nay 今晚 0[\s\S]*Ngày mai 明天 3/);
  assert.match(await text('#khDoiBox .khd >> nth=0'), /VKY06[\s\S]*T001[\s\S]*TEST SIZE A[\s\S]*Sang[\s\S]*T002[\s\S]*test-size b[\s\S]*TEST đổi sang SIZE B/);
  // Đổi mã nhưng cùng sản phẩm → chỉ đổi quy cách đóng gói (màu xanh, xếp cuối, không có nút đổi sản phẩm)
  assert.match(await text('#khDoiBox .khd >> nth=2'), /VKY09/);
  assert.match(await text('#khDoiBox .khd.dg'), /VKY09[\s\S]*Chỉ đổi đóng gói[\s\S]*T005[\s\S]*T006[\s\S]*sản phẩm giữ nguyên/);
  assert.equal(await page.locator('#khDoiBox .khd.dg [data-act="khDoi"]').count(), 0);
  assert.match(await text('#khDoiBox .khd >> nth=1'), /VKY23[\s\S]*lúc chuyển ca[\s\S]*Đã chạy mã mới[\s\S]*T003[\s\S]*T009/, 'T009 đã chọn tay → nhớ theo mã');
  await shot('19a1-thay-doi-ma');
  await page.click('#khDoiBox [data-act="khDoi"]');
  await page.waitForSelector('.toast:has-text("VKY06 đã chạy TEST SIZE B")', { timeout: 10000 }); await wait(400);
  assert.match(await text('#khDoiBox .khd >> nth=0'), /Đã chạy mã mới/);
  await page.click('#sdt0'); await wait(200);
  assert.match(await text('#khDoiBox'), /Ca này không có chuyền nào đổi mã/);
  await page.click('#sdt2'); await wait(200);
  assert.match(await text('#khDoiBox'), /Chưa có kế hoạch cho ca này/);
  await page.click('#ov [data-act="close"]'); await wait(300);
  await page.click('#sxLinesBtn'); await wait();
  assert.match(await text('#ov .lnc[data-cv="PL06"]'), /TEST SIZE B/);
  assert.match(await text('#ov .lnc[data-cv="PL23"]'), /TEST SP chung/);
  assert.match(await text('#ov .lnc[data-cv="PL09"]'), /TEST SIZE A/);
  assert.equal(await page.locator('#ov .lnc.dung').count(), d3, 'chuyền không có trên biểu ca đang chạy = dừng');
  assert.match(await text('#ov .sxtt'), new RegExp('3[\\s\\S]*Hoạt động[\\s\\S]*' + d3 + '[\\s\\S]*Dừng'));
  await page.click('#ov [data-act="close"]'); await wait(300);
  // Sang ca ngày 03/12: ca trước (đêm 02/12) vẫn xem lại được; nhập lại file giữ trạng thái đã xác nhận của ca ngày 03/12
  await page.evaluate(() => { window.__gioThu = '2026-12-03 10:00:00'; render(); });
  await page.click('#khBtn'); await wait();
  await page.setInputFiles('#khFile', join(ROOT, 'tests/fixtures/TEST-ke-hoach.xlsx'));
  await page.waitForSelector('#khXem .sxr', { timeout: 10000 });
  assert.match(await text('#khXem'), /Đêm qua · Ca đêm 02\/12[\s\S]*cập nhật[\s\S]*Hôm nay · Ca ngày 03\/12[\s\S]*Đã xác nhận[\s\S]*cập nhật/);
  await page.click('#khXem [data-act="sxCa"]'); await page.waitForSelector('#sxCaBtns', { timeout: 10000 }); await wait(300);
  assert.match(await page.locator('#sxCaBtns button >> nth=0').innerText(), /Hôm nay[\s\S]*Ca ngày 03\/12[\s\S]*Đang chạy/);
  assert.match(await text('#ov .sxtruoc'), /Ca trước[\s\S]*: Đêm qua · Ca đêm 02\/12/);
  await page.click('#ov .sxtruoc'); await wait(300);
  assert.match(await text('#sxCaBox'), /chưa được xác nhận[\s\S]*T001 · TEST SIZE A[\s\S]*T003/);
  await shot('19a3-ca-truoc');
  await page.click('#ov [data-act="close"]'); await wait(300);
  await page.evaluate(() => { window.__gioThu = ''; render(); });
  ok('Kế hoạch sản xuất: nhập file (ngày theo file), chọn ca, xác nhận đổi cả xưởng, thay đổi mã, xem lại ca trước');
  // v1.39 Máy in theo tên sản phẩm: chuyền 06 PLC đã đổi sang TEST SIZE B, máy in chưa có sản phẩm cùng tên
  // → mở phần máy in là app tự tạo sản phẩm máy in "TEST SIZE B" (mã = tên) rồi chuyển, không phải chọn tay
  await tab('may');
  await page.waitForFunction(() => (spOf(dangChay('CV06')) || {}).ten === 'TEST SIZE B', null, { timeout: 10000 }); await wait(400);
  await page.click('#main [data-act="lineView"][data-id="CV06"]'); await wait();
  assert.equal(await page.locator('#ov #mitSp').count(), 0, 'không còn danh sách chọn sản phẩm máy in');
  assert.match(await text('#ov .mitp.ok'), /Theo chương trình PLC[\s\S]*TEST SIZE B/);
  assert.match(await text('#ov .card.spl.on'), /TEST SIZE B/);
  await page.click('#ov [data-act="close"]'); await wait(300);
  // PLC chuyền 06 đổi sang SIZE A → máy in tự chuyển sang sản phẩm cùng tên; sản phẩm cũ vẫn trong lịch sử; chưa có thông số → nhắc bổ sung
  const spA = await page.evaluate(() => (spDs().find((s) => s.ten === 'TEST SIZE A') || {}).id);
  await page.evaluate(async (a) => { const p = { chuyen: 'PL06', sanPham: a, ten: 'TEST SIZE A', ghiChu: '' }; await ghi('plcRun', p, 'TEST đổi PLC', (op) => APDUNG.plcRun(op, p)); }, spA);
  await tab('home'); await tab('may');
  await page.waitForFunction(() => (spOf(dangChay('CV06')) || {}).ten === 'TEST SIZE A', null, { timeout: 10000 }); await wait(400);
  assert.equal(await page.evaluate(() => dsSP().filter((x) => cungTen(x, 'test  size a')).length), 1, 'tên trùng (khác hoa thường, khoảng trắng) không tạo thêm');
  await tab('home'); await tab('may');
  assert.match(await text('#mitNhac'), /cần bổ sung cài đặt máy in[\s\S]*Chuyền 06/);
  await page.click('#mitNhac'); await wait();
  assert.match(await text('#ov'), /Chuyền 06[\s\S]*TEST SIZE A[\s\S]*chưa có thông số/, 'bấm dòng nhắc mở chuông, đủ chi tiết');
  await page.click('#ov [data-act="close"]'); await wait(300);
  await page.click('#main [data-act="lineView"][data-id="CV06"]'); await wait();
  assert.match(await text('#ov .mitp.ok'), /Theo chương trình PLC[\s\S]*TEST SIZE A/);
  assert.equal(await page.locator('#ov #mitBoSung').count(), 1, 'thẻ đang chạy nhắc bổ sung cài đặt');
  assert.match(await text('#ov .mitls'), /TEST SIZE A[\s\S]*Chưa có cài đặt[\s\S]*TEST SIZE B[\s\S]*TEST-SP06/, 'lịch sử đổi giữ sản phẩm cũ');
  await page.click('#ov [data-act="close"]'); await wait(300);
  // Chọn tay lại SP06 (mới hơn lần đổi PLC) → không bị tự đổi đè
  await page.evaluate(async () => { const p = { chuyen: 'CV06', sanPham: 'SPTEST06', tuNgay: gioMay().slice(0, 10) }; await ghi('runSet', p, 'TEST chọn tay', (op) => APDUNG.runSet(op, p)); });
  await tab('home'); await tab('may'); await wait(600);
  assert.equal(await page.evaluate(() => dangChay('CV06')), 'SPTEST06', 'chọn tay sau lần đổi PLC thì giữ');
  ok('Máy in theo tên sản phẩm PLC: tự tạo sản phẩm máy in cùng tên rồi chuyển, không chọn tay; nhắc bổ sung, lịch sử đổi');

  // 19b. v1.13 Đồng bộ sản phẩm đang chạy (máy chủ mở file Google Sheet của app Bảo dưỡng): tắt / bật lại bằng link
  await page.click('#caiBtn'); await wait();
  await page.click('[data-act="cmmsForm"]'); await wait();
  assert.match(await text('#ov'), /Đang bật/);
  // v1.21: kế hoạch ca nằm trong bảng dùng chung ở file app Bảo dưỡng (kế hoạch nhập ở bước 19a nằm bên đó)
  assert.match(await text('#khChungTxt'), /Kế hoạch sản xuất theo ca[\s\S]*dùng chung một bảng trong file của app Bảo dưỡng/);
  const nKh = await page.evaluate(() => [DL().keHoach.length, DL().khChung, DL().khLoi]);
  assert.ok(nKh[0] >= 2 && nKh[1] === true && nKh[2] === '', 'kế hoạch ở bảng chung: ' + nKh);
  await shot('11b-dong-bo-san-pham');
  await page.click('#ov [data-act="cmmsSyncBo"]');
  await page.waitForSelector('.toast:has-text("Đã tắt đồng bộ")', { timeout: 5000 }); await wait(300);
  assert.deepEqual(await page.evaluate(() => [DL().keHoach.length, DL().khChung]), [0, false], 'tắt đồng bộ → bảng riêng của app này (trống)');
  await page.click('[data-act="cmmsForm"]'); await wait();
  assert.doesNotMatch(await text('#ov'), /Đang bật/);
  await page.fill('#cmmsSheet', 'abc');
  await page.click('#ov [data-act="cmmsSyncLuu"]'); await wait(400);
  assert.match(await text('#cmmsSyncErr'), /Dán link file Google Sheet/);
  await page.fill('#cmmsSheet', 'https://docs.google.com/spreadsheets/d/DEMOCMMS' + 'x'.repeat(30) + '/edit');
  await page.click('#ov [data-act="cmmsSyncLuu"]');
  await page.waitForSelector('.toast:has-text("Đã bật đồng bộ")', { timeout: 5000 });
  assert.match(await text('.toast'), /TEST app Bảo dưỡng \(2 chuyền/);
  assert.deepEqual(await page.evaluate(() => [DL().keHoach.length, DL().khChung]), [nKh[0], true], 'bật lại → thấy lại kế hoạch dùng chung');
  await page.click('#ov [data-act="close"]').catch(() => {}); await wait(300);
  ok('Đồng bộ với app Bảo dưỡng: tắt, báo link sai, bật lại; kế hoạch ca dùng chung một bảng trong file app Bảo dưỡng');

  // 16. Xuất Excel song ngữ
  await page.click('#caiBtn');
  await wait();
  const [dlx] = await Promise.all([page.waitForEvent('download'), page.click('[data-act="export"]')]);
  const buf = readFileSync(await dlx.path()).toString('utf8');
  assert.match(dlx.suggestedFilename(), /^Ghi-chu-Tai-lieu_\d{4}-\d{2}-\d{2}\.xlsx$/);
  for (const h of ['Mạch · 回路', 'TEST-PSE Q', 'Hàng kẹp (+) · 端子+', 'Dòng → Tờ · 行号对照', 'Điện áp · 电压', 'Tiêu đề · 标题', 'Tên · 名称', 'Số dây · 线号', 'TEST-201', '高速运行时喷印模糊', 'Thông số hiện tại · 当前参数', 'Fire Pulses', 'Fire Pulses JA8 (V)', 'Head Alignments JA1 (px)', 'TEST-SP09', 'Sản phẩm · 产品']) assert.ok(buf.includes(h), 'Excel thiếu ' + h);
  ok('Xuất Excel song ngữ (ghi chú, tài liệu, dây)');

  // 17. Nhật ký sửa đổi
  await page.click('[data-act="audit"]');
  await wait(600);
  assert.ok(await page.locator('#ov table.t tr').count() > 5);
  await shot('09-nhat-ky');
  await page.click('#ov [data-act="close"]');
  ok('Nhật ký sửa đổi');

  // 18. Đổi PIN: PIN yếu bị chặn, đổi được, đăng nhập lại bằng PIN mới
  await page.click('[data-act="pinChange"]');
  await page.fill('#pCu', '111111');
  await page.fill('#pMoi', '123456');
  await page.click('[data-act="pinSave"]');
  await wait();
  assert.ok(await page.locator('#ov').count() === 1, 'PIN dễ đoán phải bị chặn');
  await page.fill('#pMoi', '274815');
  await page.click('[data-act="pinSave"]');
  await wait(600);
  assert.equal(await page.locator('#ov').count(), 0);
  await page.click('[data-act="logout"]');
  await wait();
  await bamPin('111111');
  assert.match(await text('#lErr'), /PIN/);
  await bamPin('274815');
  await page.waitForSelector('#main');
  ok('Đổi PIN, PIN cũ hết dùng được');

  // 19. Nối với app Bảo dưỡng (CMMS): mở bằng ?tim=VKY01&cmms=… thì vào thẳng màn Tìm và nhớ địa chỉ app kia
  const CMMS = 'https://vi-du.github.io/B-o-d-ng/';
  await page.goto(URL_DEMO + '?tim=VKY01&cmms=' + encodeURIComponent(CMMS));
  // Bản xem thử tự đặt lại dữ liệu khi tải lại trang (PIN về 111111, phiên cũ hết hạn) nên đăng nhập lại
  await wait(1500);
  if (await page.locator('#pinPad').count()) await bamPin('111111');
  if (await page.locator('#pinPad').count()) await bamPin('274815');
  await page.waitForSelector('#main'); await wait(900);
  assert.equal(await page.evaluate(() => S.view), 'tim', 'mở thẳng màn Tìm');
  assert.equal(await page.inputValue('#q'), 'VKY01', 'ô tìm đã gõ sẵn VKY01');
  assert.ok((await text('#main')).includes('Chuyền 01'), 'tìm VKY01 ra chuyền 01 (app này ghi chuyền là 01)');
  await page.click('#main .row.line >> nth=0'); await wait(600);
  const h19 = new URL(await page.getAttribute('#ov a.cmms', 'href'));
  assert.equal(h19.origin + h19.pathname, CMMS, 'nút trỏ đúng app Bảo dưỡng');
  assert.equal(h19.searchParams.get('m'), 'VKY01', 'chuyền 01 đổi thành mã VKY01 của app Bảo dưỡng');
  assert.equal(h19.searchParams.get('gc'), URL_DEMO, 'gửi kèm địa chỉ app này để bấm ngược về');
  await shot('11-noi-app-bao-duong');
  await page.click('#ov [data-act="close"]').catch(() => page.evaluate(() => closeSheet())); await wait(300);
  // Bỏ nối thì hết nút; địa chỉ javascript: không được nhận
  await page.evaluate(() => ACT.cmmsBo()); await wait(300);
  assert.equal(await page.evaluate(() => cmmsUrl()), '', 'đã bỏ nối');
  await page.goto(URL_DEMO + '?cmms=' + encodeURIComponent('javascript:alert(1)'));
  await page.waitForSelector('#main'); await wait(600);
  assert.equal(await page.evaluate(() => cmmsUrl()), '', 'không nhận địa chỉ javascript:');
  ok('Nối với app Bảo dưỡng: mở thẳng màn Tìm, đổi mã 01 ↔ VKY01, bỏ nối được, không nhận địa chỉ lạ');

  // 20. Mọi nhãn tab đều song ngữ
  const nhan = await page.locator('.tabs .tab').allTextContents();
  for (const n of nhan) assert.match(n, /[一-鿿]/, 'tab thiếu tiếng Trung: ' + n);
  await shot('10-trang-chu');
  ok('Nhãn song ngữ Việt · 中文');

  // 21. v1.34 Chuông nhắc thiếu (mọi màn), Máy in phân mục, màn chuyền có chuỗi sản phẩm + 3 thẻ, tự cập nhật 5 phút
  // Lần tải lại ở bước 19 làm bản xem thử đặt lại dữ liệu (PIN về 111111) nên có thể phải đăng nhập lại
  await page.waitForSelector('#pinPad, #main'); await wait(800);
  if (await page.locator('#pinPad').count()) await bamPin('111111');
  if (await page.locator('#pinPad').count()) await bamPin('274815');
  await page.waitForSelector('#main'); await page.evaluate(() => closeSheet()); await tab('may'); await wait();
  const nChuong = await page.evaluate(() => chuongDS().length);
  assert.ok(nChuong > 0, 'bản xem thử có mục cần bổ sung');
  assert.equal(await text('#chuongBtn .cbdg'), String(nChuong), 'số trên chuông');
  const secs = (await page.locator('#main .sec').allTextContents()).join(' | ');
  assert.match(secs, /Đang chạy[\s\S]*Chưa chọn sản phẩm[\s\S]*Công cụ/, 'Máy in chia mục');
  assert.match(await text('#mkChay'), /\d+\/9/);
  await page.click('#chuongBtn'); await wait();
  assert.equal(await page.locator('#ov .bel-r').count(), nChuong, 'mỗi mục một dòng');
  assert.match(await text('#ov'), /Máy in[\s\S]*Phần cứng máy in/);
  await page.click('#ov .bel-r [data-act="lineEdit"] >> nth=0'); await wait();
  assert.equal(await page.locator('#ov #lEnc').count(), 1, 'nút Nhập của mục encoder mở đúng form chuyền');
  await page.click('#ov [data-act="close"]'); await wait(300);
  // Màn một chuyền: chuỗi kế hoạch → PLC → máy in → thông số; thẻ Sản phẩm / Lịch sử / Phần cứng
  await page.click('#main .row.line[data-id="CV01"]'); await wait();
  assert.equal(await page.locator('#lvChuoi .lvc-r').count(), 4);
  assert.match(await text('#lvChuoi'), /Kế hoạch ca[\s\S]*Chương trình PLC[\s\S]*Máy in[\s\S]*TEST-SP01[\s\S]*Thông số máy in/);
  assert.ok(await page.isVisible('#ov .lvp[data-k="sp"]'));
  await page.click('#lvSeg [data-k="pc"]');
  assert.ok(await page.isVisible('#lvEnc') && !(await page.isVisible('#ov .lvp[data-k="sp"]')), 'thẻ Phần cứng');
  await page.click('#lvSeg [data-k="ls"]');
  assert.ok(await page.isVisible('#ov .mitls'), 'thẻ Lịch sử');
  await shot('21-may-in-chuyen');
  await page.click('#lvSeg [data-k="sp"]');
  await page.click('#ov [data-act="close"]'); await wait(300);
  // Tự cập nhật: ghi thẳng một dòng vào Google Sheet (không qua app) → đến 5 phút app tự tải và hiện ra
  await tab('gc'); await wait();
  const ghiThang = (id, td) => page.evaluate(([i, t]) => DemoBackend.bang('GhiChu').appendRow([i, t, '', 'TEST nội dung ghi thẳng', '', '', '', '', '2026-12-11 22:10:00', '2026-12-11 22:10:00', '', '', '', '', '']), [id, td]);
  await ghiThang('GCTEST991', 'TEST ghi thẳng vào sheet 1');
  assert.ok(!(await text('#main')).includes('TEST ghi thẳng vào sheet 1'), 'chưa tải thì chưa thấy');
  await page.evaluate(() => { S.lanCuoi = Date.now() - 5 * 60000 - 1000; S.thuCN = 0; tuCapNhatTick(); });
  await page.waitForFunction(() => document.querySelector('#main').textContent.includes('TEST ghi thẳng vào sheet 1'), null, { timeout: 10000 });
  // Đang mở một hộp: chỉ tải ngầm, đóng hộp mới vẽ lại (không mất việc đang làm)
  await ghiThang('GCTEST992', 'TEST ghi thẳng vào sheet 2');
  await page.evaluate(() => chuongMo()); await wait();
  await page.evaluate(() => { S.lanCuoi = Date.now() - 5 * 60000 - 1000; S.thuCN = 0; tuCapNhatTick(); });
  await page.waitForFunction(() => S.choVe === true, null, { timeout: 10000 });
  assert.equal(await page.locator('#ov').count(), 1, 'hộp vẫn mở');
  assert.ok(!(await text('#main')).includes('TEST ghi thẳng vào sheet 2'), 'chưa vẽ lại màn dưới');
  await page.click('#ov [data-act="close"]'); await wait(400);
  assert.ok((await text('#main')).includes('TEST ghi thẳng vào sheet 2'), 'đóng hộp thì thấy dữ liệu mới');
  ok('v1.34: chuông nhắc thiếu, Máy in chia mục, màn chuyền có chuỗi sản phẩm và 3 thẻ, tự cập nhật 5 phút không làm mất việc đang làm');

  // v1.35 Giao diện máy tính (từ 1024px): thanh bên trắng thay thanh dưới, tiêu đề lớn song ngữ, Trực tuyến + giờ cập nhật + tên,
  // Trang chủ có ảnh nền, 6 ô số liệu trắng (đỏ khi cần chú ý), Sản xuất theo ca, ghi chú trong tuần (lùi / tới), Cần bổ sung, lối tắt.
  // Điện thoại giữ nguyên.
  await page.evaluate(() => { closeSheet(); go('home'); });
  await page.setViewportSize({ width: 1440, height: 900 }); await wait(600);
  const mt = await page.evaluate(() => ({
    shell: document.querySelector('#app').classList.contains('shell'),
    tabs: getComputedStyle(document.querySelector('.tabs')).display,
    side: getComputedStyle(document.querySelector('.gd-side')).backgroundColor,
    nav: document.querySelectorAll('.gd-side .gd-nav').length,
    on: (document.querySelector('.gd-nav.on') || {}).dataset.v,
    h1: getComputedStyle(document.querySelector('header.bar h1 .vi')).fontSize,
    av: getComputedStyle(document.querySelector('#caiBtn')).display,
    kpi: document.querySelectorAll('.gd-kpis .gd-kpi').length,
    khus: getComputedStyle(document.querySelector('#main .khuos')).display,
    mtiles: document.querySelectorAll('#main .mtiles').length,
    ban: !!document.querySelector('#gdBan svg'),
    bs: chuongDS().length,
    tile: document.querySelectorAll('#gdTat .gd-tile').length,
    nhom: [...document.querySelectorAll('.gd-side .gd-nhom')].map((x) => x.className)
  }));
  assert.ok(mt.shell, 'đổi cỡ qua 1024px thì tự vẽ lại theo bố cục máy tính');
  assert.equal(mt.tabs, 'none', 'máy tính không còn thanh dưới');
  assert.equal(mt.side, 'rgb(255, 255, 255)', 'thanh bên nền trắng');
  assert.equal(mt.nav, 11); assert.equal(mt.on, 'home');
  assert.equal(mt.h1, '24px', 'tiêu đề lớn');
  assert.equal(mt.av, 'none', 'hình tròn chữ cái thay bằng ô tên + vai trò');
  assert.equal(mt.kpi, 0, 'v1.41: 4 khu thay hàng ô số liệu'); assert.equal(mt.khus, 'grid', '4 ô biểu tượng xếp một hàng'); assert.equal(mt.mtiles, 0, 'trang chủ máy tính không dùng ô màu của điện thoại');
  assert.ok(mt.ban, 'có ảnh nền'); assert.equal(mt.tile, 0, 'bỏ thẻ Lối tắt (4 khu đã có)');
  assert.deepEqual(mt.nhom.filter((c) => /k-/.test(c)), ['gd-nhom k-ct', 'gd-nhom k-sx', 'gd-nhom k-mi', 'gd-nhom k-tl'], 'thanh bên chia theo 4 khu');
  assert.match(await text('#syncOk'), /Trực tuyến/); assert.match(await text('#syncOk'), /在线/);
  assert.match(await text('#gdMe'), /Chủ app/); assert.match(await text('#gdMe'), /Người dùng · 用户/);
  assert.match(await text('#gdLuc'), /Cập nhật lúc/);
  // Ô Cần bổ sung: số bằng chuông, đỏ khi còn mục; bấm mở danh sách chuông
  assert.ok(mt.bs > 0);
  await page.click('#chuongBtn'); await wait();
  assert.match(await text('#ov'), /Cần bổ sung/); await page.click('#ov [data-act="close"]'); await wait(300);
  // Ghi chú trong tuần: một ghi chú hôm nay hiện ở "Tuần này", lùi một tuần thì không thấy, bấm "Tuần này" quay lại
  await page.evaluate(() => { const g = TODAY() + ' 08:00:00'; DemoBackend.bang('GhiChu').appendRow(['GCTEST993', 'TEST ghi chú trong tuần', '', 'TEST nội dung', '', '', '', '', g, g, '', '', '', '', '']); });
  await page.evaluate(() => { S.lanCuoi = Date.now() - 5 * 60000 - 1000; S.thuCN = 0; tuCapNhatTick(); });
  await page.waitForFunction(() => (document.querySelector('#gdTuan') || {}).textContent.includes('TEST ghi chú trong tuần'), null, { timeout: 10000 });
  assert.match(await text('#gdTuanNhan'), /Tuần này/);
  await page.click('#gdTuan [data-act="gdTuan"][data-d="-1"]'); await wait(300);
  assert.match(await text('#gdTuanNhan'), /Tuần trước/);
  assert.ok(!(await text('#gdTuan')).includes('TEST ghi chú trong tuần'));
  await page.click('#gdTuan [data-act="gdTuan"][data-d="0"]'); await wait(300);
  assert.ok((await text('#gdTuan')).includes('TEST ghi chú trong tuần'));
  await page.click('#gdTuan .gd-wr[data-id="GCTEST993"]'); await wait();
  assert.match(await text('#ov'), /TEST ghi chú trong tuần/); await page.click('#ov [data-act="close"]'); await wait(300);
  await page.mouse.move(0, 0);
  await shot('44-may-tinh-trang-chu');
  // Thanh bên: Thông số mở thẳng (không còn hàng nút con), tiêu đề là tên màn; Cài đặt không lặp danh sách "Các mục"
  await page.click('.gd-nav[data-v="may"]'); await wait();
  assert.match(await text('header.bar h1'), /Thông số/);
  assert.equal(await page.locator('#main .seg').count(), 0);
  assert.equal(await page.evaluate(() => document.querySelector('.gd-nav.on').dataset.v), 'may');
  await page.click('.gd-nav[data-v="sx"]'); await wait();
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.sxo.ca')).backgroundColor), 'rgb(255, 255, 255)', 'màn Sản xuất nền trắng');
  await page.click('#gdMe'); await wait();
  assert.match(await text('header.bar h1'), /Cài đặt/);
  assert.ok(!(await text('#main')).includes('Các mục'));
  assert.equal(await page.evaluate(() => document.querySelector('.gd-nav.on').dataset.v), 'them');
  // Về khổ điện thoại: thanh dưới, ô màu, hình tròn chữ cái như cũ
  await page.evaluate(() => go('home'));
  await page.setViewportSize({ width: 390, height: 844 }); await wait(600);
  assert.equal(await page.locator('.gd-side').count(), 0);
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.tabs')).display), 'grid');
  assert.equal(await page.locator('#main .khuos').count(), 1);
  assert.notEqual(await page.evaluate(() => getComputedStyle(document.querySelector('#caiBtn')).display), 'none');
  ok('v1.35–1.41: giao diện máy tính — thanh bên trắng chia 4 khu, tiêu đề lớn, Trực tuyến, 4 khu xếp lưới 2×2, ghi chú trong tuần, cần bổ sung; điện thoại giữ thanh dưới');

  // v1.36 Tính tốc độ (màn Chương trình, cạnh Cuộn nguyên liệu): trục do người dùng tự khai, lưu Google Sheet. Số giả.
  await page.evaluate(() => go('ct')); await wait();
  await page.click('.ctmo[data-m="tocdo"]'); await wait();
  // v1.40: chuyền có bảng chương trình → trục lấy thẳng từ sheet J4伺服配置 (6 trục TEST), không phải khai lại
  await chonCv('PL06'); await wait();
  // v1.41: chọn trục bằng danh sách có ô tìm; thẻ chi tiết của trục đang chọn; bảng tất cả trục gập ở dưới
  assert.equal(await page.locator('#vtBang .vt-it').count(), 6, 'đủ 6 trục của sheet J4伺服配置');
  assert.equal(await page.locator('#vtBang .vt-it.on').count(), 1, 'tự chọn trục đầu');
  await page.fill('#vtN', '600'); await wait(200);
  await page.fill('#vtQ', 'cam'); await wait(200);
  assert.equal(await page.locator('#vtBang .vt-it').count(), 4, 'tìm "cam" ra 4 trục Servo dao / cam');
  await page.fill('#vtQ', '轴4'); await wait(200);
  assert.equal(await page.locator('#vtBang .vt-it').count(), 1, 'tìm theo tên trục chữ Trung');
  await page.fill('#vtQ', ''); await wait(200);
  await page.click('#vtBang .vt-it >> text=T-2 TEST-轴2'); await wait(200);
  assert.match(await text('#vtBang .vt-chi'), /T-2 TEST-轴2[\s\S]*Vòng motor[\s\S]*1200[\s\S]*Vòng lô[\s\S]*150/, 'thẻ chi tiết tính đúng ở N = 600');
  // v1.43: nhập đường kính lô D → tốc độ mặt lô = π × D × vòng lô, ra mm/s và m/ph; D nhớ theo trục
  assert.match(await text('#vtMatKq'), /Nhập đường kính lô/);
  await page.fill('#vtDo', '100'); await wait(150);
  assert.match(await text('#vtMatKq'), /785,4[\s\S]*mm\/s[\s\S]*47,12[\s\S]*m\/ph/, 'π × 100 × 150 v/ph = 785,4 mm/s = 47,12 m/ph');
  await page.click('#vtBang .vt-it >> text=T-3 TEST-轴3'); await wait(200);
  assert.equal(await page.inputValue('#vtDo'), '', 'trục khác chưa có D');
  await page.click('#vtBang .vt-it >> text=T-2 TEST-轴2'); await wait(200);
  assert.equal(await page.inputValue('#vtDo'), '100', 'D nhớ theo trục');
  await page.click('#vtBang .vt-it >> text=T-4 TEST-轴4'); await wait(200);
  assert.match(await text('#vtBang .vt-chi'), /≈/);
  await page.click('#vtBang .vt-chi [data-act="vtLay"]'); await page.waitForSelector('#vtFm');
  assert.equal(await page.inputValue('#vtTen'), 'T-4 TEST-轴4');
  await page.click('#ov [data-act="close"]'); await wait();
  await page.click('#vtBang .vt-all summary'); await wait(200);
  assert.equal(await page.locator('#vtBang tr[data-act="vtLay"]').count(), 6, 'bảng tất cả trục mở ra đủ 6 dòng');
  const vtB = (ten) => page.evaluate((ten) => { const r = [...document.querySelectorAll('#vtBang tr[data-act="vtLay"]')].find((x) => x.querySelector('.vt-ten>b').textContent === ten);
    return r ? [...r.querySelectorAll('td')].map((t) => t.innerText.replace(/\s+/g, ' ').trim()) : null; }, ten);
  assert.deepEqual((await vtB('T-2 TEST-轴2')).slice(1, 4), ['—', '150', '1200'], 'trục 位置: vòng lô = N ÷ sp mỗi vòng, motor = × Z2/Z1');
  assert.match((await vtB('T-4 TEST-轴4'))[0], /L ước tính/); assert.match((await vtB('T-4 TEST-轴4'))[1], /^≈ /, 'trục 速度 chưa có L: ước tính, có dấu ≈');
  await page.click('#vtBang tr[data-act="vtLay"] >> text=T-4 TEST-轴4'); await page.waitForSelector('#vtFm');
  assert.equal(await page.inputValue('#vtTen'), 'T-4 TEST-轴4'); assert.equal(await page.inputValue('#vtFm .vt-o[data-o="l"]'), '', 'L ước tính không điền sẵn');
  assert.equal(await page.inputValue('#vtFm .vt-o[data-o="d"]'), '120');
  await page.click('#ov [data-act="close"]'); await wait();
  await page.fill('#vtN', '');
  await chonCv('PL01'); await wait();
  assert.match(await text('#vtBox'), /chưa có bảng chương trình/, 'chuyền không có bảng: báo rõ, mời Tải bảng hoặc Thêm trục');
  await page.fill('#vtN', '600'); await wait(200);   // N nhớ riêng từng chuyền
  const vtThem = async (ten, loai, o, nhan) => {
    await page.click('[data-act="vtThem"]'); await page.waitForSelector('#vtFm');
    await page.fill('#vtTen', ten);
    await page.click(`[data-act="vtLoai"][data-v="${loai}"]`);
    for (const [k, v] of Object.entries(o)) await page.fill(`#vtFm .vt-o[data-o="${k}"]`, v);
    if (nhan) await page.fill('#vtNhan', nhan);
    await page.click('[data-act="vtLuu"]'); await wait();
  };
  const vtO = (ten) => page.evaluate((ten) => { const r = [...document.querySelectorAll('#vtBang tr.vt-r')].find((x) => x.querySelector('.vt-ten>b').textContent === ten);
    if (!r) return null; const td = [...r.querySelectorAll('td')].map((t) => t.innerText.replace(/\s+/g, ' ').trim()); const cb = r.nextElementSibling;
    return { td, canh: cb && cb.classList.contains('vt-cb') ? cb.innerText.replace(/\s+/g, ' ') : '' }; }, ten);
  await vtThem('TEST-Kéo 1', 'A', { l: '200', d: '100', z1: '20', z2: '50', lRef: '199' }, 'TEST-R1');
  let vo = await vtO('TEST-Kéo 1');
  assert.deepEqual(vo.td.slice(1, 4), ['120', '382', '954,9'], 'v = N×L/1000; vòng lô = N×L/(π×D); vòng motor = vòng lô×Z2/Z1');
  assert.match(vo.td[4], /^1592 TEST-R1$/, 'lệnh = làm tròn(L×2500/(D×π)), không có dấu chấm nghìn');
  assert.match(vo.td[0], /Tử\/mẫu.*200\/20/); assert.match(vo.td[0], /Kéo.*\+0,5 %/);
  assert.equal(vo.canh, '');
  // Sửa: D quá nhỏ → lệnh bị kẹp ở 10000, vòng motor vượt 3000
  await page.click('#vtBang tr.vt-r[data-act="vtSua"]'); await page.waitForSelector('#vtFm');
  assert.equal(await page.inputValue('#vtTen'), 'TEST-Kéo 1');
  await page.fill('#vtFm .vt-o[data-o="d"]', '5'); await wait(200);
  assert.match(await text('#vtXem'), /10000/, 'xem trước tính ngay khi gõ');
  await page.click('[data-act="vtLuu"]'); await wait();
  vo = await vtO('TEST-Kéo 1');
  assert.match(vo.td[4], /^10000/); assert.match(vo.canh, /Lệnh bị kẹp ở 10000 \(tính ra 31831\)/); assert.match(vo.canh, /Vòng motor vượt 3000/);
  await vtThem('TEST-Dao 1', 'B', { z1: '10', z2: '30', p: '2' });
  vo = await vtO('TEST-Dao 1');
  assert.deepEqual(vo.td.slice(1, 5), ['—', '300', '900', '—'], 'vòng lô = N/P; vòng motor = N/P×Z2/Z1');
  await vtThem('TEST-Cuộn 1', 'C', { l: '100', d0: '400', t: '0,2', k: '5', s: '2000', can: '20', canBang: '10', tangToc: '2', moMen: '50' }, 'TEST-R3');
  vo = await vtO('TEST-Cuộn 1');
  assert.deepEqual(vo.td.slice(1, 3), ['60', '57,8']); assert.match(vo.td[4], /^913,6 TEST-R3$/, 'lệnh = làm tròn(v×K/D) + bù');
  assert.match(vo.td[0], /D 330,3 mm/); assert.match(vo.td[0], /Cơ bản.*908.*bù.*\+5,6/); assert.match(vo.td[0], /Mô-men nối cuộn.*32,5/);
  await vtThem('TEST-Lô 1', 'D', { l: '100', d: '50', can: '-20', canBang: '0' });
  vo = await vtO('TEST-Lô 1');
  assert.match(vo.td[4], /^1591$/, 'lệnh = làm tròn(L/4/(π×D)×10000) + phần nguyên((cần − cân bằng)/15)');
  await vtThem('TEST-Cuộn 2', 'C', { l: '100', d0: '200', t: '1', k: '50', s: '100000' });
  vo = await vtO('TEST-Cuộn 2');
  assert.match(vo.canh, /Lệnh chạm 4000/); assert.match(vo.canh, /D = 75: hết cuộn/);
  // Lưu ở Google Sheet: trang TocDoTruc, ô nhập theo đúng kiểu; N nhớ trên máy cho cả tab Tốc độ của Tỉ lệ truyền động
  const vtSh = await page.evaluate(() => DemoBackend.bang('TocDoTruc').data.slice(1).filter((r) => r[0]).map((r) => [r[2], r[3], r[4], r[5]]));
  assert.equal(vtSh.length, 5);
  assert.deepEqual(vtSh.find((r) => r[0] === 'TEST-Kéo 1'), ['TEST-Kéo 1', 'A', JSON.stringify({ l: '200', d: '5', z1: '20', z2: '50', lRef: '199' }), 'TEST-R1']);
  assert.equal(await page.evaluate(() => tdS(chuyenChon())), 600);
  await page.setViewportSize({ width: 1440, height: 900 }); await wait(600);
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('#vtBang td.vt-c6')).display), 'table-cell', 'màn rộng: cảnh báo thành cột');
  await page.mouse.move(0, 0); await shot('45-tinh-toc-do');
  await page.setViewportSize({ width: 390, height: 844 }); await wait(600);
  // Xoá: chỉ đánh dấu ở Sheet, bảng bỏ dòng
  await page.click('#vtBang tr.vt-r[data-id] >> nth=1'); await page.waitForSelector('#vtFm');
  const vtTen = await page.inputValue('#vtTen');
  await page.click('[data-act="vtXoa"]'); await wait();
  assert.equal(await vtO(vtTen), null);
  assert.equal(await page.evaluate(() => DemoBackend.bang('TocDoTruc').data.slice(1).filter((r) => r[0] && r[9] === 1).length), 1);
  ok('v1.36: Tính tốc độ — tự khai trục A/B/C/D, v · vòng lô · vòng motor · lệnh, cảnh báo kẹp / vượt tối đa / chạm 4000 / hết cuộn, lưu Google Sheet');

  // v1.37 Ghi chú ra Excel: nút trên màn Ghi chú xuất đúng danh sách đang lọc (tất cả / Sửa PLC-HMI / một thẻ), có link ảnh Drive
  // Thêm tại chỗ một ghi chú sửa PLC có 2 ảnh và ký tự đặc biệt (chỉ trong app, không ghi máy chủ) để kiểm cột Loại, link ảnh, ô lọc Sửa PLC/HMI
  await page.evaluate(() => { const g = TODAY() + ' 09:00:00', cv = (dsCPLC()[0] || {}).id || '';
    S.data.ghiChu.push({ id: 'GCTEST994', tieuDe: 'TEST sửa PLC xuất Excel', tieuDeDich: 'TEST 修改PLC', noiDung: 'TEST & <M570> "đổi"', noiDungDich: '', the: [], anh: ['TESTANH1', 'TESTANH2'],
      maMay: '', lucTao: g, capNhat: g, loai: 'PLC', chuyen: cv });
    S.the = ''; go('gc'); }); await wait();
  const gcTai = async () => {
    const [d] = await Promise.all([page.waitForEvent('download'), page.click('#gcXuat')]);
    const x = readFileSync(await d.path()).toString('utf8');
    return { ten: d.suggestedFilename(), x, ids: [...x.matchAll(/<c r="A(\d+)"[^>]*><is><t xml:space="preserve">([^<]*)</g)].filter((m) => m[1] !== '1').map((m) => m[2]) };
  };
  const gcHien = () => page.evaluate(() => dsGCLoc().map((x) => x.id));
  let gx = await gcTai(), gHien = await gcHien();
  assert.match(gx.ten, /^Ghi-chu_\d{4}-\d{2}-\d{2}\.xlsx$/);
  assert.deepEqual(gx.ids, gHien, 'đủ mọi ghi chú, đúng thứ tự trên màn');
  assert.equal(gHien.length, await page.evaluate(() => DL().ghiChu.length));
  assert.match(await text('#gcDem'), new RegExp('^' + gHien.length + ' ghi chú'));
  for (const h of ['Tiêu đề · 标题', 'Nội dung (中文) · 中文内容', 'Link ảnh (Google Drive) · 图片链接']) assert.ok(gx.x.includes(h), 'thiếu cột ' + h);
  assert.ok(gx.x.includes('https://drive.google.com/file/d/TESTANH1/view\nhttps://drive.google.com/file/d/TESTANH2/view'), 'mỗi ảnh một link, cùng một ô');
  assert.ok(gx.x.includes('TEST &amp; &lt;M570&gt; &quot;đổi&quot;'), 'ký tự đặc biệt được thoát đúng XML');
  assert.ok(gx.x.includes('Sửa PLC · 改PLC'), 'cột Loại');
  assert.match(await page.textContent('.toast'), new RegExp('Đã xuất ' + gHien.length + ' ghi chú'));
  // Lọc một thẻ → chỉ ghi chú có thẻ đó, tên file ghi thẻ
  const the1 = await page.evaluate(() => { const t = {}; DL().ghiChu.forEach((x) => (x.the || []).forEach((y) => { t[y] = 1; })); return Object.keys(t).sort()[0]; });
  await page.click(`.chips [data-act="theChon"][data-t="${the1}"]`); await wait();
  gx = await gcTai(); gHien = await gcHien();
  assert.ok(gHien.length > 0 && gHien.length < (await page.evaluate(() => DL().ghiChu.length)));
  assert.deepEqual(gx.ids, gHien); assert.ok(gx.ten.startsWith('Ghi-chu_' + the1.replace(/\s+/g, '-') + '_'), gx.ten);
  // Lọc Sửa PLC / HMI: có thì xuất (tên file ghi Sua-PLC-HMI), danh sách trống thì không có nút
  await page.click('.chips [data-act="theChon"][data-t="§sua"]'); await wait();
  gx = await gcTai(); gHien = await gcHien();
  assert.match(gx.ten, /^Ghi-chu_Sua-PLC-HMI_/); assert.deepEqual(gx.ids, gHien); assert.ok(gHien.includes('GCTEST994'));
  assert.ok(gHien.length < (await page.evaluate(() => DL().ghiChu.length)));
  await page.evaluate(() => { S.data.ghiChu = S.data.ghiChu.filter((x) => x.id !== 'GCTEST994'); S.the = ''; render(); });
  ok('v1.37: Ghi chú xuất Excel đúng danh sách đang lọc, song ngữ, có link ảnh');

  // v1.48 Thiết bị · Mật khẩu: mật khẩu không có trong dữ liệu trên máy, bấm Hiện mới hỏi máy chủ; đối chiếu; tạo khung; lịch sử sửa → PDF
  await tab('tbct');
  assert.equal(await page.evaluate(() => S.view), 'tbct');
  // v1.50: mật khẩu luôn hiện; màn đầu là ô dây chuyền, bấm ô vào dây chuyền, ô thiết bị hiện sẵn mật khẩu
  // v1.49: xếp theo app Bảo dưỡng (Xưởng → Dây chuyền → Chuyền sản xuất / Đóng gói → Máy), dòng thiết bị gập; mở VKY06 và PLC 1
  assert.ok((await page.$$('.tbxu')).length >= 1 && (await page.$$('.tbo-cv')).length >= 2);
  await page.click('.tbo-cv[data-v="VKY06"]'); await wait();
  assert.ok(await page.$('#tb_TBTEST01.du'), 'HMI đủ mật khẩu và đã đối chiếu thì xanh');
  // v1.64: ô HMI cũng ẩn sẵn mật khẩu
  assert.doesNotMatch(await text('#tb_TBTEST01'), /TEST-hmi/, 'ô HMI ẩn sẵn mật khẩu');
  await page.click('#tb_TBTEST01 [data-act="tbMkHien"]'); await wait();
  assert.match(await text('#tb_TBTEST01'), /TEST-hmi/);
  // v1.63: ô PLC ẩn sẵn mật khẩu, bấm khung mật khẩu thì hiện, bấm lại thì ẩn; bấm phần khác của ô vẫn mở chi tiết
  assert.doesNotMatch(await text('#tb_TBTEST02'), /TEST-doc|TEST-ghi/);
  assert.match(await text('#tb_TBTEST02'), /••••••/);
  await page.click('#tb_TBTEST02 [data-act="tbMkHien"]'); await wait();
  assert.match(await text('#tb_TBTEST02'), /TEST-doc/); assert.match(await text('#tb_TBTEST02'), /TEST-ghi/);
  assert.equal(await page.$('#ov .tbct-ct'), null, 'bấm khung mật khẩu không mở bảng chi tiết');
  await page.click('#tb_TBTEST02 [data-act="tbMkHien"]'); await wait();
  assert.doesNotMatch(await text('#tb_TBTEST02'), /TEST-doc/);
  await page.click('#tb_TBTEST02 .tbo-t'); await wait();
  await page.click('#ov [data-act="tbKiem"][data-k="Ghi"][data-v="dung"]'); await wait(700);
  await page.click('#ov [data-act="close"]'); await wait();
  assert.equal(await page.evaluate(() => tbCua('TBTEST02').kiemGhi), 'dung');
  await page.click('#tbThem'); await wait();
  await page.fill('#tbMay', 'VKY23 · Thân dây chuyền VKY23'); await page.click('#tbLoai [data-v="HMI"]');
  assert.equal(await page.inputValue('#tbTen'), 'HMI');
  await page.fill('#tbMkDoc', 'TEST-moi'); await page.click('#tbKDoc [data-v="dung"]');
  await page.click('#tbLuu'); await wait(900);
  assert.equal(await page.evaluate(() => { const x = S.data.thietBi.find((y) => y.maMay === 'VKY23' && y.loai === 'HMI'); return x && x.coMkDoc + x.kiemDoc + (x.mkDoc === undefined); }), '1dungtrue');
  await page.click('[data-act="tbTab"][data-v="thieu"]'); await wait(900);
  await page.click('#tbBox [data-act="tbKhung"]'); await wait(1200);
  assert.ok((await page.$$('#tbKBox input[data-m]')).length >= 2);
  await page.click('#tbKTao'); await wait(1200);
  await page.click('[data-act="tbTab"][data-v="ls"]'); await wait();
  await page.click('#tbBox [data-act="tbSuaForm"]'); await wait();
  await page.selectOption('#scTb', 'TBTEST04'); assert.equal(await page.inputValue('#scTruoc'), 'TEST-VKY23-v1');
  await page.fill('#scND', 'Ghi chú thử'); await page.fill('#scSau', 'TEST-VKY23-v2');
  await page.click('#scLuu'); await wait(900);
  assert.equal(await page.evaluate(() => tbCua('TBTEST04').banCT), 'TEST-VKY23-v2');
  const [pdf] = await Promise.all([page.waitForEvent('download'), page.click('#tbPdf')]);
  assert.match(pdf.suggestedFilename(), /^Lich-su-sua-chuong-trinh_.*\.pdf$/);
  // v1.49: nhập thẳng file mật khẩu kiểu bảng của người dùng (fixture TEST): ô xanh lá = đúng, "/" = không đặt, mật khẩu không vào dữ liệu trên máy
  await page.click('[data-act="tbTab"][data-v="tb"]'); await wait();
  await page.click('#tbNhapBtn'); await wait();
  await page.setInputFiles('#tbFile', join(ROOT, 'tests/fixtures/TEST-mat-khau.xlsx')); await wait(1200);
  assert.match(await text('#tbNhapKq .card'), /19/);
  assert.equal(await page.isChecked('#tbNhapKq input[data-mau="92D050"]'), true);
  await page.click('#tbNhapOk'); await wait(1500);
  assert.equal(await page.evaluate(() => JSON.stringify(S.data).includes('TEST-dg1')), false);
  assert.equal(await page.evaluate(() => { const x = S.data.thietBi.find((y) => y.maMay === 'VKY06' && y.loai === 'TV'); return x.kiemDoc + x.kiemGhi + tbDu(x); }), 'khongkhongtrue');
  ok('v1.48: Thiết bị · Mật khẩu — hiện mật khẩu, đối chiếu, thêm thiết bị, tạo khung, lịch sử sửa xuất PDF');

  assert.deepEqual(errs, [], 'Có lỗi JavaScript:\n' + errs.join('\n'));
  ok('Không có lỗi JavaScript trong console');
  console.log(`\nE2E: ${step} bước đều đạt`);
} catch (e) {
  console.error('✗ Hỏng ở bước', step + 1, '\n', e);
  if (errs.length) console.error('Lỗi JS:', errs.join('\n'));
  if (SHOTS) await page.screenshot({ path: join(SHOTS, 'loi.png') }).catch(() => {});
  process.exitCode = 1;
} finally {
  await browser.close();
}
