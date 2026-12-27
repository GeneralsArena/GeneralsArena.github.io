import { initShell, fetchJSON, escHtml, fmtNum, trapDialogFocus } from './shell.js';
import { getLang, bi, syncLinks } from './i18n.js';
import { createMatchTheatre, renderReplayThumb, renderReplayThumbSnapshot } from './theatre.js';
import {
  seasonSlug,
  seasonCodeFromParam,
  seasonName,
  seasonShort,
  replayTitle,
  replaySubtitle,
  replayBadge,
  endingLabel,
  formatLabel,
} from './naming.js';

const REPLAY_SECTIONS = [
  { id: 'theatre', en: 'Theatre', zh: '剧场' },
  { id: 'archive', en: '300 Archive', zh: '300 局实录' },
  { id: 'contrast', en: '12 Contrasts', zh: '12 场对照' },
  { id: 'ledger', en: '7,900 Ledger', zh: '全量记录' },
];

async function boot() {
  initShell('replays', REPLAY_SECTIONS);
  const [manifest, records] = await Promise.all([
    fetchJSON('assets/data/manifest.json'),
    fetchJSON('assets/data/records.json'),
  ]);

  const theatreRoot = document.getElementById('ga-replays-theatre');
  const theatre = createMatchTheatre(theatreRoot, { default3D: true });

  const byId = new Map((manifest.replayManifest || []).map((r) => [r.id, r]));
  const archiveIds = new Set(
    (manifest.championshipArchive || []).map((row) => `e1r1_g${String(row[0]).padStart(5, '0')}`)
  );
  const replayBySeasonGame = new Map();
  for (const row of (manifest.championshipArchive || [])) {
    const gnum = Number(row[0]);
    if (gnum) {
      replayBySeasonGame.set(`E1-r1:${gnum}`, `e1r1_g${String(gnum).padStart(5, '0')}`);
    }
  }
  for (const r of (manifest.replayManifest || [])) {
    const gnum = Number(String(r.game_id || '').replace(/[^0-9]/g, ''));
    if (r.season_code && gnum) {
      replayBySeasonGame.set(`${r.season_code}:${gnum}`, r.id);
    }
  }

  const legacyFiles = manifest.legacyReplayFiles || {};
  function resolveReplayFile(id) {
    if (!id) return null;
    const meta = byId.get(id);
    if (meta?.file) return meta.file;
    if (legacyFiles[id]) return legacyFiles[id];
    if (archiveIds.has(id)) return `assets/data/replays/${id}.json`;
    return null;
  }

  function syncActiveHighlights(id) {
    document.querySelectorAll('[data-replay-card-id]').forEach((el) => {
      el.classList.toggle('is-selected', el.getAttribute('data-replay-card-id') === id);
    });
    document.querySelectorAll('[data-arch-row-id]').forEach((el) => {
      el.classList.toggle('is-playing', el.getAttribute('data-arch-row-id') === id);
    });
  }

  const params = new URLSearchParams(window.location.search);
  const qReplay = params.get('replay');
  const defaultReplayId = (manifest.archiveFeaturedIds && manifest.archiveFeaturedIds[0]) || manifest.replayManifest?.[0]?.id || null;
  let activeReplayId = (qReplay && resolveReplayFile(qReplay)) ? qReplay : defaultReplayId;
  let reqGen = 0;

  async function openReplay(id, scrollUp = false, updateUrl = true) {
    const file = resolveReplayFile(id);
    if (!file) return;
    const gen = ++reqGen;
    activeReplayId = id;
    syncActiveHighlights(id);
    if (updateUrl && window.history?.replaceState) {
      const url = new URL(window.location.href);
      url.searchParams.set('replay', id);
      url.searchParams.delete('game');
      url.searchParams.delete('season');
      url.hash = '';
      window.history.replaceState({}, '', url.toString());
    }
    if (scrollUp) {
      document.getElementById('theatre')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    const raw = await fetchJSON(file);
    if (gen !== reqGen) return;
    await theatre.loadReplay(raw);
  }

  const ledCtl = initMatchLedger(manifest, records, replayBySeasonGame, (id) => openReplay(id, true, true));
  initChampionshipArchive(
    manifest,
    byId,
    () => activeReplayId,
    (id) => openReplay(id, true, true),
    (gameNum) => ledCtl?.openBySeasonGame?.('E1-r1', gameNum)
  );
  initContrastGrid(
    (manifest.replayManifest || []).filter((r) => r.group === 'contrast'),
    () => activeReplayId,
    (id) => openReplay(id, true, true)
  );
  try {
    await openReplay(activeReplayId, false, false);
  } catch (err) {
    console.warn('[GeneralsArena] Initial replay load failed:', err);
  }
  syncLinks();

  function applyHashAnchor(initial = false) {
    const hash = window.location.hash;
    if (hash === '#ledger') {
      const details = document.getElementById('ga-ledger-details');
      if (details) details.open = true;
      const ledger = document.getElementById('ledger');
      if (ledger) {
        requestAnimationFrame(() => ledger.scrollIntoView({ behavior: 'instant', block: 'start' }));
      }
      return;
    }
    if (initial && !hash) {
      if (ledCtl?.hasDeepLink) {
        requestAnimationFrame(() => document.getElementById('ledger')?.scrollIntoView({ behavior: 'instant', block: 'start' }));
      } else if (qReplay && resolveReplayFile(qReplay)) {
        requestAnimationFrame(() => document.getElementById('theatre')?.scrollIntoView({ behavior: 'instant', block: 'start' }));
      }
    }
  }

  applyHashAnchor(true);
  window.addEventListener('hashchange', () => applyHashAnchor(false));

  window.addEventListener('popstate', () => {
    const next = new URLSearchParams(window.location.search);
    const nr = next.get('replay');
    const targetId = (nr && resolveReplayFile(nr)) ? nr : defaultReplayId;
    if (targetId && targetId !== activeReplayId) openReplay(targetId, false, false).catch(() => {});
    ledCtl?.syncFromParams?.(next);
    applyHashAnchor(false);
  });
}

/* ---------- Complete 300-Match Championship Archive ---------- */
function initChampionshipArchive(manifest, byId, getActiveId, onPick, onOpenReport) {
  const featEl = document.getElementById('ga-archive-featured');
  const searchEl = document.getElementById('ga-arch-search');
  const outcomeSel = document.getElementById('ga-arch-outcome');
  const sortSel = document.getElementById('ga-arch-sort');
  const countEl = document.getElementById('ga-arch-count');
  const tbody = document.getElementById('ga-arch-body');
  const infoEl = document.getElementById('ga-arch-info');
  const prevBtn = document.getElementById('ga-arch-prev');
  const nextBtn = document.getElementById('ga-arch-next');
  if (!tbody) return;

  const featured = (manifest.archiveFeaturedIds || []).map((id) => byId.get(id)).filter(Boolean);
  const rows = (manifest.championshipArchive || []).map((raw) => ({
    gameNum: Number(raw[0]),
    replayId: `e1r1_g${String(raw[0]).padStart(5, '0')}`,
    displayNum: `#${String(raw[0]).padStart(3, '0')}`,
    p0: String(raw[1] || ''),
    p1: String(raw[2] || ''),
    winnerIdx: Number(raw[3]),
    outcomeCode: Number(raw[4]),
    ticks: Number(raw[5]),
    durSec: Number(raw[6]),
    nOps: Number(raw[7]),
    nActors: Number(raw[8]),
  }));

  const state = {
    search: '',
    outcome: 'all',
    sort: 'num',
    page: 1,
    pageSize: 25,
  };

  const observer = new IntersectionObserver((entries) => {
    for (const ent of entries) {
      if (!ent.isIntersecting) continue;
      const cv = ent.target;
      observer.unobserve(cv);
      const file = cv.getAttribute('data-thumb-file');
      if (file) fetchJSON(file).then((raw) => renderReplayThumb(cv, raw)).catch(() => {});
    }
  }, { rootMargin: '160px' });

  function outcomeInfo(code, zh) {
    if (code === 0) return { label: zh ? '首都攻克' : 'Capital Capture', cls: 'tag-chip--teal' };
    if (code === 1) return { label: zh ? '主动认输' : 'Resignation', cls: 'tag-chip--teal' };
    return { label: zh ? '超时裁决' : 'Clock Limit', cls: '' };
  }

  function renderFeatured() {
    if (!featEl) return;
    const zh = getLang() === 'zh';
    const act = getActiveId();
    featEl.innerHTML = featured.map((r) => `
      <article class="replay-card ${r.id === act ? 'is-selected' : ''}" data-replay-card-id="${escHtml(r.id)}" tabindex="0" role="button">
        <div class="replay-card__thumb">
          <span class="replay-card__badge">${escHtml(replayBadge(r))}</span>
          ${Number.isFinite(r.peak_coverage_pct) ? `<span class="replay-card__cov">${zh ? `峰值 ${r.peak_coverage_pct}%` : `Peak ${r.peak_coverage_pct}%`}</span>` : ''}
          <canvas class="replay-card__canvas" data-thumb-id="${escHtml(r.id)}" data-thumb-file="${escHtml(r.file)}" width="220" height="140"></canvas>
        </div>
        <div class="replay-card__body">
          <div class="replay-card__title">${escHtml(replayTitle(r))}</div>
          <div class="replay-card__sub">${escHtml(replaySubtitle(r))}</div>
          <div class="replay-card__foot">
            <span>${escHtml(`${formatLabel(r.format)} · ${r.width}×${r.height}`)}</span>
            <span>${r.total_ticks}t · ${r.n_ops} ${zh ? '操作' : 'ops'}</span>
          </div>
        </div>
      </article>
    `).join('');

    featEl.querySelectorAll('[data-replay-card-id]').forEach((card) => {
      const id = card.getAttribute('data-replay-card-id');
      card.addEventListener('click', () => onPick(id));
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(id); }
      });
    });
    featEl.querySelectorAll('canvas[data-thumb-id]').forEach((cv) => {
      const item = byId.get(cv.getAttribute('data-thumb-id'));
      if (!renderReplayThumbSnapshot(cv, item)) observer.observe(cv);
    });
  }

  function renderDirectory() {
    const zh = getLang() === 'zh';
    const q = state.search.trim().toLowerCase();
    let filtered = rows.filter((r) => {
      if (state.outcome !== 'all' && String(r.outcomeCode) !== state.outcome) return false;
      if (q) {
        const hay = `${r.displayNum} ${r.gameNum} ${r.replayId} ${r.p0} ${r.p1}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    filtered = [...filtered];
    if (state.sort === 'fast') filtered.sort((a, b) => a.ticks - b.ticks || a.gameNum - b.gameNum);
    else if (state.sort === 'long') filtered.sort((a, b) => b.ticks - a.ticks || a.gameNum - b.gameNum);
    else if (state.sort === 'ops') filtered.sort((a, b) => b.nOps - a.nOps || a.gameNum - b.gameNum);
    else filtered.sort((a, b) => a.gameNum - b.gameNum);

    if (countEl) {
      countEl.textContent = zh
        ? `${filtered.length} 场对局`
        : `${filtered.length} ${filtered.length === 1 ? 'match' : 'matches'}`;
    }

    const totalPages = Math.max(1, Math.ceil(filtered.length / state.pageSize));
    if (state.page > totalPages) state.page = totalPages;
    const start = (state.page - 1) * state.pageSize;
    const slice = filtered.slice(start, start + state.pageSize);

    if (infoEl) {
      infoEl.textContent = zh
        ? `显示 ${filtered.length ? start + 1 : 0}–${Math.min(filtered.length, start + state.pageSize)} / 共 ${filtered.length} 场`
        : `Showing ${filtered.length ? start + 1 : 0}–${Math.min(filtered.length, start + state.pageSize)} of ${filtered.length} matches`;
    }
    if (prevBtn) prevBtn.disabled = state.page <= 1;
    if (nextBtn) nextBtn.disabled = state.page >= totalPages;

    if (!slice.length) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:24px;color:var(--muted)">${zh ? '没有符合筛选条件的旗舰赛对局。' : 'No Championship matches match the current filter.'}</td></tr>`;
      return;
    }

    const act = getActiveId();
    tbody.innerHTML = slice.map((r) => {
      const out = outcomeInfo(r.outcomeCode, zh);
      let matchup = '';
      if (r.winnerIdx === 0) {
        matchup = `<strong>${escHtml(r.p0)}</strong> ${zh ? '胜' : 'def.'} ${escHtml(r.p1)}`;
      } else if (r.winnerIdx === 1) {
        matchup = `<strong>${escHtml(r.p1)}</strong> ${zh ? '胜' : 'def.'} ${escHtml(r.p0)}`;
      } else {
        matchup = `${escHtml(r.p0)} ${zh ? '平' : 'tied'} ${escHtml(r.p1)}`;
      }
      return `
        <tr data-arch-row-id="${escHtml(r.replayId)}" class="${r.replayId === act ? 'is-playing' : ''}">
          <td class="mono" style="color:var(--muted)">${escHtml(r.displayNum)}</td>
          <td>${matchup}</td>
          <td><span class="tag-chip ${out.cls}">${escHtml(out.label)}</span></td>
          <td class="mono num-col">${r.ticks}t</td>
          <td class="mono num-col">${r.durSec.toFixed(1)}s</td>
          <td class="mono num-col">${r.nOps}</td>
          <td style="text-align:right;white-space:nowrap">
            <button type="button" class="match-act-btn match-act-btn--replay" data-arch-play="${escHtml(r.replayId)}">▶ ${zh ? '回放' : 'Play'}</button>
            <button type="button" class="match-act-btn" data-arch-report="${r.gameNum}">${zh ? '战报' : 'Report'}</button>
          </td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('[data-arch-play]').forEach((b) => {
      b.addEventListener('click', () => onPick(b.getAttribute('data-arch-play')));
    });
    tbody.querySelectorAll('[data-arch-report]').forEach((b) => {
      b.addEventListener('click', () => onOpenReport?.(Number(b.getAttribute('data-arch-report'))));
    });
  }

  searchEl?.addEventListener('input', () => { state.search = searchEl.value; state.page = 1; renderDirectory(); });
  outcomeSel?.addEventListener('change', () => { state.outcome = outcomeSel.value; state.page = 1; renderDirectory(); });
  sortSel?.addEventListener('change', () => { state.sort = sortSel.value; state.page = 1; renderDirectory(); });
  prevBtn?.addEventListener('click', () => { if (state.page > 1) { state.page--; renderDirectory(); } });
  nextBtn?.addEventListener('click', () => { state.page++; renderDirectory(); });

  renderFeatured();
  renderDirectory();
  window.addEventListener('ga:langchange', () => {
    renderFeatured();
    renderDirectory();
  });
}

/* ---------- 12 Contrast-Season Sample Grid (4x3) ---------- */
function initContrastGrid(list, getActiveId, onPick) {
  const gridEl = document.getElementById('ga-contrast-grid');
  if (!gridEl) return;

  const observer = new IntersectionObserver((entries) => {
    for (const ent of entries) {
      if (!ent.isIntersecting) continue;
      const cv = ent.target;
      observer.unobserve(cv);
      const file = cv.getAttribute('data-thumb-file');
      if (file) fetchJSON(file).then((raw) => renderReplayThumb(cv, raw)).catch(() => {});
    }
  }, { rootMargin: '160px' });

  function render() {
    const zh = getLang() === 'zh';
    const act = getActiveId();
    gridEl.innerHTML = list.map((r) => `
      <article class="replay-card ${r.id === act ? 'is-selected' : ''}" data-replay-card-id="${escHtml(r.id)}" tabindex="0" role="button">
        <div class="replay-card__thumb">
          <span class="replay-card__badge">${escHtml(replayBadge(r))}</span>
          ${Number.isFinite(r.peak_coverage_pct) ? `<span class="replay-card__cov">${zh ? `峰值 ${r.peak_coverage_pct}%` : `Peak ${r.peak_coverage_pct}%`}</span>` : ''}
          <canvas class="replay-card__canvas" data-thumb-id="${escHtml(r.id)}" data-thumb-file="${escHtml(r.file)}" width="220" height="140"></canvas>
        </div>
        <div class="replay-card__body">
          <div class="replay-card__title">${escHtml(replayTitle(r))}</div>
          <div class="replay-card__sub">${escHtml(replaySubtitle(r))}</div>
          <div class="replay-card__foot">
            <span>${escHtml(`${formatLabel(r.format)} · ${r.width}×${r.height} ${zh ? '网格' : 'grid'}`)}</span>
            <span>${r.total_ticks}t · ${r.n_ops} ${zh ? '操作' : 'ops'}</span>
          </div>
        </div>
      </article>
    `).join('');

    gridEl.querySelectorAll('[data-replay-card-id]').forEach((card) => {
      const id = card.getAttribute('data-replay-card-id');
      card.addEventListener('click', () => onPick(id));
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(id); }
      });
    });
    const byListId = new Map(list.map((x) => [x.id, x]));
    gridEl.querySelectorAll('canvas[data-thumb-id]').forEach((cv) => {
      const item = byListId.get(cv.getAttribute('data-thumb-id'));
      if (!renderReplayThumbSnapshot(cv, item)) observer.observe(cv);
    });
  }

  render();
  window.addEventListener('ga:langchange', render);
}

/* ---------- 7,900-Match Complete Ledger ---------- */
function initMatchLedger(manifest, records, replayBySeasonGame, onWatchReplay) {
  const ledgerDetails = document.getElementById('ga-ledger-details');
  const seasonSel = document.getElementById('ga-led-season');
  const endSel = document.getElementById('ga-led-end');
  const searchEl = document.getElementById('ga-led-search');
  const tbody = document.getElementById('ga-led-body');
  const infoEl = document.getElementById('ga-led-info');
  const prevBtn = document.getElementById('ga-led-prev');
  const nextBtn = document.getElementById('ga-led-next');
  const modalBg = document.getElementById('ga-match-modal');
  const modalBody = document.getElementById('ga-match-modal-body');
  if (!tbody || !seasonSel) return;

  const params = new URLSearchParams(window.location.search);
  const qSeasonCode = seasonCodeFromParam(params.get('season'));
  const qGame = params.get('game');

  const state = {
    seasonIdx: qSeasonCode ? records.seasonCodes.indexOf(qSeasonCode) : -1,
    endIdx: -1,
    search: qGame ? String(qGame) : '',
    page: 1,
    pageSize: 30,
  };
  if (searchEl && state.search) searchEl.value = state.search;

  function populateSelects() {
    const zh = getLang() === 'zh';
    seasonSel.innerHTML = [
      `<option value="-1">${zh ? '全部 16 个赛季（7,900 局）' : 'All 16 Seasons (7,900 matches)'}</option>`,
      ...records.seasonCodes.map((code, idx) => {
        const s = (manifest.seasons || []).find((x) => x.code === code);
        const cnt = s ? ` (${fmtNum(s.n_games)})` : '';
        return `<option value="${idx}">${escHtml(seasonName(code) + cnt)}</option>`;
      }),
    ].join('');
    seasonSel.value = String(state.seasonIdx);

    endSel.innerHTML = [
      `<option value="-1">${zh ? '全部结束方式' : 'All outcomes'}</option>`,
      ...records.endCodes.map((ec, idx) => `<option value="${idx}">${escHtml(endingLabel(ec))}</option>`),
    ].join('');
    endSel.value = String(state.endIdx);
  }

  function decodeSeats(rawSeats) {
    return (rawSeats || []).map((s) => {
      const entTuple = records.entrants[s[0]];
      const mid = entTuple ? entTuple[1] : -1;
      const harness = entTuple ? (records.harnesses[entTuple[6]] || '') : '';
      return {
        entIdx: s[0],
        modelIdx: mid,
        model: records.models[mid]?.short || `#${mid}`,
        harness,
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
  }

  function getFiltered() {
    const q = state.search.trim().toLowerCase();
    const out = [];
    for (let i = 0; i < records.matches.length; i++) {
      const m = records.matches[i];
      if (state.seasonIdx >= 0 && m[0] !== state.seasonIdx) continue;
      if (state.endIdx >= 0 && m[3] !== state.endIdx) continue;
      if (q) {
        const gLbl = `g${String(m[1]).padStart(5, '0')}`;
        const numLbl = `#${String(m[1]).padStart(3, '0')}`;
        let matched = gLbl.includes(q) || numLbl.includes(q) || String(m[1]) === q;
        if (!matched) {
          for (const s of (m[5] || [])) {
            const ent = records.entrants[s[0]];
            const nm = ent ? (records.models[ent[1]]?.short || '') : '';
            if (nm.toLowerCase().includes(q)) { matched = true; break; }
          }
        }
        if (!matched) continue;
      }
      out.push(m);
    }
    return out;
  }

  let lastFocus = null;
  function closeModal() {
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

  function openReport(m, updateUrl = true) {
    if (!modalBg || !modalBody) return;
    const zh = getLang() === 'zh';
    lastFocus = document.activeElement;
    const code = records.seasonCodes[m[0]];
    const endCode = records.endCodes[m[3]] || 'last_standing';
    const seats = decodeSeats(m[5]).sort((a, b) => a.rank - b.rank);
    const replayId = replayBySeasonGame.get(`${code}:${m[1]}`) || null;

    if (updateUrl && window.history?.replaceState) {
      const url = new URL(window.location.href);
      url.searchParams.set('season', seasonSlug(code));
      url.searchParams.set('game', String(m[1]));
      url.searchParams.delete('replay');
      window.history.replaceState({}, '', url.toString());
    }

    modalBody.innerHTML = `
      <div class="modal-head">
        <div>
          <h3 id="ga-match-modal-title">${escHtml(seasonName(code))} · ${zh ? `第 ${m[1]} 局` : `Match #${m[1]}`}</h3>
          <div style="font-size:0.82rem;color:var(--muted);margin-top:4px">${escHtml(formatLabel(records.seasonFormats[m[0]]))} · ${escHtml(endingLabel(endCode))} · ${m[2]} ticks · ${(m[4] / 10).toFixed(1)}s</div>
        </div>
        <button type="button" class="modal-close" id="ga-modal-close" aria-label="${zh ? '关闭' : 'Close'}">×</button>
      </div>
      <div class="kv-grid">
        <div class="kv-box"><div class="kv-box__k">${zh ? '赛季' : 'Season'}</div><div class="kv-box__v">${escHtml(seasonShort(code))}</div></div>
        <div class="kv-box"><div class="kv-box__k">${zh ? '总刻数' : 'Ticks'}</div><div class="kv-box__v mono">${m[2]}</div></div>
        <div class="kv-box"><div class="kv-box__k">${zh ? '对局耗时' : 'Duration'}</div><div class="kv-box__v mono">${(m[4] / 10).toFixed(1)}s</div></div>
      </div>
      <div class="table-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th>#</th>
              <th>${zh ? '模型 / 框架' : 'Model / Harness'}</th>
              <th>${zh ? '领土 / 兵力' : 'Land / Troops'}</th>
              <th>${zh ? '移动 / 拒单' : 'Moves / Rej'}</th>
              <th>${zh ? '平均延迟' : 'Avg Latency'}</th>
              <th>${zh ? '委派' : 'Deleg.'}</th>
            </tr>
          </thead>
          <tbody>
            ${seats.map((s) => `
              <tr>
                <td class="mono" style="font-weight:700">#${s.rank}</td>
                <td><strong>${escHtml(s.model)}</strong> <span class="mono" style="font-size:0.72rem;color:var(--muted)">${escHtml(s.harness)}</span></td>
                <td class="mono">${s.land} / ${s.troops}</td>
                <td class="mono">${s.moves} / ${s.rejected}</td>
                <td class="mono">${(s.avgMs / 1000).toFixed(2)}s</td>
                <td class="mono">${s.deleg}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
      ${replayId ? `<div style="margin-top:16px;display:flex;justify-content:flex-end"><button type="button" class="btn btn--teal btn--sm" id="ga-modal-watch">▶ ${zh ? '在上方剧场播放' : 'Launch in Match Theatre'}</button></div>` : ''}
    `;

    modalBg.classList.add('is-open');
    modalBg.setAttribute('aria-hidden', 'false');
    modalBg.inert = false;
    document.getElementById('ga-modal-close')?.addEventListener('click', closeModal);
    document.getElementById('ga-modal-watch')?.addEventListener('click', () => {
      closeModal();
      onWatchReplay(replayId);
    });
    document.getElementById('ga-modal-close')?.focus();
  }

  modalBg?.addEventListener('click', (e) => { if (e.target === modalBg) closeModal(); });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modalBg?.classList.contains('is-open')) closeModal();
    if (modalBg?.classList.contains('is-open')) trapDialogFocus(modalBg, e);
  });

  function renderTable() {
    const zh = getLang() === 'zh';
    const filtered = getFiltered();
    const totalPages = Math.max(1, Math.ceil(filtered.length / state.pageSize));
    if (state.page > totalPages) state.page = totalPages;
    const start = (state.page - 1) * state.pageSize;
    const slice = filtered.slice(start, start + state.pageSize);

    infoEl.textContent = zh
      ? `显示 ${filtered.length ? start + 1 : 0}–${Math.min(filtered.length, start + state.pageSize)} / 共 ${fmtNum(filtered.length)} 场`
      : `Showing ${filtered.length ? start + 1 : 0}–${Math.min(filtered.length, start + state.pageSize)} of ${fmtNum(filtered.length)} matches`;
    prevBtn.disabled = state.page <= 1;
    nextBtn.disabled = state.page >= totalPages;

    if (!slice.length) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:24px;color:var(--muted)">${zh ? '无匹配对局记录。' : 'No matching records found.'}</td></tr>`;
      return;
    }

    tbody.innerHTML = slice.map((m, idx) => {
      const code = records.seasonCodes[m[0]];
      const gLbl = `#${String(m[1]).padStart(3, '0')}`;
      const endCode = records.endCodes[m[3]] || 'last_standing';
      const seats = decodeSeats(m[5]).sort((a, b) => a.rank - b.rank);
      const replayId = replayBySeasonGame.get(`${code}:${m[1]}`) || null;
      const matchup = seats.length === 2
        ? `<strong>${escHtml(seats[0].model)}</strong> ${seats[0].rank === seats[1].rank ? (zh ? '平' : 'tied') : (zh ? '胜' : 'def.')} ${escHtml(seats[1].model)}`
        : `<strong>#1 ${escHtml(seats[0]?.model || '')}</strong> · ${seats.slice(1).map((s) => escHtml(s.model)).join(', ')}`;
      return `
        <tr>
          <td>
            <div style="font-weight:600;color:var(--ink)">${escHtml(seasonShort(code))}</div>
            <div class="mono" style="font-size:0.70rem;color:var(--muted)">${escHtml(gLbl)}</div>
          </td>
          <td>${matchup}</td>
          <td><span class="tag-chip ${endCode === 'last_standing' ? 'tag-chip--teal' : ''}">${escHtml(endingLabel(endCode))}</span></td>
          <td class="mono num-col">${m[2]}t</td>
          <td class="mono num-col">${(m[4] / 10).toFixed(1)}s</td>
          <td style="text-align:right;white-space:nowrap">
            ${replayId ? `<button type="button" class="match-act-btn match-act-btn--replay" data-led-replay="${escHtml(replayId)}">▶ ${zh ? '回放' : 'Replay'}</button> ` : ''}
            <button type="button" class="match-act-btn" data-led-row="${idx}">${zh ? '战报' : 'Report'}</button>
          </td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('[data-led-replay]').forEach((b) => {
      b.addEventListener('click', () => onWatchReplay(b.getAttribute('data-led-replay')));
    });
    tbody.querySelectorAll('[data-led-row]').forEach((b) => {
      b.addEventListener('click', () => openReport(slice[Number(b.getAttribute('data-led-row'))], true));
    });
  }

  seasonSel.addEventListener('change', () => {
    state.seasonIdx = Number(seasonSel.value);
    state.page = 1;
    if (window.history?.replaceState) {
      const url = new URL(window.location.href);
      if (state.seasonIdx >= 0) url.searchParams.set('season', seasonSlug(records.seasonCodes[state.seasonIdx]));
      else url.searchParams.delete('season');
      url.searchParams.delete('game');
      url.searchParams.delete('replay');
      window.history.replaceState({}, '', url.toString());
    }
    renderTable();
  });
  endSel.addEventListener('change', () => { state.endIdx = Number(endSel.value); state.page = 1; renderTable(); });
  searchEl?.addEventListener('input', () => { state.search = searchEl.value; state.page = 1; renderTable(); });
  prevBtn?.addEventListener('click', () => { if (state.page > 1) { state.page--; renderTable(); } });
  nextBtn?.addEventListener('click', () => { state.page++; renderTable(); });

  populateSelects();
  renderTable();

  // If deep-linked with ?season=<slug>&game=<num>, open that match report automatically
  let hasDeepLink = false;
  if (qSeasonCode && qGame) {
    const targetNum = Number(String(qGame).replace(/[^0-9]/g, ''));
    const sIdx = records.seasonCodes.indexOf(qSeasonCode);
    const hit = records.matches.find((m) => m[0] === sIdx && m[1] === targetNum);
    if (hit) {
      hasDeepLink = true;
      if (ledgerDetails) ledgerDetails.open = true;
      openReport(hit, false);
    }
  } else if (qSeasonCode && !params.get('replay')) {
    hasDeepLink = true;
    if (ledgerDetails) ledgerDetails.open = true;
  }

  window.addEventListener('ga:langchange', () => {
    populateSelects();
    renderTable();
  });

  function syncFromParams(nextParams) {
    const sc = seasonCodeFromParam(nextParams.get('season'));
    state.seasonIdx = sc ? records.seasonCodes.indexOf(sc) : -1;
    if (seasonSel) seasonSel.value = String(state.seasonIdx);
    const gq = nextParams.get('game');
    state.search = gq || '';
    if (searchEl) searchEl.value = state.search;
    state.page = 1;
    renderTable();
    const closeStaleModal = () => {
      if (modalBg?.classList.contains('is-open')) {
        modalBg.classList.remove('is-open');
        modalBg.setAttribute('aria-hidden', 'true');
        modalBg.inert = true;
      }
    };
    if (sc && gq) {
      const num = Number(String(gq).replace(/[^0-9]/g, ''));
      const hit = records.matches.find((m) => m[0] === state.seasonIdx && m[1] === num);
      if (hit) {
        if (ledgerDetails) ledgerDetails.open = true;
        openReport(hit, false);
      } else {
        closeStaleModal();
      }
    } else {
      closeStaleModal();
      if (sc && !nextParams.get('replay') && ledgerDetails) {
        ledgerDetails.open = true;
      }
    }
  }

  function openBySeasonGame(seasonCode, gameNum) {
    const sIdx = records.seasonCodes.indexOf(seasonCode);
    if (sIdx < 0) return;
    const hit = records.matches.find((m) => m[0] === sIdx && m[1] === Number(gameNum));
    if (hit) openReport(hit, true);
  }

  return { hasDeepLink, syncFromParams, openBySeasonGame };
}

boot().catch((err) => {
  console.error('[GeneralsArena] Replays boot error:', err);
});
