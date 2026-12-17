import * as THREE from 'three';
import { EnvironmentDef, EnvironmentId, GraphicsQuality, TimeOfDayMode } from '../types/game';
import {
  createBuildingFacadeTexture,
  createGroundTexture,
  getParticleTexture,
} from './ProceduralAssets';

export interface CircleObstacle {
  x: number;
  z: number;
  radius: number;
}

export interface BuiltEnvironment {
  group: THREE.Group;
  obstacles: CircleObstacle[];
  arenaRadius: number;
  weatherPoints: THREE.Points | null;
  weatherVelocities: Float32Array | null;
  weatherType: EnvironmentDef['weatherType'];
  emissiveMaterials: THREE.MeshStandardMaterial[];
  animatedObjects: Array<{ mesh: THREE.Object3D; speed: number; axis: 'y' | 'bob' }>;
  disposables: Array<{ dispose: () => void }>;
}

export function buildEnvironment(
  env: EnvironmentDef,
  maxAnisotropy: number,
  quality: GraphicsQuality,
  weatherEnabled: boolean
): BuiltEnvironment {
  const group = new THREE.Group();
  const obstacles: CircleObstacle[] = [];
  const emissiveMaterials: THREE.MeshStandardMaterial[] = [];
  const animatedObjects: Array<{ mesh: THREE.Object3D; speed: number; axis: 'y' | 'bob' }> = [];
  const disposables: Array<{ dispose: () => void }> = [];

  const arenaRadius = 46;

  // Extended terrain beyond playable perimeter so world fades seamlessly into horizon fog
  const { map, roughnessMap } = createGroundTexture(env.id, maxAnisotropy);
  disposables.push(map, roughnessMap);

  const groundGeo = new THREE.PlaneGeometry(280, 280);
  const groundMat = new THREE.MeshStandardMaterial({
    map,
    roughnessMap,
    roughness: env.id === 'neon_city' || env.id === 'frozen_mountains' ? 0.52 : 0.85,
    metalness: env.id === 'secret_lab' ? 0.45 : env.id === 'neon_city' ? 0.28 : 0.08,
  });
  disposables.push(groundGeo, groundMat);
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // Arena perimeter subtle holographic boundary ring (y=0.04 to prevent Z-fighting)
  const ringGeo = new THREE.RingGeometry(arenaRadius - 0.35, arenaRadius, 72);
  const ringMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(env.primaryColor),
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  disposables.push(ringGeo, ringMat);
  const boundaryRing = new THREE.Mesh(ringGeo, ringMat);
  boundaryRing.rotation.x = -Math.PI / 2;
  boundaryRing.position.y = 0.04;
  group.add(boundaryRing);

  const primaryCol = new THREE.Color(env.primaryColor);
  const secondaryCol = new THREE.Color(env.secondaryColor);

  const neonMat = new THREE.MeshStandardMaterial({
    color: primaryCol,
    emissive: primaryCol,
    emissiveIntensity: 2.0,
    roughness: 0.2,
  });
  const secNeonMat = new THREE.MeshStandardMaterial({
    color: secondaryCol,
    emissive: secondaryCol,
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });
  emissiveMaterials.push(neonMat, secNeonMat);
  disposables.push(neonMat, secNeonMat);

  if (env.id === 'neon_city') {
    const facadeTex = createBuildingFacadeTexture(env.primaryColor, env.secondaryColor, maxAnisotropy);
    disposables.push(facadeTex);
    const towerMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      map: facadeTex,
      emissiveMap: facadeTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.85,
      metalness: 0.65,
      roughness: 0.35,
    });
    const darkMetalMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.8,
      roughness: 0.3,
    });
    disposables.push(towerMat, darkMetalMat);

    // Interior tactical cover pillars & cyber-kiosks
    const coverAngles = [0.4, 1.3, 2.2, 3.3, 4.4, 5.4];
    coverAngles.forEach((ang, idx) => {
      const dist = 16 + (idx % 2) * 10;
      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist;
      const pylon = new THREE.Group();
      pylon.position.set(x, 0, z);

      const base = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.5, 3.0), darkMetalMat);
      base.position.y = 0.25;
      base.castShadow = true;
      base.receiveShadow = true;
      pylon.add(base);

      const shaft = new THREE.Mesh(new THREE.BoxGeometry(2.2, 4.8, 2.2), towerMat);
      shaft.position.y = 2.65;
      shaft.castShadow = true;
      shaft.receiveShadow = true;
      pylon.add(shaft);

      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(2.34, 0.22, 2.34),
        idx % 2 === 0 ? neonMat : secNeonMat
      );
      strip.position.y = 4.5;
      pylon.add(strip);

      const cap = new THREE.Mesh(new THREE.ConeGeometry(1.4, 1.2, 4), darkMetalMat);
      cap.rotation.y = Math.PI / 4;
      cap.position.y = 5.6;
      pylon.add(cap);

      group.add(pylon);
      obstacles.push({ x, z, radius: 1.85 });
    });

    // Outer megacity skyline ring (natural perimeter fading into fog)
    const buildingCount = 34;
    for (let i = 0; i < buildingCount; i++) {
      const ang = (i / buildingCount) * Math.PI * 2 + (i % 3) * 0.04;
      const dist = arenaRadius + 8 + (i % 4) * 11;
      const w = 8 + (i % 3) * 4;
      const h = 22 + ((i * 7) % 34);
      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist;

      const bGroup = new THREE.Group();
      bGroup.position.set(x, 0, z);

      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), towerMat);
      body.position.y = h / 2;
      bGroup.add(body);

      const roofTrim = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.4, 0.5, w + 0.4),
        i % 2 === 0 ? neonMat : secNeonMat
      );
      roofTrim.position.y = h - 0.6;
      bGroup.add(roofTrim);

      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.3, 6, 6), darkMetalMat);
      spire.position.y = h + 3;
      bGroup.add(spire);

      group.add(bGroup);
    }
  } else if (env.id === 'haunted_forest') {
    const barkMat = new THREE.MeshStandardMaterial({ color: 0x1b1410, roughness: 0.9, metalness: 0.05 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x0b291f, roughness: 0.78, metalness: 0.05 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x1e2925, roughness: 0.85, metalness: 0.15 });
    disposables.push(barkMat, leafMat, stoneMat);

    const makeTree = (x: number, z: number, scale: number, hasObstacle: boolean) => {
      const tree = new THREE.Group();
      tree.position.set(x, 0, z);

      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.45 * scale, 0.8 * scale, 4.5 * scale, 7), barkMat);
      trunk.position.y = 2.25 * scale;
      trunk.castShadow = true;
      tree.add(trunk);

      const vein = new THREE.Mesh(new THREE.CylinderGeometry(0.48 * scale, 0.52 * scale, 1.2 * scale, 7), neonMat);
      vein.position.y = 1.6 * scale;
      tree.add(vein);

      const c1 = new THREE.Mesh(new THREE.ConeGeometry(2.4 * scale, 4.2 * scale, 7), leafMat);
      c1.position.y = 5.2 * scale;
      c1.castShadow = true;
      tree.add(c1);

      const c2 = new THREE.Mesh(new THREE.ConeGeometry(1.7 * scale, 3.4 * scale, 7), leafMat);
      c2.position.y = 7.4 * scale;
      tree.add(c2);

      group.add(tree);
      if (hasObstacle) obstacles.push({ x, z, radius: 1.15 * scale });
    };

    // Inner corrupted groves + rune obelisks
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + 0.25;
      const dist = 17 + (i % 2) * 11;
      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist;
      if (i % 2 === 0) {
        makeTree(x, z, 1.15, true);
      } else {
        const obelisk = new THREE.Group();
        obelisk.position.set(x, 0, z);
        const base = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.6, 2.6), stoneMat);
        base.position.y = 0.3;
        obelisk.add(base);
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1.0, 4.6, 6), stoneMat);
        shaft.position.y = 2.6;
        shaft.castShadow = true;
        obelisk.add(shaft);
        const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), secNeonMat);
        crystal.position.y = 5.5;
        obelisk.add(crystal);
        animatedObjects.push({ mesh: crystal, speed: 1.4, axis: 'y' });
        group.add(obelisk);
        obstacles.push({ x, z, radius: 1.45 });
      }
    }

    // Dense outer forest perimeter
    for (let i = 0; i < 48; i++) {
      const ang = (i / 48) * Math.PI * 2;
      const dist = arenaRadius + 4 + (i % 5) * 6;
      makeTree(Math.cos(ang) * dist, Math.sin(ang) * dist, 1.3 + (i % 3) * 0.45, false);
    }
  } else if (env.id === 'desert_base') {
    const sandRockMat = new THREE.MeshStandardMaterial({ color: 0x5c3c24, roughness: 0.9, metalness: 0.05 });
    const bunkerMat = new THREE.MeshStandardMaterial({ color: 0x332d29, roughness: 0.55, metalness: 0.5 });
    disposables.push(sandRockMat, bunkerMat);

    // Armored bunkers & radar towers
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + 0.3;
      const dist = 18 + (i % 2) * 10;
      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist;

      const bunker = new THREE.Group();
      bunker.position.set(x, 0, z);
      bunker.rotation.y = -ang;

      const hull = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.5, 2.4, 6), bunkerMat);
      hull.position.y = 1.2;
      hull.castShadow = true;
      hull.receiveShadow = true;
      bunker.add(hull);

      const trim = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.25, 2.8), neonMat);
      trim.position.y = 2.45;
      bunker.add(trim);

      if (i % 2 === 0) {
        const dish = new THREE.Mesh(new THREE.ConeGeometry(1.1, 0.8, 12, 1, true), bunkerMat);
        dish.position.set(0, 3.3, 0);
        dish.rotation.x = Math.PI / 3;
        bunker.add(dish);
        animatedObjects.push({ mesh: dish, speed: 0.9, axis: 'y' });
      }

      group.add(bunker);
      obstacles.push({ x, z, radius: 2.3 });
    }

    // Outer canyon mesas
    for (let i = 0; i < 28; i++) {
      const ang = (i / 28) * Math.PI * 2;
      const dist = arenaRadius + 10 + (i % 4) * 8;
      const h = 10 + (i % 5) * 6;
      const mesa = new THREE.Mesh(new THREE.CylinderGeometry(5 + (i % 3) * 2, 8 + (i % 4) * 2, h, 7), sandRockMat);
      mesa.position.set(Math.cos(ang) * dist, h / 2, Math.sin(ang) * dist);
      group.add(mesa);
    }
  } else if (env.id === 'frozen_mountains') {
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.82, metalness: 0.12 });
    const iceMat = new THREE.MeshPhysicalMaterial({
      color: 0x7dd3fc,
      emissive: 0x0284c7,
      emissiveIntensity: 0.35,
      roughness: 0.12,
      metalness: 0.15,
      clearcoat: 1.0,
    });
    disposables.push(rockMat, iceMat);

    for (let i = 0; i < 7; i++) {
      const ang = (i / 7) * Math.PI * 2;
      const dist = 17 + (i % 2) * 10;
      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist;

      const spire = new THREE.Group();
      spire.position.set(x, 0, z);
      const base = new THREE.Mesh(new THREE.DodecahedronGeometry(1.9, 0), rockMat);
      base.position.y = 0.8;
      base.scale.set(1.2, 0.7, 1.2);
      spire.add(base);

      const shard = new THREE.Mesh(new THREE.ConeGeometry(1.2, 5.2, 5), iceMat);
      shard.position.y = 3.0;
      shard.castShadow = true;
      spire.add(shard);

      const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), neonMat);
      beacon.position.set(0, 5.9, 0);
      spire.add(beacon);
      animatedObjects.push({ mesh: beacon, speed: 1.8, axis: 'y' });

      group.add(spire);
      obstacles.push({ x, z, radius: 1.9 });
    }

    // Outer mountain peaks
    for (let i = 0; i < 32; i++) {
      const ang = (i / 32) * Math.PI * 2;
      const dist = arenaRadius + 10 + (i % 3) * 9;
      const h = 18 + (i % 6) * 7;
      const peak = new THREE.Mesh(new THREE.ConeGeometry(8 + (i % 4) * 2, h, 5), i % 2 === 0 ? rockMat : iceMat);
      peak.position.set(Math.cos(ang) * dist, h / 2 - 1, Math.sin(ang) * dist);
      group.add(peak);
    }
  } else if (env.id === 'secret_lab') {
    const alloyMat = new THREE.MeshStandardMaterial({ color: 0x1e1b2e, metalness: 0.82, roughness: 0.25 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x0891b2,
      emissiveIntensity: 0.7,
      transparent: true,
      opacity: 0.45,
      roughness: 0.1,
    });
    disposables.push(alloyMat, glassMat);

    // Bio-containment tubes & server towers
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + 0.18;
      const dist = 16 + (i % 2) * 11;
      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist;

      const unit = new THREE.Group();
      unit.position.set(x, 0, z);
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.7, 0.7, 8), alloyMat);
      plinth.position.y = 0.35;
      unit.add(plinth);

      const tube = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 4.2, 16), glassMat);
      tube.position.y = 2.8;
      unit.add(tube);

      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 1), i % 2 === 0 ? secNeonMat : neonMat);
      core.position.y = 2.8;
      unit.add(core);
      animatedObjects.push({ mesh: core, speed: 1.5, axis: 'y' });

      const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.5, 0.6, 8), alloyMat);
      cap.position.y = 5.2;
      cap.castShadow = true;
      unit.add(cap);

      group.add(unit);
      obstacles.push({ x, z, radius: 1.65 });
    }

    // Subterranean lab perimeter bulkhead walls
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2;
      const dist = arenaRadius + 5;
      const wall = new THREE.Mesh(new THREE.BoxGeometry(12, 18, 3), alloyMat);
      wall.position.set(Math.cos(ang) * dist, 9, Math.sin(ang) * dist);
      wall.rotation.y = -ang + Math.PI / 2;
      group.add(wall);

      const lightBar = new THREE.Mesh(new THREE.BoxGeometry(10, 0.4, 3.2), i % 2 === 0 ? neonMat : secNeonMat);
      lightBar.position.set(Math.cos(ang) * dist, 10, Math.sin(ang) * dist);
      lightBar.rotation.y = -ang + Math.PI / 2;
      group.add(lightBar);
    }
  } else {
    // destroyed_world
    const basaltMat = new THREE.MeshStandardMaterial({ color: 0x1c1214, roughness: 0.85, metalness: 0.25 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.5, metalness: 0.72 });
    disposables.push(basaltMat, steelMat);

    for (let i = 0; i < 7; i++) {
      const ang = (i / 7) * Math.PI * 2 + 0.2;
      const dist = 17 + (i % 2) * 10;
      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist;

      const ruin = new THREE.Group();
      ruin.position.set(x, 0, z);
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(2.4, 5.2, 2.4), steelMat);
      pillar.position.y = 2.4;
      pillar.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.14;
      pillar.castShadow = true;
      ruin.add(pillar);

      const magmaCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), neonMat);
      magmaCore.position.y = 5.4;
      ruin.add(magmaCore);
      animatedObjects.push({ mesh: magmaCore, speed: 2.0, axis: 'y' });

      group.add(ruin);
      obstacles.push({ x, z, radius: 1.75 });
    }

    // Outer shattered monoliths
    for (let i = 0; i < 30; i++) {
      const ang = (i / 30) * Math.PI * 2;
      const dist = arenaRadius + 8 + (i % 4) * 9;
      const h = 16 + (i % 5) * 8;
      const slab = new THREE.Mesh(new THREE.BoxGeometry(6, h, 5), i % 2 === 0 ? basaltMat : steelMat);
      slab.position.set(Math.cos(ang) * dist, h / 2 - 1, Math.sin(ang) * dist);
      slab.rotation.z = ((i % 3) - 1) * 0.16;
      slab.rotation.y = ang;
      group.add(slab);
    }
  }

  // Dynamic Weather Particle System
  let weatherPoints: THREE.Points | null = null;
  let weatherVelocities: Float32Array | null = null;
  if (weatherEnabled) {
    const count = quality === 'low' ? 320 : quality === 'medium' ? 650 : 1100;
    const positions = new Float32Array(count * 3);
    const velocities = new Float32Array(count * 3);
    const span = 96;

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * span;
      positions[i * 3 + 1] = Math.random() * 28;
      positions[i * 3 + 2] = (Math.random() - 0.5) * span;

      if (env.weatherType === 'rain') {
        velocities[i * 3] = -1.5;
        velocities[i * 3 + 1] = -28 - Math.random() * 8;
        velocities[i * 3 + 2] = 0.8;
      } else if (env.weatherType === 'snow') {
        velocities[i * 3] = (Math.random() - 0.5) * 2.2;
        velocities[i * 3 + 1] = -4.5 - Math.random() * 2.5;
        velocities[i * 3 + 2] = (Math.random() - 0.5) * 2.2;
      } else if (env.weatherType === 'sand') {
        velocities[i * 3] = 11 + Math.random() * 5;
        velocities[i * 3 + 1] = -1.4 - Math.random();
        velocities[i * 3 + 2] = 3.5;
      } else {
        // spores, steam, ash float upward
        velocities[i * 3] = (Math.random() - 0.5) * 1.6;
        velocities[i * 3 + 1] = 1.6 + Math.random() * 2.2;
        velocities[i * 3 + 2] = (Math.random() - 0.5) * 1.6;
      }
    }

    const wGeo = new THREE.BufferGeometry();
    wGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const pColor =
      env.weatherType === 'rain'
        ? 0x7dd3fc
        : env.weatherType === 'snow'
          ? 0xe0f2fe
          : env.weatherType === 'sand'
            ? 0xfbbf24
            : env.weatherType === 'spores'
              ? 0x34d399
              : env.weatherType === 'steam'
                ? 0xc084fc
                : 0xf87171;

    const wMat = new THREE.PointsMaterial({
      color: pColor,
      size: env.weatherType === 'rain' ? 0.24 : 0.36,
      map: getParticleTexture(),
      transparent: true,
      opacity: env.weatherType === 'rain' ? 0.55 : 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    disposables.push(wGeo, wMat);
    weatherPoints = new THREE.Points(wGeo, wMat);
    weatherPoints.frustumCulled = false;
    weatherVelocities = velocities;
    group.add(weatherPoints);
  }

  return {
    group,
    obstacles,
    arenaRadius,
    weatherPoints,
    weatherVelocities,
    weatherType: env.weatherType,
    emissiveMaterials,
    animatedObjects,
    disposables,
  };
}

const _skyColor = new THREE.Color();
const _daySkyColor = new THREE.Color(0x1f365c);
const _duskSkyColor = new THREE.Color(0x3a1e3e);
const _dawnSkyColor = new THREE.Color(0x284366);
const _nightSkyColor = new THREE.Color();

export function updateDayNightCycle(
  scene: THREE.Scene,
  keyLight: THREE.DirectionalLight,
  hemiLight: THREE.HemisphereLight,
  env: EnvironmentDef,
  emissiveMaterials: THREE.MeshStandardMaterial[],
  cycleElapsed: number,
  mode: TimeOfDayMode
): string {
  // Normalized phase 0..1: 0 = midnight, 0.25 = dawn, 0.5 = cyber-day, 0.75 = dusk
  let phase = 0.05;
  if (mode === 'night') phase = 0.04;
  else if (mode === 'dawn') phase = 0.28;
  else if (mode === 'dusk') phase = 0.76;
  else phase = ((cycleElapsed * 0.012) % 1 + 1) % 1;

  const sunAngle = phase * Math.PI * 2 - Math.PI / 2;
  const sunY = Math.sin(sunAngle);
  const daylight = THREE.MathUtils.clamp(sunY * 0.5 + 0.5, 0, 1);

  _nightSkyColor.setHex(env.fogColor);

  let label = 'NEON NIGHT';
  if (daylight > 0.7) {
    _skyColor.copy(_nightSkyColor).lerp(_daySkyColor, 0.55);
    label = 'SOLAR ZENITH';
  } else if (phase > 0.16 && phase < 0.4) {
    _skyColor.copy(_nightSkyColor).lerp(_dawnSkyColor, 0.55);
    label = 'CYBER DAWN';
  } else if (phase > 0.65 && phase < 0.88) {
    _skyColor.copy(_nightSkyColor).lerp(_duskSkyColor, 0.6);
    label = 'CRIMSON DUSK';
  } else {
    _skyColor.copy(_nightSkyColor);
    label = 'NEON NIGHT';
  }

  if (scene.background instanceof THREE.Color) {
    scene.background.copy(_skyColor);
  }
  if (scene.fog instanceof THREE.FogExp2) {
    scene.fog.color.copy(_skyColor);
  }

  keyLight.position.set(
    Math.cos(sunAngle) * 35,
    18 + Math.max(0, sunY) * 28,
    24
  );
  keyLight.intensity = 1.15 + daylight * 0.85;
  hemiLight.intensity = 0.75 + daylight * 0.5;

  // Neon glows shine stronger at night
  const neonBoost = 1.2 + (1 - daylight) * 1.1;
  for (let i = 0; i < emissiveMaterials.length; i++) {
    emissiveMaterials[i].emissiveIntensity = neonBoost;
  }

  return label;
}

export function getGroundHeightAt(_x: number, _z: number, _envId: EnvironmentId): number {
  return 0;
}
