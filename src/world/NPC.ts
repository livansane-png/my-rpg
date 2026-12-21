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

    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.4, 1.2, 10),
      new THREE.MeshStandardMaterial({ color, roughness: 0.8 }));
    body.position.y = 0.9; body.castShadow = true; this.mesh.add(body);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 14),
      new THREE.MeshStandardMaterial({ color: 0xf0c090 }));
    head.position.y = 1.75; head.castShadow = true; this.mesh.add(head);

    // Простое лицо
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x111111 });
    [-0.1, 0.1].forEach(dx => {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 6), eyeMat);
      e.position.set(dx, 1.78, 0.27); this.mesh.add(e);
    });

    // Маркер квеста
    this.marker = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.4, 4),
      new THREE.MeshBasicMaterial({ color: 0xffd700 }));
    this.marker.rotation.x = Math.PI;
    this.marker.position.y = 2.6;
    this.marker.visible = !!questId;
    this.mesh.add(this.marker);

    this.mesh.position.set(x, 0, z);
  }

  update(_delta: number, playerPos: THREE.Vector3): void {
    // Вращение к игроку
    const dx = playerPos.x - this.mesh.position.x;
    const dz = playerPos.z - this.mesh.position.z;
    this.mesh.rotation.y = Math.atan2(dx, dz);

    // Маркер крутится
    this.marker.rotation.y += 0.03;

    // Взаимодействие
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
