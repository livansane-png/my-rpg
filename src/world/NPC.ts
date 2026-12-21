import * as THREE from 'three';
import { bus } from '../core/EventBus';

export class NPC {
  mesh: THREE.Group;
  questId: string | null;
  dialogueId: string;
  private marker: THREE.Mesh;
  private questAvailable = true;
  private body: THREE.Group;

  constructor(x: number, z: number, color: number, dialogueId: string, questId: string | null, _name: string) {
    this.dialogueId = dialogueId;
    this.questId = questId;
    this.mesh = new THREE.Group();
    this.body = new THREE.Group();
    this.mesh.add(this.body);

    const skin = new THREE.MeshStandardMaterial({ color: 0xf0c090, roughness: 0.7 });
    const cloth = new THREE.MeshStandardMaterial({ color, roughness: 0.75 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x2b2b38, roughness: 0.9 });
    const boots = new THREE.MeshStandardMaterial({ color: 0x3a2a1a, roughness: 0.7 });
    const hair = new THREE.MeshStandardMaterial({ color: 0x3a2412, roughness: 0.95 });

    // Торс — капсула
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.38, 0.6, 8, 16), cloth);
    torso.position.y = 1.4; torso.scale.z = 0.8; torso.castShadow = true;
    this.body.add(torso);

    // Пояс
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.06, 8, 20), dark);
    belt.rotation.x = Math.PI / 2; belt.position.y = 1.0; belt.scale.z = 0.8;
    this.body.add(belt);

    // Голова
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 24, 18), skin);
    head.position.y = 2.15; head.castShadow = true;
    this.body.add(head);

    // Волосы
    const hairTop = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 24, 18, 0, Math.PI * 2, 0, Math.PI / 1.9), hair);
    hairTop.position.y = 2.18;
    this.body.add(hairTop);

    // Глаза
    const white = new THREE.MeshStandardMaterial({ color: 0xffffff });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x111111 });
    [-0.1, 0.1].forEach(dx => {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), white);
      e.position.set(dx, 2.17, 0.25); this.body.add(e);
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), darkMat);
      p.position.set(dx, 2.17, 0.3); this.body.add(p);
    });
    // Рот
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.025, 0.02),
      new THREE.MeshStandardMaterial({ color: 0xaa4444 }));
    mouth.position.set(0, 2.02, 0.28);
    this.body.add(mouth);

    // Руки
    const armGeo = new THREE.CapsuleGeometry(0.12, 0.6, 6, 10);
    armGeo.translate(0, -0.35, 0);
    const lArm = new THREE.Mesh(armGeo, cloth);
    lArm.position.set(-0.5, 1.8, 0); lArm.castShadow = true; this.body.add(lArm);
    const rArm = new THREE.Mesh(armGeo, cloth);
    rArm.position.set(0.5, 1.8, 0); rArm.castShadow = true; this.body.add(rArm);

    // Кисти
    const handGeo = new THREE.SphereGeometry(0.12, 10, 8);
    const lh = new THREE.Mesh(handGeo, skin); lh.position.y = -0.72; lArm.add(lh);
    const rh = new THREE.Mesh(handGeo, skin); rh.position.y = -0.72; rArm.add(rh);

    // Ноги
    const legGeo = new THREE.CapsuleGeometry(0.14, 0.55, 6, 10);
    legGeo.translate(0, -0.35, 0);
    const lLeg = new THREE.Mesh(legGeo, dark);
    lLeg.position.set(-0.18, 0.85, 0); lLeg.castShadow = true; this.body.add(lLeg);
    const rLeg = new THREE.Mesh(legGeo, dark);
    rLeg.position.set(0.18, 0.85, 0); rLeg.castShadow = true; this.body.add(rLeg);

    // Сапоги
    const bootGeo = new THREE.CapsuleGeometry(0.16, 0.2, 6, 10);
    const ls = new THREE.Mesh(bootGeo, boots); ls.position.set(0, -0.72, 0.05); ls.rotation.x = Math.PI / 2.2; lLeg.add(ls);
    const rs = new THREE.Mesh(bootGeo, boots); rs.position.set(0, -0.72, 0.05); rs.rotation.x = Math.PI / 2.2; rLeg.add(rs);

    // Маркер квеста — ромб
    const markerGeo = new THREE.OctahedronGeometry(0.22);
    this.marker = new THREE.Mesh(markerGeo,
      new THREE.MeshStandardMaterial({ color: 0xffd700, emissive: 0xaa8800, roughness: 0.3 }));
    this.marker.position.y = 2.95;
    this.marker.visible = !!questId;
    this.mesh.add(this.marker);

    // Тень
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.45, 16),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25 }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.02;
    this.mesh.add(shadow);

    this.mesh.position.set(x, 0, z);
  }

  update(_delta: number, playerPos: THREE.Vector3): void {
    const dx = playerPos.x - this.mesh.position.x;
    const dz = playerPos.z - this.mesh.position.z;
    this.mesh.rotation.y = Math.atan2(dx, dz);
    this.marker.rotation.y += 0.04;
    // Лёгкое покачивание
    this.body.position.y = Math.sin(performance.now() * 0.002) * 0.03;
    const dist = Math.hypot(dx, dz);
    if (dist < 2.4 && this.questAvailable) {
      bus.emit('npc:near', { npc: this });
    }
  }

  interact(): void {
    if (this.dialogueId) {
      bus.emit('dialogue:start', {
        id: this.dialogueId,
        onClose: () => {
          if (this.questId) {
            bus.emit('quest:start', this.questId);
            this.questAvailable = false;
            this.marker.visible = false;
          }
        }
      });
    }
  }
}
