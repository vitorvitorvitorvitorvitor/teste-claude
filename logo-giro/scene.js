// Polished chrome version of the logo, spinning on its own vertical axis.
// Deterministic: window.renderAt(t, bg) draws the frame at time t (seconds);
// bg = null -> transparent, or a CSS colour such as '#ffffff'.
import * as THREE from 'three';
import { toCreasedNormals, mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const W = 1920, H = 1080;
export const PERIOD = 4;                         // seconds per full turn
const data = await (await fetch('logo-shapes.json')).json();
// Keep the original framing: circle diameter / frame height, as in the source image.
const FILL = (2 * data.circle.r) / data.circle.imgH;

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(W, H);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const FOV = 18, DIST = 1 / (FILL * Math.tan((FOV / 2) * Math.PI / 180));   // unit radius fills FILL of the height
const camera = new THREE.PerspectiveCamera(FOV, W / H, 0.1, 100);
camera.position.set(0, 0, DIST);

// ---------- studio environment painted on a canvas (high-contrast softboxes for chrome) ----------
function studio() {
  const w = 2048, h = 1024, c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#f2f4f7'); sky.addColorStop(0.3, '#b9bec6'); sky.addColorStop(0.46, '#6c7078');
  sky.addColorStop(0.5, '#2a2c31'); sky.addColorStop(0.54, '#5d6067'); sky.addColorStop(1, '#a9acb2');
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  const box = (x, y, bw, bh, a = 1, blur = 18) => { g.save(); g.filter = `blur(${blur}px)`; g.fillStyle = `rgba(255,255,255,${a})`; g.fillRect(x, y, bw, bh); g.restore(); };
  const dark = (x, y, bw, bh, a = 0.6, blur = 30) => { g.save(); g.filter = `blur(${blur}px)`; g.fillStyle = `rgba(20,22,26,${a})`; g.fillRect(x, y, bw, bh); g.restore(); };
  // overhead softboxes, strip lights all around (so the sweep keeps catching light) and dark flags for contrast
  box(0, 0, w, 90, 0.9, 30); box(650, 60, 750, 200, 1, 26);
  for (let i = 0; i < 8; i++) { const x = i * 256 + 90; dark(x + 70, 200, 70, 560, 0.55, 26); box(x, 230, 46, 480, 0.95, 9); }
  box(0, 488, w, 20, 0.8, 8);
  box(300, 650, 420, 110, 0.75, 24); box(1250, 680, 480, 90, 0.7, 24);
  const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const pmrem = new THREE.PMREMGenerator(renderer);
const envTex = studio();
scene.environment = pmrem.fromEquirectangular(envTex).texture;
scene.environmentIntensity = 1.0;
envTex.dispose();

// ---------- geometry ----------
const v2 = (p) => new THREE.Vector2(p[0], p[1]);
const shapes = data.shapes.map((s) => {
  const sh = new THREE.Shape(s.outer.map(v2));
  for (const h of s.holes) sh.holes.push(new THREE.Path(h.map(v2)));
  return sh;
});
const DEPTH = 0.1, BEVEL = 0.022;
let geo = new THREE.ExtrudeGeometry(shapes, {
  depth: DEPTH, bevelEnabled: true, bevelThickness: BEVEL, bevelSize: 0.008, bevelOffset: -0.008, bevelSegments: 6, curveSegments: 64,
});
geo.translate(0, 0, -DEPTH / 2);
// Caps stay perfectly flat; only the walls/bevels get smoothed (creased so sharp tips stay sharp).
function slice(g, grp) {
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'uv']) {
    const a = g.attributes[name];
    out.setAttribute(name, new THREE.BufferAttribute(a.array.slice(grp.start * a.itemSize, (grp.start + grp.count) * a.itemSize), a.itemSize));
  }
  return out;
}
const part = (m) => mergeGeometries(geo.groups.filter((g) => g.materialIndex === m).map((g) => slice(geo, g)));
const caps = part(0); caps.computeVertexNormals();               // materialIndex 0 = front/back caps
const sidesRaw = part(1); sidesRaw.deleteAttribute("uv");
const sides = mergeVertices(sidesRaw, 1e-6); sides.computeVertexNormals();   // materialIndex 1 = walls + bevels, fully smooth
const sidesFlat = sides.toNonIndexed(); sidesFlat.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(sidesFlat.attributes.position.count * 2), 2));
caps.deleteAttribute("uv"); sidesFlat.deleteAttribute("uv");
geo = mergeGeometries([caps, sidesFlat]);

const chrome = new THREE.MeshPhysicalMaterial({
  color: 0xe9ecf0, metalness: 1, roughness: 0.1, clearcoat: 0.6, clearcoatRoughness: 0.08,
});
const logo = new THREE.Mesh(geo, chrome);
const pivot = new THREE.Group(); pivot.add(logo); scene.add(pivot);

// subtle direct light so the faces never go fully dead edge-on
const key = new THREE.DirectionalLight(0xffffff, 0.6); key.position.set(2, 3, 5); scene.add(key);

window.renderAt = (t, bg = null) => {
  if (bg) { renderer.setClearColor(bg, 1); } else { renderer.setClearColor(0x000000, 0); }
  pivot.rotation.y = (t / PERIOD) * Math.PI * 2;
  renderer.render(scene, camera);
};
window.PERIOD = PERIOD;
window.sceneReady = true;
