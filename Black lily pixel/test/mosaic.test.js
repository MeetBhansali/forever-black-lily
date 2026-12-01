import assert from 'node:assert/strict';
import test from 'node:test';
import { createGrid, fitGrid } from '../src/mosaic/grid.js';
import { lilyRows } from '../src/mosaic/lily.js';
import { palette } from '../src/mosaic/palette.js';

const lily = createGrid(lilyRows, palette);

test('empty rows and columns around the lily do not shift the visible bloom', () => {
  const padded = lilyRows.map(row => '...' + row + '.');
  padded.unshift('.'.repeat(padded[0].length));
  assert.deepEqual(createGrid(padded, palette), lily);
});

test('the lily mask contains 144 colored cells in a 19 by 14 grid', () => {
  assert.ok(lilyRows.every(row => row.length === 19));
  assert.equal(lily.rows, 14);
  assert.equal(lily.cells.length, 144);
  assert.ok(lily.cells.every(cell => /^#[0-9a-f]{6}$/.test(cell.color)));
});

test('tile edges stay on integer pixels inside the drawing area', () => {
  for (const [width, height] of [[798, 588], [332, 244], [994, 733]]) {
    const { left, top, pitch, side } = fitGrid(lily, width, height);
    assert.ok([left, top, pitch, side].every(Number.isInteger));
    assert.ok(left >= 0 && top >= 0 && side > 0 && side < pitch);
    assert.ok(left + (lily.columns - 1) * pitch + side <= width);
    assert.ok(top + (lily.rows - 1) * pitch + side <= height);
  }
});

test('tile animation begins on black and resolves to the original palette', async () => {
  const { createPainter } = await import('../src/mosaic/render.js');
  const { revealEnd, rippleLight } = await import('../src/mosaic/motion.js');
  const colors = new Map();
  const context = { fillRect(x, y) { colors.set(x + ',' + y, this.fillStyle); } };
  const paint = createPainter(context, lily);
  const layout = { left: 0, top: 0, pitch: 1, side: 1 };
  paint(layout, 0, 0, null, [], false, true);
  assert.deepEqual([...new Set(colors.values())], ['rgb(0,0,0)']);
  paint(layout, 1.5, 0, null, [], false, false);
  const visible = [...colors.values()].filter(color => color !== 'rgb(0,0,0)').length;
  assert.ok(visible > 0 && visible < lily.cells.length);
  paint(layout, revealEnd, 0, null, [], false, false);
  for (const { x, y, color } of lily.cells) {
    const rgb = color.slice(1).match(/../g).map(channel => parseInt(channel, 16));
    assert.equal(colors.get(x + ',' + y), 'rgb(' + rgb.join(',') + ')');
  }
  assert.ok(rippleLight(1, 0.2) > 0);
  assert.equal(rippleLight(6, 0.2), 0);
  assert.equal(rippleLight(0, 1.5), 0);
});
