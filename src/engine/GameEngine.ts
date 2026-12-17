import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  getEnvironmentById,
  getWeaponById,
  SKINS,
} from '../data/gameData';
import { soundEngine } from '../audio/SoundEngine';
import {
  DamagePopup,
  EnemySnapshot,
  EnvironmentDef,
  EnvironmentId,
  GameMode,
  GameSettings,
  HudSnapshot,
  RunSummary,
  SaveData,
  WeaponId,
} from '../types/game';
import {
  buildEnvironment,
  BuiltEnvironment,
  CircleObstacle,
  updateDayNightCycle,
} from './EnvironmentBuilder';
import {
  createEnemyRig,
  createPickupMesh,
  createPlayerRig,
  createWeaponMesh,
  EnemyArchetype,
  EnemyRig,
  PlayerRig,
} from './ProceduralAssets';

interface ActiveEnemy {
  id: number;
  archetype: EnemyArchetype;
  rig: EnemyRig;
  x: number;
  z: number;
  vx: number;
  vz: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  radius: number;
  attackCooldown: number;
  windupTimer: number;
  hitFlashTimer: number;
  stunTimer: number;
  bossPhase: number;
  bossPatternIndex: number;
  animTime: number;
}

interface ActiveProjectile {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  damage: number;
  isPlayer: boolean;
  isCrit: boolean;
  isExplosive: boolean;
  isPiercing: boolean;
  life: number;
  hitIds: Set<number>;
}

interface ActivePickup {
  id: number;
  kind: 'coin' | 'diamond' | 'medkit' | 'energy' | 'damage' | 'mystery_box' | 'relic';
  relicId?: string;
  mesh: THREE.Group;
  x: number;
  z: number;
  bobOffset: number;
}

interface ActiveParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

interface ActiveSlashArc {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onRunComplete: (summary: RunSummary, discoveredRelics: string[]) => void;
  onPauseRequested: () => void;
}

// Module-level reusable math helpers (Zero GC in the render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.0);
const _aimPoint = new THREE.Vector3();
const _mouseNdc = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();
const _projVec = new THREE.Vector3();

export class GameEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private muzzleLight: THREE.PointLight;

  private isSoftwareGl: boolean;
  private maxAnisotropy: number;
  private frameId = 0;
  private disposed = false;
  private clock = new THREE.Clock();

  private modeState: 'attract' | 'playing' | 'paused' = 'attract';
  private gameMode: GameMode = 'story';
  private currentEnvDef: EnvironmentDef = getEnvironmentById('neon_city');
  private builtEnv: BuiltEnvironment | null = null;
  private settings: GameSettings;
  private saveSnapshot: SaveData;

  // Player state
  private playerRig: PlayerRig | null = null;
  private px = 0;
  private py = 0;
  private pz = 0;
  private pvy = 0;
  private pYaw = 0;
  private pHp = 100;
  private pMaxHp = 100;
  private pEnergy = 100;
  private pMaxEnergy = 100;
  private pShield = 0;
  private pGrounded = true;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private dashTimer = 0;
  private dashCooldown = 0;
  private dashDirX = 0;
  private dashDirZ = 1;
  private invulnTimer = 0;
  private fireCooldown = 0;
  private meleeAnimTimer = 0;
  private damageBoostTimer = 0;
  private overdriveTimer = 0;
  private overdriveCooldown = 0;
  private empCooldown = 0;
  private aegisCooldown = 0;
  private footstepTimer = 0;
  private walkAnimTime = 0;

  private activeWeapon: WeaponId = 'pulse_rifle';
  private wave = 1;
  private waveSpawnRemaining = 0;
  private waveSpawnTimer = 0;
  private waveClearDelay = 0;
  private kills = 0;
  private bossesDefeated = 0;
  private score = 0;
  private combo = 0;
  private comboTimer = 0;
  private coinsEarned = 0;
  private diamondsEarned = 0;
  private xpEarned = 0;
  private boxesOpened = 0;
  private critsLanded = 0;
  private runElapsed = 0;
  private timeAttackRemaining = 120;
  private relicsFoundRun: string[] = [];
  private hitstopTimer = 0;
  private shakeIntensity = 0;
  private toastMessage: string | null = null;
  private toastTimer = 0;
  private nextEntityId = 1;
  private cycleTime = 0;
  private timeOfDayLabel = 'NEON NIGHT';
  private hudThrottle = 0;
  private fpsSamples = 60;

  // Dynamic entities
  private enemies: ActiveEnemy[] = [];
  private projectiles: ActiveProjectile[] = [];
  private pickups: ActivePickup[] = [];
  private particles: ActiveParticle[] = [];
  private slashArcs: ActiveSlashArc[] = [];
  private popups: DamagePopup[] = [];

  // Shared projectile/particle geometries to minimize draw/GC overhead
  private projGeo = new THREE.SphereGeometry(0.18, 8, 8);
  private particleGeo = new THREE.BoxGeometry(0.22, 0.22, 0.22);

  // Input state
  private heldKeys = new Set<string>();
  private mouseDown = false;
  private mouseClientX = 0;
  private mouseClientY = 0;
  private hasMouseMoved = false;
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchAimX = 0;
  private touchAimY = 0;
  private touchFiring = false;

  constructor(
    container: HTMLElement,
    initialSave: SaveData,
    callbacks: EngineCallbacks
  ) {
    this.container = container;
    this.saveSnapshot = initialSave;
    this.settings = initialSave.settings;
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && this.settings.graphicsQuality !== 'low',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.applyQualityToRenderer();

    this.maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x070b14);
    this.scene.fog = new THREE.FogExp2(0x070b14, 0.015);

    // Studio environment reflections for metallic armor & weapons
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    this.camera = new THREE.PerspectiveCamera(54, width / height, 0.1, 260);
    this.camera.position.set(0, 14, 18);

    // 3-Point studio + atmospheric lighting rig
    this.hemiLight = new THREE.HemisphereLight(0x7dd3fc, 0x1e1b4b, 0.95);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfef3c7, 1.45);
    this.keyLight.position.set(22, 34, 20);
    this.keyLight.castShadow = !this.isSoftwareGl && this.settings.graphicsQuality !== 'low';
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 110;
    const d = 36;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x38bdf8, 0.65);
    this.rimLight.position.set(-20, 16, -24);
    this.scene.add(this.rimLight);

    this.muzzleLight = new THREE.PointLight(0x06b6d4, 0, 10, 2);
    this.scene.add(this.muzzleLight);

    this.loadEnvironmentAndPlayer(initialSave.equippedSkin, initialSave.equippedWeapon, 'neon_city');

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.startLoop();
  }

  private applyQualityToRenderer(): void {
    const q = this.settings.graphicsQuality;
    const dprCap = q === 'low' ? 1 : q === 'medium' ? 1.5 : 2;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, dprCap));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && q !== 'low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if (this.keyLight) {
      this.keyLight.castShadow = !this.isSoftwareGl && q !== 'low';
    }
  }

  public updateSaveAndSettings(save: SaveData): void {
    const prevEnv = this.currentEnvDef.id;
    const prevQuality = this.settings.graphicsQuality;
    const prevWeather = this.settings.weatherEffects;
    const skinChanged = this.saveSnapshot.equippedSkin !== save.equippedSkin;
    const weaponChanged = this.saveSnapshot.equippedWeapon !== save.equippedWeapon;

    this.saveSnapshot = save;
    this.settings = save.settings;
    this.applyQualityToRenderer();

    if (
      this.modeState === 'attract' &&
      (prevQuality !== save.settings.graphicsQuality ||
        prevWeather !== save.settings.weatherEffects ||
        skinChanged ||
        weaponChanged)
    ) {
      this.loadEnvironmentAndPlayer(save.equippedSkin, save.equippedWeapon, prevEnv);
    }
  }

  public previewEnvironment(envId: EnvironmentId, save: SaveData): void {
    this.saveSnapshot = save;
    this.settings = save.settings;
    this.loadEnvironmentAndPlayer(save.equippedSkin, save.equippedWeapon, envId);
  }

  private loadEnvironmentAndPlayer(
    skinId: SaveData['equippedSkin'],
    weaponId: WeaponId,
    envId: EnvironmentId
  ): void {
    // Cleanup old env
    if (this.builtEnv) {
      this.scene.remove(this.builtEnv.group);
      this.builtEnv.disposables.forEach((d) => d.dispose());
      this.builtEnv = null;
    }

    // Cleanup old player
    if (this.playerRig) {
      this.scene.remove(this.playerRig.group);
      this.playerRig = null;
    }

    this.currentEnvDef = getEnvironmentById(envId);
    this.scene.background = new THREE.Color(this.currentEnvDef.fogColor);
    this.scene.fog = new THREE.FogExp2(this.currentEnvDef.fogColor, 0.0135);

    this.builtEnv = buildEnvironment(
      this.currentEnvDef,
      this.maxAnisotropy,
      this.settings.graphicsQuality,
      this.settings.weatherEffects
    );
    this.scene.add(this.builtEnv.group);

    const skin = SKINS.find((s) => s.id === skinId) ?? SKINS[0];
    const weaponAccent =
      this.saveSnapshot.weaponColorAccent[weaponId] ?? getWeaponById(weaponId).defaultColor;
    this.playerRig = createPlayerRig(skin, weaponId, weaponAccent);
    this.playerRig.group.position.set(0, 0, 0);
    this.scene.add(this.playerRig.group);
    this.activeWeapon = weaponId;
  }

  public startRun(envId: EnvironmentId, mode: GameMode, save: SaveData): void {
    this.saveSnapshot = save;
    this.settings = save.settings;
    this.gameMode = mode;

    this.clearDynamicEntities();
    this.loadEnvironmentAndPlayer(save.equippedSkin, save.equippedWeapon, envId);

    // Apply Skill Tree bonuses
    const vitRank = save.skills.vitality_core ?? 0;
    const engRank = save.skills.energy_reactor ?? 0;
    this.pMaxHp = 120 + vitRank * 25;
    this.pHp = this.pMaxHp;
    this.pMaxEnergy = 100 + engRank * 15;
    this.pEnergy = this.pMaxEnergy;
    this.pShield = 0;

    this.px = 0;
    this.py = 0;
    this.pz = 0;
    this.pvy = 0;
    this.pYaw = 0;
    this.pGrounded = true;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.invulnTimer = 0.6;
    this.fireCooldown = 0;
    this.meleeAnimTimer = 0;
    this.damageBoostTimer = 0;
    this.overdriveTimer = 0;
    this.overdriveCooldown = 0;
    this.empCooldown = 0;
    this.aegisCooldown = 0;

    this.wave = 1;
    this.kills = 0;
    this.bossesDefeated = 0;
    this.score = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.coinsEarned = 0;
    this.diamondsEarned = 0;
    this.xpEarned = 0;
    this.boxesOpened = 0;
    this.critsLanded = 0;
    this.runElapsed = 0;
    this.timeAttackRemaining = 120;
    this.relicsFoundRun = [];
    this.popups = [];
    this.toastMessage = null;
    this.toastTimer = 0;

    this.spawnWorldCollectibles();
    this.beginWave(1);

    this.modeState = 'playing';
    soundEngine.unlock();
    soundEngine.startMusic(envId, mode === 'boss_challenge');
    this.emitHud();
  }

  public setPaused(paused: boolean): void {
    if (this.modeState === 'attract') return;
    this.modeState = paused ? 'paused' : 'playing';
    if (paused) {
      this.heldKeys.clear();
      this.mouseDown = false;
    }
  }

  public returnToAttract(save: SaveData, envId?: EnvironmentId): void {
    this.modeState = 'attract';
    this.clearDynamicEntities();
    this.heldKeys.clear();
    this.mouseDown = false;
    soundEngine.stopMusic();
    this.loadEnvironmentAndPlayer(
      save.equippedSkin,
      save.equippedWeapon,
      envId ?? this.currentEnvDef.id
    );
  }

  public switchWeapon(weaponId: WeaponId): void {
    if (!this.saveSnapshot.unlockedWeapons.includes(weaponId)) return;
    if (this.activeWeapon === weaponId) return;
    this.activeWeapon = weaponId;
    if (this.playerRig) {
      while (this.playerRig.weaponMount.children.length > 0) {
        this.playerRig.weaponMount.remove(this.playerRig.weaponMount.children[0]);
      }
      const accent =
        this.saveSnapshot.weaponColorAccent[weaponId] ?? getWeaponById(weaponId).defaultColor;
      this.playerRig.weaponMount.add(createWeaponMesh(weaponId, accent));
    }
    this.showToast(`Equipped ${getWeaponById(weaponId).name}`);
  }

  public triggerJump(): void {
    this.jumpBufferTimer = 0.14;
  }

  public triggerDash(): void {
    if (this.modeState !== 'playing') return;
    if (this.dashCooldown > 0 || this.pEnergy < 22) return;

    this.pEnergy -= 22;
    this.dashTimer = 0.2;
    const kinRank = this.saveSnapshot.skills.kinetic_thrusters ?? 0;
    this.dashCooldown = Math.max(0.75, 1.4 - kinRank * 0.11);
    this.invulnTimer = Math.max(this.invulnTimer, 0.28);

    // Dash in movement direction or facing direction
    const mv = this.getDesiredMoveVector();
    if (mv.x !== 0 || mv.z !== 0) {
      this.dashDirX = mv.x;
      this.dashDirZ = mv.z;
    } else {
      this.dashDirX = Math.sin(this.pYaw);
      this.dashDirZ = Math.cos(this.pYaw);
    }

    soundEngine.playDash();
    this.spawnBurst(this.px, 0.9, this.pz, 0x06b6d4, 12, 6);
  }

  public triggerAbility(kind: 'emp' | 'overdrive' | 'aegis'): void {
    if (this.modeState !== 'playing') return;
    if (kind === 'emp') {
      if (this.empCooldown > 0 || this.pEnergy < 30) return;
      this.pEnergy -= 30;
      this.empCooldown = 8.0;
      soundEngine.playAbility('emp');
      this.addShake(0.45);
      this.spawnShockwaveRing(this.px, this.pz, 9.5, 0x06b6d4);
      this.spawnBurst(this.px, 1.0, this.pz, 0x22d3ee, 22, 11);

      const dmg = 65 + this.saveSnapshot.level * 12;
      for (const e of this.enemies) {
        const dist = Math.hypot(e.x - this.px, e.z - this.pz);
        if (dist <= 9.5 + e.radius) {
          e.stunTimer = Math.max(e.stunTimer, 2.2);
          this.damageEnemy(e, dmg, true);
        }
      }
      this.showToast('EMP SHOCKWAVE DEPLOYED');
    } else if (kind === 'overdrive') {
      if (this.overdriveCooldown > 0 || this.pEnergy < 35) return;
      this.pEnergy -= 35;
      this.overdriveCooldown = 14.0;
      this.overdriveTimer = 6.0;
      soundEngine.playAbility('overdrive');
      this.showToast('OVERDRIVE SURGE ACTIVE');
    } else if (kind === 'aegis') {
      if (this.aegisCooldown > 0 || this.pEnergy < 35) return;
      this.pEnergy -= 35;
      this.aegisCooldown = 15.0;
      this.pShield = 65;
      const heal = Math.round(this.pMaxHp * 0.28);
      this.pHp = Math.min(this.pMaxHp, this.pHp + heal);
      this.addPopup(this.px, 2.2, this.pz, heal, false, true);
      soundEngine.playAbility('aegis');
      this.showToast('AEGIS SHIELD ENGAGED');
    }
  }

  public setTouchInput(
    moveX: number,
    moveY: number,
    aimX: number,
    aimY: number,
    firing: boolean
  ): void {
    this.touchMoveX = moveX;
    this.touchMoveY = moveY;
    this.touchAimX = aimX;
    this.touchAimY = aimY;
    this.touchFiring = firing;
  }

  private clearDynamicEntities(): void {
    for (const e of this.enemies) this.scene.remove(e.rig.group);
    for (const p of this.projectiles) this.scene.remove(p.mesh);
    for (const pk of this.pickups) this.scene.remove(pk.mesh);
    for (const pt of this.particles) this.scene.remove(pt.mesh);
    for (const s of this.slashArcs) this.scene.remove(s.mesh);
    this.enemies = [];
    this.projectiles = [];
    this.pickups = [];
    this.particles = [];
    this.slashArcs = [];
  }

  private spawnWorldCollectibles(): void {
    const obstacles = this.builtEnv?.obstacles ?? [];
    const findSafeSpot = (minDist: number, maxDist: number) => {
      for (let attempt = 0; attempt < 24; attempt++) {
        const ang = Math.random() * Math.PI * 2;
        const r = minDist + Math.random() * (maxDist - minDist);
        const x = Math.cos(ang) * r;
        const z = Math.sin(ang) * r;
        const blocked = obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < o.radius + 2.2);
        if (!blocked) return { x, z };
      }
      return { x: 14, z: 14 };
    };

    // 3 Hidden Mystery Boxes
    for (let i = 0; i < 3; i++) {
      const pos = findSafeSpot(18, 39);
      this.spawnPickup('mystery_box', pos.x, pos.z);
    }

    // 2 Data Relics per environment
    for (let i = 0; i < 2; i++) {
      const relicId = `${this.currentEnvDef.id}_relic_${i + 1}`;
      if (!this.saveSnapshot.discoveredRelics.includes(relicId)) {
        const pos = findSafeSpot(22, 41);
        this.spawnPickup('relic', pos.x, pos.z, relicId);
      }
    }

    // Initial scattered coins
    for (let i = 0; i < 10; i++) {
      const pos = findSafeSpot(9, 36);
      this.spawnPickup('coin', pos.x, pos.z);
    }
  }

  private spawnPickup(
    kind: ActivePickup['kind'],
    x: number,
    z: number,
    relicId?: string
  ): void {
    const mesh = createPickupMesh(kind);
    mesh.position.set(x, 0, z);
    this.scene.add(mesh);
    this.pickups.push({
      id: this.nextEntityId++,
      kind,
      relicId,
      mesh,
      x,
      z,
      bobOffset: Math.random() * Math.PI * 2,
    });
  }

  private beginWave(waveNum: number): void {
    this.wave = waveNum;
    soundEngine.setBossIntensity(false);

    if (this.gameMode === 'boss_challenge') {
      this.waveSpawnRemaining = 2;
      this.spawnBoss();
      this.showToast(`BOSS CHALLENGE: ${this.currentEnvDef.bossName}`);
      return;
    }

    if (this.gameMode === 'story' && waveNum === 4) {
      this.waveSpawnRemaining = 3;
      this.spawnBoss();
      this.showToast(`SECTOR BOSS INBOUND: ${this.currentEnvDef.bossName}`);
      return;
    }

    if (this.gameMode === 'endless' && waveNum % 5 === 0) {
      this.waveSpawnRemaining = 4 + Math.floor(waveNum * 0.8);
      this.spawnBoss();
      this.showToast(`WAVE ${waveNum} · TITAN ENGAGED`);
      return;
    }

    const baseCount =
      this.gameMode === 'practice'
        ? 4
        : this.gameMode === 'time_attack'
          ? 7 + waveNum * 2
          : 5 + waveNum * 3;
    this.waveSpawnRemaining = baseCount;
    this.waveSpawnTimer = 0.25;
    this.showToast(`WAVE ${waveNum} INITIATED`);
  }

  private spawnEnemy(archetype: EnemyArchetype): void {
    const angle = Math.random() * Math.PI * 2;
    const dist = 26 + Math.random() * 14;
    let x = THREE.MathUtils.clamp(this.px + Math.cos(angle) * dist, -40, 40);
    let z = THREE.MathUtils.clamp(this.pz + Math.sin(angle) * dist, -40, 40);
    if (Math.hypot(x - this.px, z - this.pz) < 12) {
      x = Math.cos(angle) * 30;
      z = Math.sin(angle) * 30;
    }

    const envMult = this.currentEnvDef.difficultyMultiplier;
    const skillScale = 1 + (this.wave - 1) * 0.14 + (this.pHp / this.pMaxHp > 0.7 ? 0.08 : 0);
    const mult = envMult * skillScale * (this.gameMode === 'practice' ? 0.65 : 1);

    const rig = createEnemyRig(
      archetype,
      this.currentEnvDef.primaryColor,
      this.currentEnvDef.secondaryColor
    );
    rig.group.position.set(x, 0, z);
    this.scene.add(rig.group);

    const baseHp =
      archetype === 'boss'
        ? 780
        : archetype === 'bruiser'
          ? 145
          : archetype === 'shooter'
            ? 65
            : 52;
    const baseSpeed =
      archetype === 'boss'
        ? 4.6
        : archetype === 'bruiser'
          ? 4.2
          : archetype === 'shooter'
            ? 5.6
            : 7.4;
    const baseDmg =
      archetype === 'boss'
        ? 22
        : archetype === 'bruiser'
          ? 18
          : archetype === 'shooter'
            ? 12
            : 11;

    this.enemies.push({
      id: this.nextEntityId++,
      archetype,
      rig,
      x,
      z,
      vx: 0,
      vz: 0,
      hp: Math.round(baseHp * mult),
      maxHp: Math.round(baseHp * mult),
      speed: baseSpeed * (0.95 + Math.min(0.25, this.wave * 0.02)),
      damage: Math.round(baseDmg * envMult),
      radius: archetype === 'boss' ? 2.2 : archetype === 'bruiser' ? 1.25 : 0.85,
      attackCooldown: 1.0 + Math.random() * 0.8,
      windupTimer: 0,
      hitFlashTimer: 0,
      stunTimer: 0,
      bossPhase: 1,
      bossPatternIndex: 0,
      animTime: Math.random() * 6,
    });
  }

  private spawnBoss(): void {
    this.spawnEnemy('boss');
    soundEngine.setBossIntensity(true);
    this.addShake(0.4);
  }

  private showToast(msg: string): void {
    this.toastMessage = msg;
    this.toastTimer = 2.6;
  }

  private addShake(amount: number): void {
    if (!this.settings.cameraShake) return;
    this.shakeIntensity = Math.min(1.0, this.shakeIntensity + amount);
  }

  private addPopup(
    x: number,
    y: number,
    z: number,
    amount: number,
    isCrit: boolean,
    isHeal = false,
    isLabel?: string
  ): void {
    _projVec.set(x, y, z).project(this.camera);
    if (_projVec.z > 1) return;
    const sx = ((_projVec.x + 1) / 2) * (this.container.clientWidth || window.innerWidth);
    const sy = ((-_projVec.y + 1) / 2) * (this.container.clientHeight || window.innerHeight);
    this.popups.push({
      id: this.nextEntityId++,
      x: sx + (Math.random() - 0.5) * 18,
      y: sy,
      amount,
      isCrit,
      isHeal,
      isLabel,
      age: 0,
    });
    if (this.popups.length > 18) this.popups.shift();
  }

  private spawnBurst(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    count: number,
    speed: number
  ): void {
    const cap = this.settings.graphicsQuality === 'low' ? 28 : 70;
    if (this.particles.length >= cap) return;
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
    const actualCount = this.settings.graphicsQuality === 'low' ? Math.ceil(count / 2) : count;
    for (let i = 0; i < actualCount; i++) {
      const m = new THREE.Mesh(this.particleGeo, mat);
      m.position.set(x, y, z);
      this.scene.add(m);
      const theta = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.65) * speed;
      this.particles.push({
        mesh: m,
        vx: Math.cos(theta) * spd,
        vy: 1.5 + Math.random() * speed * 0.7,
        vz: Math.sin(theta) * spd,
        life: 0.35 + Math.random() * 0.3,
        maxLife: 0.55,
      });
    }
  }

  private spawnShockwaveRing(x: number, z: number, radius: number, colorHex: number): void {
    const geo = new THREE.RingGeometry(0.4, 0.75, 28);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.08, z);
    mesh.userData.targetScale = radius;
    this.scene.add(mesh);
    this.slashArcs.push({ mesh, life: 0.32, maxLife: 0.32 });
  }

  private getDesiredMoveVector(): { x: number; z: number } {
    let mx = this.touchMoveX;
    let mz = this.touchMoveY;

    if (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp')) mz -= 1;
    if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown')) mz += 1;
    if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) mx -= 1;
    if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) mx += 1;

    const len = Math.hypot(mx, mz);
    if (len > 1) {
      mx /= len;
      mz /= len;
    }
    return { x: mx, z: mz };
  }

  private resolveObstacleCollisions(
    x: number,
    z: number,
    entityRadius: number,
    obstacles: CircleObstacle[],
    arenaRadius: number
  ): { x: number; z: number } {
    let rx = x;
    let rz = z;
    for (let i = 0; i < obstacles.length; i++) {
      const o = obstacles[i];
      const dx = rx - o.x;
      const dz = rz - o.z;
      const dist = Math.hypot(dx, dz);
      const minD = o.radius + entityRadius;
      if (dist < minD) {
        if (dist > 0.0001) {
          const push = (minD - dist) / dist;
          rx += dx * push;
          rz += dz * push;
        } else {
          rx += minD;
        }
      }
    }
    const rDist = Math.hypot(rx, rz);
    const maxR = arenaRadius - entityRadius;
    if (rDist > maxR) {
      rx = (rx / rDist) * maxR;
      rz = (rz / rDist) * maxR;
    }
    return { x: rx, z: rz };
  }

  private fireActiveWeapon(): void {
    const def = getWeaponById(this.activeWeapon);
    const weaponLv = this.saveSnapshot.weaponLevels[this.activeWeapon] ?? 1;
    const opticsRank = this.saveSnapshot.skills.precision_optics ?? 0;

    const overdriveRateMult = this.overdriveTimer > 0 ? 1.45 : 1.0;
    const dmgBoostMult = this.damageBoostTimer > 0 ? 1.35 : 1.0;
    const levelMult = 1 + (weaponLv - 1) * 0.16;
    const skillDmgMult = 1 + opticsRank * 0.08;
    const critChance = def.critChance + opticsRank * 0.025 + (this.overdriveTimer > 0 ? 0.15 : 0);

    this.fireCooldown = 1 / (def.fireRate * overdriveRateMult);
    const accentCss = this.saveSnapshot.weaponColorAccent[this.activeWeapon] ?? def.defaultColor;
    const accentCol = new THREE.Color(accentCss);

    soundEngine.playWeaponFire(this.activeWeapon);

    if (def.isMelee) {
      this.meleeAnimTimer = 0.22;
      // Spawn sweeping slash arc visual
      const arcGeo = new THREE.RingGeometry(1.1, def.range, 20, 1, -Math.PI * 0.4, Math.PI * 0.8);
      const arcMat = new THREE.MeshBasicMaterial({
        color: accentCol,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      });
      const arc = new THREE.Mesh(arcGeo, arcMat);
      arc.rotation.x = -Math.PI / 2;
      arc.rotation.z = -this.pYaw + Math.PI / 2;
      arc.position.set(this.px, 1.05, this.pz);
      arc.userData.targetScale = 1.08;
      this.scene.add(arc);
      this.slashArcs.push({ mesh: arc, life: 0.18, maxLife: 0.18 });

      const fwdX = Math.sin(this.pYaw);
      const fwdZ = Math.cos(this.pYaw);
      let hitAny = false;
      for (const e of this.enemies) {
        const dx = e.x - this.px;
        const dz = e.z - this.pz;
        const dist = Math.hypot(dx, dz);
        if (dist <= def.range + e.radius) {
          const dot = dist > 0.01 ? (dx / dist) * fwdX + (dz / dist) * fwdZ : 1;
          if (dot > 0.15 || dist < 1.8) {
            const isCrit = Math.random() < critChance;
            const dmg = Math.round(
              def.damage * levelMult * skillDmgMult * dmgBoostMult * (isCrit ? 1.85 : 1)
            );
            this.damageEnemy(e, dmg, isCrit);
            // Knockback
            if (dist > 0.01) {
              e.x += (dx / dist) * 0.9;
              e.z += (dz / dist) * 0.9;
            }
            hitAny = true;
          }
        }
      }
      if (hitAny) {
        this.hitstopTimer = 0.035;
        this.addShake(0.18);
      }
      return;
    }

    // Ranged Projectile Fire
    const muzzleX = this.px + Math.sin(this.pYaw) * 1.1;
    const muzzleZ = this.pz + Math.cos(this.pYaw) * 1.1;
    this.muzzleLight.color.copy(accentCol);
    this.muzzleLight.position.set(muzzleX, 1.3, muzzleZ);
    this.muzzleLight.intensity = 4.5;

    const projMat = new THREE.MeshBasicMaterial({ color: accentCol });

    for (let i = 0; i < def.pelletCount; i++) {
      const spread = (Math.random() - 0.5) * def.spreadRad;
      const yaw = this.pYaw + spread;
      const isCrit = Math.random() < critChance;
      const dmg = Math.round(
        def.damage * levelMult * skillDmgMult * dmgBoostMult * (isCrit ? 1.75 : 1)
      );

      const mesh = new THREE.Mesh(this.projGeo, projMat);
      mesh.scale.setScalar(def.isExplosive ? 1.8 : def.isPiercing ? 1.2 : 0.95);
      mesh.position.set(muzzleX, 1.15, muzzleZ);
      this.scene.add(mesh);

      this.projectiles.push({
        mesh,
        x: muzzleX,
        y: 1.15,
        z: muzzleZ,
        vx: Math.sin(yaw) * def.projectileSpeed,
        vy: 0,
        vz: Math.cos(yaw) * def.projectileSpeed,
        damage: dmg,
        isPlayer: true,
        isCrit,
        isExplosive: def.isExplosive,
        isPiercing: def.isPiercing,
        life: def.range / def.projectileSpeed,
        hitIds: new Set<number>(),
      });
    }
  }

  private damageEnemy(enemy: ActiveEnemy, dmg: number, isCrit: boolean): void {
    enemy.hp -= dmg;
    enemy.hitFlashTimer = 0.09;
    soundEngine.playHit(isCrit);
    this.addPopup(enemy.x, enemy.archetype === 'boss' ? 4.2 : 2.1, enemy.z, dmg, isCrit);
    if (isCrit) {
      this.critsLanded += 1;
      this.spawnBurst(enemy.x, 1.2, enemy.z, 0xfbbf24, 7, 7);
    } else {
      this.spawnBurst(enemy.x, 1.1, enemy.z, 0x38bdf8, 4, 5);
    }

    if (enemy.hp <= 0) {
      this.handleEnemyKilled(enemy, isCrit);
    }
  }

  private handleEnemyKilled(enemy: ActiveEnemy, wasCrit: boolean): void {
    const idx = this.enemies.indexOf(enemy);
    if (idx >= 0) this.enemies.splice(idx, 1);
    this.scene.remove(enemy.rig.group);

    this.kills += 1;
    this.combo += 1;
    this.comboTimer = 3.5;

    const basePts =
      enemy.archetype === 'boss'
        ? 850
        : enemy.archetype === 'bruiser'
          ? 160
          : enemy.archetype === 'shooter'
            ? 100
            : 75;
    this.score += Math.round(basePts * (1 + Math.min(3, this.combo * 0.1)));
    this.xpEarned += enemy.archetype === 'boss' ? 140 : enemy.archetype === 'bruiser' ? 28 : 14;

    if (enemy.archetype === 'boss') {
      this.bossesDefeated += 1;
      this.hitstopTimer = 0.065;
      this.addShake(0.65);
      soundEngine.playExplosion(true);
      soundEngine.setBossIntensity(false);
      this.spawnBurst(enemy.x, 2.0, enemy.z, 0xf59e0b, 30, 14);
      this.spawnShockwaveRing(enemy.x, enemy.z, 11, 0xf59e0b);
      for (let i = 0; i < 6; i++) {
        this.spawnPickup('coin', enemy.x + (Math.random() - 0.5) * 4, enemy.z + (Math.random() - 0.5) * 4);
      }
      this.spawnPickup('diamond', enemy.x, enemy.z);
      this.spawnPickup('diamond', enemy.x + 1.4, enemy.z - 1.2);
    } else {
      if (wasCrit) this.hitstopTimer = 0.032;
      soundEngine.playExplosion(false);
      this.spawnBurst(enemy.x, 1.0, enemy.z, 0xa855f7, 10, 8);
      if (Math.random() < 0.72) {
        this.spawnPickup('coin', enemy.x, enemy.z);
      }
      const roll = Math.random();
      if (roll < 0.07) this.spawnPickup('diamond', enemy.x + 0.5, enemy.z);
      else if (roll < 0.16) this.spawnPickup('medkit', enemy.x - 0.5, enemy.z);
      else if (roll < 0.23) this.spawnPickup('energy', enemy.x, enemy.z + 0.5);
      else if (roll < 0.27) this.spawnPickup('damage', enemy.x, enemy.z - 0.5);
    }
  }

  private damagePlayer(amount: number): void {
    if (this.invulnTimer > 0 || this.modeState !== 'playing') return;
    if (this.gameMode === 'practice') {
      amount = Math.max(1, Math.floor(amount * 0.25));
    }

    let rem = amount;
    if (this.pShield > 0) {
      const absorbed = Math.min(this.pShield, rem);
      this.pShield -= absorbed;
      rem -= absorbed;
    }

    if (rem > 0) {
      this.pHp = Math.max(0, this.pHp - rem);
      this.addPopup(this.px, 2.2, this.pz, rem, false, false);
      this.addShake(0.32);
      this.invulnTimer = 0.35;
    }

    if (this.pHp <= 0) {
      this.finishRun(false);
    }
  }

  private finishRun(victory: boolean): void {
    if (this.modeState !== 'playing') return;
    this.modeState = 'paused';
    this.heldKeys.clear();
    this.mouseDown = false;
    soundEngine.stopMusic();
    if (victory) soundEngine.playVictory();

    const summary: RunSummary = {
      victory,
      mode: this.gameMode,
      environment: this.currentEnvDef.id,
      score: this.score,
      wave: this.wave,
      kills: this.kills,
      bossesDefeated: this.bossesDefeated,
      coinsEarned: this.coinsEarned + (victory ? 120 : 0),
      diamondsEarned: this.diamondsEarned + (victory ? 4 : 0),
      xpEarned: this.xpEarned + (victory ? 100 : 25),
      boxesOpened: this.boxesOpened,
      relicsFound: this.relicsFoundRun.length,
      critsLanded: this.critsLanded,
      durationSec: Math.round(this.runElapsed),
    };
    this.callbacks.onRunComplete(summary, [...this.relicsFoundRun]);
  }

  private updateSimulation(rawDt: number): void {
    const dt = Math.min(rawDt, 0.05);
    this.cycleTime += dt;

    if (dt > 0) {
      this.fpsSamples = THREE.MathUtils.lerp(this.fpsSamples, Math.min(60, 1 / dt), 0.1);
    }

    // Update Day/Night Cycle & Weather in both attract and playing modes
    if (this.builtEnv) {
      this.timeOfDayLabel = updateDayNightCycle(
        this.scene,
        this.keyLight,
        this.hemiLight,
        this.currentEnvDef,
        this.builtEnv.emissiveMaterials,
        this.cycleTime,
        this.settings.timeOfDay
      );

      for (const anim of this.builtEnv.animatedObjects) {
        if (anim.axis === 'y') anim.mesh.rotation.y += dt * anim.speed;
      }

      if (this.builtEnv.weatherPoints && this.builtEnv.weatherVelocities) {
        const posAttr = this.builtEnv.weatherPoints.geometry.getAttribute(
          'position'
        ) as THREE.BufferAttribute;
        const arr = posAttr.array as Float32Array;
        const vels = this.builtEnv.weatherVelocities;
        const isUpward =
          this.builtEnv.weatherType === 'spores' ||
          this.builtEnv.weatherType === 'steam' ||
          this.builtEnv.weatherType === 'ash';
        for (let i = 0; i < arr.length; i += 3) {
          arr[i] += vels[i] * dt;
          arr[i + 1] += vels[i + 1] * dt;
          arr[i + 2] += vels[i + 2] * dt;

          if (isUpward && arr[i + 1] > 28) {
            arr[i + 1] = 0.3;
            arr[i] = this.px + (Math.random() - 0.5) * 90;
            arr[i + 2] = this.pz + (Math.random() - 0.5) * 90;
          } else if (!isUpward && arr[i + 1] < 0) {
            arr[i + 1] = 28;
            arr[i] = this.px + (Math.random() - 0.5) * 90;
            arr[i + 2] = this.pz + (Math.random() - 0.5) * 90;
          }
        }
        posAttr.needsUpdate = true;
      }
    }

    if (this.modeState === 'attract') {
      // Smooth cinematic title orbit around the survivor
      if (this.playerRig) {
        this.playerRig.bodyPivot.position.y = Math.sin(this.cycleTime * 2) * 0.04;
        this.playerRig.group.rotation.y = Math.sin(this.cycleTime * 0.4) * 0.35;
      }
      const camAng = this.cycleTime * 0.16;
      const targetCamX = Math.sin(camAng) * 11.5;
      const targetCamZ = Math.cos(camAng) * 11.5;
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, targetCamX, 4, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, 4.6, 4, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, targetCamZ, 4, dt);
      this.camera.lookAt(0, 1.4, 0);
      return;
    }

    if (this.modeState !== 'playing') return;

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    this.runElapsed += dt;
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toastMessage = null;
    }
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }

    // Time attack countdown
    if (this.gameMode === 'time_attack') {
      this.timeAttackRemaining = Math.max(0, this.timeAttackRemaining - dt);
      if (this.timeAttackRemaining <= 0) {
        this.finishRun(true);
        return;
      }
    }

    // Cooldowns & energy regen
    const engRank = this.saveSnapshot.skills.energy_reactor ?? 0;
    const kinRank = this.saveSnapshot.skills.kinetic_thrusters ?? 0;
    this.pEnergy = Math.min(this.pMaxEnergy, this.pEnergy + dt * (11 + engRank * 2.2));
    this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    this.meleeAnimTimer = Math.max(0, this.meleeAnimTimer - dt);
    this.damageBoostTimer = Math.max(0, this.damageBoostTimer - dt);
    this.overdriveTimer = Math.max(0, this.overdriveTimer - dt);
    this.overdriveCooldown = Math.max(0, this.overdriveCooldown - dt);
    this.empCooldown = Math.max(0, this.empCooldown - dt);
    this.aegisCooldown = Math.max(0, this.aegisCooldown - dt);
    this.muzzleLight.intensity = THREE.MathUtils.damp(this.muzzleLight.intensity, 0, 22, dt);

    // Player movement
    const mv = this.getDesiredMoveVector();
    const isMoving = mv.x !== 0 || mv.z !== 0;
    const sprinting =
      (this.heldKeys.has('ShiftLeft') || this.heldKeys.has('ShiftRight')) &&
      isMoving &&
      this.pEnergy > 6;

    if (sprinting) {
      this.pEnergy = Math.max(0, this.pEnergy - dt * 10);
    }

    const baseSpeed = 8.4 * (1 + kinRank * 0.06) * (this.overdriveTimer > 0 ? 1.25 : 1);
    const speed = sprinting ? baseSpeed * 1.42 : baseSpeed;

    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      this.px += this.dashDirX * 26 * dt;
      this.pz += this.dashDirZ * 26 * dt;
    } else {
      this.px += mv.x * speed * dt;
      this.pz += mv.z * speed * dt;
    }

    // Jump with coyote time + jump buffer
    if (this.pGrounded) this.coyoteTimer = 0.12;
    else this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);

    if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer -= dt;
      if (this.coyoteTimer > 0) {
        this.pvy = 11.2;
        this.pGrounded = false;
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
        soundEngine.playJump();
      }
    }

    this.pvy -= 28 * dt;
    this.py += this.pvy * dt;
    if (this.py <= 0) {
      this.py = 0;
      this.pvy = 0;
      this.pGrounded = true;
    }

    if (this.builtEnv) {
      const resolved = this.resolveObstacleCollisions(
        this.px,
        this.pz,
        0.75,
        this.builtEnv.obstacles,
        this.builtEnv.arenaRadius
      );
      this.px = resolved.x;
      this.pz = resolved.z;
    }

    // Player Aim (Touch aim -> Mouse raycast -> Movement direction)
    if (Math.hypot(this.touchAimX, this.touchAimY) > 0.15) {
      this.pYaw = Math.atan2(this.touchAimX, this.touchAimY);
    } else if (this.hasMouseMoved) {
      const rect = this.renderer.domElement.getBoundingClientRect();
      _mouseNdc.x = ((this.mouseClientX - rect.left) / rect.width) * 2 - 1;
      _mouseNdc.y = -((this.mouseClientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_mouseNdc, this.camera);
      if (_raycaster.ray.intersectPlane(_aimPlane, _aimPoint)) {
        this.pYaw = Math.atan2(_aimPoint.x - this.px, _aimPoint.z - this.pz);
      }
    } else if (isMoving) {
      this.pYaw = Math.atan2(mv.x, mv.z);
    }

    // Footsteps & Rig animation
    if (this.playerRig) {
      this.playerRig.group.position.set(this.px, this.py, this.pz);
      this.playerRig.group.rotation.y = this.pYaw;

      if (isMoving && this.pGrounded && this.dashTimer <= 0) {
        this.walkAnimTime += dt * (sprinting ? 14 : 10);
        this.footstepTimer -= dt;
        if (this.footstepTimer <= 0) {
          soundEngine.playFootstep(sprinting);
          this.footstepTimer = sprinting ? 0.24 : 0.34;
        }
        const swing = Math.sin(this.walkAnimTime) * 0.65;
        this.playerRig.leftLeg.rotation.x = swing;
        this.playerRig.rightLeg.rotation.x = -swing;
        this.playerRig.leftArm.rotation.x = -swing * 0.5;
        this.playerRig.bodyPivot.position.y = Math.abs(Math.cos(this.walkAnimTime)) * 0.08;
      } else {
        this.playerRig.leftLeg.rotation.x = THREE.MathUtils.damp(this.playerRig.leftLeg.rotation.x, 0, 12, dt);
        this.playerRig.rightLeg.rotation.x = THREE.MathUtils.damp(this.playerRig.rightLeg.rotation.x, 0, 12, dt);
        this.playerRig.leftArm.rotation.x = THREE.MathUtils.damp(this.playerRig.leftArm.rotation.x, 0, 12, dt);
        this.playerRig.bodyPivot.position.y = THREE.MathUtils.damp(this.playerRig.bodyPivot.position.y, 0, 10, dt);
      }

      // Weapon arm aim / melee slash
      if (this.meleeAnimTimer > 0) {
        const t = 1 - this.meleeAnimTimer / 0.22;
        this.playerRig.rightArm.rotation.x = -Math.PI * 0.45;
        this.playerRig.rightArm.rotation.y = THREE.MathUtils.lerp(-1.2, 1.3, t);
      } else {
        this.playerRig.rightArm.rotation.x = THREE.MathUtils.damp(
          this.playerRig.rightArm.rotation.x,
          -Math.PI * 0.42,
          14,
          dt
        );
        this.playerRig.rightArm.rotation.y = THREE.MathUtils.damp(
          this.playerRig.rightArm.rotation.y,
          0,
          14,
          dt
        );
      }

      this.playerRig.thrusterGlow.visible = this.dashTimer > 0 || sprinting;
      this.playerRig.shieldDome.visible = this.pShield > 0;
      if (this.pShield > 0) this.playerRig.shieldDome.rotation.y += dt * 1.2;
      this.playerRig.overdriveRing.visible = this.overdriveTimer > 0;
      if (this.overdriveTimer > 0) this.playerRig.overdriveRing.rotation.z += dt * 2.5;
      this.playerRig.contactShadow.scale.setScalar(Math.max(0.55, 1 - this.py * 0.14));
    }

    // Firing
    if ((this.mouseDown || this.touchFiring || this.heldKeys.has('KeyJ')) && this.fireCooldown <= 0) {
      this.fireActiveWeapon();
    }

    // Wave Spawner & Progression
    if (this.waveSpawnRemaining > 0) {
      this.waveSpawnTimer -= dt;
      if (this.waveSpawnTimer <= 0) {
        const pool: EnemyArchetype[] =
          this.wave === 1
            ? ['rusher', 'rusher', 'shooter']
            : ['rusher', 'shooter', 'bruiser'];
        const pick = pool[Math.floor(Math.random() * pool.length)];
        this.spawnEnemy(pick);
        this.waveSpawnRemaining -= 1;
        this.waveSpawnTimer = this.gameMode === 'time_attack' ? 0.65 : 1.05;
      }
    } else if (this.enemies.length === 0) {
      // Wave cleared!
      if (this.waveClearDelay <= 0) {
        this.waveClearDelay = 1.6;
        if (this.gameMode === 'story' && this.wave >= 4) {
          this.finishRun(true);
          return;
        }
        if (this.gameMode === 'boss_challenge') {
          this.finishRun(true);
          return;
        }
      } else {
        this.waveClearDelay -= dt;
        if (this.waveClearDelay <= 0) {
          this.beginWave(this.wave + 1);
        }
      }
    }

    // Update Enemies AI
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      e.animTime += dt * 6;

      if (e.hitFlashTimer > 0) {
        e.hitFlashTimer -= dt;
        for (const m of e.rig.flashMaterials) {
          m.emissive.setHex(e.hitFlashTimer > 0 ? 0xffffff : 0x000000);
          m.emissiveIntensity = e.hitFlashTimer > 0 ? 0.75 : 0;
        }
      }

      if (e.stunTimer > 0) {
        e.stunTimer -= dt;
        (e.rig.telegraphRing.material as THREE.MeshBasicMaterial).opacity = 0;
        continue;
      }

      const dx = this.px - e.x;
      const dz = this.pz - e.z;
      const dist = Math.hypot(dx, dz) || 0.001;
      const dirX = dx / dist;
      const dirZ = dz / dist;
      e.rig.group.rotation.y = Math.atan2(dirX, dirZ);

      e.attackCooldown = Math.max(0, e.attackCooldown - dt);

      if (e.archetype === 'shooter') {
        const desiredDist = 14;
        if (dist > desiredDist + 2) {
          e.x += dirX * e.speed * dt;
          e.z += dirZ * e.speed * dt;
        } else if (dist < desiredDist - 3) {
          e.x -= dirX * e.speed * 0.75 * dt;
          e.z -= dirZ * e.speed * 0.75 * dt;
        } else {
          // Strafe
          e.x += -dirZ * e.speed * 0.55 * dt;
          e.z += dirX * e.speed * 0.55 * dt;
        }

        if (e.attackCooldown <= 0 && dist < 28) {
          if (e.windupTimer <= 0) {
            e.windupTimer = 0.45;
          } else {
            e.windupTimer -= dt;
            (e.rig.telegraphRing.material as THREE.MeshBasicMaterial).opacity = 0.75;
            if (e.windupTimer <= 0) {
              (e.rig.telegraphRing.material as THREE.MeshBasicMaterial).opacity = 0;
              e.attackCooldown = 2.1;
              this.spawnEnemyProjectile(e.x, 1.35, e.z, dirX, dirZ, 22, e.damage);
            }
          }
        }
        e.rig.body.position.y = Math.sin(e.animTime) * 0.15;
      } else if (e.archetype === 'boss') {
        if (e.hp < e.maxHp * 0.5 && e.bossPhase === 1) {
          e.bossPhase = 2;
          this.showToast(`${this.currentEnvDef.bossName} ENRAGED · PHASE 2`);
        }
        const phaseMult = e.bossPhase === 2 ? 1.3 : 1.0;

        if (dist > 4.2) {
          e.x += dirX * e.speed * phaseMult * dt;
          e.z += dirZ * e.speed * phaseMult * dt;
        }

        if (e.attackCooldown <= 0) {
          if (e.windupTimer <= 0) {
            e.windupTimer = 0.65;
          } else {
            e.windupTimer -= dt;
            (e.rig.telegraphRing.material as THREE.MeshBasicMaterial).opacity = 0.85;
            if (e.windupTimer <= 0) {
              (e.rig.telegraphRing.material as THREE.MeshBasicMaterial).opacity = 0;
              e.bossPatternIndex = (e.bossPatternIndex + 1) % 3;
              if (e.bossPatternIndex === 0) {
                // Radial 8-way plasma nova
                const count = e.bossPhase === 2 ? 12 : 8;
                for (let k = 0; k < count; k++) {
                  const ang = (k / count) * Math.PI * 2 + this.runElapsed;
                  this.spawnEnemyProjectile(
                    e.x,
                    1.6,
                    e.z,
                    Math.cos(ang),
                    Math.sin(ang),
                    19,
                    e.damage
                  );
                }
                e.attackCooldown = 2.4;
              } else if (e.bossPatternIndex === 1) {
                // Targeted 3-bolt spread
                const baseYaw = Math.atan2(dirX, dirZ);
                for (let s = -1; s <= 1; s++) {
                  const a = baseYaw + s * 0.22;
                  this.spawnEnemyProjectile(e.x, 1.6, e.z, Math.sin(a), Math.cos(a), 24, e.damage);
                }
                e.attackCooldown = 1.9;
              } else {
                // Shockwave slam if close + summon 1 rusher
                this.spawnShockwaveRing(e.x, e.z, 7.5, 0xef4444);
                if (dist < 7.5) this.damagePlayer(e.damage + 6);
                if (this.enemies.length < 10) this.spawnEnemy('rusher');
                e.attackCooldown = 2.6;
              }
            }
          }
        }
        e.rig.leftLimb.rotation.x = Math.sin(e.animTime * 0.7) * 0.45;
        e.rig.rightLimb.rotation.x = -Math.sin(e.animTime * 0.7) * 0.45;
      } else {
        // Rusher & Bruiser melee chase
        if (dist > e.radius + 0.9) {
          e.x += dirX * e.speed * dt;
          e.z += dirZ * e.speed * dt;
        } else if (e.attackCooldown <= 0) {
          if (e.windupTimer <= 0) {
            e.windupTimer = e.archetype === 'bruiser' ? 0.5 : 0.28;
          } else {
            e.windupTimer -= dt;
            (e.rig.telegraphRing.material as THREE.MeshBasicMaterial).opacity = 0.8;
            if (e.windupTimer <= 0) {
              (e.rig.telegraphRing.material as THREE.MeshBasicMaterial).opacity = 0;
              e.attackCooldown = e.archetype === 'bruiser' ? 1.5 : 1.05;
              if (dist < e.radius + 1.8) {
                this.damagePlayer(e.damage);
              }
            }
          }
        }
        e.rig.leftLimb.rotation.x = Math.sin(e.animTime) * 0.6;
        e.rig.rightLimb.rotation.x = -Math.sin(e.animTime) * 0.6;
      }

      // Soft separation between enemies
      for (let j = i + 1; j < this.enemies.length; j++) {
        const o = this.enemies[j];
        const sdx = e.x - o.x;
        const sdz = e.z - o.z;
        const sdist = Math.hypot(sdx, sdz);
        const minSep = e.radius + o.radius;
        if (sdist < minSep && sdist > 0.001) {
          const push = ((minSep - sdist) * 0.5) / sdist;
          e.x += sdx * push;
          e.z += sdz * push;
          o.x -= sdx * push;
          o.z -= sdz * push;
        }
      }

      if (this.builtEnv) {
        const res = this.resolveObstacleCollisions(
          e.x,
          e.z,
          e.radius,
          this.builtEnv.obstacles,
          this.builtEnv.arenaRadius
        );
        e.x = res.x;
        e.z = res.z;
      }

      e.rig.group.position.set(e.x, 0, e.z);
    }

    // Update Projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.mesh.position.set(p.x, p.y, p.z);

      let remove = p.life <= 0;

      // Obstacle hit check
      if (!remove && this.builtEnv) {
        for (const o of this.builtEnv.obstacles) {
          if (Math.hypot(p.x - o.x, p.z - o.z) < o.radius) {
            remove = true;
            this.spawnBurst(p.x, p.y, p.z, 0x38bdf8, 4, 4);
            break;
          }
        }
      }

      if (!remove && p.isPlayer) {
        for (let ei = this.enemies.length - 1; ei >= 0; ei--) {
          const e = this.enemies[ei];
          if (p.hitIds.has(e.id)) continue;
          if (Math.hypot(p.x - e.x, p.z - e.z) <= e.radius + 0.45) {
            p.hitIds.add(e.id);
            if (p.isExplosive) {
              this.spawnShockwaveRing(p.x, p.z, 5.2, 0xef4444);
              this.spawnBurst(p.x, 1.0, p.z, 0xf59e0b, 16, 10);
              soundEngine.playExplosion(false);
              this.addShake(0.25);
              for (let k = this.enemies.length - 1; k >= 0; k--) {
                const splash = this.enemies[k];
                if (Math.hypot(p.x - splash.x, p.z - splash.z) <= 5.2 + splash.radius) {
                  this.damageEnemy(splash, p.damage, p.isCrit);
                }
              }
              remove = true;
              break;
            } else {
              this.damageEnemy(e, p.damage, p.isCrit);
              if (!p.isPiercing) {
                remove = true;
                break;
              }
            }
          }
        }
      } else if (!remove && !p.isPlayer) {
        if (Math.hypot(p.x - this.px, p.z - this.pz) < 0.85 && this.py < 1.6) {
          this.damagePlayer(p.damage);
          remove = true;
        }
      }

      if (remove) {
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }

    // Update Pickups & Mystery Boxes
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.mesh.rotation.y += dt * 1.8;
      pk.mesh.position.y = Math.sin(this.runElapsed * 3 + pk.bobOffset) * 0.12;

      const dx = this.px - pk.x;
      const dz = this.pz - pk.z;
      const dist = Math.hypot(dx, dz);

      // Magnetic pull for coins/diamonds
      if ((pk.kind === 'coin' || pk.kind === 'diamond') && dist < 7.5 && dist > 0.1) {
        pk.x += (dx / dist) * 14 * dt;
        pk.z += (dz / dist) * 14 * dt;
        pk.mesh.position.x = pk.x;
        pk.mesh.position.z = pk.z;
      }

      if (dist < 1.65) {
        this.collectPickup(pk);
        this.scene.remove(pk.mesh);
        this.pickups.splice(i, 1);
      }
    }

    // Update Particles & Slash Arcs
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.vy -= 18 * dt;
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y = Math.max(0.05, pt.mesh.position.y + pt.vy * dt);
      pt.mesh.position.z += pt.vz * dt;
      pt.mesh.scale.setScalar(Math.max(0.01, pt.life / pt.maxLife));
      if (pt.life <= 0) {
        this.scene.remove(pt.mesh);
        this.particles.splice(i, 1);
      }
    }

    for (let i = this.slashArcs.length - 1; i >= 0; i--) {
      const s = this.slashArcs[i];
      s.life -= dt;
      const t = 1 - Math.max(0, s.life) / s.maxLife;
      const targetScale = (s.mesh.userData.targetScale as number) || 4;
      s.mesh.scale.setScalar(1 + t * targetScale);
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.85;
      if (s.life <= 0) {
        this.scene.remove(s.mesh);
        s.mesh.geometry.dispose();
        (s.mesh.material as THREE.Material).dispose();
        this.slashArcs.splice(i, 1);
      }
    }

    // Update floating damage popups
    for (let i = this.popups.length - 1; i >= 0; i--) {
      this.popups[i].age += dt;
      this.popups[i].y -= dt * 36;
      if (this.popups[i].age > 0.75) {
        this.popups.splice(i, 1);
      }
    }

    // Smooth camera follow + decaying shake
    this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 2.2);
    const sx = (Math.random() - 0.5) * this.shakeIntensity * 1.1;
    const sz = (Math.random() - 0.5) * this.shakeIntensity * 1.1;

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.px + sx, 7.5, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, 17.5, 7.5, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.pz + 15.5 + sz, 7.5, dt);
    this.camera.lookAt(this.px, 1.0, this.pz - 0.8);

    // Emit throttled HUD snapshot (~30Hz so React HUD stays super responsive without choking main thread)
    this.hudThrottle += dt;
    if (this.hudThrottle >= 0.033) {
      this.hudThrottle = 0;
      this.emitHud();
    }
  }

  private spawnEnemyProjectile(
    x: number,
    y: number,
    z: number,
    dirX: number,
    dirZ: number,
    speed: number,
    damage: number
  ): void {
    const mat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const mesh = new THREE.Mesh(this.projGeo, mat);
    mesh.scale.setScalar(1.25);
    mesh.position.set(x, y, z);
    this.scene.add(mesh);

    this.projectiles.push({
      mesh,
      x,
      y,
      z,
      vx: dirX * speed,
      vy: 0,
      vz: dirZ * speed,
      damage,
      isPlayer: false,
      isCrit: false,
      isExplosive: false,
      isPiercing: false,
      life: 2.4,
      hitIds: new Set<number>(),
    });
  }

  private collectPickup(pk: ActivePickup): void {
    if (pk.kind === 'coin') {
      const val = 10 + Math.floor(this.wave * 1.5);
      this.coinsEarned += val;
      this.score += 20;
      soundEngine.playPickup('coin');
      this.addPopup(pk.x, 1.5, pk.z, val, false, false, `+${val}C`);
    } else if (pk.kind === 'diamond') {
      this.diamondsEarned += 1;
      this.score += 120;
      soundEngine.playPickup('diamond');
      this.addPopup(pk.x, 1.8, pk.z, 1, true, false, '+1 GEM');
    } else if (pk.kind === 'medkit') {
      const heal = 35;
      this.pHp = Math.min(this.pMaxHp, this.pHp + heal);
      soundEngine.playPickup('powerup');
      this.addPopup(pk.x, 1.6, pk.z, heal, false, true);
    } else if (pk.kind === 'energy') {
      this.pEnergy = Math.min(this.pMaxEnergy, this.pEnergy + 45);
      soundEngine.playPickup('powerup');
      this.addPopup(pk.x, 1.6, pk.z, 45, false, false, '+ENERGY');
    } else if (pk.kind === 'damage') {
      this.damageBoostTimer = 10;
      soundEngine.playPickup('powerup');
      this.showToast('DAMAGE SURGE +35% (10s)');
    } else if (pk.kind === 'mystery_box') {
      this.boxesOpened += 1;
      const coinBonus = 45 + Math.floor(Math.random() * 40);
      const gemBonus = Math.random() < 0.6 ? 2 : 1;
      this.coinsEarned += coinBonus;
      this.diamondsEarned += gemBonus;
      this.xpEarned += 35;
      this.pHp = Math.min(this.pMaxHp, this.pHp + 25);
      this.damageBoostTimer = Math.max(this.damageBoostTimer, 8);
      soundEngine.playPickup('box');
      this.spawnBurst(pk.x, 1.2, pk.z, 0xa855f7, 18, 9);
      this.showToast(`MYSTERY BOX: +${coinBonus} Coins, +${gemBonus} Gems & Boost!`);
    } else if (pk.kind === 'relic' && pk.relicId) {
      this.relicsFoundRun.push(pk.relicId);
      this.xpEarned += 60;
      this.diamondsEarned += 2;
      soundEngine.playPickup('box');
      this.spawnBurst(pk.x, 1.4, pk.z, 0x22d3ee, 20, 9);
      this.showToast('HIDDEN DATA RELIC RECOVERED (+2 Gems)');
    }
  }

  private emitHud(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;

    let bossInfo: HudSnapshot['boss'] = null;
    const screenEnemies: EnemySnapshot[] = [];
    const minimapEnemies: HudSnapshot['minimapEnemies'] = [];

    for (const e of this.enemies) {
      minimapEnemies.push({ x: e.x, z: e.z, isBoss: e.archetype === 'boss' });
      if (e.archetype === 'boss') {
        bossInfo = {
          name: this.currentEnvDef.bossName,
          title: this.currentEnvDef.bossTitle,
          hp: Math.max(0, e.hp),
          maxHp: e.maxHp,
          phase: e.bossPhase,
        };
      }
      if (e.hp < e.maxHp && e.archetype !== 'boss') {
        _projVec.set(e.x, 2.35, e.z).project(this.camera);
        const visibleOnScreen =
          _projVec.z < 1 &&
          _projVec.x >= -1.05 &&
          _projVec.x <= 1.05 &&
          _projVec.y >= -1.05 &&
          _projVec.y <= 1.05;
        if (visibleOnScreen) {
          screenEnemies.push({
            id: e.id,
            x: e.x,
            z: e.z,
            hp: Math.max(0, e.hp),
            maxHp: e.maxHp,
            isBoss: false,
            screenX: ((_projVec.x + 1) / 2) * w,
            screenY: ((-_projVec.y + 1) / 2) * h,
            visibleOnScreen: true,
          });
        }
      }
    }

    const minimapBoxes: HudSnapshot['minimapBoxes'] = [];
    const minimapRelics: HudSnapshot['minimapRelics'] = [];
    for (const pk of this.pickups) {
      if (pk.kind === 'mystery_box') minimapBoxes.push({ x: pk.x, z: pk.z });
      else if (pk.kind === 'relic') minimapRelics.push({ x: pk.x, z: pk.z });
    }

    let objectiveText = '';
    if (this.gameMode === 'story') {
      objectiveText =
        this.wave < 4
          ? `Story Ch.${this.currentEnvDef.chapterNumber}: Clear Wave ${this.wave}/3`
          : `Defeat ${this.currentEnvDef.bossName}`;
    } else if (this.gameMode === 'endless') {
      objectiveText = `Endless Survival · Wave ${this.wave}`;
    } else if (this.gameMode === 'boss_challenge') {
      objectiveText = `Boss Showdown: ${this.currentEnvDef.bossName}`;
    } else if (this.gameMode === 'time_attack') {
      objectiveText = `Time Attack Blitz · Maximize Eliminations`;
    } else {
      objectiveText = `Practice Arena · Free Combat Training`;
    }

    const kinRank = this.saveSnapshot.skills.kinetic_thrusters ?? 0;

    this.callbacks.onHudUpdate({
      hp: Math.ceil(this.pHp),
      maxHp: this.pMaxHp,
      energy: Math.round(this.pEnergy),
      maxEnergy: this.pMaxEnergy,
      shield: Math.round(this.pShield),
      wave: this.wave,
      kills: this.kills,
      score: this.score,
      combo: this.combo,
      comboTimer: this.comboTimer,
      coinsEarned: this.coinsEarned,
      diamondsEarned: this.diamondsEarned,
      xpEarned: this.xpEarned,
      timeRemaining: this.timeAttackRemaining,
      elapsedTime: this.runElapsed,
      timeOfDayLabel: this.timeOfDayLabel,
      objectiveText,
      activeWeapon: this.activeWeapon,
      overdriveActive: this.overdriveTimer > 0,
      overdriveRemaining: this.overdriveTimer,
      empCooldown: this.empCooldown,
      empMaxCooldown: 8.0,
      overdriveCooldown: this.overdriveCooldown,
      overdriveMaxCooldown: 14.0,
      aegisCooldown: this.aegisCooldown,
      aegisMaxCooldown: 15.0,
      dashCooldown: this.dashCooldown,
      dashMaxCooldown: Math.max(0.75, 1.4 - kinRank * 0.11),
      boss: bossInfo,
      playerPos: { x: this.px, z: this.pz, yaw: this.pYaw },
      minimapEnemies,
      minimapBoxes,
      minimapRelics,
      screenEnemies,
      popups: this.popups.map((p) => ({ ...p })),
      toastMessage: this.toastMessage,
      fpsEstimate: Math.round(this.fpsSamples),
    });
  }

  // Event Handlers
  private onKeyDown = (e: KeyboardEvent) => {
    this.heldKeys.add(e.code);
    if (this.modeState !== 'playing') return;

    if (e.code === 'Space') {
      e.preventDefault();
      this.triggerJump();
    } else if (e.code === 'KeyE') {
      this.triggerDash();
    } else if (e.code === 'KeyR') {
      this.triggerAbility('emp');
    } else if (e.code === 'KeyF') {
      this.triggerAbility('overdrive');
    } else if (e.code === 'KeyC') {
      this.triggerAbility('aegis');
    } else if (e.code === 'Escape') {
      this.callbacks.onPauseRequested();
    } else if (e.code === 'Digit1') {
      this.switchWeapon('pulse_rifle');
    } else if (e.code === 'Digit2') {
      this.switchWeapon('cyber_katana');
    } else if (e.code === 'Digit3') {
      this.switchWeapon('scatter_blaster');
    } else if (e.code === 'Digit4') {
      this.switchWeapon('rail_piercer');
    } else if (e.code === 'Digit5') {
      this.switchWeapon('plasma_nova');
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.heldKeys.delete(e.code);
  };

  private onPointerMove = (e: PointerEvent) => {
    this.mouseClientX = e.clientX;
    this.mouseClientY = e.clientY;
    this.hasMouseMoved = true;
  };

  private onPointerDown = (e: PointerEvent) => {
    if (this.modeState !== 'playing') return;
    if (e.button === 0) {
      this.mouseDown = true;
      this.mouseClientX = e.clientX;
      this.mouseClientY = e.clientY;
      this.hasMouseMoved = true;
    } else if (e.button === 2) {
      this.triggerDash();
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    if (e.button === 0) this.mouseDown = false;
  };

  private onContextMenu = (e: MouseEvent) => {
    if (this.modeState === 'playing') e.preventDefault();
  };

  private onWindowBlur = () => {
    this.heldKeys.clear();
    this.mouseDown = false;
  };

  private onResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    window.addEventListener('resize', this.onResize);
    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointerup', this.onPointerUp);
    canvas.addEventListener('contextmenu', this.onContextMenu);
    canvas.addEventListener('webglcontextlost', this.onContextLost);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
    gl.flush();
    if (!sync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const poll = () => {
      if (this.disposed) return;
      const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop(): void {
    this.clock.getDelta();
    const tick = () => {
      if (this.disposed) return;
      const rawDt = this.clock.getDelta();
      this.updateSimulation(rawDt);
      this.renderer.render(this.scene, this.camera);
      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };
    if (this.isSoftwareGl) {
      this.frameId = window.setTimeout(tick, 16);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    soundEngine.stopMusic();

    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('pointerup', this.onPointerUp);
    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointermove', this.onPointerMove);
    canvas.removeEventListener('pointerdown', this.onPointerDown);
    canvas.removeEventListener('contextmenu', this.onContextMenu);
    canvas.removeEventListener('webglcontextlost', this.onContextLost);

    this.clearDynamicEntities();
    if (this.builtEnv) {
      this.builtEnv.disposables.forEach((d) => d.dispose());
    }
    this.projGeo.dispose();
    this.particleGeo.dispose();
    this.renderer.dispose();
    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }
}
