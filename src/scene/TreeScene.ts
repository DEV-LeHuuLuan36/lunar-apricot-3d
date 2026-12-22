import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { AnimationController } from './AnimationController';
import { EnvelopeMesh } from './EnvelopeMesh';
import { MaiTreeBuilder } from './MaiTreeBuilder';
import { PetalSystem } from './PetalSystem';
import { canSelectPointer, markPointerMove, type PointerGesture } from './pointerGesture';

export interface SceneEnvelope {
  id: string;
  order: number;
  label?: string;
  amountText?: string;
}

const TREE_Y_OFFSET = 0.65;

export class TreeScene {
  readonly renderer: THREE.WebGLRenderer;
  readonly camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  readonly controls: OrbitControls;
  readonly animation = new AnimationController();
  private readonly scene = new THREE.Scene();
  private readonly clock = new THREE.Clock();
  private readonly composer: EffectComposer;
  private readonly petals: PetalSystem;
  private readonly envelopes = new Map<string, EnvelopeMesh>();
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2();
  private readonly restTarget = new THREE.Vector3(0, 0.72, 0);
  private readonly resizeObserver: ResizeObserver;
  private readonly motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  private readonly anchorPoints: THREE.Vector3[];
  private readonly updateTree: (time: number) => void;
  private pointerDownPos: PointerGesture | null = null;
  private reducedMotion = this.motionQuery.matches;
  private frame = 0;
  private pixelWidth = 0;
  private pixelHeight = 0;
  private readonly onFullscreenChange = (): void => this.resize();

  constructor(private readonly host: HTMLElement) {
    this.scene.background = new THREE.Color(0x100911);
    this.scene.fog = new THREE.FogExp2(0x100911, 0.028);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
    this.renderer.setClearColor(0x100911, 1);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.setAttribute('role', 'img');
    this.renderer.domElement.setAttribute('aria-label', 'Cây mai vàng bonsai trong chậu gốm với hoa mai năm cánh');
    host.append(this.renderer.domElement);

    this.camera.position.set(0, 1.35, 11.4);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.minDistance = 6.4;
    this.controls.maxDistance = 14.5;
    this.controls.maxPolarAngle = Math.PI * 0.78;
    this.controls.target.copy(this.restTarget);

    this.buildEnvironment();
    const tree = new MaiTreeBuilder().build();
    tree.root.position.y = TREE_Y_OFFSET;
    this.anchorPoints = tree.anchors.map(anchor => anchor.clone().add(new THREE.Vector3(0, TREE_Y_OFFSET, 0)));
    this.updateTree = tree.update;
    this.scene.add(tree.root);
    const petalSpawnPoints = tree.petalSpawnPoints.map(point => point.clone().add(new THREE.Vector3(0, TREE_Y_OFFSET, 0)));
    this.petals = new PetalSystem(this.scene, petalSpawnPoints, -1.55 + TREE_Y_OFFSET);
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.2, 0.44, 0.87));
    this.composer.addPass(new OutputPass());

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(host);
    window.addEventListener('resize', this.resize);
    document.addEventListener('fullscreenchange', this.onFullscreenChange);
    this.motionQuery.addEventListener('change', this.onMotionChange);
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.addEventListener('pointermove', this.onPointerMove);
    this.renderer.domElement.addEventListener('pointerup', this.onPointerUp);
    this.renderer.domElement.addEventListener('pointercancel', this.onPointerCancel);
    this.renderer.domElement.addEventListener('pointerleave', this.onPointerCancel);
    this.renderer.domElement.style.cursor = 'grab';
    this.resize();
    this.animate();
  }

  get prefersReducedMotion(): boolean {
    return this.reducedMotion;
  }

  setEnvelopes(items: SceneEnvelope[]): void {
    if (items.length < 1 || items.length > 20) throw new RangeError('Envelope count must be 1 through 20');
    const next = new Map<string, EnvelopeMesh>();
    items.forEach((item, index) => {
      const anchor = this.anchorPoints[index];
      if (!anchor) throw new RangeError('Not enough branch anchors for envelope count');
      const label = item.label ?? `Bao lì xì ${index + 1}`;
      const amountText = item.amountText ?? '50.000 đ';
      const current = this.envelopes.get(item.id);
      if (current) {
        current.updateMeta(anchor, item.order, label, amountText);
        next.set(item.id, current);
        return;
      }
      const envelope = new EnvelopeMesh(item.id, anchor, item.order, label, amountText);
      this.scene.add(envelope.root);
      next.set(item.id, envelope);
    });
    for (const [id, envelope] of this.envelopes) {
      if (next.has(id)) continue;
      this.scene.remove(envelope.root);
      envelope.dispose();
    }
    this.envelopes.clear();
    next.forEach((value, key) => this.envelopes.set(key, value));
  }

  findEnvelope(id: string): EnvelopeMesh | undefined {
    return this.envelopes.get(id);
  }

  anchorOf(id: string): THREE.Vector3 | undefined {
    return this.envelopes.get(id)?.root.userData.anchor as THREE.Vector3 | undefined;
  }

  setClaimed(id: string, claimed: boolean): void {
    this.envelopes.get(id)?.setClaimed(claimed);
  }

  spark(id: string): void {
    this.envelopes.get(id)?.burst();
  }

  async openEnvelope(id: string): Promise<void> {
    const envelope = this.envelopes.get(id);
    if (!envelope || this.animation.state !== 'idle') return;
    await this.animation.open(envelope.root, this.camera, this.controls.target, state => {
      if (state === 'opened') envelope.burst();
    }, this.reducedMotion);
  }

  closeEnvelope(id: string): Promise<void> {
    const envelope = this.envelopes.get(id);
    const anchor = this.anchorOf(id);
    if (!envelope || !anchor) return Promise.resolve();
    return this.animation.close(envelope.root, anchor, this.controls.target, this.restTarget, () => undefined, this.reducedMotion);
  }

  setCinema(enabled: boolean): void {
    this.host.dataset.cinema = String(enabled);
    requestAnimationFrame(this.resize);
  }

  private buildEnvironment(): void {
    this.scene.add(new THREE.HemisphereLight(0xffe7bf, 0x261520, 1.6));
    const key = new THREE.DirectionalLight(0xffdca6, 2.05);
    key.position.set(-4.2, 7.6, 5.4);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -5.5;
    key.shadow.camera.right = 5.5;
    key.shadow.camera.top = 7;
    key.shadow.camera.bottom = -4;
    const fill = new THREE.DirectionalLight(0xc47e72, 0.9);
    fill.position.set(5.5, 2.8, 4.5);
    const rim = new THREE.DirectionalLight(0xffbe6e, 1.65);
    rim.position.set(-1.2, 4.8, -5.5);
    this.scene.add(key, fill, rim);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(200, 200),
      new THREE.MeshStandardMaterial({ color: 0x120d14, roughness: 0.36, metalness: 0.2 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -2.25 + TREE_Y_OFFSET;
    floor.receiveShadow = true;
    this.scene.add(floor);

    const halo = new THREE.Mesh(
      new THREE.CircleGeometry(2.4, 64),
      new THREE.MeshBasicMaterial({ color: 0x39202b, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }),
    );
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = -2.235 + TREE_Y_OFFSET;
    this.scene.add(halo);
  }

  private readonly onPointerDown = (event: PointerEvent): void => {
    if (!event.isPrimary || event.button !== 0 || this.animation.state !== 'idle') return;
    if (this.pointerDownPos && this.pointerDownPos.pointerId !== event.pointerId) {
      this.pointerDownPos = { ...this.pointerDownPos, active: false };
      this.renderer.domElement.style.cursor = 'grabbing';
      return;
    }
    this.pointerDownPos = { x: event.clientX, y: event.clientY, pointerId: event.pointerId, active: true };
  };

  private readonly onPointerMove = (event: PointerEvent): void => {
    if (this.pointerDownPos && this.pointerDownPos.pointerId !== event.pointerId) {
      this.pointerDownPos = { ...this.pointerDownPos, active: false };
    } else if (this.pointerDownPos) {
      this.pointerDownPos = markPointerMove(this.pointerDownPos, event);
    }
    if (this.pointerDownPos?.pointerId === event.pointerId && !this.pointerDownPos.active) {
      this.renderer.domElement.style.cursor = 'grabbing';
      return;
    }
    this.renderer.domElement.style.cursor = this.hitEnvelopeAt(event.clientX, event.clientY) ? 'pointer' : 'grab';
  };

  private readonly onPointerUp = (event: PointerEvent): void => {
    const gesture = this.pointerDownPos;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    if (canSelectPointer(gesture, event, this.animation.state === 'idle')) {
      const id = this.hitEnvelopeAt(event.clientX, event.clientY);
      if (id) this.host.dispatchEvent(new CustomEvent('envelope-select', { detail: { id } }));
    }
    this.pointerDownPos = null;
    this.renderer.domElement.style.cursor = 'grab';
  };

  private readonly onPointerCancel = (): void => {
    this.pointerDownPos = null;
    this.renderer.domElement.style.cursor = 'grab';
  };

  private hitEnvelopeAt(clientX: number, clientY: number): string | undefined {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hitTargets = Array.from(this.envelopes.values()).flatMap(envelope => envelope.hitTargets);
    const hit = this.raycaster.intersectObjects(hitTargets, false)[0];
    return typeof hit?.object.userData.id === 'string' ? hit.object.userData.id : undefined;
  };

  private resize = (): void => {
    const width = Math.max(1, Math.round(this.host.clientWidth || window.innerWidth));
    const height = Math.max(1, Math.round(this.host.clientHeight || window.innerHeight));
    if (width === this.pixelWidth && height === this.pixelHeight) return;
    this.pixelWidth = width;
    this.pixelHeight = height;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    this.composer.setSize(width, height);
  };

  private readonly onMotionChange = (event: MediaQueryListEvent): void => {
    this.reducedMotion = event.matches;
  };

  private animate = (): void => {
    this.frame = requestAnimationFrame(this.animate);
    const delta = Math.min(0.04, this.clock.getDelta());
    const time = this.clock.elapsedTime;
    this.controls.update();
    this.petals.update(delta, time);
    this.envelopes.forEach(envelope => envelope.update(time, delta));
    if (!this.reducedMotion) this.updateTree(time);
    this.composer.render();
  };

  dispose(): void {
    cancelAnimationFrame(this.frame);
    this.resizeObserver.disconnect();
    window.removeEventListener('resize', this.resize);
    document.removeEventListener('fullscreenchange', this.onFullscreenChange);
    this.motionQuery.removeEventListener('change', this.onMotionChange);
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.removeEventListener('pointermove', this.onPointerMove);
    this.renderer.domElement.removeEventListener('pointerup', this.onPointerUp);
    this.renderer.domElement.removeEventListener('pointercancel', this.onPointerCancel);
    this.renderer.domElement.removeEventListener('pointerleave', this.onPointerCancel);
    this.controls.dispose();
    this.petals.dispose();
    this.envelopes.forEach(envelope => envelope.dispose());
    this.scene.traverse(object => {
      if (object instanceof THREE.Mesh || object instanceof THREE.InstancedMesh || object instanceof THREE.Points) {
        object.geometry.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach(material => {
          if (material instanceof THREE.MeshStandardMaterial) {
            if (material.map) material.map.dispose();
            if (material.bumpMap) material.bumpMap.dispose();
          }
          material.dispose();
        });
      }
    });
    this.composer.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
