export interface PointerGesture {
  x: number;
  y: number;
  pointerId: number;
  active: boolean;
}

export interface PointerPosition {
  clientX: number;
  clientY: number;
  pointerId: number;
}

export const POINTER_CLICK_SLOP = 6;

export function markPointerMove(gesture: PointerGesture, position: PointerPosition): PointerGesture {
  if (gesture.pointerId !== position.pointerId || !gesture.active) return gesture;
  const distance = Math.hypot(position.clientX - gesture.x, position.clientY - gesture.y);
  return distance > POINTER_CLICK_SLOP ? { ...gesture, active: false } : gesture;
}

export function canSelectPointer(
  gesture: PointerGesture | null,
  position: PointerPosition,
  animationIdle: boolean,
): boolean {
  if (!gesture || !gesture.active || !animationIdle || gesture.pointerId !== position.pointerId) return false;
  return Math.hypot(position.clientX - gesture.x, position.clientY - gesture.y) <= POINTER_CLICK_SLOP;
}
