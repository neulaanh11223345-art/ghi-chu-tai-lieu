// Ghép mã nguồn trong src/ thành các file chạy được:
//   app-v{ver}.html   — app thật (gọi máy chủ Apps Script)
//   demo-v{ver}.html  — bản xem thử (máy chủ giả chạy ngay trong trình duyệt)
//   Code.gs-v{ver}.txt — dán vào Apps Script
//   docs/             — bộ PWA để đăng lên GitHub Pages (index.html, demo.html, sw.js, manifest, icon, thư viện 3D)
// Chạy: node tools/build.mjs
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, existsSync, readdirSync, renameSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const rd = (p) => readFileSync(join(ROOT, p), 'utf8');
const wr = (p, s) => { mkdirSync(dirname(join(ROOT, p)), { recursive: true }); writeFileSync(join(ROOT, p), s); };

const cfg = JSON.parse(rd('src/config.json'));
const ver = cfg.version;
const code = rd('src/Code.gs');
const m = /var PHIEN_BAN = '([^']+)'/.exec(code);
if (!m || m[1] !== ver) throw new Error(`PHIEN_BAN trong Code.gs (${m && m[1]}) khác version trong config.json (${ver})`);

const goc = rd('src/app.html');
['/*@@CONFIG@@*/', '/*@@MAY3D@@*/'].forEach((k) => { if (!goc.includes(k)) throw new Error('src/app.html thiếu ' + k); });
// Phần dựng hình 3D để riêng một file cho dễ sửa, ghép vào app ở đây
const app = goc.replace('/*@@MAY3D@@*/', () => rd('src/may3d.js'));
const shim = rd('src/demo/gas-shim.js');
const extra = rd('src/demo/demo-extra.js');

const head = (mode, url) => `const API_URL = ${JSON.stringify(url)};\nconst MODE = ${JSON.stringify(mode)};\nconst APP_VER = ${JSON.stringify(ver)};\n`;
const live = app.replace('/*@@CONFIG@@*/', head('live', cfg.apiUrl) + 'const DemoBackend = null;');
const demoBackend = 'const DemoBackend = (function () {\n' + shim + '\n' + code + '\n' + extra + '\n})();';
// Dùng hàm thay thế để chuỗi "$&", "$1"… trong code không bị hiểu nhầm
const demo = app.replace('/*@@CONFIG@@*/', () => head('demo', '') + demoBackend);

wr(`app-v${ver}.html`, live);
wr(`demo-v${ver}.html`, demo);
wr(`Code.gs-v${ver}.txt`, code);
// Thư mục gốc chỉ giữ bản mới nhất; các bản trước chuyển vào ban-cu/ (để đối chiếu hoặc quay lại khi cần)
const banMoi = [`app-v${ver}.html`, `demo-v${ver}.html`, `Code.gs-v${ver}.txt`];
readdirSync(ROOT).filter((f) => /^(app|demo)-v[\d.]+\.html$|^Code\.gs-v[\d.]+\.txt$/.test(f) && banMoi.indexOf(f) < 0).forEach((f) => {
  mkdirSync(join(ROOT, 'ban-cu'), { recursive: true });
  renameSync(join(ROOT, f), join(ROOT, 'ban-cu', f));
});

// ----- Bộ PWA -----
wr('docs/index.html', live);
wr('docs/demo.html', demo);
wr('docs/manifest.webmanifest', JSON.stringify({
  name: 'Ghi chú & Tài liệu · 笔记与资料',
  short_name: 'Tra cứu',
  description: 'Ghi chú hiện trường, tra cứu tài liệu, bảng dây điện, tính DPI máy in · 现场笔记、资料查询、线号表、喷码计算',
  lang: 'vi',
  start_url: './',
  scope: './',
  display: 'standalone',
  orientation: 'portrait',
  background_color: '#F3F6FB',
  theme_color: '#1E3A5F',
  icons: [
    { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
  ]
}, null, 2) + '\n');
// Bộ nhớ đệm của app đổi theo nội dung trang (sửa giao diện mà không đổi số phiên bản, iPhone vẫn nhận bản mới)
wr('docs/sw.js', rd('src/sw.js').replace('@@VER@@', ver + '-' + createHash('sha1').update(live).digest('hex').slice(0, 8)));
['icons', 'lib'].filter((t) => existsSync(join(ROOT, 'src', t))).forEach((t) => {
  mkdirSync(join(ROOT, 'docs', t), { recursive: true });
  readdirSync(join(ROOT, 'src', t)).forEach((f) => copyFileSync(join(ROOT, 'src', t, f), join(ROOT, 'docs', t, f)));
});
wr('docs/.nojekyll', '');
console.log(`Đã tạo v${ver}: app ${(live.length / 1024).toFixed(0)} KB · demo ${(demo.length / 1024).toFixed(0)} KB · Code.gs ${(code.length / 1024).toFixed(0)} KB`);
