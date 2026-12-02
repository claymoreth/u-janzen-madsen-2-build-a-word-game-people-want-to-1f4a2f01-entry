/* WORDLINK — boot and the one loop: a 90-second word-chain round.
   ?seed=N fixes the racks. ?shot=start|play|end (with &seed=N) stages that
   scene instead of running the loop, paints it twice and sets
   window.__shotReady for a screenshot. */
import { BEST_KEY, HINTS_PER_ROUND, HINT_COST, ROUND_SECONDS, TICK_MS } from './config.js';
import { applyWord, freshState, rejectReason } from './chain.js';
import { buildRack, hintWord, pickSeedWord, playableWords } from './rack.js';
import { ACTION_BACKSPACE, ACTION_HINT, ACTION_PAUSE, ACTION_SHUFFLE, ACTION_START, ACTION_SUBMIT, createInput } from './input.js';
import { SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, createRenderer } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

/** Tiny seeded RNG (mulberry32) so ?seed=N replays the same racks. */
function createRandom(seedValue) {
  let a = seedValue >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rng = createRandom(seed);
const renderer = createRenderer();
const root = document.getElementById('app');
const input = createInput(root);

function readBest() {
  try { return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0; }
  catch { return 0; }
}
function saveBest(value) {
  try { window.localStorage.setItem(BEST_KEY, String(value)); } catch { /* private mode */ }
}

/** The game controller: state + rules, shared by the live game and shots. */
const game = {
  state: freshState(buildRack(pickSeedWord(null, rng), rng)),
  history: [],
  best: readBest(),
  screen: SCREEN_TITLE,

  startRound() {
    const seedWord = pickSeedWord(null, rng);
    this.state = freshState(buildRack(seedWord, rng));
    this.state.timeLeft = ROUND_SECONDS;
    this.state.hintsLeft = HINTS_PER_ROUND;
    this.history = [];
    this.screen = SCREEN_PLAY;
    renderer.say('');
    renderer.flashNewBest(false);
  },

  playWordForShot(word) {
    const next = applyWord(this.state, word, buildRack(pickSeedWord(word[word.length - 1], rng), rng));
    this.history.push(word);
    this.state = next;
  },

  hintWordForShot() {
    const hint = hintWord(this.state.rack, this.state.requiredStart);
    return hint;
  },

  endRound() {
    this.screen = SCREEN_OVER;
    const isBest = this.state.score > this.best;
    if (isBest) { this.best = this.state.score; saveBest(this.best); }
    renderer.flashNewBest(isBest && this.state.score > 0);
    renderer.announce(`Time's up. Score ${this.state.score}. Best ${this.best}.`);
  },
};

function addLetter(letter) {
  if (game.screen !== SCREEN_PLAY) return;
  const state = game.state;
  if (state.word.length >= 8) { renderer.say('8 letters max.'); return; }
  const index = state.rack.findIndex((tile, i) => tile === letter && !state.used.includes(i));
  if (index === -1) { renderer.say(`No “${letter.toUpperCase()}” left on the rack.`); return; }
  state.used.push(index);
  state.word += letter;
  renderer.say('');
}

function undoLetter() {
  if (game.screen !== SCREEN_PLAY) return;
  const state = game.state;
  if (state.word.length === 0) return;
  state.word = state.word.slice(0, -1);
  state.used.pop();
}

function submitWord() {
  if (game.screen !== SCREEN_PLAY) return;
  const state = game.state;
  const word = state.word;
  const reason = rejectReason(word, state.requiredStart);
  if (reason) {
    renderer.say(reason);
    renderer.shake();
    renderer.announce(reason);
    return;
  }
  const newRack = buildRack(pickSeedWord(word[word.length - 1], rng), rng);
  const before = state.chain;
  game.state = applyWord(state, word, newRack);
  game.history.push(word);
  const gained = game.state.lastGain;
  renderer.say(`+${gained} — “${word.toUpperCase()}” links the chain ×${Math.min(5, game.state.chain)}!` + (game.state.leveledUp ? ` LEVEL ${game.state.level} — +10 seconds!` : ''));
  renderer.announce(`Played ${word}. Plus ${gained} points. Chain ${game.state.chain}.`);
  void before;
}

function useHint() {
  if (game.screen !== SCREEN_PLAY) return;
  const state = game.state;
  if (state.hintsLeft <= 0) { renderer.say('No hints left this round.'); return; }
  const hint = hintWord(state.rack, state.requiredStart);
  if (!hint) { renderer.say('No word on this rack — shuffle and try again.'); return; }
  state.hintsLeft -= 1;
  state.score = Math.max(0, state.score - HINT_COST);
  state.word = '';
  state.used = [];
  for (const letter of hint) addLetter(letter);
  renderer.say(`Hint: “${hint.toUpperCase()}” — press Enter to play it (−${HINT_COST} pts).`);
}

function shuffleRack() {
  if (game.screen !== SCREEN_PLAY) return;
  const state = game.state;
  const tiles = state.rack.slice();
  for (let i = tiles.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
  }
  state.rack = tiles;
  state.used = [];
  state.word = '';
  renderer.say('Rack shuffled.');
}

function togglePause() {
  if (game.screen === SCREEN_PLAY) { game.screen = SCREEN_PAUSED; renderer.announce('Paused.'); }
  else if (game.screen === SCREEN_PAUSED) { game.screen = SCREEN_PLAY; renderer.announce('Playing.'); }
}

function handleActions() {
  const actions = input.takeActions();
  if (actions & ACTION_START && (game.screen === SCREEN_TITLE || game.screen === SCREEN_OVER)) {
    game.startRound();
  } else if (actions & ACTION_PAUSE) {
    togglePause();
  }
  if (game.screen !== SCREEN_PLAY) return false;
  // Fill / change the word first, then submit it: H and Enter in the same
  // frame must play the hinted word, not submit the empty one.
  if (actions & ACTION_BACKSPACE) undoLetter();
  if (actions & ACTION_HINT) useHint();
  if (actions & ACTION_SHUFFLE) shuffleRack();
  return Boolean(actions & ACTION_SUBMIT);
}

function handleLetters() {
  for (const letter of input.takeLetters()) addLetter(letter);
}

document.getElementById('startBtn').addEventListener('click', () => game.startRound());
document.getElementById('againBtn').addEventListener('click', () => game.startRound());
document.getElementById('resumeBtn').addEventListener('click', () => togglePause());
document.getElementById('submitBtn').addEventListener('click', () => submitWord());
document.getElementById('shuffleBtn').addEventListener('click', () => shuffleRack());
document.getElementById('hintBtn').addEventListener('click', () => useHint());
document.getElementById('pauseBtn').addEventListener('click', () => togglePause());

document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.screen === SCREEN_PLAY) togglePause();
});

function runShot(name) {
  const scene = stageShot(name, game);
  game.screen = scene.screen;
  let painted = 0;
  function paint() {
    renderer.draw(game.state, game.screen, game.best, game.history);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    acc += Math.min((now - last) / 1000, 0.25);
    last = now;
    // Actions first (so Space starts the round before the first typed
    // letter is read), then the letters, then a queued submit last.
    const wantSubmit = handleActions();
    handleLetters();
    if (wantSubmit) submitWord();
    if (game.screen === SCREEN_PLAY) {
      while (acc >= TICK_MS / 1000) {
        acc -= TICK_MS / 1000;
        game.state.timeLeft -= TICK_MS / 1000;
        if (game.state.timeLeft <= 0) {
          game.state.timeLeft = 0;
          game.endRound();
          break;
        }
      }
    } else {
      acc = 0;
    }
    renderer.draw(game.state, game.screen, game.best, game.history);
  }
  renderer.announce('WORDLINK. Press Space or click Start Chain to play.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
