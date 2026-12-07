/** Breed grid geometry, shared by the list UI and the image prefetcher. */
export const GRID_GAP = 12;
export const GRID_PADDING = 20;
export const CARD_IMAGE_HEIGHT = 150;

/** Width of one of the two grid cards, in dp, for a given window width. */
export function cardWidthFor(windowWidth: number): number {
  return Math.floor((windowWidth - GRID_PADDING * 2 - GRID_GAP) / 2);
}
