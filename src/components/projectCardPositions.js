/**
 * Manual layout for `ProjectCards` on the infinite canvas.
 * Units are in "world px" (same coordinate space as badges/cards).
 *
 * Featured cards are keyed by their `projects.json` `figure` (the Hairline
 * figure in their frame, public/hairline/figures/<figure>.js).
 *
 * Cards with a `stack` field skip this map and live in a pile (see PROJECT_STACKS).
 */

export const PROJECT_CARD_POSITIONS = {
  // Row 1
  kettlebells: { left: 740, top: -560, rotate: 1.2 },
  toolbox: { left: 1100, top: -510, rotate: -1.4 },
  shelf: { left: 1460, top: -580, rotate: 1.1 },
  lazysusan: { left: 1820, top: -520, rotate: -1.3 },

  // Row 2
  coins: { left: 860, top: -30, rotate: 1.0 },
  train: { left: 1200, top: 10, rotate: -1.2 },
  maze: { left: 1540, top: -40, rotate: 1.4 },
  tray: { left: 1880, top: 0, rotate: -1.0 },
};

/**
 * Piles east of the featured cards, cycled in place with ‹ › or a swipe.
 * `left`/`top` is the top card's spot; the folder tab sits above it and the
 * ‹ n / total › controls below, so leave ~560px between pile tops.
 */
export const PROJECT_STACKS = {
  friends: { label: 'made for friends', left: 2240, top: -700, rotate: -1.6 },
  experiments: { label: 'experiments', left: 2240, top: -150, rotate: 1.4 },
  early: { label: 'the early days', left: 2240, top: 400, rotate: -1.2 },
};
