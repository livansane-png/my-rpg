import * as THREE from 'three';
import { bus } from '../core/EventBus';

export class Slime {
  mesh: THREE.Group;
  hp = 30; maxHp = 30;
  alive = true;
  private speed = 0.035;
  private state: 'patrol' | 'chase' | 'attack' = 'patrol';
  private patrolDir = Math.random() * Math.PI * 2;
  private attackCooldown = 0;
  private bobTime = Math.random() * 10;
  private body: THREE.Mesh;
  private bar: THREE.Mesh;
  private barBg: THREE.Mesh;
  private hitFlash = 0;

  constructor(x: number, z: number) {
    this.mesh = new THREE.Group();
    this.body = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 24, 18),
      new THREE.MeshStandardMaterial({ color: 0x55cc55, roughness: 0.35, emissive: 0x114411 })
    );
    this.body.scale.y = 0.75;
    this.body.castShadow = true;
    this.mesh.add(this.body);

    const eyeMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
    const pupilMat = new THREE.MeshStandardMaterial({ color: 0x111111 });
    [-0.18, 0.18].forEach(dx => {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), eyeMat);
      e.position.set(dx, 0.15, 0.48); this.body.add(e);
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), pupilMat);
      p.position.set(dx, 0.15, 0.56); this.body.add(p);
    });

    this.barBg = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 0.14),
      new THREE.MeshBasicMaterial({ color: 0x220000 }));
    this.barBg.position.y = 1.2;
    this.mesh.add(this.barBg);
    this.bar = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.1),
      new THREE.MeshBasicMaterial({ color: 0xff3333 }));
    this.bar.position.y = 1.2;
    this.bar.position.z = 0.01;
    this.mesh.add(this.bar);
    this.barBg.visible = false;
    this.bar.visible = false;

    this.mesh.position.set(x, 0.45, z);
  }

  update(delta: number, playerPos: THREE.Vector3): void {
    if (!this.alive) return;
    this.bobTime += delta * 4;
    this.body.scale.y = 0.75 + Math.sin(this.bobTime) * 0.06;

    // Вспышка при попадании
    if (this.hitFlash > 0) {
      this.hitFlash -= delta;
      (this.body.material as THREE.MeshStandardMaterial).emissive.setHex(0xff0000);
    } else {
      (this.body.material as THREE.MeshStandardMaterial).emissive.setHex(0x114411);
    }

    const dx = playerPos.x - this.mesh.position.x;
    const dz = playerPos.z - this.mesh.position.z;
    const dist = Math.hypot(dx, dz);

    if (dist < 12) this.state = 'chase';
    else this.state = 'patrol';

    if (this.state === 'chase') {
      if (dist > 1.6) {
        this.mesh.position.x += (dx / dist) * this.speed * 60 * delta;
        this.mesh.position.z += (dz / dist) * this.speed * 60 * delta;
        this.mesh.rotation.y = Math.atan2(dx, dz);
      } else {
        this.attackCooldown -= delta;
        if (this.attackCooldown <= 0) {
          this.attackCooldown = 1.5;
          bus.emit('player:damage', { amount: 8 });
        }
      }
    } else {
      this.patrolDir += (Math.random() - 0.5) * delta * 2;
      this.mesh.position.x += Math.cos(this.patrolDir) * this.speed * 40 * delta;
      this.mesh.position.z += Math.sin(this.patrolDir) * this.speed * 40 * delta;
    }

    const lim = 55;
    this.mesh.position.x = Math.max(-lim, Math.min(lim, this.mesh.position.x));
    this.mesh.position.z = Math.max(-lim, Math.min(lim, this.mesh.position.z));

    const showBar = this.hp < this.maxHp;
    this.barBg.visible = showBar;
    this.bar.visible = showBar;
    this.bar.scale.x = Math.max(0.001, this.hp / this.maxHp);

    // Бильярд (поворот полоски к камере) — приблизительно, без камеры
    this.barBg.lookAt(playerPos.x, 1.2 + playerPos.y, playerPos.z);
    this.bar.lookAt(playerPos.x, 1.2 + playerPos.y, playerPos.z);
  }

  takeDamage(amount: number): void {
    if (!this.alive) return;
    this.hp -= amount;
    this.hitFlash = 0.15;
    if (this.hp <= 0) {
      this.alive = false;
      this.mesh.visible = false;
      bus.emit('enemy:killed', { x: this.mesh.position.x, z: this.mesh.position.z });
    }
  }
}
