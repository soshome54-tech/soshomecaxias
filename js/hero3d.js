// Cena 3D do topo: "gêmeo digital" de um prédio monitorado pela SOS Home.
// Torre com janelas acesas, anexo técnico, condensadoras girando no telhado,
// varredura térmica (termografia) subindo e descendo, sensores enviando dados,
// etiquetas holográficas em HTML e brilho cinematográfico (bloom).
// Pausa fora da tela; com "menos movimento" desenha um quadro só.
import * as THREE from './vendor/three.module.min.js';
import { EffectComposer } from './vendor/addons/postprocessing/EffectComposer.js';
import { RenderPass } from './vendor/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from './vendor/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from './vendor/addons/postprocessing/OutputPass.js';

const ORANGE = 0xff6a00;
const BLUE = 0x4aa3e8;
const BG = 0x050e1a;

// Fachada com janelas (algumas acesas em tom quente, outras frias)
function facadeTexture(cols, rows, seed) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 1024;
  const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, 512, 1024);
  let s = seed;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const cw = 512 / cols, rh = 1024 / rows;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const r = rnd();
      g.fillStyle = r > 0.62 ? `rgba(255,${170 + rnd() * 50 | 0},${90 + rnd() * 40 | 0},${0.55 + rnd() * 0.45})`
        : r > 0.42 ? `rgba(120,190,255,${0.25 + rnd() * 0.3})` : 'rgba(40,70,110,0.18)';
      g.fillRect(x * cw + cw * 0.16, y * rh + rh * 0.2, cw * 0.68, rh * 0.58);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function gridTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 1024;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(512, 512, 0, 512, 512, 512);
  grad.addColorStop(0, 'rgba(74,163,232,0.20)'); grad.addColorStop(0.7, 'rgba(74,163,232,0.06)'); grad.addColorStop(1, 'rgba(74,163,232,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 1024, 1024);
  g.strokeStyle = 'rgba(120,190,255,0.35)'; g.lineWidth = 1.5;
  for (let i = 0; i <= 1024; i += 48) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 1024); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(1024, i); g.stroke(); }
  g.globalCompositeOperation = 'destination-in';
  const m = g.createRadialGradient(512, 512, 200, 512, 512, 512);
  m.addColorStop(0, '#000'); m.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = m; g.fillRect(0, 0, 1024, 1024);
  return new THREE.CanvasTexture(c);
}

function glowTexture(rgb) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, `rgba(${rgb},1)`); r.addColorStop(0.25, `rgba(${rgb},0.55)`); r.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

// Letreiro retroiluminado (halo-lit) da SOS Home: letras-caixa escuras com a luz
// saindo por trás e "lavando" a parede. Duas camadas: o halo (atrás) e as faces.
const SIGN_W = 2048, SIGN_H = 512;
function drawSign(g, mode) {
  g.clearRect(0, 0, SIGN_W, SIGN_H);
  g.font = '800 260px Sora, Manrope, system-ui, sans-serif';
  g.textBaseline = 'middle';
  const wS = g.measureText('SOS').width, gap = 70, wH = g.measureText('HOME').width;
  const logo = 300, total = logo + 80 + wS + gap + wH;
  let x = (SIGN_W - total) / 2; const y = 270;
  const house = () => {
    g.beginPath(); g.roundRect(x, y - logo / 2, logo, logo, 78);
    if (mode === 'halo') { g.fill(); return; }
    g.fill(); g.stroke();
    g.save(); g.strokeStyle = mode === 'face' ? '#ffb070' : '#fff'; g.lineWidth = 26; g.lineCap = 'round'; g.lineJoin = 'round';
    const cx = x + logo / 2, cy = y + 6;
    g.beginPath(); g.moveTo(cx - 92, cy - 4); g.lineTo(cx, cy - 84); g.lineTo(cx + 92, cy - 4); g.stroke();
    g.beginPath(); g.moveTo(cx - 64, cy - 22); g.lineTo(cx - 64, cy + 86); g.lineTo(cx + 64, cy + 86); g.lineTo(cx + 64, cy - 22); g.stroke();
    g.beginPath(); g.moveTo(cx - 22, cy + 86); g.lineTo(cx - 22, cy + 30); g.lineTo(cx + 22, cy + 30); g.lineTo(cx + 22, cy + 86); g.stroke();
    g.restore();
  };
  if (mode === 'halo') {
    // luz de LED refletida na parede: vários passes de desfoque, quente no centro
    [[110, 'rgba(255,90,0,0.7)'], [110, 'rgba(255,90,0,0.7)'], [50, 'rgba(255,130,30,0.9)'], [18, 'rgba(255,200,120,1)']].forEach(([blur, col]) => {
      g.shadowColor = col; g.shadowBlur = blur; g.fillStyle = col;
      house(); g.fillText('SOS', x + logo + 80, y); g.fillText('HOME', x + logo + 80 + wS + gap, y);
    });
    g.shadowBlur = 0; return;
  }
  // faces das letras: metal escuro escovado com filete de luz na borda
  const grd = g.createLinearGradient(0, y - 150, 0, y + 150);
  grd.addColorStop(0, '#24344a'); grd.addColorStop(0.5, '#0e1826'); grd.addColorStop(1, '#070d16');
  g.fillStyle = grd; g.strokeStyle = 'rgba(255,170,90,0.85)'; g.lineWidth = 5;
  house();
  g.fillText('SOS', x + logo + 80, y); g.strokeText('SOS', x + logo + 80, y);
  g.fillText('HOME', x + logo + 80 + wS + gap, y); g.strokeText('HOME', x + logo + 80 + wS + gap, y);
}
function signLayer(mode) {
  const c = document.createElement('canvas'); c.width = SIGN_W; c.height = SIGN_H;
  const g = c.getContext('2d');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const paint = () => { drawSign(g, mode); t.needsUpdate = true; };
  paint();
  if (document.fonts) document.fonts.ready.then(paint); // redesenha com a fonte da marca
  return t;
}

// Faixa com o nome girando em volta da base
function bandTexture() {
  const c = document.createElement('canvas'); c.width = 4096; c.height = 128;
  const g = c.getContext('2d');
  g.font = '800 64px Sora, Manrope, system-ui, sans-serif'; g.textBaseline = 'middle';
  const txt = 'SOS HOME  •  MANUTENÇÃO PREDIAL  •  FACILITIES  •  CAXIAS DO SUL  •  ';
  let x = 0;
  while (x < 4096) { g.fillStyle = 'rgba(255,138,30,0.95)'; g.fillText(txt, x, 66); x += g.measureText(txt).width; }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}

// Termografia: injeta no material uma faixa térmica que segue uScan (altura no mundo)
function thermal(mat, uniforms) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uScan = uniforms.uScan;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\nuniform float uScan;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float dScan = vWPos.y - uScan;
        float band = exp(-dScan * dScan * 22.0);
        float below = smoothstep(0.0, -1.6, dScan) * smoothstep(-3.2, -1.2, dScan);
        vec3 hot = mix(vec3(1.0, 0.18, 0.02), vec3(1.0, 0.86, 0.35), band);
        vec3 cool = mix(vec3(0.35, 0.05, 0.55), vec3(1.0, 0.35, 0.05), below);
        totalEmissiveRadiance += hot * band * 1.7 + cool * below * 0.22;`);
  };
  return mat;
}

export function mountHero(host) {
  if (!host) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  } catch (e) {
    host.dataset.fallback = '1';
    return;
  }
  const small = Math.min(innerWidth, innerHeight) < 700;
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 2));
  renderer.setClearColor(BG, 1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.style.display = 'block';
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(BG, 0.045);
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 120);
  const look = new THREE.Vector3(0.35, 2.05, 0);

  scene.add(new THREE.HemisphereLight(0x8fbaff, 0x0a1220, 0.65));
  const sun = new THREE.DirectionalLight(0xffe2c2, 1.4); sun.position.set(5, 9, 6); scene.add(sun);
  const rimB = new THREE.PointLight(BLUE, 40, 20); rimB.position.set(-5, 3, -2); scene.add(rimB);
  const rimO = new THREE.PointLight(ORANGE, 30, 16); rimO.position.set(4, 1, 4); scene.add(rimO);

  const U = { uScan: { value: 1 } };
  const world = new THREE.Group();
  scene.add(world);

  // Plataforma
  const plat = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.8, 0.18, 96), new THREE.MeshStandardMaterial({ color: 0x0b1b30, metalness: 0.6, roughness: 0.35 }));
  plat.position.y = -0.09; world.add(plat);
  const grid = new THREE.Mesh(new THREE.CircleGeometry(4.55, 96), new THREE.MeshBasicMaterial({ map: gridTexture(), transparent: true, depthWrite: false }));
  grid.rotation.x = -Math.PI / 2; grid.position.y = 0.005; world.add(grid);
  const rimRing = new THREE.Mesh(new THREE.TorusGeometry(4.7, 0.025, 8, 160), new THREE.MeshBasicMaterial({ color: ORANGE }));
  rimRing.rotation.x = Math.PI / 2; world.add(rimRing);
  // Varredura de radar no chão
  const sweepC = document.createElement('canvas'); sweepC.width = sweepC.height = 512;
  const sg = sweepC.getContext('2d');
  const cg = sg.createConicGradient ? sg.createConicGradient(0, 256, 256) : null;
  if (cg) { cg.addColorStop(0, 'rgba(255,106,0,0.55)'); cg.addColorStop(0.12, 'rgba(255,106,0,0)'); cg.addColorStop(1, 'rgba(255,106,0,0)'); sg.fillStyle = cg; sg.beginPath(); sg.arc(256, 256, 256, 0, Math.PI * 2); sg.fill(); }
  const sweep = new THREE.Mesh(new THREE.CircleGeometry(4.5, 96), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sweepC), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  sweep.rotation.x = -Math.PI / 2; sweep.position.y = 0.01; world.add(sweep);

  const edgeMat = new THREE.LineBasicMaterial({ color: 0x7cc4ff, transparent: true, opacity: 0.75 });
  const addBox = (w, h, d, x, y, z, mat, edges = true) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y + h / 2, z); world.add(m);
    if (edges) { const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat); e.position.copy(m.position); world.add(e); }
    return m;
  };

  // Torre principal
  const towerTex = facadeTexture(6, 16, 7);
  const towerMat = thermal(new THREE.MeshStandardMaterial({ color: 0x14263f, metalness: 0.85, roughness: 0.22, emissive: 0xffffff, emissiveMap: towerTex, emissiveIntensity: 1.15 }), U);
  addBox(2.0, 4.4, 1.6, -0.55, 0, -0.2, towerMat);
  // Coroa do topo e térreo envidraçado
  const crownMat = thermal(new THREE.MeshStandardMaterial({ color: 0x1b3352, metalness: 0.7, roughness: 0.3 }), U);
  addBox(1.55, 0.42, 1.2, -0.55, 4.4, -0.2, crownMat);
  const lobby = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.42, 1.64), new THREE.MeshBasicMaterial({ color: 0x7a4a1c, transparent: true, opacity: 0.35 }));
  lobby.position.set(-0.55, 0.21, -0.2); world.add(lobby);

  // Anexo técnico (casa de máquinas / indústria)
  const annexTex = facadeTexture(8, 4, 21);
  const annexMat = thermal(new THREE.MeshStandardMaterial({ color: 0x15283f, metalness: 0.8, roughness: 0.3, emissive: 0xffffff, emissiveMap: annexTex, emissiveIntensity: 0.6 }), U);
  addBox(2.3, 1.25, 1.5, 1.75, 0, 0.35, annexMat);
  // Claraboias em dente de serra
  for (let i = 0; i < 4; i++) {
    const sky = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 1.3), new THREE.MeshBasicMaterial({ color: 0x9fd6ff }));
    sky.position.set(0.95 + i * 0.55, 1.29, 0.35); sky.rotation.z = 0.35; world.add(sky);
  }
  // Quadro elétrico com ponto quente
  const panel = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.55, 0.06), new THREE.MeshStandardMaterial({ color: 0x9aa7b5, metalness: 0.6, roughness: 0.4 }));
  panel.position.set(1.35, 0.55, 1.13); world.add(panel);
  const hot = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('255,90,20'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  hot.position.set(1.35, 0.6, 1.2); hot.scale.set(0.9, 0.9, 1); world.add(hot);

  // Condensadoras com ventiladores girando no telhado da torre
  const fans = [];
  const condMat = new THREE.MeshStandardMaterial({ color: 0xd8e2ec, metalness: 0.4, roughness: 0.35 });
  const fanMat = new THREE.MeshBasicMaterial({ color: 0x4aa3e8 });
  [-1.05, -0.55, -0.05].forEach((x) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.26, 0.36), condMat); b.position.set(x, 4.95, -0.45); world.add(b);
    const fan = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.012, 6, 32), fanMat); ring.rotation.x = Math.PI / 2; fan.add(ring);
    for (let k = 0; k < 3; k++) { const bl = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.008, 0.05), fanMat); bl.rotation.y = (k * Math.PI) / 3; fan.add(bl); }
    fan.position.set(x, 5.09, -0.45); world.add(fan); fans.push(fan);
  });
  // Antena com luz piscando
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.9, 8), condMat); mast.position.set(-1.15, 5.27, -0.7); world.add(mast);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 16), new THREE.MeshBasicMaterial({ color: 0xff2a2a }));
  beacon.position.set(-1.15, 5.74, -0.7); world.add(beacon);

  // Reservatório de água com bomba (hidráulica)
  const tankMat = thermal(new THREE.MeshStandardMaterial({ color: 0x2b6cb0, metalness: 0.5, roughness: 0.3, emissive: 0x0a2a55, emissiveIntensity: 0.6 }), U);
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.95, 40), tankMat); tank.position.set(-2.55, 0.48, 1.15); world.add(tank);
  const tankEdge = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.015, 6, 48), new THREE.MeshBasicMaterial({ color: 0x7cc4ff }));
  tankEdge.rotation.x = Math.PI / 2; tankEdge.position.set(-2.55, 0.96, 1.15); world.add(tankEdge);
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.0, 12), new THREE.MeshStandardMaterial({ color: 0x9fb6cc, metalness: 0.7, roughness: 0.3 }));
  pipe.rotation.z = Math.PI / 2; pipe.position.set(-2.0, 0.25, 1.15); world.add(pipe);
  const flowTex = glowTexture('120,200,255');
  const flow = new THREE.Sprite(new THREE.SpriteMaterial({ map: flowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  flow.scale.set(0.3, 0.3, 1); world.add(flow);

  // Letreiro "SOS HOME" retroiluminado no topo do prédio
  const sign = new THREE.Group(); sign.position.set(-0.55, 5.35, 0.58); world.add(sign);
  const SW = 2.9, SH = SW * SIGN_H / SIGN_W;
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x0a1626, metalness: 0.35, roughness: 0.55 });
  const wall = new THREE.Mesh(new THREE.BoxGeometry(SW + 0.16, SH + 0.1, 0.08), wallMat); wall.position.z = -0.06; sign.add(wall);
  [-1.15, 0.05, 1.15].forEach((x) => { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.62, 0.06), wallMat); leg.position.set(x, -SH / 2 - 0.3, -0.1); sign.add(leg); });
  const haloMat = new THREE.MeshBasicMaterial({ map: signLayer('halo'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0 });
  haloMat.color.setScalar(2.4);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), haloMat); halo.position.z = -0.012; sign.add(halo);
  const faceMat = new THREE.MeshStandardMaterial({ map: signLayer('face'), transparent: true, alphaTest: 0.04, metalness: 0.6, roughness: 0.35, emissive: 0xff7a1a, emissiveIntensity: 0 });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), faceMat); face.position.z = 0.03; sign.add(face);
  // luz que o letreiro joga no telhado e na fachada
  const signLight = new THREE.PointLight(0xff7a1a, 0, 5, 1.6); signLight.position.set(0, -0.1, -0.25); sign.add(signLight);
  const signGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('255,110,20'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  signGlow.position.set(0, 0, -0.15); signGlow.scale.set(5.2, 2.0, 1); sign.add(signGlow);
  // "liga" o letreiro: pisca como reator de LED e estabiliza
  const signPower = (t) => {
    if (t < 0.35) return 0;
    if (t < 1.4) { const k = Math.floor(t * 14) % 5; return k === 1 || k === 3 ? 0.15 : 0.9; }
    return 1;
  };

  // Faixa com o nome girando em volta da base
  const bandTex = bandTexture();
  bandTex.repeat.set(2, 1);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(4.85, 4.85, 0.34, 160, 1, true),
    new THREE.MeshBasicMaterial({ map: bandTex, transparent: true, side: THREE.FrontSide, depthWrite: false, toneMapped: false }));
  band.position.y = 0.32; world.add(band);

  // Faixa da varredura térmica: anel em volta das construções
  const scanGroup = new THREE.Group();
  const loopPts = [[-1.75, -1.2], [0.65, -1.2], [0.65, -0.55], [3.05, -0.55], [3.05, 1.25], [0.65, 1.25], [0.65, 0.75], [-1.75, 0.75], [-1.75, -1.2]]
    .map(([x, z]) => new THREE.Vector3(x, 0, z));
  const scanLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(loopPts), new THREE.LineBasicMaterial({ color: 0xffb347 }));
  scanGroup.add(scanLine);
  const sliceC = document.createElement('canvas'); sliceC.width = sliceC.height = 64;
  const slg = sliceC.getContext('2d'); const slr = slg.createRadialGradient(32, 32, 0, 32, 32, 32);
  slr.addColorStop(0, 'rgba(255,140,40,0.32)'); slr.addColorStop(1, 'rgba(255,90,0,0.02)'); slg.fillStyle = slr; slg.fillRect(0, 0, 64, 64);
  const slice = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 3.2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sliceC), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  slice.rotation.x = -Math.PI / 2; slice.position.set(0.65, 0, 0.02); scanGroup.add(slice);
  world.add(scanGroup);

  // Sensores enviando dados: pontos de luz subindo em feixes
  const beams = [];
  const dotTex = glowTexture('120,200,255');
  const dotTexO = glowTexture('255,150,60');
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2, r = 3.2 + (i % 3) * 0.45;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: i % 4 ? dotTex : dotTexO, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    sp.userData = { x: Math.cos(a) * r, z: Math.sin(a) * r, y: Math.random() * 5, v: 0.5 + Math.random() * 0.8 };
    sp.scale.set(0.22, 0.22, 1); world.add(sp); beams.push(sp);
  }

  // Poeira/estrelas
  const N = 700, pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - 0.5) * 40; pos[i * 3 + 1] = Math.random() * 18 - 2; pos[i * 3 + 2] = (Math.random() - 0.5) * 40 - 6; }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const stars = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xffc58a, size: 0.05, transparent: true, opacity: 0.7, depthWrite: false }));
  scene.add(stars);

  // Etiquetas holográficas (HTML) presas a pontos do prédio
  const tags = [
    { p: new THREE.Vector3(0.25, 4.95, -0.45), t: 'Climatização', s: 'PMOC em dia', c: 'b' },
    { p: new THREE.Vector3(1.35, 0.65, 1.18), t: 'Quadro elétrico', s: 'Termografia FLIR', c: 'o', pulse: true },
    { p: new THREE.Vector3(0.46, 2.7, 0.3), t: 'Relatório', s: 'Fotos + checklist', c: 'g', wide: true },
    { p: new THREE.Vector3(-2.55, 1.15, 1.15), t: 'Hidráulica', s: 'Reservatório e bombas', c: 'b', wide: true },
  ].map((d) => {
    const el = document.createElement('div');
    el.className = `holo holo-${d.c}${d.pulse ? ' pulse' : ''}${d.wide ? ' wide' : ''}`;
    el.innerHTML = `<i></i><span><b>${d.t}</b>${d.s}</span>`;
    host.appendChild(el);
    return { ...d, el };
  });

  // Pós-processamento: brilho cinematográfico
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.7, 0.5, 0.26);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  let W = 1, H = 1, dist = 13;
  const resize = () => {
    W = host.clientWidth || 1; H = host.clientHeight || 1;
    renderer.setSize(W, H, false);
    renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%';
    composer.setSize(W, H);
    bloom.resolution.set(W / 2, H / 2);
    camera.aspect = W / H;
    dist = W / H < 0.9 ? 17 : W / H < 1.2 ? 14.5 : 12.5;
    camera.updateProjectionMatrix();
  };
  resize();
  new ResizeObserver(resize).observe(host);

  const target = { x: 0, y: 0 }, cur = { x: 0, y: 0 };
  addEventListener('pointermove', (e) => {
    target.x = (e.clientX / innerWidth - 0.5) * 2;
    target.y = (e.clientY / innerHeight - 0.5) * 2;
  }, { passive: true });

  const v = new THREE.Vector3();
  let visible = true;
  const clock = new THREE.Clock();
  const render = () => {
    const t = clock.getElapsedTime();
    cur.x += (target.x - cur.x) * 0.05; cur.y += (target.y - cur.y) * 0.05;
    const ang = 0.72 + Math.sin(t * 0.12) * 0.42 + cur.x * 0.35;
    camera.position.set(Math.sin(ang) * dist, 4.6 + cur.y * -1.2 + Math.sin(t * 0.2) * 0.3, Math.cos(ang) * dist);
    camera.lookAt(look);

    const scanY = 0.2 + (Math.sin(t * 0.55) * 0.5 + 0.5) * 4.9;
    U.uScan.value = scanY;
    scanGroup.position.y = scanY;
    sweep.rotation.z = -t * 0.9;
    fans.forEach((f, i) => { f.rotation.y = t * (9 + i * 2); });
    beacon.material.color.setRGB(Math.sin(t * 4) > 0.3 ? 1.6 : 0.25, 0.08, 0.08);
    const hp = 0.75 + Math.sin(t * 3.2) * 0.35; hot.scale.set(hp, hp, 1);
    beams.forEach((b) => {
      const d = b.userData; d.y += d.v * 0.016; if (d.y > 5.6) d.y = 0;
      b.position.set(d.x, d.y, d.z); b.material.opacity = Math.sin((d.y / 5.6) * Math.PI);
    });
    stars.rotation.y = t * 0.01;
    bandTex.offset.x = -t * 0.02;
    const pw = reduced ? 1 : signPower(t), breath = 0.92 + Math.sin(t * 1.3) * 0.08;
    haloMat.opacity = pw * breath; signGlow.material.opacity = pw * 0.35 * breath;
    signLight.intensity = pw * 9 * breath; faceMat.emissiveIntensity = pw * 0.05;
    flow.position.set(-2.5 + ((t * 0.6) % 1) * 1.0, 0.25, 1.15);

    composer.render();

    // Etiquetas seguem os pontos projetados
    tags.forEach((g) => {
      v.copy(g.p).applyMatrix4(world.matrixWorld).project(camera);
      const x = (v.x * 0.5 + 0.5) * W, y = (-v.y * 0.5 + 0.5) * H;
      g.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      g.el.style.opacity = v.z < 1 ? 1 : 0;
    });
  };
  if (reduced) { render(); return; }
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(host);
  const loop = () => { requestAnimationFrame(loop); if (visible && !document.hidden) render(); };
  loop();
}

mountHero(document.getElementById('hero3d'));
