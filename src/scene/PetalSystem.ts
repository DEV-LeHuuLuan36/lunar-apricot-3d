import * as THREE from 'three';

type PetalLayer = {
  mesh: THREE.InstancedMesh;
  positions: Float32Array;
  phases: Float32Array;
  speeds: Float32Array;
  drifts: Float32Array;
  count: number;
  width: number;
};

function makePetalGeometry(): THREE.BufferGeometry {
  const rows = 7;
  const columns = 5;
  const positions: number[] = [];
  const indices: number[] = [];
  for (let row = 0; row <= rows; row++) {
    const t = row / rows;
    for (let column = 0; column <= columns; column++) {
      const s = column / columns * 2 - 1;
      const width = Math.sin(t * Math.PI) * 0.095 * (0.82 + t * 0.18);
      const z = 0.04 * t * t + 0.035 * (1 - s * s) * Math.sin(t * Math.PI);
      positions.push(s * width, t * 0.27, z);
    }
  }
  for (let row = 0; row < rows; row++) for (let column = 0; column < columns; column++) {
    const a = row * (columns + 1) + column;
    const b = a + columns + 1;
    indices.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export class PetalSystem {
  private readonly layers: PetalLayer[] = [];
  private readonly motes: THREE.Points;
  private readonly moteVelocities: Float32Array;
  private readonly dummy = new THREE.Object3D();

  constructor(scene: THREE.Scene) {
    const geometry = makePetalGeometry();
    const materials = [0xffd566, 0xffc32e].map(color => new THREE.MeshStandardMaterial({ color, roughness: 0.42, side: THREE.DoubleSide, transparent: true, opacity: 0.78, depthWrite: false }));
    for (const [layerIndex, count] of [[0, 38], [1, 26]] as const) {
      const mesh = new THREE.InstancedMesh(geometry, materials[layerIndex] ?? materials[0]!, count);
      const positions = new Float32Array(count * 3);
      const phases = new Float32Array(count);
      const speeds = new Float32Array(count);
      const drifts = new Float32Array(count);
      const width = layerIndex === 0 ? 6 : 5;
      for (let index = 0; index < count; index++) {
        positions[index * 3] = (Math.random() - 0.5) * width;
        positions[index * 3 + 1] = Math.random() * 7 - 2;
        positions[index * 3 + 2] = (Math.random() - 0.5) * 4;
        phases[index] = Math.random() * Math.PI * 2;
        speeds[index] = 0.32 + Math.random() * 0.65;
        drifts[index] = (Math.random() - 0.5) * 0.24;
        this.dummy.position.set(positions[index * 3] ?? 0, positions[index * 3 + 1] ?? 0, positions[index * 3 + 2] ?? 0);
        this.dummy.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
        this.dummy.scale.setScalar(0.58 + Math.random() * 0.64);
        this.dummy.updateMatrix();
        mesh.setMatrixAt(index, this.dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
      scene.add(mesh);
      this.layers.push({ mesh, positions, phases, speeds, drifts, count, width });
    }

    const motePositions = new Float32Array(35 * 3);
    this.moteVelocities = new Float32Array(35);
    for (let index = 0; index < 35; index++) {
      motePositions[index * 3] = (Math.random() - 0.5) * 5;
      motePositions[index * 3 + 1] = Math.random() * 5 - 1;
      motePositions[index * 3 + 2] = (Math.random() - 0.5) * 3;
      this.moteVelocities[index] = 0.05 + Math.random() * 0.12;
    }
    const moteGeometry = new THREE.BufferGeometry();
    moteGeometry.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
    this.motes = new THREE.Points(moteGeometry, new THREE.PointsMaterial({ color: 0xffd878, size: 0.035, transparent: true, opacity: 0.5, depthWrite: false }));
    scene.add(this.motes);
  }

  update(delta: number, time: number): void {
    for (const layer of this.layers) {
      for (let index = 0; index < layer.count; index++) {
        const offset = index * 3;
        let x = layer.positions[offset] ?? 0;
        let y = layer.positions[offset + 1] ?? 0;
        let z = layer.positions[offset + 2] ?? 0;
        const phase = layer.phases[index] ?? 0;
        const speed = layer.speeds[index] ?? 0.5;
        x += Math.sin(time * 0.8 + phase) * delta * (layer.drifts[index] ?? 0.08) + Math.cos(time * 1.3 + phase) * delta * 0.08;
        y -= speed * delta;
        z += Math.sin(time * 0.65 + phase) * delta * 0.055;
        if (y < -2.25) {
          y = 4.2 + Math.random() * 2.2;
          x = (Math.random() - 0.5) * layer.width;
          z = (Math.random() - 0.5) * 4;
        }
        layer.positions[offset] = x;
        layer.positions[offset + 1] = y;
        layer.positions[offset + 2] = z;
        this.dummy.position.set(x, y, z);
        this.dummy.rotation.set(phase + time * (0.65 + layerIndexSpeed(index)), time * 0.55 + phase, Math.sin(time + phase) * 0.65);
        this.dummy.scale.setScalar(0.58 + Math.sin(time * 1.2 + phase) * 0.12);
        this.dummy.updateMatrix();
        layer.mesh.setMatrixAt(index, this.dummy.matrix);
      }
      layer.mesh.instanceMatrix.needsUpdate = true;
    }
    const positions = this.motes.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let index = 0; index < positions.count; index++) {
      const next = positions.getY(index) + (this.moteVelocities[index] ?? 0.07) * delta;
      positions.setY(index, next > 4 ? -1.5 : next);
    }
    positions.needsUpdate = true;
  }

  dispose(): void {
    for (const layer of this.layers) {
      layer.mesh.geometry.dispose();
      const mats = Array.isArray(layer.mesh.material) ? layer.mesh.material : [layer.mesh.material];
      mats.forEach(material => material.dispose());
    }
    this.motes.geometry.dispose();
    (this.motes.material as THREE.Material).dispose();
  }
}

function layerIndexSpeed(index: number): number {
  return 0.6 + (index % 5) * 0.1;
}

