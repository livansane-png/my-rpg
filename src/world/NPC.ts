import * as THREE from 'three';
import { bus } from '../core/EventBus';

export class NPC {
  mesh: THREE.Group;
  questId: string | null;
  dialogueId: string;
  private marker: THREE.Mesh;
  private questAvailable = true;

  constructor(x: number, z: number, color: number, dialogueId: string, questId: string | null, _name: string) {
    this.dialogueId = dialogueId;
    this.questId = questId;
    this.mesh = new THREE.Group();

    // Тело — капсула с небольшим скосом
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.38, 0.95, 8, 16),
      new THREE.MeshStandardMaterial({ color, roughness: 0.7 }));
    body.position.y = 1.0;
    body.scale.z = 0.9;
    body.castShadow = true;
    this.mesh.add(body);

    // Плечи / воротник
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.07, 8, 20),
      new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.8 }));
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 1.45;
    this.mesh.add(collar);

    // Голова
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 24, 18),
      new THREE.MeshStandardMaterial({ color: 0xf0c090, roughness: 0.7 }));
    head.position.y = 1.78;
    head.castShadow = true;
    this.mesh.add(head);

    // Глаза
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x111111 });
    [-0.1, 0.1].forEach(dx => {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), eyeMat);
      e.position.set(dx, 1.8, 0.27);
      this.mesh.add(e);
    });

    // Борода/шарф (у некоторых NPC) — зависит от цвета
    if ((color & 0xff) < 0x80) {
      const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.09, 8, 16),
        new THREE.MeshStandardMaterial({ color: 0xdddddd, roughness: 0.9 }));
      scarf.rotation.x = Math.PI / 2;
      scarf.position.y = 1.55;
      this.mesh.add(scarf);
    }

    // Маркер квеста — ромб
    const markerGeo = new THREE.OctahedronGeometry(0.22);
    this.marker = new THREE.Mesh(markerGeo,
      new THREE.MeshStandardMaterial({ color: 0xffd700, emissive: 0xaa8800, roughness: 0.3 }));
    this.marker.position.y = 2.65;
    this.marker.visible = !!questId;
    this.mesh.add(this.marker);

    this.mesh.position.set(x, 0, z);
  }

  update(_delta: number, playerPos: THREE.Vector3): void {
    const dx = playerPos.x - this.mesh.position.x;
    const dz = playerPos.z - this.mesh.position.z;
    this.mesh.rotation.y = Math.atan2(dx, dz);
    this.marker.rotation.y += 0.04;
    const dist = Math.hypot(dx, dz);
    if (dist < 2.2 && this.questAvailable) {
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
