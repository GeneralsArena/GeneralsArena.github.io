/* Match board renderer: draws one frame onto a canvas. Shared by replay viewer, thumbnails, and Public Open Arena Theatre. */
export const COLORS = {
  P0: '#CD4235', P1: '#2463C5', P2: '#16834A', P3: '#BD8100',
  P4: '#8147C5', P5: '#008B9D', P6: '#C43583', P7: '#674532',
};
// Shared by the tactical map, terrain atlas and the 3D battlefield.
export const GROUND = {
  p: '#a5c158', o: '#8e9b6a', c: '#dabe88', h: '#c5ac89', u: '#495b69',
};

// A prefixed terrain code ("fc", "fh", "fo", "fp") marks remembered fog-of-war terrain.
export const remembered = type => type.length === 2 && type[0] === 'f';
export const terrainOf = type => remembered(type) ? type[1] : type;
export function isVisible(cell) {
  return Boolean(cell && cell[0] !== 'u' && !remembered(cell[0]));
}

export function boardShape(game) {
  return { width: game.width, height: game.height };
}

export function validCell(game, pos) {
  return Array.isArray(pos) && Number.isInteger(pos[0]) && Number.isInteger(pos[1])
    && pos[0] >= 0 && pos[0] < game.height && pos[1] >= 0 && pos[1] < game.width;
}

export function neighborsOf(game, row, col) {
  const offsets = [[-1,0],[1,0],[0,-1],[0,1]];
  const neighbors = [];
  for (const [dr, dc] of offsets) {
    const r = row + dr, c = col + dc;
    if (r >= 0 && r < game.height && c >= 0 && c < game.width) neighbors.push(r * game.width + c);
  }
  return neighbors;
}

export function cellIndex(game, pos) {
  return pos[0] * game.width + pos[1];
}

function actionList(value) {
  if (!value) return [];
  if (!Array.isArray(value)) return [value];
  return typeof value[0] === 'string' ? [value] : value;
}

function moveEvents(game, frame, eventsAtTick) {
  const events = eventsAtTick ?? game.events?.filter(event => event.tick === frame.tick) ?? [];
  return [...events, ...(frame.events ?? [])].filter(event =>
    ['move', 'action'].includes(event.kind ?? event.event_type ?? event.type));
}

export function frameMoves(game, frame, moves, eventsAtTick) {
  const recorded = moves ?? frame.moves ?? (Array.isArray(game.moves)
    ? game.moves.filter(move => move.tick === frame.tick) : game.moves?.[frame.tick]);
  const actions = actionList(recorded);
  const candidates = moves === undefined && !actions.length
    ? [...actionList(frame.move), ...actionList(frame.action), ...actionList(frame.actions), ...moveEvents(game, frame, eventsAtTick)]
    : actions;
  const result = [];
  for (const record of candidates) {
    if (!record || record.accepted === false) continue;
    const nested = record.action ?? record.move;
    const action = nested && typeof nested === 'object' ? nested : record;
    if (action.accepted === false) continue;
    const move = action.data ?? action.move ?? action;
    const [player, from, to] = Array.isArray(move)
      ? move : [move.player_id ?? move.player ?? action.player_id ?? record.player_id ?? record.player,
        move.from ?? move.from_pos, move.to ?? move.to_pos];
    if (!validCell(game, from) || !validCell(game, to)) continue;
    const a = cellIndex(game, from);
    const b = cellIndex(game, to);
    if (a === b || !isVisible(frame.cells[a]) || !isVisible(frame.cells[b])) continue;
    if (!neighborsOf(game, from[0], from[1]).includes(b)) continue;
    const amount = Array.isArray(move) ? move[3] : move.units ?? move.send;
    if (amount != null && amount !== 'all' && amount !== 'half' && !(Number.isFinite(amount) && amount > 0)) continue;
    const units = Number.isFinite(amount) ? amount : undefined;
    const order = { player, from, to, units, send: typeof amount === 'string' ? amount : undefined };
    result.push(order);
  }
  return result;
}

let renderer;
async function prepareRenderer() {
  const engine = await import('./board3d.js');
  return {
    createBoard3D(container, options = {}) {
      return engine.createBoard3D(container, {
        island: true, pixelRatio: Math.min(devicePixelRatio, 1.75), ...options,
      });
    },
  };
}

export function loadBoard3D() {
  renderer ||= prepareRenderer().catch(error => {
    renderer = null;
    throw error;
  });
  return renderer;
}

// Derive the short list only from the current, visible point of view.
// Sites, moving armies and each side's strongest field groups stay legible on smaller screens.
export function keyGarrisons(game, frame, moves = frameMoves(game, frame)) {
  const priority = new Set();
  const field = new Map();
  frame.cells.forEach((cell, i) => {
    const [terrain, owner, units] = cell;
    if (!isVisible(cell) || units <= 0) return;
    if (terrain !== 'p') {
      priority.add(i);
    } else if (owner && units > 1) {
      if (!field.has(owner)) field.set(owner, []);
      field.get(owner).push(i);
    }
  });
  for (const indices of field.values()) {
    indices.sort((a, b) => frame.cells[b][2] - frame.cells[a][2]);
    for (const i of indices.slice(0, 3)) {
      if (i === indices[0] || frame.cells[i][2] >= 12) priority.add(i);
    }
  }
  for (const { from, to } of moves) {
    priority.add(cellIndex(game, from));
    priority.add(cellIndex(game, to));
  }
  return priority;
}

export const labelModes = { all: '全部兵力', key: '重点兵力', none: '隐藏兵力' };

export function labelMenu() {
  return `<label class="board-label-mode" title="重点兵力显示据点、行军和各方主力">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true">
      <path d="m3 8 9-5 9 5-9 5zM3 12l9 5 9-5M3 16l9 5 9-5"/>
    </svg><select aria-label="兵力标注">${Object.entries(labelModes).map(([key,text])=>`<option value="${key}">${text}</option>`).join('')}</select>
  </label>`;
}

const terrainNames = {
  p: '平原', o: '山地', c: '城池', h: '首都', u: '未知地形',
};

const terrainNamesEn = {
  p: 'Plain', o: 'Mountain', c: 'City', h: 'Capital', u: 'Unknown',
};

function seatLabel(owner, zh) {
  if (!owner) return '';
  const m = /^P(\d+)$/i.exec(String(owner));
  if (!m) return String(owner);
  const letter = String.fromCharCode(65 + Number(m[1]));
  return zh ? `座位 ${letter}` : `Seat ${letter}`;
}

// Desktop hover and touch hold reveal only what the current frame discloses.
export function cellProbe(canvas, identify, signal) {
  const panel = document.createElement('div');
  panel.className = 'board-cell-probe';
  panel.hidden = true;
  canvas.parentElement.append(panel);
  let timer;
  let start = null;
  let consumed = false;
  let index;
  function clear() {
    clearTimeout(timer);
    panel.hidden = true;
    start = null;
    index = undefined;
  }
  function display() {
    if (!start) return;
    const { left, top } = start;
    const info = identify(left, top);
    if (!info?.cell) return clear();
    const { cell } = info;
    index = info.index;
    const visible = isVisible(cell);
    const owner = visible ? cell[1] : null;
    const location = `${Math.floor(index / info.width)}, ${index % info.width}`;
    const zh = document.documentElement.lang === 'zh';
    const names = zh ? terrainNames : terrainNamesEn;
    const terrain = names[terrainOf(cell[0])] ?? (zh ? '地块' : 'Tile');
    const details = visible
      ? [seatLabel(owner, zh), cell[2] > 0 ? (zh ? `${cell[2]} 兵力` : `${cell[2]} troops`) : ''].filter(Boolean).join(' · ')
      : (zh ? '视野外' : 'Out of sight');
    panel.textContent = [terrain, details, location].filter(Boolean).join('  ·  ');
    panel.style.setProperty('--side', COLORS[owner] || '#e8ca91');
    panel.hidden = false;
    const rect = canvas.parentElement.getBoundingClientRect();
    panel.style.left = Math.max(6, Math.min(rect.width - panel.offsetWidth - 6, left - rect.left - panel.offsetWidth / 2)) + 'px';
    const y = top - rect.top;
    const offset = start.touch ? 46 : 22;
    panel.style.top = (y < panel.offsetHeight + offset + 6 ? y + offset : y - panel.offsetHeight - offset) + 'px';
  }
  function point(event) {
    clear();
    start = { left: event.clientX, top: event.clientY, touch: event.pointerType === 'touch' };
    timer = setTimeout(display, start.touch ? 330 : 135);
  }
  canvas.addEventListener('pointerdown', event => {
    clear();
    consumed = false;
    if (event.pointerType === 'touch' && event.isPrimary) point(event);
  }, { signal });
  canvas.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch') {
      if (start && Math.hypot(event.clientX - start.left, event.clientY - start.top) > 5) clear();
      return;
    }
    if (event.buttons) clear();
    else point(event);
  }, { signal });
  canvas.addEventListener('pointerup', event => {
    if (event.pointerType !== 'touch') return;
    consumed = !panel.hidden;
    clearTimeout(timer);
    timer = setTimeout(clear, 1250);
  }, { signal });
  canvas.addEventListener('pointerleave', event => {
    if (event.pointerType !== 'touch') clear();
  }, { signal });
  for (const name of ['pointercancel', 'wheel']) canvas.addEventListener(name, clear, { signal, passive: true });
  signal.addEventListener('abort', () => {
    clear();
    panel.remove();
  }, { once: true });
  return { clear, consumed: () => consumed, refresh: () => { if (index != null) display(); } };
}

export function flatProbe(canvas, current, signal) {
  return cellProbe(canvas, (left, top) => {
    const { game, frame } = current();
    if (!frame || game.fog_redacted) return;
    const rect = canvas.getBoundingClientRect();
    const shape = boardShape(game);
    const x = (left - rect.left) * shape.width / rect.width;
    const y = (top - rect.top) * shape.height / rect.height;
    const row = Math.floor(y);
    const col = Math.floor(x);
    if (row < 0 || col < 0 || row >= game.height || col >= game.width) return;
    const index = row * game.width + col;
    return { cell: frame.cells[index], index, width: game.width };
  }, signal);
}

const MONO_FONT = 'Inter, "Helvetica Neue", Arial, sans-serif';
const tileSlots = { c:4, tree:13, crown:14, camp:15 };
export const tileArt = new URL('./tiles.webp', import.meta.url).href;
const pendingDraws = new Map();
let atlas;

function requestAtlas(canvas, game, frame, opts) {
  if (!atlas) {
    atlas = new Image();
    atlas.onload = () => {
      for (const [target, args] of pendingDraws) if (target.isConnected) drawBoard(target, ...args);
      pendingDraws.clear();
    };
    atlas.onerror = () => pendingDraws.clear();
    atlas.src = tileArt;
  }
  if (!atlas.complete) pendingDraws.set(canvas, [game, frame, opts]);
}

function slotFor(kind, owner, index) {
  const team = Object.hasOwn(COLORS, owner) ? Number(owner.slice(1)) : 0;
  if (kind === 'h') return 16 + team;
  if (kind === 'army') return 24 + team;
  if (kind === 'o') return (index * 131 + Math.floor(index / 4)) % 3;
  return tileSlots[kind];
}

export function tileIcon(kind, owner = 'P0') {
  const slot = slotFor(kind, owner, 0);
  return `<i aria-hidden="true" class="ga-tile-art" style="--tx:${slot%8*100/7}%;--ty:${Math.floor(slot/8)*100/3}%"></i>`;
}

function stampTile(ctx, kind, owner, index, x, y, size) {
  const slot = slotFor(kind, owner, index);
  if (!atlas.naturalWidth || !Number.isInteger(slot)) return;
  const source = atlas.naturalWidth / 8;
  ctx.drawImage(atlas, slot % 8 * source, Math.floor(slot / 8) * source, source, source,
    x - size / 2, y - size / 2, size, size);
}

function drawRoundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export function drawBoard(canvas, game, frame, opts = {}) {
  if (!canvas || !game || !frame || !Array.isArray(frame.cells)) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  requestAtlas(canvas, game, frame, opts);
  const W = game.width, H = game.height;
  const dpr = Math.min(3, Math.max(opts.thumb ? 1 : 1.5, window.devicePixelRatio || 1));
  const size = canvas.clientWidth || Math.max(64, Math.round((canvas.width || 260) / dpr));
  const targetW = Math.max(64, Math.round(size * dpr));
  const shape = boardShape(game);
  const targetH = Math.max(64, Math.round(size * dpr * shape.height / shape.width));
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }
  const cw = canvas.width / shape.width;
  const ch = canvas.height / shape.height;
  const rowStep = ch;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#485749';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const gap = Math.max(.45, Math.min(dpr * .72, cw * .019));
  const cellOrigin = (row, col) => ({ x: col * cw, y: row * rowStep });
  const cellCenter = (row, col) => {
    const o = cellOrigin(row, col);
    return [o.x + cw / 2, o.y + ch / 2];
  };
  const fillCellShape = (x, y) => {
    drawRoundRect(ctx, x + gap, y + gap, cw - 2 * gap, ch - 2 * gap, cw * .065);
    ctx.fill();
  };

  const lockMap = new Map();
  if (Array.isArray(frame.locked_cells)) {
    for (const item of frame.locked_cells) {
      if (Array.isArray(item) && item.length >= 3 && item[2] > 0) {
        lockMap.set(`${item[0]},${item[1]}`, item[2]);
      } else if (item && Array.isArray(item.pos) && item.remaining_ticks > 0) {
        lockMap.set(`${item.pos[0]},${item.pos[1]}`, item.remaining_ticks);
      }
    }
  }

  const labels = opts.labels ?? 'all';
  const moves = frameMoves(game, frame, opts.moves);
  const priority = labels === 'key' ? keyGarrisons(game, frame, moves) : null;
  frame.cells.forEach((cell, i) => {
    const [rawT, occupant, units] = cell;
    const owner = isVisible(cell) ? occupant : null;
    const col = i % W, row = Math.floor(i / W);
    const { x, y } = cellOrigin(row, col);
    const isFogUnseen = rawT === 'u';
    const isFogExplored = remembered(rawT);
    const t = terrainOf(rawT);

    const even = (col + row) % 2 === 0;
    if (isFogUnseen) {
      ctx.fillStyle = even ? '#354d5e' : '#374f5f';
      fillCellShape(x,y);
      return;
    }
    const base = t === 'o' ? '#87a368' : t === 'p' ? (even ? '#b3ca70' : '#aec568') : GROUND[t];
    ctx.fillStyle = COLORS[owner] || base || GROUND.p;
    fillCellShape(x, y);
    ctx.save();
    ctx.clip();
    const light = ctx.createLinearGradient(x,y,x + .24*cw,y+ch);
    light.addColorStop(0, '#fffbd943');
    light.addColorStop(.09, '#fffac31f');
    light.addColorStop(.77, '#1c394000');
    light.addColorStop(1, '#19304538');
    ctx.fillStyle = light;
    ctx.fillRect(x,y,cw,ch);
    if (t === 'p' && !owner) {
      const mark = (i * 137 + col * 31 + row * 97) % 17;
      if (mark === 4 || mark === 13) {
        ctx.globalAlpha = .48;
        stampTile(ctx, 'tree', null, i, x + cw*.38, y + ch*.5, cw*.44);
      } else if (mark % 3) {
        ctx.strokeStyle = even ? '#5b823b69' : '#f6edab72';
        ctx.lineWidth = Math.max(1,cw*.037);
        const left = x + cw * (.22 + mark/33);
        ctx.beginPath();
        ctx.moveTo(left,y+ch*.58);
        ctx.lineTo(left-cw*.051,y+ch*.47);
        ctx.moveTo(left+cw*.059,y+ch*.57);
        ctx.lineTo(left+cw*.104,y+ch*.43);
        ctx.stroke();
      }
    }
    ctx.restore();
    const numbered = !opts.thumb && !isFogExplored && units > 0 && (labels === 'all' || priority?.has(i));
    if (t !== 'p') {
      const large = t === 'h';
      const side = cw * (numbered ? (large ? .82 : .72) : t === 'o' ? .925 : .84);
      const cy = y + ch * (numbered ? .375 : .49);
      ctx.save();
      ctx.fillStyle = '#1a2d3947';
      ctx.beginPath();
      ctx.ellipse(x+cw*.51,cy+side*.283,side*.39,side*.138,0,0,Math.PI*2);
      ctx.fill();
      if (isFogExplored) ctx.globalAlpha = .56;
      stampTile(ctx, t, owner, i, x+cw*.5, cy, side);
      ctx.restore();
    }
    if (isFogExplored) {
      ctx.fillStyle = '#192e40a3';
      fillCellShape(x,y);
    }

    if (numbered) {
      const label = String(units);
      const stronghold = t !== 'p';
      const soldier = !stronghold && units >= 4 && owner && cw / dpr >= 23 && label.length < 4;
      const fontSize = Math.floor(Math.min(cw * (stronghold ? .345 : units === 1 ? .35 : .405), cw * 1.36 / label.length));
      ctx.save();
      ctx.font = `800 ${Math.max(6,fontSize)}px ${MONO_FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const centerY = y + ch * (stronghold ? .768 : .51);
      const centerX = x + cw * (soldier ? .63 : .5);
      if (stronghold) {
        const w = Math.min(cw*.93, Math.max(cw*.45, ctx.measureText(label).width + cw*.19));
        drawRoundRect(ctx, centerX - w / 2, centerY - fontSize*.599, w, fontSize*1.17, cw*.093);
        ctx.fillStyle = '#102537f0';
        ctx.fill();
        ctx.strokeStyle = t === 'h' ? '#ffdc7f' : '#e9eadfaa';
        ctx.lineWidth = Math.max(1, cw*.022);
        ctx.stroke();
      } else if (soldier) {
        stampTile(ctx,'army',owner,i,x+cw*.232,centerY,cw*.625);
      }
      const maxW = cw * (soldier ? .585 : stronghold ? .79 : .91);
      ctx.lineWidth = Math.max(1, fontSize*.126);
      ctx.lineJoin = 'round';
      ctx.strokeStyle = stronghold ? '#102537' : '#0e21359e';
      ctx.strokeText(label, centerX, centerY + fontSize*.04, maxW);
      ctx.fillStyle = !stronghold && units === 1 ? '#fff9e8e3' : '#fffdf5';
      ctx.fillText(label, centerX, centerY + fontSize*.04, maxW);
      ctx.restore();
    }
    const lockRem = lockMap.get(`${row},${col}`);
    if (!opts.thumb && !isFogExplored && lockRem) {
      const label = `L${lockRem}`;
      const fontSize = Math.max(8 * dpr, Math.round(cw * 0.2));
      const padX = Math.max(3 * dpr, cw * 0.08);
      const inset = gap + Math.max(1, Math.round(dpr));
      ctx.save();
      ctx.font = `700 ${fontSize}px ${MONO_FONT}`;
      const bw = Math.min(cw - 2 * inset, Math.max(cw * 0.38, ctx.measureText(label).width + padX * 2));
      const bh = Math.max(11 * dpr, ch * 0.26);
      const bx = x + cw - bw - inset;
      const by = y + inset;
      drawRoundRect(ctx, bx, by, bw, bh, Math.max(2 * dpr, bh * 0.28));
      ctx.fillStyle = 'rgba(20, 28, 24, .88)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 229, 143, .7)';
      ctx.lineWidth = Math.max(1, dpr * 0.8);
      ctx.stroke();
      ctx.fillStyle = '#ffe58f';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(label, bx + bw / 2, by + bh / 2 + 0.5);
      ctx.restore();
    }
  });

  const transitPairs = new Set();
  if (Array.isArray(frame.in_transit)) {
    for (const item of frame.in_transit) {
      const from = item.from || item.from_pos, to = item.to || item.to_pos;
      if (from && to) transitPairs.add(`${from[0]},${from[1]}->${to[0]},${to[1]}`);
    }
  }

  if (moves.length) {
    ctx.save();
    ctx.lineCap = 'round';
    for (const { from, to, transfer } of moves) {
      if (transitPairs.has(`${from[0]},${from[1]}->${to[0]},${to[1]}`)) continue;
      let [x1, y1] = cellCenter(from[0], from[1]);
      let [x2, y2] = cellCenter(to[0], to[1]);
      const angle = Math.atan2(y2-y1,x2-x1);
      const trim = cw*.262;
      x1 += Math.cos(angle)*trim;
      y1 += Math.sin(angle)*trim;
      x2 -= Math.cos(angle)*trim;
      y2 -= Math.sin(angle)*trim;
      ctx.strokeStyle = '#fff0ac';
      ctx.lineWidth = Math.max(2, cw * .092);
      ctx.shadowColor = '#0a233b';
      ctx.shadowBlur = Math.max(2,cw*.13);
      if (transfer) {
        ctx.strokeStyle = '#bc9cff';
        for (const [cx, cy] of [[x1,y1],[x2,y2]]) {
          ctx.beginPath();
          ctx.arc(cx, cy, cw * .342, 0, 2 * Math.PI);
          ctx.stroke();
        }
        ctx.setLineDash([cw * .087, cw * .19]);
      }
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      if (transfer) ctx.setLineDash([]);
      const a = Math.atan2(y2 - y1, x2 - x1), r = cw * 0.2;
      ctx.fillStyle = transfer ? '#d5c9ff' : '#fff0ac';
      ctx.beginPath(); ctx.moveTo(x2, y2); ctx.lineTo(x2 - r * Math.cos(a - .5), y2 - r * Math.sin(a - .5)); ctx.lineTo(x2 - r * Math.cos(a + .5), y2 - r * Math.sin(a + .5)); ctx.fill();
    }
    ctx.restore();
  }

  if (Array.isArray(frame.in_transit) && frame.in_transit.length) {
    ctx.save();
    ctx.lineCap = 'round';
    for (const item of frame.in_transit) {
      const from = item.from || item.from_pos, to = item.to || item.to_pos;
      if (!from || !to) continue;
      const color = COLORS[item.player_id] || '#17201c';
      if (!isVisible(frame.cells[from[0] * W + from[1]]) || !isVisible(frame.cells[to[0] * W + to[1]])) continue;
      const [x1, y1] = cellCenter(from[0], from[1]);
      const [x2, y2] = cellCenter(to[0], to[1]);
      const dx = x2 - x1, dy = y2 - y1;
      const dist = Math.hypot(dx, dy) || 1;
      const pullback = Math.min(dist * 0.3, Math.min(cw, ch) * 0.22);
      const tx = x2 - (dx / dist) * pullback;
      const ty = y2 - (dy / dist) * pullback;
      ctx.strokeStyle = color;
      ctx.setLineDash([Math.max(3, cw * 0.12), Math.max(2, cw * 0.08)]);
      ctx.lineWidth = Math.max(2, cw * 0.08);
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(tx, ty); ctx.stroke();
      ctx.setLineDash([]);
      const a = Math.atan2(ty - y1, tx - x1), r = cw * 0.2;
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx - r * Math.cos(a - .5), ty - r * Math.sin(a - .5)); ctx.lineTo(tx - r * Math.cos(a + .5), ty - r * Math.sin(a + .5)); ctx.closePath(); ctx.fill();
      if (!opts.thumb && labels !== 'none' && item.units > 0) {
        const eta = item.eta_ticks != null ? Number(item.eta_ticks) : null;
        const label = eta != null && eta > 0 ? `${item.units}·${eta}t` : String(item.units);
        const fontSize = Math.max(8 * dpr, Math.round(cw * 0.2));
        const padX = Math.max(4 * dpr, cw * 0.1);
        ctx.font = `700 ${fontSize}px ${MONO_FONT}`;
        const pillW = Math.max(22 * dpr, ctx.measureText(label).width + padX * 2);
        const pillH = Math.max(13 * dpr, ch * 0.28);
        const mx = (x1 + tx) / 2, my = (y1 + ty) / 2;
        drawRoundRect(ctx, mx - pillW / 2, my - pillH / 2, pillW, pillH, pillH / 2);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, .92)';
        ctx.lineWidth = Math.max(1 * dpr, cw * 0.032);
        ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(label, mx, my + 0.5);
      }
    }
    ctx.restore();
  }
}

/* Territory and army totals per player for one frame. */
export function totals(frame) {
  const out = {};
  if (!frame || !Array.isArray(frame.cells)) return out;
  for (const [t, owner, units] of frame.cells) {
    if (!owner || t === 'u' || remembered(t)) continue;
    const o = out[owner] ||= { land: 0, army: 0 };
    o.land++; o.army += units;
  }
  return out;
}
