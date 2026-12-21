import * as THREE from 'three';

export class Player {
  group: THREE.Group;
  private body: THREE.Group;
  private leftLeg!: THREE.Mesh; private rightLeg!: THREE.Mesh;
  private leftArm!: THREE.Mesh; private rightArm!: THREE.Mesh;
  private head!: THREE.Group;
  private sword!: THREE.Group;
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
    const tunic = new THREE.MeshStandardMaterial({ color: 0x2d6cdf, roughness: 0.55 });
    const cloak = new THREE.MeshStandardMaterial({ color: 0x8b1a1a, roughness: 0.8 });
    const pants = new THREE.MeshStandardMaterial({ color: 0x2b2b38, roughness: 0.9 });
    const boots = new THREE.MeshStandardMaterial({ color: 0x3a2a1a, roughness: 0.7 });
    const hair = new THREE.MeshStandardMaterial({ color: 0x3a2412, roughness: 0.95 });
    const metal = new THREE.MeshStandardMaterial({ color: 0xd8d8d8, metalness: 0.85, roughness: 0.25 });

    // --- Торс: капсула, сплющенная спереди ---
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.55, 8, 16), tunic);
    torso.position.y = 1.35;
    torso.scale.z = 0.75;
    torso.castShadow = true;
    this.body.add(torso);

    // Пояс
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.06, 8, 24), new THREE.MeshStandardMaterial({ color: 0x4a2a0a }));
    belt.rotation.x = Math.PI / 2;
    belt.position.y = 0.95;
    belt.scale.z = 0.75;
    this.body.add(belt);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.08), metal);
    buckle.position.set(0, 0.95, 0.36);
    this.body.add(buckle);

    // Плащ — чуть изогнутый
    const cloakGeo = new THREE.CylinderGeometry(0.5, 0.62, 1.25, 16, 1, true, Math.PI * 0.75, Math.PI * 0.5);
    const cloakMesh = new THREE.Mesh(cloakGeo, cloak);
    cloakMesh.position.set(0, 1.35, -0.12);
    cloakMesh.castShadow = true;
    this.body.add(cloakMesh);

    // --- Голова ---
    this.head = new THREE.Group();
    this.head.position.y = 2.2;
    this.body.add(this.head);

    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.34, 32, 24), skin);
    skull.castShadow = true;
    this.head.add(skull);

    // Волосы — полусфера + чёлка
    const hairTop = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 32, 24, 0, Math.PI * 2, 0, Math.PI / 1.9), hair);
    hairTop.position.y = 0.03;
    this.head.add(hairTop);
    const bang = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 12), hair);
    bang.position.set(0, 0.22, 0.24);
    bang.scale.set(1.3, 0.7, 0.6);
    this.head.add(bang);

    // Глаза: белок + зрачок + блик
    const white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.4 });
    [-0.12, 0.12].forEach(dx => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 12), white);
      eye.position.set(dx, 0.02, 0.28);
      this.head.add(eye);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), dark);
      pupil.position.set(dx, 0.02, 0.34);
      this.head.add(pupil);
      const shine = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), white);
      shine.position.set(dx + 0.02, 0.05, 0.38);
      this.head.add(shine);
      // Бровь
      const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.12, 4, 8), dark);
      brow.rotation.z = Math.PI / 2;
      brow.position.set(dx, 0.16, 0.32);
      this.head.add(brow);
    });
    // Рот
    const mouth = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.1, 4, 8),
      new THREE.MeshStandardMaterial({ color: 0xaa4444 }));
    mouth.rotation.z = Math.PI / 2;
    mouth.position.set(0, -0.14, 0.32);
    this.head.add(mouth);
    // Уши
    [-0.33, 0.33].forEach(dx => {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), skin);
      ear.scale.x = 0.5;
      ear.position.set(dx, 0.02, 0.02);
      this.head.add(ear);
    });

    // --- Руки: капсулы, пивот в плече ---
    const armGeo = new THREE.CapsuleGeometry(0.13, 0.75, 8, 12);
    armGeo.translate(0, -0.42, 0);
    this.leftArm = new THREE.Mesh(armGeo, tunic);
    this.leftArm.position.set(-0.55, 1.78, 0);
    this.leftArm.castShadow = true;
    this.body.add(this.leftArm);
    this.rightArm = new THREE.Mesh(armGeo, tunic);
    this.rightArm.position.set(0.55, 1.78, 0);
    this.rightArm.castShadow = true;
    this.body.add(this.rightArm);

    // Кисти
    const glove = new THREE.MeshStandardMaterial({ color: 0x553a1a, roughness: 0.7 });
    [this.leftArm, this.rightArm].forEach(arm => {
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), glove);
      hand.position.y = -0.88;
      hand.scale.y = 1.15;
      arm.add(hand);
    });

    // --- Ноги: капсулы, пивот в бедре ---
    const legGeo = new THREE.CapsuleGeometry(0.15, 0.72, 8, 12);
    legGeo.translate(0, -0.42, 0);
    this.leftLeg = new THREE.Mesh(legGeo, pants);
    this.leftLeg.position.set(-0.2, 0.82, 0);
    this.leftLeg.castShadow = true;
    this.body.add(this.leftLeg);
    this.rightLeg = new THREE.Mesh(legGeo, pants);
    this.rightLeg.position.set(0.2, 0.82, 0);
    this.rightLeg.castShadow = true;
    this.body.add(this.rightLeg);

    // Сапоги со скосом
    const bootGeo = new THREE.CapsuleGeometry(0.17, 0.22, 6, 12);
    [this.leftLeg, this.rightLeg].forEach(leg => {
      const b = new THREE.Mesh(bootGeo, boots);
      b.position.set(0, -0.84, 0.06);
      b.rotation.x = Math.PI / 2.2;
      b.scale.set(1, 1.2, 1.1);
      leg.add(b);
    });

    // --- Меч ---
    this.sword = new THREE.Group();
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.32, 10),
      new THREE.MeshStandardMaterial({ color: 0x3a2a1a, roughness: 0.8 }));
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.07, 0.12), metal);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.95, 0.035), metal);
    blade.position.y = 0.56;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.22, 4), metal);
    tip.position.y = 1.12;
    tip.rotation.y = Math.PI / 4;
    guard.position.y = 0.12;
    handle.position.y = -0.06;
    this.sword.add(handle, guard, blade, tip);
    this.sword.position.set(0, -0.95, 0.05);
    this.sword.rotation.x = Math.PI / 2;
    this.rightArm.add(this.sword);

    // Тень
    this.shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.55, 24),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28 }));
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.y = 0.02;
    this.group.add(this.shadow);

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
  attack(): void { if (this.attackT >= 0) return; this.attackT = 0; }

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

    if (this.attackT >= 0) {
      this.attackT += delta * 3.5;
      if (this.attackT >= 1) { this.attackT = -1; this.rightArm.rotation.x = 0; this.rightArm.rotation.z = 0; }
      else {
        const swing = Math.sin(this.attackT * Math.PI);
        this.rightArm.rotation.x = -swing * 2.2;
        this.rightArm.rotation.z = -swing * 0.8;
      }
    }
  }
}
