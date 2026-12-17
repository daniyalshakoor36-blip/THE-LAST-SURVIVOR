import * as THREE from 'three';
import { EnvironmentId, SkinDef, WeaponId } from '../types/game';

export interface PlayerRig {
  group: THREE.Group;
  bodyPivot: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  weaponMount: THREE.Group;
  thrusterGlow: THREE.Mesh;
  shieldDome: THREE.Mesh;
  overdriveRing: THREE.Mesh;
  contactShadow: THREE.Mesh;
}

export interface EnemyRig {
  group: THREE.Group;
  body: THREE.Group;
  leftLimb: THREE.Object3D;
  rightLimb: THREE.Object3D;
  telegraphRing: THREE.Mesh;
  flashMaterials: THREE.MeshStandardMaterial[];
}

export type EnemyArchetype = 'rusher' | 'shooter' | 'bruiser' | 'boss';

let cachedContactTex: THREE.CanvasTexture | null = null;
let cachedParticleTex: THREE.CanvasTexture | null = null;

export function getContactShadowTexture(): THREE.CanvasTexture {
  if (cachedContactTex) return cachedContactTex;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.32)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  cachedContactTex = new THREE.CanvasTexture(canvas);
  cachedContactTex.needsUpdate = true;
  return cachedContactTex;
}

export function getParticleTexture(): THREE.CanvasTexture {
  if (cachedParticleTex) return cachedParticleTex;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.35, 'rgba(255, 255, 255, 0.75)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  cachedParticleTex = new THREE.CanvasTexture(canvas);
  cachedParticleTex.needsUpdate = true;
  return cachedParticleTex;
}

export function createGroundTexture(
  envId: EnvironmentId,
  maxAnisotropy: number
): { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rctx = roughCanvas.getContext('2d')!;

  if (envId === 'neon_city') {
    ctx.fillStyle = '#0c1322';
    ctx.fillRect(0, 0, size, size);
    rctx.fillStyle = '#555555';
    rctx.fillRect(0, 0, size, size);

    // Subtle asphalt grain + wet puddles
    for (let i = 0; i < 1800; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const v = 14 + Math.floor(Math.random() * 18);
      ctx.fillStyle = `rgb(${v},${v + 6},${v + 18})`;
      ctx.fillRect(x, y, 2, 2);
    }
    for (let p = 0; p < 6; p++) {
      const px = Math.random() * size;
      const py = Math.random() * size;
      const rad = 28 + Math.random() * 54;
      const g = rctx.createRadialGradient(px, py, 4, px, py, rad);
      g.addColorStop(0, '#141414'); // glossy wet puddle
      g.addColorStop(1, '#666666');
      rctx.fillStyle = g;
      rctx.beginPath();
      rctx.arc(px, py, rad, 0, Math.PI * 2);
      rctx.fill();
    }
    // Cyber road grid lines
    ctx.strokeStyle = 'rgba(6, 182, 212, 0.24)';
    ctx.lineWidth = 2;
    ctx.strokeRect(2, 2, size - 4, size - 4);
    ctx.strokeStyle = 'rgba(168, 85, 247, 0.16)';
    ctx.beginPath();
    ctx.moveTo(size / 2, 0);
    ctx.lineTo(size / 2, size);
    ctx.moveTo(0, size / 2);
    ctx.lineTo(size, size / 2);
    ctx.stroke();
  } else if (envId === 'haunted_forest') {
    ctx.fillStyle = '#0c1b15';
    ctx.fillRect(0, 0, size, size);
    rctx.fillStyle = '#b8b8b8';
    rctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 2000; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      ctx.fillStyle = i % 9 === 0 ? 'rgba(16, 185, 129, 0.15)' : 'rgba(20, 46, 34, 0.5)';
      ctx.fillRect(x, y, 4, 4);
    }
    // Glowing bioluminescent root veins
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.2)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(0, i * 100);
      ctx.bezierCurveTo(170, i * 100 + 40, 340, i * 100 - 30, size, i * 100 + 10);
      ctx.stroke();
    }
  } else if (envId === 'desert_base') {
    ctx.fillStyle = '#382516';
    ctx.fillRect(0, 0, size, size);
    rctx.fillStyle = '#c8c8c8';
    rctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 2200; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      ctx.fillStyle = i % 4 === 0 ? '#4d321d' : '#2d1c10';
      ctx.fillRect(x, y, 3, 2);
    }
    // Military tarmac tile outline
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.22)';
    ctx.lineWidth = 3;
    ctx.strokeRect(16, 16, size - 32, size - 32);
  } else if (envId === 'frozen_mountains') {
    ctx.fillStyle = '#18304a';
    ctx.fillRect(0, 0, size, size);
    rctx.fillStyle = '#3a3a3a';
    rctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 1600; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(186, 230, 253, 0.14)' : 'rgba(56, 189, 248, 0.08)';
      ctx.fillRect(x, y, 5, 5);
    }
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.26)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(Math.random() * size, 0);
      ctx.lineTo(Math.random() * size, size);
      ctx.stroke();
    }
  } else if (envId === 'secret_lab') {
    ctx.fillStyle = '#171226';
    ctx.fillRect(0, 0, size, size);
    rctx.fillStyle = '#484848';
    rctx.fillRect(0, 0, size, size);
    // Clean lab alloy panels
    ctx.strokeStyle = 'rgba(168, 85, 247, 0.28)';
    ctx.lineWidth = 3;
    ctx.strokeRect(4, 4, size - 8, size - 8);
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.2)';
    ctx.lineWidth = 1.5;
    for (let k = 128; k < size; k += 128) {
      ctx.beginPath();
      ctx.moveTo(k, 0);
      ctx.lineTo(k, size);
      ctx.moveTo(0, k);
      ctx.lineTo(size, k);
      ctx.stroke();
    }
  } else {
    // destroyed_world
    ctx.fillStyle = '#1e1013';
    ctx.fillRect(0, 0, size, size);
    rctx.fillStyle = '#909090';
    rctx.fillRect(0, 0, size, size);
    // Glowing lava/magma cracks
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.42)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      let x = (i * 80) % size;
      let y = 0;
      ctx.moveTo(x, y);
      while (y < size) {
        y += 64;
        x += (Math.random() - 0.5) * 48;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(22, 22);
  map.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(22, 22);
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, roughnessMap };
}

export function createBuildingFacadeTexture(
  primaryHex: string,
  secondaryHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#090e1a';
  ctx.fillRect(0, 0, 256, 512);

  for (let y = 16; y < 496; y += 22) {
    const isBand = y % 88 === 16;
    for (let x = 14; x < 242; x += 26) {
      const lit = Math.random() > 0.36;
      if (isBand) {
        ctx.fillStyle = primaryHex;
        ctx.fillRect(x, y, 18, 6);
      } else if (lit) {
        ctx.fillStyle = Math.random() > 0.72 ? secondaryHex : primaryHex;
        ctx.globalAlpha = 0.55 + Math.random() * 0.45;
        ctx.fillRect(x, y, 14, 10);
        ctx.globalAlpha = 1;
      } else {
        ctx.fillStyle = '#111a2e';
        ctx.fillRect(x, y, 14, 10);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createWeaponMesh(weaponId: WeaponId, accentHex: string): THREE.Group {
  const group = new THREE.Group();
  const gunmetal = new THREE.MeshStandardMaterial({
    color: 0x1f2937,
    metalness: 0.85,
    roughness: 0.25,
  });
  const gripMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    metalness: 0.2,
    roughness: 0.8,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(accentHex),
    emissive: new THREE.Color(accentHex),
    emissiveIntensity: 2.2,
    roughness: 0.15,
    metalness: 0.3,
  });

  if (weaponId === 'cyber_katana') {
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.32, 8), gripMat);
    hilt.rotation.x = Math.PI / 2;
    group.add(hilt);

    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.04), gunmetal);
    guard.position.z = 0.17;
    group.add(guard);

    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.055, 1.15), gunmetal);
    spine.position.set(0, 0.01, 0.75);
    group.add(spine);

    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.032, 1.18), glowMat);
    edge.position.set(0, -0.022, 0.77);
    group.add(edge);
  } else if (weaponId === 'scatter_blaster') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 0.65), gunmetal);
    body.position.z = 0.25;
    group.add(body);

    const barrelTop = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.48, 8), gunmetal);
    barrelTop.rotation.x = Math.PI / 2;
    barrelTop.position.set(0, 0.04, 0.65);
    group.add(barrelTop);

    const barrelLow = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.48, 8), gripMat);
    barrelLow.rotation.x = Math.PI / 2;
    barrelLow.position.set(0, -0.04, 0.62);
    group.add(barrelLow);

    const core = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.26), glowMat);
    core.position.set(0, 0.04, 0.3);
    group.add(core);
  } else if (weaponId === 'rail_piercer') {
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.18, 0.78), gunmetal);
    chassis.position.z = 0.32;
    group.add(chassis);

    const railLeft = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, 0.85), gunmetal);
    railLeft.position.set(-0.06, 0.02, 0.82);
    group.add(railLeft);

    const railRight = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, 0.85), gunmetal);
    railRight.position.set(0.06, 0.02, 0.82);
    group.add(railRight);

    const beamCoil = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.9), glowMat);
    beamCoil.position.set(0, 0.02, 0.78);
    group.add(beamCoil);
  } else if (weaponId === 'plasma_nova') {
    const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.74, 10), gunmetal);
    hull.rotation.x = Math.PI / 2;
    hull.position.z = 0.36;
    group.add(hull);

    const chamber = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 14), glowMat);
    chamber.position.set(0, 0.04, 0.45);
    group.add(chamber);

    const muzzleRing = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.025, 8, 16), glowMat);
    muzzleRing.position.z = 0.74;
    group.add(muzzleRing);
  } else {
    // pulse_rifle
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.56), gunmetal);
    receiver.position.z = 0.24;
    group.add(receiver);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.44, 10), gunmetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.03, 0.62);
    group.add(barrel);

    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.035, 0.36), glowMat);
    strip.position.set(0, 0.05, 0.32);
    group.add(strip);

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.18, 0.09), gripMat);
    grip.position.set(0, -0.12, 0.1);
    grip.rotation.x = 0.25;
    group.add(grip);
  }

  group.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      c.castShadow = true;
    }
  });
  return group;
}

export function createPlayerRig(
  skin: SkinDef,
  weaponId: WeaponId,
  weaponAccent: string
): PlayerRig {
  const group = new THREE.Group();

  const armorMat = new THREE.MeshStandardMaterial({
    color: skin.primaryHex,
    metalness: 0.75,
    roughness: 0.28,
  });
  const undersuitMat = new THREE.MeshStandardMaterial({
    color: skin.secondaryHex,
    metalness: 0.2,
    roughness: 0.72,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: skin.accentHex,
    emissive: skin.accentHex,
    emissiveIntensity: 2.0,
    roughness: 0.2,
    metalness: 0.4,
  });

  // Contact shadow grounded at y=0.02
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.75, 1.75),
    new THREE.MeshBasicMaterial({
      map: getContactShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.02;
  group.add(contactShadow);

  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  // Legs (pivot at hip y = 0.88)
  const makeLeg = (xOffset: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(xOffset, 0.88, 0);

    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.46, 0.26), undersuitMat);
    thigh.position.y = -0.22;
    legPivot.add(thigh);

    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.44, 0.28), armorMat);
    shin.position.y = -0.62;
    legPivot.add(shin);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.38), armorMat);
    boot.position.set(0, -0.8, 0.05);
    legPivot.add(boot);

    const kneeGlow = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.04), accentMat);
    kneeGlow.position.set(0, -0.44, 0.15);
    legPivot.add(kneeGlow);

    return legPivot;
  };

  const leftLeg = makeLeg(-0.2);
  const rightLeg = makeLeg(0.2);
  bodyPivot.add(leftLeg, rightLeg);

  // Torso (beveled chestplate silhouette)
  const torsoShape = new THREE.Shape();
  torsoShape.moveTo(-0.34, 0);
  torsoShape.lineTo(0.34, 0);
  torsoShape.lineTo(0.42, 0.62);
  torsoShape.lineTo(-0.42, 0.62);
  torsoShape.closePath();

  const torsoGeo = new THREE.ExtrudeGeometry(torsoShape, {
    depth: 0.34,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  torsoGeo.center();
  const torsoMesh = new THREE.Mesh(torsoGeo, armorMat);
  torsoMesh.position.set(0, 1.24, 0);
  bodyPivot.add(torsoMesh);

  // Chest reactor core
  const chestCore = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 12), accentMat);
  chestCore.rotation.x = Math.PI / 2;
  chestCore.position.set(0, 1.32, 0.21);
  bodyPivot.add(chestCore);

  // Shoulder pauldrons
  const pauldronGeo = new THREE.BoxGeometry(0.28, 0.22, 0.34);
  const leftPauldron = new THREE.Mesh(pauldronGeo, armorMat);
  leftPauldron.position.set(-0.48, 1.52, 0);
  leftPauldron.rotation.z = 0.22;
  const rightPauldron = new THREE.Mesh(pauldronGeo, armorMat);
  rightPauldron.position.set(0.48, 1.52, 0);
  rightPauldron.rotation.z = -0.22;
  bodyPivot.add(leftPauldron, rightPauldron);

  // Backpack thruster
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.48, 0.22), undersuitMat);
  pack.position.set(0, 1.28, -0.28);
  bodyPivot.add(pack);

  const thrusterGlow = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.34, 10), accentMat);
  thrusterGlow.rotation.x = Math.PI;
  thrusterGlow.position.set(0, 1.0, -0.32);
  thrusterGlow.visible = false;
  bodyPivot.add(thrusterGlow);

  // Head + Visor
  const head = new THREE.Group();
  head.position.set(0, 1.78, 0);
  const helmet = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.4, 0.42), armorMat);
  head.add(helmet);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.08), accentMat);
  visor.position.set(0, 0.03, 0.2);
  head.add(visor);
  const crest = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.38), accentMat);
  crest.position.set(0, 0.22, -0.02);
  head.add(crest);
  bodyPivot.add(head);

  // Arms
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.48, 1.44, 0);
  const lUpper = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.52, 0.2), undersuitMat);
  lUpper.position.y = -0.22;
  leftArm.add(lUpper);
  bodyPivot.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.48, 1.44, 0);
  const rUpper = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.48, 0.2), armorMat);
  rUpper.position.y = -0.2;
  rightArm.add(rUpper);

  const weaponMount = new THREE.Group();
  weaponMount.position.set(0, -0.36, 0.16);
  weaponMount.add(createWeaponMesh(weaponId, weaponAccent));
  rightArm.add(weaponMount);
  bodyPivot.add(rightArm);

  // Aegis Shield Dome (visible when shield > 0)
  const shieldDome = new THREE.Mesh(
    new THREE.SphereGeometry(1.35, 20, 16),
    new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.22,
      wireframe: true,
      depthWrite: false,
    })
  );
  shieldDome.position.y = 1.1;
  shieldDome.visible = false;
  group.add(shieldDome);

  // Overdrive ground aura ring
  const overdriveRing = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 1.18, 32),
    new THREE.MeshBasicMaterial({
      color: 0xa855f7,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
    })
  );
  overdriveRing.rotation.x = -Math.PI / 2;
  overdriveRing.position.y = 0.06;
  overdriveRing.visible = false;
  group.add(overdriveRing);

  group.traverse((c) => {
    if ((c as THREE.Mesh).isMesh && c !== contactShadow && c !== shieldDome && c !== overdriveRing) {
      c.castShadow = true;
      c.receiveShadow = true;
    }
  });

  return {
    group,
    bodyPivot,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    weaponMount,
    thrusterGlow,
    shieldDome,
    overdriveRing,
    contactShadow,
  };
}

export function createEnemyRig(
  archetype: EnemyArchetype,
  envPrimaryCss: string,
  envSecondaryCss: string
): EnemyRig {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  const primaryColor = new THREE.Color(envPrimaryCss);
  const secondaryColor = new THREE.Color(envSecondaryCss);

  const scale =
    archetype === 'boss' ? 2.4 : archetype === 'bruiser' ? 1.45 : archetype === 'shooter' ? 1.0 : 0.95;

  const hullMat = new THREE.MeshStandardMaterial({
    color: archetype === 'boss' ? 0x18181b : 0x1e293b,
    metalness: 0.78,
    roughness: 0.3,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x090d16,
    metalness: 0.35,
    roughness: 0.7,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: archetype === 'boss' ? secondaryColor : primaryColor,
    emissive: archetype === 'boss' ? secondaryColor : primaryColor,
    emissiveIntensity: 2.2,
    roughness: 0.2,
    metalness: 0.3,
  });

  const flashMaterials = [hullMat, darkMat];

  // Contact shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.7 * scale, 1.7 * scale),
    new THREE.MeshBasicMaterial({
      map: getContactShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.52,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  group.add(shadow);

  // Windup telegraph ring
  const telegraphRing = new THREE.Mesh(
    new THREE.RingGeometry(0.95 * scale, 1.2 * scale, 28),
    new THREE.MeshBasicMaterial({
      color: 0xef4444,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    })
  );
  telegraphRing.rotation.x = -Math.PI / 2;
  telegraphRing.position.y = 0.05;
  group.add(telegraphRing);

  let leftLimb: THREE.Object3D = new THREE.Group();
  let rightLimb: THREE.Object3D = new THREE.Group();

  if (archetype === 'shooter') {
    // Hovering cyber drone with side thruster pods
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.52, 1), hullMat);
    core.position.y = 1.45;
    body.add(core);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 12), glowMat);
    eye.position.set(0, 1.45, 0.44);
    body.add(eye);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.06, 8, 20), darkMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 1.45;
    body.add(ring);

    leftLimb = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.28, 0.55), hullMat);
    leftLimb.position.set(-0.76, 1.45, 0.05);
    rightLimb = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.28, 0.55), hullMat);
    rightLimb.position.set(0.76, 1.45, 0.05);
    body.add(leftLimb, rightLimb);
  } else if (archetype === 'rusher') {
    // Agile cyber-stalker / hound-bot
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.58, 0.96), hullMat);
    chassis.position.y = 0.86;
    body.add(chassis);

    const head = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.56, 6), darkMat);
    head.rotation.x = Math.PI / 2;
    head.position.set(0, 0.98, 0.65);
    body.add(head);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 0.12), glowMat);
    visor.position.set(0, 1.04, 0.66);
    body.add(visor);

    leftLimb = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.64, 0.22), darkMat);
    leftLimb.position.set(-0.38, 0.42, 0.16);
    rightLimb = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.64, 0.22), darkMat);
    rightLimb.position.set(0.38, 0.42, 0.16);
    body.add(leftLimb, rightLimb);
  } else {
    // Bruiser or Boss (heavy bipedal dreadnought / titan)
    const torso = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55 * scale, 0.42 * scale, 0.95 * scale, 8),
      hullMat
    );
    torso.position.y = 1.28 * scale;
    body.add(torso);

    const shoulderL = new THREE.Mesh(
      new THREE.BoxGeometry(0.36 * scale, 0.36 * scale, 0.46 * scale),
      darkMat
    );
    shoulderL.position.set(-0.68 * scale, 1.62 * scale, 0);
    const shoulderR = shoulderL.clone();
    shoulderR.position.x = 0.68 * scale;
    body.add(shoulderL, shoulderR);

    const head = new THREE.Mesh(
      new THREE.BoxGeometry(0.44 * scale, 0.36 * scale, 0.44 * scale),
      darkMat
    );
    head.position.set(0, 1.9 * scale, 0.08 * scale);
    body.add(head);

    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.4 * scale, 0.11 * scale, 0.1 * scale),
      glowMat
    );
    visor.position.set(0, 1.9 * scale, 0.29 * scale);
    body.add(visor);

    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.24 * scale, 0),
      glowMat
    );
    core.position.set(0, 1.32 * scale, 0.48 * scale);
    body.add(core);

    if (archetype === 'boss') {
      const crown = new THREE.Mesh(
        new THREE.TorusGeometry(0.52 * scale, 0.06 * scale, 8, 16),
        glowMat
      );
      crown.rotation.x = Math.PI / 2;
      crown.position.y = 2.28 * scale;
      body.add(crown);
    }

    leftLimb = new THREE.Mesh(
      new THREE.BoxGeometry(0.24 * scale, 0.8 * scale, 0.26 * scale),
      darkMat
    );
    leftLimb.position.set(-0.3 * scale, 0.42 * scale, 0);
    rightLimb = new THREE.Mesh(
      new THREE.BoxGeometry(0.24 * scale, 0.8 * scale, 0.26 * scale),
      darkMat
    );
    rightLimb.position.set(0.3 * scale, 0.42 * scale, 0);
    body.add(leftLimb, rightLimb);
  }

  body.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      c.castShadow = true;
      c.receiveShadow = true;
    }
  });

  return { group, body, leftLimb, rightLimb, telegraphRing, flashMaterials };
}

export function createPickupMesh(
  kind: 'coin' | 'diamond' | 'medkit' | 'energy' | 'damage' | 'mystery_box' | 'relic'
): THREE.Group {
  const group = new THREE.Group();

  if (kind === 'coin') {
    const mat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 0.55,
      metalness: 0.9,
      roughness: 0.2,
    });
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.1, 16), mat);
    disc.rotation.x = Math.PI / 2;
    disc.position.y = 0.6;
    group.add(disc);
  } else if (kind === 'diamond') {
    const mat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 1.2,
      metalness: 0.4,
      roughness: 0.1,
    });
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), mat);
    gem.scale.set(0.85, 1.25, 0.85);
    gem.position.y = 0.72;
    group.add(gem);
  } else if (kind === 'mystery_box') {
    const crateMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.75,
      roughness: 0.32,
    });
    const seamMat = new THREE.MeshStandardMaterial({
      color: 0xa855f7,
      emissive: 0xa855f7,
      emissiveIntensity: 2.0,
      roughness: 0.2,
    });
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.85, 1.1), crateMat);
    base.position.y = 0.44;
    base.castShadow = true;
    group.add(base);

    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.22, 1.18), crateMat);
    lid.position.y = 0.94;
    lid.castShadow = true;
    group.add(lid);

    const band = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.1, 1.14), seamMat);
    band.position.y = 0.82;
    group.add(band);

    const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), seamMat);
    beacon.position.y = 1.45;
    group.add(beacon);
  } else if (kind === 'relic') {
    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.8,
      roughness: 0.25,
    });
    const glowMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 2.4,
      roughness: 0.15,
    });
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.38, 1.5, 6), stoneMat);
    pillar.position.y = 0.75;
    pillar.castShadow = true;
    group.add(pillar);
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 1), glowMat);
    orb.position.y = 1.85;
    group.add(orb);
  } else {
    const color = kind === 'medkit' ? 0x10b981 : kind === 'energy' ? 0x06b6d4 : 0xef4444;
    const mat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 1.5,
      metalness: 0.5,
      roughness: 0.25,
    });
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.55), mat);
    box.position.y = 0.65;
    group.add(box);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.52, 0.04, 8, 20),
      new THREE.MeshBasicMaterial({ color })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.65;
    group.add(ring);
  }

  return group;
}
