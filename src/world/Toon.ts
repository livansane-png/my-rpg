import * as THREE from 'three';

export function toonMat(color: number, emissive = 0x000000): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uEmissive: { value: new THREE.Color(emissive) },
      uLightDir: { value: new THREE.Vector3(0.5, 1, 0.3).normalize() },
    },
    vertexShader: `
      varying vec3 vNormal;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform vec3 uEmissive;
      uniform vec3 uLightDir;
      varying vec3 vNormal;
      void main() {
        float d = dot(normalize(vNormal), normalize(uLightDir)) * 0.5 + 0.5;
        float step1 = d > 0.33 ? 1.0 : 0.0;
        float step2 = d > 0.66 ? 1.0 : 0.0;
        float shade = 0.55 + step1 * 0.25 + step2 * 0.2;
        vec3 col = uColor * shade + uEmissive;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

export function addOutline(mesh: THREE.Mesh, thickness = 0.04, color = 0x111122): THREE.Mesh {
  const outlineMat = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
  const outline = new THREE.Mesh(mesh.geometry, outlineMat);
  outline.scale.setScalar(1 + thickness);
  mesh.add(outline);
  return outline;
}
