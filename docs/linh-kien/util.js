// Hàm dùng chung: mã màu điện trở, định dạng số.

export const BAND_COLORS = [
  { n: 0, vi: 'Đen', zh: '黑', c: '#111111' },
  { n: 1, vi: 'Nâu', zh: '棕', c: '#7a3b12' },
  { n: 2, vi: 'Đỏ', zh: '红', c: '#d11f1f' },
  { n: 3, vi: 'Cam', zh: '橙', c: '#f07a10' },
  { n: 4, vi: 'Vàng', zh: '黄', c: '#f2d21b' },
  { n: 5, vi: 'Xanh lá', zh: '绿', c: '#1f9e3a' },
  { n: 6, vi: 'Xanh dương', zh: '蓝', c: '#1f55d1' },
  { n: 7, vi: 'Tím', zh: '紫', c: '#7a2fc0' },
  { n: 8, vi: 'Xám', zh: '灰', c: '#8a8a8a' },
  { n: 9, vi: 'Trắng', zh: '白', c: '#f4f4f4' },
];
export const MULT = [
  ...BAND_COLORS.map((b) => ({ ...b, m: Math.pow(10, b.n) })),
  { n: -1, vi: 'Vàng kim', zh: '金', c: '#c9a227', m: 0.1 },
  { n: -2, vi: 'Bạc', zh: '银', c: '#c0c0c0', m: 0.01 },
];
export const TOL = [
  { vi: 'Nâu', c: '#7a3b12', t: '±1%' },
  { vi: 'Đỏ', c: '#d11f1f', t: '±2%' },
  { vi: 'Xanh lá', c: '#1f9e3a', t: '±0,5%' },
  { vi: 'Vàng kim', c: '#c9a227', t: '±5%' },
  { vi: 'Bạc', c: '#c0c0c0', t: '±10%' },
];
export const E12 = [10, 12, 15, 18, 22, 27, 33, 39, 47, 56, 68, 82];

// "2,2kΩ 1/2W" -> 2200
export function parseOhm(s) {
  const m = String(s).replace(',', '.').match(/([\d.]+)\s*([kKmM]?)\s*Ω/);
  if (!m) return null;
  const v = parseFloat(m[1]);
  const k = m[2].toLowerCase() === 'k' ? 1e3 : m[2] === 'M' ? 1e6 : 1;
  return Math.round(v * k * 100) / 100;
}

// 4 vòng: 2 số + hệ số + sai số vàng kim
export function ohmToBands4(ohm) {
  if (!ohm || ohm < 0.1) return null;
  let exp = Math.floor(Math.log10(ohm)) - 1;
  let digits = Math.round(ohm / Math.pow(10, exp));
  if (digits >= 100) { digits = Math.round(digits / 10); exp += 1; }
  const d1 = Math.floor(digits / 10), d2 = digits % 10;
  const mult = MULT.find((m) => m.n === exp);
  if (!mult) return null;
  return [BAND_COLORS[d1].c, BAND_COLORS[d2].c, mult.c, '#c9a227'];
}

export function fmtOhm(v) {
  if (v >= 1e6) return trim(v / 1e6) + 'MΩ';
  if (v >= 1e3) return trim(v / 1e3) + 'kΩ';
  return trim(v) + 'Ω';
}
export function fmt(v, unit, digits = 2) {
  const a = Math.abs(v);
  if (unit === 'A') {
    if (a < 1) return trim(v * 1000, digits) + ' mA';
    return trim(v, digits) + ' A';
  }
  if (unit === 'W') {
    if (a < 1) return trim(v * 1000, 0) + ' mW';
    return trim(v, digits) + ' W';
  }
  return trim(v, digits) + ' ' + unit;
}
function trim(v, digits = 2) {
  return Number(v.toFixed(digits)).toString().replace('.', ',');
}

export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export function deaccent(s) {
  return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
}
