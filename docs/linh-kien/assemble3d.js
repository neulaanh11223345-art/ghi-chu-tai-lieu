// Bo mạch 3D: lắp linh kiện vào đúng chỗ, xoay đúng cực, cấp nguồn.
import * as THREE from 'three';
import { OrbitControls } from './lib/OrbitControls.js';
import { parseOhm, ohmToBands4 } from './util.js';

// Kích thước chân linh kiện trên bo (mm), hướng rot = 0 (nằm ngang theo trục x).
// pol: phía có dấu cực trên mạch in (-1 = bên trái).
const FP = {
  resistor: { w: 12, d: 3, pads: [[-5, 0], [5, 0]] },
  diode: { w: 11, d: 3, pads: [[-5, 0], [5, 0]], band: 1 },
  fuse: { w: 24, d: 7, pads: [[-10, 0], [10, 0]] },
  led: { w: 6, d: 6, pads: [[-1.27, 0], [1.27, 0]], round: 3, plus: -1, flatSide: 1 },
  ecap: { w: 8, d: 8, pads: [[-1.75, 0], [1.75, 0]], round: 4, plus: -1, stripe: 1 },
  ecapBig: { w: 13, d: 13, pads: [[-2.5, 0], [2.5, 0]], round: 6.5, plus: -1, stripe: 1 },
  ccap: { w: 5, d: 3, pads: [[-1.27, 0], [1.27, 0]] },
  to92: { w: 5, d: 4, pads: [[-1.27, 0], [0, 0], [1.27, 0]] },
  to220: { w: 10.4, d: 4.6, pads: [[-2.54, 0], [0, 0], [2.54, 0]] },
  dip4: { w: 5.1, d: 7.6, pads: [[-1.27, 3.8], [1.27, 3.8], [1.27, -3.8], [-1.27, -3.8]], notch: -1 },
  dip8: { w: 10.2, d: 7.6, pads: [[-3.81, 3.8], [-1.27, 3.8], [1.27, 3.8], [3.81, 3.8], [3.81, -3.8], [1.27, -3.8], [-1.27, -3.8], [-3.81, -3.8]], notch: -1 },
  relay: { w: 19, d: 15.5, pads: [[-7, -6], [-7, 6], [-8.5, 0], [7, -6], [7, 6]] },
  terminal2: { w: 10.2, d: 8, pads: [[-2.54, 0], [2.54, 0]] },
  terminal3: { w: 15.2, d: 8, pads: [[-5.08, 0], [0, 0], [5.08, 0]] },
  button: { w: 6, d: 6, pads: [[-3.25, -2.25], [3.25, -2.25], [-3.25, 2.25], [3.25, 2.25]] },
  bridge: { w: 18, d: 4, pads: [[-6, 0], [-2, 0], [2, 0], [6, 0]], plus: -1 },
  dip16: { w: 20.3, d: 7.6, pads: [...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => [-8.89 + i * 2.54, 3.8]), ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => [8.89 - i * 2.54, -3.8])], notch: -1 },
  pot: { w: 9.5, d: 10, pads: [[-2.54, 2.5], [0, -2.5], [2.54, 2.5]] },
  speaker: { w: 24, d: 24, pads: [[-5, 10], [5, 10]], round: 12 },
  buzzer: { w: 12, d: 12, pads: [[-3.8, 0], [3.8, 0]], round: 6, plus: -1 },
};
const fpOf = (s) => (s.model === 'ecap' && s.big ? FP.ecapBig : FP[s.model]);

// ---------- Mô hình linh kiện ----------
const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, metalness: 0.05, ...o });
const METAL = mat(0xc8c8c8, { metalness: 0.7, roughness: 0.3 });
const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
const cyl = (r1, r2, h, m, seg = 24) => new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), m);

function textMat(text, bg = '#222', fg = '#ddd', w = 256, h = 96) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.fillStyle = fg; g.font = `bold ${Math.floor(h * 0.42)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, w / 2, h / 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 });
}
function leadsDown(g, pads, h, r = 0.3) {
  pads.forEach(([x, z]) => { const l = cyl(r, r, h, METAL, 8); l.position.set(x, h / 2, z); g.add(l); });
}
function axialBody(g, len, r, color, y, bands, leadSpan) {
  const body = cyl(r, r, len, mat(color)); body.rotation.z = Math.PI / 2; body.position.y = y; g.add(body);
  (bands || []).forEach(([pos, c, wdt]) => {
    const b = cyl(r * 1.04, r * 1.04, wdt, mat(c)); b.rotation.z = Math.PI / 2; b.position.set(pos, y, 0); g.add(b);
  });
  const lead = cyl(0.3, 0.3, leadSpan, METAL, 8); lead.rotation.z = Math.PI / 2; lead.position.y = y; g.add(lead);
  [-leadSpan / 2, leadSpan / 2].forEach((x) => { const l = cyl(0.3, 0.3, y, METAL, 8); l.position.set(x, y / 2, 0); g.add(l); });
}

function buildModel(slot, onLed) {
  const g = new THREE.Group();
  const m = slot.model;
  if (m === 'resistor') {
    const ohm = parseOhm(slot.val);
    const cols = ohmToBands4(ohm) || ['#7a3b12', '#111', '#d11f1f', '#c9a227'];
    const xs = [-2.2, -1.1, 0, 2.1];
    axialBody(g, 6.3, 1.25, 0xd9c39a, 1.6, cols.map((c, i) => [xs[i], c, 0.55]), 10);
  } else if (m === 'diode') {
    const glass = slot.part === 'zener' || /4148/.test(slot.val);
    axialBody(g, 5, 1.2, glass ? 0xd04a30 : 0x1a1a1a, 1.5, [[1.9, glass ? '#111' : '#d8d8d8', 0.6]], 10);
  } else if (m === 'fuse') {
    [-10, 10].forEach((x) => { const c = box(4, 5, 5, METAL); c.position.set(x, 2.5, 0); g.add(c); });
    const glass = cyl(2.5, 2.5, 20, new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: 0.8, transparent: true, opacity: 0.45, roughness: 0.1 }));
    glass.rotation.z = Math.PI / 2; glass.position.y = 3.2; g.add(glass);
    [-9, 9].forEach((x) => { const cap = cyl(2.6, 2.6, 2.5, METAL); cap.rotation.z = Math.PI / 2; cap.position.set(x, 3.2, 0); g.add(cap); });
    const wire = cyl(0.12, 0.12, 16, METAL, 6); wire.rotation.z = Math.PI / 2; wire.position.y = 3.2; g.add(wire);
  } else if (m === 'led') {
    const color = /xanh lá/i.test(slot.val) ? 0x22dd55 : /xanh/i.test(slot.val) ? 0x3377ff : /vàng/i.test(slot.val) ? 0xffcc22 : 0xff2a2a;
    const lm = new THREE.MeshPhysicalMaterial({ color, transparent: true, opacity: 0.72, roughness: 0.15, emissive: color, emissiveIntensity: 0.05 });
    leadsDown(g, FP.led.pads, 3);
    const body = cyl(2.5, 2.5, 5.5, lm, 28); body.position.y = 3 + 2.75; g.add(body);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(2.5, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), lm); dome.position.y = 8.5; g.add(dome);
    const rim = cyl(2.9, 2.9, 0.9, lm, 28); rim.position.y = 3.45; g.add(rim);
    // phía vát (cathode) ở +x
    const flat = box(0.6, 1, 5.8, mat(0x000000, { transparent: true, opacity: 0 })); flat.position.set(2.75, 3.45, 0); g.add(flat);
    const cut = box(0.7, 1.05, 6, mat(0xffffff)); cut.position.set(2.95, 3.45, 0); cut.material = new THREE.MeshBasicMaterial({ color: 0x111111 }); g.add(cut);
    const light = new THREE.PointLight(color, 0, 30); light.position.y = 9; g.add(light);
    onLed && onLed({ mat: lm, light, color });
  } else if (m === 'ecap') {
    const r = slot.big ? 6.3 : 4, h = slot.big ? 21 : 11;
    leadsDown(g, slot.big ? FP.ecapBig.pads : FP.ecap.pads, 1.5);
    const body = cyl(r, r, h, mat(0x1f2b6b), 32); body.position.y = 1.5 + h / 2; g.add(body);
    // vạch âm ở +x
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.01, r * 1.01, h * 0.98, 16, 1, true, -0.55, 1.1), mat(0xc9ced8, { side: THREE.DoubleSide }));
    stripe.rotation.y = Math.PI / 2; stripe.position.y = 1.5 + h / 2; g.add(stripe);
    const top = cyl(r * 0.92, r * 0.92, 0.2, METAL, 32); top.position.y = 1.5 + h + 0.05; g.add(top);
  } else if (m === 'ccap') {
    const c = /varistor|RV/.test(slot.part + slot.ref) ? 0x2a5cc0 : 0xd98a2b;
    leadsDown(g, FP.ccap.pads, 2.5);
    const disc = cyl(2.6, 2.6, 1.6, mat(c), 24); disc.rotation.x = Math.PI / 2; disc.position.y = 4.8; g.add(disc);
  } else if (m === 'to92') {
    leadsDown(g, FP.to92.pads, 3);
    const half = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 4.8, 24, 1, false, 0, Math.PI), mat(0x1a1a1a));
    half.rotation.y = Math.PI / 2; half.position.y = 5.4; half.position.z = 0.3; g.add(half);
    const face = box(4.8, 4.8, 0.05, textMat(slot.val, '#1a1a1a', '#bbb')); face.position.set(0, 5.4, 0.31); g.add(face);
  } else if (m === 'to220') {
    leadsDown(g, FP.to220.pads, 4);
    const body = box(10, 9, 4.4, mat(0x1a1a1a)); body.position.set(0, 8.5, 0); g.add(body);
    const face = box(9.6, 5, 0.05, textMat(slot.val, '#1a1a1a', '#ddd')); face.position.set(0, 8.5, 2.23); g.add(face);
    const tab = box(10, 6.5, 1.3, METAL); tab.position.set(0, 16, -1.5); g.add(tab);
    const hole = cyl(1.8, 1.8, 1.4, mat(0x111111), 20); hole.rotation.x = Math.PI / 2; hole.position.set(0, 16.4, -1.5); g.add(hole);
  } else if (m === 'dip4' || m === 'dip8' || m === 'dip16') {
    const f = FP[m];
    const body = box(f.w, 3.3, 6.3, textMat(slot.val, '#1b1b1b', '#bbb', 256, 160)); body.position.y = 2.4; g.add(body);
    // khấc chân 1 ở -x
    const notch = cyl(0.9, 0.9, 0.2, mat(0x050505), 20); notch.position.set(-f.w / 2 + 0.2, 4.06, 0); g.add(notch);
    const dot = cyl(0.45, 0.45, 0.2, mat(0x777777), 16); dot.position.set(-f.w / 2 + 1.3, 4.06, 2); g.add(dot);
    f.pads.forEach(([x, z]) => { const p = box(0.5, 3, 0.3, METAL); p.position.set(x, 1.5, z * 0.95); g.add(p); });
  } else if (m === 'relay') {
    leadsDown(g, FP.relay.pads, 1);
    const body = box(19, 15, 15.5, textMat('SRD-05VDC', '#1d5fc2', '#fff', 512, 420)); body.position.y = 8.5; g.add(body);
    onLed && onLed({ relay: body });
  } else if (m === 'terminal2' || m === 'terminal3') {
    const n = m === 'terminal2' ? 2 : 3;
    const body = box(n * 5.08, 10, 8, mat(0x2e9b5a)); body.position.y = 5; g.add(body);
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 5.08;
      const s = cyl(1.6, 1.6, 0.6, METAL, 16); s.position.set(x, 10.2, -1); g.add(s);
      const slotm = box(2.6, 0.3, 0.4, mat(0x333333)); slotm.position.set(x, 10.55, -1); g.add(slotm);
      const hole = box(3.4, 3.4, 0.2, mat(0x0d3d22)); hole.position.set(x, 6, 4.05); g.add(hole);
    }
  } else if (m === 'button') {
    const b = box(6, 3.4, 6, mat(0x2a2a2a)); b.position.y = 1.9; g.add(b);
    const plate = box(5.8, 0.2, 5.8, METAL); plate.position.y = 3.7; g.add(plate);
    const k = cyl(1.75, 1.75, 1.5, mat(0x111111), 20); k.position.y = 4.4; g.add(k);
  } else if (m === 'bridge') {
    leadsDown(g, FP.bridge.pads, 2);
    const body = box(18, 15, 3.8, textMat('KBP307', '#202020', '#ccc', 320, 120)); body.position.y = 9.5; g.add(body);
    const ch = box(3, 3, 3.9, mat(0x050505)); ch.position.set(-8.6, 16.6, 0); ch.rotation.z = Math.PI / 4; g.add(ch);
    const plus = box(2.5, 2.5, 0.05, textMat('+', '#202020', '#fff', 64, 64)); plus.position.set(-6, 5, 1.93); g.add(plus);
  } else if (m === 'pot') {
    leadsDown(g, FP.pot.pads, 1);
    const b = box(9.5, 4.8, 10, mat(0x1f4fb4)); b.position.y = 1 + 2.4; g.add(b);
    const knob = cyl(2.4, 2.4, 0.6, mat(0xd7b35a, { metalness: 0.6, roughness: 0.35 }), 24); knob.position.y = 6.1; g.add(knob);
    const slotm = box(3.6, 0.3, 0.6, mat(0x3a2a10)); slotm.position.y = 6.45; slotm.rotation.y = 0.6; g.add(slotm);
    const lab = box(6, 2, 0.05, textMat(slot.val.replace('Ω', ''), '#1f4fb4', '#fff', 192, 64)); lab.position.set(0, 3.4, 5.03); g.add(lab);
  } else if (m === 'buzzer') {
    leadsDown(g, FP.buzzer.pads, 1);
    const b = cyl(6, 6, 9, mat(0x161616), 32); b.position.y = 5.5; g.add(b);
    const hole = cyl(1, 1, 0.2, mat(0x000000), 16); hole.position.y = 10.05; g.add(hole);
  } else if (m === 'speaker') {
    // loa đặt ngửa trên bo: nam châm dưới, màng loa hướng lên
    const magnet = cyl(5.5, 5.5, 4, mat(0x2b2b2b, { metalness: 0.4 }), 28); magnet.position.y = 2; g.add(magnet);
    const frame = new THREE.Mesh(new THREE.CylinderGeometry(12, 5.5, 6, 40, 1, true), mat(0x8a8f96, { metalness: 0.5, roughness: 0.4, side: THREE.DoubleSide })); frame.position.y = 7; g.add(frame);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(11.6, 0.7, 10, 48), mat(0x1a1a1a)); rim.rotation.x = Math.PI / 2; rim.position.y = 10; g.add(rim);
    const cone = new THREE.Group();
    const paper = new THREE.Mesh(new THREE.CylinderGeometry(11, 3.2, 3.5, 40, 1, true), mat(0x2a2a2a, { roughness: 0.9, side: THREE.DoubleSide })); paper.position.y = -1.75; cone.add(paper);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(3.3, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x111111, { roughness: 0.6 })); cap.position.y = -3.5; cone.add(cap);
    cone.position.y = 10.2; g.add(cone);
    // hai cọc hàn phía sau
    [-5, 5].forEach((x, i) => { const t = box(2.2, 3, 0.4, mat(0xd7b35a, { metalness: 0.6 })); t.position.set(x, 1.5, 10); g.add(t); if (!i) { const d = cyl(0.6, 0.6, 0.2, mat(0xdd2222), 12); d.position.set(x, 3.2, 10); g.add(d); } });
    const lab = box(8, 2.6, 0.05, textMat(slot.val.split(' ')[0], '#2b2b2b', '#eee', 192, 64)); lab.position.set(0, 2, 5.55); g.add(lab);
    onLed && onLed({ speaker: cone, base: cone.position.y });
  } else {
    const b = box(6, 4, 6, mat(0x888888)); b.position.y = 2; g.add(b);
  }
  return g;
}

// ---------- Mạch in (texture) ----------
function drawPCB(board, scale = 14) {
  const W = board.w * scale, H = board.h * scale;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#0f6b3b'; g.fillRect(0, 0, W, H);
  const map = Object.fromEntries(board.parts.map((s) => [s.ref, s]));
  // đường mạch đồng
  g.strokeStyle = '#2f9a5c'; g.lineWidth = 1.1 * scale; g.lineCap = 'round'; g.lineJoin = 'round';
  (board.traces || []).forEach(([a, b], i) => {
    const A = map[a], B = map[b]; if (!A || !B) return;
    g.beginPath(); g.moveTo(A.x * scale, A.y * scale);
    if (i % 2) g.lineTo(B.x * scale, A.y * scale); else g.lineTo(A.x * scale, B.y * scale);
    g.lineTo(B.x * scale, B.y * scale); g.stroke();
  });
  // lỗ bắt vít góc
  [[3, 3], [board.w - 3, 3], [3, board.h - 3], [board.w - 3, board.h - 3]].forEach(([x, y]) => {
    g.fillStyle = '#d7b35a'; g.beginPath(); g.arc(x * scale, y * scale, 1.8 * scale, 0, 7); g.fill();
    g.fillStyle = '#0a2a18'; g.beginPath(); g.arc(x * scale, y * scale, 1.1 * scale, 0, 7); g.fill();
  });
  board.parts.forEach((s) => {
    const f = fpOf(s);
    g.save(); g.translate(s.x * scale, s.y * scale); g.rotate(((s.rot || 0) * Math.PI) / 180);
    g.strokeStyle = '#f2f2f2'; g.lineWidth = 0.22 * scale; g.fillStyle = '#f2f2f2';
    if (f.round) { g.beginPath(); g.arc(0, 0, f.round * scale, 0, 7); g.stroke(); }
    else g.strokeRect((-f.w / 2) * scale, (-f.d / 2) * scale, f.w * scale, f.d * scale);
    if (f.stripe) { g.save(); g.beginPath(); g.arc(0, 0, f.round * scale, 0, 7); g.clip(); g.fillStyle = 'rgba(242,242,242,.85)'; g.fillRect(f.round * 0.45 * scale, -f.round * scale, f.round * scale, 2 * f.round * scale); g.restore(); }
    if (f.flatSide) { g.fillRect((f.round - 0.6) * scale, -f.round * 0.8 * scale, 0.6 * scale, f.round * 1.6 * scale); }
    if (f.band) g.fillRect((f.w / 2 - 2.6) * scale, (-f.d / 2) * scale, 0.9 * scale, f.d * scale);
    if (f.notch) { g.beginPath(); g.arc((-f.w / 2) * scale, 0, 0.9 * scale, -Math.PI / 2, Math.PI / 2); g.stroke(); }
    if (f.plus) { g.font = `bold ${2.6 * scale}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('+', (-f.w / 2 - 1.8) * scale, (-f.d / 2 - 0.6) * scale); }
    f.pads.forEach(([x, z], i) => {
      g.fillStyle = '#e0bd62';
      if (i === 0 && (f.notch || f.plus || s.model.startsWith('terminal'))) g.fillRect((x - 0.85) * scale, (z - 0.85) * scale, 1.7 * scale, 1.7 * scale);
      else { g.beginPath(); g.arc(x * scale, z * scale, 0.85 * scale, 0, 7); g.fill(); }
      g.fillStyle = '#222'; g.beginPath(); g.arc(x * scale, z * scale, 0.35 * scale, 0, 7); g.fill();
    });
    g.restore();
    // chữ tên linh kiện
    g.fillStyle = '#ffffff'; g.font = `bold ${2.3 * scale}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    const rot = s.rot || 0;
    const off = (rot ? f.w : f.d) / 2 + (f.round ? 1 : 2.2);
    g.fillText(s.ref, s.x * scale, (s.y - off - 0.6) * scale);
  });
  g.fillStyle = 'rgba(255,255,255,.85)'; g.font = `${2.2 * scale}px sans-serif`; g.textAlign = 'right'; g.textBaseline = 'bottom';
  g.fillText(board.zh, (board.w - 6) * scale, (board.h - 1) * scale);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

// ---------- Cảnh 3D ----------
export function mount3D(el, board, hooks) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  el.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 1, 2000);
  const span = Math.max(board.w, board.h);
  camera.position.set(0, span * 1.25, span * 1.05);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.maxPolarAngle = Math.PI * 0.48; controls.minDistance = span * 0.4; controls.maxDistance = span * 3;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 1.6));
  const dl = new THREE.DirectionalLight(0xffffff, 1.6); dl.position.set(span, span * 2, span * 0.8); scene.add(dl);

  const pcbTex = drawPCB(board);
  const side = mat(0x0b4f2b);
  const pcb = new THREE.Mesh(new THREE.BoxGeometry(board.w, 1.6, board.h), [side, side, new THREE.MeshStandardMaterial({ map: pcbTex, roughness: 0.7 }), side, side, side]);
  pcb.position.y = -0.8; scene.add(pcb);
  const ox = -board.w / 2, oz = -board.h / 2;

  const slots = board.parts.map((s) => {
    const f = fpOf(s);
    const rot = ((s.rot || 0) * Math.PI) / 180;
    const hit = new THREE.Mesh(new THREE.BoxGeometry(Math.max(f.w, 6) + 2, 2, Math.max(f.d, 6) + 2), new THREE.MeshBasicMaterial({ color: 0xffdd33, transparent: true, opacity: 0, depthWrite: false }));
    hit.position.set(s.x + ox, 1, s.y + oz); hit.rotation.y = -rot;
    scene.add(hit);
    return { spec: s, hit, rot, placed: null, flip: false, leds: [], relay: null, speaker: null };
  });

  const tweens = [];
  const tween = (dur, fn, done) => tweens.push({ t: 0, dur, fn, done });

  function place(slot, chip, animate = true) {
    const leds = []; let relay = null;
    let speaker = null;
    const obj = buildModel(slot.spec, (x) => (x.relay ? (relay = x.relay) : x.speaker ? (speaker = x) : leds.push(x)));
    slot.flip = slot.spec.polar ? !!chip.flip : false;
    const ry = -slot.rot + (slot.flip ? Math.PI : 0);
    obj.rotation.y = ry;
    obj.position.set(slot.spec.x + ox, animate ? 40 : 0, slot.spec.y + oz);
    scene.add(obj);
    slot.placed = obj; slot.leds = leds; slot.relay = relay; slot.speaker = speaker; slot.chip = chip;
    obj.userData.slot = slot;
    if (animate) tween(450, (k) => (obj.position.y = 40 * (1 - k) * (1 - k)), () => (obj.position.y = 0));
    refreshMarks();
  }
  function unplace(slot) {
    if (!slot.placed) return;
    scene.remove(slot.placed); slot.placed = null; slot.leds = []; slot.relay = null; slot.speaker = null;
    refreshMarks();
  }
  function flip(slot) {
    if (!slot.placed || !slot.spec.polar) return;
    slot.flip = !slot.flip;
    const obj = slot.placed, from = obj.rotation.y, to = from + Math.PI;
    tween(350, (k) => { obj.rotation.y = from + (to - from) * k; obj.position.y = Math.sin(k * Math.PI) * 6; }, () => { obj.position.y = 0; });
    refreshMarks();
  }
  const okSlot = (s) => s.placed && !s.flip;
  function refreshMarks() {
    slots.forEach((s) => {
      const m = s.hit.material;
      if (s.placed && s.flip) { m.color.set(0xff3333); m.opacity = 0.45; }
      else if (!s.placed && highlight && matches(highlight, s)) { m.color.set(0xffdd33); m.opacity = 0.4; }
      else m.opacity = 0;
    });
    if (powered && !allOk()) setPower(false);
    hooks.onChange && hooks.onChange(state());
  }
  const matches = (chip, s) => chip.part === s.spec.part && chip.val === s.spec.val;
  const allOk = () => slots.every(okSlot);
  const state = () => ({ placed: slots.filter((s) => s.placed).length, ok: slots.filter(okSlot).length, total: slots.length, reversed: slots.filter((s) => s.placed && s.flip).map((s) => s.spec.ref), powered });

  let highlight = null;
  function select(chip) { highlight = chip; refreshMarks(); }

  // chạm
  const ray = new THREE.Raycaster(), v2 = new THREE.Vector2();
  let down = null;
  renderer.domElement.addEventListener('pointerdown', (e) => (down = [e.clientX, e.clientY, performance.now()]));
  renderer.domElement.addEventListener('pointerup', (e) => {
    if (!down) return;
    const moved = Math.hypot(e.clientX - down[0], e.clientY - down[1]);
    down = null;
    if (moved > 8) return;
    const r = renderer.domElement.getBoundingClientRect();
    v2.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(v2, camera);
    const placedObjs = slots.filter((s) => s.placed).map((s) => s.placed);
    const hp = ray.intersectObjects(placedObjs, true)[0];
    if (hp) {
      let o = hp.object; while (o && !o.userData.slot) o = o.parent;
      if (o) return hooks.onTapPlaced && hooks.onTapPlaced(o.userData.slot);
    }
    const hs = ray.intersectObjects(slots.map((s) => s.hit))[0];
    if (hs) {
      const slot = slots.find((s) => s.hit === hs.object);
      if (!slot.placed) return hooks.onTapSlot && hooks.onTapSlot(slot);
      return hooks.onTapPlaced && hooks.onTapPlaced(slot);
    }
  });

  // nguồn
  let powered = false, blinkT = 0;
  function setPower(on) {
    powered = on;
    slots.forEach((s) => s.leds.forEach((l) => { l.mat.emissiveIntensity = on ? 2.2 : 0.05; l.light.intensity = on ? 60 : 0; }));
    slots.forEach((s) => { if (s.relay) s.relay.scale.set(1, 1, 1); if (s.speaker) s.speaker.speaker.position.y = s.speaker.base; });
    if (!on) clearWaves();
    blinkT = 0;
    if (on && board.power && board.power.relay) {
      const r = slots.find((s) => s.spec.ref === board.power.relay);
      if (r && r.relay) tween(160, (k) => r.relay.scale.set(1 - 0.03 * Math.sin(k * Math.PI), 1, 1));
    }
    hooks.onChange && hooks.onChange(state());
  }

  const ledSet = (l, on) => { l.mat.emissiveIntensity = on ? 2.2 : 0.05; l.light.intensity = on ? 60 : 0; };
  const byRef = Object.fromEntries(slots.map((s) => [s.spec.ref, s]));
  const waves = [];
  function animatePower(dt) {
    const P = board.power;
    blinkT += dt;
    if (P.chase) {
      // vòng LED chạy: mỗi bước sáng một LED theo thứ tự Q0 → Q9
      const k = Math.floor(blinkT / (hooks.chaseMs ? hooks.chaseMs() : 140)) % P.leds.length;
      P.leds.forEach((r, i) => byRef[r] && byRef[r].leds.forEach((l) => ledSet(l, i === k)));
    } else if (P.alt) {
      const k = Math.floor(blinkT / 420) % 2;
      P.leds.forEach((r, i) => byRef[r] && byRef[r].leds.forEach((l) => ledSet(l, i % 2 === k)));
    } else if (P.blink) {
      const on = Math.floor(blinkT / 450) % 2 === 0;
      P.leds.forEach((r) => byRef[r] && byRef[r].leds.forEach((l) => ledSet(l, on)));
    }
    if (P.audio && byRef[P.audio] && byRef[P.audio].speaker) {
      const sp = byRef[P.audio].speaker, s = byRef[P.audio];
      sp.speaker.position.y = sp.base + Math.sin(blinkT * 0.09) * 0.45;
      if ((blinkT % 380) < dt) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(10, 0.35, 6, 40), new THREE.MeshBasicMaterial({ color: 0x7fd4ff, transparent: true, opacity: 0.7 }));
        ring.rotation.x = Math.PI / 2; ring.position.set(s.spec.x + ox, 12, s.spec.y + oz); scene.add(ring); waves.push({ m: ring, t: 0 });
      }
    }
    for (let i = waves.length - 1; i >= 0; i--) {
      const w = waves[i]; w.t += dt; const k = w.t / 1100;
      w.m.scale.setScalar(1 + k * 1.6); w.m.position.y = 12 + k * 14; w.m.material.opacity = 0.7 * (1 - k);
      if (k >= 1) { scene.remove(w.m); waves.splice(i, 1); }
    }
  }
  function clearWaves() { waves.forEach((w) => scene.remove(w.m)); waves.length = 0; }

  function resize() {
    const w = el.clientWidth, h = el.clientHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize); ro.observe(el); resize();

  let last = performance.now(), alive = true;
  function loop(now) {
    if (!alive) return;
    const dt = now - last; last = now;
    for (let i = tweens.length - 1; i >= 0; i--) {
      const tw = tweens[i]; tw.t += dt; const k = Math.min(1, tw.t / tw.dur);
      tw.fn(k); if (k >= 1) { tweens.splice(i, 1); tw.done && tw.done(); }
    }
    if (powered && board.power) animatePower(dt);
    controls.update();
    renderer.render(scene, camera);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  return {
    slots, place, unplace, flip, select, matches, allOk, state,
    power: (on) => setPower(on),
    resetView() { camera.position.set(0, span * 1.25, span * 1.05); controls.target.set(0, 0, 0); },
    dispose() { alive = false; ro.disconnect(); controls.dispose(); renderer.dispose(); renderer.domElement.remove(); },
  };
}
