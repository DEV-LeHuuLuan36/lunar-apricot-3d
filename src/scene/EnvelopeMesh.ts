import * as THREE from 'three';

function createEnvelopeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 560;
  const context = canvas.getContext('2d');
  if (context) {
    const gradient = context.createLinearGradient(0, 0, 384, 560);
    gradient.addColorStop(0, '#a4171d');
    gradient.addColorStop(0.5, '#c62828');
    gradient.addColorStop(1, '#8e1218');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 384, 560);
    context.strokeStyle = '#e6b84c';
    context.lineWidth = 9;
    context.strokeRect(20, 20, 344, 520);
    context.lineWidth = 2;
    context.strokeRect(36, 36, 312, 488);
    context.strokeStyle = 'rgba(255, 218, 128, 0.55)';
    context.lineWidth = 3;
    for (let i = 0; i < 6; i++) {
      context.beginPath();
      context.arc(192, 185, 30 + i * 15, i * 0.4, Math.PI * 1.35 + i * 0.24);
      context.stroke();
    }
    context.fillStyle = '#f3d580';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.font = '600 112px "Playfair Display", Georgia, serif';
    context.fillText('\u7984', 192, 315);
    context.font = '600 32px "Be Vietnam Pro", Arial, sans-serif';
    context.letterSpacing = '6px';
    context.fillText('L\u1ed8C XU\u00c2N', 192, 474);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function createFlapGeometry(): THREE.BufferGeometry {
  const columns = 10;
  const rows = 4;
  const positions: number[] = [];
  const opened: number[] = [];
  const indices: number[] = [];
  for (let row = 0; row <= rows; row++) {
    const t = row / rows;
    for (let column = 0; column <= columns; column++) {
      const s = (column / columns) * 2 - 1;
      const width = 0.185 * (1 - t * 0.1);
      const y = 0.255 - t * 0.235;
      const baseCurve = 0.004 * t * t;
      positions.push(s * width, y, 0.045 + baseCurve);
      opened.push(
        s * width * (1 - t * 0.15),
        0.255 + t * 0.1,
        0.05 + Math.sin(t * Math.PI * 0.72) * 0.15 + 0.04 * (1 - s * s),
      );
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
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.morphAttributes.position = [new THREE.Float32BufferAttribute(opened, 3)];
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export class EnvelopeMesh {
  readonly root = new THREE.Group();
  readonly hitTargets: THREE.Mesh[] = [];
  private readonly flap: THREE.Mesh;
  private readonly card: THREE.Mesh;
  private readonly cardFaceMaterial: THREE.MeshStandardMaterial;
  private readonly tassel: THREE.Mesh;
  private readonly sparks: THREE.Points;
  private readonly texture: THREE.CanvasTexture;
  private readonly faceMaterial: THREE.MeshStandardMaterial;
  private cardLabel = '';
  private cardAmount = '';

  constructor(id: string, position: THREE.Vector3, order: number, envelopeLabel = '', amountText = '') {
    this.root.name = `envelope:${id}`;
    this.root.userData = { id, order, flap: 0, card: 0, anchor: position.clone(), spark: 0, animating: false };
    this.root.position.copy(position);
    this.texture = createEnvelopeTexture();
    this.faceMaterial = new THREE.MeshStandardMaterial({ map: this.texture, color: 0xffffff, roughness: 0.36, metalness: 0.12 });

    const lacquer = new THREE.MeshStandardMaterial({ color: 0xb71c1c, metalness: 0.2, roughness: 0.32 });
    const gold = new THREE.MeshStandardMaterial({ color: 0xe6b84c, metalness: 0.72, roughness: 0.26 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.54, 0.032), lacquer);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 0.53), this.faceMaterial);
    face.position.z = 0.018;
    body.userData.id = id;
    face.userData.id = id;
    this.hitTargets.push(body, face);
    this.root.add(body, face);

    this.flap = new THREE.Mesh(
      createFlapGeometry(),
      new THREE.MeshStandardMaterial({ color: 0xc62828, metalness: 0.18, roughness: 0.32, side: THREE.DoubleSide }),
    );
    this.flap.morphTargetInfluences = [0];
    this.flap.userData.id = id;
    this.hitTargets.push(this.flap);
    this.root.add(this.flap);

    this.card = new THREE.Mesh(
      new THREE.BoxGeometry(0.29, 0.43, 0.018),
      new THREE.MeshStandardMaterial({ color: 0xf4d885, emissive: 0x6a3e00, emissiveIntensity: 0.2, metalness: 0.18, roughness: 0.35 }),
    );
    this.card.position.set(0, -0.04, 0.045);
    this.card.scale.setScalar(0.001);
    this.root.add(this.card);

    this.cardLabel = envelopeLabel;
    this.cardAmount = amountText;
    this.cardFaceMaterial = new THREE.MeshStandardMaterial({ map: this.makeCardTexture(envelopeLabel, amountText), roughness: 0.45 });
    const cardFace = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.42), this.cardFaceMaterial);
    cardFace.position.z = 0.011;
    this.card.add(cardFace);

    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.35, 7), gold);
    cord.position.y = 0.45;
    this.tassel = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.18, 10), gold);
    this.tassel.position.y = 0.23;
    this.root.add(cord, this.tassel);

    const sparkGeometry = new THREE.BufferGeometry();
    const sparkPositions = new Float32Array(24 * 3);
    for (let index = 0; index < 24; index++) {
      const angle = (index / 24) * Math.PI * 2;
      const radius = 0.3 + (index % 3) * 0.12;
      sparkPositions[index * 3] = Math.cos(angle) * radius;
      sparkPositions[index * 3 + 1] = 0.12 + ((index % 5) - 2) * 0.1;
      sparkPositions[index * 3 + 2] = 0.16 + Math.sin(angle) * radius * 0.6;
    }
    sparkGeometry.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3));
    this.sparks = new THREE.Points(
      sparkGeometry,
      new THREE.PointsMaterial({ color: 0xffd966, size: 0.08, transparent: true, opacity: 0, depthWrite: false }),
    );
    this.sparks.visible = false;
    this.root.add(this.sparks);
  }

  updateMeta(anchor: THREE.Vector3, order: number, label: string, amountText: string): void {
    this.root.userData.order = order;
    this.root.userData.anchor = anchor.clone();
    if (!this.root.userData.animating) {
      this.root.position.copy(anchor);
    }
    if (label !== this.cardLabel || amountText !== this.cardAmount) {
      this.cardLabel = label;
      this.cardAmount = amountText;
      const previous = this.cardFaceMaterial.map;
      this.cardFaceMaterial.map = this.makeCardTexture(label, amountText);
      this.cardFaceMaterial.needsUpdate = true;
      previous?.dispose();
    }
  }

  private makeCardTexture(label: string, amount: string): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 360;
    const context = canvas.getContext('2d');
    if (context) {
      context.fillStyle = '#f5df9c';
      context.fillRect(0, 0, 256, 360);
      context.strokeStyle = '#a95432';
      context.lineWidth = 5;
      context.strokeRect(14, 14, 228, 332);
      context.fillStyle = '#7a271c';
      context.textAlign = 'center';
      context.font = '600 26px "Be Vietnam Pro", Arial, sans-serif';
      context.fillText(label.slice(0, 22), 128, 150);
      context.font = '600 36px "Playfair Display", Georgia, serif';
      context.fillText(amount, 128, 224);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }

  update(time: number, delta = 0.016): void {
    const flap = Number(this.root.userData.flap ?? 0);
    const card = Number(this.root.userData.card ?? 0);
    let spark = Number(this.root.userData.spark ?? 0);
    if (spark > 0) {
      spark = Math.max(0, spark - delta * 1.55);
      this.root.userData.spark = spark;
    }
    if (this.flap.morphTargetInfluences) this.flap.morphTargetInfluences[0] = flap;
    this.card.position.y = -0.04 + card * 0.34;
    this.card.scale.setScalar(Math.max(0.001, card));
    this.sparks.visible = spark > 0;
    (this.sparks.material as THREE.PointsMaterial).opacity = spark;
    this.sparks.scale.setScalar(0.45 + (1 - spark) * 2.1);

    const sway = Math.sin(time * 1.12 + Number(this.root.userData.order)) * 0.032;
    if (!this.root.userData.animating) {
      this.root.rotation.z = sway;
    }
    this.tassel.rotation.z = sway * 1.7;
  }

  burst(): void {
    this.root.userData.spark = 1;
  }

  setClaimed(claimed: boolean): void {
    this.root.userData.flap = claimed ? 0.28 : 0;
    this.root.userData.card = claimed ? 0.08 : 0;
    this.faceMaterial.emissive = new THREE.Color(claimed ? 0x5a2200 : 0x000000);
    this.faceMaterial.emissiveIntensity = claimed ? 0.5 : 0;
  }

  dispose(): void {
    this.texture.dispose();
    this.root.traverse(object => {
      if (object instanceof THREE.Mesh || object instanceof THREE.Points) {
        object.geometry.dispose();
        const mats = Array.isArray(object.material) ? object.material : [object.material];
        mats.forEach(material => {
          if (material instanceof THREE.MeshStandardMaterial && material.map) material.map.dispose();
          material.dispose();
        });
      }
    });
  }
}
