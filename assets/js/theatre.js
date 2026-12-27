import { drawBoard, loadBoard3D, COLORS, totals } from '../3d/board.js';
import { getLang, bi } from './i18n.js';
import { escHtml } from './shell.js';
import { replayTitle, replaySubtitle, replayContextLabel, formatLabel, endingLabel } from './naming.js';

function seatLabel(pid, zh = getLang() === 'zh') {
  const m = String(pid || '').trim().match(/^P(\d+)$/i);
  if (!m) return String(pid || '');
  const idx = Number(m[1]);
  const code = idx >= 0 && idx < 26 ? String.fromCharCode(65 + idx) : String(idx + 1);
  return zh ? `座位 ${code}` : `Seat ${code}`;
}

/**
 * Unpack a compact replay JSON into full frames compatible with
 * both 2D tactical canvas and 3D board views.
 */
export function unpackReplay(raw) {
  const width = raw.width;
  const height = raw.height;
  const cur = raw.init_cells.map(([t, owner, troops]) => [
    t,
    owner == null ? null : `P${owner}`,
    troops,
  ]);

  const frames = [];
  for (const df of raw.frames) {
    for (const [idx, t, owner, troops] of df.d || []) {
      cur[idx] = [t, owner == null ? null : `P${owner}`, troops];
    }
    const moves = (df.m || []).map(([pnum, from, to, send]) => ({
      player: `P${pnum}`,
      from,
      to,
      send: send === 'h' ? 'half' : 'all',
    }));
    const eliminated = (df.e || []).map((n) => `P${n}`);
    const locked_cells = (df.lk || []).map(([r, c, rem]) => ({ pos: [r, c], remaining: rem }));
    frames.push({
      tick: df.t,
      cells: cur.map((c) => [c[0], c[1], c[2]]),
      moves,
      eliminated,
      locked_cells,
    });
  }

  // Precompute troops & land series per player for crisp SVG sparklines
  const pIds = raw.players.map((p) => p.id);
  const troopSeries = Object.fromEntries(pIds.map((id) => [id, []]));
  const landSeries = Object.fromEntries(pIds.map((id) => [id, []]));
  let maxTroops = 10;
  const passableCells = raw.passable_cells
    || Math.max(1, raw.init_cells.reduce((acc, c) => acc + (c[0] !== 'o' ? 1 : 0), 0));
  let peakOwned = 0;
  let peakTick = 0;
  for (const fr of frames) {
    const tot = totals(fr);
    let frameOwned = 0;
    for (const id of pIds) {
      const entry = tot[id] || { army: 0, land: 0 };
      const armyVal = entry.army ?? entry.troops ?? 0;
      troopSeries[id].push(armyVal);
      landSeries[id].push(entry.land);
      frameOwned += entry.land;
      if (armyVal > maxTroops) maxTroops = armyVal;
    }
    if (frameOwned > peakOwned) {
      peakOwned = frameOwned;
      peakTick = fr.tick;
    }
  }
  const peakCoveragePct = Number.isFinite(raw.peak_coverage_pct)
    ? raw.peak_coverage_pct
    : Math.round((100 * peakOwned) / passableCells);
  const peakCoverageTick = Number.isFinite(raw.peak_coverage_tick)
    ? raw.peak_coverage_tick
    : peakTick;

  const game = {
    id: raw.id,
    width,
    height,
    players_map: raw.players_map || [],
    players: raw.players,
    frames,
    events: raw.events || [],
    mcp_ops: raw.mcp_ops || [],
    troopSeries,
    landSeries,
    maxTroops,
    passableCells,
    peakCoveragePct,
    peakCoverageTick,
    chapters: Array.isArray(raw.chapters) ? raw.chapters : [],
    raw,
  };
  return game;
}

/**
 * True Fog-of-War POV redaction for a single player seat (or teammate group).
 * Computes 8-way Chebyshev radius-1 vision on the rectangular grid across frame
 * history so explored cells become remembered ('f' + terrain) and unexplored
 * cells stay unknown ('u').
 */
export function buildPovFrames(game, povPlayerId) {
  const W = game.width;
  const H = game.height;
  const totalCells = W * H;
  const povPlayer = game.players.find((p) => p.id === povPlayerId);
  const team = povPlayer?.team;
  const teamIds = new Set(
    team
      ? game.players.filter((p) => p.team === team).map((p) => p.id)
      : [povPlayerId],
  );

  // Precompute 8-way Chebyshev radius-1 vision around each owned cell
  const vis1 = new Array(totalCells);
  for (let r = 0; r < H; r++) {
    const r1Lo = Math.max(0, r - 1);
    const r1Hi = Math.min(H - 1, r + 1);
    for (let c = 0; c < W; c++) {
      const idx = r * W + c;
      const c1Lo = Math.max(0, c - 1);
      const c1Hi = Math.min(W - 1, c + 1);
      const arr1 = [];
      for (let rr = r1Lo; rr <= r1Hi; rr++) {
        for (let cc = c1Lo; cc <= c1Hi; cc++) {
          arr1.push(rr * W + cc);
        }
      }
      vis1[idx] = arr1;
    }
  }

  const explored = new Uint8Array(totalCells);
  const rememberedTerrain = new Array(totalCells).fill('u');

  return game.frames.map((fr) => {
    const visible = new Uint8Array(totalCells);
    for (let i = 0; i < totalCells; i++) {
      const [, owner] = fr.cells[i];
      if (owner && teamIds.has(owner)) {
        for (const j of vis1[i]) visible[j] = 1;
      }
    }
    const redacted = new Array(totalCells);
    for (let i = 0; i < totalCells; i++) {
      const cell = fr.cells[i];
      if (visible[i]) {
        explored[i] = 1;
        rememberedTerrain[i] = cell[0];
        redacted[i] = cell;
      } else if (explored[i]) {
        const t = rememberedTerrain[i];
        // Only remember static terrain shape, hide live owner & troop count
        const memCode = t === 'u' ? 'u' : `f${t}`;
        redacted[i] = [memCode, null, 0];
      } else {
        redacted[i] = ['u', null, 0];
      }
    }
    const moves = fr.moves.filter((m) => {
      const a = m.from[0] * W + m.from[1];
      const b = m.to[0] * W + m.to[1];
      return visible[a] && visible[b];
    });
    return {
      ...fr,
      cells: redacted,
      moves,
      visibleMask: visible,
    };
  });
}

export function renderReplayThumbSnapshot(canvas, item) {
  if (!canvas || !item || !Array.isArray(item.thumb_cells) || !item.thumb_cells.length) return false;
  const cells = item.thumb_cells.map(([t, owner, troops]) => [
    t,
    owner == null ? null : `P${owner}`,
    troops,
  ]);
  const game = {
    width: item.width,
    height: item.height,
    players: item.players || [],
    raw: item,
  };
  drawBoard(canvas, game, { tick: item.thumb_tick || 0, cells, moves: [], eliminated: [], locked_cells: [] }, { thumb: true });
  canvas.dataset.thumbReady = '1';
  return true;
}

export function renderReplayThumb(canvas, raw) {
  if (!canvas || !raw) return;
  if (Array.isArray(raw.thumb_cells) && raw.thumb_cells.length) {
    renderReplayThumbSnapshot(canvas, raw);
    return;
  }
  const cur = raw.init_cells.map(([t, owner, troops]) => [
    t,
    owner == null ? null : `P${owner}`,
    troops,
  ]);
  const targetTick = Number.isFinite(raw.thumb_tick)
    ? raw.thumb_tick
    : (raw.frames[Math.min(raw.frames.length - 1, Math.floor(raw.frames.length * 0.65))]?.t ?? 0);
  let snapTick = 0;
  for (const df of raw.frames || []) {
    for (const [idx, t, owner, troops] of df.d || []) {
      cur[idx] = [t, owner == null ? null : `P${owner}`, troops];
    }
    snapTick = df.t;
    if (df.t >= targetTick) break;
  }
  const game = {
    width: raw.width,
    height: raw.height,
    players: raw.players || [],
    raw,
  };
  drawBoard(canvas, game, { tick: snapTick, cells: cur, moves: [], eliminated: [], locked_cells: [] }, { thumb: true });
  canvas.dataset.thumbReady = '1';
}

function canUseWebGL() {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl') || c.getContext('experimental-webgl');
    return Boolean(gl);
  } catch {
    return false;
  }
}

/**
 * Create a self-contained Interactive 2D/3D Match Theatre inside `rootEl`.
 */
export function createMatchTheatre(rootEl, options = {}) {
  const default3D = options.default3D !== false
    && window.innerWidth >= 768
    && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    && canUseWebGL();

  const state = {
    game: null,
    viewGame: null, // game with either omniscient or redacted POV frames
    pov: 'all',
    povCache: new Map(),
    mode: default3D ? '3d' : '2d',
    cameraMode: 'auto',
    frameIdx: 0,
    playing: false,
    speed: 2,
    userSetSpeed: false,
    chartMode: 'troops',
    timer: null,
    board3d: null,
    webglFailed: false,
    onReplayLoaded: options.onReplayLoaded || null,
    lastEventRenderKey: '',
    mountGen: 0,
    loadGen: 0,
  };

  function formatActor(actor, zh = getLang() === 'zh') {
    const raw = String(actor || '').trim();
    if (!raw) return '';
    const parts = raw.split('/');
    const seat = seatLabel(parts[0], zh);
    if (parts.length === 1 || (parts.length === 2 && parts[1] === 'root')) return seat;
    const sub = formatChildId(parts.slice(1).join('/'));
    return sub ? `${seat} · ${zh ? '子代理' : 'delegate'} ${sub}` : `${seat} · ${zh ? '子代理' : 'delegate'}`;
  }

  function formatChildId(childId) {
    const raw = String(childId || '').trim();
    if (!raw) return '';
    const parts = raw.split('/');
    const tail = parts[parts.length - 1] || raw;
    return tail.replace(/^P\d+[_-]?/i, '');
  }

  function formatOpSummary(summary, zh) {
    const clean = String(summary || '').replace(/->/g, '→');
    if (zh && clean === 'pass') return '等待';
    return clean;
  }

  function topologyLabel(topo, zh) {
    return zh ? '四向网格' : 'grid';
  }

  function formatEndReason(r, zh) {
    const en = String(r.end_reason_en || '');
    if (/capital capture/i.test(en)) return zh ? '首都攻克 · 歼灭决胜' : 'Capital capture · Elimination';
    if (/resignation/i.test(en)) return zh ? '对手认输 · 歼灭决胜' : 'Resignation · Elimination';
    if (/clock limit/i.test(en)) return zh ? '时限裁决（按领土与兵力）' : 'Time limit (territory & troops)';
    const fallback = endingLabel(r.end_reason, zh ? 'zh' : 'en');
    if (fallback) return fallback;
    return bi(en.replace(/\s*\(Last Standing\)/gi, ''), r.end_reason_zh || '');
  }

  rootEl.innerHTML = `
    <div class="theatre-shell">
      <div class="theatre-topbar">
        <div class="theatre-match-meta">
          <h3 data-th="title">Loading match…</h3>
          <p data-th="subtitle"></p>
        </div>
        <div class="theatre-controls-top">
          <div class="seg-group" data-th="modeGroup" role="group" aria-label="Render mode">
            <button type="button" class="seg-btn ${state.mode === '3d' ? 'is-active' : ''}" data-th-mode="3d">3D View</button>
            <button type="button" class="seg-btn ${state.mode === '2d' ? 'is-active' : ''}" data-th-mode="2d">2D Tactical</button>
          </div>
          <div class="seg-group" data-th="camGroup" role="group" aria-label="3D Camera">
            <button type="button" class="seg-btn is-active" data-th-cam="auto">Auto</button>
            <button type="button" class="seg-btn" data-th-cam="global">Global</button>
            <button type="button" class="seg-btn" data-th-cam="focus">Focus</button>
            <button type="button" class="seg-btn" data-th-cam="free">Free</button>
          </div>
          <select class="theatre-select" data-th="pov" aria-label="Fog of war perspective"></select>
        </div>
      </div>

      <div class="theatre-body">
        <div class="theatre-viewport-col">
          <div class="theatre-stage">
            <div class="theatre-hud-chip" data-th="hudChip">TICK 0 / 0</div>
            <div class="theatre-3d-host" data-th="host3d"></div>
            <div class="theatre-2d-wrap" data-th="wrap2d" style="display:none;">
              <canvas class="theatre-2d-canvas" data-th="canvas2d"></canvas>
            </div>
          </div>

          <div class="theatre-transport">
            <div class="theatre-chapters" data-th="chapters" hidden></div>
            <div class="transport-row">
              <button type="button" class="btn btn--brass btn--sm" data-th="playBtn">Play</button>
              <button type="button" class="btn btn--navy-ghost btn--sm" data-th="prevBtn" aria-label="Previous tick">◀</button>
              <button type="button" class="btn btn--navy-ghost btn--sm" data-th="nextBtn" aria-label="Next tick">▶</button>
              <div class="scrub-wrap">
                <div class="scrub-markers" data-th="scrubMarkers" aria-hidden="false"></div>
                <input type="range" class="transport-scrub" data-th="scrub" min="0" max="1" value="0" aria-label="Match timeline">
              </div>
              <div class="seg-group" data-th="speedGroup" role="group" aria-label="Playback speed">
                <button type="button" class="seg-btn" data-th-speed="1">1×</button>
                <button type="button" class="seg-btn is-active" data-th-speed="2">2×</button>
                <button type="button" class="seg-btn" data-th-speed="4">4×</button>
                <button type="button" class="seg-btn" data-th-speed="8">8×</button>
              </div>
            </div>
          </div>
        </div>

        <aside class="theatre-sidebar">
          <div class="scoreboard-list" data-th="scoreboard"></div>
          <div class="theatre-chart-box">
            <div class="theatre-chart-label">
              <span data-th="chartTitle">Troop Momentum</span>
              <div class="theatre-chart-switch" role="group" data-th="chartToggle" aria-label="Chart metric">
                <button type="button" class="theatre-mini-btn is-active" data-th-chart="troops" aria-pressed="true">Troops</button>
                <button type="button" class="theatre-mini-btn" data-th-chart="land" aria-pressed="false">Land %</button>
              </div>
              <span data-th="tickLabel" class="mono">t=0</span>
            </div>
            <svg data-th="chartSvg" viewBox="0 0 280 86" width="100%" height="86" aria-label="Troops over time"></svg>
          </div>
          <div class="theatre-events" data-th="events"></div>
          <div class="theatre-ops-log" data-th="opsLog"></div>
        </aside>
      </div>
    </div>
  `;

  const q = (name) => rootEl.querySelector(`[data-th="${name}"]`);
  const els = {
    title: q('title'),
    subtitle: q('subtitle'),
    modeGroup: q('modeGroup'),
    camGroup: q('camGroup'),
    speedGroup: q('speedGroup'),
    pov: q('pov'),
    hudChip: q('hudChip'),
    host3d: q('host3d'),
    wrap2d: q('wrap2d'),
    canvas2d: q('canvas2d'),
    chapters: q('chapters'),
    playBtn: q('playBtn'),
    prevBtn: q('prevBtn'),
    nextBtn: q('nextBtn'),
    scrub: q('scrub'),
    scrubMarkers: q('scrubMarkers'),
    scoreboard: q('scoreboard'),
    chartTitle: q('chartTitle'),
    chartToggle: q('chartToggle'),
    tickLabel: q('tickLabel'),
    chartSvg: q('chartSvg'),
    events: q('events'),
    opsLog: q('opsLog'),
  };

  function dispose3D() {
    if (state.board3d) {
      try { state.board3d.dispose(); } catch {}
      state.board3d = null;
    }
    els.host3d.innerHTML = '';
  }

  function stopPlayback() {
    state.playing = false;
    if (state.timer) {
      clearInterval(state.timer);
      state.timer = null;
    }
    updatePlayButton();
  }

  function updatePlayButton() {
    const zh = getLang() === 'zh';
    els.playBtn.textContent = state.playing
      ? (zh ? '暂停' : 'Pause')
      : (zh ? '播放' : 'Play');
  }

  function syncCameraLabels() {
    const zh = getLang() === 'zh';
    const map = {
      auto: zh ? '智能导播' : 'Auto',
      global: zh ? '全局' : 'Global',
      focus: zh ? '特写' : 'Focus',
      free: zh ? '自由' : 'Free',
    };
    rootEl.querySelectorAll('[data-th-cam]').forEach((b) => {
      const k = b.getAttribute('data-th-cam');
      b.textContent = map[k] || k;
      b.classList.toggle('is-active', k === state.cameraMode);
      b.setAttribute('aria-pressed', k === state.cameraMode ? 'true' : 'false');
      b.disabled = state.mode !== '3d';
    });
    rootEl.querySelectorAll('[data-th-mode]').forEach((b) => {
      const m = b.getAttribute('data-th-mode');
      b.classList.toggle('is-active', m === state.mode);
      b.setAttribute('aria-pressed', m === state.mode ? 'true' : 'false');
      if (m === '3d') b.textContent = zh ? '3D 视角' : '3D View';
      if (m === '2d') b.textContent = zh ? '2D 平面' : '2D Tactical';
    });
    rootEl.querySelectorAll('[data-th-speed]').forEach((b) => {
      const sp = Number(b.getAttribute('data-th-speed'));
      b.classList.toggle('is-active', sp === state.speed);
      b.setAttribute('aria-pressed', sp === state.speed ? 'true' : 'false');
    });
    els.modeGroup?.setAttribute('aria-label', zh ? '渲染模式' : 'Render mode');
    els.camGroup?.setAttribute('aria-label', zh ? '3D 视角模式' : '3D Camera');
    els.speedGroup?.setAttribute('aria-label', zh ? '回放倍速' : 'Playback speed');
    els.chartSvg?.setAttribute('aria-label', zh ? '兵力演进曲线' : 'Troops over time');
    els.prevBtn?.setAttribute('aria-label', zh ? '上一帧' : 'Previous tick');
    els.nextBtn?.setAttribute('aria-label', zh ? '下一帧' : 'Next tick');
    els.scrub?.setAttribute('aria-label', zh ? '对局时间轴' : 'Match timeline');
    els.pov?.setAttribute('aria-label', zh ? '战争迷雾视角' : 'Fog of war perspective');
    els.chartTitle.textContent = state.chartMode === 'land'
      ? (zh ? '领土覆盖' : 'Territory %')
      : (zh ? '兵力演进' : 'Troop Momentum');
    els.chartToggle?.setAttribute('aria-label', zh ? '曲线指标切换' : 'Chart metric');
    rootEl.querySelectorAll('[data-th-chart]').forEach((b) => {
      const cm = b.getAttribute('data-th-chart');
      const on = cm === state.chartMode;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.textContent = cm === 'land' ? (zh ? '领土%' : 'Land %') : (zh ? '兵力' : 'Troops');
    });
    updatePlayButton();
  }

  function populatePovSelect() {
    if (!state.game) return;
    const zh = getLang() === 'zh';
    const opts = [
      `<option value="all">${zh ? '上帝视角（全图）' : 'Omniscient (Full Map)'}</option>`,
      ...state.game.players.map((p) => {
        const seat = seatLabel(p.id, zh);
        const lbl = zh ? `${seat} 迷雾视角 · ${p.model}` : `${seat} Fog POV · ${p.model}`;
        return `<option value="${escHtml(p.id)}">${escHtml(lbl)}</option>`;
      }),
    ];
    els.pov.innerHTML = opts.join('');
    els.pov.value = state.pov;
  }

  function getActiveGame() {
    if (!state.game) return null;
    if (state.pov === 'all') return state.game;
    if (!state.povCache.has(state.pov)) {
      state.povCache.set(state.pov, {
        ...state.game,
        frames: buildPovFrames(state.game, state.pov),
      });
    }
    return state.povCache.get(state.pov);
  }

  function getPovTeamIds() {
    if (!state.game || state.pov === 'all') return null;
    const povPlayer = state.game.players.find((p) => p.id === state.pov);
    const team = povPlayer?.team;
    return new Set(
      team
        ? state.game.players.filter((p) => p.team === team).map((p) => p.id)
        : [state.pov],
    );
  }

  async function mountViewport() {
    const activeGame = getActiveGame();
    if (!activeGame) return;
    const gen = ++state.mountGen;
    const reqGame = state.game;
    state.viewGame = activeGame;

    if (state.mode === '3d' && !state.webglFailed) {
      els.wrap2d.style.display = 'none';
      els.host3d.style.display = 'block';
      dispose3D();
      try {
        const mod = await loadBoard3D();
        if (gen !== state.mountGen || state.game !== reqGame || state.mode !== '3d') return;
        state.board3d = mod.createBoard3D(els.host3d, {
          theme: 'light',
          island: true,
          showHud: false,
          labels: 'key',
          lang: getLang(),
          preserveDrawingBuffer: true,
        });
        state.board3d.setGame(activeGame);
        state.board3d.setCameraMode(state.cameraMode);
        state.board3d.renderFrame(activeGame.frames[state.frameIdx], state.frameIdx, { instant: true });
        return;
      } catch (err) {
        if (gen !== state.mountGen || state.game !== reqGame) return;
        console.warn('[GeneralsArena] 3D view unavailable, falling back to 2D:', err);
        state.webglFailed = true;
        state.mode = '2d';
        dispose3D();
        syncCameraLabels();
      }
    }

    if (gen !== state.mountGen || state.game !== reqGame) return;
    // 2D Tactical Canvas
    dispose3D();
    els.host3d.style.display = 'none';
    els.wrap2d.style.display = 'flex';
    drawBoard(els.canvas2d, activeGame, activeGame.frames[state.frameIdx], {});
  }

  function renderSidebar(idx) {
    const g = state.game;
    if (!g) return;
    const fr = g.frames[idx];
    const activeFr = (state.viewGame || g).frames[idx] || fr;
    const tot = totals(activeFr);
    const povTeamIds = getPovTeamIds();
    const elimSet = new Set(fr.eliminated || []);
    const zh = getLang() === 'zh';

    const ctxLbl = replayContextLabel(g.raw);
    const fmtLbl = formatLabel(g.raw.format);
    const ownedNow = povTeamIds
      ? [...povTeamIds].reduce((acc, pid) => acc + (tot[pid]?.land || 0), 0)
      : g.players.reduce((acc, p) => acc + (tot[p.id]?.land || 0), 0);
    const covNowPct = Math.round((100 * ownedNow) / Math.max(1, g.passableCells));
    if (state.pov !== 'all') {
      els.hudChip.textContent = zh
        ? `t ${fr.tick}/${g.raw.total_ticks} · ${seatLabel(state.pov, true)} ${covNowPct}%`
        : `t ${fr.tick}/${g.raw.total_ticks} · ${seatLabel(state.pov, false)} ${covNowPct}%`;
    } else {
      els.hudChip.textContent = zh
        ? `${ctxLbl} · t ${fr.tick}/${g.raw.total_ticks} · ${covNowPct}%（峰值 ${g.peakCoveragePct}%）`
        : `${ctxLbl} · t ${fr.tick}/${g.raw.total_ticks} · ${covNowPct}% (Peak ${g.peakCoveragePct}%)`;
    }
    els.tickLabel.textContent = `t=${fr.tick}`;
    els.scrub.value = String(idx);
    syncChapterActive(fr.tick);

    els.scoreboard.innerHTML = g.players.map((p) => {
      const s = tot[p.id] || { army: 0, land: 0 };
      const armyVal = s.army ?? s.troops ?? 0;
      const isElim = elimSet.has(p.id);
      const isHiddenOpp = povTeamIds && !povTeamIds.has(p.id);
      const col = COLORS[p.id] || p.color || '#1d5c63';
      let valLine1 = `${armyVal} ${zh ? '兵' : 'tr'}`;
      let valLine2 = `${s.land} ${zh ? '格' : 'tiles'}`;
      if (isHiddenOpp) {
        if (isElim) {
          valLine1 = `0 ${zh ? '兵' : 'tr'}`;
          valLine2 = zh ? '已出局' : 'OUT';
        } else if (s.land > 0) {
          valLine1 = `${armyVal}+ ${zh ? '兵' : 'tr'}`;
          valLine2 = `${s.land} ${zh ? '可见' : 'vis'}`;
        } else {
          valLine1 = `? ${zh ? '兵' : 'tr'}`;
          valLine2 = zh ? '迷雾隐藏' : 'Fogged';
        }
      }
      return `
        <div class="score-row ${isElim ? 'is-dead' : ''}">
          <span class="score-dot" style="background:${escHtml(col)}"></span>
          <div style="min-width:0">
            <div class="score-name">${escHtml(p.model)} ${state.pov === 'all' && p.rank === 1 ? '★' : ''}</div>
            <div style="font-size:0.68rem;color:var(--stage-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escHtml(seatLabel(p.id, zh))} · ${escHtml(p.harness)}${p.team ? ` · ${escHtml(p.team)}` : ''}</div>
          </div>
          <div class="score-nums" style="text-align:right">
            <div>${valLine1}</div>
            <div style="color:var(--stage-muted);font-weight:500">${valLine2}</div>
          </div>
        </div>
      `;
    }).join('');

    // In Fog POV, re-render troop line clipped to current frame so future troops never leak
    if (state.pov !== 'all') {
      renderChartStatic();
    } else {
      const cursor = els.chartSvg.querySelector('[data-chart-cursor]');
      if (cursor && g.frames.length > 1) {
        const x = (idx / (g.frames.length - 1)) * 276 + 2;
        cursor.setAttribute('x1', x.toFixed(1));
        cursor.setAttribute('x2', x.toFixed(1));
      }
    }

    // Highlight MCP ops near current tick
    const tick = fr.tick;
    const visibleOps = povTeamIds
      ? g.mcp_ops.filter((o) => povTeamIds.has(String(o.actor || '').split('/')[0]))
      : g.mcp_ops;
    const recent = visibleOps.filter((o) => o.tick <= tick).slice(-8).reverse();
    if (!recent.length) {
      els.opsLog.innerHTML = `<div class="ops-line">${povTeamIds ? (zh ? '该视角当前暂无可见操作…' : 'No actions for this POV yet…') : (zh ? '等待本局操作流…' : 'Waiting for agent actions…')}</div>`;
    } else {
      els.opsLog.innerHTML = recent.map((o, i) => {
        const isRej = o.state === 'rejected';
        const actorLbl = formatActor(o.actor, zh);
        const sumLbl = formatOpSummary(o.summary, zh);
        return `
        <div class="ops-line" style="${i === 0 ? 'color:#fffefa;' : ''}${isRej ? 'color:#ef9a7e;' : ''}">
          <strong>t${o.tick}</strong> ${escHtml(actorLbl)} ${isRej ? (zh ? '被拒动作 · ' : 'Rejected move · ') : ''}${escHtml(sumLbl)}
        </div>
      `;
      }).join('');
    }
    renderEvents(false);
  }

  function renderChartStatic() {
    const g = state.game;
    if (!g) return;
    const W = 280;
    const H = 86;
    const n = Math.max(2, g.frames.length);
    const povTeamIds = getPovTeamIds();
    const plottedPlayers = povTeamIds
      ? g.players.filter((p) => povTeamIds.has(p.id))
      : g.players;
    const maxIdx = povTeamIds ? Math.min(g.frames.length - 1, state.frameIdx) : g.frames.length - 1;
    const isLand = state.chartMode === 'land';
    let maxT = 10;
    if (isLand) {
      maxT = 10;
      for (const p of plottedPlayers) {
        const arr = g.landSeries[p.id] || [];
        for (let i = 0; i <= maxIdx && i < arr.length; i++) {
          const v = (100 * arr[i]) / Math.max(1, g.passableCells);
          if (v > maxT) maxT = v;
        }
      }
      maxT = Math.min(100, Math.max(15, Math.ceil(maxT / 10) * 10));
    } else if (povTeamIds) {
      for (const p of plottedPlayers) {
        const arr = g.troopSeries[p.id] || [];
        for (let i = 0; i <= maxIdx && i < arr.length; i++) {
          const v = arr[i];
          if (v > maxT) maxT = v;
        }
      }
    } else {
      maxT = Math.max(10, g.maxTroops);
    }

    const lines = plottedPlayers.map((p) => {
      const rawArr = isLand ? (g.landSeries[p.id] || []) : (g.troopSeries[p.id] || []);
      const scale = isLand ? (100 / Math.max(1, g.passableCells)) : 1;
      const endIdx = Math.min(rawArr.length - 1, maxIdx);
      const step = Math.max(1, Math.floor((endIdx + 1) / 90));
      const pts = [];
      for (let i = 0; i <= endIdx; i += step) {
        const x = 2 + (i / (n - 1)) * (W - 4);
        const y = H - 6 - ((rawArr[i] * scale) / maxT) * (H - 12);
        pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
      }
      if (endIdx >= 0) {
        const x = 2 + (endIdx / (n - 1)) * (W - 4);
        const y = H - 6 - ((rawArr[endIdx] * scale) / maxT) * (H - 12);
        pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
      }
      const col = COLORS[p.id] || p.color || '#ebc785';
      return `<polyline fill="none" stroke="${escHtml(col)}" stroke-width="1.9" stroke-linejoin="round" points="${pts.join(' ')}" />`;
    }).join('');

    const curX = g.frames.length > 1 ? ((state.frameIdx / (g.frames.length - 1)) * 276 + 2).toFixed(1) : '2';
    els.chartSvg.innerHTML = `
      <line x1="2" y1="${H - 6}" x2="${W - 2}" y2="${H - 6}" stroke="rgba(255,255,255,0.14)" stroke-width="1" />
      ${lines}
      <line data-chart-cursor x1="${curX}" y1="4" x2="${curX}" y2="${H - 4}" stroke="#ebc785" stroke-width="1.5" stroke-dasharray="3 2" />
    `;
  }

  function chapterLabel(id, zh) {
    if (id === 'opening') return zh ? '开局' : 'Opening';
    if (id === 'expansion') return zh ? '全局扩张' : 'Expansion';
    if (id === 'climax') return zh ? '决战高潮' : 'Climax';
    if (id === 'finish') return zh ? '终局' : 'Finish';
    return id;
  }

  function syncChapterActive(curTick) {
    if (!els.chapters || els.chapters.hidden || !state.game?.chapters?.length) return;
    const chs = state.game.chapters;
    let activeId = chs[0].id;
    for (const c of chs) {
      if (curTick >= c.tick) activeId = c.id;
    }
    els.chapters.querySelectorAll('[data-ch-id]').forEach((btn) => {
      const on = btn.getAttribute('data-ch-id') === activeId;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function renderChapters() {
    const g = state.game;
    if (!els.chapters) return;
    if (!g || !g.chapters?.length || state.pov !== 'all') {
      els.chapters.hidden = true;
      els.chapters.innerHTML = '';
      return;
    }
    const zh = getLang() === 'zh';
    els.chapters.hidden = false;
    els.chapters.innerHTML = `
      <span class="theatre-chapters__lbl">${zh ? '战局阶段' : 'Chapters'}</span>
      <div class="theatre-chapters__pills">
        ${g.chapters.map((c) => `
          <button type="button" class="chapter-pill" data-ch-id="${escHtml(c.id)}" data-ch-tick="${c.tick}" aria-pressed="false">
            <span>${escHtml(chapterLabel(c.id, zh))}</span>
            <span class="mono">t${c.tick}</span>
          </button>
        `).join('')}
      </div>
    `;
    els.chapters.querySelectorAll('[data-ch-tick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        stopPlayback();
        const targetTick = Number(btn.getAttribute('data-ch-tick'));
        const idx = g.frames.findIndex((f) => f.tick >= targetTick);
        seekTo(idx >= 0 ? idx : g.frames.length - 1, true);
      });
    });
    syncChapterActive(g.frames[state.frameIdx]?.tick ?? 0);
  }

  function isCapitalCapture(g, ev) {
    if (!g || !ev) return false;
    if (ev.terrain === 'h') return true;
    if (!Array.isArray(ev.position) || ev.position.length < 2) return false;
    const [r, c] = ev.position;
    const matchesHq = (g.players || []).some(
      (p) => Array.isArray(p.hq) && p.hq[0] === r && p.hq[1] === c,
    );
    if (!matchesHq) return false;
    const posIdx = r * g.width + c;
    const evIdx = g.frames.findIndex((f) => f.tick >= ev.tick);
    if (evIdx > 0) {
      return g.frames[evIdx - 1]?.cells?.[posIdx]?.[0] === 'h';
    }
    return g.raw?.init_cells?.[posIdx]?.[0] === 'h';
  }

  function formatEventLabel(ev, zh) {
    const terrainNames = {
      h: zh ? '首都' : 'Capital',
      c: zh ? '城市' : 'City',
      p: zh ? '平原' : 'Plain',
      o: zh ? '山地' : 'Mountain',
    };
    const pos = Array.isArray(ev.position) ? `(${ev.position[0]},${ev.position[1]})` : '';
    switch (ev.kind) {
      case 'capture': {
        const capCode = isCapitalCapture(state.game, ev) ? 'h' : ev.terrain;
        const tn = terrainNames[capCode] || (zh ? '据点' : 'tile');
        const who = seatLabel(ev.owner || ev.player_id || '', zh) || '?';
        return zh ? `${who} 占领${tn}${pos ? ` ${pos}` : ''}` : `${who} takes ${tn}${pos ? ` ${pos}` : ''}`;
      }
      case 'eliminated':
        {
          const who = seatLabel(ev.player_id || '', zh) || '?';
          const by = ev.conqueror ? seatLabel(ev.conqueror, zh) : '';
          return zh
            ? `${who} 出局${by ? `（${by} 击破）` : ''}`
            : `${who} KO${by ? ` by ${by}` : ''}`;
        }
      case 'child_spawned':
        {
          const who = seatLabel(ev.player_id || '', zh) || '?';
          const cid = formatChildId(ev.child_id);
          return zh
            ? `${who} 派生子代理${cid ? ` ${cid}` : ''}`
            : `${who} spawns delegate${cid ? ` ${cid}` : ''}`;
        }
      case 'child_terminated':
        {
          const who = seatLabel(ev.player_id || '', zh) || '?';
          const cid = formatChildId(ev.child_id);
          return zh
            ? `${who} 回收子代理${cid ? ` ${cid}` : ''}`
            : `${who} stops delegate${cid ? ` ${cid}` : ''}`;
        }
      default:
        return bi(ev.label_en || ev.label || ev.kind || 'event', ev.label_zh || ev.label || ev.kind || '事件');
    }
  }

  function filterVisibleEvents(g) {
    const all = g.events || [];
    if (state.pov === 'all') return all;
    const povTeamIds = getPovTeamIds();
    if (!povTeamIds) return all;
    const curTick = g.frames[state.frameIdx]?.tick ?? 0;
    const povFrames = (state.viewGame || g).frames;
    return all.filter((ev) => {
      if (ev.tick > curTick) return false;
      if (ev.kind === 'child_spawned' || ev.kind === 'child_terminated') {
        return povTeamIds.has(ev.player_id);
      }
      if (ev.kind === 'eliminated') {
        return true;
      }
      const actor = ev.owner || ev.player_id;
      if (actor && povTeamIds.has(actor)) return true;
      if (Array.isArray(ev.position) && ev.position.length >= 2) {
        const posIdx = ev.position[0] * g.width + ev.position[1];
        let evIdx = povFrames.findIndex((f) => f.tick >= ev.tick);
        if (evIdx < 0) evIdx = povFrames.length - 1;
        return povFrames[evIdx]?.visibleMask?.[posIdx] === 1;
      }
      return false;
    });
  }

  function renderEvents(force = false) {
    const g = state.game;
    if (!g) return;
    const zh = getLang() === 'zh';
    const evs = filterVisibleEvents(g);
    const renderKey = `${g.id}:${state.pov}:${zh ? 'zh' : 'en'}:${evs.length}:${evs.length ? evs[evs.length - 1].tick : -1}`;
    if (!force && renderKey === state.lastEventRenderKey) return;
    state.lastEventRenderKey = renderKey;
    if (!evs.length) {
      els.events.innerHTML = `<span class="mono" style="font-size:0.70rem;color:var(--stage-muted)">${state.pov !== 'all' ? (zh ? '该视角截至当前时刻暂无可见关键事件' : 'No visible key events for this POV up to current tick') : (zh ? '拖动下方进度条逐帧回放' : 'Scrub timeline to inspect every tick')}</span>`;
      if (els.scrubMarkers) els.scrubMarkers.innerHTML = '';
      return;
    }
    els.events.innerHTML = evs.map((ev) => {
      const lbl = formatEventLabel(ev, zh);
      return `<button type="button" class="event-chip" data-ev-tick="${ev.tick}">t${ev.tick} · ${escHtml(lbl)}</button>`;
    }).join('');
    if (els.scrubMarkers) {
      const totalFrames = Math.max(1, g.frames.length - 1);
      const seenPct = new Set();
      const diamonds = [];
      for (const ev of evs) {
        const fIdx = g.frames.findIndex((f) => f.tick >= ev.tick);
        const clampedIdx = fIdx >= 0 ? fIdx : totalFrames;
        const pct = (clampedIdx / totalFrames) * 100;
        const bucket = Math.round(pct * 2);
        if (seenPct.has(bucket) && ev.kind !== 'eliminated') continue;
        seenPct.add(bucket);
        const lbl = formatEventLabel(ev, zh);
        const kindCls = ev.kind === 'eliminated'
          ? 'scrub-diamond--elim'
          : (ev.kind === 'child_spawned' ? 'scrub-diamond--spawn' : '');
        diamonds.push(
          `<button type="button" class="scrub-diamond ${kindCls}" style="left:${pct.toFixed(2)}%" data-ev-tick="${ev.tick}" title="t${ev.tick} · ${escHtml(lbl)}" aria-label="t${ev.tick} ${escHtml(lbl)}"></button>`,
        );
      }
      els.scrubMarkers.innerHTML = diamonds.join('');
    }
    const bindSeek = (root) => {
      root?.querySelectorAll('[data-ev-tick]').forEach((btn) => {
        btn.addEventListener('click', () => {
          stopPlayback();
          const targetTick = Number(btn.getAttribute('data-ev-tick'));
          const idx = g.frames.findIndex((f) => f.tick >= targetTick);
          seekTo(idx >= 0 ? idx : g.frames.length - 1);
        });
      });
    };
    bindSeek(els.events);
    bindSeek(els.scrubMarkers);
  }

  function seekTo(idx, instant = false) {
    if (!state.viewGame) return;
    const clamped = Math.max(0, Math.min(state.viewGame.frames.length - 1, idx));
    state.frameIdx = clamped;
    const fr = state.viewGame.frames[clamped];
    if (state.mode === '3d' && state.board3d) {
      state.board3d.renderFrame(fr, clamped, { instant });
    } else {
      drawBoard(els.canvas2d, state.viewGame, fr, {});
    }
    renderSidebar(clamped);
  }

  function startPlayback() {
    if (!state.viewGame) return;
    stopPlayback();
    if (state.frameIdx >= state.viewGame.frames.length - 1) {
      seekTo(0, true);
    }
    state.playing = true;
    updatePlayButton();
    const isLong = (state.game?.raw?.total_ticks || 0) >= 800;
    const stride = isLong ? (state.speed >= 8 ? 4 : (state.speed >= 4 ? 2 : 1)) : 1;
    const ms = Math.max(65, Math.round((420 * stride) / Math.max(1, state.speed * (isLong && stride > 1 ? 1.5 : 1))));
    state.timer = setInterval(() => {
      if (!state.viewGame) return stopPlayback();
      if (state.frameIdx >= state.viewGame.frames.length - 1) {
        stopPlayback();
        return;
      }
      const nextIdx = Math.min(state.viewGame.frames.length - 1, state.frameIdx + stride);
      seekTo(nextIdx, false);
    }, ms);
  }

  function updateMatchText() {
    if (!state.game) return;
    const r = state.game.raw;
    const zh = getLang() === 'zh';
    els.title.textContent = replayTitle(r);
    const fmtLbl = formatLabel(r.format);
    const topoLbl = topologyLabel(r.cell_topology, zh);
    if (state.pov !== 'all') {
      els.subtitle.textContent = zh
        ? `${fmtLbl} · ${r.width}×${r.height} ${topoLbl} · ${seatLabel(state.pov, true)} 迷雾视角（隐藏终局结果）`
        : `${fmtLbl} · ${r.width}×${r.height} ${topoLbl} · ${seatLabel(state.pov, false)} Fog POV (outcome hidden)`;
    } else {
      els.subtitle.textContent = `${replaySubtitle(r)} · ${formatEndReason(r, zh)}`;
    }
  }

  async function loadReplay(raw) {
    const gen = ++state.loadGen;
    stopPlayback();
    state.game = unpackReplay(raw);
    state.pov = 'all';
    state.povCache.clear();
    state.lastEventRenderKey = '';
    if (!state.userSetSpeed) {
      state.speed = (raw.total_ticks || 0) >= 800 ? 4 : 2;
    }
    const expChapter = state.game.chapters.find((c) => c.id === 'expansion');
    let startIdx = Math.min(state.game.frames.length - 1, Math.max(0, Math.floor(state.game.frames.length * 0.22)));
    if (expChapter) {
      const ci = state.game.frames.findIndex((f) => f.tick >= expChapter.tick);
      if (ci >= 0) startIdx = ci;
    }
    state.frameIdx = startIdx;
    els.scrub.max = String(Math.max(0, state.game.frames.length - 1));
    updateMatchText();
    populatePovSelect();
    syncCameraLabels();
    renderChapters();
    renderChartStatic();
    await mountViewport();
    if (gen !== state.loadGen) return;
    renderEvents(true);
    renderSidebar(state.frameIdx);
    if (state.onReplayLoaded) state.onReplayLoaded(raw);
  }

  // Event bindings
  rootEl.querySelectorAll('[data-th-mode]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const next = btn.getAttribute('data-th-mode');
      if (next === state.mode) return;
      state.mode = next;
      if (next === '3d') state.webglFailed = false;
      syncCameraLabels();
      await mountViewport();
    });
  });

  rootEl.querySelectorAll('[data-th-cam]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.cameraMode = btn.getAttribute('data-th-cam');
      syncCameraLabels();
      if (state.board3d) state.board3d.setCameraMode(state.cameraMode);
    });
  });

  els.pov.addEventListener('change', async () => {
    state.pov = els.pov.value;
    await mountViewport();
    updateMatchText();
    renderChapters();
    renderChartStatic();
    renderEvents(true);
    renderSidebar(state.frameIdx);
  });

  els.playBtn.addEventListener('click', () => {
    if (state.playing) stopPlayback();
    else startPlayback();
  });
  els.prevBtn.addEventListener('click', () => { stopPlayback(); seekTo(state.frameIdx - 1, true); });
  els.nextBtn.addEventListener('click', () => { stopPlayback(); seekTo(state.frameIdx + 1, true); });
  els.scrub.addEventListener('input', () => {
    stopPlayback();
    seekTo(Number(els.scrub.value), true);
  });
  rootEl.querySelectorAll('[data-th-speed]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.userSetSpeed = true;
      state.speed = Number(btn.getAttribute('data-th-speed'));
      rootEl.querySelectorAll('[data-th-speed]').forEach((b) => {
        b.classList.toggle('is-active', b === btn);
        b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
      });
      if (state.playing) startPlayback();
    });
  });

  rootEl.querySelectorAll('[data-th-chart]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.getAttribute('data-th-chart');
      if (next === state.chartMode) return;
      state.chartMode = next;
      syncCameraLabels();
      renderChartStatic();
    });
  });

  const onLang = () => {
    updateMatchText();
    populatePovSelect();
    syncCameraLabels();
    renderChapters();
    renderEvents(true);
    renderSidebar(state.frameIdx);
    if (state.mode === '3d' && state.board3d) {
      mountViewport();
    }
  };
  window.addEventListener('ga:langchange', onLang);
  window.addEventListener('pagehide', dispose3D);
  const onPageShow = (ev) => {
    if (ev.persisted && state.game && state.mode === '3d' && !state.board3d) {
      mountViewport();
    }
  };
  window.addEventListener('pageshow', onPageShow);

  syncCameraLabels();

  return {
    loadReplay,
    seekTo,
    setMode: async (m) => { state.mode = m; syncCameraLabels(); await mountViewport(); },
    dispose: () => {
      stopPlayback();
      dispose3D();
      window.removeEventListener('ga:langchange', onLang);
      window.removeEventListener('pagehide', dispose3D);
      window.removeEventListener('pageshow', onPageShow);
    },
    getState: () => ({ mode: state.mode, frameIdx: state.frameIdx, has3D: Boolean(state.board3d) }),
  };
}
