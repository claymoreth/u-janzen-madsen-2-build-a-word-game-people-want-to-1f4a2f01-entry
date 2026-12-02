/* The screenshot scenes behind ?shot=start|play|end. Each one plays the real
   rules forward from a fresh round for a fixed script, so the frame is what a
   short game really looks like and the same seed always gives the same frame. */
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/**
 * Stage `name` on a game controller (see main.js) and return the screen to
 * draw. The play scene chains five words; the end scene plays a full round
 * out (words until the clock is spent) so the results panel shows.
 */
export function stageShot(name, game) {
  game.startRound();
  if (name !== 'play' && name !== 'end') return { screen: SCREEN_TITLE };
  const target = name === 'end' ? 40 : 5;
  let played = 0;
  let guard = 0;
  while (played < target && guard < 200) {
    guard += 1;
    if (game.state.timeLeft <= 0) break;
    const hint = game.hintWordForShot();
    if (!hint) break;
    game.playWordForShot(hint);
    played += 1;
    if (name === 'play') game.state.timeLeft = Math.max(41, game.state.timeLeft - 8);
    else game.state.timeLeft = Math.max(0, game.state.timeLeft - 9);
  }
  if (name === 'end') {
    game.state.timeLeft = 0;
    game.endRound();
    return { screen: SCREEN_OVER };
  }
  return { screen: SCREEN_PLAY };
}
