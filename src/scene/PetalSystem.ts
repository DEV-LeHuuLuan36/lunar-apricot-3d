import * as THREE from 'three';

type PetalLayer = {
  mesh: THREE.InstancedMesh;
  origins: Float32Array;
  fallTimes: Float32Array;
  delays: Float32Array;
  phases: Float32Array;
  speeds: Float32Array;
  drifts: Float32Array;
  count: number;
};

export const PETAL_COUNT = 20;
const MOTE_COUNT = 18;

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
  private readonly moteOrigins: Float32Array;
  private readonly moteVelocities: Float32Array;
  private readonly dummy = new THREE.Object3D();
  readonly petalCount = PETAL_COUNT;
  readonly spawnPoints: readonly THREE.Vector3[];

  constructor(scene: THREE.Scene, spawnPoints: readonly THREE.Vector3[], private readonly floorY = -1.55) {
    if (spawnPoints.length === 0) throw new RangeError('PetalSystem needs canopy spawn points');
    this.spawnPoints = spawnPoints.map(point => point.clone());
    const geometry = makePetalGeometry();
    const materials = [0xffd566, 0xffc32e].map(color => new THREE.MeshStandardMaterial({
      color,
      roughness: 0.42,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    }));
    for (const [layerIndex, count] of [[0, 12], [1, 8]] as const) {
      const mesh = new THREE.InstancedMesh(geometry, materials[layerIndex] ?? materials[0]!, count);
      const origins = new Float32Array(count * 3);
      const fallTimes = new Float32Array(count);
      const delays = new Float32Array(count);
      const phases = new Float32Array(count);
      const speeds = new Float32Array(count);
      const drifts = new Float32Array(count);
      for (let index = 0; index < count; index++) {
        const spawn = spawnPoints[Math.floor(Math.random() * spawnPoints.length)] ?? spawnPoints[0]!;
        this.setSpawnState(origins, fallTimes, delays, index, spawn, 0.15 + index * 0.12 + Math.random() * 0.9);
        phases[index] = Math.random() * Math.PI * 2;
        speeds[index] = 0.14 + Math.random() * 0.14;
        drifts[index] = 0.035 + Math.random() * 0.055;
        this.dummy.position.set(origins[index * 3] ?? 0, origins[index * 3 + 1] ?? 0, origins[index * 3 + 2] ?? 0);
        this.dummy.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
        this.dummy.scale.setScalar(0);
        this.dummy.updateMatrix();
        mesh.setMatrixAt(index, this.dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
      scene.add(mesh);
      this.layers.push({ mesh, origins, fallTimes, delays, phases, speeds, drifts, count });
    }

    const motePositions = new Float32Array(MOTE_COUNT * 3);
    this.moteOrigins = new Float32Array(MOTE_COUNT * 3);
    this.moteVelocities = new Float32Array(MOTE_COUNT);
    for (let index = 0; index < MOTE_COUNT; index++) {
      const spawn = spawnPoints[Math.floor(Math.random() * spawnPoints.length)] ?? spawnPoints[0]!;
      const offset = index * 3;
      this.moteOrigins[offset] = spawn.x + (Math.random() - 0.5) * 0.28;
      this.moteOrigins[offset + 1] = spawn.y + (Math.random() - 0.5) * 0.2;
      this.moteOrigins[offset + 2] = spawn.z + (Math.random() - 0.5) * 0.28;
      motePositions[offset] = this.moteOrigins[offset] ?? spawn.x;
      motePositions[offset + 1] = this.moteOrigins[offset + 1] ?? spawn.y;
      motePositions[offset + 2] = this.moteOrigins[offset + 2] ?? spawn.z;
      this.moteVelocities[index] = 0.05 + Math.random() * 0.12;
    }
    const moteGeometry = new THREE.BufferGeometry();
    moteGeometry.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
    this.motes = new THREE.Points(moteGeometry, new THREE.PointsMaterial({
      color: 0xffd878,
      size: 0.028,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    }));
    scene.add(this.motes);
  }

  update(delta: number, time: number): void {
    for (const layer of this.layers) {
      for (let index = 0; index < layer.count; index++) {
        const offset = index * 3;
        let fallTime = (layer.fallTimes[index] ?? 0) + delta;
        let delay = layer.delays[index] ?? 0;
        const phase = layer.phases[index] ?? 0;
        const speed = layer.speeds[index] ?? 0.5;
        if (delay > 0) {
          delay = Math.max(0, delay - delta);
          layer.delays[index] = delay;
          fallTime = 0;
        } else {
          const originY = layer.origins[offset + 1] ?? 0;
          const y = originY - speed * fallTime;
          if (y < this.floorY) {
            const spawn = this.spawnPoints[Math.floor(Math.random() * this.spawnPoints.length)] ?? this.spawnPoints[0]!;
            this.setSpawnState(layer.origins, layer.fallTimes, layer.delays, index, spawn, 0.35 + Math.random() * 0.65);
            fallTime = 0;
            delay = layer.delays[index] ?? 0;
          }
        }
        layer.fallTimes[index] = fallTime;
        const originX = layer.origins[offset] ?? 0;
        const originY = layer.origins[offset + 1] ?? 0;
        const originZ = layer.origins[offset + 2] ?? 0;
        const x = originX + Math.sin(time * 0.62 + phase) * (layer.drifts[index] ?? 0.05);
        const y = originY - speed * fallTime;
        const z = originZ + Math.sin(time * 0.48 + phase) * 0.035;
        this.dummy.position.set(x, y, z);
        this.dummy.rotation.set(phase + fallTime * (0.18 + layerIndexSpeed(index) * 0.16), fallTime * 0.24 + phase, Math.sin(fallTime * 0.5 + phase) * 0.42);
        const floorFade = Math.max(0, Math.min(1, (y - this.floorY) / 0.45));
        const fadeIn = delay > 0 ? 0 : Math.min(1, fallTime / 0.7);
        this.dummy.scale.setScalar((0.58 + Math.sin(time * 0.9 + phase) * 0.08) * fadeIn * floorFade);
        this.dummy.updateMatrix();
        layer.mesh.setMatrixAt(index, this.dummy.matrix);
      }
      layer.mesh.instanceMatrix.needsUpdate = true;
    }
    const positions = this.motes.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let index = 0; index < positions.count; index++) {
      const offset = index * 3;
      positions.setX(index, (this.moteOrigins[offset] ?? 0) + Math.sin(time * 0.55 + index) * 0.05);
      positions.setY(index, (this.moteOrigins[offset + 1] ?? 0) + Math.sin(time * 0.7 + index) * (this.moteVelocities[index] ?? 0.07) * 0.18);
      positions.setZ(index, (this.moteOrigins[offset + 2] ?? 0) + Math.cos(time * 0.5 + index) * 0.04);
    }
    positions.needsUpdate = true;
  }

  private setSpawnState(
    origins: Float32Array,
    fallTimes: Float32Array,
    delays: Float32Array,
    index: number,
    spawn: THREE.Vector3,
    delay: number,
  ): void {
    const offset = index * 3;
    origins[offset] = spawn.x + (Math.random() - 0.5) * 0.12;
    origins[offset + 1] = spawn.y + (Math.random() - 0.5) * 0.08;
    origins[offset + 2] = spawn.z + (Math.random() - 0.5) * 0.12;
    fallTimes[index] = 0;
    delays[index] = delay;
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

