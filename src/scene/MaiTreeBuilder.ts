import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export interface MaiTreeBuild {
  root: THREE.Group;
  anchors: THREE.Vector3[];
  petalSpawnPoints: THREE.Vector3[];
  update(time: number): void;
}

type Limb = {
  curve: THREE.CatmullRomCurve3;
  yaw: number;
  pitch: number;
  length: number;
};

type Placement = { position: THREE.Vector3; quaternion?: THREE.Quaternion; scale?: THREE.Vector3 };

const TAU = Math.PI * 2;
const PRIMARY_COUNT = 12;
const PRIMARY_START_YAW = 0.35;
const SOIL_Y = -1.66;
const PEBBLE_COLORS = ['#f4f1ea', '#ebe6dc', '#dfd8cc', '#f9f7f2'];
const LIGHT_COLORS = ['#ffe394', '#ffd06b'];
const BLOSSOM_TINTS = ['#ffffff', '#fff3c4', '#ffe588'];
const IDENTITY = new THREE.Quaternion();
const UNIT = new THREE.Vector3(1, 1, 1);

// Spread 1..20 envelopes evenly 360 degrees around outer canopy without clumping
const ANCHOR_ORDER = [0, 6, 3, 9, 1, 7, 4, 10, 2, 8, 5, 11];

function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function pick<T>(items: T[], rnd: () => number): T {
  const item = items[Math.floor(rnd() * items.length)];
  if (!item) throw new Error('Danh sách rỗng');
  return item;
}

function createBarkTextures(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cctx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d');

  if (cctx && bctx) {
    cctx.fillStyle = '#4e3324';
    cctx.fillRect(0, 0, size, size);
    bctx.fillStyle = '#707070';
    bctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 160; i++) {
      const x = (i * 53) % size;
      const w = 1 + (i % 3);
      const tone = i % 3 === 0 ? '#362015' : i % 3 === 1 ? '#5e3d2b' : '#704b36';
      cctx.fillStyle = tone;
      cctx.globalAlpha = 0.35 + (i % 5) * 0.08;
      cctx.fillRect(x, 0, w, size);

      const bumpShade = i % 2 === 0 ? 48 : 178;
      bctx.fillStyle = `rgb(${bumpShade},${bumpShade},${bumpShade})`;
      bctx.globalAlpha = 0.3 + (i % 4) * 0.08;
      bctx.fillRect(x, 0, w, size);
    }

    for (let k = 0; k < 24; k++) {
      const cx = (k * 97) % size;
      const cy = (k * 61) % size;
      const rx = 3 + (k % 5);
      const ry = 8 + (k % 12);
      cctx.globalAlpha = 0.3;
      cctx.fillStyle = '#2c1910';
      cctx.beginPath();
      cctx.ellipse(cx, cy, rx, ry, 0.15, 0, TAU);
      cctx.fill();

      bctx.globalAlpha = 0.38;
      bctx.fillStyle = '#282828';
      bctx.beginPath();
      bctx.ellipse(cx, cy, rx, ry, 0.15, 0, TAU);
      bctx.fill();
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 6);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 6);

  return { map, bumpMap };
}

function createBlossomTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, size, 0, 0);
    grad.addColorStop(0.0, '#d67e08');
    grad.addColorStop(0.32, '#f5ba1c');
    grad.addColorStop(0.72, '#ffdc52');
    grad.addColorStop(1.0, '#fff5ba');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = 'rgba(214, 126, 8, 0.16)';
    ctx.lineWidth = 1.4;
    for (let v = -2; v <= 2; v++) {
      ctx.beginPath();
      ctx.moveTo(size / 2, size);
      ctx.quadraticCurveTo(size / 2 + v * 12, size * 0.55, size / 2 + v * 20, size * 0.14);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function taperedTube(curve: THREE.CatmullRomCurve3, startRadius: number, endRadius: number, segments: number, radial: number): THREE.BufferGeometry {
  const geometry = new THREE.TubeGeometry(curve, segments, 1, radial, false);
  const position = geometry.getAttribute('position');
  const frame = curve.computeFrenetFrames(segments, false);
  const center = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const binormal = new THREE.Vector3();
  for (let ring = 0; ring <= segments; ring++) {
    const u = ring / segments;
    curve.getPointAt(u, center);
    const currentRadius = Math.max(0.0026, lerp(startRadius, endRadius, Math.pow(u, 0.85)));
    const n = frame.normals[ring];
    const b = frame.binormals[ring];
    if (!n || !b) continue;
    for (let side = 0; side <= radial; side++) {
      const vertex = ring * (radial + 1) + side;
      const angle = (side / radial) * TAU;
      normal.copy(n).multiplyScalar(Math.cos(angle));
      binormal.copy(b).multiplyScalar(Math.sin(angle));
      position.setXYZ(
        vertex,
        center.x + (normal.x + binormal.x) * currentRadius,
        center.y + (normal.y + binormal.y) * currentRadius,
        center.z + (normal.z + binormal.z) * currentRadius,
      );
    }
  }
  position.needsUpdate = true;
  geometry.computeVertexNormals();
  return geometry;
}

function makePetalGeometry(): THREE.BufferGeometry {
  const rows = 5;
  const columns = 4;
  const vertices: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let row = 0; row <= rows; row++) {
    const t = row / rows;
    const width = 0.007 + Math.sin(Math.PI * Math.pow(t, 0.78)) * 0.044;
    for (let column = 0; column <= columns; column++) {
      const u = column / columns;
      const s = u * 2 - 1;
      const x = s * width;
      const y = 0.01 + t * 0.088;
      const cup = 0.01 * (1 - s * s) * Math.sin(Math.PI * t) + 0.018 * t * t;
      vertices.push(x, y, cup);
      uvs.push(u, t);
    }
  }
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const a = row * (columns + 1) + column;
      const b = a + columns + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function makeBlossomGeometry(): THREE.BufferGeometry {
  const petal = makePetalGeometry();
  const petals: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) {
    petals.push(petal.clone().rotateZ((i * TAU) / 5));
  }
  const merged = mergeGeometries(petals, false);
  petal.dispose();
  petals.forEach(item => item.dispose());
  if (!merged) throw new Error('Không thể dựng hình hoa mai');
  merged.computeVertexNormals();
  return merged;
}

function makeLeafGeometry(): THREE.BufferGeometry {
  const positions = new Float32Array([
    0, 0, 0.014,
    0.34, 0.02, 0,
    0.64, 0.015, -0.004,
    0.92, 0, 0,
    0.64, -0.015, 0.004,
    0.34, -0.02, 0,
    0, 0, -0.014,
  ]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex([0, 1, 6, 1, 2, 6, 2, 3, 6, 3, 4, 6, 4, 5, 6, 5, 0, 6]);
  geometry.computeVertexNormals();
  return geometry;
}

function makeLuckyCoinGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, 0.045, 0, TAU, false);
  const hole = new THREE.Path();
  hole.moveTo(-0.014, -0.014);
  hole.lineTo(0.014, -0.014);
  hole.lineTo(0.014, 0.014);
  hole.lineTo(-0.014, 0.014);
  hole.closePath();
  shape.holes.push(hole);
  return new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: false, curveSegments: 16 });
}

function mergeBark(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(parts, false);
  parts.forEach(part => part.dispose());
  if (!merged) throw new Error('Không thể gộp hình thân cây');
  return merged;
}

function createLimb(origin: THREE.Vector3, yaw: number, pitch: number, length: number, arch: number, wiggle: number): Limb {
  const dir = new THREE.Vector3(Math.cos(pitch) * Math.cos(yaw), Math.sin(pitch), Math.cos(pitch) * Math.sin(yaw));
  const side = new THREE.Vector3(-Math.sin(yaw), 0, Math.cos(yaw));
  const at = (along: number, up: number, lat: number): THREE.Vector3 =>
    origin
      .clone()
      .addScaledVector(dir, length * along)
      .add(new THREE.Vector3(0, length * up, 0))
      .addScaledVector(side, length * lat);
  const curve = new THREE.CatmullRomCurve3(
    [
      origin.clone(),
      at(0.32, arch * 0.28, wiggle * 0.55),
      at(0.68, arch * 0.85, -wiggle * 0.45),
      at(1.0, arch * 1.15, wiggle * 0.2),
    ],
    false,
    'centripetal',
  );
  return { curve, yaw, pitch, length };
}

function anchorBelowTip(limb: Limb): THREE.Vector3 {
  const tip = limb.curve.getPoint(0.92);
  const outward = new THREE.Vector3(tip.x, 0, tip.z);
  if (outward.lengthSq() < 1e-6) outward.set(1, 0, 0);
  outward.normalize();
  return tip.addScaledVector(outward, 0.14).add(new THREE.Vector3(0, -0.26, 0.04));
}

function randomOffset(rnd: () => number, radius: number): THREE.Vector3 {
  const theta = rnd() * TAU;
  const phi = Math.acos(2 * rnd() - 1);
  const r = radius * (0.3 + 0.7 * rnd());
  return new THREE.Vector3(
    Math.sin(phi) * Math.cos(theta) * r,
    Math.cos(phi) * r * 0.78,
    Math.sin(phi) * Math.sin(theta) * r,
  );
}

function placeInstances(mesh: THREE.InstancedMesh, placements: Placement[]): THREE.InstancedMesh {
  const matrix = new THREE.Matrix4();
  placements.forEach((placement, index) => {
    matrix.compose(placement.position, placement.quaternion ?? IDENTITY, placement.scale ?? UNIT);
    mesh.setMatrixAt(index, matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
  return mesh;
}

function createPlanter(rnd: () => number): THREE.Group {
  const group = new THREE.Group();
  const glaze = new THREE.MeshPhysicalMaterial({
    color: 0x94432a,
    roughness: 0.42,
    metalness: 0.03,
    clearcoat: 0.32,
    clearcoatRoughness: 0.4,
  });
  const gold = new THREE.MeshStandardMaterial({ color: 0xd4ae5c, metalness: 0.82, roughness: 0.24 });
  const soil = new THREE.MeshStandardMaterial({ color: 0x261a16, roughness: 0.94 });

  // Sleeker wide Vietnamese ceramic basin proportioned beneath a tall canopy
  const profile = [
    new THREE.Vector2(0, -2.24), new THREE.Vector2(0.48, -2.24), new THREE.Vector2(0.55, -2.2),
    new THREE.Vector2(0.58, -2.14), new THREE.Vector2(0.54, -2.08), new THREE.Vector2(0.72, -1.96),
    new THREE.Vector2(0.86, -1.78), new THREE.Vector2(0.93, -1.66), new THREE.Vector2(0.91, -1.61),
    new THREE.Vector2(0.96, -1.55), new THREE.Vector2(0.91, -1.51), new THREE.Vector2(0.83, -1.52),
    new THREE.Vector2(0.79, -1.6), new THREE.Vector2(0.74, -1.66), new THREE.Vector2(0, -1.66),
  ];
  const vessel = new THREE.Mesh(new THREE.LatheGeometry(profile, 64), glaze);
  vessel.castShadow = true;
  vessel.receiveShadow = true;
  group.add(vessel);

  const lipBand = new THREE.Mesh(new THREE.TorusGeometry(0.91, 0.018, 10, 64), gold);
  lipBand.rotation.x = Math.PI / 2;
  lipBand.position.y = -1.52;
  const footBand = new THREE.Mesh(new THREE.TorusGeometry(0.57, 0.016, 10, 48), gold);
  footBand.rotation.x = Math.PI / 2;
  footBand.position.y = -2.18;
  const soilDisk = new THREE.Mesh(new THREE.CircleGeometry(0.8, 48), soil);
  soilDisk.rotation.x = -Math.PI / 2;
  soilDisk.position.y = SOIL_Y + 0.01;
  group.add(lipBand, footBand, soilDisk);

  // Dense bed of small, natural flat-rounded white river pebbles (sỏi trắng)
  const pebbleGeometry = new THREE.IcosahedronGeometry(1, 1);
  const pebbleMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.52, metalness: 0 });
  const pebbleCount = 420;
  const pebbles = new THREE.InstancedMesh(pebbleGeometry, pebbleMaterial, pebbleCount);
  const pebblePlacements: Placement[] = [];
  for (let i = 0; i < pebbleCount; i++) {
    const rNorm = Math.sqrt(rnd());
    const radius = 0.1 + 0.69 * rNorm;
    const angle = rnd() * TAU;
    const sx = 0.028 + 0.022 * rnd();
    const sy = sx * (0.42 + 0.14 * rnd());
    const sz = sx * (0.76 + 0.34 * rnd());
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const mound = 0.075 * (1 - rNorm * rNorm);
    const y = SOIL_Y + sy * 0.65 + mound + (rnd() - 0.5) * 0.014;
    const quaternion = new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 0.35, rnd() * TAU, rnd() * 0.35));
    pebblePlacements.push({ position: new THREE.Vector3(x, y, z), quaternion, scale: new THREE.Vector3(sx, sy, sz) });
  }
  placeInstances(pebbles, pebblePlacements);
  const color = new THREE.Color();
  for (let i = 0; i < pebbleCount; i++) {
    color.set(pick(PEBBLE_COLORS, rnd));
    pebbles.setColorAt(i, color);
  }
  if (pebbles.instanceColor) pebbles.instanceColor.needsUpdate = true;
  pebbles.castShadow = true;
  pebbles.receiveShadow = true;
  group.add(pebbles);

  return group;
}

type Skeleton = {
  barkParts: THREE.BufferGeometry[];
  primaries: Limb[];
  secondaries: Limb[];
  tertiaries: Limb[];
  shoots: Limb[];
  anchors: THREE.Vector3[];
};

function buildSkeleton(rnd: () => number): Skeleton {
  // Slender gnarled main trunk rising through the center of the tall "tàn thông" canopy
  const trunk = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(0, SOIL_Y - 0.02, 0),
      new THREE.Vector3(0.05, -1.15, 0.03),
      new THREE.Vector3(-0.07, -0.45, -0.02),
      new THREE.Vector3(0.06, 0.35, 0.03),
      new THREE.Vector3(-0.05, 1.25, -0.02),
      new THREE.Vector3(0.04, 2.05, 0.02),
      new THREE.Vector3(-0.02, 2.68, 0),
    ],
    false,
    'centripetal',
  );
  const barkParts: THREE.BufferGeometry[] = [taperedTube(trunk, 0.135, 0.016, 44, 12)];

  // Subtle exposed roots gripping the white pebbles
  for (const [x, z] of [[-0.22, 0.12], [0.2, 0.1], [0.02, -0.2], [-0.14, -0.15]] as const) {
    const start = new THREE.Vector3(0, SOIL_Y + 0.08, 0);
    const mid = new THREE.Vector3(x * 0.65, SOIL_Y + 0.04, z * 0.65);
    const tip = new THREE.Vector3(x * 1.2, SOIL_Y + 0.01, z * 1.2);
    barkParts.push(taperedTube(new THREE.CatmullRomCurve3([start, mid, tip], false, 'centripetal'), 0.055, 0.014, 10, 7));
  }

  const primaries: Limb[] = [];
  const secondaries: Limb[] = [];
  const tertiaries: Limb[] = [];
  const shoots: Limb[] = [];
  const anchorCandidatesByPrimary: Limb[][] = [];

  for (let i = 0; i < PRIMARY_COUNT; i++) {
    // Tier from low-spreading base boughs (f=0) up to graceful crown boughs (f=1)
    const f = ((i * 5) % PRIMARY_COUNT) / (PRIMARY_COUNT - 1);
    const yaw = PRIMARY_START_YAW + (i * TAU) / PRIMARY_COUNT + (rnd() - 0.5) * 0.18;
    const trunkU = lerp(0.14, 0.78, f);
    const origin = trunk.getPoint(trunkU);

    // Wide lower-mid canopy tapering gracefully to an airy conical-oval apex
    const pitch = lerp(0.46, 1.12, f) + (rnd() - 0.5) * 0.1;
    const length = lerp(1.95, 0.85, Math.pow(f, 0.85)) * (0.92 + 0.16 * rnd());
    const primary = createLimb(origin, yaw, pitch, length, 0.18, (rnd() - 0.5) * 0.14);
    primaries.push(primary);
    barkParts.push(taperedTube(primary.curve, lerp(0.068, 0.032, f), 0.016, 18, 8));

    const branchAnchors: Limb[] = [];
    const secTs = [0.24, 0.47, 0.7, 0.9];
    for (let k = 0; k < secTs.length; k++) {
      const t = secTs[k] ?? 0.6;
      const side = k % 2 === 0 ? 1 : -1;
      const secYaw = yaw + side * (0.48 + 0.24 * rnd());
      const secPitch = clamp(pitch + lerp(0.14, -0.06, t) + (rnd() - 0.5) * 0.18, 0.18, 1.32);
      const secLength = length * lerp(0.56, 0.38, t) * (0.9 + 0.2 * rnd());
      const secondary = createLimb(primary.curve.getPoint(t), secYaw, secPitch, secLength, 0.16, (rnd() - 0.5) * 0.16);
      secondaries.push(secondary);
      branchAnchors.push(secondary);
      barkParts.push(taperedTube(secondary.curve, lerp(0.034, 0.018, f), 0.009, 12, 6));

      // Tertiary forks (rẽ nhiều nhánh nhỏ)
      const tertTs = [0.38, 0.72, 0.94];
      for (let m = 0; m < tertTs.length; m++) {
        const tt = tertTs[m] ?? 0.7;
        const tSide = m === 2 ? 0 : m % 2 === 0 ? 1 : -1;
        const tertYaw = secYaw + tSide * (0.46 + 0.22 * rnd()) + (rnd() - 0.5) * 0.18;
        const tertPitch = clamp(secPitch + (rnd() - 0.35) * 0.36, 0.12, 1.42);
        const tertLength = secLength * (0.48 + 0.18 * rnd());
        const tertiary = createLimb(secondary.curve.getPoint(tt), tertYaw, tertPitch, tertLength, 0.12, (rnd() - 0.5) * 0.14);
        tertiaries.push(tertiary);
        barkParts.push(taperedTube(tertiary.curve, 0.014, 0.0045, 8, 5));

        // Fine outer shoots poking delicately out of the golden canopy
        for (const shootSide of [-1, 1]) {
          if (rnd() > 0.72) continue;
          const shoot = createLimb(
            tertiary.curve.getPoint(0.55 + 0.35 * rnd()),
            tertYaw + shootSide * (0.38 + 0.25 * rnd()),
            clamp(tertPitch + (rnd() - 0.3) * 0.4, 0.08, 1.48),
            tertLength * (0.48 + 0.22 * rnd()),
            0.1,
            (rnd() - 0.5) * 0.12,
          );
          shoots.push(shoot);
          barkParts.push(taperedTube(shoot.curve, 0.0065, 0.0026, 6, 4));
        }
      }
    }
    anchorCandidatesByPrimary.push(branchAnchors);
  }

  // Crown apex fine twigs so the top tapers into a delicate feathery peak
  const apex = trunk.getPoint(0.96);
  for (let a = 0; a < 5; a++) {
    const aYaw = (a * TAU) / 5 + rnd() * 0.3;
    const crownTwig = createLimb(apex, aYaw, 0.92 + rnd() * 0.35, 0.52 + rnd() * 0.2, 0.14, (rnd() - 0.5) * 0.12);
    tertiaries.push(crownTwig);
    barkParts.push(taperedTube(crownTwig.curve, 0.016, 0.004, 8, 5));
  }

  // Distribute 20+ anchors round-robin across all 12 primary boughs at outer tips
  const anchors: THREE.Vector3[] = [];
  for (const slot of [2, 1, 0]) {
    for (const primaryIndex of ANCHOR_ORDER) {
      const candidate = anchorCandidatesByPrimary[primaryIndex]?.[slot];
      if (candidate) anchors.push(anchorBelowTip(candidate));
    }
  }

  return { barkParts, primaries, secondaries, tertiaries, shoots, anchors };
}

export class MaiTreeBuilder {
  build(): MaiTreeBuild {
    const rnd = createRandom(20260224);
    const root = new THREE.Group();
    root.add(createPlanter(rnd));

    const barkTex = createBarkTextures();
    const bark = new THREE.MeshStandardMaterial({
      color: 0x76503c,
      map: barkTex.map,
      bumpMap: barkTex.bumpMap,
      bumpScale: 0.04,
      roughness: 0.88,
      metalness: 0.04,
    });
    const skeleton = buildSkeleton(rnd);
    const barkMesh = new THREE.Mesh(mergeBark(skeleton.barkParts), bark);
    barkMesh.castShadow = true;
    root.add(barkMesh);

    // Airy, natural blossom placement (~820 delicate flowers spread across 280+ fine twigs so dark wood shows through)
    const blossomTex = createBlossomTexture();
    const flowerPoints: THREE.Vector3[] = [];
    for (const twig of skeleton.tertiaries) {
      const count = 3 + (rnd() > 0.45 ? 1 : 0);
      for (let k = 0; k < count; k++) {
        flowerPoints.push(twig.curve.getPoint(0.28 + 0.68 * rnd()).add(randomOffset(rnd, 0.095)));
      }
    }
    for (const shoot of skeleton.shoots) {
      const count = 2 + (rnd() > 0.5 ? 1 : 0);
      for (let k = 0; k < count; k++) {
        flowerPoints.push(shoot.curve.getPoint(0.2 + 0.72 * rnd()).add(randomOffset(rnd, 0.075)));
      }
    }
    for (const secondary of skeleton.secondaries) {
      for (let k = 0; k < 3; k++) {
        flowerPoints.push(secondary.curve.getPoint(0.45 + 0.5 * rnd()).add(randomOffset(rnd, 0.11)));
      }
    }
    root.add(this.createBlossoms(flowerPoints, blossomTex, rnd));
    const petalSpawnPoints = flowerPoints.map(point => point.clone());

    // Subtle olive-green buds (nụ mai) near twig tips
    const budPlacements: Placement[] = [];
    const tipLimbs = [...skeleton.tertiaries, ...skeleton.shoots];
    for (let i = 0; i < 135; i++) {
      const twig = pick(tipLimbs, rnd);
      const scale = 0.015 + rnd() * 0.007;
      budPlacements.push({
        position: twig.curve.getPoint(0.68 + 0.3 * rnd()).add(randomOffset(rnd, 0.045)),
        quaternion: new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * TAU, rnd() * TAU, rnd() * TAU)),
        scale: new THREE.Vector3(scale, scale * 1.45, scale),
      });
    }
    const buds = placeInstances(
      new THREE.InstancedMesh(
        new THREE.SphereGeometry(1, 6, 5),
        new THREE.MeshStandardMaterial({ color: 0x7e9638, roughness: 0.62 }),
        budPlacements.length,
      ),
      budPlacements,
    );
    root.add(buds);

    // Sparse tender spring leaves (lộc non)
    const leafPlacements: Placement[] = [];
    for (let i = 0; i < 150; i++) {
      const twig = pick(tipLimbs, rnd);
      const position = twig.curve.getPoint(0.52 + 0.46 * rnd()).add(randomOffset(rnd, 0.06));
      leafPlacements.push({
        position,
        quaternion: new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 0.6 - 0.3, rnd() * TAU, rnd() * 0.6 - 0.3)),
        scale: new THREE.Vector3(0.13 + rnd() * 0.035, 0.13 + rnd() * 0.035, 0.13 + rnd() * 0.035),
      });
      petalSpawnPoints.push(position.clone());
    }
    const leafMaterial = new THREE.MeshStandardMaterial({ color: 0x5eb33c, roughness: 0.62, side: THREE.DoubleSide });
    const leaves = placeInstances(
      new THREE.InstancedMesh(
        makeLeafGeometry(),
        leafMaterial,
        leafPlacements.length,
      ),
      leafPlacements,
    );
    const leafColor = new THREE.Color();
    leafPlacements.forEach((_, index) => {
      leafColor.set(index % 3 === 0 ? 0x4a9e32 : index % 3 === 1 ? 0x5eb33c : 0x6ec244);
      leaves.setColorAt(index, leafColor);
    });
    if (leaves.instanceColor) leaves.instanceColor.needsUpdate = true;
    root.add(leaves);

    // Tiny warm-amber pinpoint fairy lights woven subtly in inner-mid twigs (never stuck on bare trunk)
    const lightCount = 68;
    const lightPlacements: Placement[] = [];
    const lightBase = new Float32Array(lightCount * 3);
    const lightPhase = new Float32Array(lightCount);
    const lightColor = new THREE.Color();
    const lightLimbs = [...skeleton.secondaries, ...skeleton.tertiaries];
    for (let i = 0; i < lightCount; i++) {
      const limb = pick(lightLimbs, rnd);
      const point = limb.curve.getPoint(0.35 + 0.5 * rnd()).add(randomOffset(rnd, 0.04));
      lightPlacements.push({ position: point, scale: new THREE.Vector3(0.009, 0.009, 0.009) });
      lightColor.set(pick(LIGHT_COLORS, rnd)).multiplyScalar(1.9);
      lightBase[i * 3] = lightColor.r;
      lightBase[i * 3 + 1] = lightColor.g;
      lightBase[i * 3 + 2] = lightColor.b;
      lightPhase[i] = rnd() * TAU;
    }
    const lights = placeInstances(
      new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 5), new THREE.MeshBasicMaterial({ color: 0xffffff }), lightCount),
      lightPlacements,
    );
    root.add(lights);

    root.add(this.createOrnaments(skeleton.secondaries, rnd));

    const tint = new THREE.Color();
    const update = (time: number): void => {
      for (let i = 0; i < lightCount; i++) {
        const k = 0.72 + 0.28 * Math.sin(time * 1.7 + (lightPhase[i] ?? 0));
        tint.setRGB((lightBase[i * 3] ?? 0) * k, (lightBase[i * 3 + 1] ?? 0) * k, (lightBase[i * 3 + 2] ?? 0) * k);
        lights.setColorAt(i, tint);
      }
      if (lights.instanceColor) lights.instanceColor.needsUpdate = true;
    };
    update(0);

    return { root, anchors: skeleton.anchors.map(anchor => anchor.clone()), petalSpawnPoints, update };
  }

  private createBlossoms(points: THREE.Vector3[], blossomTex: THREE.CanvasTexture, rnd: () => number): THREE.Group {
    const group = new THREE.Group();
    const count = points.length;
    const material = new THREE.MeshStandardMaterial({
      map: blossomTex,
      roughness: 0.44,
      metalness: 0.02,
      emissive: 0x5c3000,
      emissiveIntensity: 0.14,
      side: THREE.DoubleSide,
    });
    const flowers = new THREE.InstancedMesh(makeBlossomGeometry(), material, count);
    const centers = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.011, 6, 5),
      new THREE.MeshStandardMaterial({ color: 0xd97706, emissive: 0x7a3a00, emissiveIntensity: 0.22, roughness: 0.5 }),
      count,
    );
    const stamenCount = 5;
    const stamens = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.0014, 0.0014, 0.026, 3),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0x6b3a00, emissiveIntensity: 0.12, roughness: 0.45 }),
      count * stamenCount,
    );

    const unitY = new THREE.Vector3(0, 1, 0);
    const centerLocal = new THREE.Matrix4().compose(new THREE.Vector3(0, 0, 0.007), IDENTITY, UNIT);
    const stamenLocals: THREE.Matrix4[] = [];
    for (let s = 0; s < stamenCount; s++) {
      const a = (s * TAU) / stamenCount;
      const theta = 0.58;
      const dir = new THREE.Vector3(Math.sin(theta) * Math.cos(a), Math.sin(theta) * Math.sin(a), Math.cos(theta));
      const quat = new THREE.Quaternion().setFromUnitVectors(unitY, dir);
      stamenLocals.push(new THREE.Matrix4().compose(dir.clone().multiplyScalar(0.015), quat, UNIT));
    }

    const flowerMatrix = new THREE.Matrix4();
    const worldMatrix = new THREE.Matrix4();
    const quat = new THREE.Quaternion();
    const euler = new THREE.Euler();
    const scale = new THREE.Vector3();
    const color = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const position = points[i];
      if (!position) continue;
      euler.set((rnd() - 0.5) * 1.15, rnd() * TAU, (rnd() - 0.5) * 0.95);
      quat.setFromEuler(euler);
      scale.setScalar(0.64 + rnd() * 0.34);
      flowerMatrix.compose(position, quat, scale);
      flowers.setMatrixAt(i, flowerMatrix);
      color.set(pick(BLOSSOM_TINTS, rnd));
      flowers.setColorAt(i, color);

      centers.setMatrixAt(i, worldMatrix.multiplyMatrices(flowerMatrix, centerLocal));
      for (let s = 0; s < stamenCount; s++) {
        const local = stamenLocals[s];
        if (local) stamens.setMatrixAt(i * stamenCount + s, worldMatrix.multiplyMatrices(flowerMatrix, local));
      }
    }
    flowers.instanceMatrix.needsUpdate = true;
    centers.instanceMatrix.needsUpdate = true;
    stamens.instanceMatrix.needsUpdate = true;
    if (flowers.instanceColor) flowers.instanceColor.needsUpdate = true;
    group.add(flowers, centers, stamens);
    return group;
  }

  private createOrnaments(secondaries: Limb[], rnd: () => number): THREE.Group {
    const group = new THREE.Group();
    const branchPoint = (index: number, tMin: number, tRange: number): THREE.Vector3 => {
      const limb = secondaries[index % secondaries.length];
      if (!limb) return new THREE.Vector3();
      return limb.curve.getPoint(tMin + rnd() * tRange);
    };

    const tasselCount = 20;
    const tasselCords: Placement[] = [];
    const tasselBeads: Placement[] = [];
    const lanterns: Placement[] = [];
    const tassels: Placement[] = [];
    for (let index = 0; index < tasselCount; index++) {
      const point = branchPoint(index * 2, 0.72, 0.2);
      tasselCords.push({ position: point.clone().add(new THREE.Vector3(0, -0.18, 0)) });
      tasselBeads.push({ position: point.clone().add(new THREE.Vector3(0, -0.38, 0)) });
      lanterns.push({ position: point.clone().add(new THREE.Vector3(0, -0.5, 0)), scale: new THREE.Vector3(1, 1.2, 1) });
      tassels.push({ position: point.clone().add(new THREE.Vector3(0, -0.67, 0)) });
    }
    const tasselCordMesh = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.004, 0.004, 0.36, 5),
      new THREE.MeshStandardMaterial({ color: 0xb71c1c, roughness: 0.42 }),
      tasselCount,
    );
    const tasselBeadMesh = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.022, 6, 5),
      new THREE.MeshStandardMaterial({ color: 0xe6b84c, metalness: 0.78, roughness: 0.24 }),
      tasselCount,
    );
    const lanternMesh = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.05, 0.065, 0.13, 10),
      new THREE.MeshStandardMaterial({ color: 0xc62828, roughness: 0.42 }),
      tasselCount,
    );
    const tasselMesh = new THREE.InstancedMesh(
      new THREE.ConeGeometry(0.012, 0.16, 7),
      new THREE.MeshStandardMaterial({ color: 0xe04a36, roughness: 0.5 }),
      tasselCount,
    );
    placeInstances(tasselCordMesh, tasselCords);
    placeInstances(tasselBeadMesh, tasselBeads);
    placeInstances(lanternMesh, lanterns);
    placeInstances(tasselMesh, tassels);

    const coinStrings = 16;
    const coinsPerString = 4;
    const coinCords: Placement[] = [];
    const coins: Placement[] = [];
    const coinTips: Placement[] = [];
    for (let index = 0; index < coinStrings; index++) {
      const point = branchPoint(index * 3 + 1, 0.68, 0.24);
      coinCords.push({ position: point.clone().add(new THREE.Vector3(0, -0.32, 0)) });
      for (let coinIndex = 0; coinIndex < coinsPerString; coinIndex++) {
        coins.push({ position: point.clone().add(new THREE.Vector3(0, -0.14 - coinIndex * 0.14, 0)) });
      }
      coinTips.push({ position: point.clone().add(new THREE.Vector3(0, -0.72, 0)) });
    }
    const coinCordMesh = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.003, 0.003, 0.64, 5),
      new THREE.MeshStandardMaterial({ color: 0xb8862c, roughness: 0.42 }),
      coinStrings,
    );
    const coinMesh = new THREE.InstancedMesh(
      makeLuckyCoinGeometry(),
      new THREE.MeshStandardMaterial({ color: 0xf0c84b, metalness: 0.88, roughness: 0.2 }),
      coinStrings * coinsPerString,
    );
    const coinTipMesh = new THREE.InstancedMesh(
      new THREE.ConeGeometry(0.012, 0.09, 7),
      new THREE.MeshStandardMaterial({ color: 0xc62828, roughness: 0.5 }),
      coinStrings,
    );
    placeInstances(coinCordMesh, coinCords);
    placeInstances(coinMesh, coins);
    placeInstances(coinTipMesh, coinTips);

    const gourdStrings = 11;
    const gourdCords: Placement[] = [];
    const gourds: Placement[] = [];
    const gourdTips: Placement[] = [];
    for (let index = 0; index < gourdStrings; index++) {
      const point = branchPoint(index * 4 + 2, 0.7, 0.2);
      gourdCords.push({ position: point.clone().add(new THREE.Vector3(0, -0.28, 0)) });
      gourds.push({ position: point.clone().add(new THREE.Vector3(0, -0.45, 0)), scale: new THREE.Vector3(1, 1.2, 1) });
      gourds.push({ position: point.clone().add(new THREE.Vector3(0, -0.56, 0)), scale: new THREE.Vector3(0.72, 0.78, 0.72) });
      gourdTips.push({ position: point.clone().add(new THREE.Vector3(0, -0.7, 0)) });
    }
    const gourdCordMesh = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.003, 0.003, 0.56, 5),
      new THREE.MeshStandardMaterial({ color: 0xc99738, roughness: 0.38 }),
      gourdStrings,
    );
    const gourdMesh = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.045, 8, 6),
      new THREE.MeshStandardMaterial({ color: 0xe6b84c, metalness: 0.74, roughness: 0.24 }),
      gourdStrings * 2,
    );
    const gourdTipMesh = new THREE.InstancedMesh(
      new THREE.ConeGeometry(0.012, 0.08, 7),
      new THREE.MeshStandardMaterial({ color: 0xb71c1c, roughness: 0.48 }),
      gourdStrings,
    );
    placeInstances(gourdCordMesh, gourdCords);
    placeInstances(gourdMesh, gourds);
    placeInstances(gourdTipMesh, gourdTips);

    group.add(
      tasselCordMesh,
      tasselBeadMesh,
      lanternMesh,
      tasselMesh,
      coinCordMesh,
      coinMesh,
      coinTipMesh,
      gourdCordMesh,
      gourdMesh,
      gourdTipMesh,
    );
    return group;
  }
}
