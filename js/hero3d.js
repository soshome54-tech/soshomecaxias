// Cena 3D do topo: logo SOS Home (casa sobre placa laranja) com varredura
// térmica, anéis e cartões de serviço em órbita, partículas e paralaxe.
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

// Traço com pontas arredondadas (como stroke-linecap: round) entre dois pontos.
function stroke(a, b, radius, mat) {
  const va = new THREE.Vector3(a[0], a[1], 0), vb = new THREE.Vector3(b[0], b[1], 0);
  const len = va.distanceTo(vb);
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(radius, len, 6, 16), mat);
  m.position.copy(va).add(vb).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize());
  return m;
}

function cardTexture(title, line, accent) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 300;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 512, 300);
  grad.addColorStop(0, 'rgba(12,42,77,0.94)');
  grad.addColorStop(1, 'rgba(5,14,26,0.94)');
  g.fillStyle = grad;
  g.beginPath(); g.roundRect(4, 4, 504, 292, 34); g.fill();
  g.strokeStyle = accent; g.lineWidth = 4; g.stroke();
  g.fillStyle = accent; g.beginPath(); g.arc(58, 62, 15, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#E9F0F8'; g.font = 'bold 40px Sora, Manrope, system-ui, sans-serif'; g.fillText(title, 88, 76);
  g.fillStyle = '#A3B6C9'; g.font = '30px Manrope, system-ui, sans-serif'; g.fillText(line, 42, 150);
  g.fillStyle = 'rgba(163,182,201,0.22)'; g.beginPath(); g.roundRect(42, 190, 428, 16, 8); g.fill();
  g.fillStyle = accent; g.beginPath(); g.roundRect(42, 190, 310, 16, 8); g.fill();
  g.fillStyle = 'rgba(163,182,201,0.22)'; g.beginPath(); g.roundRect(42, 228, 250, 16, 8); g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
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

  const houseMat = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.2, roughness: 0.25, emissive: 0x222222 });
  const house = new THREE.Group();
  const S = 0.075; // coordenadas do favicon (64x64) para a cena
  const P = (x, y) => [(x - 32) * S, (31.5 - y) * S];
  const lines = [
    [P(12, 31), P(32, 15)], [P(32, 15), P(52, 31)],          // telhado
    [P(18, 28), P(18, 48)], [P(18, 48), P(46, 48)], [P(46, 48), P(46, 28)], // paredes
    [P(28, 48), P(28, 37)], [P(28, 37), P(36, 37)], [P(36, 37), P(36, 48)], // porta
  ];
  lines.forEach(([a, b]) => house.add(stroke(a, b, 0.19, houseMat)));
  house.position.z = 0.32;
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

  // Cartões de serviço em órbita
  const cards = [
    cardTexture('PMOC', 'Lei 13.589 em dia', '#4AA3E8'),
    cardTexture('Termografia', 'FLIR com laudo', '#FF6A00'),
    cardTexture('Relatório', 'Antes · durante · depois', '#1EB85A'),
    cardTexture('NR-10 · NR-35', 'Execução segura', '#FFB400'),
  ];
  const orbit = new THREE.Group();
  cards.forEach((tex, i) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.7, 1),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false }),
    );
    mesh.userData = { a: (i / cards.length) * Math.PI * 2, r: 3.45, y: i % 2 ? 0.95 : -0.85, speed: 0.17 + i * 0.015 };
    orbit.add(mesh);
  });
  scene.add(orbit);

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
    halo.material.opacity = 0.75 + Math.sin(t * 1.3) * 0.2;
    rings.forEach((m, i) => { m.rotation.z = t * (0.08 + i * 0.05) * (i % 2 ? -1 : 1); });
    orbit.children.forEach((c) => {
      const d = c.userData, a = d.a + t * d.speed;
      c.position.set(Math.cos(a) * d.r, d.y + Math.sin(t + d.a) * 0.15, Math.sin(a) * d.r * 0.55);
      c.lookAt(camera.position);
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
