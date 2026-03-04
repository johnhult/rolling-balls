import * as THREE from "three";

const STRIPE_COUNT = 6; // number of colored stripes (equal number of white stripes between)
const TEXTURE_SIZE = 512;

/**
 * Generates a canvas-based stripe texture for a ball.
 * Alternates between the given color and white.
 */
export function makeStripeTexture(color: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = TEXTURE_SIZE;
  canvas.height = TEXTURE_SIZE;
  const ctx = canvas.getContext("2d")!;

  const stripeHeight = TEXTURE_SIZE / (STRIPE_COUNT * 2);
  for (let i = 0; i < STRIPE_COUNT * 2; i++) {
    ctx.fillStyle = i % 2 === 0 ? color : "#ffffff";
    ctx.fillRect(0, i * stripeHeight, TEXTURE_SIZE, stripeHeight);
  }

  return new THREE.CanvasTexture(canvas);
}
