import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const loader = new GLTFLoader();

export interface LoadedModel {
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
}

/** Загружает .glb из public/models/. Если файла нет — возвращает null. */
export function loadModel(url: string): Promise<LoadedModel | null> {
  return new Promise(resolve => {
    loader.load(
      url,
      gltf => resolve({ scene: gltf.scene, animations: gltf.animations }),
      undefined,
      () => resolve(null)
    );
  });
}
