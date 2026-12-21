import * as THREE from 'three';

export class Sky {
  mesh: THREE.Mesh;
  private mat: THREE.ShaderMaterial;

  constructor() {
    this.mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x2e6bc9) },
        bottomColor: { value: new THREE.Color(0xd8ecff) },
        sunDir: { value: new THREE.Vector3(0.5, 0.7, 0.3).normalize() },
        sunColor: { value: new THREE.Color(0xfff5cc) },
        time: { value: 0 },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 bottomColor;
        uniform vec3 sunDir;
        uniform vec3 sunColor;
        uniform float time;
        varying vec3 vWorldPos;

        // Простой шум для облаков
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          float a = hash(i), b = hash(i + vec2(1,0)), c = hash(i + vec2(0,1)), d = hash(i + vec2(1,1));
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
        }
        float fbm(vec2 p) {
          float v = 0.0, a = 0.5;
          for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.0; a *= 0.5; }
          return v;
        }

        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = clamp(dir.y * 1.2 + 0.1, 0.0, 1.0);
          vec3 col = mix(bottomColor, topColor, pow(h, 0.7));

          // Солнце
          float sun = pow(max(dot(dir, normalize(sunDir)), 0.0), 64.0);
          col += sunColor * sun * 1.6;

          // Облака (только выше горизонта)
          if (dir.y > 0.02) {
            vec2 uv = dir.xz / (dir.y + 0.15);
            float c = fbm(uv * 1.2 + vec2(time * 0.008, time * 0.004));
            c = smoothstep(0.55, 0.85, c);
            vec3 cloudCol = mix(vec3(1.0), vec3(0.85, 0.9, 1.0), c);
            col = mix(col, cloudCol, c * 0.55);
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(180, 32, 16), this.mat);
  }

  update(time: number): void {
    this.mat.uniforms.time.value = time;
  }
}
