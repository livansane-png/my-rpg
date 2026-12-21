import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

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
let stepTimer = 0;
let nearNPC: NPC | null = null;
let inputLocked = false;
// Камера смотрит СЗАДИ героя. yaw = угол поворота камеры вокруг игрока.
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
  renderer.toneMappingExposure = 1.1;
  document.body.appendChild(renderer.domElement);

  scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x9ec8e8, 45, 95);

  camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 0.1, 300);
  camera.position.set(0, 9, 13);
  camera.lookAt(0, 1.5, 0);

  sky = new Sky();
  scene.add(sky.mesh);

  scene.add(new THREE.HemisphereLight(0xbfd8ff, 0x4a6a3a, 0.7));
  const sun = new THREE.DirectionalLight(0xfff0cc, 1.6);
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
    npcs.push(npc); scene?.add(npc.mesh);
  });
  town.enemySpawns.forEach(s => {
    const sl = new Slime(s.x, s.z);
    slimes.push(sl); scene?.add(sl.mesh);
  });

  particles = new Particles(220);
  scene.add(particles.points);

  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  bloomPass = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.35, 0.5, 0.85);
  composer.addPass(bloomPass);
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
  controls.onInteract = () => {
    if (nearNPC) { nearNPC.interact(); nearNPC = null; }
  };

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
  addEventListener('touchstart', () => {
    useJoystick = true;
    audio.startMusic();
  }, { once: true });
  addEventListener('resize', onResize);

  const applyQuality = (q: 'low' | 'mid' | 'high') => {
    if (!renderer) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, q === 'low' ? 1 : q === 'mid' ? 1.5 : 2));
    renderer.shadowMap.enabled = q !== 'low' && Settings.data.shadows;
    if (bloomPass) bloomPass.enabled = q !== 'low';
    if (scene) scene.fog = q === 'low' ? new THREE.Fog(0x9ec8e8, 20, 55) : new THREE.Fog(0x9ec8e8, 45, 95);
  };
  applyQuality(Settings.data.quality);
  bus.on<any>('settings:quality', applyQuality);
  bus.on<boolean>('settings:shadows', v => { if (renderer) renderer.shadowMap.enabled = v; });
  bus.on<number>('settings:fps', v => { fpsLimit = v; minFrame = 1000 / v; });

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

  if (!player || !renderer || !scene || !camera || !controls || !town) return;

  // === КАМЕРА ===
  // Свайп вправо → yaw увеличивается → камера вращается вправо относительно игрока
  const cd = controls.consumeCameraDelta();
  const sens = Settings.data.sensitivity;
  cameraYaw -= cd.x * 0.005 * sens;
  camPitch = Math.max(0.25, Math.min(1.0, camPitch + cd.y * 0.003 * sens));

  const pinch = controls.consumePinchDelta();
  if (pinch !== 0) cameraDistance = Math.max(6, Math.min(18, cameraDistance + pinch * 0.05));

  // === ВВОД ===
  const running = keys['shift'] || controls.running;
  const crouching = player.crouching;
  const speed = inputLocked ? 0 : crouching ? 0.045 : running ? 0.2 : 0.1;

  // Единый вектор движения (в локальных координатах экрана: X вправо, Z вниз)
  let moveX = 0; // экранное вправо
  let moveZ = 0; // экранное вниз (к камере)

  if (useJoystick) {
    // Джойстик: state.x > 0 = вправо, state.z > 0 = вниз (к игроку).
    // Вверх джойстика = state.z < 0 → движение ОТ камеры (вперёд по экрану).
    moveX = controls.state.x;
    moveZ = controls.state.z;
  } else {
    // Клавиатура: W = вперёд (вверх экрана), S = назад (вниз)
    if (keys['a'] || keys['arrowleft']) moveX -= 1;
    if (keys['d'] || keys['arrowright']) moveX += 1;
    if (keys['w'] || keys['arrowup']) moveZ -= 1;
    if (keys['s'] || keys['arrowdown']) moveZ += 1;
  }

  // Ограничиваем длину вектора до 1
  const mag = Math.hypot(moveX, moveZ);
  if (mag > 1) { moveX /= mag; moveZ /= mag; }

  // Преобразуем экранный вектор в мировые координаты относительно камеры.
  // Камера находится СЗАДИ игрока под углом cameraYaw.
  // Направление «вперёд по экрану» (moveZ < 0) = от камеры к игроку:
  const forwardX = -Math.sin(cameraYaw);
  const forwardZ = -Math.cos(cameraYaw);
  // «Вправо по экрану» = перпендикуляр вправо:
  const rightX = Math.cos(cameraYaw);
  const rightZ = -Math.sin(cameraYaw);

  // moveZ: положительный = назад (к камере), отрицательный = вперёд.
  // Поэтому вклад в мировое направление = (-moveZ) * forward.
  const worldDX = (moveX * rightX + (-moveZ) * forwardX) * speed;
  const worldDZ = (moveX * rightZ + (-moveZ) * forwardZ) * speed;

  const p = player.group.position;
  const tryX = p.x + worldDX; const tryZ = p.z + worldDZ; if (!town.isBlocked(tryX, tryZ)) { p.x = tryX; p.z = tryZ; } else { if (Math.abs(worldDX) > 0.0001 && !town.isBlocked(tryX, p.z)) p.x = tryX; if (Math.abs(worldDZ) > 0.0001 && !town.isBlocked(p.x, tryZ)) p.z = tryZ; }

  const moving = Math.hypot(worldDX, worldDZ) > 0.001;
  player.move(worldDX, worldDZ, running);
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

  // === КАМЕРА ОРБИТА ===
  // Камера стоит сзади: позиция = игрок - forward * dist
  const camX = p.x - (-Math.sin(cameraYaw)) * cameraDistance * Math.cos(camPitch);
  const camZ = p.z - (-Math.cos(cameraYaw)) * cameraDistance * Math.cos(camPitch);
  const camY = 1.6 + cameraDistance * Math.sin(camPitch);
  camera.position.x += (camX - camera.position.x) * 0.15;
  camera.position.y += (camY - camera.position.y) * 0.15;
  camera.position.z += (camZ - camera.position.z) * 0.15;
  camera.lookAt(p.x, 1.6, p.z);

  particles?.update(delta, p.x, p.z);

  // NPC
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

// Регистрация Service Worker для PWA (офлайн-кэш)
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').then(reg => {
      console.log('[PWA] Service Worker зарегистрирован', reg.scope);
    }).catch(err => console.warn('[PWA] SW ошибка:', err));
  });
}
