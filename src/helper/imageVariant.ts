import type { BreedImage } from '../models/breed';

/** API image sizes, smallest first. `original` is the untouched upload (`url`). */
export type ImageVariant = 'thumb' | 'medium' | 'large' | 'original';
export const VARIANTS: readonly ImageVariant[] = ['thumb', 'medium', 'large', 'original'];

/**
 * Guaranteed SHORT edge of each variant in px, measured from the live API:
 *   thumb    200x200 square crop
 *   medium   600 on the long side; short side 386-600 (min 386)
 *   large    1200 on the long side; short side >= 900, unless the original is
 *            smaller, in which case `large` IS the original
 *   original as uploaded (up to 4032x3024, ~0.3-3 MB)
 * Using the short edge means a variant always covers a box in both
 * directions: it is never stretched, so it is never soft.
 */
export const MIN_EDGE: Record<Exclude<ImageVariant, 'original'>, number> = {
  thumb: 200,
  medium: 386,
  large: 900,
};

/**
 * Lightest variant that still has at least one real pixel per screen pixel
 * for a `widthDp` x `heightDp` box, i.e. looks identical to the original.
 * Larger boxes (hero photo, gallery, full screen) get the original itself.
 */
export function pickVariant(widthDp: number, heightDp: number, pixelRatio: number): ImageVariant {
  const needPx = Math.ceil(Math.max(widthDp, heightDp) * pixelRatio);
  if (needPx <= MIN_EDGE.thumb) {
    return 'thumb';
  }
  if (needPx <= MIN_EDGE.medium) {
    return 'medium';
  }
  if (needPx <= MIN_EDGE.large) {
    return 'large';
  }
  return 'original';
}

export function urlFor(image: BreedImage, variant: ImageVariant): string {
  return variant === 'original' ? image.url : image[variant];
}

/**
 * URLs to try, best first: the chosen variant, then each smaller one. The
 * smaller ones are only used if the better one cannot load (e.g. offline and
 * not cached yet), so the user sees the sharpest photo actually available.
 */
export function fallbackChain(image: BreedImage, variant: ImageVariant): string[] {
  const upTo = VARIANTS.slice(0, VARIANTS.indexOf(variant) + 1).reverse();
  return [...new Set(upTo.map(v => urlFor(image, v)))];
}
