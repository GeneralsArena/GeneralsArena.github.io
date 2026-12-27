import { escHtml } from './shell.js';
import { getLang, bi, buildPageUrl } from './i18n.js';
import { bumpLabel, seasonSlug, seasonShort } from './naming.js';

export const SERIES_PALETTE = [
  '#205a60', // deep maritime teal
  '#a14c30', // terracotta copper
  '#2b5f8c', // slate blue
  '#8f6a20', // muted ochre
  '#624d8a', // dusty plum
  '#2e7a56', // pine green
  '#9a5b4a', // warm clay
  '#3b7b86', // fjord cyan
];

const MODEL_ALIAS_TO_ID = {
  'Ornith-1.5-35B': 42,
  'Qwen3.6-35B': 13,
  'CalibForge-35B': 1,
  'NVIDIA-Nemotron-3.5-Lightning-30B-A3B-BF16': 36,
  'Muse-Glimmer': 32,
  'Gemma4-31B': 24,
  'EXAONE-4.5': 6,
  'gemma-4-E4B-it': 26,
  'Nemotron-30B': 37,
  'Gemma4-26B': 23,
  'rnj-1.5-instruct': 3,
  'gemma-4-E2B-it': 25,
  'NVIDIA-Nemotron-3-Nano-4B-BF16': 35,
};

export function resolveModelId(records, name) {
  if (name == null || name === '' || !records?.models?.length) return null;
  if (typeof name === 'number' && Number.isInteger(name)) {
    return records.models[name] ? name : null;
  }
  const key = String(name).trim();
  if (/^\d+$/.test(key)) {
    const num = Number(key);
    if (records.models[num]) return num;
  }
  if (Object.prototype.hasOwnProperty.call(MODEL_ALIAS_TO_ID, key)) {
    const id = MODEL_ALIAS_TO_ID[key];
    if (records.models[id]) return id;
  }
  const exact = records.models.find((m) => m.short === key || m.base === key);
  if (exact) return exact.id;
  const lower = key.toLowerCase();
  const ci = records.models.find(
    (m) => String(m.short || '').toLowerCase() === lower || String(m.base || '').toLowerCase() === lower,
  );
  if (ci) return ci.id;
  const pref = records.models.find(
    (m) => String(m.short || '').toLowerCase().startsWith(lower) || lower.startsWith(String(m.short || '').toLowerCase()),
  );
  return pref ? pref.id : null;
}

export function modelHubUrl(records, name, seasonCode = 'E1-r1') {
  const id = resolveModelId(records, name);
  const params = {};
  if (seasonCode) params.season = seasonSlug(seasonCode);
  if (id !== null && id !== undefined) params.model = id;
  return buildPageUrl('./tournaments.html', params);
}

export function matchModelKey(records, keys, candidate) {
  if (candidate === null || candidate === undefined || candidate === '' || !Array.isArray(keys) || !keys.length) return null;
  if (keys.includes(candidate)) return candidate;
  const targetId = resolveModelId(records, candidate);
  if (targetId !== null && targetId !== undefined) {
    const byId = keys.find((k) => resolveModelId(records, k) === targetId);
    if (byId) return byId;
  }
  const low = String(candidate).trim().toLowerCase();
  return keys.find((k) => {
    const kl = String(k).trim().toLowerCase();
    return kl === low || kl.startsWith(low) || low.startsWith(kl);
  }) || null;
}

/**
 * 0. Championship Rating / Rank Evolution Chart (0 -> 300 matches)
 * Supports Rating vs Rank toggle, Top-4 lock vertical marker (e.g. Game 181),
 * late-entrant badge, hover preview, and pinned model synchronization.
 */
export function renderTrajectoryChart(containerEl, traj, records, options = {}) {
  if (!containerEl || !traj?.checkpoints?.length || !traj?.order?.length) return;
  const zh = getLang() === 'zh';
  const mode = options.mode === 'rank' ? 'rank' : 'rating';
  const cps = traj.checkpoints;
  const models = traj.order;
  const maxGame = cps[cps.length - 1] || 300;
  const lateSet = new Set(traj.late_entrants || []);
  const lateMetaMap = new Map((traj.late_meta || []).map((x) => [x.model, x]));
  const W = options.width || 860;
  const H = options.height || 340;
  const padL = 56;
  const padR = 166;
  const padT = 30;
  const padB = 34;

  let minVal = 1;
  let maxVal = models.length;
  if (mode === 'rating') {
    const allVals = [];
    for (const m of models) {
      for (const v of (traj.scores?.[m] || [])) {
        if (v != null && Number.isFinite(v)) allVals.push(v);
      }
    }
    minVal = Math.floor((Math.min(...allVals, 700) - 35) / 100) * 100;
    maxVal = Math.ceil((Math.max(...allVals, 1320) + 35) / 100) * 100;
  }

  const xOf = (g) => padL + (g / Math.max(1, maxGame)) * (W - padL - padR);
  const yOf = (v) => {
    if (mode === 'rank') {
      return padT + ((v - 1) / Math.max(1, models.length - 1)) * (H - padT - padB);
    }
    return H - padB - ((v - minVal) / Math.max(1, maxVal - minVal)) * (H - padT - padB);
  };

  // Horizontal grid
  let gridHtml = '';
  if (mode === 'rating') {
    for (let v = minVal; v <= maxVal; v += 150) {
      const y = yOf(v);
      const isBase = v === 1000;
      gridHtml += `
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="${isBase ? 'rgba(20,46,64,0.24)' : 'rgba(20,46,64,0.08)'}" stroke-dasharray="${isBase ? '4 3' : ''}" />
        <text x="${padL - 8}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" font-size="10" fill="#4b626d" font-family="var(--font-mono)">${v}</text>
      `;
    }
  } else {
    for (const r of [1, 4, 8, 12, 16].filter((x) => x <= models.length)) {
      const y = yOf(r);
      gridHtml += `
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="rgba(20,46,64,0.08)" />
        <text x="${padL - 8}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" font-size="10" fill="#4b626d" font-family="var(--font-mono)">#${r}</text>
      `;
    }
  }

  // X ticks
  const xTicks = cps.filter((_, i) => i === 0 || i === cps.length - 1 || i % 2 === 0);
  const xHtml = xTicks.map((g) => {
    const x = xOf(g);
    return `
      <line x1="${x.toFixed(1)}" y1="${padT}" x2="${x.toFixed(1)}" y2="${H - padB}" stroke="rgba(20,46,64,0.06)" />
      <text x="${x.toFixed(1)}" y="${H - 12}" text-anchor="middle" font-size="10" fill="#4b626d" font-family="var(--font-mono)">${g}</text>
    `;
  }).join('');

  // Top-4 stabilization vertical marker
  let lockHtml = '';
  if (traj.top4_lock_game != null && traj.top4_lock_game > 0 && traj.top4_lock_game <= maxGame) {
    const lx = xOf(traj.top4_lock_game);
    const lbl = zh ? `第 ${traj.top4_lock_game} 局 · 前四锁定` : `Game ${traj.top4_lock_game} · Top-4 stabilizes`;
    lockHtml = `
      <line x1="${lx.toFixed(1)}" y1="${padT - 6}" x2="${lx.toFixed(1)}" y2="${H - padB + 2}" stroke="#a14c30" stroke-width="1.5" stroke-dasharray="4 3" />
      <text x="${(lx + 5).toFixed(1)}" y="${padT - 10}" font-size="10" font-weight="700" fill="#a14c30" font-family="var(--font-mono)" style="paint-order:stroke;stroke:#fffefa;stroke-width:3px;stroke-linejoin:round">${escHtml(lbl)}</text>
    `;
  }

  // De-overlap right-hand labels with bottom-up clamp inside [padT, H - padB]
  const labelEntries = models.map((m, mi) => {
    const arr = mode === 'rank' ? traj.ranks?.[m] : traj.scores?.[m];
    const lastVal = arr ? arr[arr.length - 1] : null;
    return { m, mi, rawY: lastVal != null ? yOf(lastVal) : padT + mi * 14, lastVal };
  }).sort((a, b) => a.rawY - b.rawY);
  const minGap = 13.2;
  for (let i = 1; i < labelEntries.length; i++) {
    if (labelEntries[i].rawY - labelEntries[i - 1].rawY < minGap) {
      labelEntries[i].rawY = labelEntries[i - 1].rawY + minGap;
    }
  }
  const maxLabelY = H - padB + 2;
  if (labelEntries.length && labelEntries[labelEntries.length - 1].rawY > maxLabelY) {
    labelEntries[labelEntries.length - 1].rawY = maxLabelY;
    for (let i = labelEntries.length - 2; i >= 0; i--) {
      if (labelEntries[i + 1].rawY - labelEntries[i].rawY < minGap) {
        labelEntries[i].rawY = labelEntries[i + 1].rawY - minGap;
      }
    }
    if (labelEntries[0].rawY < padT - 4) {
      const shift = (padT - 4) - labelEntries[0].rawY;
      labelEntries.forEach((e) => { e.rawY += shift; });
    }
  }
  const labelYMap = new Map(labelEntries.map((e) => [e.m, e.rawY]));
  const initialPinned = matchModelKey(records, models, options.pinnedModel);

  const seriesHtml = models.map((m, mi) => {
    const isTop = mi < 8 || lateSet.has(m);
    const isPinnedInit = initialPinned === m;
    const col = lateSet.has(m) ? '#a14c30' : (mi < 8 ? SERIES_PALETTE[mi % SERIES_PALETTE.length] : '#5c727c');
    const arr = (mode === 'rank' ? traj.ranks?.[m] : traj.scores?.[m]) || [];
    const pts = [];
    for (let i = 0; i < cps.length; i++) {
      const v = arr[i];
      if (v == null || !Number.isFinite(v)) continue;
      pts.push({ x: xOf(cps[i]), y: yOf(v), g: cps[i], v });
    }
    if (!pts.length) return '';
    const d = pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    const last = pts[pts.length - 1];
    const shortLbl = m.length > 17 ? `${m.slice(0, 16)}…` : m;
    const ly = labelYMap.get(m) ?? last.y;
    const showDefaultLbl = mi < 6 || lateSet.has(m) || isPinnedInit;
    const elbow = Math.abs(ly - last.y) > 4
      ? `<path class="traj-elbow" d="M ${(last.x + 4).toFixed(1)} ${last.y.toFixed(1)} L ${(W - padR + 5).toFixed(1)} ${ly.toFixed(1)}" fill="none" stroke="${col}" stroke-width="0.9" stroke-opacity="0.34" />`
      : '';
    return `
      <g class="viz-series traj-series" data-traj-model="${escHtml(m)}" tabindex="0" role="button" aria-label="${escHtml(m)}">
        <path d="${d}" fill="none" stroke="transparent" stroke-width="11" />
        <path class="traj-path" d="${d}" fill="none" stroke="${col}" stroke-width="${isPinnedInit ? 3 : (isTop ? 2.1 : 1.25)}" stroke-opacity="${isTop || isPinnedInit ? 0.92 : 0.48}" stroke-dasharray="${lateSet.has(m) ? '5 3' : ''}" />
        <circle class="traj-dot" cx="${last.x.toFixed(1)}" cy="${last.y.toFixed(1)}" r="${isPinnedInit ? 4.8 : (isTop ? 3.4 : 2.5)}" fill="${isPinnedInit ? '#cdb27e' : '#fffefa'}" stroke="${isPinnedInit ? '#142e40' : col}" stroke-width="${isTop || isPinnedInit ? 2 : 1.3}" />
        ${elbow}
        <text class="traj-lbl" x="${(W - padR + 9).toFixed(1)}" y="${(ly + 3.5).toFixed(1)}" font-size="10" font-weight="${mi < 4 || lateSet.has(m) || isPinnedInit ? 700 : 550}" fill="${showDefaultLbl ? col : '#526a75'}" opacity="${showDefaultLbl ? 1 : 0.80}">#${mi + 1} ${escHtml(shortLbl)}</text>
      </g>
    `;
  }).join('');

  const readoutId = `${containerEl.id || 'traj'}-readout`;
  containerEl.innerHTML = `
    <div class="chart-svg-wrap">
      <svg class="viz-svg" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${zh ? '赛季评分演进曲线' : 'Season rating evolution chart'}">
        ${gridHtml}
        ${xHtml}
        ${lockHtml}
        ${seriesHtml}
        <text x="${((padL + W - padR) / 2).toFixed(1)}" y="${H - 2}" text-anchor="middle" font-size="9.5" fill="#4b626d" font-family="var(--font-mono)">${zh ? '累计对局数' : 'Completed Matches'}</text>
      </svg>
    </div>
    <div class="chart-readout" id="${escHtml(readoutId)}"></div>
  `;

  const readoutEl = containerEl.querySelector(`#${CSS.escape(readoutId)}`);
  const groups = [...containerEl.querySelectorAll('.traj-series')];
  let pinned = initialPinned;

  function setFocus(modelName) {
    const resolvedKey = matchModelKey(records, models, modelName);
    groups.forEach((g) => {
      const m = g.getAttribute('data-traj-model');
      const isF = Boolean(resolvedKey) && m === resolvedKey;
      g.classList.toggle('is-focused', isF);
      g.classList.toggle('is-dimmed', Boolean(resolvedKey) && !isF);
      const path = g.querySelector('.traj-path');
      const dot = g.querySelector('.traj-dot');
      const lbl = g.querySelector('.traj-lbl');
      if (path) path.setAttribute('stroke-width', isF ? '3.1' : (models.indexOf(m) < 8 || lateSet.has(m) ? '2.1' : '1.25'));
      if (dot) {
        dot.setAttribute('r', isF ? '4.8' : (models.indexOf(m) < 8 || lateSet.has(m) ? '3.4' : '2.5'));
        dot.setAttribute('fill', isF ? '#cdb27e' : '#fffefa');
      }
      if (lbl && isF) lbl.setAttribute('opacity', '1');
    });
    if (!readoutEl) return;
    if (!resolvedKey) {
      readoutEl.innerHTML = `
        <span class="chart-readout__hint">${zh ? '悬停任意曲线查看 0→300 局演进；点击固定或切换该选手。' : 'Hover any line to inspect rating trajectory from match 0 to 300; click to pin.'}</span>
        ${traj.top4_lock_game ? `<span class="mono" style="color:var(--copper)">${zh ? `前四稳定于第 ${traj.top4_lock_game} 局` : `Top-4 locks @ game ${traj.top4_lock_game}`}</span>` : ''}
      `;
      return;
    }
    const sc = traj.scores?.[resolvedKey] || [];
    const rk = traj.ranks?.[resolvedKey] || [];
    const lastSc = sc[sc.length - 1];
    const lastRk = rk[rk.length - 1];
    const firstNonNull = sc.findIndex((v) => v != null);
    const startG = firstNonNull >= 0 ? cps[firstNonNull] : 0;
    const lm = lateMetaMap.get(resolvedKey);
    const startLabel = lm?.first_match
      ? (zh ? `第 ${lm.first_match} 局入场（共 ${lm.games} 局）` : `Entered @ game ${lm.first_match} (${lm.games} games)`)
      : startG > 0
        ? (zh ? `首现检查点：第 ${startG} 局` : `First checkpoint @ game ${startG}`)
      : (zh ? '全程参评' : 'Full season');
    readoutEl.innerHTML = `
      <span><strong>${escHtml(resolvedKey)}</strong> · <span class="mono">${zh ? `最终 #${lastRk} (${Number(lastSc).toFixed(1)})` : `Final #${lastRk} (${Number(lastSc).toFixed(1)})`}</span> · <span class="mono">${startLabel}</span></span>
      ${options.seasonCode ? `<a class="jump-link" href="${escHtml(modelHubUrl(records, resolvedKey, options.seasonCode))}">${zh ? '选手档案' : 'Open dossier'} →</a>` : ''}
    `;
  }

  groups.forEach((g) => {
    const m = g.getAttribute('data-traj-model');
    g.addEventListener('mouseenter', () => setFocus(m));
    g.addEventListener('focus', () => setFocus(m));
    g.addEventListener('mouseleave', () => setFocus(pinned));
    g.addEventListener('blur', () => setFocus(pinned));
    g.addEventListener('click', () => {
      if (options.onModelSelect) {
        options.onModelSelect(m);
      } else {
        pinned = pinned === m ? null : m;
        setFocus(pinned);
      }
    });
    g.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (options.onModelSelect) options.onModelSelect(m);
        else { pinned = pinned === m ? null : m; setFocus(pinned); }
      } else if (e.key === 'Escape') {
        setFocus(pinned);
      }
    });
  });

  setFocus(pinned);
}

/**
 * 1. Interactive 7-Condition Protocol Bump Chart (16 championship models)
 */
export function renderBumpChart(containerEl, research, records, options = {}) {
  if (!containerEl || !research?.bump_conditions?.length) return;
  const zh = getLang() === 'zh';
  const conds = research.bump_conditions;
  const allModels = Object.entries(conds[0].ranks)
    .sort((a, b) => a[1].rank - b[1].rank)
    .map(([name]) => name);
  const maxRank = allModels.length;

  const W = options.width || 1120;
  const H = options.height || 396;
  const padL = 146;
  const padR = 146;
  const padT = 42;
  const padB = 26;
  const xOf = (i) => padL + (i / Math.max(1, conds.length - 1)) * (W - padL - padR);
  const yOf = (r) => padT + ((Math.min(maxRank, Math.max(1, r)) - 1) / Math.max(1, maxRank - 1)) * (H - padT - padB);

  let pinnedModel = matchModelKey(records, allModels, options.pinnedModel);
  const hiSet = new Set(Array.isArray(options.highlightCodes) ? options.highlightCodes : []);
  const hiLabel = options.highlightLabel || '';
  const colW = conds.length > 1 ? ((W - padL - padR) / (conds.length - 1)) : 120;

  const colHeaders = conds.map((c, i) => {
    const x = xOf(i);
    const lbl = bumpLabel(c.code, c.label, c.label_zh);
    const isLit = hiSet.has(c.code);
    const veilW = Math.min(92, colW * 0.72);
    return `
      <g class="chart-col-head ${isLit ? 'is-axis-lit' : ''}" data-cond-code="${escHtml(c.code)}">
        ${isLit ? `<rect class="bump-col-veil" x="${(x - veilW / 2).toFixed(1)}" y="${padT - 38}" width="${veilW.toFixed(1)}" height="${(H - padB - padT + 46).toFixed(1)}" rx="8" fill="rgba(29,92,99,0.10)" stroke="rgba(29,92,99,0.34)" stroke-width="1.2" />` : ''}
        <line x1="${x.toFixed(1)}" y1="${padT - 6}" x2="${x.toFixed(1)}" y2="${H - padB + 6}" stroke="${isLit ? 'rgba(29,92,99,0.45)' : 'rgba(20,46,64,0.10)'}" stroke-dasharray="${isLit ? 'none' : '3 3'}" stroke-width="${isLit ? 1.5 : 1}" />
        <text x="${x.toFixed(1)}" y="15" text-anchor="middle" font-size="11" font-weight="700" fill="${isLit ? '#1d5c63' : '#142e40'}">${escHtml(lbl)}</text>
        <text x="${x.toFixed(1)}" y="29" text-anchor="middle" font-size="10" fill="${isLit ? '#1d5c63' : '#4b626d'}" font-family="var(--font-mono)">ρ=${c.rho.toFixed(2)} · ${c.decisive_pct}%</text>
      </g>
    `;
  }).join('');

  const seriesHtml = allModels.map((m, mi) => {
    const pts = conds.map((c, i) => {
      const info = c.ranks[m];
      return info ? { x: xOf(i), y: yOf(info.rank), rank: info.rank, score: info.score, label: bumpLabel(c.code, c.label, c.label_zh) } : null;
    });
    const validPts = pts.filter(Boolean);
    const firstRank = validPts[0]?.rank ?? 16;
    const lastRank = validPts[validPts.length - 1]?.rank ?? 16;
    const isMajorMover = Math.abs(firstRank - lastRank) >= 8 || lastRank <= 4;
    const isFeatured = mi < 8 || isMajorMover;
    const col = isMajorMover && mi >= 8 ? '#a14c30' : (mi < 8 ? SERIES_PALETTE[mi % SERIES_PALETTE.length] : '#7f939c');
    let d = '';
    for (let i = 0; i < validPts.length; i++) {
      if (i === 0) {
        d += `M ${validPts[i].x.toFixed(1)} ${validPts[i].y.toFixed(1)}`;
      } else {
        const mx = ((validPts[i - 1].x + validPts[i].x) / 2).toFixed(1);
        d += ` C ${mx} ${validPts[i - 1].y.toFixed(1)}, ${mx} ${validPts[i].y.toFixed(1)}, ${validPts[i].x.toFixed(1)} ${validPts[i].y.toFixed(1)}`;
      }
    }
    const first = validPts[0];
    const last = validPts[validPts.length - 1];
    const shortLbl = m.length > 16 ? `${m.slice(0, 15)}…` : m;
    const dots = validPts.map((p) => (
      `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${isFeatured ? 3.8 : 2.5}" fill="#fffefa" stroke="${col}" stroke-width="${isFeatured ? 2 : 1.3}" />`
    )).join('');
    return `
      <g class="viz-series bump-series" data-bump-model="${escHtml(m)}" tabindex="0" role="button" aria-label="${escHtml(m)}">
        <path d="${d}" fill="none" stroke="transparent" stroke-width="12" />
        ${isFeatured ? `<path d="${d}" fill="none" stroke="#fffefa" stroke-width="4.2" stroke-opacity="0.72" />` : ''}
        <path d="${d}" fill="none" stroke="${col}" stroke-width="${isFeatured ? 2.3 : 1.25}" stroke-opacity="${isFeatured ? 0.92 : 0.44}" />
        ${dots}
        ${first ? `<text x="${(padL - 10).toFixed(1)}" y="${(first.y + 3.5).toFixed(1)}" text-anchor="end" font-size="10.2" font-weight="${isFeatured ? 650 : 500}" fill="${isFeatured ? '#142e40' : '#4b626d'}">#${first.rank} ${escHtml(shortLbl)}</text>` : ''}
        ${last ? `<text x="${(W - padR + 10).toFixed(1)}" y="${(last.y + 3.5).toFixed(1)}" text-anchor="start" font-size="10.2" font-weight="${isFeatured ? 650 : 500}" fill="${isFeatured ? '#142e40' : '#4b626d'}">#${last.rank} ${escHtml(shortLbl)}</text>` : ''}
      </g>
    `;
  }).join('');

  const readoutId = `${containerEl.id || 'bump'}-readout`;
  containerEl.innerHTML = `
    <div class="chart-svg-wrap">
      <svg class="viz-svg viz-svg--wide" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${zh ? '七条件协议排名流图' : 'Seven-condition protocol rank bump chart'}">
        ${colHeaders}
        ${seriesHtml}
      </svg>
    </div>
    <div class="chart-readout" id="${escHtml(readoutId)}"></div>
  `;

  const readoutEl = containerEl.querySelector(`#${CSS.escape(readoutId)}`);
  const groups = [...containerEl.querySelectorAll('.bump-series')];

  function setFocus(modelName) {
    const resolvedKey = matchModelKey(records, allModels, modelName);
    groups.forEach((g) => {
      const m = g.getAttribute('data-bump-model');
      g.classList.toggle('is-focused', Boolean(resolvedKey) && m === resolvedKey);
      g.classList.toggle('is-dimmed', Boolean(resolvedKey) && m !== resolvedKey);
    });
    if (!readoutEl) return;
    if (!resolvedKey) {
      if (hiSet.size && hiLabel) {
        readoutEl.innerHTML = `
          <span class="chart-readout__hint"><strong style="color:var(--teal)">${zh ? '已联动维度：' : 'Linked axis: '}${escHtml(hiLabel)}</strong> · ${zh ? '悬停任意模型查看具体排名变化。' : 'Hover any model trajectory to inspect shifts.'}</span>
          <button type="button" class="btn btn--ghost btn--sm" data-clear-axis-hi>${zh ? '清除维度高亮' : 'Clear axis highlight'}</button>
        `;
        readoutEl.querySelector('[data-clear-axis-hi]')?.addEventListener('click', () => {
          options.onClearHighlight?.();
        });
      } else {
        readoutEl.innerHTML = `
          <span class="chart-readout__hint">${zh ? '悬停任意模型轨迹查看七条件排名变化；点击固定或直达该模型档案。' : 'Hover any model trajectory to inspect rank shifts across all seven protocols; click to inspect its dossier.'}</span>
          <span class="mono" style="color:var(--ink-2)">${zh ? '实时 → 固定时钟：ρ=0.50' : 'Real-Time → Fixed Clock: ρ=0.50'}</span>
        `;
      }
      return;
    }
    const steps = conds.map((c) => {
      const info = c.ranks[resolvedKey];
      const lbl = bumpLabel(c.code, c.label, c.label_zh);
      return info ? `${lbl} #${info.rank}` : `${lbl} —`;
    }).join(' · ');
    const rFirst = conds[0].ranks[resolvedKey]?.rank;
    const rLast = conds[conds.length - 1].ranks[resolvedKey]?.rank;
    const shift = (rFirst && rLast) ? (rFirst - rLast) : 0;
    const shiftStr = shift === 0 ? '±0' : (shift > 0 ? `+${shift}` : `${shift}`);
    const href = modelHubUrl(records, resolvedKey, 'E1-r1');
    readoutEl.innerHTML = `
      <span><strong>${escHtml(resolvedKey)}</strong> <span class="mono" style="color:${shift >= 0 ? 'var(--teal)' : 'var(--copper)'}">(${shiftStr})</span> · <span class="mono">${escHtml(steps)}</span></span>
      <a class="jump-link" href="${escHtml(href)}">${zh ? '查看档案' : 'Open dossier'} →</a>
    `;
  }

  groups.forEach((g) => {
    const m = g.getAttribute('data-bump-model');
    g.addEventListener('mouseenter', () => setFocus(m));
    g.addEventListener('focus', () => setFocus(m));
    g.addEventListener('mouseleave', () => setFocus(pinnedModel));
    g.addEventListener('blur', () => setFocus(pinnedModel));
    g.addEventListener('click', () => {
      if (options.onModelSelect) options.onModelSelect(m);
      else { pinnedModel = pinnedModel === m ? null : m; setFocus(pinnedModel); }
    });
    g.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (options.onModelSelect) options.onModelSelect(m);
        else { pinnedModel = pinnedModel === m ? null : m; setFocus(pinnedModel); }
      } else if (e.key === 'Escape') {
        setFocus(pinnedModel);
      }
    });
  });

  setFocus(pinnedModel);
}

/**
 * 2. Serving & Precision Signed Contrast Interval Plot
 */
export function renderServingContrastSvg(containerEl, research, records, options = {}) {
  if (!containerEl || !research?.serving_contrasts?.length) return;
  const zh = getLang() === 'zh';
  const limit = options.limit || 12;
  const sorted = [...research.serving_contrasts].sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
  const rows = sorted.slice(0, limit);
  const W = 820;
  const H = 310;
  const padL = 228;
  const padR = 64;
  const padT = 18;
  const padB = 28;
  const maxAbs = Math.max(...rows.map((r) => Math.abs(r.delta) + (r.se2 || 0)), 700);
  const bound = Math.ceil(maxAbs / 100) * 100;
  const xOf = (v) => padL + ((v + bound) / (2 * bound)) * (W - padL - padR);
  const rowH = (H - padT - padB) / Math.max(1, rows.length);
  const xZero = xOf(0);

  const ticks = [-600, -300, 0, 300, 600].filter((v) => Math.abs(v) <= bound);
  const gridHtml = ticks.map((v) => {
    const x = xOf(v);
    return `
      <line x1="${x.toFixed(1)}" y1="${padT - 4}" x2="${x.toFixed(1)}" y2="${H - padB + 2}" stroke="${v === 0 ? 'rgba(20,46,64,0.34)' : 'rgba(20,46,64,0.08)'}" stroke-width="${v === 0 ? 1.4 : 1}" />
      <text x="${x.toFixed(1)}" y="${H - 8}" text-anchor="middle" font-size="10.5" fill="#4b626d" font-family="var(--font-mono)">${v > 0 ? `+${v}` : v}</text>
    `;
  }).join('');

  const barsHtml = rows.map((r, i) => {
    const cy = padT + (i + 0.5) * rowH;
    const xVal = xOf(r.delta);
    const xLo = xOf(r.delta - r.se2);
    const xHi = xOf(r.delta + r.se2);
    const col = r.delta >= 0 ? '#205a60' : '#a14c30';
    const lbl = `${r.model.replace(/-A3B|-Instruct|-Reasoning/g, '')} · ${r.label}`;
    const shortLbl = lbl.length > 32 ? `${lbl.slice(0, 31)}…` : lbl;
    const barX = Math.min(xZero, xVal);
    const barW = Math.max(2, Math.abs(xVal - xZero));
    return `
      <g class="viz-bar-item" data-sc-idx="${i}" tabindex="0" role="button" aria-label="${escHtml(lbl)}">
        <rect x="0" y="${(cy - rowH / 2).toFixed(1)}" width="${W}" height="${rowH.toFixed(1)}" fill="transparent" />
        <text x="${padL - 10}" y="${(cy + 3.5).toFixed(1)}" text-anchor="end" font-size="10.8" font-weight="${i < 2 ? 700 : 500}" fill="#142e40">${escHtml(shortLbl)}</text>
        <rect x="${barX.toFixed(1)}" y="${(cy - 4.5).toFixed(1)}" width="${barW.toFixed(1)}" height="9" rx="3" fill="${col}" fill-opacity="0.22" />
        <line x1="${xLo.toFixed(1)}" y1="${cy.toFixed(1)}" x2="${xHi.toFixed(1)}" y2="${cy.toFixed(1)}" stroke="${col}" stroke-width="1.6" />
        <circle cx="${xVal.toFixed(1)}" cy="${cy.toFixed(1)}" r="3.8" fill="${col}" stroke="#fffefa" stroke-width="1.3" />
        <text x="${W - 4}" y="${(cy + 3.5).toFixed(1)}" text-anchor="end" font-size="10.8" font-weight="700" fill="${col}" font-family="var(--font-mono)">${r.delta >= 0 ? '+' : ''}${r.delta.toFixed(1)}</text>
      </g>
    `;
  }).join('');

  const readoutId = `${containerEl.id || 'sc'}-readout`;
  containerEl.innerHTML = `
    <div class="chart-svg-wrap">
      <svg class="viz-svg" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${zh ? '推理后端与精度对比图' : 'Serving and precision contrast plot'}">
        ${gridHtml}
        ${barsHtml}
      </svg>
    </div>
    <div class="chart-readout" id="${escHtml(readoutId)}"></div>
  `;

  const readoutEl = containerEl.querySelector(`#${CSS.escape(readoutId)}`);
  let pinned = null;

  function showRow(idx) {
    containerEl.querySelectorAll('.viz-bar-item').forEach((g) => {
      const gi = Number(g.getAttribute('data-sc-idx'));
      g.classList.toggle('is-focused', idx !== null && gi === idx);
      g.classList.toggle('is-dimmed', idx !== null && gi !== idx);
    });
    if (!readoutEl) return;
    if (idx === null) {
      readoutEl.innerHTML = `
        <span class="chart-readout__hint">${zh ? '全部 34 组推理后端与精度对照平均绝对分差 163.0 分（24 组同权重为 182.5 分）。' : 'All 34 serving & precision contrasts average 163.0 points (24 weight-identical: 182.5 pts).'}</span>
      `;
      return;
    }
    const r = rows[idx];
    const href = modelHubUrl(records, r.model, 'E6-ladder');
    readoutEl.innerHTML = `
      <span><strong>${escHtml(r.model)}</strong> · ${escHtml(r.label)} · <span class="mono" style="color:${r.delta >= 0 ? 'var(--teal)' : 'var(--copper)'}">${r.delta >= 0 ? '+' : ''}${r.delta.toFixed(1)} ± ${r.se2.toFixed(0)}</span> (${r.games} ${zh ? '局' : 'matches'})</span>
      <a class="jump-link" href="${escHtml(href)}">${escHtml(seasonShort('E6-ladder'))} →</a>
    `;
  }

  containerEl.querySelectorAll('.viz-bar-item').forEach((g) => {
    const i = Number(g.getAttribute('data-sc-idx'));
    g.addEventListener('mouseenter', () => showRow(i));
    g.addEventListener('focus', () => showRow(i));
    g.addEventListener('mouseleave', () => showRow(pinned));
    g.addEventListener('blur', () => showRow(pinned));
    g.addEventListener('click', () => { pinned = pinned === i ? null : i; showRow(pinned); });
    g.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pinned = pinned === i ? null : i; showRow(pinned); }
      else if (e.key === 'Escape') { showRow(pinned); }
    });
  });
  showRow(null);
}

/**
 * 3. Cross-Harness 9-Model Span Dumbbell Plot
 */
export function renderHarnessDumbbellSvg(containerEl, research, records) {
  if (!containerEl || !research?.cross_harness?.length) return;
  const zh = getLang() === 'zh';
  const rows = [...research.cross_harness].sort((a, b) => b.span - a.span);
  const W = 820;
  const H = 290;
  const padL = 186;
  const padR = 72;
  const padT = 26;
  const padB = 28;
  const allScores = rows.flatMap((r) => Object.values(r.harnesses || {}));
  const minS = Math.floor((Math.min(...allScores) - 40) / 100) * 100;
  const maxS = Math.ceil((Math.max(...allScores) + 40) / 100) * 100;
  const xOf = (v) => padL + ((v - minS) / Math.max(1, maxS - minS)) * (W - padL - padR);
  const rowH = (H - padT - padB) / Math.max(1, rows.length);

  const harnessColor = {
    codex: '#205a60',
    'claude-code': '#2b5f8c',
    openclaw: '#2e7a56',
    'gemini-cli': '#8f6a20',
    pi: '#a14c30',
  };

  let gridHtml = '';
  for (let v = minS; v <= maxS; v += 200) {
    const x = xOf(v);
    gridHtml += `
      <line x1="${x.toFixed(1)}" y1="${padT - 4}" x2="${x.toFixed(1)}" y2="${H - padB + 2}" stroke="${v === 1000 ? 'rgba(20,46,64,0.28)' : 'rgba(20,46,64,0.08)'}" stroke-dasharray="${v === 1000 ? '3 3' : ''}" />
      <text x="${x.toFixed(1)}" y="${H - 8}" text-anchor="middle" font-size="10.2" fill="#4b626d" font-family="var(--font-mono)">${v}</text>
    `;
  }

  const legend = Object.entries(harnessColor).map(([name, col], idx) => `
    <g transform="translate(${padL + idx * 108}, 12)">
      <circle cx="0" cy="-3" r="4" fill="${col}" />
      <text x="8" y="0" font-size="10" font-weight="600" fill="#3d5663" font-family="var(--font-mono)">${escHtml(name)}</text>
    </g>
  `).join('');

  const rowsHtml = rows.map((r, i) => {
    const cy = padT + (i + 0.5) * rowH;
    const entries = Object.entries(r.harnesses || {});
    const xs = entries.map(([, v]) => xOf(v));
    const xLo = Math.min(...xs);
    const xHi = Math.max(...xs);
    const shortModel = r.model.length > 22 ? `${r.model.slice(0, 21)}…` : r.model;
    const dots = entries.map(([h, v]) => (
      `<circle cx="${xOf(v).toFixed(1)}" cy="${cy.toFixed(1)}" r="4.5" fill="${harnessColor[h] || '#205a60'}" stroke="#fffefa" stroke-width="1.3"><title>${escHtml(`${h}: ${v.toFixed(1)}`)}</title></circle>`
    )).join('');
    return `
      <g class="viz-bar-item" data-hd-idx="${i}" tabindex="0" role="button" aria-label="${escHtml(r.model)}">
        <rect x="0" y="${(cy - rowH / 2).toFixed(1)}" width="${W}" height="${rowH.toFixed(1)}" fill="transparent" />
        <text x="${padL - 10}" y="${(cy + 3.5).toFixed(1)}" text-anchor="end" font-size="10.8" font-weight="${i < 2 ? 700 : 500}" fill="#142e40">${escHtml(shortModel)}</text>
        <line x1="${xLo.toFixed(1)}" y1="${cy.toFixed(1)}" x2="${xHi.toFixed(1)}" y2="${cy.toFixed(1)}" stroke="#8ea3ab" stroke-width="2.4" />
        ${dots}
        <text x="${W - 4}" y="${(cy + 3.5).toFixed(1)}" text-anchor="end" font-size="10.8" font-weight="700" fill="#a14c30" font-family="var(--font-mono)">Δ${r.span.toFixed(0)}</text>
      </g>
    `;
  }).join('');

  const readoutId = `${containerEl.id || 'hd'}-readout`;
  containerEl.innerHTML = `
    <div class="chart-svg-wrap">
      <svg class="viz-svg" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${zh ? '跨代理框架评分极差图' : 'Cross-harness rating spread plot'}">
        ${legend}
        ${gridHtml}
        ${rowsHtml}
      </svg>
    </div>
    <div class="chart-readout" id="${escHtml(readoutId)}"></div>
  `;

  const readoutEl = containerEl.querySelector(`#${CSS.escape(readoutId)}`);
  let pinned = null;

  function showRow(idx) {
    containerEl.querySelectorAll('.viz-bar-item').forEach((g) => {
      const gi = Number(g.getAttribute('data-hd-idx'));
      g.classList.toggle('is-focused', idx !== null && gi === idx);
      g.classList.toggle('is-dimmed', idx !== null && gi !== idx);
    });
    if (!readoutEl) return;
    if (idx === null) {
      readoutEl.innerHTML = `
        <span class="chart-readout__hint">${zh ? '9 个多框架模型最高与最低框架均分之差平均 147.0 分，最大达 486.9 分。' : 'Across 9 multi-harness models, the highest-to-lowest harness mean gap averages 147.0 pts and reaches 486.9 pts.'}</span>
      `;
      return;
    }
    const r = rows[idx];
    const detail = Object.entries(r.harnesses || {})
      .sort((a, b) => b[1] - a[1])
      .map(([h, v]) => `${h} ${v.toFixed(1)}`)
      .join(' · ');
    const href = modelHubUrl(records, r.model, 'E3-duel');
    readoutEl.innerHTML = `
      <span><strong>${escHtml(r.model)}</strong> · <span class="mono">Δ ${r.span.toFixed(1)}</span> · <span class="mono">${escHtml(detail)}</span></span>
      <a class="jump-link" href="${escHtml(href)}">${escHtml(seasonShort('E3-duel'))} →</a>
    `;
  }

  containerEl.querySelectorAll('.viz-bar-item').forEach((g) => {
    const i = Number(g.getAttribute('data-hd-idx'));
    g.addEventListener('mouseenter', () => showRow(i));
    g.addEventListener('focus', () => showRow(i));
    g.addEventListener('mouseleave', () => showRow(pinned));
    g.addEventListener('blur', () => showRow(pinned));
    g.addEventListener('click', () => { pinned = pinned === i ? null : i; showRow(pinned); });
    g.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pinned = pinned === i ? null : i; showRow(pinned); }
      else if (e.key === 'Escape') { showRow(pinned); }
    });
  });
  showRow(null);
}

/**
 * 4. 46-Model 1v1 vs. 4-Player Free-for-All Transfer Scatter
 */
export function renderFfaScatterSvg(containerEl, research, records, options = {}) {
  const ffa = research?.ffa_transfer;
  if (!containerEl || !ffa?.scatter?.length) return;
  const zh = getLang() === 'zh';
  const pts = ffa.scatter;
  const W = options.width || 960;
  const H = options.height || 310;
  const padL = 56;
  const padR = 48;
  const padT = 22;
  const padB = 38;
  const xs = pts.map((p) => p.duel_score);
  const ys = pts.map((p) => p.ffa_score);
  const lo = Math.floor((Math.min(...xs, ...ys) - 40) / 100) * 100;
  const hi = Math.ceil((Math.max(...xs, ...ys) + 40) / 100) * 100;
  const xOf = (v) => padL + ((v - lo) / Math.max(1, hi - lo)) * (W - padL - padR);
  const yOf = (v) => H - padB - ((v - lo) / Math.max(1, hi - lo)) * (H - padT - padB);

  let gridHtml = '';
  for (let v = lo; v <= hi; v += 200) {
    const x = xOf(v);
    const y = yOf(v);
    gridHtml += `
      <line x1="${x.toFixed(1)}" y1="${padT}" x2="${x.toFixed(1)}" y2="${H - padB}" stroke="rgba(20,46,64,0.07)" />
      <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="rgba(20,46,64,0.07)" />
      <text x="${x.toFixed(1)}" y="${H - 14}" text-anchor="middle" font-size="10" fill="#4b626d" font-family="var(--font-mono)">${v}</text>
      <text x="${padL - 8}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" font-size="10" fill="#4b626d" font-family="var(--font-mono)">${v}</text>
    `;
  }

  const diag = `<line x1="${xOf(lo).toFixed(1)}" y1="${yOf(lo).toFixed(1)}" x2="${xOf(hi).toFixed(1)}" y2="${yOf(hi).toFixed(1)}" stroke="rgba(20,46,64,0.22)" stroke-dasharray="4 4" />`;
  const rx1 = lo + 40;
  const rx2 = hi - 40;
  const ry1 = ffa.intercept + ffa.slope * rx1;
  const ry2 = ffa.intercept + ffa.slope * rx2;
  const regLine = `<line x1="${xOf(rx1).toFixed(1)}" y1="${yOf(ry1).toFixed(1)}" x2="${xOf(rx2).toFixed(1)}" y2="${yOf(ry2).toFixed(1)}" stroke="#205a60" stroke-width="2" stroke-opacity="0.72" />`;
  const diagEndLbl = `<text x="${(xOf(hi) - 4).toFixed(1)}" y="${(yOf(hi) + 12).toFixed(1)}" text-anchor="end" font-size="9.2" fill="#6b7f88" font-family="var(--font-mono)">y = x</text>`;
  const regEndLbl = `<text x="${(xOf(rx2) - 4).toFixed(1)}" y="${(yOf(ry2) + 13).toFixed(1)}" text-anchor="end" font-size="9.2" font-weight="650" fill="#205a60" font-family="var(--font-mono)">${zh ? `拟合斜率 ${ffa.slope.toFixed(2)}` : `OLS slope ${ffa.slope.toFixed(2)}`}</text>`;

  // Select 5 well-spaced callouts (top duelists, #1 FFA, top riser, top dropper) + collision avoidance
  const topDuel = [...pts].sort((a, b) => a.duel_rank - b.duel_rank);
  const topFfa = [...pts].sort((a, b) => a.ffa_rank - b.ffa_rank);
  const risers = [...pts].sort((a, b) => b.rank_delta - a.rank_delta);
  const droppers = [...pts].sort((a, b) => a.rank_delta - b.rank_delta);
  const pickNames = [];
  const tryAdd = (p) => {
    if (!p || pickNames.includes(p.model) || pickNames.length >= 5) return;
    pickNames.push(p.model);
  };
  tryAdd(topDuel[0]);
  tryAdd(topFfa[0]);
  tryAdd(risers[0]);
  tryAdd(droppers[0]);
  tryAdd(risers[1]);
  const labelSet = new Set(pickNames);

  // Compute de-overlapped label placements with side flipping & leader lines
  const placedLabels = [];
  for (const p of pts) {
    if (!labelSet.has(p.model)) continue;
    const cx = xOf(p.duel_score);
    const cy = yOf(p.ffa_score);
    const flipLeft = cx > W - 185;
    const nudgeDown = flipLeft && cy < padT + 110 && cy > padT + 28 ? 16 : 0;
    placedLabels.push({
      model: p.model,
      cx,
      cy,
      flipLeft,
      lx: flipLeft ? cx - 10 : cx + 10,
      ly: cy + 3 + nudgeDown,
    });
  }
  for (const side of [false, true]) {
    const grp = placedLabels.filter((l) => l.flipLeft === side).sort((a, b) => a.ly - b.ly);
    const minGap = 15.5;
    for (let i = 1; i < grp.length; i++) {
      if (grp[i].ly - grp[i - 1].ly < minGap) {
        grp[i].ly = grp[i - 1].ly + minGap;
      }
    }
    const bottomMax = H - padB - 8;
    if (grp.length && grp[grp.length - 1].ly > bottomMax) {
      grp[grp.length - 1].ly = bottomMax;
      for (let i = grp.length - 2; i >= 0; i--) {
        if (grp[i + 1].ly - grp[i].ly < minGap) {
          grp[i].ly = grp[i + 1].ly - minGap;
        }
      }
    }
    if (grp.length && grp[0].ly < padT + 10) {
      const delta = (padT + 10) - grp[0].ly;
      grp.forEach((l) => { l.ly += delta; });
    }
  }
  const labelPosMap = new Map(placedLabels.map((l) => [l.model, l]));

  const dotsHtml = pts.map((p, i) => {
    const cx = xOf(p.duel_score);
    const cy = yOf(p.ffa_score);
    const isTop = p.duel_rank <= 10 || p.ffa_rank <= 10;
    const col = Math.abs(p.rank_delta) >= 6 ? '#a14c30' : (isTop ? '#205a60' : '#4a6c7a');
    return `
      <g class="viz-dot-item" data-ffa-idx="${i}" tabindex="0" role="button" aria-label="${escHtml(p.model)}">
        <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${isTop ? 5.2 : 4}" fill="${col}" fill-opacity="0.86" stroke="#fffefa" stroke-width="1.3" />
      </g>
    `;
  }).join('');

  const labelsHtml = pts.map((p) => {
    const lp = labelPosMap.get(p.model);
    if (!lp) return '';
    const shortM = p.model.replace(/-A3B|-Instruct|-Reasoning/g, '');
    const dispM = shortM.length > 18 ? `${shortM.slice(0, 17)}…` : shortM;
    return `
      <g class="viz-ffa-label" pointer-events="none">
        <line x1="${lp.cx.toFixed(1)}" y1="${lp.cy.toFixed(1)}" x2="${(lp.lx + (lp.flipLeft ? 3 : -3)).toFixed(1)}" y2="${(lp.ly - 3).toFixed(1)}" stroke="rgba(20,46,64,0.38)" stroke-width="1" />
        <text x="${lp.lx.toFixed(1)}" y="${lp.ly.toFixed(1)}" text-anchor="${lp.flipLeft ? 'end' : 'start'}" font-size="9.6" font-weight="650" fill="#142e40" style="paint-order:stroke;stroke:#fffefa;stroke-width:3.6px;stroke-linejoin:round">${escHtml(dispM)}</text>
      </g>
    `;
  }).join('');

  const readoutId = `${containerEl.id || 'ffa'}-readout`;
  containerEl.innerHTML = `
    <div class="chart-svg-wrap">
      <svg class="viz-svg" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${zh ? '1v1 与四人混战评分散点图' : '1v1 versus 4-player free-for-all scatter plot'}">
        ${gridHtml}
        ${diag}
        ${regLine}
        ${diagEndLbl}
        ${regEndLbl}
        <text x="${(W - padR).toFixed(1)}" y="${(H - 3).toFixed(1)}" text-anchor="end" font-size="10" fill="#3d5663">${zh ? '1v1 生态评分 →' : '1v1 Open Duel Rating →'}</text>
        <text x="${(padL + 6).toFixed(1)}" y="${(padT + 12).toFixed(1)}" text-anchor="start" font-size="10" fill="#3d5663">${zh ? '↑ 四人混战评分' : '↑ 4P Free-for-All Rating'}</text>
        ${dotsHtml}
        <g class="viz-ffa-labels-layer">${labelsHtml}</g>
      </svg>
    </div>
    <div class="chart-readout" id="${escHtml(readoutId)}"></div>
  `;

  const readoutEl = containerEl.querySelector(`#${CSS.escape(readoutId)}`);
  let pinned = null;

  function showPt(idx) {
    containerEl.querySelectorAll('.viz-dot-item').forEach((g) => {
      const gi = Number(g.getAttribute('data-ffa-idx'));
      g.classList.toggle('is-focused', idx !== null && gi === idx);
      g.classList.toggle('is-dimmed', idx !== null && gi !== idx);
    });
    if (!readoutEl) return;
    if (idx === null) {
      readoutEl.innerHTML = `
        <span class="chart-readout__hint">${zh ? `46 模型跨赛制相关 ρ=${ffa.model_rho.toFixed(2)}，标准差由 ${ffa.duel_sd.toFixed(0)} 收敛至 ${ffa.ffa_sd.toFixed(0)}（悬停查看单模型位次变化）。` : `46 models correlate at ρ=${ffa.model_rho.toFixed(2)} while rating spread compresses from SD ${ffa.duel_sd.toFixed(0)} to ${ffa.ffa_sd.toFixed(0)}.`}</span>
      `;
      return;
    }
    const p = pts[idx];
    const href = modelHubUrl(records, p.model, 'E3-ffa');
    const rd = p.rank_delta > 0 ? `+${p.rank_delta}` : `${p.rank_delta}`;
    readoutEl.innerHTML = `
      <span><strong>${escHtml(p.model)}</strong> · <span class="mono">1v1 ${p.duel_score.toFixed(1)} (#${p.duel_rank}) → 4P FFA ${p.ffa_score.toFixed(1)} (#${p.ffa_rank}, ${rd})</span></span>
      <a class="jump-link" href="${escHtml(href)}">${escHtml(seasonShort('E3-ffa'))} →</a>
    `;
  }

  containerEl.querySelectorAll('.viz-dot-item').forEach((g) => {
    const i = Number(g.getAttribute('data-ffa-idx'));
    g.addEventListener('mouseenter', () => showPt(i));
    g.addEventListener('focus', () => showPt(i));
    g.addEventListener('mouseleave', () => showPt(pinned));
    g.addEventListener('blur', () => showPt(pinned));
    g.addEventListener('click', () => {
      if (options.onModelSelect) options.onModelSelect(pts[i].model);
      else { pinned = pinned === i ? null : i; showPt(pinned); }
    });
    g.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (options.onModelSelect) options.onModelSelect(pts[i].model);
        else { pinned = pinned === i ? null : i; showPt(pinned); }
      } else if (e.key === 'Escape') {
        showPt(pinned);
      }
    });
  });
  showPt(null);
}

/**
 * 5. External Benchmark Alignment Heatmap Table
 */
export function renderExternalMatrix(containerEl, research) {
  if (!containerEl || !research?.external_summary?.length) return;
  const zh = getLang() === 'zh';
  const cellBg = (v) => {
    if (v >= 0.85) return 'rgba(32,90,96,0.22)';
    if (v >= 0.72) return 'rgba(32,90,96,0.13)';
    if (v >= 0.55) return 'rgba(32,90,96,0.06)';
    if (v < 0) return 'rgba(161,76,48,0.12)';
    return 'transparent';
  };

  containerEl.innerHTML = `
    <div class="table-scroll">
      <table class="data-table">
        <thead>
          <tr>
            <th>${zh ? '评测轨道 / 控制变量' : 'Track / Control'}</th>
            <th style="text-align:right">τ² (Qwen)</th>
            <th style="text-align:right">τ² (Gemma)</th>
            <th style="text-align:right">TB All</th>
            <th style="text-align:right">TB Non-Err</th>
            <th style="text-align:right">TB Rasch</th>
          </tr>
        </thead>
        <tbody>
          ${research.external_summary.map((r) => `
            <tr class="${r.highlight ? 'is-highlight-row' : ''}">
              <td>${escHtml(bi(r.track, r.track_zh))}</td>
              <td class="mono" style="text-align:right;background:${cellBg(r.tau2_qwen)}">${r.tau2_qwen.toFixed(3)}</td>
              <td class="mono" style="text-align:right;background:${cellBg(r.tau2_gemma)}">${r.tau2_gemma.toFixed(3)}</td>
              <td class="mono" style="text-align:right;background:${cellBg(r.tb_all)}">${r.tb_all.toFixed(3)}</td>
              <td class="mono" style="text-align:right;background:${cellBg(r.tb_non_err)}">${r.tb_non_err.toFixed(3)}</td>
              <td class="mono" style="text-align:right;background:${cellBg(r.tb_rasch)}">${r.tb_rasch.toFixed(3)}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
    <div class="chart-readout">
      <span class="chart-readout__hint">${zh ? '实时轨道与 τ²-Qwen (0.833)、τ²-Gemma (0.734) 和 Terminal-Bench 全集 (0.816) 最一致；固定时钟在无错子集升至 0.921（源于 384/395 未解错误为代理超时）。' : 'Real-Time tracks τ²-Qwen (0.833), τ²-Gemma (0.734), and Terminal-Bench All (0.816); Fixed Clock peaks on TB Non-Err (0.921) where 384 of 395 unresolved errors are agent timeouts.'}</span>
    </div>
  `;
}
