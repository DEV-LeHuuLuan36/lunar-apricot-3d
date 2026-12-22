import { describe, expect, it } from 'vitest';
import { AnimationController } from '../../src/scene/AnimationController';
describe('animation state machine', () => {
 it('accepts the open and close sequence while rejecting overlap', () => { const animation = new AnimationController(); expect(animation.transition('focusing')).toBe(true); expect(animation.transition('opening')).toBe(true); expect(animation.transition('closing')).toBe(true); expect(animation.transition('returning')).toBe(true); expect(animation.transition('idle')).toBe(true); expect(animation.transition('opened')).toBe(false); });
 it('blocks a second open while an envelope is already opening', () => { const animation = new AnimationController(); animation.transition('focusing'); animation.transition('opening'); expect(animation.transition('focusing')).toBe(false); });
});
