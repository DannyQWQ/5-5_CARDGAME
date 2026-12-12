import assert from 'node:assert/strict';
import test from 'node:test';
import { SavedGameSession } from './saved-game';

function storage() {
  const data = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
  } });
  return data;
}

test('resume reproduces the board, hand, timeline and future random sequence', () => {
  storage();
  const original = new SavedGameSession();
  let state = original.dispatch('/new-game', { seed: 55 });
  state = original.dispatch('/open', { index: state.selectable_indices[0] });
  const resumed = new SavedGameSession();
  assert.deepEqual(resumed.dispatch('/state'), state);
  const action = { index: state.selectable_indices[0] };
  assert.deepEqual(resumed.dispatch('/open', action), original.dispatch('/open', action));
});

test('rejected actions do not corrupt a saved match', () => {
  storage();
  const session = new SavedGameSession();
  const before = session.dispatch('/new-game', { seed: 55 });
  assert.throws(() => session.dispatch('/open', { index: 99 }));
  assert.deepEqual(new SavedGameSession().dispatch('/state'), before);
});

test('malformed saves recover with a visible warning', () => {
  const data = storage();
  data.set('five-by-five-match-v1', '{broken');
  const session = new SavedGameSession();
  assert.equal(session.dispatch('/state').board.length, 25);
  assert.match(session.saveWarning, /could not be restored/);
});

test('blocked storage does not prevent gameplay', () => {
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('blocked'); } });
  const session = new SavedGameSession();
  assert.equal(session.dispatch('/state').board.length, 25);
  assert.match(session.saveWarning, /Saving unavailable/);
});

test('custom match resumes with its mode and original base distribution', () => {
  storage();
  const session = new SavedGameSession();
  const state = session.dispatch('/new-game', { seed: 12, mode: 'custom', distribution: { bomb: 0, frog: 0, empty: 0, magic: 25, figure: 0 } });
  assert.deepEqual(new SavedGameSession().dispatch('/state'), state);
});

test('pending full-hand draw and its random sequence survive refresh', () => {
  storage();
  const session = new SavedGameSession();
  let state = session.dispatch('/new-game', { seed: 12, mode: 'custom', distribution: { bomb: 0, frog: 0, empty: 0, magic: 25, figure: 0 } });
  for (let index = 0; index < 7; index++) {
    if (state.phase === 'turn_end') state = session.dispatch('/continue-turn');
    state = session.dispatch('/open', { index: state.selectable_indices[0] });
    if (state.phase === 'draw_discard') break;
  }
  assert.equal(state.phase, 'draw_discard');
  const restored = new SavedGameSession();
  assert.deepEqual(restored.dispatch('/state'), state);
  const action = { index: state.pending_open!.index, discard_indices: [0, 1] };
  assert.deepEqual(restored.dispatch('/open', action), session.dispatch('/open', action));
});

test('unstarted setup does not create a saved match', () => {
  const data = storage();
  const session = new SavedGameSession();
  session.dispatch('/state');
  assert.equal(session.hasSavedMatch, false);
  assert.equal(data.size, 0);
});
