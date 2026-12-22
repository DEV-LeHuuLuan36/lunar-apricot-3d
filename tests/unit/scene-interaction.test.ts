import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { EnvelopeMesh } from '../../src/scene/EnvelopeMesh';
import { PETAL_COUNT, PetalSystem } from '../../src/scene/PetalSystem';
import { canSelectPointer, markPointerMove, type PointerGesture } from '../../src/scene/pointerGesture';

describe('scene interaction safeguards', () => {
  it('exposes only solid envelope meshes as raycast hit targets', () => {
    const envelope = new EnvelopeMesh('env-test', new THREE.Vector3(1, 2, 3), 0, 'Lộc', '50.000 đ');

    expect(envelope.hitTargets).toHaveLength(3);
    expect(envelope.hitTargets.every(target => target instanceof THREE.Mesh)).toBe(true);
    expect(envelope.hitTargets.every(target => target.userData.id === 'env-test')).toBe(true);
    expect(envelope.hitTargets.some(target => target instanceof THREE.Points)).toBe(false);

    envelope.dispose();
  });

  it('keeps every initial petal inside the supplied canopy bounds', () => {
    const scene = new THREE.Scene();
    const spawnPoints = [
      new THREE.Vector3(-1, 0.4, 0),
      new THREE.Vector3(0, 1.2, 0.2),
      new THREE.Vector3(1, 2.1, -0.2),
    ];
    const petals = new PetalSystem(scene, spawnPoints);
    const petalMeshes = scene.children.filter(child => child instanceof THREE.InstancedMesh) as THREE.InstancedMesh[];

    expect(petals.petalCount).toBe(PETAL_COUNT);
    expect(petalMeshes).toHaveLength(2);
    expect(petalMeshes.reduce((total, mesh) => total + mesh.count, 0)).toBe(PETAL_COUNT);
    const matrix = new THREE.Matrix4();
    for (const petalMesh of petalMeshes) {
      for (let index = 0; index < petalMesh.count; index++) {
        petalMesh.getMatrixAt(index, matrix);
        const y = matrix.elements[13];
        expect(y).toBeGreaterThanOrEqual(0.4 - 0.12);
        expect(y).toBeLessThanOrEqual(2.1 + 0.12);
      }
    }

    petals.dispose();
  });

  it('rejects an orbit drag and accepts only a stationary primary click', () => {
    const gesture: PointerGesture = { x: 100, y: 100, pointerId: 7, active: true };
    const dragged = markPointerMove(gesture, { clientX: 108, clientY: 104, pointerId: 7 });

    expect(dragged.active).toBe(false);
    expect(canSelectPointer(dragged, { clientX: 108, clientY: 104, pointerId: 7 }, true)).toBe(false);
    expect(canSelectPointer(gesture, { clientX: 103, clientY: 104, pointerId: 7 }, true)).toBe(true);
    expect(canSelectPointer(gesture, { clientX: 103, clientY: 104, pointerId: 7 }, false)).toBe(false);
  });
});
