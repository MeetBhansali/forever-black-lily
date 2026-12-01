export function createGrid(rows, palette) {
  const cells = [];
  for (const [y, row] of rows.entries()) {
    for (let x = 0; x < row.length; x++) {
      if (row[x] !== '.') cells.push({ x, y, color: palette[row[x]] });
    }
  }
  if (!cells.length) return { columns: rows[0]?.length || 1, rows: rows.length || 1, cells };
  const xs = cells.map(cell => cell.x);
  const ys = cells.map(cell => cell.y);
  const left = Math.min(...xs);
  const top = Math.min(...ys);
  return {
    columns: Math.max(...xs) - left + 1,
    rows: Math.max(...ys) - top + 1,
    cells: cells.map(cell => ({ ...cell, x: cell.x - left, y: cell.y - top })),
  };
}

// Work in backing-store pixels so opposite sides of every gutter stay parallel.
export function fitGrid(grid, width, height) {
  const pitch = Math.floor(Math.min(width / grid.columns, height / grid.rows));
  const side = Math.max(1, pitch - Math.max(1, Math.round(pitch * 0.09)));
  return {
    pitch, side,
    left: Math.round((width - (grid.columns - 1) * pitch - side) / 2),
    top: Math.round((height - (grid.rows - 1) * pitch - side) / 2),
  };
}
