import * as THREE from 'three';

export class Player {
  group: THREE.Group;
  private body: THREE.Group;
  private leftLeg!: THREE.Mesh; private rightLeg!: THREE.Mesh;
  private leftArm!: THREE.Mesh; private rightArm!: THREE.Mesh;
  private head!: THREE.Mesh;
  private sword!: THREE.Mesh;
  private walkTime = 0;
  private isMoving = false;
  private isRunning = false;
  crouching = false;
  private crouchLerp = 0;
  private jumpT = -1;
  private jumpStartY = 0;
  private attackT = -1;
  private shadow: THREE.Mesh;

  constructor(pos = { x: 0, y: 0, z: 0 }) {
    this.group = new THREE.Group();
    this.body = new THREE.Group();
    this.group.add(this.body);

    const skin = new THREE.MeshStandardMaterial({ color: 0xf0c090, roughness: 0.7 });
    const tunic = new THREE.MeshStandardMaterial({ color: 0x2d6cdf, roughness: 0.6, emissive: 0x0a1a3a });
    const cloak = new THREE.MeshStandardMaterial({ color: 0x8b1a1a, roughness: 0.8 });
    const pants = new THREE.MeshStandardMaterial({ color: 0x2b2b38, roughness: 0.9 });
    const boots = new THREE.MeshStandardMaterial({ color: 0x3a2a1a, roughness: 0.7 });
    const hair = new THREE.MeshStandardMaterial({ color: 0x3a2412, roughness: 0.9 });
    const metal = new THREE.MeshStandardMaterial({ color: 0xcccccc, metalness: 0.8, roughness: 0.3 });

    // Торс
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.0, 0.48), tunic);
    torso.position.y = 1.35; torso.castShadow = true; this.body.add(torso);

    // Пояс с пряжкой
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.14, 0.5),
      new THREE.MeshStandardMaterial({ color: 0x4a2a0a }));
    belt.position.y = 0.9; this.body.add(belt);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.52), metal);
    buckle.position.y = 0.9; this.body.add(buckle);

    // Плащ (полупрозрачный сзади)
    const cloakMesh = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.2, 0.1), cloak);
    cloakMesh.position.set(0, 1.2, -0.28); cloakMesh.castShadow = true; this.body.add(cloakMesh);

    // Голова
    this.head = new THREE.Mesh(new THREE.SphereGeometry(0.33, 20, 20), skin);
    this.head.position.y = 2.2; this.head.castShadow = true; this.body.add(this.head);

    // Волосы
    const hairMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.35, 20, 20, 0, Math.PI * 2, 0, Math.PI / 1.8), hair);
    hairMesh.position.y = 2.24; this.body.add(hairMesh);

    // Одно лицо: глаза + брови + рот
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x111111 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
    [-0.11, 0.11].forEach(dx => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 10), whiteMat);
      eye.position.set(dx, 2.22, 0.28); this.body.add(eye);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), darkMat);
      pupil.position.set(dx, 2.22, 0.33); this.body.add(pupil);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.03, 0.03), darkMat);
      brow.position.set(dx, 2.31, 0.31); this.body.add(brow);
    });
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 0.03),
      new THREE.MeshStandardMaterial({ color: 0xaa3333 }));
    mouth.position.set(0, 2.06, 0.31); this.body.add(mouth);

    // Уши
    [-0.33, 0.33].forEach(dx => {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), skin);
      ear.position.set(dx, 2.2, 0); this.body.add(ear);
    });

    // Руки
    const armGeo = new THREE.BoxGeometry(0.26, 0.92, 0.26);
    armGeo.translate(0, -0.46, 0);
    this.leftArm = new THREE.Mesh(armGeo, tunic);
    this.leftArm.position.set(-0.57, 1.78, 0); this.leftArm.castShadow = true; this.body.add(this.leftArm);
    this.rightArm = new THREE.Mesh(armGeo, tunic);
    this.rightArm.position.set(0.57, 1.78, 0); this.rightArm.castShadow = true; this.body.add(this.rightArm);

    // Перчатки
    const gloveMat = new THREE.MeshStandardMaterial({ color: 0x553a1a });
    [-0.57, 0.57].forEach(x => {
      const g = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), gloveMat);
      g.position.set(0, -0.92, 0); (x < 0 ? this.leftArm : this.rightArm).add(g);
    });

    // Ноги
    const legGeo = new THREE.BoxGeometry(0.32, 0.92, 0.32);
    legGeo.translate(0, -0.46, 0);
    this.leftLeg = new THREE.Mesh(legGeo, pants);
    this.leftLeg.position.set(-0.21, 0.82, 0); this.leftLeg.castShadow = true; this.body.add(this.leftLeg);
    this.rightLeg = new THREE.Mesh(legGeo, pants);
    this.rightLeg.position.set(0.21, 0.82, 0); this.rightLeg.castShadow = true; this.body.add(this.rightLeg);

    // Сапоги
    const bootGeo = new THREE.BoxGeometry(0.34, 0.28, 0.46);
    [-0.21, 0.21].forEach(x => {
      const b = new THREE.Mesh(bootGeo, boots);
      b.position.set(0, -0.86, 0.05);
      (x < 0 ? this.leftLeg : this.rightLeg).add(b);
    });

    // Меч в правой руке
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.3, 6),
      new THREE.MeshStandardMaterial({ color: 0x3a2a1a }));
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.06, 0.1), metal);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.9, 0.03), metal);
    blade.position.y = 0.55;
    guard.position.y = 0.12;
    handle.position.y = -0.05;
    this.sword = new THREE.Mesh(new THREE.BoxGeometry(0,0,0),
      new THREE.MeshStandardMaterial());
    this.sword.add(handle, guard, blade);
    this.sword.position.set(0, -0.95, 0.05);
    this.rightArm.add(this.sword);
    this.sword.rotation.x = Math.PI / 2;

    this.shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.55, 20),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3 }));
    this.shadow.rotation.x = -Math.PI / 2; this.shadow.position.y = 0.02; this.group.add(this.shadow);

    this.group.position.set(pos.x, pos.y, pos.z);
  }

  move(dx: number, dz: number, running = false): void {
    const dist = Math.hypot(dx, dz);
    this.isMoving = dist > 0.001;
    this.isRunning = running && this.isMoving;
    if (!this.isMoving) return;
    const target = Math.atan2(dx, dz);
    let cur = this.group.rotation.y;
    let diff = target - cur;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.group.rotation.y = cur + diff * 0.2;
    this.group.position.x += dx;
    this.group.position.z += dz;
  }

  setCrouch(v: boolean): void { this.crouching = v; }
  jump(): void { if (this.jumpT >= 0) return; this.jumpT = 0; this.jumpStartY = this.group.position.y; }

  attack(): void {
    if (this.attackT >= 0) return;
    this.attackT = 0;
  }

  update(delta: number): void {
    const targetCrouch = this.crouching ? 1 : 0;
    this.crouchLerp += (targetCrouch - this.crouchLerp) * 0.2;
    this.body.scale.y = 1 - this.crouchLerp * 0.35;
    this.body.position.y = -this.crouchLerp * 0.25;

    if (this.isMoving) {
      const freq = this.isRunning ? 14 : 8;
      this.walkTime += delta * freq;
      const swing = Math.sin(this.walkTime);
      const amp = this.isRunning ? 1.0 : 0.6;
      this.leftLeg.rotation.x = swing * amp;
      this.rightLeg.rotation.x = -swing * amp;
      this.leftArm.rotation.x = -swing * amp * 0.8;
      this.rightArm.rotation.x = swing * amp * 0.8;
      this.body.rotation.z = Math.sin(this.walkTime) * 0.03;
    } else {
      this.walkTime = 0;
      const l = (v: number) => v + (0 - v) * 0.15;
      this.leftLeg.rotation.x = l(this.leftLeg.rotation.x);
      this.rightLeg.rotation.x = l(this.rightLeg.rotation.x);
      this.leftArm.rotation.x = l(this.leftArm.rotation.x);
      this.rightArm.rotation.x = l(this.rightArm.rotation.x);
      this.body.rotation.z = l(this.body.rotation.z);
    }

    if (this.jumpT >= 0) {
      this.jumpT += delta * 2.2;
      if (this.jumpT >= 1) { this.jumpT = -1; this.group.position.y = this.jumpStartY; }
      else this.group.position.y = this.jumpStartY + Math.sin(this.jumpT * Math.PI) * 1.3;
    }
    this.shadow.position.y = 0.02 - (this.group.position.y - this.jumpStartY);
    const sc = 1 - Math.min(0.4, this.group.position.y * 0.2);
    this.shadow.scale.setScalar(Math.max(0.6, sc));

    // Анимация атаки (взмах правой рукой с мечом)
    if (this.attackT >= 0) {
      this.attackT += delta * 3.5;
      if (this.attackT >= 1) {
        this.attackT = -1;
        this.rightArm.rotation.x = 0;
      } else {
        const swing = Math.sin(this.attackT * Math.PI);
        this.rightArm.rotation.x = -swing * 2.2;
        this.rightArm.rotation.z = -swing * 0.8;
      }
    }
  }
}
