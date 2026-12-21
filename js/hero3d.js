// Cena 3D do topo: "Técnico em ação".
// Equipamentos de manutenção flutuando e funcionando (quadro elétrico, ar-condicionado,
// condensadora). Um drone com câmera térmica projeta uma lente que revela o calor escondido:
// ela segue o dedo/mouse da pessoa (a surpresa) e, sozinha, conta uma história em loop:
// inspeção -> ponto quente detectado -> técnico corrige -> resolvido antes de parar.
// Pausa fora da tela; com "menos movimento" desenha um quadro só.
import * as THREE from './vendor/three.module.min.js';
import { EffectComposer } from './vendor/addons/postprocessing/EffectComposer.js';
import { RenderPass } from './vendor/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from './vendor/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from './vendor/addons/postprocessing/OutputPass.js';

const ORANGE = 0xff6a00;
const BLUE = 0x4aa3e8;
const BG = 0x050e1a;
const LOOP = 15; // segundos da história

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
const glowTexture = (rgb) => canvasTex(128, 128, (g) => {
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, `rgba(${rgb},1)`); r.addColorStop(0.25, `rgba(${rgb},0.55)`); r.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
});
const ringTexture = (rgb, w) => canvasTex(256, 256, (g) => {
  g.strokeStyle = `rgba(${rgb},1)`; g.lineWidth = w; g.shadowColor = `rgba(${rgb},1)`; g.shadowBlur = 14;
  g.beginPath(); g.arc(128, 128, 104, 0, Math.PI * 2); g.stroke();
});
// mira da lente térmica: círculo + marcas
const reticleTexture = () => canvasTex(512, 512, (g) => {
  g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 5; g.shadowColor = 'rgba(255,140,40,1)'; g.shadowBlur = 16;
  g.beginPath(); g.arc(256, 256, 236, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 3;
  [0, 1, 2, 3].forEach((k) => {
    const a = k * Math.PI / 2;
    g.beginPath(); g.moveTo(256 + Math.cos(a) * 200, 256 + Math.sin(a) * 200); g.lineTo(256 + Math.cos(a) * 236, 256 + Math.sin(a) * 236); g.stroke();
  });
  g.beginPath(); g.moveTo(236, 256); g.lineTo(276, 256); g.moveTo(256, 236); g.lineTo(256, 276); g.stroke();
});

function floorTexture() {
  return canvasTex(1024, 1024, (g) => {
    const grad = g.createRadialGradient(512, 512, 0, 512, 512, 512);
    grad.addColorStop(0, 'rgba(74,163,232,0.22)'); grad.addColorStop(0.7, 'rgba(74,163,232,0.05)'); grad.addColorStop(1, 'rgba(74,163,232,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 1024, 1024);
    g.strokeStyle = 'rgba(120,190,255,0.32)'; g.lineWidth = 1.5;
    for (let i = 0; i <= 1024; i += 48) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 1024); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(1024, i); g.stroke(); }
    g.globalCompositeOperation = 'destination-in';
    const m = g.createRadialGradient(512, 512, 200, 512, 512, 512);
    m.addColorStop(0, '#000'); m.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = m; g.fillRect(0, 0, 1024, 1024);
  });
}

// Visão térmica: dentro do "tubo" da lente (raio a partir da câmera), o material vira
// paleta ironbow (roxo -> vermelho -> amarelo -> branco) conforme a temperatura.
function thermal(mat, U, base = 0.25) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWPos;
        uniform vec3 uCam; uniform vec3 uLens; uniform float uR; uniform vec3 uHot; uniform float uHeat; uniform float uTime;
        vec3 ironbow(float x) {
          x = clamp(x, 0.0, 1.0);
          return vec3(smoothstep(0.12, 0.55, x),
                      smoothstep(0.45, 0.92, x),
                      smoothstep(0.0, 0.25, x) * (1.0 - smoothstep(0.3, 0.55, x)) + smoothstep(0.86, 1.0, x));
        }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec3 rd = normalize(uLens - uCam);
        vec3 oc = vWPos - uCam;
        float dRay = length(oc - rd * dot(oc, rd));
        float inLens = 1.0 - smoothstep(uR * 0.93, uR, dRay);
        vec3 dh = vWPos - uHot;
        float temp = ${base.toFixed(2)} + 0.06 * sin(vWPos.y * 3.1 + vWPos.x * 2.3 + uTime * 0.6)
                   + uHeat * 0.85 * exp(-dot(dh, dh) * 7.0);
        diffuseColor.rgb *= 1.0 - 0.9 * inLens;
        totalEmissiveRadiance = mix(totalEmissiveRadiance, ironbow(temp) * 1.25, inLens);`);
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
  scene.fog = new THREE.FogExp2(BG, 0.04);
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 120);
  const look = new THREE.Vector3(0.25, 1.75, 0);

  scene.add(new THREE.HemisphereLight(0x9cc4ff, 0x0a1220, 0.8));
  const key = new THREE.DirectionalLight(0xfff0dc, 1.6); key.position.set(4, 7, 7); scene.add(key);
  const rimB = new THREE.PointLight(BLUE, 40, 20); rimB.position.set(-5, 4, -3); scene.add(rimB);
  const rimO = new THREE.PointLight(ORANGE, 26, 16); rimO.position.set(5, 1, 3); scene.add(rimO);

  const U = {
    uCam: { value: new THREE.Vector3() }, uLens: { value: new THREE.Vector3(0, 2, 0) }, uR: { value: 0.8 },
    uHot: { value: new THREE.Vector3() }, uHeat: { value: 0 }, uTime: { value: 0 },
  };
  const std = (o, base) => thermal(new THREE.MeshStandardMaterial(o), U, base);
  const world = new THREE.Group(); scene.add(world);
  const box = (w, h, d, mat, x, y, z, parent = world) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); parent.add(m); return m;
  };

  // Piso
  const floor = new THREE.Mesh(new THREE.CircleGeometry(4.6, 96), new THREE.MeshBasicMaterial({ map: floorTexture(), transparent: true, depthWrite: false }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -0.4; world.add(floor);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.02, 8, 160), new THREE.MeshBasicMaterial({ color: 0xff7a1a, toneMapped: false }));
  rim.rotation.x = Math.PI / 2; rim.position.y = -0.4; world.add(rim);

  // ---------- Quadro elétrico (centro) ----------
  const panel = new THREE.Group(); panel.position.set(0, 1.55, 0); world.add(panel);
  const cabMat = std({ color: 0xb7c2cf, metalness: 0.45, roughness: 0.4 }, 0.28);
  box(2.1, 2.9, 0.12, cabMat, 0, 0, -0.26, panel);
  box(0.1, 2.9, 0.55, cabMat, -1.0, 0, 0, panel); box(0.1, 2.9, 0.55, cabMat, 1.0, 0, 0, panel);
  box(2.1, 0.1, 0.55, cabMat, 0, 1.4, 0, panel); box(2.1, 0.1, 0.55, cabMat, 0, -1.4, 0, panel);
  const door = new THREE.Group(); door.position.set(-1.05, 0, 0.28); panel.add(door);
  box(2.1, 2.9, 0.05, std({ color: 0x7d8a9b, metalness: 0.55, roughness: 0.4 }, 0.24), 1.05, 0, 0, door);
  door.rotation.y = -2.6;
  box(1.86, 2.66, 0.03, std({ color: 0x1a2533, metalness: 0.3, roughness: 0.7 }, 0.3), 0, 0, -0.18, panel);
  // barramentos de cobre
  const cu = std({ color: 0xc8743a, metalness: 0.9, roughness: 0.3 }, 0.38);
  [-0.18, 0, 0.18].forEach((dy) => box(1.6, 0.045, 0.04, cu, 0, 1.08 + dy, -0.12, panel));
  // disjuntores
  const brkMat = std({ color: 0xe9edf2, metalness: 0.1, roughness: 0.6 }, 0.3);
  const lever = std({ color: 0x1e2a38, metalness: 0.2, roughness: 0.5 }, 0.3);
  const railMat = std({ color: 0x5a6676, metalness: 0.8, roughness: 0.3 }, 0.3);
  let hotBreaker = null;
  [0.45, -0.25, -0.95].forEach((y, r) => {
    box(1.7, 0.05, 0.06, railMat, 0, y, -0.12, panel);
    for (let c = 0; c < 7; c++) {
      const x = -0.72 + c * 0.24;
      const b = box(0.2, 0.48, 0.22, brkMat, x, y, -0.04, panel);
      box(0.07, 0.12, 0.08, lever, x, y + 0.04, 0.1, panel);
      if (r === 1 && c === 4) hotBreaker = b;
    }
  });
  // cabos saindo por baixo
  [0x1f6fd1, 0xd13a1f, 0x222a33, 0x2fae57, 0xe9b21a].forEach((col, i) => {
    const x = -0.6 + i * 0.3;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x, -1.35, -0.1), new THREE.Vector3(x, -1.75, -0.05),
      new THREE.Vector3(x * 1.6, -1.92, 0.35 + i * 0.05), new THREE.Vector3(x * 2.4, -1.94, 0.9),
    ]);
    panel.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.035, 8), std({ color: col, roughness: 0.6 }, 0.32 + i * 0.02)));
  });
  const hotWorld = new THREE.Vector3();
  panel.updateMatrixWorld(true); hotBreaker.getWorldPosition(hotWorld);

  // brilho do ponto quente (visível também fora da lente quando em alerta)
  const hotGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('255,70,20'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  hotGlow.scale.set(1.1, 1.1, 1); panel.add(hotGlow); hotGlow.position.copy(hotBreaker.position).add(new THREE.Vector3(0, 0, 0.2));
  const alarmRing = new THREE.Sprite(new THREE.SpriteMaterial({ map: ringTexture('255,90,30', 8), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  panel.add(alarmRing); alarmRing.position.copy(hotGlow.position);
  const okRing = new THREE.Sprite(new THREE.SpriteMaterial({ map: ringTexture('40,220,110', 10), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  panel.add(okRing); okRing.position.copy(hotGlow.position);

  // ---------- Ar-condicionado split (alto, direita) ----------
  const ac = new THREE.Group(); ac.position.set(2.55, 3.35, -0.5); world.add(ac);
  const acMat = std({ color: 0xf2f5f9, metalness: 0.15, roughness: 0.35 }, 0.2);
  const acBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 1.55, 6, 16), acMat); acBody.rotation.z = Math.PI / 2; ac.add(acBody);
  box(1.6, 0.06, 0.32, std({ color: 0x2a3644, roughness: 0.5 }, 0.15), 0, -0.2, 0.08, ac);
  const flap = box(1.5, 0.03, 0.2, acMat, 0, -0.25, 0.22, ac);
  const acLed = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), new THREE.MeshBasicMaterial({ color: 0x4ad2ff, toneMapped: false })); acLed.position.set(0.62, 0.02, 0.25); ac.add(acLed);
  const airTex = glowTexture('120,200,255');
  const air = [];
  for (let i = 0; i < 26; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: airTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
    s.userData = { x: (Math.random() - 0.5) * 1.4, ph: Math.random() }; s.scale.set(0.16, 0.16, 1); ac.add(s); air.push(s);
  }

  // ---------- Condensadora (baixo, direita) ----------
  const cond = new THREE.Group(); cond.position.set(2.7, 0.35, 0.7); cond.rotation.y = -0.45; world.add(cond);
  box(1.35, 1.0, 0.55, std({ color: 0xdfe4ea, metalness: 0.4, roughness: 0.4 }, 0.3), 0, 0, 0, cond);
  const grille = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.025, 8, 40), std({ color: 0x3a4654, metalness: 0.6 }, 0.3)); grille.position.set(0.12, 0, 0.29); cond.add(grille);
  const fan = new THREE.Group(); fan.position.set(0.12, 0, 0.27); cond.add(fan);
  const bladeMat = std({ color: 0x2b3644, metalness: 0.4, roughness: 0.4 }, 0.35);
  for (let i = 0; i < 4; i++) {
    const piv = new THREE.Group(); piv.rotation.z = i * Math.PI / 2; fan.add(piv);
    const bl = box(0.1, 0.3, 0.015, bladeMat, 0, 0.15, 0, piv); bl.rotation.y = 0.5;
  }

  // ---------- Drone de inspeção com câmera térmica (voa e aponta para a lente) ----------
  const drone = new THREE.Group(); drone.position.set(-1.8, 2.6, 2.2); drone.scale.setScalar(1.55); world.add(drone);
  const dBody = new THREE.Group(); drone.add(dBody);
  const shell = new THREE.MeshStandardMaterial({ color: 0x1c2836, metalness: 0.6, roughness: 0.3 });
  const accent = new THREE.MeshStandardMaterial({ color: ORANGE, metalness: 0.3, roughness: 0.35, emissive: ORANGE, emissiveIntensity: 0.25 });
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.34, 32, 16), shell); core.scale.set(1.25, 0.5, 1); dBody.add(core);
  const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.025, 8, 48), accent); stripe.rotation.x = Math.PI / 2; stripe.scale.set(1.22, 1, 1); dBody.add(stripe);
  const rotors = [], leds = [];
  const discMat = new THREE.MeshBasicMaterial({ color: 0x9fd4ff, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide });
  [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sz], i) => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 0.07), shell);
    arm.position.set(sx * 0.42, 0.02, sz * 0.36); arm.rotation.y = Math.atan2(-sz * 0.36, sx * 0.42); dBody.add(arm);
    const hub = new THREE.Group(); hub.position.set(sx * 0.68, 0.1, sz * 0.58); dBody.add(hub);
    hub.add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.12, 16), accent));
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.34, 32), discMat); disc.rotation.x = -Math.PI / 2; disc.position.y = 0.08; hub.add(disc);
    const blades = new THREE.Group(); blades.position.y = 0.08; hub.add(blades);
    [0, Math.PI].forEach((r) => { const bl = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.012, 0.06), new THREE.MeshStandardMaterial({ color: 0xdfe6ee, metalness: 0.4, roughness: 0.4 })); bl.rotation.y = r; blades.add(bl); });
    rotors.push(blades);
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), new THREE.MeshBasicMaterial({ color: sz > 0 ? 0x3bff8a : 0xff3b3b, toneMapped: false }));
    led.position.set(sx * 0.68, -0.03, sz * 0.58); dBody.add(led); leds.push(led);
  });
  // gimbal com a câmera térmica embaixo
  const gimbal = new THREE.Group(); gimbal.position.set(0, -0.26, 0.05); drone.add(gimbal);
  gimbal.add(new THREE.Mesh(new THREE.SphereGeometry(0.14, 24, 16), shell));
  const lensCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.12, 24), accent); lensCyl.rotation.x = Math.PI / 2; lensCyl.position.z = 0.13; gimbal.add(lensCyl);
  const lensGlass = new THREE.Mesh(new THREE.CircleGeometry(0.07, 24), new THREE.MeshBasicMaterial({ color: 0xc05aff, toneMapped: false })); lensGlass.position.z = 0.195; gimbal.add(lensGlass);
  const droneGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('255,140,60'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.35 }));
  droneGlow.scale.set(0.7, 0.7, 1); droneGlow.position.copy(lensGlass.position); gimbal.add(droneGlow);
  const droneTarget = new THREE.Vector3(), droneOff = new THREE.Vector3(-1.55, 0.55, 2.0);

  // feixe da câmera até a lente
  const beamGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
  const beam = new THREE.Line(beamGeo, new THREE.LineBasicMaterial({ color: 0xff8a3a, transparent: true, opacity: 0.5, toneMapped: false }));
  beam.frustumCulled = false; scene.add(beam);
  // mira da lente
  const reticle = new THREE.Sprite(new THREE.SpriteMaterial({ map: reticleTexture(), transparent: true, depthWrite: false, depthTest: false, opacity: 0.9 }));
  reticle.renderOrder = 10; scene.add(reticle);

  // ---------- Chave do técnico (entra para corrigir) ----------
  const wrench = new THREE.Group(); world.add(wrench);
  const steel = new THREE.MeshStandardMaterial({ color: 0xd9dee5, metalness: 0.95, roughness: 0.22 });
  box(0.09, 0.75, 0.04, steel, 0, -0.42, 0, wrench);
  box(0.12, 0.28, 0.05, new THREE.MeshStandardMaterial({ color: ORANGE, roughness: 0.5 }), 0, -0.68, 0, wrench);
  const jaw = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.04, 8, 20, Math.PI * 1.45), steel); jaw.rotation.z = Math.PI * 0.78; wrench.add(jaw);
  wrench.visible = false;
  // faíscas
  const SPK = 50, spPos = new Float32Array(SPK * 3), spVel = [];
  for (let i = 0; i < SPK; i++) spVel.push(new THREE.Vector3());
  const spGeo = new THREE.BufferGeometry(); spGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
  const sparks = new THREE.Points(spGeo, new THREE.PointsMaterial({ color: 0xffc070, size: 0.06, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  sparks.frustumCulled = false; scene.add(sparks);
  let sparkLife = 0;
  const burst = () => {
    for (let i = 0; i < SPK; i++) {
      spPos[i * 3] = hotWorld.x; spPos[i * 3 + 1] = hotWorld.y; spPos[i * 3 + 2] = hotWorld.z + 0.2;
      spVel[i].set((Math.random() - 0.5) * 3, Math.random() * 2.5, Math.random() * 2.2);
    }
    sparkLife = 1;
  };

  // Poeira
  const N = 600, pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - 0.5) * 40; pos[i * 3 + 1] = Math.random() * 18 - 3; pos[i * 3 + 2] = (Math.random() - 0.5) * 40 - 6; }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const stars = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xffc58a, size: 0.05, transparent: true, opacity: 0.6, depthWrite: false }));
  scene.add(stars);

  // ---------- Etiquetas (HTML) ----------
  const mkTag = (p, c, t, s, extra = '') => {
    const el = document.createElement('div');
    el.className = `holo holo-${c} ${extra}`;
    el.innerHTML = `<i></i><span><b>${t}</b>${s}</span>`;
    host.appendChild(el);
    return { p, el };
  };
  const main = mkTag(new THREE.Vector3(), 'b', 'Inspeção termográfica', 'Câmera FLIR em campo');
  const tags = [
    main,
    mkTag(new THREE.Vector3(2.3, 3.6, -0.3), 'b', 'Climatização', 'PMOC em dia', 'wide'),
  ];
  const hint = document.createElement('div');
  hint.className = 'lens-hint';
  hint.innerHTML = `<i></i>${matchMedia('(hover: hover)').matches ? 'Passe o mouse e veja o calor escondido' : 'Arraste o dedo e veja o calor escondido'}`;
  host.appendChild(hint);
  let mainState = '';
  const setMain = (state) => {
    if (state === mainState) return; mainState = state;
    const d = {
      scan: ['b', 'Inspeção termográfica', 'Câmera FLIR em campo'],
      alert: ['o', '⚠ Ponto quente: 78 °C', 'Disjuntor com mau contato'],
      fix: ['y', 'Técnico corrigindo', 'Reaperto e troca preventiva'],
      ok: ['g', '✓ Resolvido antes de parar', 'Relatório com fotos enviado'],
    }[state];
    main.el.className = `holo holo-${d[0]}${state === 'alert' ? ' pulse' : ''}`;
    main.el.innerHTML = `<i></i><span><b>${d[1]}</b>${d[2]}</span>`;
  };

  // Pós-processamento
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.75, 0.5, 0.3);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  let W = 1, H = 1, dist = 11;
  const resize = () => {
    W = host.clientWidth || 1; H = host.clientHeight || 1;
    renderer.setSize(W, H, false);
    renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%';
    composer.setSize(W, H);
    bloom.resolution.set(W / 2, H / 2);
    camera.aspect = W / H;
    dist = W / H < 0.9 ? 15 : W / H < 1.2 ? 12.5 : 11;
    camera.updateProjectionMatrix();
  };
  resize();
  new ResizeObserver(resize).observe(host);

  const clock = new THREE.Clock();
  // Ponteiro: mexe a câmera e, sobre a cena, vira a lente térmica
  const target = { x: 0, y: 0 }, cur = { x: 0, y: 0 };
  const ndc = new THREE.Vector2(); let userAt = -99;
  const onPtr = (e) => {
    target.x = (e.clientX / innerWidth - 0.5) * 2;
    target.y = (e.clientY / innerHeight - 0.5) * 2;
    const r = host.getBoundingClientRect();
    if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) {
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      userAt = clock.getElapsedTime();
      hint.classList.add('off');
    }
  };
  addEventListener('pointermove', onPtr, { passive: true });
  addEventListener('pointerdown', onPtr, { passive: true });

  const ray = new THREE.Raycaster();
  const lensPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.3);
  const lensAuto = new THREE.Vector3(), lensCur = new THREE.Vector3(-2, 3, 0.3), tmp = new THREE.Vector3(), v = new THREE.Vector3();
  const wrenchFrom = new THREE.Vector3(4.5, 4.5, 2.5);
  const ease = (x) => x * x * (3 - 2 * x);
  let visible = true, lastT = 0, wasFix = false;

  const render = () => {
    const t = reduced ? 9.2 : clock.getElapsedTime();
    const dt = Math.min(0.05, Math.max(0, t - lastT)); lastT = t;
    const lt = t % LOOP;
    U.uTime.value = t;

    // equipamentos flutuando e funcionando
    panel.position.y = 1.55 + Math.sin(t * 0.8) * 0.05;
    panel.updateMatrixWorld(true); hotBreaker.getWorldPosition(hotWorld);
    door.rotation.y = -2.6 + Math.sin(t * 0.5) * 0.05;
    ac.position.y = 3.35 + Math.sin(t * 0.9 + 1) * 0.07;
    flap.rotation.x = 0.4 + Math.sin(t * 0.7) * 0.35;
    air.forEach((s) => {
      const p = (s.userData.ph + t * 0.35) % 1;
      s.position.set(s.userData.x, -0.3 - p * 1.3, 0.25 + p * 0.9);
      s.material.opacity = Math.sin(p * Math.PI) * 0.55;
    });
    fan.rotation.z = -t * 9;
    cond.position.y = 0.35 + Math.sin(t * 0.85 + 2) * 0.05;
    stars.rotation.y = t * 0.01;

    cur.x += (target.x - cur.x) * 0.05; cur.y += (target.y - cur.y) * 0.05;
    const ang = 0.38 + Math.sin(t * 0.13) * 0.22 + cur.x * 0.22;
    camera.position.set(Math.sin(ang) * dist, 3.3 - cur.y * 0.8 + Math.sin(t * 0.2) * 0.2, Math.cos(ang) * dist);
    camera.lookAt(look);
    camera.updateMatrixWorld();
    U.uCam.value.copy(camera.position);

    // História: inspeção (0-4.5) -> alerta (4.5-7.5) -> correção (7.5-10) -> ok (10-15)
    const state = lt < 4.5 ? 'scan' : lt < 7.5 ? 'alert' : lt < 10 ? 'fix' : 'ok';
    setMain(state);
    let heat;
    if (state === 'scan') {
      const k = lt / 4.5;
      lensAuto.set(-2.4 + k * 5.0 + Math.sin(k * 9) * 0.3, 3.2 - k * 1.6 + Math.cos(k * 7) * 0.5, 0.3);
      lensAuto.lerp(hotWorld, ease(Math.max(0, (k - 0.7) / 0.3)));
      heat = 0.45 + k * 0.35;
    } else if (state === 'alert') {
      lensAuto.copy(hotWorld); heat = 1;
    } else if (state === 'fix') {
      const k = (lt - 7.5) / 2.5;
      lensAuto.copy(hotWorld); heat = 1 - ease(k) * 0.55;
    } else {
      const k = Math.min(1, (lt - 10) / 1.5);
      lensAuto.copy(hotWorld); heat = 0.45 - k * 0.3;
    }
    U.uHeat.value = heat;
    U.uHot.value.copy(hotWorld);

    // lente: segue a pessoa por 3 s depois do último movimento; senão, a história
    if (t - userAt < 3) {
      ray.setFromCamera(ndc, camera);
      if (ray.ray.intersectPlane(lensPlane, tmp)) lensCur.lerp(tmp, 0.25);
    } else lensCur.lerp(lensAuto, reduced ? 1 : 0.06);
    U.uLens.value.copy(lensCur);
    const R = small ? 0.95 : 0.8; U.uR.value = R;
    reticle.position.copy(lensCur);
    reticle.scale.setScalar(R * 2.08);
    reticle.material.rotation = t * 0.4;

    // drone segue a lente de longe, inclina no movimento e aponta a câmera
    droneTarget.copy(lensCur).add(droneOff);
    droneTarget.x = Math.max(-2.6, Math.min(2.2, droneTarget.x)); droneTarget.y = Math.min(4.3, droneTarget.y);
    const prevX = drone.position.x, prevZ = drone.position.z;
    drone.position.lerp(droneTarget, reduced ? 1 : 0.035);
    drone.position.y += Math.sin(t * 2.2) * 0.012;
    dBody.rotation.z = THREE.MathUtils.lerp(dBody.rotation.z, -(drone.position.x - prevX) * 9, 0.1);
    dBody.rotation.x = THREE.MathUtils.lerp(dBody.rotation.x, (drone.position.z - prevZ) * 9, 0.1);
    rotors.forEach((r, i) => { r.rotation.y = t * (38 + i * 3) * (i % 2 ? 1 : -1); });
    leds.forEach((l, i) => { l.visible = Math.sin(t * 6 + i) > -0.2; });
    drone.updateMatrixWorld(true);
    gimbal.lookAt(lensCur);
    gimbal.updateMatrixWorld(true);
    lensGlass.getWorldPosition(v);
    beamGeo.attributes.position.setXYZ(0, v.x, v.y, v.z);
    beamGeo.attributes.position.setXYZ(1, lensCur.x, lensCur.y, lensCur.z);
    beamGeo.attributes.position.needsUpdate = true;

    // alerta / ok no disjuntor
    const al = state === 'alert' ? 1 : state === 'fix' ? 1 - (lt - 7.5) / 2.5 : 0;
    hotGlow.material.opacity = al * (0.65 + Math.sin(t * 9) * 0.3);
    const ar = (t * 1.4) % 1;
    alarmRing.material.opacity = state === 'alert' ? (1 - ar) * 0.9 : 0;
    alarmRing.scale.setScalar(0.4 + ar * 1.6);
    const okIn = state === 'ok' ? Math.min(1, (lt - 10) / 0.4) : 0;
    const okr = state === 'ok' ? Math.min(1, (lt - 10) / 1.6) : 0;
    okRing.material.opacity = okIn * (1 - okr * 0.8);
    okRing.scale.setScalar(0.3 + ease(okr) * 1.8);

    // chave: entra voando, gira (reaperto), sai
    if (state === 'fix') {
      const k = (lt - 7.5) / 2.5;
      wrench.visible = true;
      const inK = ease(Math.min(1, k / 0.3)), outK = ease(Math.max(0, (k - 0.82) / 0.18));
      tmp.copy(hotWorld).add(v.set(0.05, 0.05, 0.3));
      wrench.position.lerpVectors(wrenchFrom, tmp, inK).lerp(wrenchFrom, outK);
      wrench.rotation.set(0.2, -0.3, (1 - inK) * 4 + Math.sin(Math.max(0, k - 0.3) * 18) * 0.6);
      if (!wasFix && k > 0.3) { burst(); wasFix = true; }
    } else { wrench.visible = false; wasFix = false; }
    if (sparkLife > 0) {
      sparkLife -= dt * 0.9;
      for (let i = 0; i < SPK; i++) {
        spVel[i].y -= 6 * dt;
        spPos[i * 3] += spVel[i].x * dt; spPos[i * 3 + 1] += spVel[i].y * dt; spPos[i * 3 + 2] += spVel[i].z * dt;
      }
      spGeo.attributes.position.needsUpdate = true;
      sparks.material.opacity = Math.max(0, sparkLife);
    } else sparks.material.opacity = 0;

    composer.render();

    tags.forEach((g, i) => {
      if (i === 0) g.p.copy(hotWorld).add(v.set(0.12, 0.2, 0.2));
      v.copy(g.p).project(camera);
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
