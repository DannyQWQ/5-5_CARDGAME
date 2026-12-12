import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { BoardCard } from './game-board';
import { FIGURE_CARDS } from './game-engine';

test('all evolved figures render their documented W positions without revealing cards', () => {
  for (const id of [202, 203, 204, 205]) {
    const pattern = FIGURE_CARDS[id].pattern!;
    const output = Array.from({ length: 25 }, (_, index) => renderToStaticMarkup(createElement(BoardCard, {
      card: { index, visibility: 'face_down', barrier: false, kind: null, id: null, name: 'Unknown card', description: 'Hidden' },
      selected: index === 12, target: false, wPattern: pattern[Math.floor(index / 5)][index % 5] === 'W', wUsed: false, onClick() {},
    }))).join('');
    assert.equal((output.match(/class="w-marker"/g) ?? []).length, id === 202 ? 16 : 8);
    assert.equal((output.match(/face down/g) ?? []).length, 50);
    assert.ok(!output.includes('symbol-bomb'));
  }
});

test('used W overlay stays visible with a distinct used state', () => {
  const output = renderToStaticMarkup(createElement(BoardCard, {
    card: { index: 0, visibility: 'face_down', barrier: true, kind: null, id: null, name: 'Unknown card', description: 'Hidden' },
    selected: true, target: false, wPattern: true, wUsed: true, onClick() {},
  }));
  assert.match(output, /w-pattern used/);
  assert.match(output, /w-marker/);
  assert.match(output, /blocked by X/);
});
