// Cena 3D do topo: logo SOS Home (casa sobre placa laranja) com varredura
// térmica, anéis e ícones 3D de serviço em órbita, partículas e paralaxe.
// Pausa fora da tela; com "menos movimento" desenha um quadro só.
import * as THREE from './vendor/three.module.min.js';

const ORANGE = 0xff6a00;
const BLUE = 0x4aa3e8;

function roundedRect(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

function gradientTexture(stops, w = 4, h = 256) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, h);
  stops.forEach(([p, col]) => gr.addColorStop(p, col));
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  return new THREE.CanvasTexture(c);
}

export function mountHero(host) {
  if (!host) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (e) {
    host.dataset.fallback = '1';
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.style.display = 'block';
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x050e1a, 0.05);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  camera.position.set(0, 0, 9);

  scene.add(new THREE.AmbientLight(0x9cc4ff, 0.45));
  const key = new THREE.PointLight(0xffa24a, 70, 30); key.position.set(3, 3, 5); scene.add(key);
  const rim = new THREE.PointLight(BLUE, 55, 30); rim.position.set(-4, -2, 3); scene.add(rim);
  const top = new THREE.DirectionalLight(0xffffff, 1.2); top.position.set(0, 5, 5); scene.add(top);

  // Logo: placa laranja arredondada + casa branca em traço grosso
  const logo = new THREE.Group();
  const tileMat = new THREE.MeshStandardMaterial({ color: ORANGE, metalness: 0.6, roughness: 0.28, emissive: 0x3a1400, emissiveIntensity: 0.7 });
  const tileGeo = new THREE.ExtrudeGeometry(roundedRect(3.2, 3.2, 0.8), { depth: 0.42, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 5, curveSegments: 16 });
  tileGeo.center();
  logo.add(new THREE.Mesh(tileGeo, tileMat));

  // Casa sólida, branca e brilhante (silhueta da logo com porta e janela redonda)
  const houseMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0.05, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08, emissive: 0x1a1a1a });
  const hs = new THREE.Shape();
  [[-1.45, 0.05], [0, 1.3], [1.45, 0.05], [1.08, 0.05], [1.08, -1.12], [0.32, -1.12], [0.32, -0.38], [-0.32, -0.38], [-0.32, -1.12], [-1.08, -1.12], [-1.08, 0.05]]
    .forEach(([x, y], i) => (i ? hs.lineTo(x, y) : hs.moveTo(x, y)));
  hs.closePath();
  const win = new THREE.Path(); win.absarc(0, 0.38, 0.2, 0, Math.PI * 2, true); hs.holes.push(win);
  const houseGeo = new THREE.ExtrudeGeometry(hs, { depth: 0.3, bevelEnabled: true, bevelThickness: 0.09, bevelSize: 0.07, bevelSegments: 6, curveSegments: 24 });
  houseGeo.center();
  const house = new THREE.Mesh(houseGeo, houseMat);
  house.scale.setScalar(0.78);
  house.position.set(0, 0.04, 0.42);
  logo.add(house);

  // Varredura térmica (lembra a termografia) passando pela placa
  const scanTex = gradientTexture([
    [0, 'rgba(255,180,0,0)'], [0.42, 'rgba(255,106,0,0.0)'], [0.5, 'rgba(255,230,120,0.95)'],
    [0.56, 'rgba(255,106,0,0.45)'], [0.75, 'rgba(220,40,80,0.12)'], [1, 'rgba(120,40,200,0)'],
  ]);
  const scan = new THREE.Mesh(
    new THREE.PlaneGeometry(3.3, 1.4),
    new THREE.MeshBasicMaterial({ map: scanTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
  );
  scan.position.z = 0.75;
  logo.add(scan);
  scene.add(logo);

  // Halo
  const haloCanvas = document.createElement('canvas'); haloCanvas.width = haloCanvas.height = 256;
  const hg = haloCanvas.getContext('2d');
  const rg = hg.createRadialGradient(128, 128, 0, 128, 128, 128);
  rg.addColorStop(0, 'rgba(255,106,0,0.55)'); rg.addColorStop(0.4, 'rgba(255,106,0,0.14)'); rg.addColorStop(1, 'rgba(255,106,0,0)');
  hg.fillStyle = rg; hg.fillRect(0, 0, 256, 256);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(haloCanvas), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  halo.scale.set(8, 8, 1); halo.position.z = -1.4;
  scene.add(halo);

  // Anéis
  const rings = [];
  [[2.7, ORANGE, 0.5], [3.3, BLUE, 0.38], [4.0, 0xffffff, 0.12]].forEach(([r, color, op], i) => {
    const mesh = new THREE.Mesh(new THREE.TorusGeometry(r, 0.012, 8, 200), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op }));
    mesh.rotation.x = Math.PI / 2.4 + i * 0.25;
    mesh.rotation.y = i * 0.6;
    rings.push(mesh); scene.add(mesh);
  });

  // Ícones 3D de serviço em órbita: raio (elétrica), gota (hidráulica), floco (climatização), engrenagem (manutenção)
  const icon = (color, emissive) => new THREE.MeshPhysicalMaterial({ color, metalness: 0.35, roughness: 0.2, clearcoat: 1, emissive, emissiveIntensity: 0.55 });
  const ext = (shape, depth = 0.16) => { const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.035, bevelSegments: 4, curveSegments: 20 }); g.center(); return g; };
  const bolt = new THREE.Shape();
  [[0.12, 0.55], [-0.28, -0.04], [0.0, -0.04], [-0.12, -0.55], [0.3, 0.08], [0.02, 0.08]].forEach(([x, y], i) => (i ? bolt.lineTo(x, y) : bolt.moveTo(x, y)));
  const dropPts = [];
  for (let i = 0; i <= 24; i++) { const t = i / 24, a = t * Math.PI; dropPts.push(new THREE.Vector2(Math.sin(a) * 0.32 * Math.pow(1 - t * 0.55, 1.6) + 0.0001, 0.42 - t * 0.85 + Math.pow(t, 3) * 0.12)); }
  const gear = new THREE.Shape();
  for (let i = 0; i < 16; i++) { const r = i % 2 ? 0.34 : 0.46, a0 = (i / 16) * Math.PI * 2, a1 = ((i + 1) / 16) * Math.PI * 2; if (!i) gear.moveTo(Math.cos(a0) * r, Math.sin(a0) * r); gear.lineTo(Math.cos(a0) * r, Math.sin(a0) * r); gear.lineTo(Math.cos(a1) * r, Math.sin(a1) * r); }
  const gh = new THREE.Path(); gh.absarc(0, 0, 0.15, 0, Math.PI * 2, true); gear.holes.push(gh);
  const snow = new THREE.Group();
  const snowMat = icon(0x9fe3ff, 0x0b4a6b);
  for (let k = 0; k < 3; k++) {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.86, 4, 10), snowMat); arm.rotation.z = (k * Math.PI) / 3; snow.add(arm);
    [-1, 1].forEach((sg) => [0.28].forEach((d) => {
      [-1, 1].forEach((side) => {
        const tw = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.16, 4, 8), snowMat);
        const ang = (k * Math.PI) / 3 + Math.PI / 2;
        tw.position.set(Math.cos(ang) * d * sg, Math.sin(ang) * d * sg, 0);
        tw.rotation.z = (k * Math.PI) / 3 + side * 0.7;
        tw.position.x += Math.cos(ang + side * 0.7) * 0.02;
        snow.add(tw);
      });
    }));
  }
  const icons = [
    new THREE.Mesh(ext(bolt), icon(0xffd23a, 0x8a5200)),
    new THREE.Mesh(new THREE.LatheGeometry(dropPts, 40), icon(0x6cc0ff, 0x1a5fa8)),
    snow,
    new THREE.Mesh(ext(gear, 0.14), icon(0xff7a1a, 0x5a1d00)),
  ];
  const orbit = new THREE.Group();
  const glowTex = new THREE.CanvasTexture(haloCanvas);
  icons.forEach((m, i) => {
    const g = new THREE.Group();
    g.add(m);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.6 }));
    glow.scale.set(1.8, 1.8, 1); glow.position.z = -0.2; g.add(glow);
    g.scale.setScalar(1.45);
    g.userData = { a: (i / icons.length) * Math.PI * 2, r: 3.3, y: i % 2 ? 0.95 : -0.85, speed: 0.22, mesh: m, spin: 0.8 + i * 0.25 };
    orbit.add(g);
  });
  scene.add(orbit);

  // Ondas de sinal saindo da logo
  const waves = [0, 1, 2].map(() => {
    const w = new THREE.Mesh(new THREE.RingGeometry(0.98, 1, 96), new THREE.MeshBasicMaterial({ color: ORANGE, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    w.position.z = -0.3; scene.add(w); return w;
  });

  // Partículas
  const N = 900;
  const pos = new Float32Array(N * 3), seeds = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const r = 4 + Math.random() * 9, th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1);
    pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    pos[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th) * 0.6;
    pos[i * 3 + 2] = r * Math.cos(ph) - 3;
    seeds[i] = Math.random();
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const points = new THREE.Points(pGeo, new THREE.PointsMaterial({ color: 0xffb36b, size: 0.035, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(points);

  const resize = () => {
    const w = host.clientWidth || 1, h = host.clientHeight || 1;
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    camera.aspect = w / h;
    camera.position.z = w / h < 0.9 ? 12.5 : 9;
    camera.updateProjectionMatrix();
  };
  resize();
  new ResizeObserver(resize).observe(host);

  const target = { x: 0, y: 0 };
  window.addEventListener('pointermove', (e) => {
    const r = host.getBoundingClientRect();
    target.x = ((e.clientX - r.left) / r.width - 0.5) * 2;
    target.y = ((e.clientY - r.top) / r.height - 0.5) * 2;
  }, { passive: true });

  let visible = true;
  const clock = new THREE.Clock();
  const render = () => {
    const t = clock.getElapsedTime();
    logo.rotation.y = Math.sin(t * 0.5) * 0.55 + target.x * 0.35;
    logo.rotation.x = Math.sin(t * 0.35) * 0.12 - target.y * 0.2;
    logo.position.y = Math.sin(t * 0.9) * 0.12;
    scan.position.y = Math.sin(t * 0.9) * 1.25;
    scan.material.opacity = 0.65 + Math.sin(t * 2.2) * 0.25;
    waves.forEach((w, i) => { const p = ((t * 0.35 + i / 3) % 1); w.scale.setScalar(1.7 + p * 2.1); w.material.opacity = (1 - p) * 0.38; w.position.y = logo.position.y; });
    logo.rotation.z = Math.sin(t * 0.7) * 0.05;
    halo.material.opacity = 0.75 + Math.sin(t * 1.3) * 0.2;
    rings.forEach((m, i) => { m.rotation.z = t * (0.08 + i * 0.05) * (i % 2 ? -1 : 1); });
    orbit.children.forEach((c) => {
      const d = c.userData, a = d.a + t * d.speed;
      c.position.set(Math.cos(a) * d.r, d.y + Math.sin(t * 1.4 + d.a) * 0.25, Math.sin(a) * d.r * 0.55);
      d.mesh.rotation.y = Math.sin(t * d.spin) * 0.8;
      d.mesh.rotation.z = Math.sin(t * 0.9 + d.a) * 0.25;
      d.mesh.rotation.x = Math.sin(t + d.a) * 0.4;
    });
    points.rotation.y = t * 0.02;
    const arr = pGeo.attributes.position.array;
    for (let i = 0; i < N; i++) arr[i * 3 + 1] += Math.sin(t * 0.6 + seeds[i] * 10) * 0.0012;
    pGeo.attributes.position.needsUpdate = true;
    camera.position.x += (target.x * 0.6 - camera.position.x) * 0.04;
    camera.position.y += (-target.y * 0.4 - camera.position.y) * 0.04;
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
  };
  if (reduced) { render(); return; }
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(host);
  const loop = () => { requestAnimationFrame(loop); if (visible && !document.hidden) render(); };
  loop();
}

mountHero(document.getElementById('hero3d'));
