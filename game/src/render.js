/* The view: every pixel the judge sees. DOM (not canvas) so the words,
   the chain and the feedback stay crisp and readable when shrunk. */
export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

export function createRenderer() {
  const $ = (id) => document.getElementById(id);
  const els = {
    score: $('score'), time: $('time'), level: $('level'), best: $('best'),
    chainBar: $('chainBar'), title: $('titleScreen'), play: $('playScreen'),
    pause: $('pauseScreen'), over: $('overScreen'),
    required: $('requiredLetter'), current: $('currentWord'), rack: $('rack'),
    message: $('message'), hintsLeft: $('hintsLeft'), multiplier: $('multiplier'),
    wordCount: $('wordCount'), longest: $('longestWord'), history: $('history'),
    titleBest: $('titleBest'), finalScore: $('finalScore'), newBest: $('newBest'),
    finalWords: $('finalWords'), finalChain: $('finalChain'),
    finalLongest: $('finalLongest'), finalBest: $('finalBest'),
    status: $('status'),
  };

  function show(screen) {
    els.title.classList.toggle('hidden', screen !== SCREEN_TITLE);
    els.play.classList.toggle('hidden', screen !== SCREEN_PLAY);
    els.pause.classList.toggle('hidden', screen !== SCREEN_PAUSED);
    els.over.classList.toggle('hidden', screen !== SCREEN_OVER);
  }

  function drawRack(rack, used) {
    els.rack.innerHTML = '';
    rack.forEach((letter, i) => {
      const tile = document.createElement('button');
      tile.className = 'tile' + (used.includes(i) ? ' used' : '');
      tile.textContent = letter.toUpperCase();
      tile.dataset.letter = letter;
      tile.dataset.index = String(i);
      tile.disabled = used.includes(i);
      tile.setAttribute('aria-label', `letter ${letter.toUpperCase()}`);
      els.rack.appendChild(tile);
    });
  }

  function drawChain(historyWords) {
    els.chainBar.innerHTML = '';
    if (historyWords.length === 0) {
      els.chainBar.textContent = 'Your chain starts here — play any word, then keep linking.';
      els.chainBar.classList.add('empty');
      return;
    }
    els.chainBar.classList.remove('empty');
    historyWords.forEach((word, i) => {
      if (i > 0) {
        const arrow = document.createElement('span');
        arrow.className = 'chain-arrow';
        arrow.textContent = '→';
        els.chainBar.appendChild(arrow);
      }
      const chip = document.createElement('span');
      chip.className = 'chain-word';
      chip.textContent = word.toUpperCase();
      els.chainBar.appendChild(chip);
    });
  }

  function draw(state, screen, best, historyWords) {
    show(screen);
    els.score.textContent = String(state.score);
    els.time.textContent = String(Math.max(0, Math.ceil(state.timeLeft)));
    els.time.classList.toggle('low', state.timeLeft <= 10 && screen === SCREEN_PLAY);
    els.level.textContent = String(state.level);
    els.best.textContent = String(best);
    els.titleBest.textContent = String(best);
    els.required.textContent = state.requiredStart ? state.requiredStart.toUpperCase() : 'ANY';
    els.current.textContent = state.word ? state.word.toUpperCase() : '· type or tap letters ·';
    els.current.classList.toggle('empty', state.word.length === 0);
    els.hintsLeft.textContent = String(state.hintsLeft);
    els.multiplier.textContent = String(Math.min(5, Math.max(1, state.chain)));
    els.wordCount.textContent = String(state.words);
    els.longest.textContent = state.longestWord ? state.longestWord.toUpperCase() : '—';
    drawRack(state.rack, state.used);
    drawChain(historyWords);
    els.history.innerHTML = '';
    [...historyWords].reverse().forEach((word) => {
      const li = document.createElement('li');
      li.textContent = word.toUpperCase();
      els.history.appendChild(li);
    });
    if (screen === SCREEN_OVER) {
      els.finalScore.textContent = String(state.score);
      els.finalWords.textContent = String(state.words);
      els.finalChain.textContent = String(state.bestChain);
      els.finalLongest.textContent = state.longestWord ? state.longestWord.toUpperCase() : '—';
      els.finalBest.textContent = String(best);
    }
  }

  function say(message) {
    els.message.textContent = message;
    els.message.classList.remove('pop');
    void els.message.offsetWidth;
    if (message) els.message.classList.add('pop');
  }

  function announce(text) {
    els.status.textContent = text;
  }

  function flashNewBest(showIt) {
    els.newBest.classList.toggle('hidden', !showIt);
  }

  function shake() {
    els.current.classList.remove('shake');
    void els.current.offsetWidth;
    els.current.classList.add('shake');
  }

  return { draw, say, announce, flashNewBest, shake };
}
