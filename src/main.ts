import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

import { bus } from './core/EventBus';
import { SaveSystem } from './core/SaveSystem';
import { Settings } from './core/Settings';
import { QuestSystem } from './systems/QuestSystem';
import { InventorySystem } from './systems/InventorySystem';
import { DialogueSystem } from './systems/DialogueSystem';
import { Player } from './world/Player';
import { Town } from './world/Town';
import { Slime } from './world/Enemy';
import { NPC } from './world/NPC';
import { Sky } from './world/Sky';
import { Particles } from './world/Particles';
import { MobileControls } from './ui/MobileControls';
import { InventoryUI } from './ui/InventoryUI';
import { MenuUI } from './ui/MenuUI';
import { audio } from './audio/AudioManager';

Settings.load();

interface GameState {
  playerPos: { x: number; y: number; z: number; hp: number; level: number; xp: number; gold: number };
  inventory: Array<{ id: string; count: number }>;
  quests: Record<string, number>;
}

let state: GameState = {
  playerPos: { x: 0, y: 0, z: 0, hp: 100, level: 1, xp: 0, gold: 0 },
  inventory: [], quests: {},
};
const saved = SaveSystem.load();
if (saved) {
  state = {
    playerPos: { ...saved.player, gold: (saved.player as any).gold ?? 0, hp: saved.player.hp || 100 },
    inventory: saved.inventory,
    quests: saved.quests,
  };
  state.playerPos.y = 0;
  if (state.playerPos.hp <= 0) state.playerPos.hp = 100;
}

const quests = new QuestSystem(state.quests);
const inventory = new InventorySystem(state.inventory);

let renderer: THREE.WebGLRenderer | null = null;
let composer: EffectComposer | null = null;
let bloomPass: UnrealBloomPass | null = null;
let fxaaPass: ShaderPass | null = null;
let scene: THREE.Scene | null = null;
let camera: THREE.PerspectiveCamera | null = null;
let player: Player | null = null;
let town: Town | null = null;
let sky: Sky | null = null;
let particles: Particles | null = null;
let controls: MobileControls | null = null;
const slimes: Slime[] = [];
const npcs: NPC[] = [];
const keys: Record<string, boolean> = {};
let animationId = 0;
let hudEl: HTMLElement;
let lastTime = 0;
let elapsed = 0;
let stepTimer = 0;
let nearNPC: NPC | null = null;
let inputLocked = false;
let cameraYaw = 0;
let cameraDistance = 11;
let camPitch = 0.55;
let fpsLimit: number = Settings.data.fpsLimit;
let minFrame = 1000 / fpsLimit;
let lastRenderTime = 0;
let regenTimer = 0;
let useJoystick = false;

function initScene() {
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.85;
  document.body.appendChild(renderer.domElement);

  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xbfdcf0, 0.006);

  // IBL: окружение для мягких отражений и объёма
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.5;

  camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 0.1, 300);
  camera.position.set(0, 9, 13);
  camera.lookAt(0, 1.5, 0);

  sky = new Sky();
  scene.add(sky.mesh);

  // Свет: тёплое солнце + холодное небо/земля
  scene.add(new THREE.HemisphereLight(0xcfe4ff, 0x4a6a3a, 0.45));
  const sun = new THREE.DirectionalLight(0xfff0d0, 1.1);
  sun.position.set(40, 60, 25);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -70; sun.shadow.camera.right = 70;
  sun.shadow.camera.top = 70; sun.shadow.camera.bottom = -70;
  sun.shadow.camera.far = 200;
  sun.shadow.bias = -0.0005;
  scene.add(sun);

  town = new Town();
  scene.add(town.group);

  player = new Player(state.playerPos);
  scene.add(player.group);

  town.npcSpawns.forEach(s => {
    const npc = new NPC(s.x, s.z, s.color, s.dialogue, s.quest, s.dialogue);
    npcs.push(npc);
    scene?.add(npc.mesh);
  });
  town.enemySpawns.forEach(s => {
    const sl = new Slime(s.x, s.z);
    slimes.push(sl);
    scene?.add(sl.mesh);
  });

  particles = new Particles(220);
  scene.add(particles.points);

  // === POST-PROCESSING ===
  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));


  // Bloom — свечение окон/фонарей/меча
  bloomPass = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.15, 0.4, 0.95);
  bloomPass.enabled = Settings.data.quality !== 'low';
  composer.addPass(bloomPass);

  // FXAA — сглаживание
  fxaaPass = new ShaderPass(FXAAShader);
  fxaaPass.material.uniforms['resolution'].value.set(1 / innerWidth, 1 / innerHeight);
  composer.addPass(fxaaPass);

  composer.addPass(new OutputPass());

  controls = new MobileControls();
  const invUI = new InventoryUI(inventory);
  const menuUI = new MenuUI();
  new DialogueSystem();

  controls.onJump = () => { if (!inputLocked) { player?.jump(); audio.jump(); } };
  controls.onCrouch = (d) => { if (!inputLocked) player?.setCrouch(d); };
  controls.onAttack = () => {
    if (inputLocked || !player) return;
    player.attack(); audio.attack();
    const p = player.group.position;
    slimes.forEach(sl => {
      if (!sl.alive) return;
      if (sl.mesh.position.distanceTo(p) < 2.6) { sl.takeDamage(15); audio.hit(); }
    });
  };
  controls.onInventory = () => { invUI.toggle(); audio.ui(); };
  controls.onMenu = () => { menuUI.toggle(); audio.ui(); };
  controls.onInteract = () => { if (nearNPC) { nearNPC.interact(); nearNPC = null; } };

  hudEl = document.getElementById('hud')!;

  addEventListener('keydown', e => {
    keys[e.key.toLowerCase()] = true;
    useJoystick = false;
    if (e.code === 'Space') { player?.jump(); audio.jump(); }
    if (e.key.toLowerCase() === 'c') player?.setCrouch(true);
    if (e.key.toLowerCase() === 'f') controls?.onAttack?.();
    if (e.key.toLowerCase() === 'e') controls?.onInteract?.();
    audio.startMusic();
  });
  addEventListener('keyup', e => {
    keys[e.key.toLowerCase()] = false;
    if (e.key.toLowerCase() === 'c') player?.setCrouch(false);
  });
  addEventListener('touchstart', () => { useJoystick = true; audio.startMusic(); }, { once: true });
  addEventListener('resize', onResize);

  const applyQuality = (q: 'low' | 'mid' | 'high') => {
    if (!renderer) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, q === 'low' ? 1 : q === 'mid' ? 1.5 : 2));
    renderer.shadowMap.enabled = q !== 'low' && Settings.data.shadows;
    if (bloomPass) bloomPass.enabled = q !== 'low';
    if (scene) scene.fog = q === 'low'
      ? new THREE.FogExp2(0xbfdcf0, 0.012)
      : new THREE.FogExp2(0xbfdcf0, 0.006);
  };
  applyQuality(Settings.data.quality);
  bus.on<any>('settings:quality', applyQuality);
  bus.on<boolean>('settings:shadows', v => { if (renderer) renderer.shadowMap.enabled = v; });
  bus.on<number>('settings:fps', v => { fpsLimit = Number(v); minFrame = 1000 / Number(v); });

  bus.on<any>('input:lock', (v: boolean) => { inputLocked = v; });
  bus.on<{ amount: number }>('player:damage', ({ amount }) => {
    state.playerPos.hp = Math.max(0, state.playerPos.hp - amount);
    audio.damage();
    if (state.playerPos.hp <= 0) respawn();
  });
  bus.on<{ amount: number }>('player:heal', ({ amount }) => {
    state.playerPos.hp = Math.min(100, state.playerPos.hp + amount);
  });
  bus.on<{ x: number; z: number }>('enemy:killed', () => {
    quests.start('slimes');
    bus.emit('quest:progress', { questId: 'slimes', amount: 1 });
  });
  bus.on<{ questId: string }>('quest:start', ({ questId }) => { quests.start(questId); });
  bus.on<any>('quest:complete', ({ reward }) => {
    if (reward?.xp) {
      state.playerPos.xp += reward.xp;
      while (state.playerPos.xp >= 100) { state.playerPos.xp -= 100; state.playerPos.level++; }
    }
    if (reward?.gold) state.playerPos.gold += reward.gold;
    if (reward?.item) bus.emit('item:add', reward.item);
    audio.quest();
  });

  if (inventory.getItems().length === 0) {
    bus.emit('item:add', { id: 'potion', count: 2 });
    bus.emit('item:add', { id: 'bread', count: 3 });
    bus.emit('item:add', { id: 'sword', count: 1 });
  }

  const enforceLandscape = () => {
    const rot = innerHeight > innerWidth;
    if (rot) {
      document.body.style.transform = 'rotate(90deg)';
      document.body.style.transformOrigin = 'left top';
      document.body.style.width = `${innerHeight}px`;
      document.body.style.height = `${innerWidth}px`;
      document.body.style.position = 'fixed';
      document.body.style.top = '0';
      document.body.style.left = `${innerWidth}px`;
    } else {
      document.body.style.transform = '';
      document.body.style.transformOrigin = '';
      document.body.style.width = '';
      document.body.style.height = '';
      document.body.style.position = '';
      document.body.style.top = '';
      document.body.style.left = '';
    }
    onResize();
  };
  enforceLandscape();
  addEventListener('resize', enforceLandscape);
}

function respawn(): void {
  state.playerPos.hp = 100;
  state.playerPos.x = 0; state.playerPos.z = 0;
  if (player) player.group.position.set(0, 0, 0);
}

function onResize() {
  if (!camera || !renderer) return;
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  if (composer) composer.setSize(innerWidth, innerHeight);
  if (fxaaPass) fxaaPass.material.uniforms['resolution'].value.set(1 / innerWidth, 1 / innerHeight);
}

function updateHud() {
  if (!hudEl) return;
  hudEl.textContent = `❤️ ${state.playerPos.hp} | ⭐ Ур.${state.playerPos.level} | ✨ ${state.playerPos.xp} | 💰 ${state.playerPos.gold}`;
}

function animate(time: number) {
  animationId = requestAnimationFrame(animate);

  if (time - lastRenderTime < minFrame - 1) return;
  lastRenderTime = time;

  const delta = Math.min((time - lastTime) / 1000, 0.1);
  lastTime = time;
  elapsed += delta;

  if (!player || !renderer || !scene || !camera || !controls || !town) return;

  sky?.update(elapsed);

  const cd = controls.consumeCameraDelta();
  const sens = Settings.data.sensitivity;
  cameraYaw += cd.x * 0.005 * sens;
  camPitch = Math.max(0.25, Math.min(1.0, camPitch - cd.y * 0.003 * sens));

  const pinch = controls.consumePinchDelta();
  if (pinch !== 0) cameraDistance = Math.max(6, Math.min(18, cameraDistance + pinch * 0.05));

  const running = keys['shift'] || controls.running;
  const crouching = player.crouching;
  const speed = inputLocked ? 0 : crouching ? 0.045 : running ? 0.2 : 0.1;

  let moveX = 0, moveZ = 0;
  if (useJoystick) {
    moveX = controls.state.x;
    moveZ = controls.state.z;
  } else {
    if (keys['a'] || keys['arrowleft']) moveX -= 1;
    if (keys['d'] || keys['arrowright']) moveX += 1;
    if (keys['w'] || keys['arrowup']) moveZ -= 1;
    if (keys['s'] || keys['arrowdown']) moveZ += 1;
  }
  const mag = Math.hypot(moveX, moveZ);
  if (mag > 1) { moveX /= mag; moveZ /= mag; }

  const forwardX = -Math.sin(cameraYaw);
  const forwardZ = -Math.cos(cameraYaw);
  const rightX = Math.cos(cameraYaw);
  const rightZ = -Math.sin(cameraYaw);

  const worldDX = (moveX * rightX + (-moveZ) * forwardX) * speed;
  const worldDZ = (moveX * rightZ + (-moveZ) * forwardZ) * speed;

  const p = player.group.position;
  const tryX = p.x + worldDX;
  const tryZ = p.z + worldDZ;
  if (!town.isBlocked(tryX, tryZ)) {
    p.x = tryX; p.z = tryZ;
  } else {
    if (Math.abs(worldDX) > 0.0001 && !town.isBlocked(tryX, p.z)) p.x = tryX;
    if (Math.abs(worldDZ) > 0.0001 && !town.isBlocked(p.x, tryZ)) p.z = tryZ;
  }

  const moving = Math.hypot(worldDX, worldDZ) > 0.001;
  player.move(moving ? worldDX : 0, moving ? worldDZ : 0, running);
  player.update(delta);

  if (moving) {
    stepTimer += delta;
    if (stepTimer > (running ? 0.25 : 0.4)) { stepTimer = 0; audio.step(); }
  }

  regenTimer += delta;
  if (regenTimer > 3 && state.playerPos.hp < 100) {
    regenTimer = 0;
    state.playerPos.hp = Math.min(100, state.playerPos.hp + 2);
  }

  const camX = p.x - (-Math.sin(cameraYaw)) * cameraDistance * Math.cos(camPitch);
  const camZ = p.z - (-Math.cos(cameraYaw)) * cameraDistance * Math.cos(camPitch);
  const camY = 1.6 + cameraDistance * Math.sin(camPitch);
  camera.position.x += (camX - camera.position.x) * 0.15;
  camera.position.y += (camY - camera.position.y) * 0.15;
  camera.position.z += (camZ - camera.position.z) * 0.15;
  camera.lookAt(p.x, 1.6, p.z);

  particles?.update(delta, p.x, p.z);

  nearNPC = null;
  npcs.forEach(npc => {
    npc.update(delta, p);
    if (npc.mesh.position.distanceTo(p) < 2.4 && !nearNPC) nearNPC = npc;
  });
  const ib = (window as any).__interactBtn as HTMLButtonElement | undefined;
  if (ib) ib.style.display = nearNPC ? 'block' : 'none';

  slimes.forEach(sl => sl.update(delta, p));

  state.playerPos.x = p.x;
  state.playerPos.y = p.y;
  state.playerPos.z = p.z;

  updateHud();
  if (composer) composer.render();
  else renderer.render(scene, camera);
}

function disposeScene() {
  cancelAnimationFrame(animationId);
  removeEventListener('resize', onResize);
  if (renderer) { renderer.dispose(); renderer.domElement.remove(); }
  scene = null; camera = null; renderer = null; player = null; composer = null;
}

initScene();
requestAnimationFrame(animate);

setInterval(() => {
  SaveSystem.save({
    player: state.playerPos as any,
    inventory: inventory.getItems(),
    quests: quests.getProgress(),
  });
}, 5000);

if (import.meta.hot) {
  import.meta.hot.accept(() => { console.log('[HMR] Обновлено'); });
  import.meta.hot.dispose(() => { disposeScene(); });
}
