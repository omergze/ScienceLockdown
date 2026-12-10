import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * `userData.static` işaretli (hiç hareket etmeyen, gizlenmeyen) mesh'leri malzemeye göre
 * tek geometride birleştirerek çizim çağrısını azaltır. Etkileşimi engelleyen mesh'ler
 * (`userData.blocker`) sahnede kalır ama çizilmez; ışın testleri onları kullanmayı sürdürür.
 */
const hidden = [THREE.FrontSide, THREE.BackSide, THREE.DoubleSide].map((side) => new THREE.MeshBasicMaterial({ visible: false, side }));

export interface MergeStats {
  source: number;
  merged: number;
}

export function mergeStatic(root: THREE.Object3D): MergeStats {
  root.updateMatrixWorld(true);
  const toRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map<string, THREE.Mesh[]>();
  const visit = (o: THREE.Object3D): void => {
    for (const child of o.children) {
      if (!child.visible) continue;
      const m = child as THREE.Mesh;
      if (m.isMesh && m.userData.static && !(m as unknown as THREE.InstancedMesh).isInstancedMesh && !Array.isArray(m.material) && m.material.visible && (!m.material.transparent || m.material.userData.mergeTransparent) && m.children.length === 0) {
        const key = `${m.material.uuid}|${m.castShadow ? 1 : 0}|${m.receiveShadow ? 1 : 0}|${m.geometry.index ? 1 : 0}`;
        let list = buckets.get(key);
        if (!list) buckets.set(key, (list = []));
        list.push(m);
      }
      visit(child);
    }
  };
  visit(root);

  const stats: MergeStats = { source: 0, merged: 0 };
  const rel = new THREE.Matrix4();
  for (const list of buckets.values()) {
    if (list.length < 2) continue;
    const parts = list.map((m) => m.geometry.clone().applyMatrix4(rel.multiplyMatrices(toRoot, m.matrixWorld)));
    const geo = mergeGeometries(parts, false);
    parts.forEach((p) => p.dispose());
    if (!geo) continue;
    const material = list[0].material as THREE.Material;
    const out = new THREE.Mesh(geo, material);
    out.castShadow = list[0].castShadow;
    out.receiveShadow = list[0].receiveShadow;
    out.name = 'static_merged';
    out.matrixAutoUpdate = false;
    root.add(out);
    for (const m of list) {
      if (m.userData.blocker) {
        m.material = hidden[material.side];
        m.castShadow = false;
      } else m.removeFromParent();
    }
    stats.source += list.length;
    stats.merged++;
  }
  return stats;
}
