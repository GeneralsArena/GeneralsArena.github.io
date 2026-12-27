import {
  initShell,
  fetchJSON,
  escHtml,
  fmtNum,
  captureFlip,
  playFlip,
  entrantVariantTag,
  entrantFlipKey,
  trapDialogFocus,
  buildPageUrl,
} from './shell.js';
import { getLang, bi, syncLinks } from './i18n.js';
import {
  resolveModelId,
  renderTrajectoryChart,
  renderBumpChart,
  renderServingContrastSvg,
  renderHarnessDumbbellSvg,
  renderFfaScatterSvg,
  renderExternalMatrix,
} from './charts.js';
import {
  TRAJ_LABELS,
  seasonSlug,
  seasonCodeFromParam,
  seasonName,
  seasonShort,
  seasonDesc,
  circuitName,
  circuitDesc,
  replayTitle,
  formatLabel,
  promptTierLabel,
  stressFamilyLabel,
} from './naming.js';

const TOURN_SECTIONS = [
  { id: 'seasons', en: 'Seasons', zh: '赛季榜单' },
  { id: 'trajectories', en: 'Trajectories', zh: '演进轨迹' },
  { id: 'attribution', en: 'Attribution', zh: '全栈归因' },
  { id: 'comparator', en: 'Comparator', zh: '两两对比' },
  { id: 'figures', en: 'Figures', zh: '图表与模拟' },
];

async function boot() {
  initShell('tournaments', TOURN_SECTIONS);

  const [manifest, records, research, sim] = await Promise.all([
    fetchJSON('assets/data/manifest.json'),
    fetchJSON('assets/data/records.json'),
    fetchJSON('assets/data/research.json'),
    fetchJSON('assets/data/simulation.json'),
  ]);

  const params = new URLSearchParams(window.location.search);
  const h2hCtl = initH2HComparator(manifest, records, params);
  const standingsCtl = initCircuitsAndStandings(manifest, records, h2hCtl, params);
  initTrajectoriesSection(research, records, standingsCtl);
  const attrCtl = initAttributionSection(research, records, params);
  const simCtl = initSimAndFigures(sim, manifest.figures || [], params);

  // Handle ?entrant= or ?model= deep-links
  const qEntrant = params.get('entrant');
  const qModel = params.get('model');
  const qSeasonCode = seasonCodeFromParam(params.get('season'));
  const qSeasonIdx = qSeasonCode ? records.seasonCodes.indexOf(qSeasonCode) : -1;
  let openedDossier = false;
  if (qEntrant !== null && qEntrant !== '') {
    const tok = qEntrant.trim();
    let ent = null;
    if (qSeasonIdx >= 0) {
      ent = records.entrants.find((e) => e[0] === qSeasonIdx && String(e[10]) === tok) || null;
    }
    if (!ent && /^\d+$/.test(tok) && records.entrants[Number(tok)]) {
      ent = records.entrants[Number(tok)];
    }
    if (!ent) {
      ent = records.entrants.find((e) => String(e[10]) === tok) || null;
    }
    if (ent) {
      standingsCtl.openDossierForModel(ent[1], String(ent[10]), ent[0], false);
      openedDossier = true;
    }
  }
  if (!openedDossier && qModel !== null && qModel !== '') {
    let modelIdx = null;
    if (/^\d+$/.test(qModel.trim())) {
      const parsed = Number(qModel.trim());
      if (records.models[parsed]) modelIdx = parsed;
    } else {
      modelIdx = resolveModelId(records, qModel);
    }
    if (modelIdx !== null && modelIdx !== undefined) {
      standingsCtl.openDossierForModel(modelIdx, null, null, false);
      openedDossier = true;
    }
  }
  syncLinks();

  if (!window.location.hash && !openedDossier) {
    if (h2hCtl?.hasDeepLink) {
      document.getElementById('comparator')?.scrollIntoView({ behavior: 'auto', block: 'start' });
    } else if (attrCtl?.hasDeepLink) {
      document.getElementById('attribution')?.scrollIntoView({ behavior: 'auto', block: 'start' });
    } else if (simCtl?.hasDeepLink) {
      document.getElementById('figures')?.scrollIntoView({ behavior: 'auto', block: 'start' });
    } else if (standingsCtl?.hasDeepLink) {
      document.getElementById('seasons')?.scrollIntoView({ behavior: 'auto', block: 'start' });
    }
  }

  window.addEventListener('popstate', () => {
    const next = new URLSearchParams(window.location.search);
    standingsCtl?.syncFromParams?.(next);
    attrCtl?.syncFromParams?.(next);
    h2hCtl?.syncFromParams?.(next);
    simCtl?.syncFromParams?.(next);
  });
}

/* =========================================================================
   1. Four Circuits + 16 Seasons + Seat-Swap Calibration + Slide-Over Dossier
   ========================================================================= */
function initCircuitsAndStandings(manifest, records, h2hCtl, params = new URLSearchParams()) {
  const circuitsEl = document.getElementById('ga-circuits-grid');
  const pillsEl = document.getElementById('ga-season-pills');
  const metaEl = document.getElementById('ga-season-meta');
  const lbEl = document.getElementById('ga-season-lb');
  const searchEl = document.getElementById('ga-season-search');
  const drawerBg = document.getElementById('ga-dossier-drawer');
  const drawerBody = document.getElementById('ga-dossier-body');

  if (!circuitsEl || !lbEl) return { openDossierForModel: () => {}, openDossierByName: () => {} };

  const seasonByCode = new Map((manifest.seasons || []).map((s, idx) => [s.code, { ...s, sIdx: idx }]));
  const decodedParam = seasonCodeFromParam(params.get('season'));
  const hasDeepLink = Boolean(decodedParam && seasonByCode.has(decodedParam));
  let activeSeasonCode = (decodedParam && seasonByCode.has(decodedParam))
    ? decodedParam
    : manifest.seasons[0].code;
  let activeCircuitId = seasonByCode.get(activeSeasonCode).circuit_id;

  // Map model index -> featured replays
  const replaysByModel = new Map();
  for (const rep of (manifest.replayManifest || [])) {
    for (const pl of (rep.players || [])) {
      const mId = resolveModelId(records, pl.model);
      if (mId === null || mId === undefined) continue;
      if (!replaysByModel.has(mId)) replaysByModel.set(mId, []);
      const arr = replaysByModel.get(mId);
      if (!arr.some((x) => x.id === rep.id)) arr.push(rep);
    }
  }

  let lastFocus = null;
  let activeDossierModelIdx = null;
  let activeDossierEntrantId = null;
  let activeDossierSeasonIdx = null;

  function closeDossier() {
    if (!drawerBg?.classList.contains('is-open')) return;
    drawerBg.classList.remove('is-open');
    drawerBg.setAttribute('aria-hidden', 'true');
    drawerBg.inert = true;
    activeDossierModelIdx = null;
    activeDossierEntrantId = null;
    activeDossierSeasonIdx = null;
    if (window.history?.replaceState) {
      const url = new URL(window.location.href);
      url.searchParams.delete('model');
      url.searchParams.delete('entrant');
      window.history.replaceState({}, '', url.toString());
    }
    lastFocus?.focus?.();
  }

  function openDossierForModel(modelIdx, highlightEntrantId = null, highlightSeasonIdx = null, updateUrl = true) {
    const modelObj = records.models[modelIdx];
    if (!modelObj || !drawerBg || !drawerBody) return;
    const zh = getLang() === 'zh';
    lastFocus = document.activeElement;
    activeDossierModelIdx = modelIdx;
    activeDossierEntrantId = highlightEntrantId;
    activeDossierSeasonIdx = highlightSeasonIdx;

    if (updateUrl && window.history?.replaceState) {
      const url = new URL(window.location.href);
      url.searchParams.set('model', String(modelIdx));
      if (highlightEntrantId !== null && highlightEntrantId !== '') url.searchParams.set('entrant', String(highlightEntrantId));
      else url.searchParams.delete('entrant');
      if (highlightSeasonIdx !== null && records.seasonCodes[highlightSeasonIdx]) {
        url.searchParams.set('season', seasonSlug(records.seasonCodes[highlightSeasonIdx]));
      }
      window.history.replaceState({}, '', url.toString());
    }

    const appearances = records.entrants
      .filter((e) => e[1] === modelIdx)
      .sort((a, b) => a[0] - b[0]);
    const best = appearances.length ? [...appearances].sort((a, b) => b[3] - a[3])[0] : null;
    const totalGames = appearances.reduce((s, e) => s + (e[5] || 0), 0);
    const reps = (replaysByModel.get(modelIdx) || []).slice(0, 6);

    drawerBody.innerHTML = `
      <div class="modal-head">
        <div>
          <h3 id="ga-dossier-title">${escHtml(modelObj.short)}</h3>
          <div class="mono" style="font-size:0.74rem;color:var(--muted);margin-top:4px">${escHtml(modelObj.base)}</div>
        </div>
        <button type="button" class="modal-close" id="ga-drawer-close" aria-label="${zh ? '关闭' : 'Close'}">×</button>
      </div>
      <div class="kv-grid">
        <div class="kv-box"><div class="kv-box__k">${zh ? '参评配置' : 'Entries'}</div><div class="kv-box__v mono">${appearances.length}</div></div>
        <div class="kv-box"><div class="kv-box__k">${zh ? '最高评分' : 'Peak Rating'}</div><div class="kv-box__v mono">${best ? best[3].toFixed(1) : '—'}</div></div>
        <div class="kv-box"><div class="kv-box__k">${zh ? '累计局数' : 'Total Games'}</div><div class="kv-box__v mono">${fmtNum(totalGames)}</div></div>
      </div>

      <h4 style="margin:14px 0 8px;font-family:var(--font-serif);font-size:1.02rem">${zh ? '跨赛季与全栈战绩' : 'Cross-Season & Stack Standings'}</h4>
      <div class="table-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th>${zh ? '赛季' : 'Season'}</th>
              <th>#</th>
              <th>${zh ? '配置栈' : 'Stack'}</th>
              <th style="text-align:right">${zh ? '评分' : 'Rating'}</th>
            </tr>
          </thead>
          <tbody>
            ${appearances.map((e) => {
              const code = records.seasonCodes[e[0]];
              const stack = [records.harnesses[e[6]], records.backends[e[7]], records.precisions[e[8]]].filter(Boolean).join(' · ');
              const tag = entrantVariantTag(records, e);
              const isMatchEnt = highlightEntrantId !== null && highlightEntrantId !== ''
                && String(e[10]) === String(highlightEntrantId)
                && (highlightSeasonIdx === null || e[0] === highlightSeasonIdx);
              return `
                <tr class="${isMatchEnt ? 'is-highlight-row' : ''}">
                  <td>
                    <button type="button" class="jump-link" style="border:0;background:none;padding:0;cursor:pointer;font-size:0.80rem" data-jump-season="${escHtml(code)}">${escHtml(seasonShort(code))}</button>
                  </td>
                  <td class="mono">#${e[2]}</td>
                  <td class="mono" style="font-size:0.71rem;color:var(--sub)">${escHtml(stack)}${tag ? ` · ${escHtml(tag)}` : ''}</td>
                  <td class="mono" style="text-align:right;font-weight:700">${e[3].toFixed(1)}</td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>

      ${reps.length ? `
        <h4 style="margin:18px 0 8px;font-family:var(--font-serif);font-size:1.02rem">${zh ? '相关实录回放' : 'Featured Replays'}</h4>
        <div style="display:flex;flex-direction:column;gap:8px">
          ${reps.map((r) => `
            <a class="season-chip" href="${escHtml(buildPageUrl('./replays.html', { replay: r.id }))}">
              <span class="season-chip__name">${escHtml(replayTitle(r))}</span>
              <span class="season-chip__meta">${r.total_ticks}t →</span>
            </a>
          `).join('')}
        </div>
      ` : ''}

      <div style="margin-top:20px;display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap">
        <button type="button" class="btn btn--teal btn--sm" id="ga-drawer-h2h">${zh ? '载入两两对比器' : 'Load in H2H Comparator'}</button>
      </div>
    `;

    drawerBg.classList.add('is-open');
    drawerBg.setAttribute('aria-hidden', 'false');
    drawerBg.inert = false;
    document.getElementById('ga-drawer-close')?.addEventListener('click', closeDossier);
    document.getElementById('ga-drawer-h2h')?.addEventListener('click', () => {
      closeDossier();
      h2hCtl.selectModelA(modelIdx);
      document.getElementById('comparator')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    drawerBody.querySelectorAll('[data-jump-season]').forEach((b) => {
      b.addEventListener('click', () => {
        const sc = b.getAttribute('data-jump-season');
        closeDossier();
        selectSeason(sc, true);
      });
    });
    document.getElementById('ga-drawer-close')?.focus();
  }

  drawerBg?.addEventListener('click', (e) => { if (e.target === drawerBg) closeDossier(); });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && drawerBg?.classList.contains('is-open')) closeDossier();
    if (drawerBg?.classList.contains('is-open')) trapDialogFocus(drawerBg, e);
  });

  function selectSeason(code, updateUrl = true) {
    if (!seasonByCode.has(code)) return;
    activeSeasonCode = code;
    activeCircuitId = seasonByCode.get(code).circuit_id;
    if (updateUrl && window.history?.replaceState) {
      const url = new URL(window.location.href);
      url.searchParams.set('season', seasonSlug(code));
      url.searchParams.delete('tab');
      url.searchParams.delete('pair');
      url.hash = '';
      window.history.replaceState({}, '', url.toString());
    }
    renderAll();
  }

  function renderCircuits() {
    const zh = getLang() === 'zh';
    circuitsEl.innerHTML = (manifest.circuits || []).map((c, idx) => {
      const games = c.season_codes.reduce((s, code) => s + (seasonByCode.get(code)?.n_games || 0), 0);
      return `
        <button type="button" class="circuit-card ${c.id === activeCircuitId ? 'is-active' : ''}" data-cid="${escHtml(c.id)}" aria-pressed="${c.id === activeCircuitId ? 'true' : 'false'}">
          <span class="circuit-card__kicker">${zh ? `赛道 0${idx + 1}` : `Circuit 0${idx + 1}`}</span>
          <span class="circuit-card__title">${escHtml(circuitName(c.id))}</span>
          <p class="circuit-card__desc">${escHtml(circuitDesc(c.id))}</p>
          <span class="circuit-card__meta">${c.season_codes.length} ${zh ? '赛季' : 'seasons'} · ${fmtNum(games)} ${zh ? '局' : 'matches'}</span>
        </button>
      `;
    }).join('');
    circuitsEl.querySelectorAll('[data-cid]').forEach((b) => {
      b.addEventListener('click', () => {
        const cid = b.getAttribute('data-cid');
        const c = manifest.circuits.find((x) => x.id === cid);
        if (c?.season_codes?.length) selectSeason(c.season_codes[0], true);
      });
    });
  }

  function renderPills() {
    const c = manifest.circuits.find((x) => x.id === activeCircuitId) || manifest.circuits[0];
    pillsEl.innerHTML = (c.season_codes || []).map((code) => `
      <button type="button" class="pill-btn ${code === activeSeasonCode ? 'is-active' : ''}" data-scode="${escHtml(code)}" aria-pressed="${code === activeSeasonCode ? 'true' : 'false'}">${escHtml(seasonName(code))}</button>
    `).join('');
    pillsEl.querySelectorAll('[data-scode]').forEach((b) => {
      b.addEventListener('click', () => selectSeason(b.getAttribute('data-scode'), true));
    });
  }

  function renderLeaderboard() {
    const zh = getLang() === 'zh';
    const season = seasonByCode.get(activeSeasonCode);
    if (!season) return;

    const ledgerHref = buildPageUrl('./replays.html', { season: seasonSlug(season.code) }) + '#ledger';
    metaEl.innerHTML = `
      <div>
        <strong style="font-family:var(--font-serif);font-size:1.08rem;color:var(--ink)">${escHtml(seasonName(season.code))}</strong>
        <div style="font-size:0.83rem;color:var(--sub);margin-top:3px">${escHtml(seasonDesc(season.code))}</div>
      </div>
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
        <span class="tag-chip tag-chip--teal">${escHtml(formatLabel(season.format))} · ${escHtml(season.board)}</span>
        <span class="tag-chip">${season.n_entrants} ${zh ? '选手' : 'entrants'} · ${fmtNum(season.n_games)} ${zh ? '局' : 'matches'}</span>
        <a class="jump-link" href="${escHtml(ledgerHref)}">${zh ? '查看对局记录' : 'Match ledger'} →</a>
      </div>
    `;

    // Special display for Seat-Swap Calibration (E4a) 8x10 paired series
    if (season.code === 'E4a' && records.e4a_pairs?.length) {
      lbEl.innerHTML = `
        <div class="e4a-grid">
          ${records.e4a_pairs.map((p) => `
            <div class="e4a-card">
              <div class="e4a-card__head">
                <div>
                  <strong>${escHtml(p.model_a)}</strong> <span style="color:var(--muted)">vs</span> <strong>${escHtml(p.model_b)}</strong>
                </div>
                <span class="mono" style="font-weight:700;color:var(--teal)">${p.wins_a}–${p.wins_b}${p.ties ? `–${p.ties}` : ''}</span>
              </div>
              <div class="e4a-dots">
                ${(p.games || []).map((g, i) => {
                  const cls = g.winner_side === 1 ? 'e4a-dot--a' : (g.winner_side === 2 ? 'e4a-dot--b' : 'e4a-dot--t');
                  const tag = g.winner_side === 1 ? 'A' : (g.winner_side === 2 ? 'B' : 'T');
                  return `<span class="e4a-dot ${cls}" title="${escHtml(`${g.game_id} · ${g.ticks}t`)}">#${i + 1} ${tag}</span>`;
                }).join('')}
              </div>
            </div>
          `).join('')}
        </div>
      `;
      return;
    }

    const sIdx = records.seasonCodes.indexOf(season.code);
    const q = (searchEl?.value || '').trim().toLowerCase();
    const list = records.entrants
      .filter((e) => e[0] === sIdx)
      .sort((a, b) => a[2] - b[2])
      .filter((e) => {
        if (!q) return true;
        const m = records.models[e[1]]?.short || '';
        const h = records.harnesses[e[6]] || '';
        const bk = records.backends[e[7]] || '';
        const pr = records.precisions[e[8]] || '';
        return `${m} ${h} ${bk} ${pr}`.toLowerCase().includes(q);
      });

    if (!list.length) {
      lbEl.innerHTML = `<div style="padding:24px;text-align:center;color:var(--muted)">${zh ? '没有符合筛选条件的参赛者。' : 'No entrants match your filter.'}</div>`;
      return;
    }

    const minR = Math.min(...list.map((e) => e[3] - e[4]), 500);
    const maxR = Math.max(...list.map((e) => e[3] + e[4]), 1500);
    const pct = (v) => Math.max(0, Math.min(100, ((v - minR) / Math.max(1, maxR - minR)) * 100));

    const prevRects = captureFlip(lbEl);
    lbEl.innerHTML = `
      <div class="table-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th>#</th>
              <th>${zh ? '模型' : 'Model'}</th>
              <th>${zh ? '系统栈' : 'System Stack'}</th>
              <th>${zh ? '局数' : 'Games'}</th>
              <th>${zh ? 'Lapse-BT 评分 (±2<span class="no-upper">σ</span>)' : 'Lapse-BT Rating (±2<span class="no-upper">σ</span>)'}</th>
            </tr>
          </thead>
          <tbody>
            ${list.map((e) => {
              const mName = records.models[e[1]]?.short || `#${e[1]}`;
              const stack = [records.harnesses[e[6]], records.backends[e[7]], records.precisions[e[8]]].filter(Boolean).join(' · ');
              const tag = entrantVariantTag(records, e);
              const lo = pct(e[3] - e[4]);
              const hi = pct(e[3] + e[4]);
              const mid = pct(e[3]);
              return `
                <tr data-flip-key="${escHtml(entrantFlipKey(records, e))}" data-open-mid="${e[1]}" data-open-eid="${escHtml(String(e[10] || ''))}" tabindex="0" role="button" style="cursor:pointer">
                  <td class="mono" style="font-weight:700;color:var(--muted)">#${e[2]}</td>
                  <td><strong>${escHtml(mName)}</strong></td>
                  <td class="mono" style="font-size:0.74rem;color:var(--sub)">${escHtml(stack)}${tag ? ` <span class="tag-chip" style="margin-left:4px">${escHtml(tag)}</span>` : ''}</td>
                  <td class="mono">${e[5]}</td>
                  <td>
                    <div class="rating-bar-wrap">
                      <div class="rating-bar-track">
                        <div class="rating-bar-fill" style="width:${mid.toFixed(1)}%"></div>
                        <div class="rating-bar-band" style="left:${lo.toFixed(1)}%;width:${Math.max(1, hi - lo).toFixed(1)}%"></div>
                        <div class="rating-bar-dot" style="left:${mid.toFixed(1)}%"></div>
                      </div>
                      <span class="mono" style="font-weight:700;min-width:90px;text-align:right">${e[3].toFixed(1)} <span style="color:var(--muted);font-weight:500">±${e[4].toFixed(0)}</span></span>
                    </div>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
    playFlip(lbEl, prevRects);

    lbEl.querySelectorAll('tr[data-open-mid]').forEach((tr) => {
      const mid = Number(tr.getAttribute('data-open-mid'));
      const eid = tr.getAttribute('data-open-eid') || null;
      const sIdx = records.seasonCodes.indexOf(activeSeasonCode);
      tr.addEventListener('click', () => openDossierForModel(mid, eid, sIdx >= 0 ? sIdx : null, true));
      tr.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDossierForModel(mid, eid, sIdx >= 0 ? sIdx : null, true); }
      });
    });
  }

  function renderAll() {
    renderCircuits();
    renderPills();
    renderLeaderboard();
    if (activeDossierModelIdx !== null) openDossierForModel(activeDossierModelIdx, activeDossierEntrantId, activeDossierSeasonIdx, false);
  }

  searchEl?.addEventListener('input', renderLeaderboard);
  renderAll();
  window.addEventListener('ga:langchange', renderAll);

  return {
    hasDeepLink,
    openDossierForModel,
    openDossierByName: (name) => {
      const id = resolveModelId(records, name);
      if (id !== null && id !== undefined) openDossierForModel(id, null, null, true);
    },
    syncFromParams(nextParams) {
      const sc = seasonCodeFromParam(nextParams.get('season'));
      if (sc && seasonByCode.has(sc)) {
        activeSeasonCode = sc;
        activeCircuitId = seasonByCode.get(sc).circuit_id;
      } else {
        activeSeasonCode = manifest.seasons[0].code;
        activeCircuitId = seasonByCode.get(activeSeasonCode).circuit_id;
      }
      renderCircuits();
      renderPills();
      renderLeaderboard();
      const qE = nextParams.get('entrant');
      const qM = nextParams.get('model');
      const sIdx = sc ? records.seasonCodes.indexOf(sc) : -1;
      let opened = false;
      if (qE !== null && qE !== '') {
        const tok = qE.trim();
        let ent = sIdx >= 0 ? (records.entrants.find((e) => e[0] === sIdx && String(e[10]) === tok) || null) : null;
        if (!ent && /^\d+$/.test(tok) && records.entrants[Number(tok)]) ent = records.entrants[Number(tok)];
        if (!ent) ent = records.entrants.find((e) => String(e[10]) === tok) || null;
        if (ent) {
          openDossierForModel(ent[1], String(ent[10]), ent[0], false);
          opened = true;
        }
      }
      if (!opened && qM !== null && qM !== '') {
        const tok = qM.trim();
        const mid = /^\d+$/.test(tok) ? (records.models[Number(tok)] ? Number(tok) : null) : resolveModelId(records, tok);
        if (mid !== null && mid !== undefined) {
          openDossierForModel(mid, null, null, false);
          opened = true;
        }
      }
      if (!opened && drawerBg?.classList.contains('is-open')) {
        drawerBg.classList.remove('is-open');
        drawerBg.setAttribute('aria-hidden', 'true');
        drawerBg.inert = true;
        activeDossierModelIdx = null;
        activeDossierEntrantId = null;
        activeDossierSeasonIdx = null;
      }
    },
  };
}

/* =========================================================================
   2. Trajectories (4 Championship Runs) + Bump Chart + 4P FFA Scatter
   ========================================================================= */
function initTrajectoriesSection(research, records, standingsCtl) {
  const trajTabsEl = document.getElementById('ga-traj-tabs');
  const trajModeEl = document.getElementById('ga-traj-mode');
  const trajHost = document.getElementById('ga-traj-chart');
  const bumpHost = document.getElementById('ga-tourn-bump');
  const ffaHost = document.getElementById('ga-tourn-ffa');

  const keys = Object.keys(TRAJ_LABELS).filter((k) => research?.trajectories?.[k]);
  let activeKey = keys[0] || 'e1_r1';
  let mode = 'rating';

  function render() {
    const zh = getLang() === 'zh';
    if (trajTabsEl) {
      trajTabsEl.innerHTML = keys.map((k) => `
        <button type="button" class="pill-btn ${k === activeKey ? 'is-active' : ''}" data-tkey="${k}">${escHtml(bi(TRAJ_LABELS[k].en, TRAJ_LABELS[k].zh))}</button>
      `).join('');
      trajTabsEl.querySelectorAll('[data-tkey]').forEach((b) => {
        b.addEventListener('click', () => { activeKey = b.getAttribute('data-tkey'); render(); });
      });
    }
    if (trajModeEl) {
      trajModeEl.innerHTML = `
        <button type="button" class="seg-btn ${mode === 'rating' ? 'is-active' : ''}" data-tmode="rating">${zh ? '评分' : 'Rating'}</button>
        <button type="button" class="seg-btn ${mode === 'rank' ? 'is-active' : ''}" data-tmode="rank">${zh ? '排名' : 'Rank'}</button>
      `;
      trajModeEl.querySelectorAll('[data-tmode]').forEach((b) => {
        b.addEventListener('click', () => { mode = b.getAttribute('data-tmode'); render(); });
      });
    }
    if (trajHost && research?.trajectories?.[activeKey]) {
      renderTrajectoryChart(trajHost, research.trajectories[activeKey], records, {
        mode,
        seasonCode: TRAJ_LABELS[activeKey].code,
        onModelSelect: (m) => standingsCtl.openDossierByName(m),
      });
    }
    if (bumpHost) {
      renderBumpChart(bumpHost, research, records, {
        onModelSelect: (m) => standingsCtl.openDossierByName(m),
      });
    }
    if (ffaHost) {
      renderFfaScatterSvg(ffaHost, research, records, {
        onModelSelect: (m) => standingsCtl.openDossierByName(m),
      });
    }
  }

  render();
  window.addEventListener('ga:langchange', render);
}

/* =========================================================================
   3. Full-Stack Attribution (Serving / Harness / Prompt Tiers / External)
   ========================================================================= */
function initAttributionSection(research, records, params = new URLSearchParams()) {
  const tabs = [...document.querySelectorAll('[data-attr-tab]')];
  const host = document.getElementById('ga-attr-body');
  if (!host) return { hasDeepLink: false };
  const validTabs = new Set(['serving', 'harness', 'prompt', 'external']);
  const qTab = params.get('tab');
  const hasDeepLink = validTabs.has(qTab);
  let active = hasDeepLink ? qTab : 'serving';

  function renderPromptStudy() {
    const zh = getLang() === 'zh';
    const ps = research?.prompt_study;
    if (!ps) return;
    host.innerHTML = `
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;margin-bottom:16px">
        ${(ps.tiers || []).map((tier) => `
          <div class="kv-box">
            <div class="kv-box__k">${escHtml(promptTierLabel(tier.code))}</div>
            <div class="kv-box__v mono">${Number(tier.e2p_mean).toFixed(1)} <span style="font-size:0.74rem;font-weight:500;color:var(--muted)">(${tier.lines} ${zh ? '行' : 'lines'})</span></div>
          </div>
        `).join('')}
      </div>
      <div class="table-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th>${zh ? '模型' : 'Model'}</th>
              <th style="text-align:right">${escHtml(promptTierLabel('p1'))}</th>
              <th style="text-align:right">${escHtml(promptTierLabel('p3'))}</th>
              <th style="text-align:right">${zh ? '提升幅度' : 'Delta'}</th>
            </tr>
          </thead>
          <tbody>
            ${(ps.e2_models || []).map((row) => `
              <tr>
                <td><strong>${escHtml(row.model)}</strong></td>
                <td class="mono" style="text-align:right">${row.p1.toFixed(1)}</td>
                <td class="mono" style="text-align:right">${row.p3.toFixed(1)}</td>
                <td class="mono" style="text-align:right;font-weight:700;color:${row.delta >= 0 ? 'var(--teal)' : 'var(--copper)'}">${row.delta >= 0 ? '+' : ''}${row.delta.toFixed(1)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
      <div class="chart-readout">
        <span class="chart-readout__hint">${zh ? `16 个模型中有 ${ps.e2_pos_count} 个在完整战略指南下相对标准战术基线提升，均值 +${ps.e2_mean_delta.toFixed(1)} 分。` : `${ps.e2_pos_count} of ${ps.e2_total_models} models gain from the Full Strategy playbook over the Standard Tactical baseline, averaging +${ps.e2_mean_delta.toFixed(1)} points.`}</span>
      </div>
    `;
  }

  function render() {
    tabs.forEach((b) => {
      const on = b.getAttribute('data-attr-tab') === active;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    if (active === 'serving') renderServingContrastSvg(host, research, records, { limit: 14 });
    else if (active === 'harness') renderHarnessDumbbellSvg(host, research, records);
    else if (active === 'prompt') renderPromptStudy();
    else renderExternalMatrix(host, research);
  }

  tabs.forEach((b) => b.addEventListener('click', () => {
    active = b.getAttribute('data-attr-tab');
    if (window.history?.replaceState) {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', active);
      url.searchParams.delete('pair');
      url.hash = '';
      window.history.replaceState({}, '', url.toString());
    }
    render();
  }));
  render();
  window.addEventListener('ga:langchange', render);
  return {
    hasDeepLink,
    syncFromParams(nextParams) {
      const nt = nextParams.get('tab');
      active = validTabs.has(nt) ? nt : 'serving';
      render();
    },
  };
}

/* =========================================================================
   4. 46-Model Global Head-to-Head Comparator
   ========================================================================= */
function initH2HComparator(manifest, records, params = new URLSearchParams()) {
  const selA = document.getElementById('ga-h2h-a');
  const selB = document.getElementById('ga-h2h-b');
  const swapBtn = document.getElementById('ga-h2h-swap');
  const outEl = document.getElementById('ga-h2h-out');
  if (!selA || !selB || !outEl) return { selectModelA: () => {}, hasDeepLink: false };

  const sortedModels = [...records.models].sort((a, b) => a.short.localeCompare(b.short));
  let modelA = 34; // Nex-N2.5-mini
  let modelB = 1;  // CalibForge-35B-A3B
  let hasDeepLink = false;

  function parseAnyModel(tok) {
    if (tok == null || tok === '') return null;
    const s = String(tok).trim();
    if (/^\d+$/.test(s)) {
      const id = Number(s);
      return records.models[id] ? id : null;
    }
    return resolveModelId(records, s);
  }

  const qPair = params.get('pair');
  if (qPair) {
    const parts = qPair.split(',').map((s) => parseAnyModel(s));
    if (parts.length === 2 && parts[0] !== null && parts[1] !== null && parts[0] !== parts[1]) {
      modelA = parts[0];
      modelB = parts[1];
      hasDeepLink = true;
    }
  }

  function syncPairUrl() {
    if (!window.history?.replaceState) return;
    const url = new URL(window.location.href);
    url.searchParams.set('pair', `${modelA},${modelB}`);
    url.searchParams.delete('tab');
    url.hash = '';
    window.history.replaceState({}, '', url.toString());
  }

  function populate() {
    const opts = sortedModels.map((m) => `<option value="${m.id}">${escHtml(m.short)}</option>`).join('');
    selA.innerHTML = opts;
    selB.innerHTML = opts;
    selA.value = String(modelA);
    selB.value = String(modelB);
  }

  function render() {
    const zh = getLang() === 'zh';
    const mA = records.models[modelA];
    const mB = records.models[modelB];
    if (!mA || !mB) return;

    let wA = 0, wB = 0, ties = 0;
    for (const row of (records.h2h || [])) {
      if (row[0] === modelA && row[1] === modelB) { wA = row[2]; wB = row[3]; ties = row[4]; break; }
      if (row[0] === modelB && row[1] === modelA) { wA = row[3]; wB = row[2]; ties = row[4]; break; }
    }
    const tot = wA + wB + ties;

    // Shared seasons comparison
    const bestBySeason = (mid) => {
      const mp = new Map();
      for (const e of records.entrants) {
        if (e[1] !== mid) continue;
        if (!mp.has(e[0]) || e[3] > mp.get(e[0])[3]) mp.set(e[0], e);
      }
      return mp;
    };
    const mapA = bestBySeason(modelA);
    const mapB = bestBySeason(modelB);
    const shared = [];
    for (let sIdx = 0; sIdx < records.seasonCodes.length; sIdx++) {
      if (mapA.has(sIdx) && mapB.has(sIdx)) {
        shared.push({ code: records.seasonCodes[sIdx], a: mapA.get(sIdx), b: mapB.get(sIdx) });
      }
    }

    outEl.innerHTML = `
      <div class="h2h-summary-grid">
        <div class="h2h-stat-card">
          <div class="kv-box__k">${escHtml(mA.short)}</div>
          <div class="kv-box__v mono" style="font-size:1.35rem;color:var(--teal)">${wA} ${zh ? '胜' : 'wins'}</div>
        </div>
        <div class="h2h-stat-card" style="text-align:center">
          <div class="kv-box__k">${zh ? '跨赛季直接双人对决' : 'Direct 1v1 Duels (6,567 Pool)'}</div>
          <div class="kv-box__v mono" style="font-size:1.35rem">${tot} ${zh ? '局' : 'duels'}${ties ? ` (${ties} ${zh ? '平' : 'ties'})` : ''}</div>
        </div>
        <div class="h2h-stat-card" style="text-align:right">
          <div class="kv-box__k">${escHtml(mB.short)}</div>
          <div class="kv-box__v mono" style="font-size:1.35rem;color:var(--copper)">${wB} ${zh ? '胜' : 'wins'}</div>
        </div>
      </div>

      <div class="table-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th>${zh ? '共同参评赛季' : 'Shared Season'}</th>
              <th style="text-align:right">${escHtml(mA.short)}</th>
              <th style="text-align:right">${escHtml(mB.short)}</th>
              <th style="text-align:right">${zh ? '分差 (A − B)' : 'Gap (A − B)'}</th>
            </tr>
          </thead>
          <tbody>
            ${shared.length ? shared.map((row) => {
              const diff = row.a[3] - row.b[3];
              return `
                <tr>
                  <td><strong>${escHtml(seasonName(row.code))}</strong></td>
                  <td class="mono" style="text-align:right">#${row.a[2]} · ${row.a[3].toFixed(1)}</td>
                  <td class="mono" style="text-align:right">#${row.b[2]} · ${row.b[3].toFixed(1)}</td>
                  <td class="mono" style="text-align:right;font-weight:700;color:${diff >= 0 ? 'var(--teal)' : 'var(--copper)'}">${diff >= 0 ? '+' : ''}${diff.toFixed(1)}</td>
                </tr>
              `;
            }).join('') : `<tr><td colspan="4" style="text-align:center;color:var(--muted);padding:18px">${zh ? '两模型暂无共同参评赛季。' : 'No shared benchmark seasons between these two models.'}</td></tr>`}
          </tbody>
        </table>
      </div>
      <div class="chart-readout">
        <span class="chart-readout__hint">${zh ? '统计覆盖全部 16 赛季共 6,567 场跨模型双人对决（不含 900 场多人混战）；旗舰赛 16×16 对阵矩阵详见总览页。' : 'Covers 6,567 distinct-model 1v1 duels across all 16 seasons (excludes 900 four-player FFA matches; see Overview for the Championship 16×16 matrix).'}</span>
      </div>
    `;
  }

  selA.addEventListener('change', () => {
    const next = Number(selA.value);
    if (next === modelB) {
      modelB = modelA;
      selB.value = String(modelB);
    }
    modelA = next;
    syncPairUrl();
    render();
  });
  selB.addEventListener('change', () => {
    const next = Number(selB.value);
    if (next === modelA) {
      modelA = modelB;
      selA.value = String(modelA);
    }
    modelB = next;
    syncPairUrl();
    render();
  });
  swapBtn?.addEventListener('click', () => {
    const tmp = modelA; modelA = modelB; modelB = tmp;
    selA.value = String(modelA);
    selB.value = String(modelB);
    syncPairUrl();
    render();
  });

  populate();
  render();
  window.addEventListener('ga:langchange', render);

  return {
    hasDeepLink,
    selectModelA: (mid) => {
      modelA = mid;
      if (modelA === modelB) modelB = sortedModels.find((m) => m.id !== mid)?.id ?? 0;
      selA.value = String(modelA);
      selB.value = String(modelB);
      syncPairUrl();
      render();
    },
    syncFromParams(nextParams) {
      const qp = nextParams.get('pair');
      let nextA = 34;
      let nextB = 1;
      if (qp) {
        const parts = qp.split(',').map((s) => parseAnyModel(s));
        if (parts.length === 2 && parts[0] !== null && parts[1] !== null && parts[0] !== parts[1]) {
          nextA = parts[0];
          nextB = parts[1];
        }
      }
      modelA = nextA;
      modelB = nextB;
      selA.value = String(modelA);
      selB.value = String(modelB);
      render();
    },
  };
}

/* =========================================================================
   5. Simulation Stress Tables & 6 Paper Figures Lightbox
   ========================================================================= */
function initSimAndFigures(sim, figures, params = new URLSearchParams()) {
  const simTabs = [...document.querySelectorAll('[data-sim-tab]')];
  const simBody = document.getElementById('ga-sim-body');
  const figsGrid = document.getElementById('ga-figs-grid');
  const modalBg = document.getElementById('ga-fig-modal');
  const modalBody = document.getElementById('ga-fig-modal-body');

  const validSimTabs = new Set(['ablations', 'families', 'finite_slot']);
  const qTab = params.get('tab');
  const hasDeepLink = validSimTabs.has(qTab);
  let simTab = hasDeepLink ? qTab : 'ablations';

  function renderSim() {
    if (!simBody || !sim) return;
    const zh = getLang() === 'zh';
    simTabs.forEach((b) => {
      const on = b.getAttribute('data-sim-tab') === simTab;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });

    if (simTab === 'ablations') {
      simBody.innerHTML = `
        <div class="table-scroll">
          <table class="data-table">
            <thead>
              <tr>
                <th>${zh ? '天梯变体' : 'Ladder Variant'}</th>
                <th style="text-align:right">${zh ? '活跃 Q' : 'Active Q'}</th>
                <th style="text-align:right">${zh ? '综合 Q' : 'Composite Q'}</th>
                <th style="text-align:right">${zh ? '活跃 τ' : 'Active τ'}</th>
                <th style="text-align:right">${zh ? '活跃 RBO' : 'Active RBO'}</th>
              </tr>
            </thead>
            <tbody>
              ${(sim.ablations || []).map((r) => `
                <tr class="${r.highlight ? 'is-highlight-row' : ''}">
                  <td>${escHtml(bi(r.label_en, r.label_zh))}</td>
                  <td class="mono" style="text-align:right">${r.activeQ.toFixed(4)}</td>
                  <td class="mono" style="text-align:right">${r.compositeQ.toFixed(4)}</td>
                  <td class="mono" style="text-align:right">${r.activeTau.toFixed(4)}</td>
                  <td class="mono" style="text-align:right">${r.activeRbo.toFixed(4)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
    } else if (simTab === 'families') {
      simBody.innerHTML = `
        <div class="table-scroll">
          <table class="data-table">
            <thead>
              <tr>
                <th>${zh ? '压力场景家族' : 'Stress Family'}</th>
                <th style="text-align:right">${zh ? '场景数' : 'Scenarios'}</th>
                <th style="text-align:right">Full Q</th>
                <th style="text-align:right">Legacy Q</th>
                <th style="text-align:right">Δ Q</th>
              </tr>
            </thead>
            <tbody>
              ${(sim.families || []).map((f) => `
                <tr>
                  <td>${escHtml(stressFamilyLabel(f.id))}</td>
                  <td class="mono" style="text-align:right">${f.n_scenarios}</td>
                  <td class="mono" style="text-align:right">${f.full_q.toFixed(4)}</td>
                  <td class="mono" style="text-align:right">${f.legacy_q.toFixed(4)}</td>
                  <td class="mono" style="text-align:right;font-weight:700;color:var(--teal)">+${f.delta_q.toFixed(4)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
    } else {
      simBody.innerHTML = `
        <div class="table-scroll">
          <table class="data-table">
            <thead>
              <tr>
                <th>${zh ? '并发规模' : 'Capacity Regime'}</th>
                <th style="text-align:right">${zh ? '选手 / 局数' : 'Entrants / Games'}</th>
                <th style="text-align:right">Full Q</th>
                <th style="text-align:right">QG-Flat Q</th>
                <th style="text-align:right">Legacy Q</th>
                <th style="text-align:right">Δ vs Legacy</th>
              </tr>
            </thead>
            <tbody>
              ${(sim.finite_slot || []).map((r) => `
                <tr>
                  <td class="mono">${escHtml(zh ? `${r.n_entrants} 选手 · ${r.slots} 并发槽` : `${r.n_entrants} entrants · ${r.slots} slots`)}</td>
                  <td class="mono" style="text-align:right">${r.n_entrants} / ${r.n_games}</td>
                  <td class="mono" style="text-align:right">${r.full_q.toFixed(4)}</td>
                  <td class="mono" style="text-align:right">${r.qg_flat_q.toFixed(4)}</td>
                  <td class="mono" style="text-align:right">${r.legacy_q.toFixed(4)}</td>
                  <td class="mono" style="text-align:right;font-weight:700;color:var(--teal)">+${r.delta_q.toFixed(4)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
    }
  }

  let lastFocus = null;
  function closeFigModal() {
    if (!modalBg) return;
    modalBg.classList.remove('is-open');
    modalBg.setAttribute('aria-hidden', 'true');
    modalBg.inert = true;
    lastFocus?.focus?.();
  }

  function openFig(fig) {
    if (!modalBg || !modalBody) return;
    const zh = getLang() === 'zh';
    lastFocus = document.activeElement;
    modalBody.innerHTML = `
      <div class="modal-head">
        <h3 id="ga-fig-modal-title">${escHtml(bi(fig.title_en, fig.title_zh))}</h3>
        <button type="button" class="modal-close" id="ga-fig-close" aria-label="${zh ? '关闭' : 'Close'}">×</button>
      </div>
      <div style="background:#ffffff;border:1px solid var(--line);border-radius:8px;padding:12px">
        <img src="${escHtml(fig.file)}" alt="${escHtml(bi(fig.title_en, fig.title_zh))}" style="width:100%;height:auto">
      </div>
    `;
    modalBg.classList.add('is-open');
    modalBg.setAttribute('aria-hidden', 'false');
    modalBg.inert = false;
    document.getElementById('ga-fig-close')?.addEventListener('click', closeFigModal);
    document.getElementById('ga-fig-close')?.focus();
  }

  modalBg?.addEventListener('click', (e) => { if (e.target === modalBg) closeFigModal(); });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modalBg?.classList.contains('is-open')) closeFigModal();
    if (modalBg?.classList.contains('is-open')) trapDialogFocus(modalBg, e);
  });

  function renderFigs() {
    if (!figsGrid) return;
    figsGrid.innerHTML = figures.map((f, idx) => `
      <button type="button" class="fig-card" data-fig-idx="${idx}">
        <img class="fig-card__img" src="${escHtml(f.file)}" alt="${escHtml(bi(f.title_en, f.title_zh))}" loading="lazy">
        <span class="fig-card__cap">${escHtml(bi(f.title_en, f.title_zh))}</span>
      </button>
    `).join('');
    figsGrid.querySelectorAll('[data-fig-idx]').forEach((b) => {
      b.addEventListener('click', () => openFig(figures[Number(b.getAttribute('data-fig-idx'))]));
    });
  }

  simTabs.forEach((b) => b.addEventListener('click', () => {
    simTab = b.getAttribute('data-sim-tab');
    if (window.history?.replaceState) {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', simTab);
      url.searchParams.delete('pair');
      url.hash = '';
      window.history.replaceState({}, '', url.toString());
    }
    renderSim();
  }));
  renderSim();
  renderFigs();
  window.addEventListener('ga:langchange', () => { renderSim(); renderFigs(); });
  return {
    hasDeepLink,
    syncFromParams(nextParams) {
      const nt = nextParams.get('tab');
      simTab = validSimTabs.has(nt) ? nt : 'ablations';
      renderSim();
    },
  };
}

boot().catch((err) => {
  console.error('[GeneralsArena] Tournaments boot error:', err);
});
