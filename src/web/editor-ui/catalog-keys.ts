/**
 * Arrow keys in the catalog's card grid (QA-26): left and right step along the cards, up and down
 * move a whole row, and nothing wraps. ArrowUp from the first row goes back to the search box.
 */

/** Where focus goes from card `at` of `count` laid out `cols` to a row: a card index, 'search', or null (not a grid key). */
export function gridMove(at: number, count: number, cols: number, key: string): number | 'search' | null {
  const last = count - 1;
  const across = Math.max(1, cols);
  switch (key) {
    case 'ArrowLeft': return Math.max(0, at - 1);
    case 'ArrowRight': return Math.min(last, at + 1);
    case 'ArrowUp': return at < across ? 'search' : at - across;
    case 'ArrowDown': return Math.min(last, at + across);
    case 'Home': return 0;
    case 'End': return last;
    default: return null;
  }
}

/** How many cards share the first card's row (the grid's column count as laid out now). */
export function columnsOf(cards: readonly HTMLElement[]): number {
  const top = cards[0]?.offsetTop;
  return Math.max(1, cards.filter((c) => c.offsetTop === top).length);
}
