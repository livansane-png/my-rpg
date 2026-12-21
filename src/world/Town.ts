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
    grass.rotation.x = -Math.PI / 2; grass.receiveShadow = true;
    this.group.add(grass);

    const roadMat = new THREE.MeshStandardMaterial({ color: 0x8a8570, roughness: 1 });
    const r1 = new THREE.Mesh(new THREE.PlaneGeometry(10, SIZE), roadMat);
    r1.rotation.x = -Math.PI / 2; r1.position.y = 0.02; r1.receiveShadow = true; this.group.add(r1);
    const r2 = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, 10), roadMat);
    r2.rotation.x = -Math.PI / 2; r2.position.y = 0.02; r2.receiveShadow = true; this.group.add(r2);

    const plaza = new THREE.Mesh(new THREE.CircleGeometry(10, 32),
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

    const treeCount = 80;
    const trunkGeo = new THREE.CylinderGeometry(0.25, 0.38, 2.4, 6);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 1 });
    const leavesGeo = new THREE.ConeGeometry(1.7, 3.2, 7);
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

    const base = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.5, d + 0.6),
      new THREE.MeshStandardMaterial({ color: 0x777777, roughness: 1 }));
    base.position.set(x, 0.25, z); base.receiveShadow = true; base.castShadow = true; this.group.add(base);

    const floor = new THREE.Mesh(new THREE.BoxGeometry(w - t * 2, 0.1, d - t * 2),
      new THREE.MeshStandardMaterial({ color: 0x8a6a4a, roughness: 0.95 }));
    floor.position.set(x, 0.5, z); floor.receiveShadow = true; this.group.add(floor);

    const back = new THREE.Mesh(new THREE.BoxGeometry(w, h, t), mat);
    back.position.set(x, h / 2 + 0.5, z - d / 2); back.castShadow = true; back.receiveShadow = true; this.group.add(back);

    const left = new THREE.Mesh(new THREE.BoxGeometry(t, h, d), mat);
    left.position.set(x - w / 2, h / 2 + 0.5, z); left.castShadow = true; left.receiveShadow = true; this.group.add(left);

    const right = new THREE.Mesh(new THREE.BoxGeometry(t, h, d), mat);
    right.position.set(x + w / 2, h / 2 + 0.5, z); right.castShadow = true; right.receiveShadow = true; this.group.add(right);

    const doorW = 1.8;
    const sideW = (w - doorW) / 2;
    const frontL = new THREE.Mesh(new THREE.BoxGeometry(sideW, h, t), mat);
    frontL.position.set(x - doorW / 2 - sideW / 2, h / 2 + 0.5, z + d / 2);
    frontL.castShadow = true; this.group.add(frontL);
    const frontR = new THREE.Mesh(new THREE.BoxGeometry(sideW, h, t), mat);
    frontR.position.set(x + doorW / 2 + sideW / 2, h / 2 + 0.5, z + d / 2);
    frontR.castShadow = true; this.group.add(frontR);

    const lintel = new THREE.Mesh(new THREE.BoxGeometry(doorW, h - 2.4, t), mat);
    lintel.position.set(x, 2.4 + (h - 2.4) / 2 + 0.5, z + d / 2);
    this.group.add(lintel);

    const roofW = w + 0.8, roofD = d + 0.8, roofH = 2.2;
    const shape = new THREE.Shape();
    shape.moveTo(-roofW / 2, 0);
    shape.lineTo(roofW / 2, 0);
    shape.lineTo(0, roofH);
    shape.lineTo(-roofW / 2, 0);
    const extrude = new THREE.ExtrudeGeometry(shape, { depth: roofD, bevelEnabled: false });
    extrude.translate(0, 0, -roofD / 2);
    const roof = new THREE.Mesh(extrude, roofMat);
    roof.position.set(x, h + 0.5, z);
    roof.castShadow = true; roof.receiveShadow = true;
    this.group.add(roof);

    const ridgeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 });
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.25, roofD + 0.1), ridgeMat);
    ridge.position.set(x, h + 0.5 + roofH + 0.05, z);
    this.group.add(ridge);

    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.6, 0.6),
      new THREE.MeshStandardMaterial({ color: 0x8a5a3a, roughness: 1 }));
    chimney.position.set(x + 2, h + 1.6, z - 1);
    chimney.castShadow = true; this.group.add(chimney);

    const doorMat = new THREE.MeshStandardMaterial({ color: 0x5a3a1a, roughness: 0.8 });
    const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.15, 2.2, t + 0.15), doorMat);
    frameL.position.set(x - doorW / 2, 1.6, z + d / 2); this.group.add(frameL);
    const frameR = new THREE.Mesh(new THREE.BoxGeometry(0.15, 2.2, t + 0.15), doorMat);
    frameR.position.set(x + doorW / 2, 1.6, z + d / 2); this.group.add(frameR);
    const frameT = new THREE.Mesh(new THREE.BoxGeometry(doorW, 0.15, t + 0.15), doorMat);
    frameT.position.set(x, 2.7, z + d / 2); this.group.add(frameT);

    const winMat = new THREE.MeshStandardMaterial({ color: 0xfff0aa, emissive: 0x887733, roughness: 0.3 });
    const shutterMat = new THREE.MeshStandardMaterial({ color: 0x6a4a2a });
    const winGeo = new THREE.BoxGeometry(0.9, 0.9, 0.08);
    const wins: Array<[number, number, number, boolean]> = [
      [x - 2.2, 2.3, z + d / 2, false], [x + 2.2, 2.3, z + d / 2, false],
      [x - w / 2 - 0.05, 2.3, z - 1.5, true], [x - w / 2 - 0.05, 2.3, z + 1.5, true],
      [x + w / 2 + 0.05, 2.3, z - 1.5, true], [x + w / 2 + 0.05, 2.3, z + 1.5, true],
    ];
    wins.forEach(([wx, wy, wz, side]) => {
      const m = new THREE.Mesh(winGeo, winMat);
      if (side) m.rotation.y = Math.PI / 2;
      m.position.set(wx, wy, wz); this.group.add(m);
      const shL = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1, 0.12), shutterMat);
      const shR = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1, 0.12), shutterMat);
      if (side) {
        shL.rotation.y = Math.PI / 2; shR.rotation.y = Math.PI / 2;
        shL.position.set(wx, wy, wz - 0.55); shR.position.set(wx, wy, wz + 0.55);
      } else {
        shL.position.set(wx - 0.55, wy, wz); shR.position.set(wx + 0.55, wy, wz);
      }
      this.group.add(shL, shR);
    });

    const light = new THREE.PointLight(0xffe0a0, 1.2, 8);
    light.position.set(x, 2.5, z); this.group.add(light);

    const table = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.1, 0.8),
      new THREE.MeshStandardMaterial({ color: 0x7a5a3a }));
    table.position.set(x, 1.2, z - 1.5); this.group.add(table);
    const tableLegs = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.7, 0.1),
      new THREE.MeshStandardMaterial({ color: 0x5a3a1a }));
    tableLegs.position.set(x, 0.85, z - 1.5); this.group.add(tableLegs);

    // === КОЛЛИЗИИ ===
    // Толщина 0.7 — с запасом. Проём двери — 1.8, с учётом радиуса игрока 0.35 остаётся 1.1 для прохода.
    const col = 0.7;
    // Задняя
    this.wallBoxes.push({ minX: x - w / 2 - col, maxX: x + w / 2 + col, minZ: z - d / 2 - col, maxZ: z - d / 2 + col });
    // Левая
    this.wallBoxes.push({ minX: x - w / 2 - col, maxX: x - w / 2 + col, minZ: z - d / 2 - col, maxZ: z + d / 2 + col });
    // Правая
    this.wallBoxes.push({ minX: x + w / 2 - col, maxX: x + w / 2 + col, minZ: z - d / 2 - col, maxZ: z + d / 2 + col });
    // Передняя левая часть
    this.wallBoxes.push({ minX: x - w / 2 - col, maxX: x - doorW / 2, minZ: z + d / 2 - col, maxZ: z + d / 2 + col });
    // Передняя правая часть
    this.wallBoxes.push({ minX: x + doorW / 2, maxX: x + w / 2 + col, minZ: z + d / 2 - col, maxZ: z + d / 2 + col });
    // Верхняя перемычка над дверью — коллизия по высоте не проверяется, но проём узкий (1.8 - 2*0.35 = 1.1)
  }

  private addLamp(x: number, z: number): void {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 3.2, 6),
      new THREE.MeshStandardMaterial({ color: 0x333333 }));
    pole.position.set(x, 1.6, z); this.group.add(pole);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.25, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xfff5cc, emissive: 0xaa9944 }));
    lamp.position.set(x, 3.3, z); this.group.add(lamp);
  }

  private addWell(x: number, z: number): void {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.8, 16),
      new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 1 }));
    ring.position.set(x, 0.4, z); ring.castShadow = true; this.group.add(ring);
    const water = new THREE.Mesh(new THREE.CircleGeometry(1.0, 16),
      new THREE.MeshStandardMaterial({ color: 0x2266aa }));
    water.rotation.x = -Math.PI / 2; water.position.set(x, 0.75, z); this.group.add(water);
    this.circleColliders.push({ x, z, r: 1.5 });
  }

  private addFence(size: number): void {
    const mat = new THREE.MeshStandardMaterial({ color: 0x6b4a2a, roughness: 1 });
    const half = size / 2 - 2;
    const count = Math.floor(half * 2 / 2.5);
    const geo = new THREE.BoxGeometry(0.2, 1.4, 0.2);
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

  /** Проверка с учётом радиуса игрока 0.4 (чтобы тело не влезало в стену) */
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
