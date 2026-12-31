// Shared by the app and the standalone scene. Only approved names cross the
// project boundary. Canvas resolves the first installed face in each stack.
export const defaultCaptionFont = 'Arial Black';
export const captionFonts = Object.freeze({
  'Arial Black': '75px "Arial Black", "Arial-Black", Arial, sans-serif',
  Arial: 'bold 75px Arial, Helvetica, sans-serif',
  Impact: '75px Impact, "Arial Black", Arial, sans-serif',
  'Trebuchet MS': 'bold 75px "Trebuchet MS", Arial, sans-serif',
  Verdana: 'bold 75px Verdana, Arial, sans-serif',
  Georgia: 'bold 75px Georgia, "Times New Roman", serif',
  'Times New Roman': 'bold 75px "Times New Roman", Times, serif',
  'Courier New': 'bold 75px "Courier New", Courier, monospace',
});

/** @param {unknown} family @returns {family is keyof typeof captionFonts} */
export function isCaptionFont(family) {
  return typeof family === 'string' && Object.hasOwn(captionFonts, family);
}

export const captionSizes = Object.freeze({ Small: 60, Medium: 75, Large: 90, 'Extra large': 105 });

/** @param {unknown} size @returns {size is keyof typeof captionSizes} */
export function isCaptionSize(size) {
  return typeof size === 'string' && Object.hasOwn(captionSizes, size);
}

/** @param {unknown} family @param {unknown} [size] */
export function captionFontCSS(family, size) {
  const font = captionFonts[isCaptionFont(family) ? family : defaultCaptionFont];
  return font.replace('75px', (isCaptionSize(size) ? captionSizes[size] : captionSizes.Medium) + 'px');
}
