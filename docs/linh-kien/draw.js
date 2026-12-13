// Vẽ ký hiệu mạch (chuẩn IEC, dùng ở VN/TQ) và sơ đồ chân bằng SVG.

const S = (vb, inner) =>
  `<svg viewBox="${vb}" xmlns="http://www.w3.org/2000/svg" class="draw" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
const T = (x, y, s, size = 13, anchor = 'middle', extra = '') =>
  `<text x="${x}" y="${y}" font-size="${size}" text-anchor="${anchor}" fill="currentColor" stroke="none" ${extra}>${s}</text>`;
const arrowHead = (x1, y1, x2, y2, len = 10, fill = true) => {
  const a = Math.atan2(y2 - y1, x2 - x1);
  const p1 = [x2 - len * Math.cos(a - 0.45), y2 - len * Math.sin(a - 0.45)];
  const p2 = [x2 - len * Math.cos(a + 0.45), y2 - len * Math.sin(a + 0.45)];
  return `<path d="M${x2},${y2} L${p1} L${p2} Z" ${fill ? 'fill="currentColor"' : ''}/>`;
};
const diodeH = (x, y, w = 30, h = 36) =>
  `<path d="M${x},${y - h / 2} L${x},${y + h / 2} L${x + w},${y} Z"/><line x1="${x + w}" y1="${y - h / 2}" x2="${x + w}" y2="${y + h / 2}"/>`;

// diode nhỏ nằm trên đoạn (x1,y1)->(x2,y2), mũi tên chỉ về (x2,y2)
const diodeOn = (x1, y1, x2, y2, size = 10) => {
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
  const a = Math.atan2(y2 - y1, x2 - x1);
  const c = Math.cos(a), s = Math.sin(a);
  const P = (u, v) => `${(mx + u * c - v * s).toFixed(1)},${(my + u * s + v * c).toFixed(1)}`;
  return `<path d="M${P(-size, -size)} L${P(-size, size)} L${P(size, 0)} Z" fill="currentColor"/><line x1="${P(size, -size)}" x2="${P(size, size)}" y1="0" y2="0" style="display:none"/><path d="M${P(size, -size)} L${P(size, size)}"/>`;
};

export function symbol(type) {
  const lead = '<line x1="10" y1="35" x2="45" y2="35"/><line x1="95" y1="35" x2="130" y2="35"/>';
  switch (type) {
    case 'resistor':
      return S('0 0 140 70', lead + '<rect x="45" y="24" width="50" height="22"/>');
    case 'pot':
      return S('0 0 140 70', lead + '<rect x="45" y="30" width="50" height="22" transform="translate(0,-4)"/><line x1="70" y1="4" x2="70" y2="20"/>' + arrowHead(70, 4, 70, 26));
    case 'thermistor':
      return S('0 0 140 70', lead + '<rect x="45" y="24" width="50" height="22"/><path d="M38,58 L48,58 L102,12"/>' + T(116, 64, '−t°', 13));
    case 'varistor':
      return S('0 0 140 70', lead + '<rect x="45" y="24" width="50" height="22"/><path d="M38,58 L48,58 L102,12"/>' + T(114, 64, 'U', 14));
    case 'cap':
      return S('0 0 140 70', '<line x1="10" y1="35" x2="64" y2="35"/><line x1="76" y1="35" x2="130" y2="35"/><line x1="64" y1="12" x2="64" y2="58"/><line x1="76" y1="12" x2="76" y2="58"/>');
    case 'ecap':
      return S('0 0 140 70', '<line x1="10" y1="35" x2="64" y2="35"/><line x1="76" y1="35" x2="130" y2="35"/><line x1="64" y1="12" x2="64" y2="58"/><rect x="74" y="12" width="8" height="46" fill="currentColor"/>' + T(52, 20, '+', 18) + '<line x1="82" y1="35" x2="130" y2="35"/>');
    case 'inductor':
      return S('0 0 140 70', '<line x1="10" y1="40" x2="30" y2="40"/><path d="M30,40 a10,10 0 0 1 20,0 a10,10 0 0 1 20,0 a10,10 0 0 1 20,0 a10,10 0 0 1 20,0"/><line x1="110" y1="40" x2="130" y2="40"/>');
    case 'crystal':
      return S('0 0 140 70', '<line x1="10" y1="35" x2="50" y2="35"/><line x1="90" y1="35" x2="130" y2="35"/><line x1="50" y1="18" x2="50" y2="52"/><line x1="90" y1="18" x2="90" y2="52"/><rect x="58" y="14" width="24" height="42"/>');
    case 'fuse':
      return S('0 0 140 70', '<line x1="10" y1="35" x2="130" y2="35"/><rect x="42" y="26" width="56" height="18"/>');
    case 'diode':
      return S('0 0 140 70', '<line x1="10" y1="35" x2="55" y2="35"/><line x1="85" y1="35" x2="130" y2="35"/>' + diodeH(55, 35) + T(40, 22, 'A', 12) + T(100, 22, 'K', 12));
    case 'zener':
      return S('0 0 140 70', '<line x1="10" y1="35" x2="55" y2="35"/><line x1="85" y1="35" x2="130" y2="35"/><path d="M55,17 L55,53 L85,35 Z"/><path d="M77,13 L85,17 L85,53 L93,57"/>' + T(40, 22, 'A', 12) + T(104, 22, 'K', 12));
    case 'schottky':
      return S('0 0 140 70', '<line x1="10" y1="35" x2="55" y2="35"/><line x1="85" y1="35" x2="130" y2="35"/><path d="M55,17 L55,53 L85,35 Z"/><path d="M93,21 L93,15 L85,15 L85,55 L77,55 L77,49"/>' + T(40, 22, 'A', 12) + T(104, 66, 'K', 12));
    case 'led':
      return S('0 0 140 80', '<g transform="translate(0,10)"><line x1="10" y1="35" x2="55" y2="35"/><line x1="85" y1="35" x2="130" y2="35"/>' + diodeH(55, 35) + T(40, 22, 'A', 12) + T(100, 58, 'K', 12) +
        '<line x1="74" y1="12" x2="88" y2="-2"/>' + arrowHead(74, 12, 90, -4, 9) + '<line x1="86" y1="18" x2="100" y2="4"/>' + arrowHead(86, 18, 102, 2, 9) + '</g>');
    case 'bridge': {
      const top = [70, 15], rt = [115, 60], bot = [70, 105], lf = [25, 60];
      return S('0 0 140 120', `<path d="M${top} L${rt} L${bot} L${lf} Z" stroke-width="2"/>` +
        diodeOn(...bot, ...lf) + diodeOn(...bot, ...rt) + diodeOn(...lf, ...top) + diodeOn(...rt, ...top) +
        T(70, 10, '+', 16) + T(70, 119, '−', 16) + T(12, 64, '~', 16) + T(128, 64, '~', 16));
    }
    case 'npn':
    case 'pnp': {
      const em = type === 'npn' ? arrowHead(40, 62, 66, 80, 12) : arrowHead(66, 80, 44, 64, 12);
      return S('0 0 100 100', '<line x1="8" y1="50" x2="40" y2="50"/><line x1="40" y1="28" x2="40" y2="72" stroke-width="5"/><path d="M40,40 L68,20 L68,4"/><path d="M40,60 L68,80 L68,96"/>' + em +
        '<circle cx="54" cy="50" r="34" stroke-width="1.5"/>' + T(10, 42, 'B', 12, 'start') + T(80, 12, 'C', 12, 'start') + T(80, 96, 'E', 12, 'start'));
    }
    case 'nmos':
      return S('0 0 100 100', '<line x1="8" y1="70" x2="34" y2="70"/><line x1="34" y1="30" x2="34" y2="70"/>' +
        '<line x1="42" y1="26" x2="42" y2="38" stroke-width="4"/><line x1="42" y1="44" x2="42" y2="56" stroke-width="4"/><line x1="42" y1="62" x2="42" y2="74" stroke-width="4"/>' +
        '<path d="M42,32 L70,32 L70,4"/><path d="M42,68 L70,68 L70,96"/><path d="M42,50 L70,50 L70,68"/>' + arrowHead(66, 50, 45, 50, 10) +
        T(10, 62, 'G', 12, 'start') + T(78, 12, 'D', 12, 'start') + T(78, 96, 'S', 12, 'start'));
    case 'triac':
      return S('0 0 100 110', '<line x1="50" y1="4" x2="50" y2="30"/><line x1="50" y1="80" x2="50" y2="106"/><line x1="22" y1="30" x2="78" y2="30"/><line x1="22" y1="80" x2="78" y2="80"/>' +
        '<path d="M26,30 L50,30 L38,80 Z"/><path d="M50,80 L74,80 L62,30 Z"/><path d="M74,80 L90,98 L98,98"/>' + T(60, 12, 'T2', 12, 'start') + T(60, 104, 'T1', 12, 'start') + T(96, 92, 'G', 12, 'end'));
    case 'scr':
      return S('0 0 100 110', '<line x1="50" y1="4" x2="50" y2="34"/><line x1="50" y1="74" x2="50" y2="106"/><path d="M28,34 L72,34 L50,74 Z"/><line x1="28" y1="74" x2="72" y2="74"/><path d="M58,74 L80,94 L96,94"/>' + T(60, 14, 'A', 12, 'start') + T(60, 104, 'K', 12, 'start') + T(96, 88, 'G', 12, 'end'));
    case 'opto':
      return S('0 0 160 110', '<rect x="6" y="6" width="148" height="98" stroke-width="1.5" stroke-dasharray="5 4"/>' +
        '<line x1="20" y1="20" x2="44" y2="20"/><line x1="44" y1="20" x2="44" y2="40"/><path d="M30,40 L58,40 L44,64 Z"/><line x1="30" y1="64" x2="58" y2="64"/><line x1="44" y1="64" x2="44" y2="90"/><line x1="20" y1="90" x2="44" y2="90"/>' +
        '<line x1="66" y1="48" x2="86" y2="48"/>' + arrowHead(66, 48, 90, 48, 8) + '<line x1="66" y1="60" x2="86" y2="60"/>' + arrowHead(66, 60, 90, 60, 8) +
        '<line x1="96" y1="34" x2="96" y2="76" stroke-width="5"/><path d="M96,44 L122,24 L140,24"/><path d="M96,66 L122,86 L140,86"/>' + arrowHead(96, 66, 120, 84, 10) +
        T(14, 24, '1', 11, 'end') + T(14, 94, '2', 11, 'end') + T(146, 94, '3', 11, 'start') + T(146, 28, '4', 11, 'start'));
    case 'reg':
      return S('0 0 160 100', '<rect x="45" y="20" width="70" height="44"/><line x1="8" y1="38" x2="45" y2="38"/><line x1="115" y1="38" x2="152" y2="38"/><line x1="80" y1="64" x2="80" y2="94"/>' +
        T(80, 47, 'REG', 14) + T(10, 30, 'IN', 12, 'start') + T(150, 30, 'OUT', 12, 'end') + T(88, 90, 'GND', 12, 'start'));
    case 'ic8':
    case 'ic16': {
      const n = type === 'ic8' ? 4 : 8, h = n * 16 + 16;
      let s = `<rect x="45" y="8" width="70" height="${h}"/><path d="M72,8 a8,8 0 0 0 16,0"/>`;
      for (let i = 0; i < n; i++) {
        const y = 24 + i * 16;
        s += `<line x1="20" y1="${y}" x2="45" y2="${y}" stroke-width="2"/><line x1="115" y1="${y}" x2="140" y2="${y}" stroke-width="2"/>`;
      }
      return S(`0 0 160 ${h + 16}`, s + T(80, h / 2 + 14, 'IC', 16));
    }
    case 'relay':
      return S('0 0 180 100', '<rect x="14" y="30" width="40" height="40"/><line x1="34" y1="4" x2="34" y2="30"/><line x1="34" y1="70" x2="34" y2="96"/>' +
        '<line x1="54" y1="50" x2="104" y2="50" stroke-width="1.5" stroke-dasharray="5 4"/>' +
        '<line x1="120" y1="96" x2="120" y2="72"/><line x1="120" y1="72" x2="104" y2="34"/><path d="M152,30 L112,30"/><line x1="152" y1="30" x2="170" y2="30"/><path d="M134,64 L134,72 L170,72"/>' +
        T(124, 92, 'COM', 11, 'start') + T(166, 24, 'NC', 11, 'end') + T(166, 86, 'NO', 11, 'end') + T(34, 55, 'K', 14));
    case 'switch':
      return S('0 0 140 70', '<line x1="10" y1="50" x2="40" y2="50"/><line x1="100" y1="50" x2="130" y2="50"/><circle cx="42" cy="50" r="3" fill="currentColor"/><circle cx="98" cy="50" r="3" fill="currentColor"/><line x1="38" y1="36" x2="102" y2="36"/><line x1="70" y1="36" x2="70" y2="10"/><line x1="58" y1="10" x2="82" y2="10"/>');
    case 'buzzer':
      return S('0 0 140 80', '<path d="M40,60 L40,40 a30,30 0 0 1 60,0 L100,60 Z"/><line x1="55" y1="60" x2="55" y2="76"/><line x1="85" y1="60" x2="85" y2="76"/><line x1="20" y1="76" x2="55" y2="76"/><line x1="85" y1="76" x2="120" y2="76"/>' + T(30, 70, '+', 14));
    case 'speaker':
      return S('0 0 140 90', '<rect x="40" y="30" width="18" height="30"/><path d="M58,30 L86,10 L86,80 L58,60"/><line x1="10" y1="38" x2="40" y2="38"/><line x1="10" y1="52" x2="40" y2="52"/>' +
        '<path d="M96,32 q8,13 0,26" stroke-width="2"/><path d="M106,24 q14,21 0,42" stroke-width="2"/>' + T(20, 32, '+', 14));
    case 'transformer':
      return S('0 0 140 110', '<path d="M10,15 L40,15 a10,10 0 0 1 0,20 a10,10 0 0 1 0,20 a10,10 0 0 1 0,20 a10,10 0 0 1 0,20 L10,95"/>' +
        '<path d="M130,15 L100,15 a10,10 0 0 0 0,20 a10,10 0 0 0 0,20 a10,10 0 0 0 0,20 a10,10 0 0 0 0,20 L130,95"/><line x1="64" y1="10" x2="64" y2="100"/><line x1="76" y1="10" x2="76" y2="100"/>');
    case 'sensor':
      return S('0 0 160 100', '<rect x="20" y="20" width="70" height="60"/><path d="M90,30 L110,30 M90,50 L110,50 M90,70 L110,70"/><path d="M26,72 L42,56 L58,72" stroke-width="2"/>' +
        T(55, 44, 'NPN/PNP', 11) + T(116, 34, '+ (nâu)', 11, 'start') + T(116, 54, 'tín hiệu (đen)', 11, 'start') + T(116, 74, '0V (xanh)', 11, 'start'));
    case 'terminal':
      return S('0 0 140 70', '<circle cx="40" cy="25" r="7"/><circle cx="40" cy="50" r="7"/><line x1="47" y1="25" x2="120" y2="25"/><line x1="47" y1="50" x2="120" y2="50"/>' + T(22, 30, '1', 12) + T(22, 55, '2', 12));
    default:
      return S('0 0 140 70', '<rect x="30" y="15" width="80" height="40"/>');
  }
}

// ---------------- Sơ đồ chân ----------------
const P = (vb, inner) =>
  `<svg viewBox="${vb}" xmlns="http://www.w3.org/2000/svg" class="draw pin" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round">${inner}</svg>`;
const lbl = (x, y, s, anchor = 'middle', size = 13, cls = 'pl') => T(x, y, s, size, anchor, `class="${cls}"`);

export function pinout(pin) {
  const p = pin.pins || [];
  switch (pin.type) {
    case 'axial': {
      let s = '<line x1="20" y1="60" x2="95" y2="60" stroke-width="3" stroke="#999"/><line x1="205" y1="60" x2="280" y2="60" stroke-width="3" stroke="#999"/>';
      s += '<rect x="95" y="40" width="110" height="40" rx="14" class="body"/>';
      if (pin.bands) pin.bands.forEach((c, i) => (s += `<rect x="${110 + i * 18 + (i === 3 ? 22 : 0)}" y="40" width="9" height="40" fill="${c}" stroke="none"/>`));
      if (pin.band !== undefined) s += `<rect x="${pin.band ? 182 : 104}" y="40" width="14" height="40" fill="#ddd" stroke="none"/>`;
      s += lbl(20, 90, p[0], 'start') + lbl(280, 90, p[1], 'end');
      return P('0 0 300 110', s);
    }
    case 'radial': {
      const L = pin.longPin;
      let s = `<line x1="125" y1="110" x2="125" y2="${L === 0 ? 190 : 165}" stroke-width="3" stroke="#999"/><line x1="175" y1="110" x2="175" y2="${L === 1 ? 190 : 165}" stroke-width="3" stroke="#999"/>`;
      if (pin.flat !== undefined) {
        s += '<path d="M105,110 L105,55 a45,45 0 0 1 90,0 L195,110 Z" class="body led"/>';
        s += `<line x1="${pin.flat ? 195 : 105}" y1="60" x2="${pin.flat ? 195 : 105}" y2="110" stroke-width="5" stroke="#e33"/>` + lbl(pin.flat ? 205 : 95, 80, 'vát', pin.flat ? 'start' : 'end', 11);
      } else {
        s += '<rect x="100" y="25" width="100" height="85" rx="10" class="body"/>';
        if (pin.stripe !== undefined) {
          const sx = pin.stripe ? 172 : 100;
          s += `<rect x="${sx}" y="25" width="28" height="85" fill="#ccc" stroke="none"/>` + [45, 65, 85].map((y) => T(sx + 14, y + 5, '−', 16, 'middle', 'fill="#333"')).join('');
        }
      }
      s += lbl(118, 205, p[0], 'end') + lbl(182, 205, p[1], 'start');
      return P('0 0 300 215', s);
    }
    case 'to92': {
      let s = '<path d="M95,30 L205,30 L205,95 a55,25 0 0 1 -110,0 Z" class="body"/>';
      s += T(150, 70, 'mặt phẳng', 11, 'middle', 'class="pl" opacity=".6"');
      [115, 150, 185].forEach((x, i) => (s += `<line x1="${x}" y1="118" x2="${x}" y2="175" stroke-width="3" stroke="#999"/>` + lbl(x, 195, p[i])));
      return P('0 0 300 205', s);
    }
    case 'to220': {
      let s = '<rect x="95" y="10" width="110" height="55" rx="3" fill="#bbb" stroke="#888"/><circle cx="150" cy="36" r="12" fill="var(--bg)" stroke="#888"/>';
      s += '<rect x="95" y="62" width="110" height="80" rx="3" class="body"/>' + T(150, 108, 'mặt chữ', 11, 'middle', 'class="pl" opacity=".6"');
      [120, 150, 180].forEach((x, i) => (s += `<line x1="${x}" y1="142" x2="${x}" y2="195" stroke-width="4" stroke="#999"/>` + lbl(x, 215, p[i], 'middle', 12)));
      return P('0 0 300 225', s);
    }
    case 'dip': {
      const n = pin.n, half = n / 2, pitch = 26, h = half * pitch + 20;
      let s = `<rect x="110" y="10" width="80" height="${h}" rx="4" class="body"/><path d="M138,10 a12,12 0 0 0 24,0" fill="var(--bg)"/><circle cx="124" cy="26" r="4" fill="currentColor"/>`;
      for (let i = 0; i < half; i++) {
        const y = 10 + 20 + i * pitch;
        const L = i + 1, R = n - i;
        s += `<rect x="92" y="${y - 6}" width="18" height="12" fill="#bbb" stroke="#888"/><rect x="190" y="${y - 6}" width="18" height="12" fill="#bbb" stroke="#888"/>`;
        s += T(120, y + 4, L, 10, 'middle', 'class="pn"') + T(180, y + 4, R, 10, 'middle', 'class="pn"');
        s += lbl(86, y + 5, p[L - 1], 'end', 12) + lbl(214, y + 5, p[R - 1], 'start', 12);
      }
      return P(`0 0 300 ${h + 20}`, s);
    }
    case 'pot3': {
      let s = '<rect x="90" y="40" width="120" height="70" rx="6" class="body"/><circle cx="150" cy="75" r="22" fill="#ddd" stroke="#888"/><line x1="150" y1="56" x2="150" y2="75" stroke-width="4"/>';
      [115, 150, 185].forEach((x, i) => (s += `<line x1="${x}" y1="110" x2="${x}" y2="160" stroke-width="3" stroke="#999"/>` + lbl(x, 180, p[i], 'middle', 12)));
      return P('0 0 300 190', s);
    }
    case 'inline4': {
      let s = '<path d="M70,20 L230,20 L230,100 L85,100 L70,85 Z" class="body"/>';
      [95, 130, 170, 205].forEach((x, i) => (s += `<line x1="${x}" y1="100" x2="${x}" y2="150" stroke-width="3" stroke="#999"/>` + lbl(x, 172, p[i], 'middle', 18) + T(x, 60, p[i], 16, 'middle', 'class="pn"')));
      return P('0 0 300 185', s);
    }
    case 'relay5': {
      let s = '<rect x="40" y="20" width="220" height="140" rx="6" class="body"/>' + T(150, 100, 'nhìn từ đáy', 11, 'middle', 'class="pl" opacity=".6"');
      const pins = [[75, 55, p[0]], [75, 125, p[1]], [65, 90, p[2]], [230, 55, p[3]], [230, 125, p[4]]];
      pins.forEach(([x, y, t]) => (s += `<circle cx="${x}" cy="${y}" r="8" fill="#bbb" stroke="#888"/>` + lbl(x + (x < 150 ? 16 : -16), y + 5, t, x < 150 ? 'start' : 'end', 12)));
      return P('0 0 300 180', s);
    }
    case 'button4': {
      let s = '<rect x="100" y="40" width="100" height="100" rx="6" class="body"/><circle cx="150" cy="90" r="26" fill="#333" stroke="none"/>';
      const c = [[100, 55, '1'], [200, 55, '2'], [100, 125, '3'], [200, 125, '4']];
      c.forEach(([x, y, t]) => (s += `<line x1="${x}" y1="${y}" x2="${x < 150 ? x - 30 : x + 30}" y2="${y}" stroke-width="4" stroke="#999"/>` + lbl(x < 150 ? x - 38 : x + 38, y + 5, t, x < 150 ? 'end' : 'start')));
      s += '<line x1="70" y1="55" x2="230" y2="55" stroke="#2a8" stroke-width="2" stroke-dasharray="4 4"/><line x1="70" y1="125" x2="230" y2="125" stroke="#2a8" stroke-width="2" stroke-dasharray="4 4"/>';
      s += T(150, 170, 'nét đứt xanh: luôn nối bên trong', 11, 'middle', 'class="pl" opacity=".7"');
      return P('0 0 300 180', s);
    }
    case 'wire3': {
      let s = '<rect x="30" y="60" width="120" height="44" rx="4" class="body"/><rect x="18" y="66" width="14" height="32" fill="#e8a33b" stroke="none"/><path d="M150,82 L180,82"/>';
      const cols = ['#8B4513', '#1f6fd1', '#222'];
      [50, 82, 114].forEach((y, i) => (s += `<path d="M180,82 C200,82 200,${y} 220,${y} L240,${y}" stroke="${cols[i]}" stroke-width="5"/>` + lbl(246, y + 5, p[i], 'start', 12)));
      return P('0 0 400 160', s);
    }
    case 'trafo': {
      let s = '<rect x="90" y="30" width="120" height="110" class="body"/><line x1="150" y1="30" x2="150" y2="140" stroke-dasharray="5 5"/>';
      [[90, 60, 0], [90, 110, 1], [210, 60, 2], [210, 110, 3]].forEach(([x, y, i]) => (s += `<line x1="${x}" y1="${y}" x2="${x < 150 ? x - 30 : x + 30}" y2="${y}" stroke-width="4" stroke="#999"/>` + lbl(x < 150 ? 56 : 244, y + 5, p[i], x < 150 ? 'end' : 'start', 12)));
      return P('0 0 300 170', s);
    }
    case 'spk': {
      let s = '<circle cx="150" cy="75" r="62" class="body"/><circle cx="150" cy="75" r="44" fill="#999" stroke="#777"/><circle cx="150" cy="75" r="14" fill="#555" stroke="none"/>';
      s += '<rect x="112" y="128" width="16" height="20" fill="#d7b35a" stroke="#a88a3a"/><rect x="172" y="128" width="16" height="20" fill="#d7b35a" stroke="#a88a3a"/><circle cx="120" cy="122" r="4" fill="#e33" stroke="none"/>';
      s += lbl(120, 168, p[0]) + lbl(180, 168, p[1]) + T(150, 10, 'nhìn từ sau lưng loa', 11, 'middle', 'class="pl" opacity=".6"');
      return P('0 0 300 180', s);
    }
    case 'inline': {
      const n = pin.n || 2;
      let s = `<rect x="${150 - n * 22}" y="30" width="${n * 44}" height="70" rx="4" fill="#2e9b5a" stroke="#1d6b3c"/>`;
      for (let i = 0; i < n; i++) {
        const x = 150 - n * 22 + 22 + i * 44;
        s += `<circle cx="${x}" cy="60" r="12" fill="#ccc" stroke="#888"/><line x1="${x - 8}" y1="60" x2="${x + 8}" y2="60" stroke="#666" stroke-width="3"/>` + lbl(x, 125, p[i]);
      }
      return P('0 0 300 140', s);
    }
    default:
      return '';
  }
}
