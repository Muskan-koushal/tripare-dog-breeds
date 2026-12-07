import { Dimensions, Image, PixelRatio } from 'react-native';
import { pickVariant, urlFor } from '../helper/imageVariant';
import { CARD_IMAGE_HEIGHT, cardWidthFor } from '../helper/layout';
import type { Breed } from '../models/breed';
import { mapWithConcurrency } from '../utils/backoff';

/**
 * Image caching policy
 *  - List cards: after each sync, the exact variant the cards will request on
 *    THIS screen (medium on ~2x displays, large on ~3x) is prefetched for
 *    every breed, so the whole list opens in HD, instantly and offline.
 *    283 files: roughly 15-45 MB depending on density.
 *  - Details hero, gallery, full screen: the original upload, fetched when
 *    viewed (one at a time), shown over the already-cached card image.
 * The bytes live in the platform image cache, capped at 120 MB on Android
 * (MainApplication.kt) with least-recently-used eviction.
 */
let running = false;

export async function prefetchListImages(breeds: Breed[]): Promise<number> {
  if (running) {
    return 0;
  }
  running = true;
  try {
    const cardWidth = cardWidthFor(Dimensions.get('window').width);
    const variant = pickVariant(cardWidth, CARD_IMAGE_HEIGHT, PixelRatio.get());
    const urls = breeds.flatMap(b => (b.images[0] ? [urlFor(b.images[0], variant)] : []));
    const results = await mapWithConcurrency(urls, 4, url =>
      Image.prefetch(url).catch(() => false),
    );
    return results.filter(Boolean).length;
  } finally {
    running = false;
  }
}
