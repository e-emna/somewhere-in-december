import * as THREE from "three";

export const damp = THREE.MathUtils.damp;

export function dampV3(
  v: THREE.Vector3,
  x: number,
  y: number,
  z: number,
  lambda: number,
  dt: number
) {
  v.x = damp(v.x, x, lambda, dt);
  v.y = damp(v.y, y, lambda, dt);
  v.z = damp(v.z, z, lambda, dt);
}

export function dampE(
  e: THREE.Euler,
  x: number,
  y: number,
  z: number,
  lambda: number,
  dt: number
) {
  e.x = damp(e.x, x, lambda, dt);
  e.y = damp(e.y, y, lambda, dt);
  e.z = damp(e.z, z, lambda, dt);
}

export function easeOutCubic(t: number) {
  return 1 - Math.pow(1 - t, 3);
}

export function easeInCubic(t: number) {
  return t * t * t;
}

export function easeInOutCubic(t: number) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function easeOutBack(t: number) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

export function clamp01(t: number) {
  return Math.min(1, Math.max(0, t));
}

/** Deterministic PRNG so procedural layouts stay stable across remounts. */
export function seededRandom(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function setCursor(value: string) {
  document.body.style.cursor = value;
}
