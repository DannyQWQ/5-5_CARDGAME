import assert from 'node:assert/strict';
import test from 'node:test';

import { BrowserGameSession, GameActionError } from './game-engine';

test('a new browser game has a complete board and turn', () => {
  const session = new BrowserGameSession();
  const state = session.dispatch('/new-game', { seed: 55 });

  assert.equal(state.board.length, 25);
  assert.equal(state.step_order.length, 6);
  assert.equal(Object.values(state.board_distribution.current).reduce((sum, count) => sum + count, 0), 25);
  assert.equal(state.current_player_id, state.step_order[0]);
  assert.equal(state.phase, 'action');
});

test('six browser actions complete a turn unless the game ends first', () => {
  const session = new BrowserGameSession();
  let state = session.dispatch('/new-game', { seed: 55 });

  for (let action = 0; action < 6 && state.phase !== 'turn_end' && state.phase !== 'game_over'; action += 1) {
    if (state.phase === 'draw_discard') { state = session.dispatch('/open', { index: state.pending_open!.index, discard_indices: [0, 1] }); continue; }
    const index = state.selectable_indices[0];
    try {
      state = session.dispatch('/open', { index });
    } catch (problem) {
      assert.ok(problem instanceof GameActionError);
      assert.equal(problem.code, 'discard_required');
      state = session.dispatch('/open', { index, discard_indices: (problem.details.hand_indices as number[]).slice(0, 2) });
    }
  }

  assert.ok(state.phase === 'turn_end' || state.phase === 'game_over');
  assert.ok(state.log.some(entry => entry.startsWith('Opened ')));
});

test('invalid actions return structured errors without an HTTP server', () => {
  const session = new BrowserGameSession();
  assert.throws(() => session.dispatch('/open', { index: 99 }), GameActionError);
  assert.throws(() => session.dispatch('/missing'), (problem: unknown) => problem instanceof GameActionError && problem.code === 'not_found');
});

test('face-down state never exposes the assigned card identity', () => {
  const state = new BrowserGameSession().dispatch('/new-game', { seed: 12 });
  for (const card of state.board) {
    assert.equal(card.visibility, 'face_down');
    assert.equal(card.kind, null);
    assert.equal(card.id, null);
  }
});

test('invalid opening leaves game state unchanged', () => {
  const session = new BrowserGameSession();
  const before = session.dispatch('/new-game', { seed: 12 });
  assert.throws(() => session.dispatch('/open', { index: -1 }));
  assert.deepEqual(session.dispatch('/state'), before);
});

test('reopening a resolved card does not consume a step', () => {
  const session = new BrowserGameSession();
  session.dispatch('/new-game', { seed: 55 });
  const before = session.dispatch('/open', { index: 0 });
  assert.throws(() => session.dispatch('/open', { index: 0 }));
  assert.deepEqual(session.dispatch('/state'), before);
});

function scenario() {
  const session = new BrowserGameSession();
  session.dispatch('/new-game', { seed: 55 });
  session['stepOrder'] = ['p1', 'p2', 'p1', 'p2', 'p1', 'p2'];
  session['step'] = 0;
  session['phase'] = 'action';
  return session;
}

test('lethal W-pattern stops the later Bomb effect', () => {
  const session = scenario();
  session['players'].p1.figureId = 203;
  session['players'].p1.hp = session['players'].p2.hp = 0.5;
  Object.assign(session['board'][0], { kind: 'bomb', id: null, visibility: 'face_down' });
  const state = session.dispatch('/open', { index: 0 });
  assert.equal(state.result, 'Player 1');
  assert.deepEqual(state.players.map(player => player.hp), [1, 0]);
});

test('full hand exposes the incoming Magic before any discard or resolution', () => {
  const session = scenario();
  session['players'].p1.hand = [1, 2, 3].map(id => ({ id, cursed: false }));
  Object.assign(session['board'][0], { kind: 'magic', id: 18, visibility: 'face_down' });
  const state = session.dispatch('/open', { index: 0 });
  assert.equal(state.phase, 'draw_discard');
  assert.equal(state.pending_open?.id, 18);
  assert.equal(state.board[0].visibility, 'face_down');
  assert.equal(state.players[0].hand.length, 3);
  assert.equal(state.step, 0);
  assert.throws(() => session.dispatch('/play-magic', { hand_index: 0 }));
  assert.throws(() => session.dispatch('/open', { index: 0, discard_indices: [0, 0] }));
  const resolved = session.dispatch('/open', { index: 0, discard_indices: [0, 1] });
  assert.deepEqual(resolved.players[0].hand.map(card => card.id), [3, 18]);
  assert.equal(resolved.step, 1);
});

test('Alcoholic keeps its original random choice while awaiting discards', () => {
  const session = scenario();
  session['players'].p1.figureId = 211;
  session['players'].p1.hand = [1, 2, 3].map(id => ({ id, cursed: false }));
  Object.assign(session['board'][0], { kind: 'magic', id: 18, visibility: 'face_down' });
  let rolls = 0;
  session['random'] = () => { rolls++; return 0; };
  session.dispatch('/open', { index: 10 });
  const state = session.dispatch('/open', { index: 20, discard_indices: [0, 1] });
  assert.equal(rolls, 1);
  assert.deepEqual(state.players[0].hand.map(card => card.id), [3, 18]);
});

test('Foreteller must finish before X choices and rejected mixed choices do not mutate', () => {
  const session = scenario();
  session['players'].p1.figureId = 206;
  session['players'].p2.figureId = 209;
  session['prepareCurrentStep']();
  const before = session.state();
  assert.throws(() => session.dispatch('/begin-step', { foreteller_indices: [0, 1, 2], barrier_indices: { p2: 5 } }));
  assert.deepEqual(session.state(), before);
  const revealed = session.dispatch('/begin-step', { foreteller_indices: [0, 1, 2] });
  assert.equal(revealed.phase, 'step_start');
  assert.equal(revealed.board[0].visibility, 'revealed');
  const done = session.dispatch('/begin-step', { barrier_indices: { p2: 0 } });
  assert.equal(done.phase, 'action');
  assert.equal(done.board[0].barrier, true);
});

test('two tic-tac-toeR figures place X in active-player order', () => {
  const session = scenario();
  session['players'].p1.figureId = session['players'].p2.figureId = 209;
  session['prepareCurrentStep']();
  const before = session.state();
  assert.throws(() => session.dispatch('/begin-step', { barrier_indices: { p2: 1 } }));
  assert.deepEqual(session.state(), before);
  const first = session.dispatch('/begin-step', { barrier_indices: { p1: 0 } });
  assert.deepEqual(first.step_start.barrier_player_ids, ['p2']);
  assert.throws(() => session.dispatch('/begin-step', { barrier_indices: { p2: 0 } }));
  assert.equal(session.dispatch('/begin-step', {}).phase, 'action');
});

test('Wine heals opponent first, including actual-healing mirrors', () => {
  const session = scenario();
  session['players'].p1.figureId = 213;
  session['players'].p1.hp = 4;
  session['players'].p2.hp = 3;
  session['players'].p1.hand = [{ id: 3, cursed: false }];
  assert.deepEqual(session.dispatch('/play-magic', { hand_index: 0 }).players.map(player => player.hp), [5, 4]);
});

test('whole-type conversions precede single-card conversions', () => {
  const session = scenario();
  session['pendingBoardEffects'] = [24, 24, 24, 24, 24, 24, 13];
  const next = session.state().board_distribution.next;
  assert.equal(next.frog, 7);
  assert.equal(next.bomb, 11);
});

test('exported W-pattern matches the active evolved figure and tracks usage', () => {
  const session = scenario();
  session['players'].p1.figureId = 203;
  Object.assign(session['board'][0], { kind: 'empty', id: null });
  assert.equal(session.state().players[0].figure.pattern?.[0], 'WOOOW');
  const state = session.dispatch('/open', { index: 0 });
  assert.equal(state.players[0].figure.used, true);
  assert.equal(state.players[1].figure.pattern, null);
});

test('custom mode persists as the per-turn base and next-turn magic does not become permanent', () => {
  const session = new BrowserGameSession();
  const base = { bomb: 0, frog: 2, empty: 3, magic: 18, figure: 2 };
  let state = session.dispatch('/new-game', { seed: 11, mode: 'custom', distribution: base });
  assert.deepEqual(state.board_distribution.current, base);
  session['pendingBoardEffects'] = [9];
  session['phase'] = 'turn_end';
  state = session.dispatch('/continue-turn');
  assert.equal(state.board_distribution.current.magic, 20);
  assert.equal(state.board_distribution.current.empty, 1);
  assert.deepEqual(state.board_distribution.next, base);
  session['phase'] = 'turn_end';
  assert.deepEqual(session.dispatch('/continue-turn').board_distribution.current, base);
});

test('invalid custom counts reject before replacing the active match', () => {
  const session = new BrowserGameSession();
  const before = session.state();
  for (const distribution of [
    { bomb: 0, frog: 0, empty: 0, magic: 24, figure: 0 },
    { bomb: -1, frog: 0, empty: 0, magic: 26, figure: 0 },
    { bomb: 0.5, frog: 0.5, empty: 0, magic: 24, figure: 0 },
    { bomb: 5, frog: 5, empty: 8, magic: 7 },
  ]) {
    assert.throws(() => session.dispatch('/new-game', { mode: 'custom', distribution }));
    assert.deepEqual(session.state(), before);
  }
});

test('REVEAL does not downgrade a permanent Politician reveal', () => {
  const session = scenario();
  Object.assign(session['board'][0], { kind: 'magic', id: 1, visibility: 'revealed', temporaryReveal: false });
  session['players'].p1.hand = [{ id: 22, cursed: false }];
  session.dispatch('/play-magic', { hand_index: 0 });
  session['clearTemporaryReveals']();
  assert.equal(session.state().board[0].visibility, 'revealed');
});
