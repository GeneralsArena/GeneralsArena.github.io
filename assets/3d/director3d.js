import { COLORS, cellIndex, frameMoves, isVisible, neighborsOf, validCell } from './board.js';
export { frameMoves, isVisible, validCell };

const LABELS = {
  global: '全局俯瞰', clash: '局部交锋', siege: '围攻司令部', elimination: '司令部陷落',
};
const OBJECTIVES = { c: 'clash', h: 'siege' };
const SCORES = { clash: 52, siege: 90, elimination: 100 };
const SHOTS = {
  global: { shotType: 'global', pitch: 1.095, yawOffset: -.043, fov: 28, zoom: 1, subtitle: '全局态势' },
  opening: { shotType: 'establishing', pitch: 1.04, yawOffset: -.16, fov: 33, zoom: 1, subtitle: '四方集结' },
  clash: { shotType: 'low_clash', pitch: .672, yawOffset: -.31, fov: 34, zoom: 3.43, subtitle: '前线交锋' },
  siege: { shotType: 'siege_push', pitch: .59, yawOffset: .36, fov: 32, zoom: 3.2, subtitle: '兵临城下' },
  elimination: { shotType: 'elimination_hero', pitch: .65, yawOffset: .32, fov: 32, zoom: 3.62, subtitle: '王冠陨落' },
  focus: { shotType: 'focus', pitch: .498, yawOffset: -.394, fov: 32, zoom: 4.82, subtitle: '定点特写' },
  free: { shotType: 'free', pitch: 1.19, yawOffset: 0, fov: 34, zoom: 1, subtitle: '自由视角' },
};
const TERRAIN = { headquarters: 'h', capital: 'h', city: 'c' };

function center(game) {
  return [Math.floor(game.height / 2), Math.floor(game.width / 2)];
}

function position(game, index) {
  return [Math.floor(index / game.width), index % game.width];
}

export function frameMarches(game, before, frame, moves, eventsAtTick) {
  if (!before) return [];
  const route = move => `${move.player}/${move.from}/${move.to}`;
  const actions = frameMoves(game, frame, moves?.length === 0 ? undefined : moves, eventsAtTick);
  const departures = new Map(actions.map(move => [route(move), move]));
  const marches = new Map();
  for (const snapshot of [before, frame]) {
    for (const transit of snapshot.in_transit ?? []) {
      const [move] = frameMoves(game, frame, [transit]);
      if (!move?.units) continue;
      const eta = transit.arrive_tick ?? snapshot.tick + transit.eta_ticks;
      const marchId = transit.march_id ?? `${route(move)}/${eta}`;
      if (snapshot === before) {
        if (eta === frame.tick) {
          departures.delete(route(move));
          marches.set(marchId, { ...move, marchId, arrival: true });
        } else if (eta > frame.tick) marches.set(marchId, null);
      } else {
        departures.delete(route(move));
        if (!marches.has(marchId)) marches.set(marchId, { ...move, marchId, pending: true });
      }
    }
  }
  const result = [...marches.values()].filter(Boolean);
  for (const move of departures.values()) {
    const source = before.cells[cellIndex(game, move.from)];
    if (!isVisible(source) || !source[1] || !(source[2] >= 2)) continue;
    if (move.player == null) move.player = source[1];
    if (source[1] !== move.player) continue;
    const remaining = frame.cells[cellIndex(game, move.from)][2];
    const sent = move.units ?? (move.send === 'all' ? source[2] - 1 : move.send === 'half' ? Math.floor(source[2] / 2) : source[2] - remaining);
    if (sent > 0) result.push({ ...move, units: sent });
  }
  return result;
}

export function eliminatedPlayers(frame) {
  const players = new Set(frame.eliminated);
  for (const [id, player] of Object.entries(frame.players ?? {})) {
    if (player.alive === false) players.add(player.player_id ?? player.id ?? id);
  }
  return players;
}

export function frameDefeats(before, frame) {
  if (!before) return new Set();
  const defeated = eliminatedPlayers(frame);
  for (const player of eliminatedPlayers(before)) defeated.delete(player);
  before.cells.forEach(([terrain, owner], index) => {
    const cell = frame.cells[index];
    if (terrain === 'h' && owner && isVisible(cell) && (cell[0] === 'c' || cell[1] !== owner)) defeated.add(owner);
  });
  return defeated;
}

function normalizeEvent(event, tick) {
  return { ...event, tick: Number(event.tick ?? tick), kind: event.kind ?? event.event_type };
}

function recordedEvents(game) {
  const events = (game.events ?? []).map(event => normalizeEvent(event));
  return events.sort((left, right) => left.tick - right.tick);
}

function overview(game) {
  return {
    kind: 'global', focusCell: center(game), actors: [], intensity: 0, label: LABELS.global,
    focusRadius: Math.max(game.width, game.height) / 2, reason: 'overview',
  };
}

export function analyzeFrameAction(prevFrame, currFrame, game, eventsAtTick) {
  eventsAtTick ??= (game.events ?? []).filter(event => event.tick === currFrame.tick);
  let best = overview(game);
  const prev = prevFrame?.cells;
  const curr = currFrame.cells;
  const defeated = frameDefeats(prevFrame, currFrame);
  const moves = frameMarches(game, prevFrame, currFrame, undefined, eventsAtTick).filter(move => !move.pending);
  const targets = new Map(moves.map(move => [cellIndex(game, move.to), move]));
  const origins = new Set(moves.map(move => cellIndex(game, move.from)));

  function consider(kind, pos, actors, reason, bonus = 0, label = LABELS[kind]) {
    const intensity = Math.min(99, SCORES[kind] + bonus);
    if (intensity <= best.intensity && kind !== 'elimination') return;
    best = {
      kind, focusCell: pos, actors: [...new Set(actors.filter(Boolean))], reason, label,
      intensity: kind === 'elimination' ? 100 : intensity,
      focusRadius: 3,
    };
  }

  function capture(pos, terrain, owner, previous, units) {
    if (!previous && !OBJECTIVES[terrain]) return;
    const kind = OBJECTIVES[terrain] ?? 'clash';
    const bonus = Math.min(9, Math.round(Math.log2(1 + (units ?? 0)))) + (terrain === 'c' ? 8 : 0);
    consider(kind, pos, [owner, previous], 'capture', bonus, terrain === 'c' ? '城池争夺' : LABELS[kind]);
  }

  for (const event of eventsAtTick) {
    const kind = event.kind ?? event.event_type;
    const pos = event.position;
    if (kind === 'eliminated' && event.player_id) defeated.add(event.player_id);
    if (!validCell(game, pos)) continue;
    const index = cellIndex(game, pos);
    const cell = curr[index];
    if (!isVisible(cell)) continue;
    if (kind === 'capture' || kind === 'city_captured') {
      const terrain = isVisible(prev?.[index]) ? prev[index][0] : TERRAIN[event.terrain] ?? event.terrain ?? cell[0];
      capture(pos, terrain, event.owner ?? event.player_id ?? cell[1], event.previous_owner, event.units);
    } else if (kind === 'eliminated' || kind === 'hq_captured' || kind === 'hq_capture') {
      consider('elimination', pos, [event.conqueror, event.player_id], kind);
    }
  }
  if (prev) {
    for (const { player, to } of moves) {
      const cell = prev[cellIndex(game, to)];
      if (!isVisible(cell) || !cell[2] || player === cell[1]) continue;
      consider(OBJECTIVES[cell[0]] ?? 'clash', to, [player, cell[1]], 'attack', 2);
    }
    for (let index = 0; index < curr.length; index++) {
      const before = prev[index];
      const after = curr[index];
      if (!isVisible(before) || !isVisible(after)) continue;
      const [terrain, owner, units] = before;
      if (terrain === 'h' && (defeated.has(owner) || after[0] === 'c')) {
        consider('elimination', position(game, index), [after[1], owner], 'hq_capture');
      } else if (after[1] && after[1] !== owner && !defeated.has(owner)) {
        capture(position(game, index), terrain, after[1], owner, units + after[2]);
      } else if (owner && after[2] < units && !origins.has(index)) {
        const attacker = targets.get(index)?.player;
        if (attacker && attacker !== owner) {
          consider(OBJECTIVES[terrain] ?? 'clash', position(game, index), [attacker, owner], 'attack', 5);
          continue;
        }
        const col = index % game.width;
        const row = Math.floor(index / game.width);
        const neighbors = neighborsOf(game, row, col);
        const enemy = neighbors.find(other => isVisible(prev[other]) && isVisible(curr[other])
          && prev[other][1] && prev[other][1] !== owner && prev[other][2] > curr[other][2]);
        if (enemy != null) {
          consider(OBJECTIVES[terrain] ?? 'clash', position(game, index), [prev[enemy][1], owner], 'losses');
        }
      }
    }
  }
  if (defeated.size && best.kind !== 'elimination') {
    const hq = game.players_map?.find(player => defeated.has(player.player_id))?.hq;
    const visible = validCell(game, hq) && isVisible(curr[cellIndex(game, hq)]);
    consider('elimination', visible ? hq : best.focusCell, [...defeated], 'eliminated');
  }
  return { ...best, ...SHOTS[best.kind] };
}

function scan(game, previous) {
  const events = recordedEvents(game);
  let cursor = 0;
  const actions = game.frames.map((frame, index) => {
    const start = cursor;
    while (cursor < events.length && events[cursor].tick <= frame.tick) cursor++;
    if (previous && previous.frames[index] === frame && previous.frames[index - 1] === game.frames[index - 1]) {
      return previous.actions[index];
    }
    return analyzeFrameAction(game.frames[index - 1], frame, game, events.slice(start, cursor));
  });
  return { events, actions };
}

function editReel(game, actions) {
  const cuts = [];
  let current;
  let holdUntil = 0;
  actions.forEach((action, index) => {
    const tick = game.frames[index].tick;
    const nearby = current && Math.hypot(action.focusCell[0] - current.focus[0], action.focusCell[1] - current.focus[1]) <= 2;
    const same = nearby && current.kind === action.kind && action.kind !== 'elimination';
    const newFront = current?.kind === 'clash' && action.reason === 'capture' && !nearby && index >= current.startIdx + 4;
    const decisive = newFront || action.kind === 'elimination' || (action.intensity >= 68 && action.intensity > current?.score);
    const hold = action.kind === 'elimination' ? 18 : action.intensity >= 80 ? 12 : 8;
    if (same && action.intensity) {
      holdUntil = Math.min(current.startIdx + 36, index + hold);
      current.score = Math.max(current.score, action.intensity);
      current.actors = [...new Set([...current.actors, ...action.actors])];
    } else if (!current || decisive || (!same && (index >= holdUntil || !current.score && action.intensity))) {
      const opening = !index && !action.intensity;
      const profile = SHOTS[opening ? 'opening' : action.kind];
      current = {
        id: `shot-${tick}`, startIdx: index, startTick: tick, kind: action.kind, ...profile,
        label: opening ? '开局环绕' : action.label, score: action.intensity, actors: action.actors,
        focus: action.focusCell, focusCell: action.focusCell,
      };
      cuts.push(current);
      holdUntil = index + (opening ? 32 : hold);
    } else if (current.shotType === 'establishing' && index >= holdUntil) {
      current = { ...current, ...SHOTS.global, label: LABELS.global, id: `shot-${tick}`, startIdx: index, startTick: tick };
      cuts.push(current);
    }
    current.endIdx = index;
    current.endTick = tick;
  });
  return cuts;
}

export function buildAutoEditReel(game) {
  return editReel(game, scan(game).actions);
}

export function convert2DGameTo3DDescriptor(game) {
  const { width, height, frames } = game;
  const { events, actions } = scan(game);
  const terrain = frames[0]?.cells.map(cell => cell[0]) ?? [];
  const terrainChanges = [];
  frames.forEach((frame, frameIdx) => {
    if (!frameIdx) return;
    const previous = frames[frameIdx - 1].cells;
    frame.cells.forEach(([type], index) => {
      if (type !== previous[index][0]) terrainChanges.push({ frameIdx, index, type });
    });
  });
  return {
    width, height, bounds: { minX: -width / 2, maxX: width / 2, minZ: -height / 2, maxZ: height / 2 },
    palette: { ...COLORS }, terrain, terrainChanges, events,
    actions, cuts: editReel(game, actions),
  };
}

export function createCameraDirector(game) {
  let history;
  let cuts;
  let highlights;
  let mode = 'auto';
  let lock = null;
  let index = 0;
  let active = 0;
  let lastFocus;

  function refresh() {
    const { actions } = scan(game, history);
    history = { actions, frames: game.frames.slice() };
    cuts = editReel(game, actions);
    highlights = cuts.filter(cut => cut.score > 0);
    active = 0;
  }
  refresh();

  function cameraShot(state) {
    if (mode !== 'auto') return state;
    const next = cuts[active + 1];
    const elimination = next?.kind === 'elimination';
    const lead = elimination ? 3 : next?.score >= SCORES.siege ? 2 : 1;
    if (next && next.score > state.score && (elimination || !state.intensity) && index + lead >= next.startIdx) return next;
    return state;
  }

  function update(frameIdx = index) {
    if (history.frames.length !== game.frames.length || history.frames[frameIdx] !== game.frames[frameIdx]) refresh();
    if (frameIdx < index || frameIdx > index + 1) lastFocus = null;
    index = frameIdx;
    while (active > 0 && cuts[active].startIdx > index) active--;
    while (active + 1 < cuts.length && cuts[active].endIdx < index) active++;
    const action = history.actions[index] ?? overview(game);
    const cut = cuts[active];
    const state = {
      mode, label: LABELS.global, focusCell: center(game), kind: 'global', ...SHOTS.global,
      intensity: action.intensity, highlightCuts: highlights.length, actors: [],
    };
    if (mode === 'auto' && cut) {
      return { ...state, ...cut };
    }
    if (mode === 'focus') {
      if (action.intensity) lastFocus = action.focusCell;
      const focusCell = lock ?? lastFocus ?? cut?.focus ?? state.focusCell;
      return { ...state, label: '定点特写', focusCell, ...SHOTS.focus };
    }
    if (mode === 'free') return { ...state, label: '自由视角', ...SHOTS.free };
    return state;
  }

  return {
    update, cameraShot,
    setMode(nextMode) {
      if (!['auto', 'global', 'focus', 'free'].includes(nextMode)) throw new RangeError('Unknown camera mode');
      mode = nextMode;
      lock = null;
      return update();
    },
    focusCell(row, col) {
      if (!validCell(game, [row, col])) throw new RangeError('Cell outside board');
      lock = [row, col];
      mode = 'focus';
      return update();
    },
    getState: () => update(),
    getHighlightCuts: () => highlights,
  };
}
