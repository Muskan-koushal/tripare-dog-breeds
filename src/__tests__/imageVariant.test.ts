import { fallbackChain, pickVariant, urlFor } from '../helper/imageVariant';
import type { BreedImage } from '../models/breed';

const img: BreedImage = {
  id: '1',
  url: 'https://x/orig.jpg',
  thumb: 'https://x/t.jpg',
  medium: 'https://x/m.jpg',
  large: 'https://x/l.jpg',
  attribution: { author: null, license: null, licenseUrl: null, source: null, sourceUrl: null },
};

describe('pickVariant (never upscales)', () => {
  it('uses thumb only when its 200px edge covers the box', () => {
    expect(pickVariant(62, 62, 3)).toBe('thumb'); // 186px
    expect(pickVariant(70, 70, 3)).toBe('medium'); // 210px > 200
  });
  it('uses medium for grid cards on ~2x screens (min short edge 386)', () => {
    expect(pickVariant(154, 150, 2)).toBe('medium'); // 308px
  });
  it('uses large for grid cards on ~3x screens', () => {
    expect(pickVariant(170, 150, 2.75)).toBe('large'); // 468px > 386
  });
  it('uses the original once large (short edge 900) is not enough', () => {
    expect(pickVariant(411, 420, 2.625)).toBe('original'); // 1103px
  });
});

describe('fallbackChain', () => {
  it('tries the chosen variant first, then each smaller one', () => {
    expect(fallbackChain(img, 'original')).toEqual([img.url, img.large, img.medium, img.thumb]);
    expect(fallbackChain(img, 'medium')).toEqual([img.medium, img.thumb]);
    expect(fallbackChain(img, 'thumb')).toEqual([img.thumb]);
  });
  it('drops duplicate URLs (variants filled from larger ones)', () => {
    expect(fallbackChain({ ...img, large: img.url }, 'original')).toEqual([
      img.url,
      img.medium,
      img.thumb,
    ]);
  });
  it('maps original to the raw upload url', () => {
    expect(urlFor(img, 'original')).toBe(img.url);
  });
});
