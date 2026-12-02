/* Keyboard + mouse input: letters from the keyboard, clicks on the tiles,
   and the action keys (Enter / Backspace / H / S / P / Escape). */
export const ACTION_SUBMIT = 1;
export const ACTION_BACKSPACE = 2;
export const ACTION_HINT = 4;
export const ACTION_SHUFFLE = 8;
export const ACTION_PAUSE = 16;
export const ACTION_START = 32;

/** Create the input layer over the game root. Returns { takeLetter, takeActions }. */
export function createInput(root) {
  const letters = [];
  let actions = 0;

  function onKey(event) {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const key = event.key;
    // Uppercase action keys first: lowercase h/s/p are playable letters.
    if (key === 'H') { actions |= ACTION_HINT; return; }
    if (key === 'S') { actions |= ACTION_SHUFFLE; return; }
    if (key === 'P') { actions |= ACTION_PAUSE; return; }
    if (/^[a-zA-Z]$/.test(key)) {
      letters.push(key.toLowerCase());
      event.preventDefault();
    } else if (key === 'Enter') {
      actions |= ACTION_SUBMIT;
      event.preventDefault();
    } else if (key === 'Backspace') {
      actions |= ACTION_BACKSPACE;
      event.preventDefault();
    } else if (key === 'Escape') {
      actions |= ACTION_PAUSE;
    } else if (key === ' ') {
      actions |= ACTION_START;
      event.preventDefault();
    }
  }

  function onTileClick(event) {
    const tile = event.target.closest('[data-letter]');
    if (!tile || tile.disabled) return;
    letters.push(tile.dataset.letter);
  }

  root.addEventListener('click', onTileClick);
  // Keys on the document: the game root is a div and may never hold focus.
  document.addEventListener('keydown', onKey);

  return {
    takeLetters() {
      return letters.splice(0, letters.length);
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
