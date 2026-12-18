import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

// ===== 設定 =====
// CodePenなど別の場所から読むときは、GLBの公開URL（https）に書き換える
const MODEL_URL = 'tower_lite.glb';
// プレビュー用：GLBをJSに埋め込んだ版があればそちらを使う（CodePenでは null にする）
const EMBED_JS = null;
const MOBILE = matchMedia('(pointer: coarse)').matches;
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
// 草の量（束の数）。遠くほど間引く。端末に合わせて半分に
const Q = MOBILE ? 0.5 : 1.0;
const GRASS_TIERS = [            // [内側半径, 外側半径, 束の数, 大きさ倍率]
  [2.0, 10, Math.round(6500 * Q), 1.0],
  [10, 22, Math.round(5000 * Q), 1.15],
  [22, 40, Math.round(3000 * Q), 1.35],
  [40, 58, Math.round(1600 * Q), 1.5],
];
const GROUND_Y = -0.2;           // 元モデルの地面の高さ
const SLAB = { x: 2.2, z0: -2.45, z1: 1.65 }; // コンクリート基礎（ここには草を生やさない）

// ===== 基本 =====
const stage = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ antialias: !MOBILE, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, MOBILE ? 1.5 : 2));
renderer.setSize(stage.clientWidth, stage.clientHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const HAZE = new THREE.Color(0xcfc4b0);   // 地平線のかすみ（夕方の暖かい白）
scene.fog = new THREE.FogExp2(HAZE, 0.0052);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.3;

const camera = new THREE.PerspectiveCamera(38, stage.clientWidth / stage.clientHeight, 0.1, 900);
// 枠の形で構図を変える。noteの埋め込みのような横長で低い枠では、櫓に寄って縦いっぱいに立たせる
const ASPECT0 = stage.clientWidth / Math.max(1, stage.clientHeight);
const WIDE = ASPECT0 > 1.9;
const HOME = WIDE
  ? { pos: new THREE.Vector3(15.2, 7.6, 19.0), target: new THREE.Vector3(0, 7.35, -0.3) }
  : { pos: new THREE.Vector3(17, 9, 21), target: new THREE.Vector3(0, 6.2, 0) };
camera.position.copy(HOME.pos);
const camQ = new URLSearchParams(location.search).get('cam');

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.copy(HOME.target);
if (camQ) { const v = camQ.split(',').map(Number); camera.position.set(v[0], v[1], v[2]); controls.target.set(v[3], v[4], v[5]); controls.autoRotate = false; }
controls.enableDamping = true;
controls.minDistance = 3;
controls.maxDistance = 40;
controls.maxPolarAngle = Math.PI * 0.495;   // 地面の下に潜らない
controls.autoRotate = !REDUCED && !camQ;
controls.autoRotateSpeed = 0.6;
controls.enablePan = true;

// ===== 登場演出：画面に入ったら、草むらから見上げた暗い構図から、夕日とともに全景へ =====
const qs = new URLSearchParams(location.search);
const INTRO = !REDUCED && !camQ && !qs.has('nointro');
const START = { pos: new THREE.Vector3(2.4, 0.25, 3.2), target: new THREE.Vector3(0, 9.5, -0.6) };
const introPath = new THREE.CatmullRomCurve3([START.pos, new THREE.Vector3(5, 3.5, 7), new THREE.Vector3(11, 7.5, 14.5), HOME.pos]);
const intro = { state: INTRO ? 'wait' : 'done', t: 0, freeze: qs.has('freeze') ? Number(qs.get('freeze')) : null };
let modelReady = false, inView = false;
if (INTRO) {
  camera.position.copy(START.pos);
  controls.target.copy(START.target);
  renderer.toneMappingExposure = 0.12;
  controls.autoRotate = false;
  controls.maxPolarAngle = Math.PI;   // 演出中だけ見上げを許す
}
function endIntro() {
  if (intro.state === 'done') return;
  intro.state = 'done';
  renderer.toneMappingExposure = 1.0;
  controls.maxPolarAngle = Math.PI * 0.495;
}
const ease = (x) => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
function stepIntro(dt) {
  if (intro.state === 'wait' && modelReady && inView) intro.state = 'run';
  if (intro.state !== 'run') return;
  intro.t = intro.freeze != null ? intro.freeze : Math.min(1, intro.t + dt / 7);
  const e = ease(intro.t);
  camera.position.copy(introPath.getPoint(e));
  controls.target.lerpVectors(START.target, HOME.target, 1 - Math.pow(1 - e, 2));
  renderer.toneMappingExposure = 0.12 + 0.88 * THREE.MathUtils.smoothstep(intro.t, 0.02, 0.5);
  if (intro.t >= 1) {
    endIntro();
    controls.autoRotate = true;
    spinBtn.setAttribute('aria-pressed', 'true');
  }
}

// ===== 光 =====
// 低い西日。櫓の長い影が草地に落ちる
const SUN_DIR = new THREE.Vector3(-0.82, 0.52, -0.1).normalize();
scene.add(new THREE.HemisphereLight(0xc9d6e8, 0x3b4a22, 0.38));
const sun = new THREE.DirectionalLight(0xffd8a6, 4.4);
sun.position.copy(SUN_DIR).multiplyScalar(60).add(new THREE.Vector3(10, 0, 1));
sun.target.position.set(10, 0, 1); scene.add(sun.target);
sun.castShadow = true;
sun.shadow.mapSize.set(MOBILE ? 2048 : 4096, MOBILE ? 2048 : 4096);
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 140 });
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.02;
scene.add(sun);

// ===== 空：地平線のかすみから天頂の青へ。西日の光輪 =====
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(800, 32, 16),
  new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uSun: { value: SUN_DIR },
      uZenith: { value: new THREE.Color(0x86a6cf) },
      uHorizon: { value: new THREE.Color(0xf0dcc0) },
      uSunCol: { value: new THREE.Color(0xffe2b8) },
    },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w; }`,
    fragmentShader: `uniform vec3 uSun, uZenith, uHorizon, uSunCol; varying vec3 vDir;
      void main(){ vec3 d = normalize(vDir); float h = max(d.y, 0.0);
        vec3 c = mix(uHorizon, uZenith, pow(h, 0.55));
        float s = max(dot(d, normalize(uSun)), 0.0);
        c += uSunCol * (pow(s, 900.0) * 2.0 + pow(s, 24.0) * 0.28 + pow(s, 4.0) * 0.12);
        gl_FragColor = vec4(c, 1.0); }`,
  })
);
sky.renderOrder = -1;
scene.add(sky);

// ===== 山並み：西に北アルプス、手前に里山。雪は谷筋に沿って筋状に =====
const RIDGE_VS = `attribute float aT; attribute float aAng; varying float vT; varying float vAng; varying float vY;
  void main(){ vT = aT; vAng = aAng; vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
const RIDGE_FS = `uniform vec3 uLow, uHigh, uHaze, uSnow; uniform float uHazeAmt, uSnowOn, uSeed, uR; varying float vT; varying float vAng; varying float vY;
  float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)) + uSeed) * 43758.5453); }
  float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
    return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
  float fbm(vec2 p){ float v=0.0,a=0.5; for(int i=0;i<5;i++){ v+=a*n(p); p*=2.03; a*=0.5; } return v; }
  void main(){
    vec3 c = mix(uLow, uHigh, vT*vT);
    // 斜面の陰影っぽい縦すじ
    float sx = vAng * uR;
    float streak = fbm(vec2(sx*0.012, vY*0.02));
    c *= 0.82 + streak*0.35;
    if (uSnowOn > 0.5) {
      float g = fbm(vec2(sx*0.006, 3.1));
      float line = 0.8 + (g - 0.5) * 0.35;               // 雪線は谷で下がり尾根で上がる
      float patchy = fbm(vec2(sx*0.035, vY*0.06));       // 筋と斑
      float snow = smoothstep(line, line + 0.05, vT + (patchy - 0.5) * 0.5) * smoothstep(95.0, 125.0, vY);
      c = mix(c, uSnow, snow * 0.9);
    }
    c = mix(c, uHaze, clamp(uHazeAmt + (1.0 - vT)*(1.0 - vT)*0.5, 0.0, 1.0));
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }`;
function ridge({ radius, base, amp, seed, low, high, snow, haze, westBias }) {
  const COLS = 900, ROWS = 6;
  const pos = [], tt = [], ang = [], idx = [];
  const west = new THREE.Vector2(SUN_DIR.x, SUN_DIR.z).normalize();
  for (let i = 0; i <= COLS; i++) {
    const a = i / COLS * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a);
    const facing = Math.max(0, dx * west.x + dz * west.y);
    const k = 1 - westBias + westBias * Math.pow(facing, 1.5);
    const n1 = fbm(dx * 3 + 5, seed, 6, dz * 3 + 5), n2 = 1 - Math.abs(fbm(dx * 11 + 2, seed + 3, 4, dz * 11 + 2) * 2 - 1);
    const n3 = 1 - Math.abs(fbm(dx * 34 + 7, seed + 6, 3, dz * 34 + 7) * 2 - 1);
    const top = base + amp * k * (0.2 + n1 * 0.8 + n2 * 0.32 + n3 * n3 * 0.16);
    for (let r = 0; r <= ROWS; r++) {
      const t = r / ROWS, y = -4 + (top + 4) * t;
      pos.push(dx * radius, y, dz * radius); tt.push(t); ang.push(a);
    }
  }
  for (let i = 0; i < COLS; i++) for (let r = 0; r < ROWS; r++) {
    const a = i * (ROWS + 1) + r, b = a + ROWS + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aT', new THREE.Float32BufferAttribute(tt, 1));
  g.setAttribute('aAng', new THREE.Float32BufferAttribute(ang, 1));
  g.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    vertexShader: RIDGE_VS, fragmentShader: RIDGE_FS, side: THREE.DoubleSide,
    uniforms: {
      uLow: { value: new THREE.Color(low) }, uHigh: { value: new THREE.Color(high) },
      uHaze: { value: HAZE }, uSnow: { value: new THREE.Color(0xeef1f5) },
      uHazeAmt: { value: haze }, uSnowOn: { value: snow ? 1 : 0 }, uSeed: { value: seed }, uR: { value: radius },
    },
  });
  return new THREE.Mesh(g, mat);
}
scene.add(ridge({ radius: 700, base: 30, amp: 95, seed: 2, low: 0x4a5668, high: 0x66748a, snow: true, haze: 0.32, westBias: 0.85 })); // 北アルプス
scene.add(ridge({ radius: 380, base: 4,  amp: 30, seed: 5, low: 0x2a3529, high: 0x3e4b3c, snow: false, haze: 0.4, westBias: 0.55 })); // 里山

// ===== 地面：大きなまだら模様（草地→刈田）＋細かいノイズ =====
function detailTexture() {
  const s = 256, c = document.createElement('canvas'); c.width = c.height = s;
  const g = c.getContext('2d');
  g.fillStyle = '#b8b8b0'; g.fillRect(0, 0, s, s);
  const rnd = mulberry(7);
  for (let i = 0; i < 3200; i++) {
    const v = 120 + rnd() * 110;
    g.fillStyle = `rgba(${v},${v},${v * 0.92},.5)`;
    g.beginPath(); g.arc(rnd() * s, rnd() * s, 0.8 + rnd() * 2.6, 0, Math.PI * 2); g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(300, 300);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}
// 場所ごとの草の色（草地の株と地面で同じ模様を使う）
const MEADOW = new THREE.Color(0x4d6a2a), LUSH = new THREE.Color(0x36531c), STRAW = new THREE.Color(0x8b7a4a), PADDY = new THREE.Color(0x857a5a), SOIL = new THREE.Color(0x6f6350), WHEAT = new THREE.Color(0x5f6e3a);
function groundColor(x, z, out) {
  const n = fbm(x * 0.06, 1, 4, z * 0.06), d = fbm(x * 0.13, 4, 3, z * 0.13);
  out.copy(MEADOW).lerp(LUSH, Math.max(0, n - 0.45) * 2.2).lerp(STRAW, Math.max(0, d - 0.58) * 1.8);
  const r = Math.hypot(x, z);
  const f = THREE.MathUtils.smoothstep(r, 34, 60);
  if (f > 0) {   // 草地の外は田畑のパッチワーク（刈田・土・麦の緑）
    const u = x * 0.94 + z * 0.34, v = -x * 0.34 + z * 0.94;
    const kind = hash(Math.floor(u / 34), Math.floor(v / 62), 21);
    const field = kind < 0.55 ? PADDY : kind < 0.8 ? SOIL : WHEAT;
    out.lerp(field, f * 0.9);
  }
  return out;
}
const groundGeo = new THREE.PlaneGeometry(1400, 1400, 200, 200).rotateX(-Math.PI / 2);
{
  const p = groundGeo.attributes.position, cols = [], c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { groundColor(p.getX(i), p.getZ(i), c); cols.push(c.r, c.g, c.b); }
  groundGeo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
}
const ground = new THREE.Mesh(groundGeo, new THREE.MeshLambertMaterial({ map: detailTexture(), vertexColors: true }));
ground.position.y = GROUND_Y;
ground.receiveShadow = true;
scene.add(ground);

// ===== 草：束ひとつの形を作り、InstancedMeshで何万回も使い回す =====
function tuftGeometry() {
  const pos = [], uv = [], col = [], idx = [];
  const base = new THREE.Color(0x2c4418), tip = new THREE.Color(0x86ad4c);
  const rnd = mulberry(3);
  const BLADES = 4, SEG = 3;
  for (let b = 0; b < BLADES; b++) {
    const ang = rnd() * Math.PI * 2;
    const ox = Math.cos(ang) * 0.05 * rnd(), oz = Math.sin(ang) * 0.05 * rnd();
    const h = 0.2 + rnd() * 0.2, w = 0.016 + rnd() * 0.01;
    const lean = 0.06 + rnd() * 0.12;
    const dx = Math.cos(ang + Math.PI / 2), dz = Math.sin(ang + Math.PI / 2);
    const lx = Math.cos(ang), lz = Math.sin(ang);
    const start = pos.length / 3;
    for (let s = 0; s <= SEG; s++) {
      const t = s / SEG, y = t * h, bend = lean * t * t, ww = w * (1 - t * 0.85);
      const cx = ox + lx * bend, cz = oz + lz * bend;
      const c = base.clone().lerp(tip, t);
      if (s < SEG) {
        pos.push(cx - dx * ww, y, cz - dz * ww, cx + dx * ww, y, cz + dz * ww);
        uv.push(0, t, 1, t); col.push(c.r, c.g, c.b, c.r, c.g, c.b);
      } else {
        pos.push(cx, y, cz); uv.push(0.5, 1); col.push(c.r, c.g, c.b);
      }
    }
    for (let s = 0; s < SEG - 1; s++) {
      const a = start + s * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const last = start + (SEG - 1) * 2;
    idx.push(last, last + 1, last + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const windUniform = { value: 0 };
const grassMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
grassMat.onBeforeCompile = (sh) => {
  sh.uniforms.uTime = windUniform;
  sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `
    #include <begin_vertex>
    vec4 ip = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    float k = uv.y * uv.y;
    float w = sin(uTime * 1.5 + ip.x * 0.31 + ip.z * 0.23) * 0.6 + sin(uTime * 2.9 + ip.x * 0.8) * 0.25;
    transformed.x += w * 0.05 * k;
    transformed.z += w * 0.03 * k;
  `);
};

function addGrass() {
  const geo = tuftGeometry();
  const total = GRASS_TIERS.reduce((n, t) => n + t[2], 0);
  const mesh = new THREE.InstancedMesh(geo, grassMat, total);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
  const rnd = mulberry(11);
  let i = 0;
  for (const [r0, r1, count, scale] of GRASS_TIERS) {
    let n = 0;
    while (n < count) {
      // 輪の中で面積あたり均等に散らす
      const r = Math.sqrt(r0 * r0 + rnd() * (r1 * r1 - r0 * r0));
      const a = rnd() * Math.PI * 2;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (Math.abs(x) < SLAB.x && z > SLAB.z0 && z < SLAB.z1) continue;
      p.set(x, GROUND_Y, z);
      e.set((rnd() - 0.5) * 0.15, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.15);
      q.setFromEuler(e);
      const sc = scale * (0.7 + rnd() * 0.7);
      s.set(sc, sc * (0.8 + rnd() * 0.5), sc);
      m.compose(p, q, s);
      mesh.setMatrixAt(i, m);
      // 地面と同じまだら模様に合わせ、株ごとにすこし揺らす
      groundColor(x, z, c);
      c.setRGB(c.r / MEADOW.r, c.g / MEADOW.g, c.b / MEADOW.b).multiplyScalar(0.9 + rnd() * 0.3);
      if (rnd() < 0.1) c.lerp(new THREE.Color(1.9, 1.35, 1.1), 0.6);   // ところどころ枯れ草
      mesh.setColorAt(i, c);
      i++; n++;
    }
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.frustumCulled = false;
  mesh.receiveShadow = !MOBILE;
  scene.add(mesh);
}
addGrass();


// ===== 里：遠くの家並みと屋敷林。シルエットだけで奥行きと縮尺を出す =====
function addVillage() {
  const rnd = mulberry(29);
  const spots = [];
  for (let k = 0; k < 26; k++) {   // 集落のかたまり
    const a = rnd() * Math.PI * 2, r = 140 + rnd() * 200;
    spots.push([Math.cos(a) * r, Math.sin(a) * r, 2 + Math.floor(rnd() * 6)]);
  }
  const houseCount = spots.reduce((n, s) => n + s[2], 0);
  const wall = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
    new THREE.MeshLambertMaterial({ color: 0x847d72 }), houseCount);
  const roofGeo = new THREE.CylinderGeometry(0.62, 0.62, 1, 3, 1).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).scale(1.25, 0.7, 1.12);
  roofGeo.translate(0, 0.2, 0);
  const roof = new THREE.InstancedMesh(roofGeo, new THREE.MeshLambertMaterial({ color: 0x2c323c }), houseCount);
  const treeGeo = new THREE.ConeGeometry(1, 1, 7).translate(0, 0.5, 0);
  const trees = new THREE.InstancedMesh(treeGeo, new THREE.MeshLambertMaterial({ color: 0x24321f }), 420);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3();
  let h = 0, t = 0;
  for (const [cx, cz, n] of spots) {
    const yaw = (rnd() < 0.5 ? 0 : Math.PI / 2) + 0.34 + (rnd() - 0.5) * 0.2;
    for (let i = 0; i < n; i++) {
      const x = cx + (rnd() - 0.5) * 40, z = cz + (rnd() - 0.5) * 40;
      const w = 7 + rnd() * 4, d = 6 + rnd() * 3, ht = 4 + rnd() * 1.8;
      q.setFromEuler(e.set(0, yaw, 0));
      wall.setMatrixAt(h, m.compose(p.set(x, GROUND_Y, z), q, sc.set(w, ht, d)));
      roof.setMatrixAt(h, m.compose(p.set(x, GROUND_Y + ht, z), q, sc.set(w, ht * 0.55, d)));
      h++;
      // 家の北と西に屋敷林
      const nt = 6 + Math.floor(rnd() * 10);
      for (let j = 0; j < nt && t < 420; j++) {
        const tx = x - 6 - rnd() * 10 + (rnd() - 0.5) * 18, tz = z - 6 - rnd() * 6 + (rnd() - 0.5) * 18;
        const th = 9 + rnd() * 10, tw = 1.6 + rnd() * 1.6;
        trees.setMatrixAt(t++, m.compose(p.set(tx, GROUND_Y, tz), q.identity(), sc.set(tw, th, tw)));
      }
    }
  }
  trees.count = t;
  for (const o of [wall, roof, trees]) { o.instanceMatrix.needsUpdate = true; o.frustumCulled = false; scene.add(o); }
}
addVillage();

// ===== 櫓本体 =====
const loader = new GLTFLoader();
let onModel = function (gltf) {
  gltf.scene.traverse((o) => {
    if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
  });
  scene.add(gltf.scene);
  modelReady = true;
  document.getElementById('loading').style.opacity = 0;
}
let embedErr = '';
let onModelError = function (err) {
  console.error(err);
  const msg = String(err && err.message || err).replace(/[<>&]/g, '');
  document.getElementById('loading').innerHTML = '<p style="font:14px sans-serif;color:#555;max-width:80%;text-align:center">モデルを読み込めませんでした<br><small>' + msg + (embedErr ? ' / ' + embedErr : '') + '</small></p>';
}
// 厳しいセキュリティ設定のページでは fetch() で画像を読めないため、
// GLTFLoaderに <img> 経由でテクスチャを読ませる（createImageBitmapを一時的に隠す）
const _cib = self.createImageBitmap;
try { self.createImageBitmap = undefined; } catch (e) {}
const restoreCIB = () => { try { self.createImageBitmap = _cib; } catch (e) {} };
const _onModel = onModel, _onErr = onModelError;
onModel = (g) => { restoreCIB(); _onModel(g); };
onModelError = (e) => { restoreCIB(); _onErr(e); };
(async () => {
  if (EMBED_JS) {
    try {
      const b64 = (await import(EMBED_JS)).default;
      const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      return loader.parse(bin.buffer, '', onModel, onModelError);
    } catch (e) { embedErr = String(e && e.message || e).replace(/[<>&]/g, ''); /* 埋め込み版がなければURLから読む */ }
  }
  loader.load(MODEL_URL, onModel, undefined, onModelError);
})();

// ===== 操作 =====
const spinBtn = document.getElementById('spin');
spinBtn.setAttribute('aria-pressed', String(controls.autoRotate));
spinBtn.onclick = () => {
  endIntro();
  controls.autoRotate = !controls.autoRotate;
  spinBtn.setAttribute('aria-pressed', String(controls.autoRotate));
};
document.getElementById('reset').onclick = () => {
  endIntro();
  camera.position.copy(HOME.pos);
  controls.target.copy(HOME.target);
  controls.update();
};
// さわったら自動回転を止める
renderer.domElement.addEventListener('pointerdown', () => {
  endIntro();
  controls.autoRotate = false;
  spinBtn.setAttribute('aria-pressed', 'false');
});

addEventListener('resize', () => {
  camera.aspect = stage.clientWidth / stage.clientHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(stage.clientWidth, stage.clientHeight);
});

// 画面外・非表示のときは描かない（note内の埋め込みで電池を食わない）
let visible = true;
document.addEventListener('visibilitychange', () => { visible = !document.hidden; });
new IntersectionObserver(([en]) => {
  visible = en.isIntersecting && !document.hidden;
  inView = en.intersectionRatio >= 0.55;
}, { threshold: [0, 0.55, 1] }).observe(stage);

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = clock.getDelta();
  if (!visible) return;
  if (!REDUCED) windUniform.value += dt;
  stepIntro(dt);
  controls.update();
  renderer.render(scene, camera);
});

// 値ノイズ（なめらかな乱数の模様）
function hash(x, y, s) { const h = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return h - Math.floor(h); }
function vnoise(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, s, oct = 4, y = 0) {
  let v = 0, amp = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { v += amp * vnoise(x * f, y * f, s); f *= 2; amp *= 0.5; }
  return v / (1 - Math.pow(0.5, oct));
}
function mulberry(a) {
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
