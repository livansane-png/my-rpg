import * as THREE from 'three';

interface Box { minX: number; maxX: number; minZ: number; maxZ: number; }
interface Circle { x: number; z: number; r: number; }

export class Town {
  group: THREE.Group;
  wallBoxes: Box[] = [];
  circleColliders: Circle[] = [];
  npcSpawns: Array<{ x: number; z: number; color: number; dialogue: string; quest: string | null }> = [];
  enemySpawns: Array<{ x: number; z: number }> = [];
  resourceSpawns: Array<{ x: number; z: number; type: 'ore' | 'herb' }> = [];

  constructor() {
    this.group = new THREE.Group();
    this.build();
  }

  private build(): void {
    const SIZE = 140;

    const grass = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE),
      new THREE.MeshStandardMaterial({ color: 0x4a8a3a, roughness: 1 }));
    grass.rotation.x = -Math.PI / 2;
    grass.receiveShadow = true;
    this.group.add(grass);

    const roadMat = new THREE.MeshStandardMaterial({ color: 0x8a8570, roughness: 1 });
    const r1 = new THREE.Mesh(new THREE.PlaneGeometry(10, SIZE), roadMat);
    r1.rotation.x = -Math.PI / 2; r1.position.y = 0.02; r1.receiveShadow = true; this.group.add(r1);
    const r2 = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, 10), roadMat);
    r2.rotation.x = -Math.PI / 2; r2.position.y = 0.02; r2.receiveShadow = true; this.group.add(r2);

    const plaza = new THREE.Mesh(new THREE.CircleGeometry(10, 48),
      new THREE.MeshStandardMaterial({ color: 0x9a9580, roughness: 1 }));
    plaza.rotation.x = -Math.PI / 2; plaza.position.y = 0.025; plaza.receiveShadow = true; this.group.add(plaza);

    const houseColors: Array<[number, number]> = [
      [0xe8d5b0, 0xb33a3a], [0xd0e0f0, 0x3a5fb3], [0xf0e0c0, 0xb37a3a],
      [0xdff0d0, 0x3a8b3a], [0xf0d5d5, 0x9b3a6b], [0xd5e0e0, 0x3a8b8b],
    ];
    const housePositions = [
      [-25, -25], [25, -25], [-25, 25], [25, 25],
      [-50, 0], [50, 0], [0, -50], [0, 50],
      [-42, -42], [42, -42], [-42, 42], [42, 42],
    ];
    housePositions.forEach(([x, z], i) => {
      const [w, r] = houseColors[i % houseColors.length];
      this.addHouse(x, z, w, r);
    });

    // Деревья (InstancedMesh, сглаженные)
    const treeCount = 80;
    const trunkGeo = new THREE.CylinderGeometry(0.22, 0.36, 2.4, 12);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 1 });
    const leavesGeo = new THREE.ConeGeometry(1.6, 3.4, 12);
    const leavesMat = new THREE.MeshStandardMaterial({ color: 0x2d7a2d, roughness: 0.95 });
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    const leaves = new THREE.InstancedMesh(leavesGeo, leavesMat, treeCount);
    trunks.castShadow = true; leaves.castShadow = true;
    const dummy = new THREE.Object3D();
    let placed = 0;
    for (let i = 0; i < treeCount * 4 && placed < treeCount; i++) {
      const x = (Math.random() - 0.5) * (SIZE - 20);
      const z = (Math.random() - 0.5) * (SIZE - 20);
      if (Math.abs(x) < 9 || Math.abs(z) < 9) continue;
      if (Math.hypot(x, z) < 13) continue;
      if (this.wallBoxes.some(b => x > b.minX - 3 && x < b.maxX + 3 && z > b.minZ - 3 && z < b.maxZ + 3)) continue;
      dummy.position.set(x, 1.2, z);
      dummy.rotation.y = Math.random() * Math.PI * 2;
      dummy.updateMatrix();
      trunks.setMatrixAt(placed, dummy.matrix);
      dummy.position.y = 3.8;
      dummy.updateMatrix();
      leaves.setMatrixAt(placed, dummy.matrix);
      this.circleColliders.push({ x, z, r: 0.8 });
      placed++;
    }
    trunks.count = placed; leaves.count = placed;
    trunks.instanceMatrix.needsUpdate = true;
    leaves.instanceMatrix.needsUpdate = true;
    this.group.add(trunks, leaves);

    for (let i = -60; i <= 60; i += 15) {
      if (i === 0) continue;
      this.addLamp(7, i); this.addLamp(-7, i);
      this.addLamp(i, 7); this.addLamp(i, -7);
    }

    this.addWell(0, 0);
    this.addFence(SIZE);

    this.npcSpawns = [
      { x: 5, z: -5, color: 0x8a6a3a, dialogue: 'elder', quest: 'slimes' },
      { x: -15, z: 8, color: 0x555555, dialogue: 'blacksmith', quest: 'ore' },
      { x: 12, z: 15, color: 0x3a8b3a, dialogue: 'herbalist', quest: 'herbs' },
      { x: 20, z: -10, color: 0x3a5fb3, dialogue: 'fisher', quest: 'bread_side' },
      { x: -8, z: 25, color: 0x7a7a7a, dialogue: 'guard', quest: null },
      { x: -30, z: -8, color: 0xd4a017, dialogue: 'child', quest: null },
    ];
    this.enemySpawns = [
      { x: 40, z: 18 }, { x: 46, z: 25 }, { x: 42, z: 33 },
      { x: 35, z: 44 }, { x: 52, z: 8 }, { x: 55, z: 40 },
    ];
    for (let i = 0; i < 6; i++) this.resourceSpawns.push({ x: -35 + i * 6, z: -38 + Math.random() * 10, type: 'ore' });
    for (let i = 0; i < 6; i++) this.resourceSpawns.push({ x: 35 - i * 5, z: -42 + Math.random() * 10, type: 'herb' });
  }

  private addHouse(x: number, z: number, wallColor: number, roofColor: number): void {
    const w = 7, h = 4.5, d = 7, t = 0.35;
    const mat = new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.9 });
    const roofMat = new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.7, side: THREE.DoubleSide });

    // Фундамент
    const base = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.5, d + 0.6),
      new THREE.MeshStandardMaterial({ color: 0x777777, roughness: 1 }));
    base.position.set(x, 0.25, z);
    base.receiveShadow = true; base.castShadow = true;
    this.group.add(base);

    // Пол
    const floor = new THREE.Mesh(new THREE.BoxGeometry(w - t * 2, 0.1, d - t * 2),
      new THREE.MeshStandardMaterial({ color: 0x8a6a4a, roughness: 0.95 }));
    floor.position.set(x, 0.55, z);
    floor.receiveShadow = true;
    this.group.add(floor);

    // Стены — 4 бокса (мягче рёбра за счёт Capsule? Нет — просто BoxGeometry, но с bevel на углах через отдельные элементы)
    // Задняя
    const back = new THREE.Mesh(new THREE.BoxGeometry(w, h, t), mat);
    back.position.set(x, h / 2 + 0.5, z - d / 2);
    back.castShadow = true; back.receiveShadow = true;
    this.group.add(back);
    // Левая
    const left = new THREE.Mesh(new THREE.BoxGeometry(t, h, d), mat);
    left.position.set(x - w / 2, h / 2 + 0.5, z);
    left.castShadow = true; left.receiveShadow = true;
    this.group.add(left);
    // Правая
    const right = new THREE.Mesh(new THREE.BoxGeometry(t, h, d), mat);
    right.position.set(x + w / 2, h / 2 + 0.5, z);
    right.castShadow = true; right.receiveShadow = true;
    this.group.add(right);

    // Передняя стена с проёмом
    const doorW = 1.8;
    const sideW = (w - doorW) / 2;
    const frontL = new THREE.Mesh(new THREE.BoxGeometry(sideW, h, t), mat);
    frontL.position.set(x - doorW / 2 - sideW / 2, h / 2 + 0.5, z + d / 2);
    frontL.castShadow = true;
    this.group.add(frontL);
    const frontR = new THREE.Mesh(new THREE.BoxGeometry(sideW, h, t), mat);
    frontR.position.set(x + doorW / 2 + sideW / 2, h / 2 + 0.5, z + d / 2);
    frontR.castShadow = true;
    this.group.add(frontR);

    // Перемычка
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(doorW, h - 2.4, t), mat);
    lintel.position.set(x, 2.4 + (h - 2.4) / 2 + 0.5, z + d / 2);
    this.group.add(lintel);

    // Крыша — двускатная призма со сглаженными скатами
    const roofW = w + 0.8, roofD = d + 0.8, roofH = 2.3;
    const roofShape = new THREE.Shape();
    roofShape.moveTo(-roofW / 2, 0);
    roofShape.lineTo(roofW / 2, 0);
    roofShape.lineTo(0, roofH);
    roofShape.closePath();
    const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
      depth: roofD, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 2
    });
    roofGeo.translate(0, 0, -roofD / 2);
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.set(x, h + 0.5, z);
    roof.castShadow = true; roof.receiveShadow = true;
    this.group.add(roof);

    // Дымоход
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.6, 0.6),
      new THREE.MeshStandardMaterial({ color: 0x8a5a3a, roughness: 1 }));
    chimney.position.set(x + 2, h + 1.6, z - 1);
    chimney.castShadow = true;
    this.group.add(chimney);

    // Дверная рама
    const doorMat = new THREE.MeshStandardMaterial({ color: 0x5a3a1a, roughness: 0.8 });
    const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.15, 2.2, t + 0.15), doorMat);
    frameL.position.set(x - doorW / 2, 1.6, z + d / 2); this.group.add(frameL);
    const frameR = new THREE.Mesh(new THREE.BoxGeometry(0.15, 2.2, t + 0.15), doorMat);
    frameR.position.set(x + doorW / 2, 1.6, z + d / 2); this.group.add(frameR);
    const frameT = new THREE.Mesh(new THREE.BoxGeometry(doorW, 0.15, t + 0.15), doorMat);
    frameT.position.set(x, 2.7, z + d / 2); this.group.add(frameT);

    // Окна
    const winMat = new THREE.MeshStandardMaterial({ color: 0xfff0aa, emissive: 0x887733, roughness: 0.3 });
    const winGeo = new THREE.BoxGeometry(0.9, 0.9, 0.08);
    const wins: Array<[number, number, number, boolean]> = [
      [x - 2.2, 2.3, z + d / 2, false], [x + 2.2, 2.3, z + d / 2, false],
      [x - w / 2 - 0.05, 2.3, z - 1.5, true], [x - w / 2 - 0.05, 2.3, z + 1.5, true],
      [x + w / 2 + 0.05, 2.3, z - 1.5, true], [x + w / 2 + 0.05, 2.3, z + 1.5, true],
    ];
    wins.forEach(([wx, wy, wz, side]) => {
      const m = new THREE.Mesh(winGeo, winMat);
      if (side) m.rotation.y = Math.PI / 2;
      m.position.set(wx, wy, wz);
      this.group.add(m);
    });

    // Свет внутри
    const light = new THREE.PointLight(0xffe0a0, 0.35, 4);
    light.position.set(x, 2.5, z);
    this.group.add(light);

    // Стол
    const table = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.1, 0.8),
      new THREE.MeshStandardMaterial({ color: 0x7a5a3a, roughness: 0.9 }));
    table.position.set(x, 1.2, z - 1.5);
    this.group.add(table);

    // Коллизии стен
    const col = 0.7;
    this.wallBoxes.push({ minX: x - w / 2 - col, maxX: x + w / 2 + col, minZ: z - d / 2 - col, maxZ: z - d / 2 + col });
    this.wallBoxes.push({ minX: x - w / 2 - col, maxX: x - w / 2 + col, minZ: z - d / 2 - col, maxZ: z + d / 2 + col });
    this.wallBoxes.push({ minX: x + w / 2 - col, maxX: x + w / 2 + col, minZ: z - d / 2 - col, maxZ: z + d / 2 + col });
    this.wallBoxes.push({ minX: x - w / 2 - col, maxX: x - doorW / 2, minZ: z + d / 2 - col, maxZ: z + d / 2 + col });
    this.wallBoxes.push({ minX: x + doorW / 2, maxX: x + w / 2 + col, minZ: z + d / 2 - col, maxZ: z + d / 2 + col });
  }

  private addLamp(x: number, z: number): void {
    const points: THREE.Vector2[] = [];
    points.push(new THREE.Vector2(0.18, 0));
    points.push(new THREE.Vector2(0.12, 0.3));
    points.push(new THREE.Vector2(0.08, 0.8));
    points.push(new THREE.Vector2(0.06, 3.0));
    points.push(new THREE.Vector2(0.12, 3.1));
    const latheGeo = new THREE.LatheGeometry(points, 12);
    const pole = new THREE.Mesh(latheGeo, new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.6, metalness: 0.4 }));
    pole.position.set(x, 0, z);
    pole.castShadow = true;
    this.group.add(pole);

    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 12),
      new THREE.MeshStandardMaterial({ color: 0xfff5cc, emissive: 0xaa9944, roughness: 0.3 }));
    lamp.position.set(x, 3.35, z);
    this.group.add(lamp);

    const light = new THREE.PointLight(0xffe6aa, 0.25, 5);
    light.position.set(x, 3.35, z);
    this.group.add(light);
  }

  private addWell(x: number, z: number): void {
    const pts: THREE.Vector2[] = [];
    pts.push(new THREE.Vector2(1.3, 0));
    pts.push(new THREE.Vector2(1.35, 0.2));
    pts.push(new THREE.Vector2(1.25, 0.6));
    pts.push(new THREE.Vector2(1.15, 0.8));
    const geo = new THREE.LatheGeometry(pts, 24);
    const ring = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 1 }));
    ring.position.set(x, 0, z);
    ring.castShadow = true;
    this.group.add(ring);

    const water = new THREE.Mesh(new THREE.CircleGeometry(1.0, 32),
      new THREE.MeshStandardMaterial({ color: 0x2a7ad0, roughness: 0.2, metalness: 0.4 }));
    water.rotation.x = -Math.PI / 2;
    water.position.set(x, 0.7, z);
    this.group.add(water);
    this.circleColliders.push({ x, z, r: 1.5 });
  }

  private addFence(size: number): void {
    const mat = new THREE.MeshStandardMaterial({ color: 0x6b4a2a, roughness: 1 });
    const half = size / 2 - 2;
    const count = Math.floor(half * 2 / 2.5);
    const geo = new THREE.CylinderGeometry(0.1, 0.12, 1.4, 8);
    const inst = new THREE.InstancedMesh(geo, mat, count * 4);
    const dummy = new THREE.Object3D();
    let idx = 0;
    for (let i = 0; i < count; i++) {
      const p = -half + i * 2.5;
      dummy.position.set(p, 0.7, -half); dummy.updateMatrix(); inst.setMatrixAt(idx++, dummy.matrix);
      dummy.position.set(p, 0.7, half); dummy.updateMatrix(); inst.setMatrixAt(idx++, dummy.matrix);
      dummy.position.set(-half, 0.7, p); dummy.updateMatrix(); inst.setMatrixAt(idx++, dummy.matrix);
      dummy.position.set(half, 0.7, p); dummy.updateMatrix(); inst.setMatrixAt(idx++, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    this.group.add(inst);
  }

  isBlocked(x: number, z: number): boolean {
    const r = 0.4;
    for (const b of this.wallBoxes) {
      if (x + r > b.minX && x - r < b.maxX && z + r > b.minZ && z - r < b.maxZ) return true;
    }
    for (const c of this.circleColliders) {
      if (Math.hypot(c.x - x, c.z - z) < c.r + r) return true;
    }
    return false;
  }
}
