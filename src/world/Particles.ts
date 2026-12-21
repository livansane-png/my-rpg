import * as THREE from 'three';

export class Particles {
  points: THREE.Points;
  private positions: Float32Array;
  private velocities: Float32Array;
  private count: number;

  constructor(count = 200) {
    this.count = count;
    this.positions = new Float32Array(count * 3);
    this.velocities = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      this.positions[i * 3] = (Math.random() - 0.5) * 60;
      this.positions[i * 3 + 1] = Math.random() * 10;
      this.positions[i * 3 + 2] = (Math.random() - 0.5) * 60;
      this.velocities[i * 3] = (Math.random() - 0.5) * 0.5;
      this.velocities[i * 3 + 1] = -0.2 - Math.random() * 0.3;
      this.velocities[i * 3 + 2] = (Math.random() - 0.5) * 0.5;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xffffee, size: 0.12, transparent: true, opacity: 0.5, depthWrite: false
    });
    this.points = new THREE.Points(geo, mat);
  }

  update(delta: number, centerX: number, centerZ: number): void {
    for (let i = 0; i < this.count; i++) {
      this.positions[i * 3] += this.velocities[i * 3] * delta;
      this.positions[i * 3 + 1] += this.velocities[i * 3 + 1] * delta;
      this.positions[i * 3 + 2] += this.velocities[i * 3 + 2] * delta;
      if (this.positions[i * 3 + 1] < 0) {
        this.positions[i * 3] = centerX + (Math.random() - 0.5) * 60;
        this.positions[i * 3 + 1] = 10;
        this.positions[i * 3 + 2] = centerZ + (Math.random() - 0.5) * 60;
      }
    }
    (this.points.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
  }
}
