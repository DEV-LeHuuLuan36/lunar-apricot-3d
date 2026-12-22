import * as THREE from 'three';

export type AnimationState = 'idle' | 'focusing' | 'opening' | 'opened' | 'closing' | 'returning';

const allowed: Record<AnimationState, AnimationState[]> = {
  idle: ['focusing'],
  focusing: ['opening', 'returning'],
  opening: ['opened', 'closing'],
  opened: ['closing'],
  closing: ['returning'],
  returning: ['idle'],
};

const easeOutCubic = (t: number): number => 1 - Math.pow(1 - t, 3);
const easeInOutCubic = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));
const UPRIGHT = new THREE.Quaternion();

function tween(duration: number, update: (progress: number) => void): Promise<void> {
  return new Promise(resolve => {
    const start = performance.now();
    const step = (now: number): void => {
      const progress = clamp01((now - start) / duration);
      update(progress);
      if (progress < 1) requestAnimationFrame(step);
      else resolve();
    };
    requestAnimationFrame(step);
  });
}

export class AnimationController {
  state: AnimationState = 'idle';

  transition(next: AnimationState): boolean {
    if (!allowed[this.state].includes(next)) return false;
    this.state = next;
    return true;
  }

  async open(
    envelope: THREE.Group,
    camera: THREE.Camera,
    target: THREE.Vector3,
    onState: (state: AnimationState) => void,
    reduced = false,
  ): Promise<void> {
    if (!this.transition('focusing')) return;
    envelope.userData.animating = true;
    onState(this.state);
    const anchor = envelope.position.clone();
    const startQuat = envelope.quaternion.clone();
    const endQuat = camera.quaternion.clone();
    const restTarget = target.clone();
    const forward = new THREE.Vector3();
    camera.getWorldDirection(forward);
    const hoverPoint = camera.position.clone().addScaledVector(forward, 2.55);

    await tween(reduced ? 260 : 760, progress => {
      const eased = easeOutCubic(progress);
      envelope.position.lerpVectors(anchor, hoverPoint, eased);
      envelope.quaternion.slerpQuaternions(startQuat, endQuat, eased);
      target.lerpVectors(restTarget, envelope.position, eased);
    });

    this.transition('opening');
    onState(this.state);
    await tween(reduced ? 200 : 940, progress => {
      const eased = easeInOutCubic(progress);
      envelope.userData.flap = eased;
      envelope.userData.card = clamp01((eased - 0.38) / 0.62);
    });

    this.transition('opened');
    onState(this.state);
  }

  async close(
    envelope: THREE.Group,
    anchor: THREE.Vector3,
    target: THREE.Vector3,
    restTarget: THREE.Vector3,
    onState: (state: AnimationState) => void,
    reduced = false,
  ): Promise<void> {
    if (!this.transition('closing')) return;
    onState(this.state);
    await tween(reduced ? 180 : 520, progress => {
      envelope.userData.card = 1 - easeInOutCubic(progress);
    });
    await tween(reduced ? 220 : 760, progress => {
      envelope.userData.flap = 1 - easeInOutCubic(progress);
    });
    if (!this.transition('returning')) return;
    onState(this.state);
    const from = envelope.position.clone();
    const fromQuat = envelope.quaternion.clone();
    const fromTarget = target.clone();
    await tween(reduced ? 220 : 780, progress => {
      const eased = easeOutCubic(progress);
      envelope.position.lerpVectors(from, anchor, eased);
      envelope.quaternion.slerpQuaternions(fromQuat, UPRIGHT, eased);
      target.lerpVectors(fromTarget, restTarget, eased);
    });
    envelope.userData.animating = false;
    this.transition('idle');
    onState(this.state);
  }
}
