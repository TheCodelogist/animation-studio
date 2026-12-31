// Render scale: 1 = the 1080x1920 frame, 2 = native 2160x3840 (node kit/render.mjs <scene> --scale=2 sets window.SCALE before the page loads).
// Every screen-pixel constant in the kit is written for 1080 wide and multiplied by S; scene coordinates (probe, camera px, overlay drawing) stay 1080x1920.
export const S = globalThis.SCALE ?? 1;
