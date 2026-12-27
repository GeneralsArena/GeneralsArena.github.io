import { initShell, fetchJSON, escHtml, fmtNum, trapDialogFocus, buildPageUrl } from './shell.js';
import { getLang, t, bi, syncLinks } from './i18n.js';
import { createMatchTheatre, renderReplayThumb, renderReplayThumbSnapshot } from './theatre.js';
import {
  resolveModelId,
  modelHubUrl,
  renderTrajectoryChart,
  renderBumpChart,
  renderServingContrastSvg,
  renderHarnessDumbbellSvg,
  renderFfaScatterSvg,
  renderExternalMatrix,
} from './charts.js';
import {
  CURATED_SAMPLE_CODES,
  seasonSlug,
  seasonName,
  seasonShort,
  sanitizePublicCopy,
  replayTitle,
  replaySubtitle,
  replayBadge,
  endingLabel,
  formatLabel,
  traceLabel,
} from './naming.js';
import { GROUND } from '../3d/board.js';

const HOME_SECTIONS = [
  { id: 'rules', en: 'Rules', zh: '规则' },
  { id: 'championship', en: 'Champ', zh: '旗舰赛' },
  { id: 'theatre', en: 'Theatre', zh: '回放剧场' },
  { id: 'axes', en: 'Axes', zh: '协议维度' },
  { id: 'effects', en: 'Effects', zh: '对照效应' },
  { id: 'findings', en: 'Findings', zh: '核心发现' },
  { id: 'tech', en: 'Tech', zh: '技术细节' },
];

const CORE_TERRAINS = [
  { code: 'h', steps: ['produce', 'resolve'], color: GROUND.h, glyph: '♛', name_en: 'Capital (HQ)', name_zh: '首都（主基地）', stat_en: '+1 / 10t', stat_zh: '+1 / 10t', desc_en: 'Player stronghold. Capture converts it into a City, eliminates its owner, and transfers remaining land at half troops.', desc_zh: '玩家核心据点。被攻克后转为普通城市、原主出局，剩余领土以半数兵力移交胜者。' },
  { code: 'c', steps: ['produce', 'resolve'], color: GROUND.c, glyph: '♜', name_en: 'City', name_zh: '城市', stat_en: '40–50 · +1 / 10t', stat_zh: '40–50 守军 · +1/10t', desc_en: 'Neutral cities hold 40–50 guards. Once captured, they produce +1 troop every 10 ticks.', desc_zh: '初始由 40–50 中立守军驻守，占领后每 10 tick 产出 1 兵力。' },
  { code: 'p', steps: ['produce', 'move'], color: GROUND.p, glyph: '▪', name_en: 'Plain', name_zh: '平原领土', stat_en: '+1 / 25t', stat_zh: '+1 / 25t', desc_en: 'Traversable tile producing +1 troop every 25 ticks while expanding Fog-of-War vision.', desc_zh: '标准可通行领土，每 25 tick 产出 1 兵力并扩展视野。' },
  { code: 'o', steps: ['move'], color: GROUND.o, glyph: '▲', name_en: 'Mountain', name_zh: '不可通行山地', stat_en: 'Impassable', stat_zh: '不可通行', desc_en: 'Permanent impassable obstacle that shapes choke points and asymmetric lanes.', desc_zh: '永久不可通行障碍，用于塑造隘口与非对称通道。' },
  { code: 'u', steps: ['observe'], color: GROUND.u, glyph: '?', name_en: 'Fog (Unknown)', name_zh: '战争迷雾（未知）', stat_en: 'Hidden', stat_zh: '未探索', desc_en: 'Outside radius-1 vision of owned cells and their 8 neighbors. Terrain, owner, and troops are hidden.', desc_zh: '位于己方领土及周围 8 邻格视野之外，隐藏地形、归属与兵力。' },
  { code: 'f*', steps: ['observe'], color: '#586e7d', glyph: '◌', name_en: 'Fog (Memory)', name_zh: '战争迷雾（记忆）', stat_en: 'Stale terrain', stat_zh: '历史地形', desc_en: 'Previously scouted tile now out of sight; shows last-seen terrain while hiding live troops.', desc_zh: '曾侦察但脱离视野的地块，仅保留历史地形并隐藏实时兵力。' },
];

const AXIS_ACCENTS = {
  timing: '#1d5c63',
  format: '#a14c30',
  scale: '#2b5f8c',
  modality: '#5b568e',
  organization: '#3e7356',
};

async function boot() {
  initShell('overview', HOME_SECTIONS);
  initHeroVideo();
  initTerrainAtlas();
  initCombatSandbox();

  const [manifest, records, research, mcp] = await Promise.all([
    fetchJSON('assets/data/manifest.json'),
    fetchJSON('assets/data/records.json'),
    fetchJSON('assets/data/research.json'),
    fetchJSON('assets/data/mcp_spec.json'),
  ]);

  const params = new URLSearchParams(window.location.search);
  // Initialize non-blocking bands immediately while theatre boots concurrently
  const bumpCtl = initContrastEffects(research, records);
  const theatrePromise = initFlagshipTheatre(manifest, params);
  let theatreCtl = null;
  const champCtl = initChampionshipBook(manifest, records, research, {
    onWatchReplay: (replayId) => {
      theatrePromise.then((ctl) => ctl?.selectReplay(replayId, true));
    },
    onPinnedModelChange: (modelName) => {
      bumpCtl.setPinnedModel(modelName);
    },
  }, params);
  initContrastSamples(manifest, {
    onWatchReplay: (replayId) => {
      theatrePromise.then((ctl) => ctl?.selectReplay(replayId, true));
    },
    onHighlightAxis: (axis) => {
      bumpCtl.setHighlightedAxis(axis, true);
    },
  });
  initTechnicalDetails(mcp);
  syncLinks();
  theatreCtl = await theatrePromise;

  if (!window.location.hash) {
    if (theatreCtl?.hasDeepLink && !champCtl?.hasDeepLink) {
      document.getElementById('theatre')?.scrollIntoView({ behavior: 'auto', block: 'start' });
    } else if (champCtl?.hasDeepLink) {
      document.getElementById('championship')?.scrollIntoView({ behavior: 'auto', block: 'start' });
    } else if (theatreCtl?.hasDeepLink) {
      document.getElementById('theatre')?.scrollIntoView({ behavior: 'auto', block: 'start' });
    }
  } else if (window.location.hash === '#samples') {
    const axesEl = document.getElementById('axes');
    if (axesEl) {
      const top = axesEl.getBoundingClientRect().top + window.scrollY - 68;
      window.scrollTo({ top: Math.max(0, top), behavior: 'instant' });
      if (window.history?.replaceState) {
        const u = new URL(window.location.href);
        u.hash = '#axes';
        window.history.replaceState({}, '', u.toString());
      }
    }
  }

  window.addEventListener('popstate', () => {
    const next = new URLSearchParams(window.location.search);
    champCtl?.syncFromParams?.(next);
    theatreCtl?.syncFromParams?.(next);
  });
}

/* ---------- Band 0: Hero Video Controls ---------- */
function initHeroVideo() {
  const video = document.getElementById('ga-hero-video');
  const toggleBtn = document.getElementById('ga-hero-play');
  if (!video || !toggleBtn) return;

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) {
    video.pause();
  }

  const ICON_PLAY = '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><polygon points="4,2.5 13.5,8 4,13.5"/></svg>';
  const ICON_PAUSE = '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><rect x="3.5" y="2.5" width="3.2" height="11" rx="0.8"/><rect x="9.3" y="2.5" width="3.2" height="11" rx="0.8"/></svg>';

  function syncLabels() {
    const playLbl = video.paused ? t('hero.play') : t('hero.pause');
    toggleBtn.innerHTML = video.paused ? ICON_PLAY : ICON_PAUSE;
    toggleBtn.setAttribute('aria-label', playLbl);
    toggleBtn.setAttribute('title', playLbl);
    toggleBtn.setAttribute('aria-pressed', video.paused ? 'false' : 'true');
  }

  toggleBtn.addEventListener('click', () => {
    if (video.paused) {
      video.play().catch(() => {});
    } else {
      video.pause();
    }
    syncLabels();
  });

  video.addEventListener('play', syncLabels);
  video.addEventListener('pause', syncLabels);
  window.addEventListener('ga:langchange', syncLabels);
  syncLabels();
}

/* ---------- Band 1: Terrain Atlas & Multi-Way Combat ---------- */
function setRulesLoopSteps(steps) {
  const loopEl = document.getElementById('ga-rules-loop');
  if (!loopEl) return;
  const set = new Set(steps || []);
  loopEl.querySelectorAll('[data-loop-step]').forEach((el) => {
    el.classList.toggle('is-lit', set.has(el.getAttribute('data-loop-step')));
  });
}

function initTerrainAtlas() {
  const grid = document.getElementById('ga-terrain-grid');
  const detail = document.getElementById('ga-terrain-detail');
  if (!grid || !detail) return;

  let pinnedIdx = 0;

  function renderDetail(item) {
    if (!item) return;
    detail.innerHTML = `<strong>${escHtml(bi(item.name_en, item.name_zh))}</strong> <span class="mono" style="color:var(--teal);font-size:0.78rem">[${escHtml(bi(item.stat_en, item.stat_zh))}]</span> — ${escHtml(bi(item.desc_en, item.desc_zh))}`;
  }

  function render() {
    const items = CORE_TERRAINS;
    if (pinnedIdx >= items.length) pinnedIdx = 0;
    grid.innerHTML = items.map((it, idx) => `
      <div class="terrain-card ${idx === pinnedIdx ? 'is-active' : ''}" data-t-idx="${idx}" tabindex="0" role="button">
        <span class="terrain-swatch" style="background:${it.color}">${it.glyph}</span>
        <span class="terrain-meta">
          <span class="terrain-name">${escHtml(bi(it.name_en, it.name_zh))}</span>
          <span class="terrain-stat">${escHtml(bi(it.stat_en, it.stat_zh))}</span>
        </span>
      </div>
    `).join('');

    const cards = [...grid.querySelectorAll('[data-t-idx]')];
    function highlight(idx) {
      cards.forEach((c, i) => c.classList.toggle('is-active', i === idx));
      renderDetail(items[idx]);
      setRulesLoopSteps(items[idx]?.steps || ['produce']);
    }
    cards.forEach((card) => {
      const idx = Number(card.getAttribute('data-t-idx'));
      card.addEventListener('mouseenter', () => highlight(idx));
      card.addEventListener('focus', () => highlight(idx));
      card.addEventListener('mouseleave', () => highlight(pinnedIdx));
      card.addEventListener('blur', () => highlight(pinnedIdx));
      card.addEventListener('click', () => { pinnedIdx = idx; highlight(idx); });
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pinnedIdx = idx; highlight(idx); }
        else if (e.key === 'Escape') { highlight(pinnedIdx); }
      });
    });
    highlight(pinnedIdx);
  }

  render();
  window.addEventListener('ga:langchange', render);
}

function initCombatSandbox() {
  const aEl = document.getElementById('ga-clash-a');
  const bEl = document.getElementById('ga-clash-b');
  const cEl = document.getElementById('ga-clash-c');
  const av = document.getElementById('ga-clash-av');
  const bv = document.getElementById('ga-clash-bv');
  const cv = document.getElementById('ga-clash-cv');
  const out = document.getElementById('ga-clash-out');
  const presets = [...document.querySelectorAll('[data-clash-preset]')];
  if (!aEl || !out) return;

  function render() {
    const a = Number(aEl.value), b = Number(bEl.value), c = Number(cEl.value);
    av.textContent = a; bv.textContent = b; cv.textContent = c;
    const zh = getLang() === 'zh';
    const forces = [
      { name: zh ? 'A 方' : 'Force A', val: a, color: '#205a60' },
      { name: zh ? 'B 方' : 'Force B', val: b, color: '#a14c30' },
      { name: zh ? 'C 方' : 'Force C', val: c, color: '#2b5f8c' },
    ].filter((f) => f.val > 0);
    const total = forces.reduce((s, f) => s + f.val, 0);
    const winner = forces.find((f) => f.val > total - f.val);
    if (winner) {
      const rem = winner.val - (total - winner.val);
      out.innerHTML = `
        <div><strong style="color:${winner.color}">${escHtml(winner.name)}</strong> ${zh ? `获胜并占领该格，剩余 <strong>${rem}</strong> 兵力` : `captures the cell with <strong>${rem}</strong> remaining troops`}</div>
        <div class="clash-formula">${winner.val} − (${total - winner.val}) = ${rem} &gt; 0</div>
      `;
    } else {
      out.innerHTML = `
        <div><strong style="color:var(--copper)">${zh ? '多方耗尽 · 原归属保留（0 兵力）' : 'Mutual wipeout · Previous owner retains cell (0 troops)'}</strong></div>
        <div class="clash-formula">${zh ? `最大单方 ${Math.max(a, b, c)} ≤ 其余敌方之和 ${total - Math.max(a, b, c)}` : `Largest force ${Math.max(a, b, c)} ≤ opposing sum ${total - Math.max(a, b, c)}`}</div>
      `;
    }
    const curKey = `${a},${b},${c}`;
    presets.forEach((p) => p.classList.toggle('is-active', p.getAttribute('data-clash-preset') === curKey));
  }

  [aEl, bEl, cEl].forEach((el) => el.addEventListener('input', () => { render(); setRulesLoopSteps(['resolve']); }));
  presets.forEach((btn) => {
    btn.addEventListener('click', () => {
      const [a, b, c] = btn.getAttribute('data-clash-preset').split(',').map(Number);
      aEl.value = a; bEl.value = b; cEl.value = c;
      render();
      setRulesLoopSteps(['resolve']);
    });
  });
  render();
  window.addEventListener('ga:langchange', render);
}

/* ---------- Band 2: Complete Flagship Championship Results Book (E1-r1) ---------- */
function initChampionshipBook(manifest, records, research, hooks, params = new URLSearchParams()) {
  const clearBtn = document.getElementById('ga-champ-clear');
  const statsEl = document.getElementById('ga-champ-stats');
  const canvasBody = document.getElementById('ga-champ-body');
  const canvasMeta = document.getElementById('ga-champ-meta');
  const tabBtns = [...document.querySelectorAll('[data-champ-tab]')];
  const ledgerBody = document.getElementById('ga-champ-ledger-body');
  const ledgerInfo = document.getElementById('ga-champ-ledger-info');
  const ledgerPrev = document.getElementById('ga-champ-prev');
  const ledgerNext = document.getElementById('ga-champ-next');
  const ledgerSearch = document.getElementById('ga-champ-search');
  const ledgerFilter = document.getElementById('ga-champ-filter');
  const ledgerDetails = document.getElementById('ga-champ-ledger-details');
  const modalBg = document.getElementById('ga-match-modal');
  const modalBody = document.getElementById('ga-match-modal-body');

  if (!canvasBody || !ledgerBody) return { hasDeepLink: false };

  const sIdx = records.seasonCodes.indexOf('E1-r1');
  if (sIdx < 0) return;

  // Entrants for E1-r1 sorted by rank
  const entrants = records.entrants
    .map((e, globalIdx) => ({ e, globalIdx }))
    .filter(({ e }) => e[0] === sIdx)
    .sort((a, b) => a.e[2] - b.e[2])
    .map(({ e, globalIdx }) => ({
      globalIdx,
      modelIdx: e[1],
      model: records.models[e[1]]?.short || `#${e[1]}`,
      base: records.models[e[1]]?.base || '',
      rank: e[2],
      rating: e[3],
      se2: e[4],
      games: e[5],
      harness: records.harnesses[e[6]] || '',
      backend: records.backends[e[7]] || '',
      precision: records.precisions[e[8]] || '',
      eid: e[10],
    }));

  const entByModelIdx = new Map(entrants.map((x) => [x.modelIdx, x]));

  // Matches strictly for E1-r1 (300 matches), resolving entrantIdx -> modelIdx
  const matches = records.matches
    .filter((m) => m[0] === sIdx)
    .map((m) => {
      const seats = (m[5] || []).map((s) => {
        const entTuple = records.entrants[s[0]];
        const mid = entTuple ? entTuple[1] : -1;
        return {
          entIdx: s[0],
          modelIdx: mid,
          model: records.models[mid]?.short || `#${mid}`,
          rank: s[1],
          avgMs: s[2],
          p95Ms: s[3],
          moves: s[4],
          rejected: s[5],
          land: s[6],
          troops: s[7],
          cities: s[8],
          ops: s[9],
          deleg: s[10],
        };
      });
      return {
        gameNum: m[1],
        gameLabel: `g${String(m[1]).padStart(5, '0')}`,
        displayNum: `#${String(m[1]).padStart(3, '0')}`,
        ticks: m[2],
        endCode: records.endCodes[m[3]] || 'last_standing',
        durSec: m[4] / 10,
        seats,
        replayId: `e1r1_g${String(m[1]).padStart(5, '0')}`,
      };
    });

  // Compute strict E1-r1 16x16 H2H matrix
  const h2hMap = new Map();
  let elimCount = 0;
  let timeCount = 0;
  const observedPairs = new Set();

  for (const mt of matches) {
    if (mt.endCode === 'last_standing') elimCount++;
    else timeCount++;
    if (mt.seats.length >= 2) {
      const a = mt.seats[0];
      const b = mt.seats[1];
      const lo = Math.min(a.modelIdx, b.modelIdx);
      const hi = Math.max(a.modelIdx, b.modelIdx);
      observedPairs.add(`${lo}:${hi}`);
      const keyAB = `${a.modelIdx}:${b.modelIdx}`;
      const keyBA = `${b.modelIdx}:${a.modelIdx}`;
      if (!h2hMap.has(keyAB)) h2hMap.set(keyAB, { w: 0, l: 0, t: 0 });
      if (!h2hMap.has(keyBA)) h2hMap.set(keyBA, { w: 0, l: 0, t: 0 });
      const rAB = h2hMap.get(keyAB);
      const rBA = h2hMap.get(keyBA);
      if (a.rank < b.rank) { rAB.w++; rBA.l++; }
      else if (b.rank < a.rank) { rBA.w++; rAB.l++; }
      else { rAB.t++; rBA.t++; }
    }
  }

  // Wins / losses per entrant in E1-r1
  const wlByModel = new Map(entrants.map((e) => [e.modelIdx, { w: 0, l: 0, t: 0 }]));
  for (const mt of matches) {
    if (mt.seats.length >= 2) {
      const [s0, s1] = mt.seats;
      const r0 = wlByModel.get(s0.modelIdx);
      const r1 = wlByModel.get(s1.modelIdx);
      if (r0 && r1) {
        if (s0.rank < s1.rank) { r0.w++; r1.l++; }
        else if (s1.rank < s0.rank) { r1.w++; r0.l++; }
        else { r0.t++; r1.t++; }
      }
    }
  }

  const state = {
    tab: 'standings', // 'standings' | 'h2h' | 'evolution'
    evoMode: 'rating', // 'rating' | 'rank'
    pinnedModelIdx: null,
    previewModelIdx: null,
    pinnedPair: null, // [midA, midB]
    page: 1,
    pageSize: 25,
    search: '',
    filter: 'all',
  };

  function parseModelToken(tok) {
    if (tok == null || tok === '') return null;
    const trimmed = String(tok).trim();
    if (/^\d+$/.test(trimmed)) {
      const num = Number(trimmed);
      return entByModelIdx.has(num) ? num : null;
    }
    const resolved = resolveModelId(records, trimmed);
    return (resolved !== null && entByModelIdx.has(resolved)) ? resolved : null;
  }

  let hasDeepLink = false;
  const qTab = params.get('tab');
  if (qTab === 'standings' || qTab === 'h2h' || qTab === 'evolution') {
    state.tab = qTab;
    hasDeepLink = true;
  }
  const qPair = params.get('pair');
  if (qPair) {
    const parts = qPair.split(',').map((s) => parseModelToken(s));
    if (parts.length === 2 && parts[0] !== null && parts[1] !== null && parts[0] !== parts[1]) {
      state.pinnedPair = parts;
      hasDeepLink = true;
    }
  }
  const qModel = params.get('model');
  if (!state.pinnedPair && qModel) {
    const mid = parseModelToken(qModel);
    if (mid !== null) {
      state.pinnedModelIdx = mid;
      hasDeepLink = true;
    }
  }
  const qGame = params.get('game');
  let initialGameMatch = null;
  if (qGame) {
    const gnum = Number(String(qGame).replace(/[^0-9]/g, ''));
    if (gnum) {
      initialGameMatch = matches.find((m) => m.gameNum === gnum) || null;
      if (initialGameMatch) hasDeepLink = true;
    }
  }

  function syncChampUrl() {
    if (!window.history?.replaceState) return;
    const url = new URL(window.location.href);
    if (state.tab !== 'standings') url.searchParams.set('tab', state.tab);
    else url.searchParams.delete('tab');
    if (state.pinnedPair) {
      url.searchParams.set('pair', `${state.pinnedPair[0]},${state.pinnedPair[1]}`);
      url.searchParams.delete('model');
    } else if (state.pinnedModelIdx !== null) {
      url.searchParams.set('model', String(state.pinnedModelIdx));
      url.searchParams.delete('pair');
    } else {
      url.searchParams.delete('model');
      url.searchParams.delete('pair');
    }
    url.searchParams.delete('replay');
    url.hash = '';
    window.history.replaceState({}, '', url.toString());
  }

  function togglePinModel(mid) {
    const prevEl = document.activeElement;
    const restoreScope = prevEl?.closest?.('#ga-champ-body') ? 'body' : null;
    state.pinnedPair = null;
    state.pinnedModelIdx = state.pinnedModelIdx === mid ? null : mid;
    state.page = 1;
    const mName = state.pinnedModelIdx !== null ? entByModelIdx.get(state.pinnedModelIdx)?.model : null;
    hooks.onPinnedModelChange?.(mName);
    syncChampUrl();
    renderAll();
    if (restoreScope === 'body') {
      canvasBody.querySelector(`tr[data-st-mid="${mid}"]`)?.focus?.();
    }
  }

  function togglePinPair(rMid, cMid) {
    const same = state.pinnedPair && (
      (state.pinnedPair[0] === rMid && state.pinnedPair[1] === cMid) ||
      (state.pinnedPair[1] === rMid && state.pinnedPair[0] === cMid)
    );
    state.pinnedModelIdx = null;
    state.pinnedPair = same ? null : [rMid, cMid];
    state.page = 1;
    hooks.onPinnedModelChange?.(null);
    syncChampUrl();
    renderAll();
  }
  function renderMicroStats() {
    const zh = getLang() === 'zh';
    const lockG = research?.trajectories?.e1_r1?.top4_lock_game || 181;
    statsEl.innerHTML = `
      <span class="tag-chip tag-chip--teal">${elimCount} ${zh ? '场歼灭' : 'eliminations'}</span>
      <span class="tag-chip">${timeCount} ${zh ? '场超时' : 'timeouts'}</span>
      <span class="tag-chip">${observedPairs.size} / 120 ${zh ? '对阵覆盖' : 'pairings'}</span>
      <span class="tag-chip tag-chip--copper">${zh ? `第 ${lockG} 局前四锁定` : `Top-4 locks @ ${lockG}`}</span>
    `;
  }

  function renderCanvas() {
    const zh = getLang() === 'zh';
    tabBtns.forEach((b) => {
      const on = b.getAttribute('data-champ-tab') === state.tab;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });

    if (state.tab === 'standings') {
      canvasMeta.innerHTML = `<span class="mono">${zh ? '基准 1000 · ±2σ 误差带' : '1000 baseline · ±2σ band'}</span>`;
      const minR = Math.min(...entrants.map((e) => e.rating - e.se2), 620);
      const maxR = Math.max(...entrants.map((e) => e.rating + e.se2), 1520);
      const pct = (v) => Math.max(0, Math.min(100, ((v - minR) / (maxR - minR)) * 100));
      const activeMid = state.previewModelIdx ?? state.pinnedModelIdx;
      canvasBody.innerHTML = `
        <div class="table-scroll">
          <table class="data-table">
            <thead>
              <tr>
                <th>#</th>
                <th>${zh ? '模型' : 'Model'}</th>
                <th>${zh ? '战绩' : 'W–L'}</th>
                <th>${zh ? 'Lapse-BT 评分 (±2<span class="no-upper">σ</span>)' : 'Lapse-BT Rating (±2<span class="no-upper">σ</span>)'}</th>
                <th style="text-align:right">${zh ? '操作' : 'Dossier'}</th>
              </tr>
            </thead>
            <tbody>
              ${entrants.map((ent) => {
                const wl = wlByModel.get(ent.modelIdx) || { w: 0, l: 0, t: 0 };
                const lo = pct(ent.rating - ent.se2);
                const hi = pct(ent.rating + ent.se2);
                const midP = pct(ent.rating);
                const href = modelHubUrl(records, ent.model, 'E1-r1');
                return `
                  <tr data-st-mid="${ent.modelIdx}" class="${activeMid === ent.modelIdx ? 'is-pinned' : ''}" tabindex="0" role="button" style="cursor:pointer">
                    <td class="mono" style="font-weight:700;color:var(--muted)">#${ent.rank}</td>
                    <td>
                      <div style="font-weight:650;color:var(--ink)">${escHtml(ent.model)}</div>
                      <div class="mono" style="font-size:0.70rem;color:var(--muted)">${escHtml(`${ent.harness} · ${ent.backend} · ${ent.precision}`)}</div>
                    </td>
                    <td class="mono">${wl.w}–${wl.l}${wl.t ? `–${wl.t}` : ''}</td>
                    <td>
                      <div class="rating-bar-wrap">
                        <div class="rating-bar-track">
                          <div class="rating-bar-fill" style="width:${midP.toFixed(1)}%"></div>
                          <div class="rating-bar-band" style="left:${lo.toFixed(1)}%;width:${Math.max(1, hi - lo).toFixed(1)}%"></div>
                          <div class="rating-bar-dot" style="left:${midP.toFixed(1)}%"></div>
                        </div>
                        <span class="mono" style="font-weight:700;min-width:86px;text-align:right">${ent.rating.toFixed(1)} <span style="color:var(--muted);font-weight:500">±${ent.se2.toFixed(0)}</span></span>
                      </div>
                    </td>
                    <td style="text-align:right">
                      <a class="jump-link" href="${escHtml(href)}" onclick="event.stopPropagation()">${zh ? '档案' : 'Open'} →</a>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      `;
      canvasBody.querySelectorAll('tr[data-st-mid]').forEach((tr) => {
        const mid = Number(tr.getAttribute('data-st-mid'));
        tr.addEventListener('click', (e) => {
          if (e.target.closest('a, button, input, select')) return;
          togglePinModel(mid);
        });
        tr.addEventListener('keydown', (e) => {
          if (e.target.closest('a, button, input, select')) return;
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            togglePinModel(mid);
          }
        });
      });
      return;
    }

    if (state.tab === 'h2h') {
      canvasMeta.innerHTML = `<span class="mono">${observedPairs.size} / 120 ${zh ? '组已观测交手 · 点击单元格筛选下方对局表' : 'pairings observed · click any cell to filter ledger'}</span>`;
      const activeMid = state.previewModelIdx ?? state.pinnedModelIdx;
      const headCols = entrants.map((e) => `<th title="${escHtml(e.model)}">#${e.rank}</th>`).join('');
      const bodyRows = entrants.map((rowEnt) => {
        const cells = entrants.map((colEnt) => {
          if (rowEnt.modelIdx === colEnt.modelIdx) {
            return `<td class="h2h-cell h2h-cell--diag">—</td>`;
          }
          const rec = h2hMap.get(`${rowEnt.modelIdx}:${colEnt.modelIdx}`);
          if (!rec || (rec.w + rec.l + rec.t) === 0) {
            return `<td class="h2h-cell h2h-cell--empty" data-r-mid="${rowEnt.modelIdx}" data-c-mid="${colEnt.modelIdx}">·</td>`;
          }
          const cls = rec.w > rec.l ? 'h2h-cell--pos' : (rec.w < rec.l ? 'h2h-cell--neg' : 'h2h-cell--even');
          const isSel = state.pinnedPair && (
            (state.pinnedPair[0] === rowEnt.modelIdx && state.pinnedPair[1] === colEnt.modelIdx) ||
            (state.pinnedPair[1] === rowEnt.modelIdx && state.pinnedPair[0] === colEnt.modelIdx)
          );
          const isHi = activeMid !== null && (rowEnt.modelIdx === activeMid || colEnt.modelIdx === activeMid);
          return `<td class="h2h-cell ${cls} ${isHi ? 'is-highlighted' : ''} ${isSel ? 'is-selected' : ''}" data-r-mid="${rowEnt.modelIdx}" data-c-mid="${colEnt.modelIdx}" tabindex="0" role="button" title="${escHtml(`${rowEnt.model} vs ${colEnt.model}: ${rec.w}–${rec.l}`)}">${rec.w}-${rec.l}</td>`;
        }).join('');
        return `
          <tr>
            <th class="h2h-row-head" title="${escHtml(rowEnt.model)}">#${rowEnt.rank} ${escHtml(rowEnt.model)}</th>
            ${cells}
          </tr>
        `;
      }).join('');

      canvasBody.innerHTML = `
        <div class="h2h-matrix-wrap">
          <table class="h2h-matrix" aria-label="${zh ? '实时锦标赛 16×16 两两交手矩阵' : 'Real-Time Championship 16 by 16 head-to-head matrix'}">
            <thead>
              <tr>
                <th></th>
                ${headCols}
              </tr>
            </thead>
            <tbody>${bodyRows}</tbody>
          </table>
        </div>
        <div class="h2h-readout" id="ga-h2h-readout"></div>
      `;

      const readout = document.getElementById('ga-h2h-readout');
      function showPairReadout(rMid, cMid) {
        if (!readout) return;
        if (rMid == null || cMid == null) {
          if (state.pinnedPair) {
            const [a, b] = state.pinnedPair;
            const rec = h2hMap.get(`${a}:${b}`) || { w: 0, l: 0, t: 0 };
            readout.innerHTML = `<span><strong>${escHtml(entByModelIdx.get(a)?.model)}</strong> vs <strong>${escHtml(entByModelIdx.get(b)?.model)}</strong> · <span class="mono">${rec.w}–${rec.l}${rec.t ? `–${rec.t}` : ''}</span> (${zh ? '已固定筛选下方对局表' : 'filtering match ledger below'})</span>`;
          } else {
            readout.innerHTML = `<span>${zh ? '悬停任意单元格查看胜负记录；点击单元格以固定该组对阵并筛选下方 300 局记录。' : 'Hover any cell to read head-to-head score; click to pin the rivalry and filter the 300-match ledger below.'}</span>`;
          }
          return;
        }
        const rec = h2hMap.get(`${rMid}:${cMid}`) || { w: 0, l: 0, t: 0 };
        const mA = entByModelIdx.get(rMid)?.model;
        const mB = entByModelIdx.get(cMid)?.model;
        readout.innerHTML = `<span><strong>${escHtml(mA)}</strong> vs <strong>${escHtml(mB)}</strong> · <span class="mono">${rec.w}–${rec.l}${rec.t ? `–${rec.t}` : ''} (${rec.w + rec.l + rec.t} ${zh ? '局' : 'matches'})</span></span>`;
      }

      canvasBody.querySelectorAll('.h2h-cell[data-r-mid]').forEach((td) => {
        if (td.classList.contains('h2h-cell--empty')) return;
        const rMid = Number(td.getAttribute('data-r-mid'));
        const cMid = Number(td.getAttribute('data-c-mid'));
        td.addEventListener('mouseenter', () => showPairReadout(rMid, cMid));
        td.addEventListener('mouseleave', () => showPairReadout(null, null));
        td.addEventListener('focus', () => showPairReadout(rMid, cMid));
        td.addEventListener('blur', () => showPairReadout(null, null));
        td.addEventListener('click', () => togglePinPair(rMid, cMid));
        td.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            togglePinPair(rMid, cMid);
          } else if (e.key === 'Escape') {
            showPairReadout(null, null);
          }
        });
      });
      showPairReadout(null, null);
      return;
    }

    // Tab 3: Rating Evolution (0 -> 300)
    canvasMeta.innerHTML = `
      <div class="seg-group" role="group" aria-label="${zh ? '演进指标' : 'Evolution metric'}">
        <button type="button" class="seg-btn ${state.evoMode === 'rating' ? 'is-active' : ''}" data-evo-mode="rating" aria-pressed="${state.evoMode === 'rating' ? 'true' : 'false'}">${zh ? '评分' : 'Rating'}</button>
        <button type="button" class="seg-btn ${state.evoMode === 'rank' ? 'is-active' : ''}" data-evo-mode="rank" aria-pressed="${state.evoMode === 'rank' ? 'true' : 'false'}">${zh ? '排名' : 'Rank'}</button>
      </div>
    `;
    canvasMeta.querySelectorAll('[data-evo-mode]').forEach((b) => {
      b.addEventListener('click', () => {
        state.evoMode = b.getAttribute('data-evo-mode');
        renderCanvas();
      });
    });

    const pinnedName = state.pinnedModelIdx !== null ? entByModelIdx.get(state.pinnedModelIdx)?.model : null;
    canvasBody.innerHTML = '<div id="ga-champ-evo-chart"></div>';
    renderTrajectoryChart(document.getElementById('ga-champ-evo-chart'), research?.trajectories?.e1_r1, records, {
      mode: state.evoMode,
      pinnedModel: pinnedName,
      seasonCode: 'E1-r1',
      onModelSelect: (name) => {
        const hitId = resolveModelId(records, name);
        const hit = (hitId !== null ? entByModelIdx.get(hitId) : null) || entrants.find((e) => e.model === name);
        if (!hit) return;
        togglePinModel(hit.modelIdx);
      },
    });
  }

  function renderLedger() {
    const zh = getLang() === 'zh';
    const q = state.search.trim().toLowerCase();
    const filtered = matches.filter((m) => {
      if (state.pinnedPair) {
        const ids = new Set(m.seats.map((s) => s.modelIdx));
        if (!ids.has(state.pinnedPair[0]) || !ids.has(state.pinnedPair[1])) return false;
      } else if (state.pinnedModelIdx !== null) {
        if (!m.seats.some((s) => s.modelIdx === state.pinnedModelIdx)) return false;
      }
      if (state.filter === 'elim' && m.endCode !== 'last_standing') return false;
      if (state.filter === 'time' && m.endCode === 'last_standing') return false;
      if (q) {
        const hay = `${m.displayNum} ${m.gameNum} ${m.gameLabel} ${m.seats.map((s) => s.model).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const totalPages = Math.max(1, Math.ceil(filtered.length / state.pageSize));
    if (state.page > totalPages) state.page = totalPages;
    const start = (state.page - 1) * state.pageSize;
    const slice = filtered.slice(start, start + state.pageSize);

    let scopeLbl = '';
    if (state.pinnedPair) {
      scopeLbl = ` · ${entByModelIdx.get(state.pinnedPair[0])?.model} vs ${entByModelIdx.get(state.pinnedPair[1])?.model}`;
    } else if (state.pinnedModelIdx !== null) {
      scopeLbl = ` · ${entByModelIdx.get(state.pinnedModelIdx)?.model}`;
    }

    ledgerInfo.textContent = zh
      ? `显示 ${filtered.length ? start + 1 : 0}–${Math.min(filtered.length, start + state.pageSize)} / 共 ${filtered.length} 场${scopeLbl}`
      : `Showing ${filtered.length ? start + 1 : 0}–${Math.min(filtered.length, start + state.pageSize)} of ${filtered.length} matches${scopeLbl}`;
    ledgerPrev.disabled = state.page <= 1;
    ledgerNext.disabled = state.page >= totalPages;

    if (!slice.length) {
      ledgerBody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:24px;color:var(--muted)">${zh ? '没有符合筛选条件的对局记录。' : 'No matches match the current filter.'}</td></tr>`;
      return;
    }

    ledgerBody.innerHTML = slice.map((m) => {
      const sorted = [...m.seats].sort((a, b) => a.rank - b.rank);
      const w = sorted[0];
      const l = sorted[1];
      const isTie = w && l && w.rank === l.rank;
      const matchup = w && l
        ? `<strong>${escHtml(w.model)}</strong> ${isTie ? (zh ? '平' : 'tied') : (zh ? '胜' : 'def.')} ${escHtml(l.model)}`
        : sorted.map((s) => escHtml(s.model)).join(' vs ');
      const endTag = m.endCode === 'last_standing'
        ? `<span class="tag-chip tag-chip--teal">${escHtml(endingLabel(m.endCode))}</span>`
        : `<span class="tag-chip">${escHtml(endingLabel(m.endCode))}</span>`;
      const actionBtn = m.replayId
        ? `<button type="button" class="match-act-btn match-act-btn--replay" data-watch-replay="${escHtml(m.replayId)}">▶ ${zh ? '回放' : 'Play'}</button>
           <button type="button" class="match-act-btn" data-open-report="${m.gameNum}">${zh ? '战报' : 'Report'}</button>`
        : `<button type="button" class="match-act-btn" data-open-report="${m.gameNum}">${zh ? '查看战报' : 'View report'}</button>`;
      return `
        <tr>
          <td class="mono" style="color:var(--muted)">${escHtml(m.displayNum)}</td>
          <td>${matchup}</td>
          <td>${endTag}</td>
          <td class="mono num-col">${m.ticks}t</td>
          <td class="mono num-col">${m.durSec.toFixed(1)}s</td>
          <td style="text-align:right;white-space:nowrap">${actionBtn}</td>
        </tr>
      `;
    }).join('');

    ledgerBody.querySelectorAll('[data-watch-replay]').forEach((btn) => {
      btn.addEventListener('click', () => {
        hooks.onWatchReplay?.(btn.getAttribute('data-watch-replay'));
      });
    });
    ledgerBody.querySelectorAll('[data-open-report]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const gnum = Number(btn.getAttribute('data-open-report'));
        const mt = matches.find((x) => x.gameNum === gnum);
        if (mt) openMatchModal(mt);
      });
    });
  }

  let lastFocus = null;
  function closeMatchModal() {
    if (!modalBg) return;
    modalBg.classList.remove('is-open');
    modalBg.setAttribute('aria-hidden', 'true');
    modalBg.inert = true;
    if (window.history?.replaceState) {
      const url = new URL(window.location.href);
      url.searchParams.delete('game');
      window.history.replaceState({}, '', url.toString());
    }
    lastFocus?.focus?.();
  }

  function openMatchModal(mt, updateUrl = true) {
    if (!modalBg || !modalBody) return;
    const zh = getLang() === 'zh';
    lastFocus = document.activeElement;
    if (updateUrl && window.history?.replaceState) {
      const url = new URL(window.location.href);
      url.searchParams.set('game', String(mt.gameNum));
      url.searchParams.delete('replay');
      window.history.replaceState({}, '', url.toString());
    }
    modalBody.innerHTML = `
      <div class="modal-head">
        <div>
          <h3 id="ga-match-modal-title">${escHtml(seasonName('E1-r1'))} · ${zh ? `第 ${mt.gameNum} 局` : `Match #${mt.gameNum}`}</h3>
          <div style="font-size:0.82rem;color:var(--muted);margin-top:4px">${escHtml(endingLabel(mt.endCode))} · ${mt.ticks} ticks · ${mt.durSec.toFixed(1)}s</div>
        </div>
        <button type="button" class="modal-close" id="ga-modal-close" aria-label="${zh ? '关闭' : 'Close'}">×</button>
      </div>
      <div class="kv-grid">
        <div class="kv-box"><div class="kv-box__k">${zh ? '结束方式' : 'Outcome'}</div><div class="kv-box__v">${escHtml(endingLabel(mt.endCode))}</div></div>
        <div class="kv-box"><div class="kv-box__k">${zh ? '总刻数' : 'Ticks'}</div><div class="kv-box__v mono">${mt.ticks}</div></div>
        <div class="kv-box"><div class="kv-box__k">${zh ? '对局耗时' : 'Wall Duration'}</div><div class="kv-box__v mono">${mt.durSec.toFixed(1)}s</div></div>
      </div>
      <div class="table-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th>${zh ? '名次' : 'Rank'}</th>
              <th>${zh ? '模型' : 'Model'}</th>
              <th>${zh ? '领土 / 兵力' : 'Land / Troops'}</th>
              <th>${zh ? '指令 / 拒单' : 'Moves / Rej'}</th>
              <th>${zh ? '平均延迟' : 'Avg Latency'}</th>
              <th>${zh ? '委派操作' : 'Delegation'}</th>
            </tr>
          </thead>
          <tbody>
            ${[...mt.seats].sort((a, b) => a.rank - b.rank).map((s) => `
              <tr>
                <td class="mono" style="font-weight:700">#${s.rank}</td>
                <td><strong>${escHtml(s.model)}</strong></td>
                <td class="mono">${s.land} / ${s.troops}</td>
                <td class="mono">${s.moves} / ${s.rejected}</td>
                <td class="mono">${(s.avgMs / 1000).toFixed(2)}s</td>
                <td class="mono">${s.deleg}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
      ${mt.replayId ? `<div style="margin-top:16px;display:flex;justify-content:flex-end"><button type="button" class="btn btn--teal btn--sm" id="ga-modal-watch">▶ ${zh ? '在剧场中播放本局回放' : 'Launch in Match Theatre'}</button></div>` : ''}
    `;
    modalBg.classList.add('is-open');
    modalBg.setAttribute('aria-hidden', 'false');
    modalBg.inert = false;
    document.getElementById('ga-modal-close')?.addEventListener('click', closeMatchModal);
    document.getElementById('ga-modal-watch')?.addEventListener('click', () => {
      closeMatchModal();
      hooks.onWatchReplay?.(mt.replayId);
    });
    document.getElementById('ga-modal-close')?.focus();
  }

  modalBg?.addEventListener('click', (e) => { if (e.target === modalBg) closeMatchModal(); });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modalBg?.classList.contains('is-open')) closeMatchModal();
    if (modalBg?.classList.contains('is-open')) trapDialogFocus(modalBg, e);
  });

  function renderAll() {
    if (clearBtn) {
      clearBtn.style.display = (state.pinnedModelIdx !== null || state.pinnedPair !== null) ? 'inline-flex' : 'none';
    }
    renderMicroStats();
    renderCanvas();
    renderLedger();
  }

  clearBtn?.addEventListener('click', () => {
    state.pinnedModelIdx = null;
    state.pinnedPair = null;
    state.page = 1;
    hooks.onPinnedModelChange?.(null);
    syncChampUrl();
    renderAll();
  });

  tabBtns.forEach((b) => {
    b.addEventListener('click', () => {
      state.tab = b.getAttribute('data-champ-tab');
      syncChampUrl();
      renderCanvas();
    });
  });

  ledgerSearch?.addEventListener('input', () => {
    state.search = ledgerSearch.value;
    state.page = 1;
    renderLedger();
  });
  ledgerFilter?.addEventListener('change', () => {
    state.filter = ledgerFilter.value;
    state.page = 1;
    renderLedger();
  });
  ledgerPrev?.addEventListener('click', () => { if (state.page > 1) { state.page--; renderLedger(); } });
  ledgerNext?.addEventListener('click', () => { state.page++; renderLedger(); });

  if (state.pinnedModelIdx !== null) {
    hooks.onPinnedModelChange?.(entByModelIdx.get(state.pinnedModelIdx)?.model || null);
  }
  renderAll();
  if (initialGameMatch) {
    if (ledgerDetails) ledgerDetails.open = true;
    openMatchModal(initialGameMatch, false);
  }
  window.addEventListener('ga:langchange', renderAll);

  function syncFromParams(nextParams) {
    const nextTab = nextParams.get('tab');
    state.tab = (nextTab === 'standings' || nextTab === 'h2h' || nextTab === 'evolution') ? nextTab : 'standings';
    state.pinnedPair = null;
    state.pinnedModelIdx = null;
    const nextPair = nextParams.get('pair');
    if (nextPair) {
      const parts = nextPair.split(',').map((s) => parseModelToken(s));
      if (parts.length === 2 && parts[0] !== null && parts[1] !== null && parts[0] !== parts[1]) {
        state.pinnedPair = parts;
      }
    }
    if (!state.pinnedPair && nextParams.get('model')) {
      const mid = parseModelToken(nextParams.get('model'));
      if (mid !== null) state.pinnedModelIdx = mid;
    }
    const mName = state.pinnedModelIdx !== null ? entByModelIdx.get(state.pinnedModelIdx)?.model : null;
    hooks.onPinnedModelChange?.(mName);
    renderAll();
    const nextGame = nextParams.get('game');
    if (nextGame) {
      const gnum = Number(String(nextGame).replace(/[^0-9]/g, ''));
      const hit = gnum ? matches.find((m) => m.gameNum === gnum) : null;
      if (hit) {
        if (ledgerDetails) ledgerDetails.open = true;
        openMatchModal(hit, false);
      }
    } else if (modalBg?.classList.contains('is-open')) {
      modalBg.classList.remove('is-open');
      modalBg.setAttribute('aria-hidden', 'true');
      modalBg.inert = true;
    }
  }

  return { hasDeepLink, syncFromParams };
}

/* ---------- Band 3: Match Theatre & 6-Card Featured Strip ---------- */
async function initFlagshipTheatre(manifest, params = new URLSearchParams()) {
  const stageRoot = document.getElementById('ga-home-theatre');
  const stripEl = document.getElementById('ga-theatre-strip');
  const previewEl = document.getElementById('ga-theatre-preview');
  if (!stageRoot || !stripEl) return { selectReplay: () => {}, syncFromParams: () => {}, hasDeepLink: false };

  const theatre = createMatchTheatre(stageRoot, { default3D: true });
  const allById = new Map((manifest.replayManifest || []).map((r) => [r.id, r]));
  const stripItems = (manifest.homeTheatreIds || []).map((id) => allById.get(id)).filter(Boolean);
  const stripById = new Map(stripItems.map((r) => [r.id, r]));
  const archiveIds = new Set(
    (manifest.championshipArchive || []).map((row) => `e1r1_g${String(row[0]).padStart(5, '0')}`)
  );
  const legacyFiles = manifest.legacyReplayFiles || {};

  function resolveReplayFile(id) {
    if (!id) return null;
    const known = allById.get(id);
    if (known?.file) return known.file;
    if (legacyFiles[id]) return legacyFiles[id];
    if (archiveIds.has(id)) return `assets/data/replays/${id}.json`;
    return null;
  }

  const qReplay = params.get('replay');
  const hasDeepLink = Boolean(qReplay && resolveReplayFile(qReplay));
  let activeId = hasDeepLink ? qReplay : (stripItems[0]?.id || null);
  let reqGen = 0;

  const thumbObserver = new IntersectionObserver((entries) => {
    for (const ent of entries) {
      if (!ent.isIntersecting) continue;
      const cv = ent.target;
      thumbObserver.unobserve(cv);
      const file = cv.getAttribute('data-play-thumb');
      if (file) fetchJSON(file).then((raw) => renderReplayThumb(cv, raw)).catch(() => {});
    }
  }, { rootMargin: '140px' });

  function renderPreview(item) {
    if (!previewEl) return;
    const zh = getLang() === 'zh';
    const target = item || allById.get(activeId) || null;
    if (target) {
      const players = (target.players || []).map((p) => p.model).join(' vs ');
      previewEl.innerHTML = `<strong>${escHtml(replayTitle(target))}</strong> · ${escHtml(players || replaySubtitle(target))} · <span class="mono">${target.width}×${target.height} · ${target.total_ticks}t · ${target.n_ops} ${zh ? '操作' : 'ops'}</span>`;
    } else if (activeId && archiveIds.has(activeId)) {
      const num = Number(String(activeId).split('_g')[1] || 0);
      previewEl.innerHTML = zh
        ? `<strong>${escHtml(seasonShort('E1-r1'))} 第 ${num} 局</strong> · 正在剧场中播放`
        : `<strong>${escHtml(seasonShort('E1-r1'))} Match #${num}</strong> · Loaded from 300-match archive`;
    } else {
      previewEl.textContent = '';
    }
  }

  function syncStripActive() {
    stripEl.querySelectorAll('[data-play-id]').forEach((btn) => {
      const isAct = btn.getAttribute('data-play-id') === activeId;
      btn.classList.toggle('is-active', isAct);
      btn.setAttribute('aria-pressed', isAct ? 'true' : 'false');
    });
    renderPreview(null);
  }

  function renderStrip() {
    const focusedId = document.activeElement?.closest?.('[data-play-id]')?.getAttribute('data-play-id') || null;
    stripEl.innerHTML = stripItems.map((item) => `
      <button type="button" class="strip-card ${item.id === activeId ? 'is-active' : ''}" data-play-id="${escHtml(item.id)}" aria-pressed="${item.id === activeId ? 'true' : 'false'}">
        <span class="strip-card__thumb">
          <span class="strip-card__badge">${escHtml(replayBadge(item))}</span>
          ${Number.isFinite(item.peak_coverage_pct) ? `<span class="strip-card__cov">${getLang() === 'zh' ? `峰值 ${item.peak_coverage_pct}%` : `Peak ${item.peak_coverage_pct}%`}</span>` : ''}
          <canvas data-play-thumb-id="${escHtml(item.id)}" data-play-thumb="${escHtml(item.file)}" width="200" height="125"></canvas>
        </span>
        <span class="strip-card__body">
          <span class="strip-card__title">${escHtml(replayTitle(item))}</span>
          <span class="strip-card__meta">
            <span>${escHtml(formatLabel(item.format))}</span>
            <span>${item.total_ticks}t</span>
          </span>
        </span>
      </button>
    `).join('');

    stripEl.querySelectorAll('[data-play-id]').forEach((btn) => {
      const id = btn.getAttribute('data-play-id');
      const item = stripById.get(id);
      btn.addEventListener('mouseenter', () => renderPreview(item));
      btn.addEventListener('mouseleave', () => renderPreview(null));
      btn.addEventListener('focus', () => renderPreview(item));
      btn.addEventListener('blur', () => renderPreview(null));
      btn.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') renderPreview(null);
      });
      btn.addEventListener('click', () => selectReplay(id, false, true));
    });
    stripEl.querySelectorAll('canvas[data-play-thumb-id]').forEach((cv) => {
      const item = stripById.get(cv.getAttribute('data-play-thumb-id'));
      if (!renderReplayThumbSnapshot(cv, item)) thumbObserver.observe(cv);
    });
    if (focusedId) {
      stripEl.querySelector(`[data-play-id="${focusedId}"]`)?.focus({ preventScroll: true });
    }
    renderPreview(null);
  }

  async function selectReplay(id, scrollIntoView = false, updateUrl = true) {
    const file = resolveReplayFile(id);
    if (!file) return;
    const gen = ++reqGen;
    activeId = id;
    if (stripEl.querySelector('[data-play-id]')) {
      syncStripActive();
    } else {
      renderStrip();
    }
    if (updateUrl && window.history?.replaceState) {
      const url = new URL(window.location.href);
      url.searchParams.set('replay', id);
      url.searchParams.delete('game');
      url.searchParams.delete('tab');
      url.searchParams.delete('model');
      url.searchParams.delete('pair');
      url.hash = '';
      window.history.replaceState({}, '', url.toString());
    }
    if (scrollIntoView) {
      document.getElementById('theatre')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    const raw = await fetchJSON(file);
    if (gen !== reqGen) return;
    await theatre.loadReplay(raw);
  }

  renderStrip();
  if (activeId) {
    try {
      await selectReplay(activeId, false, false);
    } catch (err) {
      console.warn('[GeneralsArena] Initial replay load failed:', err);
    }
  }
  window.addEventListener('ga:langchange', renderStrip);
  function syncFromParams(nextParams) {
    const nextRep = nextParams.get('replay');
    const targetId = (nextRep && resolveReplayFile(nextRep)) ? nextRep : (stripItems[0]?.id || null);
    if (targetId && targetId !== activeId) {
      selectReplay(targetId, false, false).catch(() => {});
    }
  }

  return { selectReplay, syncFromParams, hasDeepLink };
}

/* ---------- Band 4: Configurable Design → Real-World Proxy (Interactive Protocol Dial Map) ---------- */
function initContrastSamples(manifest, hooks = {}) {
  const dialsGrid = document.getElementById('ga-dials-grid');
  const dialDetail = document.getElementById('ga-dial-detail');
  const chipsGrid = document.getElementById('ga-season-chips');

  const axes = manifest.protocol_axes || [];
  let pinnedDial = 0;
  let activeDial = 0;
  const variantByAxis = new Map(axes.map((a) => [a.id, 0]));

  function syncLinkedChips(axis) {
    if (!chipsGrid || !axis) return;
    const codes = new Set([axis.season_code, ...(axis.variants || []).map((v) => v.season_code)]);
    chipsGrid.querySelectorAll('[data-chip-code]').forEach((chip) => {
      chip.classList.toggle('is-linked', codes.has(chip.getAttribute('data-chip-code')));
    });
  }

  function buildFlowSvg(accent, variantCount) {
    const outY = variantCount > 1 ? [54, 130, 206] : [64, 134, 204];
    const paths = [
      `M 4 72 C 52 72, 66 ${outY[0]}, 116 ${outY[0]}`,
      `M 4 72 C 56 72, 62 ${outY[1]}, 116 ${outY[1]}`,
      `M 4 188 C 56 188, 62 ${outY[1]}, 116 ${outY[1]}`,
      `M 4 188 C 52 188, 66 ${outY[2]}, 116 ${outY[2]}`,
    ];
    return `
      <svg class="dial-flow-svg" viewBox="0 0 120 260" preserveAspectRatio="none" aria-hidden="true">
        <g fill="none" stroke="${escHtml(accent)}" stroke-linecap="round">
          ${paths.map((d, i) => `<path d="${d}" stroke-width="${i === 0 || i === 3 ? 2.4 : 1.7}" stroke-opacity="${i === 0 || i === 3 ? 0.56 : 0.28}" vector-effect="non-scaling-stroke" />`).join('')}
        </g>
        <circle cx="6" cy="72" r="4" fill="${escHtml(accent)}" />
        <circle cx="6" cy="188" r="4" fill="${escHtml(accent)}" fill-opacity="0.72" />
        ${outY.map((y) => `<circle cx="114" cy="${y}" r="3.6" fill="${escHtml(accent)}" />`).join('')}
      </svg>
    `;
  }

  function renderDialDetail(idx) {
    if (!dialDetail || !axes[idx]) return;
    const a = axes[idx];
    activeDial = idx;
    const zh = getLang() === 'zh';
    const accent = AXIS_ACCENTS[a.id] || '#1d5c63';
    const variants = Array.isArray(a.variants) && a.variants.length
      ? a.variants
      : [{ id: a.id, label_en: seasonShort(a.season_code, 'en'), label_zh: seasonShort(a.season_code, 'zh'), season_code: a.season_code, demo_replay: null, rho: null, dec_pct: null, med_min: null }];
    const selVIdx = Math.min(variants.length - 1, variantByAxis.get(a.id) || 0);
    const activeVar = variants[selVIdx];
    const base = a.baseline || { label_en: 'Real-Time 1v1', label_zh: '标准实时 1v1', dec_pct: 73.0, med_min: 19.1 };
    const maxMed = Math.max(115, base.med_min || 60, ...variants.map((v) => v.med_min || 0));
    const baseDecPct = Math.min(100, Math.max(0, base.dec_pct || 0));
    const baseMedPct = Math.min(100, Math.max(0, ((base.med_min || 0) / maxMed) * 100));
    const href = buildPageUrl('./tournaments.html', { season: seasonSlug(activeVar.season_code || a.season_code) });

    const variantPills = variants.length > 1 ? `
      <div class="dial-var-switch" role="group" aria-label="${zh ? '切换对照子条件' : 'Select protocol variant'}">
        ${variants.map((v, vi) => `
          <button type="button" class="pill-btn ${vi === selVIdx ? 'is-active' : ''}" data-dial-var="${vi}" aria-pressed="${vi === selVIdx ? 'true' : 'false'}">
            ${escHtml(bi(v.label_en, v.label_zh))}
          </button>
        `).join('')}
      </div>
    ` : '';

    const renderBarGroup = (title, rowsHtml) => `
      <div class="dial-metric-group">
        <div class="dial-metric-group__head">${escHtml(title)}</div>
        ${rowsHtml}
      </div>
    `;

    const rhoRows = variants.map((v, vi) => {
      const pct = Math.max(0, Math.min(100, Math.round((v.rho || 0) * 100)));
      const isSel = vi === selVIdx;
      return `
        <div class="dial-bar-row ${isSel && variants.length > 1 ? 'is-selected' : ''}">
          <span class="dial-bar-row__lbl">${escHtml(bi(v.label_en, v.label_zh))}</span>
          <div class="dial-bar-track">
            <div class="dial-bar-fill dial-bar-fill--teal" style="width:${pct}%"></div>
            <span class="dial-bar-tick dial-bar-tick--accent" style="left:${pct}%" title="ρ=${(v.rho ?? 0).toFixed(2)}"></span>
          </div>
          <span class="dial-bar-row__val mono">ρ=${(v.rho ?? 0).toFixed(2)}</span>
        </div>
      `;
    }).join('');

    const decRows = variants.map((v, vi) => {
      const pct = Math.max(0, Math.min(100, v.dec_pct || 0));
      const isSel = vi === selVIdx;
      return `
        <div class="dial-bar-row ${isSel && variants.length > 1 ? 'is-selected' : ''}">
          <span class="dial-bar-row__lbl">${escHtml(bi(v.label_en, v.label_zh))}</span>
          <div class="dial-bar-track">
            <div class="dial-bar-fill dial-bar-fill--copper" style="width:${pct.toFixed(1)}%"></div>
            <span class="dial-bar-ref" style="left:${baseDecPct.toFixed(1)}%" title="${escHtml(bi(base.label_en, base.label_zh))}: ${base.dec_pct}%"></span>
          </div>
          <span class="dial-bar-row__val mono">${(v.dec_pct ?? 0).toFixed(1)}%</span>
        </div>
      `;
    }).join('');

    const medRows = variants.map((v, vi) => {
      const pct = Math.max(4, Math.min(100, ((v.med_min || 0) / maxMed) * 100));
      const isSel = vi === selVIdx;
      const note = bi(v.med_note_en || '', v.med_note_zh || '');
      return `
        <div class="dial-bar-row ${isSel && variants.length > 1 ? 'is-selected' : ''}">
          <span class="dial-bar-row__lbl">${escHtml(bi(v.label_en, v.label_zh))}</span>
          <div class="dial-bar-track">
            <div class="dial-bar-fill dial-bar-fill--slate" style="width:${pct.toFixed(1)}%"></div>
            <span class="dial-bar-ref" style="left:${baseMedPct.toFixed(1)}%" title="${escHtml(bi(base.label_en, base.label_zh))}: ${base.med_min}m"></span>
          </div>
          <span class="dial-bar-row__val mono">${(v.med_min ?? 0).toFixed(1)}m${note ? ` <span class="dial-bar-note">${escHtml(note)}</span>` : ''}</span>
        </div>
      `;
    }).join('');

    const extraCopy = sanitizePublicCopy(bi(a.extra_en || a.finding_en, a.extra_zh || a.finding_zh));

    dialDetail.setAttribute('data-axis-id', a.id);
    dialDetail.style.setProperty('--dial-accent', accent);
    dialDetail.innerHTML = `
      <div class="dial-map__context">
        <div class="dial-node">
          <div class="dial-detail__lbl">${escHtml(t('axes.mapRule'))}</div>
          <div class="dial-node__title">${escHtml(bi(a.axis_en, a.axis_zh))}</div>
          <p class="dial-detail__txt">${escHtml(bi(a.rule_en, a.rule_zh))}</p>
        </div>
        <div class="dial-node dial-node--pressure">
          <div class="dial-detail__lbl">${escHtml(t('axes.mapPressure'))}</div>
          <div class="dial-node__title">${escHtml(bi(a.demand_en, a.demand_zh))}</div>
          <p class="dial-detail__txt">${escHtml(bi(a.scenario_en, a.scenario_zh))}</p>
        </div>
        ${variantPills}
      </div>

      <div class="dial-map__flow" id="ga-dial-flow">
        ${buildFlowSvg(accent, variants.length)}
      </div>

      <div class="dial-map__impact" id="ga-dial-impact">
        <div class="dial-impact-head">
          <span class="dial-detail__lbl" style="margin:0">${escHtml(t('axes.mapImpact'))}</span>
          <span class="dial-base-pill mono">${zh ? '基线：' : 'Baseline: '}${escHtml(bi(base.label_en, base.label_zh))} · ${base.dec_pct}% · ${base.med_min}m</span>
        </div>
        <div class="dial-impact-bars">
          ${renderBarGroup(t('axes.rankStability'), rhoRows)}
          ${renderBarGroup(t('axes.decisiveness'), decRows)}
          ${renderBarGroup(t('axes.medianDur'), medRows)}
        </div>
        <p class="dial-impact-extra">${escHtml(extraCopy)}</p>
        <div class="dial-dock" id="ga-dial-actions">
          ${activeVar.demo_replay ? `<button type="button" class="btn btn--teal btn--sm" data-dial-watch="${escHtml(activeVar.demo_replay)}">▶ ${escHtml(t('axes.watchContrast'))}</button>` : ''}
          <button type="button" class="btn btn--ghost btn--sm" data-dial-highlight="${escHtml(a.id)}">◆ ${escHtml(t('axes.highlightEffects'))}</button>
          <a class="jump-link" href="${escHtml(href)}">${escHtml(seasonShort(activeVar.season_code || a.season_code))} →</a>
        </div>
      </div>
    `;

    dialDetail.querySelectorAll('[data-dial-var]').forEach((btn) => {
      btn.addEventListener('click', () => {
        variantByAxis.set(a.id, Number(btn.getAttribute('data-dial-var')));
        pinnedDial = idx;
        renderDialDetail(idx);
      });
    });
    dialDetail.querySelector('[data-dial-watch]')?.addEventListener('click', (e) => {
      const rid = e.currentTarget.getAttribute('data-dial-watch');
      if (rid) hooks.onWatchReplay?.(rid);
    });
    dialDetail.querySelector('[data-dial-highlight]')?.addEventListener('click', () => {
      pinnedDial = idx;
      hooks.onHighlightAxis?.(a);
    });
    syncLinkedChips(a);
  }

  function renderDials() {
    if (!dialsGrid || !axes.length) return;
    dialsGrid.innerHTML = axes.map((a, idx) => `
      <button type="button" class="dial-card ${idx === pinnedDial ? 'is-active' : ''}" role="tab" data-dial-idx="${idx}" data-axis-id="${escHtml(a.id)}" style="--dial-accent:${escHtml(AXIS_ACCENTS[a.id] || '#1d5c63')}" aria-selected="${idx === pinnedDial ? 'true' : 'false'}" aria-pressed="${idx === pinnedDial ? 'true' : 'false'}">
        <span class="dial-card__top">
          <span class="dial-card__num">0${idx + 1}</span>
          <span class="dial-card__short">${escHtml(bi(a.short_en || a.axis_en, a.short_zh || a.axis_zh))}</span>
        </span>
        <span class="dial-card__demand">${escHtml(bi(a.demand_en, a.demand_zh))}</span>
      </button>
    `).join('');

    const cards = [...dialsGrid.querySelectorAll('[data-dial-idx]')];
    function highlight(idx) {
      cards.forEach((c, i) => c.classList.toggle('is-active', i === idx));
      renderDialDetail(idx);
    }
    function commit(idx) {
      pinnedDial = idx;
      cards.forEach((el, i) => {
        el.setAttribute('aria-pressed', i === pinnedDial ? 'true' : 'false');
        el.setAttribute('aria-selected', i === pinnedDial ? 'true' : 'false');
      });
      highlight(idx);
    }
    cards.forEach((c) => {
      const idx = Number(c.getAttribute('data-dial-idx'));
      c.addEventListener('mouseenter', () => highlight(idx));
      c.addEventListener('focus', () => highlight(idx));
      c.addEventListener('mouseleave', () => highlight(pinnedDial));
      c.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          const nxt = (idx + 1) % cards.length;
          commit(nxt);
          cards[nxt].focus();
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          const prev = (idx - 1 + cards.length) % cards.length;
          commit(prev);
          cards[prev].focus();
        } else if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          commit(idx);
        } else if (e.key === 'Escape') {
          highlight(pinnedDial);
        }
      });
      c.addEventListener('click', () => commit(idx));
    });
    highlight(pinnedDial);
  }

  function renderChips() {
    if (!chipsGrid) return;
    const byCode = new Map((manifest.seasons || []).map((s) => [s.code, s]));
    chipsGrid.innerHTML = CURATED_SAMPLE_CODES.map((code) => {
      const s = byCode.get(code);
      const href = buildPageUrl('./tournaments.html', { season: seasonSlug(code) });
      const meta = s ? `${s.n_entrants} · ${fmtNum(s.n_games)}g` : '';
      return `
        <a class="season-chip" data-chip-code="${escHtml(code)}" href="${escHtml(href)}">
          <span class="season-chip__name">${escHtml(seasonName(code))}</span>
          <span class="season-chip__meta">${escHtml(meta)} →</span>
        </a>
      `;
    }).join('');
    syncLinkedChips(axes[activeDial]);
  }

  function renderAll() {
    renderChips();
    renderDials();
  }
  renderAll();
  window.addEventListener('ga:langchange', renderAll);
}

/* ---------- Band 5: Contrast Effects ---------- */
function initContrastEffects(research, records) {
  const bumpEl = document.getElementById('ga-home-bump');
  const ffaEl = document.getElementById('ga-home-ffa');
  const ffaSheet = document.getElementById('ga-ffa-sheet');
  const sheetBody = document.getElementById('ga-effects-sheet-body');
  const sheetDetails = document.getElementById('ga-effects-sheet-details');
  const sheetTabs = [...document.querySelectorAll('[data-sheet-tab]')];
  let activeTab = 'serving';
  let pinnedModel = null;
  let pinnedAxis = null;

  function renderSheet() {
    if (!sheetBody) return;
    sheetTabs.forEach((b) => {
      const on = b.getAttribute('data-sheet-tab') === activeTab;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    if (activeTab === 'serving') {
      renderServingContrastSvg(sheetBody, research, records, { limit: 12 });
    } else if (activeTab === 'harness') {
      renderHarnessDumbbellSvg(sheetBody, research, records);
    } else {
      renderExternalMatrix(sheetBody, research);
    }
  }

  function renderBump() {
    const hiCodes = pinnedAxis?.bump_codes || [];
    const hiLabel = pinnedAxis ? bi(pinnedAxis.axis_en, pinnedAxis.axis_zh) : '';
    renderBumpChart(bumpEl, research, records, {
      pinnedModel,
      highlightCodes: hiCodes,
      highlightLabel: hiLabel,
      onClearHighlight: () => {
        pinnedAxis = null;
        ffaSheet?.classList.remove('is-axis-lit');
        renderBump();
      },
      onModelSelect: (m) => {
        window.location.href = modelHubUrl(records, m, 'E1-r1');
      },
    });
  }

  function renderCharts() {
    renderBump();
    renderFfaScatterSvg(ffaEl, research, records);
    syncFfaAxisHighlight();
    renderSheet();
  }

  function syncFfaAxisHighlight() {
    const isFormat = pinnedAxis?.id === 'format';
    ffaSheet?.classList.toggle('is-axis-lit', isFormat);
    const head = ffaSheet?.querySelector('.chart-sheet__head');
    if (!head) return;
    let btn = head.querySelector('#ga-ffa-clear-hi');
    if (isFormat) {
      const zh = getLang() === 'zh';
      if (!btn) {
        btn = document.createElement('button');
        btn.type = 'button';
        btn.id = 'ga-ffa-clear-hi';
        btn.className = 'btn btn--ghost btn--sm';
        btn.addEventListener('click', () => {
          pinnedAxis = null;
          syncFfaAxisHighlight();
          renderBump();
        });
        head.appendChild(btn);
      }
      btn.textContent = zh ? '清除维度高亮' : 'Clear axis highlight';
    } else if (btn) {
      btn.remove();
    }
  }

  sheetTabs.forEach((b) => {
    b.addEventListener('click', () => {
      activeTab = b.getAttribute('data-sheet-tab');
      renderSheet();
    });
  });

  renderCharts();
  window.addEventListener('ga:langchange', renderCharts);

  return {
    setPinnedModel: (name) => {
      pinnedModel = name;
      renderBump();
    },
    setHighlightedAxis: (axis, scroll = false) => {
      pinnedAxis = axis || null;
      renderBump();
      const isFormat = pinnedAxis?.id === 'format';
      syncFfaAxisHighlight();
      if (pinnedAxis?.id === 'timing') {
        activeTab = 'external';
        if (sheetDetails) sheetDetails.open = true;
        renderSheet();
      }
      if (scroll) {
        const target = isFormat ? (ffaSheet || document.getElementById('effects')) : document.getElementById('effects');
        target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    },
  };
}

/* ---------- Band 7: Technical Details (Collapsed by Default) ---------- */
function initTechnicalDetails(mcp) {
  const groupsEl = document.getElementById('ga-mcp-groups');
  const tabsEl = document.getElementById('ga-trace-tabs');
  const logEl = document.getElementById('ga-trace-log');
  if (!groupsEl || !mcp) return;

  const traceKeys = Object.keys(mcp.transcripts || {});
  let activeTrace = traceKeys[0] || '';

  function renderGroups() {
    const zh = getLang() === 'zh';
    const allGroups = [
      ...(mcp.public_groups || []).map((g) => ({
        name: bi(g.name_en, g.name_zh),
        tools: (g.tools || []).map((x) => x.name),
      })),
      {
        name: zh ? '多代理委派工具' : 'Sub-Agent Delegation',
        tools: (mcp.delegation_tools || []).map((x) => x.name),
      },
    ];
    groupsEl.innerHTML = allGroups.map((g) => `
      <div class="mcp-group-card">
        <div class="mcp-group-card__head">
          <span class="mcp-group-card__name">${escHtml(g.name)}</span>
          <span class="mono" style="font-size:0.70rem;color:var(--teal)">${g.tools.length}</span>
        </div>
        <div class="mcp-tool-list">
          ${g.tools.map((n) => `<span class="mcp-tool-pill">${escHtml(n)}</span>`).join('')}
        </div>
      </div>
    `).join('');
  }

  function renderTrace() {
    if (!tabsEl || !logEl || !activeTrace) return;
    const zh = getLang() === 'zh';
    tabsEl.innerHTML = traceKeys.map((k) => `
      <button type="button" class="pill-btn ${k === activeTrace ? 'is-active' : ''}" data-trace-key="${escHtml(k)}">${escHtml(traceLabel(k))}</button>
    `).join('');
    tabsEl.querySelectorAll('[data-trace-key]').forEach((b) => {
      b.addEventListener('click', () => {
        activeTrace = b.getAttribute('data-trace-key');
        renderTrace();
      });
    });

    const tr = mcp.transcripts[activeTrace];
    if (!tr) return;
    function formatSeat(code) {
      const m = /^P([0-3])$/i.exec(String(code || '').trim());
      if (!m) return String(code || '').trim();
      const letter = ['A', 'B', 'C', 'D'][Number(m[1])] || m[1];
      return zh ? `座位 ${letter}` : `Seat ${letter}`;
    }
    function cleanTraceActor(actor) {
      const raw = String(actor || '').trim();
      const parts = raw.split('/');
      if (parts.length === 2 && parts[1] === 'root') return formatSeat(parts[0]);
      if (parts.length === 2) return `${formatSeat(parts[0])} · ${parts[1]}`;
      return formatSeat(raw);
    }
    function cleanTraceReceipt(receipt) {
      const r = String(receipt || '').trim();
      if (!r) return '';
      if (r.includes('send_lt_1')) return zh ? '兵力不足' : 'insufficient troops';
      if (r.includes('accepted')) return zh ? '已受理' : 'accepted';
      if (r.includes('rejected')) return zh ? '已拒绝' : 'rejected';
      return r.replace(/_/g, ' ');
    }
    function cleanTraceData(data) {
      if (!data || typeof data !== 'object') return '';
      const seatWord = zh ? '座位' : 'Seat';
      const letters = ['A', 'B', 'C', 'D'];
      const raw = JSON.stringify(data)
        .replace(/mcp-game-0*(\d+)/gi, 'match-$1')
        .replace(/\bteam\s+P([0-3])\b/gi, (_, n) => `${seatWord} ${letters[Number(n)] || n}`)
        .replace(/\bP([0-3])\b/g, (_, n) => `${seatWord} ${letters[Number(n)] || n}`)
        .replace(/,\s*root\./gi, ', lead agent.')
        .replace(/\/root\b/gi, '');
      return raw.slice(0, 110);
    }
    const samples = (tr.samples || []).slice(0, 14);
    logEl.innerHTML = `
      <div style="margin-bottom:8px;color:var(--brass)">${escHtml(traceLabel(activeTrace))} · ${tr.n_total} ${zh ? '次操作' : 'ops'} (${tr.n_applied} ${zh ? '生效' : 'applied'} / ${tr.n_rejected} ${zh ? '拒绝' : 'rejected'})</div>
      ${samples.map((s) => {
        const cls = s.state === 'rejected' ? 'trace-step__rej' : 'trace-step__ok';
        const stateLbl = s.state === 'rejected' ? (zh ? '拒绝' : 'rejected') : (zh ? '生效' : 'applied');
        const recLbl = cleanTraceReceipt(s.receipt);
        const dataStr = cleanTraceData(s.data);
        return `<div class="trace-step"><span style="color:var(--brass)">t${s.tick}</span> ${escHtml(cleanTraceActor(s.actor))} · <strong>${escHtml(s.type)}</strong> · <span class="${cls}">${escHtml(stateLbl)}</span> ${recLbl ? `(${escHtml(recLbl)})` : ''} <span style="opacity:0.78">${escHtml(dataStr)}</span></div>`;
      }).join('')}
    `;
  }

  renderGroups();
  renderTrace();
  window.addEventListener('ga:langchange', () => {
    renderGroups();
    renderTrace();
  });
}

boot().catch((err) => {
  console.error('[GeneralsArena] Overview boot error:', err);
});
