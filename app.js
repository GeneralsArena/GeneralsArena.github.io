"use strict";

const PLAYER_COLORS = { P0: "#e15a54", P1: "#4b8edb", P2: "#d79a27", P3: "#27a887" };
const PAGE_SIZE = 10;
const EXPERIMENT_SLUGS = {
  "runtime-services": "runtime-services",
  "harness-strategy-interactions": "harness-strategy-interactions",
  "subscription-services": "subscription-services",
  "ablation-single-agent": "ablation-single-agent",
  "ablation-turn-based": "ablation-turn-based",
  "ablation-visual-observation": "ablation-visual-observation",
  "robustness-rating-evolution": "robustness-rating-evolution",
  "robustness-independent-ladders": "robustness-independent-ladders",
  "robustness-late-entry": "robustness-late-entry",
  "robustness-fixed-scenarios": "robustness-fixed-scenarios",
};
const state = {
  "view": "overview", experiments: [], boards: [], featured: [], experimentId: "", resultKey: "",
  "dimension": "rating", games: [], filtered: [], page: 0, search: "", participant: "",
  "status": "*", outcome: "*", tickMin: null, tickMax: null,
  "selected": null, replay: null, frameIndex: 0,
  "tab": "info", playing: false, timer: null,
};

const $ = selector => document.querySelector(selector);
const escapeHtml = value => String(value ?? "—").replace(/[&<>"']/g, character => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[character]);
const number = (value, digits = 0) => Number.isFinite(value)
  ? value.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits }) : "—";
const percent = value => Number.isFinite(value) ? `${number(value * 100, 1)}%` : "—";
function dataUrl(path) {
  const url = new URL(`./data/${path}`, window.location.href);
  url.searchParams.set("v", "release-3");
  return url.href;
}

async function requestJson(path) {
  const response = await fetch(dataUrl(path), { cache: "force-cache" });
  if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
  return response.json();
}

async function requestGzip(path) {
  const response = await fetch(dataUrl(path), { cache: "force-cache" });
  if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
  if (!("DecompressionStream" in window)) throw new Error("This browser cannot decompress replay data");
  return new Response(response.body.pipeThrough(new DecompressionStream("gzip"))).json();
}

function setStatus(text, failed = false) {
  $("#global-status").textContent = text;
  $("#connection-dot").className = `connection-dot ${failed ? "failed" : "online"}`;
}

function experiment(id = state.experimentId) {
  return state.experiments.find(item => item.id === id);
}

function experimentBoards(id = state.experimentId) {
  return state.boards.filter(board => board.experiment_id === id);
}

function selectedBoard() {
  const boards = experimentBoards();
  return boards.find(board => board.key === state.resultKey) || boards[0] || null;
}

function outcomeLabel(value) {
  return value === "decisive" ? "Decisive" : value === "draw" ? "Draw" : "Technical loss";
}

function statusLabel(value) { return value === "completed" ? "Completed" : "Failed"; }
function statusBadge(value) { return `<span class="status-badge ${escapeHtml(value)}">${statusLabel(value)}</span>`; }
function completeBadge() { return '<span class="status-badge completed">Completed</span>'; }

function syncRoute() {
  const parameters = new URLSearchParams({ view: state.view });
  if (state.experimentId) parameters.set("evaluation", EXPERIMENT_SLUGS[state.experimentId]);
  const result = experiment()?.results.find(item => item.key === state.resultKey);
  if (experiment()?.results.length > 1 && result) parameters.set("result", result.id);
  if (state.selected) parameters.set("game", state.selected.game_number);
  if (state.frameIndex && state.replay) parameters.set("tick", state.replay.frames[state.frameIndex].tick);
  if (state.tab !== "info") parameters.set("tab", state.tab);
  history.replaceState(null, "", `?${parameters}`);
}

function renderViewTabs() {
  document.querySelectorAll("[data-view]").forEach(button => {
    button.classList.toggle("active", button.dataset.view === state.view);
  });
  $("#overview-view").hidden = state.view !== "overview";
  $("#leaderboards-view").hidden = state.view !== "leaderboards";
  $("#records-view").hidden = state.view !== "records";
}

function selectView(view) {
  stopPlayback();
  state.view = view;
  renderViewTabs();
  if (view === "leaderboards") renderLeaderboards();
  if (view === "overview") loadFeatured().catch(showFailure);
  if (view === "records") {
    renderGroups();
    loadGames().catch(showFailure);
  }
  syncRoute();
}

function renderLeaderboards() {
  const list = $("#tournament-list");
  list.innerHTML = state.experiments.map(item => {
    const games = item.results.reduce((sum, result) => sum + result.games, 0);
    return `<button class="tournament-card ${item.id === state.experimentId ? "active" : ""}" data-id="${escapeHtml(item.id)}">
      <span class="eyebrow">${escapeHtml(item.category.toUpperCase())}</span>
      <strong>${escapeHtml(item.name)}</strong>
      <small>${number(games)} matches · ${item.participant_count} entrants</small>
    </button>`;
  }).join("");
  list.querySelectorAll(".tournament-card").forEach(button => {
    button.onclick = () => {
      state.experimentId = button.dataset.id;
      const board = experimentBoards()[0];
      state.resultKey = board?.key || experiment().results[0]?.key || "";
      renderLeaderboards();
      syncRoute();
    };
  });
  renderLeaderboardDetail();
}

function leaderboardTabs(board) {
  const boards = experimentBoards();
  const resultTabs = boards.length > 1 ? `<div class="leaderboard-tabs">${boards.map(item =>
    `<button data-result="${escapeHtml(item.key)}" class="${item.key === board.key ? "active" : ""}">${escapeHtml(item.result_name)}</button>`
  ).join("")}</div>` : "";
  const dimensions = [["rating", "Ranking"], ["gameplay", "Competitive Metrics"], ["runtime", "Service Performance"]];
  if (board.experiment_id === "subscription-services") dimensions.push(["utility", "Service Utility"]);
  return `${resultTabs}<div class="leaderboard-tabs">${dimensions.map(([key, label]) =>
    `<button data-dimension="${key}" class="${key === state.dimension ? "active" : ""}">${label}</button>`
  ).join("")}</div>`;
}

function sortedRows(board) {
  const metric = board.experiment_id === "subscription-services" ? "effective_service_rating" : "rating";
  return [...board.rows].sort((a, b) => (b[metric] ?? -Infinity) - (a[metric] ?? -Infinity));
}

function entrantIdentity(row, board) {
  const identity = row.identity || {};
  const providers = { bailian: "Bailian", volcengine: "Volcengine", kimi: "Kimi", minimax: "MiniMax", mimo: "MiMo", glm: "GLM" };
  const providerKey = String(identity.service_id || "").split("-")[0];
  const modelAliases = { "k3": "Kimi K3", "kimi-for-coding": "Kimi K2.7 Code", "glm-5.3": "GLM-5.3", "glm-5.3-flash": "GLM-5.3 Flash", "Qwen-3.8-Flash": "Qwen3.8 Flash", "Qwen-3.8-Max": "Qwen3.8 Max", "Qwen3.8-27B-DSpark": "Qwen3.8-27B + DSpark" };
  const model = modelAliases[identity.model] || identity.model || row.label;
  const title = board.experiment_id === "subscription-services"
    ? `${providers[providerKey] || providerKey} · ${model.replace(/-/g, " ").replace(/^GLM /, "GLM-")}`
    : model;
  const tags = [];
  if (board.experiment_id !== "subscription-services") {
    if (identity.infra) tags.push({ text: { sglang: "SGLang", vllm: "vLLM", transformers: "Transformers" }[identity.infra] || identity.infra, type: "config" });
    if (identity.quantization) tags.push({ text: identity.quantization, type: "config" });
    if (identity.think) tags.push({ text: identity.think === "no" ? "reasoning off" : identity.think === "yes" ? "reasoning on" : identity.think, type: "config" });
  }
  const harness = identity.harness_id || "reference";
  const prompt = identity.strategy_id || "neutral";
  tags.push({ text: { reference: "Reference", pi: "Pi", codex: "Codex" }[harness] || harness, type: "harness" });
  tags.push({ text: { optimized: "Detailed", detailed: "Detailed", neutral: "Neutral" }[prompt] || prompt, type: "prompt" });
  return `<div class="service-identity static"><strong>${escapeHtml(title)}</strong><span class="service-tags">${tags.map(tag => `<i class="tag-${tag.type}">${escapeHtml(tag.text)}</i>`).join("")}</span></div>`;
}

function primaryMetric(row, board) {
  const value = board.experiment_id === "subscription-services" ? row.effective_service_rating : row.rating;
  return `<span class="primary-metric">${number(value, 1)}</span>`;
}

function rankMedal(rank) {
  if (rank > 3) return `<span class="rank-number">${rank}</span>`;
  const metal = ["Gold", "Silver", "Bronze"][rank - 1];
  return `<span class="rank-medal rank-${rank}" role="img" aria-label="Rank ${rank} — ${metal}">
    <svg viewBox="0 0 32 38" aria-hidden="true" focusable="false">
      <path class="medal-ribbon" d="M8 21 5 37 12 33 17 36 19 23Z"/>
      <path class="medal-ribbon" d="m24 21 3 16-7-4-5 3-2-13Z"/>
      <circle class="medal-face" cx="16" cy="15" r="13"/>
      <circle class="medal-ring" cx="16" cy="15" r="10"/>
      <text x="16" y="20" text-anchor="middle">${rank}</text>
    </svg>
  </span>`;
}

function leaderboardTable(board) {
  if (board.kind === "diagnostic") {
    return `<div class="table-wrap leaderboard-table-wrap"><table class="service-table diagnostic"><thead><tr><th>Group</th><th class="model-column">Higher-rated / lower-rated</th><th>Seed</th><th>Rating gap</th><th>W / D / L</th><th>Mean score</th><th>Territory margin</th></tr></thead><tbody>${board.rows.map(row => `<tr><td>${escapeHtml(row.group)}</td><td class="model-column"><strong>${escapeHtml(row.higher)}</strong><small>${escapeHtml(row.lower)}</small></td><td>${row.seed}</td><td>${number(row.rating_gap, 1)}</td><td>${row.wins} / ${row.draws} / ${row.losses}</td><td>${number(row.mean_score, 2)}</td><td>${number(row.territory_margin, 2)}</td></tr>`).join("")}</tbody></table></div>`;
  }
  const primaryLabel = board.experiment_id === "subscription-services" ? "ESR" : "Rating";
  const entrant = row => entrantIdentity(row, board);
  let columns;
  if (state.dimension === "gameplay") {
    columns = [
      ["Rank", (_row, index) => index + 1], ["Entrant", entrant], [primaryLabel, row => primaryMetric(row, board)],
      ["Win rate", row => percent(row.wins / row.games)], ["Decisive rate", row => percent(row.decisive_rate)],
      ["W / D / L", row => `${row.wins} / ${row.draws} / ${row.losses}`], ["Technical losses", row => row.technical_losses ?? 0], ["Games", row => row.games],
    ];
  } else if (state.dimension === "runtime") {
    columns = [
      ["Rank", (_row, index) => index + 1], ["Entrant", entrant], [primaryLabel, row => primaryMetric(row, board)],
      ["Latency (s)", row => number(row.request_latency_p50_ms / 1000, 2)],
      ["Request P50 / P95 (ms)", row => `${number(row.request_latency_p50_ms, 0)} / ${number(row.request_latency_p95_ms, 0)}`],
      ["Mean sessions", row => number(row.average_sessions, 2)], ["Child adoption", row => percent(row.child_adoption_rate)], ["Games", row => row.games],
    ];
  } else if (state.dimension === "utility") {
    columns = [
      ["Rank", (_row, index) => index + 1], ["Entrant", entrant], ["ESR", row => primaryMetric(row, board)],
      ["Availability", row => percent(row.availability)],
      ["Opportunities", row => `<span title="Offered / Accepted / Completed" aria-label="${row.opportunities_offered} offered, ${row.opportunities_accepted} accepted, ${row.opportunities_completed} completed">${number(row.opportunities_offered)} / ${number(row.opportunities_accepted)} / ${number(row.opportunities_completed)}</span>`],
      ["Quota rejected", row => number(row.quota_rejected)],
      ["Other failures", row => `<span title="Rate limited / Unavailable" aria-label="${row.rate_limited} rate limited, ${row.unavailable} unavailable">${number(row.rate_limited)} / ${number(row.unavailable)}</span>`],
    ];
  } else {
    columns = [
      ["Rank", (_row, index) => index + 1], ["Entrant", entrant], [primaryLabel, row => primaryMetric(row, board)],
      ...(board.experiment_id === "subscription-services" ? [["Rating", row => number(row.rating, 1)]] : []),
      ["RD", row => number(row.rd, 1)],
      ...(board.experiment_id === "subscription-services" ? [["Availability", row => percent(row.availability)]] : []),
      ["W / D / L", row => `${row.wins} / ${row.draws} / ${row.losses}`], ["Games", row => row.games],
    ];
  }
  const rows = sortedRows(board);
  return `<div class="table-wrap leaderboard-table-wrap"><table class="service-table ${state.dimension}">
    <colgroup><col class="rank-column"><col class="entrant-column"><col class="score-column">${columns.slice(3).map(([label]) => `<col${label === "Request P50 / P95 (ms)" ? ' class="latency-column"' : ""}>`).join("")}</colgroup>
    <thead><tr>${columns.map(([label]) => `<th class="${label === "Entrant" ? "model-column" : ""}">${label}</th>`).join("")}</tr></thead>
    <tbody>${rows.map((row, index) => `<tr class="${index < 3 ? `top-rank top-${index + 1}` : ""}">${columns.map(([label, render]) =>
      `<td class="${label === "Entrant" ? "model-column" : ""}">${label === "Rank" ? rankMedal(index + 1) : render(row, index)}</td>`).join("")}</tr>`).join("")}</tbody>
  </table></div>${metricNote()}`;
}

function metricNote() {
  const notes = {
    rating: "RD is rating deviation. W / D / L includes participant-attributed technical failures. Ranking is computed within this ladder.",
    gameplay: "Win rate = wins / games, including wins from opponent technical failures. Decisive rate counts Capital-capture outcomes. Technical losses are included in L.",
    runtime: "Latency (s) = Σ(nⱼ × mⱼ) / (1000 × Σnⱼ), following Eq. (9): nⱼ is the completed-request count and mⱼ the median latency in milliseconds for each actor-session with recorded latency. Request P50 / P95 are request-weighted means of session percentiles, not pooled request percentiles; Latency (s) equals the displayed aggregate P50 in milliseconds divided by 1000, before rounding. Mean sessions averages per-game concurrency; child-agent adoption is the fraction of games with active children.",
    utility: "Opportunities: resolved valid offers / accepted starts / completed opportunities. Availability = accepted starts / valid offers. A successful probe canceled because the opponent cannot start is excluded. Other failures: rate limited / unavailable.",
  };
  return `<p class="metric-note">${notes[state.dimension] || notes.rating}</p>`;
}

function metricDefinitions(board) {
  if (board.kind === "diagnostic") return "";
  const subscription = board.experiment_id === "subscription-services";
  return `<details class="metric-definitions"><summary>How to read these metrics</summary>
    <p>Rating and RD are updated with Glicko-2 from wins, draws, and losses (scores 1, 0.5, and 0). Rating is relative to the entrant pool and realized opponents. Separate ladders have separate rankings. RD describes uncertainty in competitive Rating.</p>
    ${subscription ? `<p>Effective Service Rating (ESR) combines competitive Rating with availability measured by pre-match API probes under the evaluation workload. All entrants here use Reference/Neutral and provider-default inference. Shared model labels do not imply identical artifacts or serving stacks.</p>
    <p class="metric-formula">A = accepted starts / resolved valid opportunities<br>S = 1 / (1 + 10<sup>(1500 − Rating) / 400</sup>)<br>U = A × S; Ũ = clip(U, 0.01, 0.99)<br>ESR = 1500 + 400 log<sub>10</sub>(Ũ / (1 − Ũ))</p>
    <p>S is a rating-derived score against the fixed 1500 reference, distinct from observed win rate. Rows are ordered by ESR; RD applies to Rating.</p>` : `<p>Rows are ordered by Rating. Latency follows Eq. (9) and excludes sessions without recorded latency. Reference measures model-client completion time; Pi and Codex measure native execution steps including context management. All exclude the subsequent wait for an engine tick.</p>`}
  </details>`;
}

function renderLeaderboardDetail() {
  const item = experiment();
  const board = selectedBoard();
  if (!item) return;
  if (state.dimension === "utility" && item.id !== "subscription-services") state.dimension = "rating";
  if (!board) {
    $("#leaderboard-detail").innerHTML = `<section class="panel leaderboard-card"><div class="leaderboard-heading"><div><span class="eyebrow">${escapeHtml(item.category)}</span><h2>${escapeHtml(item.name)}</h2></div>${completeBadge()}</div><p>${escapeHtml(item.description)}</p><div class="empty-detail">No summary table is available for this evaluation.</div></section>`;
    return;
  }
  $("#leaderboard-detail").innerHTML = `<section class="panel leaderboard-card">
    <div class="leaderboard-heading"><div><span class="eyebrow">${escapeHtml(item.category)}</span><h2>${escapeHtml(item.name)}</h2></div>${completeBadge()}</div>
    <p>${escapeHtml(item.description)}</p>
    <p class="leaderboard-summary">${number(board.completed_games)} matches${board.kind === "diagnostic" ? " · 10 repeated pair–seed scenarios" : ` · ${board.rows.length} entrants`}</p>
    ${board.kind === "diagnostic" ? "" : leaderboardTabs(board)}<div id="leaderboard-table">${leaderboardTable(board)}</div>${metricDefinitions(board)}
  </section>`;
  document.querySelectorAll("[data-result]").forEach(button => button.onclick = () => {
    state.resultKey = button.dataset.result; state.dimension = "rating"; renderLeaderboardDetail(); syncRoute();
  });
  document.querySelectorAll("[data-dimension]").forEach(button => button.onclick = () => {
    state.dimension = button.dataset.dimension; renderLeaderboardDetail(); syncRoute();
  });
}

function renderGroups() {
  $("#group-tabs").innerHTML = state.experiments.map(item => {
    const count = item.results.reduce((sum, result) => sum + result.games, 0);
    return `<button data-id="${escapeHtml(item.id)}" class="${item.id === state.experimentId ? "active" : ""}">${escapeHtml(item.name)}<b>${number(count)}</b></button>`;
  }).join("");
  document.querySelectorAll("#group-tabs button").forEach(button => button.onclick = () => selectGroup(button.dataset.id));
  $("#group-title").textContent = experiment().name;
  renderResultSelector();
}

function renderResultSelector() {
  let select = $("#result-filter");
  if (!select) {
    const label = document.createElement("label");
    label.className = "result-filter";
    label.innerHTML = '<span>Result set</span><select id="result-filter"></select>';
    $(".sidebar-heading").after(label);
    select = $("#result-filter");
    select.onchange = async event => { state.resultKey = event.target.value; await loadGames(); };
  }
  select.innerHTML = experiment().results.map(result => `<option value="${escapeHtml(result.key)}">${escapeHtml(result.name)}</option>`).join("");
  if (!experiment().results.some(result => result.key === state.resultKey)) state.resultKey = experiment().results[0].key;
  select.value = state.resultKey;
  select.closest("label").hidden = experiment().results.length < 2;
}

async function selectGroup(id) {
  stopPlayback();
  state.experimentId = id;
  state.resultKey = experiment().results[0].key;
  state.selected = null; state.replay = null; state.page = 0;
  $("#run-view").hidden = true; $("#welcome").hidden = false;
  renderGroups();
  await loadGames();
}

async function loadGames() {
  setStatus("Loading match index…");
  stopPlayback();
  state.selected = null; state.replay = null;
  $("#run-view").hidden = true; $("#welcome").hidden = false;
  state.games = await requestGzip(`games/${state.resultKey}.json.gz`);
  state.page = 0;
  const labels = [...new Set(state.games.flatMap(game => game.players.map(player => player.label)))].sort();
  $("#participant-filter").innerHTML = '<option value="">All entrants</option>' + labels.map(label => `<option value="${escapeHtml(label)}">${escapeHtml(label)}</option>`).join("");
  state.participant = "";
  filterGames();
  setStatus(`${number(state.games.length)} matches available`);
}

function filterGames() {
  const query = state.search.toLowerCase();
  state.filtered = state.games.filter(game => {
    const text = `${game.game_number} ${game.players.map(player => player.label).join(" ")}`.toLowerCase();
    return (!query || text.includes(query))
      && (!state.participant || game.players.some(player => player.label === state.participant))
      && (state.status === "*" || game.status === state.status)
      && (state.outcome === "*" || game.outcome === state.outcome)
      && (state.tickMin === null || Number.isFinite(game.final_tick) && game.final_tick >= state.tickMin)
      && (state.tickMax === null || Number.isFinite(game.final_tick) && game.final_tick <= state.tickMax);
  });
  state.page = Math.min(state.page, Math.max(0, Math.ceil(state.filtered.length / PAGE_SIZE) - 1));
  renderArtifacts();
}

function renderArtifacts() {
  const start = state.page * PAGE_SIZE;
  const games = state.filtered.slice(start, start + PAGE_SIZE);
  $("#runs").innerHTML = games.map(game => `<button class="artifact-card ${state.selected?.id === game.id ? "active" : ""}" data-id="${escapeHtml(game.id)}" ${game.replay_id ? "" : "disabled"}>
    <span class="artifact-title">Game ${number(game.game_number)}</span><span class="outcome-tag ${escapeHtml(game.outcome)}">${outcomeLabel(game.outcome)}</span>
    <span class="artifact-subtitle">${escapeHtml(game.players[0].label)} vs ${escapeHtml(game.players[1].label)}</span>
    <span class="artifact-meta">${statusLabel(game.status)}${Number.isFinite(game.final_tick) ? ` · final tick ${number(game.final_tick)}` : ""}</span>
  </button>`).join("") || '<div class="empty-list">No matching games.</div>';
  document.querySelectorAll(".artifact-card:not([disabled])").forEach(button => button.onclick = () => {
    openGame(state.games.find(game => game.id === button.dataset.id)).catch(showFailure);
  });
  const first = state.filtered.length ? start + 1 : 0;
  const last = Math.min(start + PAGE_SIZE, state.filtered.length);
  $("#run-page-label").textContent = `${first}–${last} / ${state.filtered.length}`;
  $("#previous-runs").disabled = state.page === 0;
  $("#next-runs").disabled = last >= state.filtered.length;
}

async function openGame(game) {
  stopPlayback(); state.selected = game; state.frameIndex = 0; state.tab = "info";
  $("#welcome").hidden = true; $("#run-view").hidden = false;
  $("#board-empty").hidden = false; $("#board-empty").textContent = "Loading exact replay…";
  renderArtifacts(); syncRoute();
  state.replay = expandReplay(await requestGzip(`replays/${game.replay_id.slice(0, 2)}/${game.replay_id}.json.gz`));
  $("#timeline").max = Math.max(0, state.replay.frames.length - 1);
  $("#tick-input").max = state.replay.frames.at(-1)?.tick ?? 0;
  $("#board-empty").hidden = true;
  renderRun();
  setStatus(`Game ${game.game_number} · ${state.replay.frames.length} exact ticks`);
}

function expandReplay(payload) {
  const initial = payload.initial;
  let cells = initial.cells.map(cell => ({
    row: cell[0], column: cell[1], terrain: cell[2], owner: cell[3], units: cell[4],
  }));
  let players = initial.players;
  let actors = initial.actors;
  const frames = [{ ...initial, cells, players, actors }];
  payload.deltas.forEach((delta, index) => {
    cells = cells.map(cell => ({ ...cell }));
    for (const [cellIndex, owner, units] of delta[0]) {
      cells[cellIndex].owner = owner;
      cells[cellIndex].units = units;
    }
    if (delta[1] !== null) players = delta[1];
    if (delta[2] !== null) actors = delta[2];
    if (delta[1] !== null) updateCapturedCapitals(cells, players, initial.width, index + 1);
    frames.push({
      tick: index + 1, width: initial.width, height: initial.height,
      cells, players, actors,
    });
  });
  return { ...payload, frames };
}

function currentFrame() { return state.replay?.frames[state.frameIndex] ?? null; }
function currentTick() { return currentFrame()?.tick ?? 0; }

function renderRun() {
  renderFrame(); renderPlayers(); renderTimeline(); renderTabs(); renderDetail(); syncRoute();
}

function renderFrame() {
  const frame = currentFrame(); if (!frame) return;
  $("#frame-label").textContent = `tick ${frame.tick} · ${frame.width} × ${frame.height}`;
  drawBoard($("#board"), frame);
}

function drawBoard(canvas, frame) {
  const context = canvas.getContext("2d");
  const unit = Math.min(canvas.width / frame.width, canvas.height / frame.height);
  const offsetX = (canvas.width - frame.width * unit) / 2;
  const offsetY = (canvas.height - frame.height * unit) / 2;
  context.fillStyle = "#e8eef3"; context.fillRect(0, 0, canvas.width, canvas.height);
  for (const cell of frame.cells) {
    const x = offsetX + cell.column * unit; const y = offsetY + cell.row * unit;
    let fill = cell.terrain === "obstacle" ? "#9ba8b2" : "#f8fafc";
    if (cell.owner) fill = PLAYER_COLORS[cell.owner] || "#7c8993";
    context.fillStyle = fill; context.fillRect(x + .7, y + .7, unit - 1.4, unit - 1.4);
    if (["city", "headquarters"].includes(cell.terrain)) {
      context.fillStyle = cell.owner ? "#fff" : "#50626f";
      context.font = `700 ${Math.max(9, unit * .31)}px system-ui`; context.textAlign = "left";
      context.fillText(cell.terrain === "city" ? "◆" : "★", x + 3, y + unit * .36);
    }
    if (cell.units > 0) {
      context.fillStyle = cell.owner ? "#fff" : "#253844";
      context.font = `700 ${Math.max(8, unit * .27)}px ui-monospace`; context.textAlign = "right";
      context.fillText(String(cell.units), x + unit - 3, y + unit - 3);
    }
  }
}

function renderTimeline() {
  const frame = currentFrame(); if (!frame) return;
  $("#timeline").value = state.frameIndex; $("#tick-input").value = frame.tick;
  $("#timeline-count").textContent = `/ ${state.replay.frames.at(-1).tick}`;
}

function renderPlayers() {
  const frame = currentFrame(); if (!frame) return;
  const models = Object.fromEntries(state.selected.players.map(player => [player.player_id, player.label]));
  $("#players").innerHTML = frame.players.map(player => {
    const cells = frame.cells.filter(cell => cell.owner === player.player_id);
    const units = cells.reduce((sum, cell) => sum + cell.units, 0);
    return `<div class="player-card"><i style="--player-color:${PLAYER_COLORS[player.player_id]}"></i><span><b>${escapeHtml(player.player_id)} · ${escapeHtml(models[player.player_id])}</b>${cells.length} cells · ${number(units)} units${player.elimination_tick === null ? "" : ` · eliminated at ${player.elimination_tick}`}</span></div>`;
  }).join("");
}

function renderTabs() {
  document.querySelectorAll("[data-tab]").forEach(button => button.classList.toggle("active", button.dataset.tab === state.tab));
}

function fact(label, value, emphasis = false) {
  const text = Array.isArray(value) ? value.join(", ") : value ?? "—";
  return `<span class="fact ${emphasis ? "emphasis" : ""}"><small>${escapeHtml(label)}</small><b>${escapeHtml(text)}</b></span>`;
}

function renderInfo() {
  const game = state.selected;
  return `<div class="info-heading"><div><span class="eyebrow">${escapeHtml(experiment().name)}</span><h2>Game ${number(game.game_number)}</h2></div>${statusBadge(game.status)}</div>
    <div class="summary-section"><h3>Result</h3><div class="fact-grid">${fact("Outcome", outcomeLabel(game.outcome), true)}${fact("Final tick", game.final_tick, true)}${fact("Replay ticks", state.replay.frames.length)}</div></div>
    <div class="summary-section"><h3>Entrants</h3><div class="agent-grid">${game.players.map(player => `<div class="agent-card model-card"><span class="agent-role">${player.player_id}</span><b>${escapeHtml(player.label)}</b></div>`).join("")}</div></div>`;
}

function eventPresentation(event) {
  const p = event.payload;
  const values = {
    cells_assigned: ["Cells assigned", `${p.root_id} assigned ${(p.cells || []).length} cells to ${p.child_id}`, "organization"],
    cells_reclaimed: ["Cells reclaimed", `${p.root_id} reclaimed ${(p.cells || []).length} cells from ${p.child_id}`, "organization"],
    child_spawned: ["Child agent created", `${p.parent_id} created ${p.child_id}${p.label ? ` (${p.label})` : ""}`, "organization"],
    child_task_updated: ["Child task updated", `${p.child_id} received a new task`, "organization"],
    child_terminated: ["Child agent terminated", `${p.root_id} terminated ${p.child_id}`, "warning"],
    eliminated: ["Player eliminated", `${p.conqueror} eliminated ${p.player_id}`, "danger"],
    general_trade: ["Capital trade", `${(p.players || []).join(" and ")} exchanged Capitals`, "danger"],
    message_queued: ["Team message sent", `${p.from_actor} sent a message to ${p.to_actor}`, "message"],
    message_delivered: ["Team message delivered", `${p.from_actor} sent a message to ${p.to_actor}`, "message"],
    actor_session_created: ["Actor session created", `${p.actor_id} started`, "organization"],
    actor_session_closed: ["Actor session closed", `${p.actor_id} stopped`, "organization"],
    actor_session_cancelled: ["Actor session cancelled", `${p.actor_id} was cancelled`, "warning"],
  };
  return values[event.event_type] || [event.event_type, event.event_type, "neutral"];
}

function renderEvents() {
  const events = state.replay.events.filter(event => event.tick <= currentTick()).slice(-80).reverse();
  if (!events.length) return '<div class="empty-detail">No key events by the current tick.</div>';
  return `<div class="event-tree">${events.map(event => {
    const [title, summary, tone] = eventPresentation(event);
    return `<div class="event-line ${tone}"><span class="event-node"></span><div class="event-line-body"><div class="event-line-heading"><strong>${escapeHtml(title)}</strong><span>tick ${event.tick}</span></div><small>${escapeHtml(summary)}</small></div></div>`;
  }).join("")}</div>`;
}

function actionSummary(action) {
  if (action.type === "move") return [`Move ${action.send === "half" ? "half" : "all"}`, `${action.from?.join(",")} → ${action.to?.join(",")}`];
  if (action.type === "pass") return ["Pass", "No move submitted"];
  if (action.type === "invalid") return ["Invalid action", action.reason || "Not applied"];
  if (action.type === "set_note") return ["Private note updated", "Content withheld"];
  if (action.type === "send_message") return ["Team message sent", "Content withheld"];
  return [action.type, ""];
}

function renderDecisions() {
  const decisions = state.replay.decisions.filter(item => item.applied_tick <= currentTick());
  return state.selected.players.map(player => {
    const recent = decisions.filter(item => item.player_id === player.player_id).slice(-3).reverse();
    return `<article class="entry decision-entry"><div class="decision-player"><span class="agent-role">${player.player_id}</span><strong>${escapeHtml(player.label)}</strong><small>${recent.length ? `Latest at tick ${recent[0].applied_tick}` : "No applied decisions"}</small></div>${recent.map(item => {
      const [title, summary] = actionSummary(item.action);
      return `<div class="actor-decision"><span class="decision-node"></span><div class="decision-body"><div class="decision-summary"><div><strong>${escapeHtml(title)}</strong><small>${escapeHtml(item.actor_id)}</small></div><span>tick ${item.applied_tick}</span></div><div class="decision-meta"><span>${escapeHtml(item.result)}</span><span>${number(item.latency_ms, 1)} ms</span><span>${number(item.prompt_tokens)} / ${number(item.completion_tokens)} token</span></div>${summary ? `<div class="result">${escapeHtml(summary)}</div>` : ""}</div></div>`;
    }).join("")}</article>`;
  }).join("");
}

function renderAgents() {
  const frame = currentFrame();
  const rows = experimentBoards().flatMap(board => board.rows);
  const modelCards = state.selected.players.map(player => {
    const row = rows.find(candidate => candidate.service_id === player.label);
    // Fixed-scenario records reuse the runtime-service entrant catalog.
    const runtimeRow = state.boards.find(board => board.experiment_id === "runtime-services")?.rows.find(candidate => candidate.service_id === player.label);
    const identity = row || runtimeRow;
    return `<div class="agent-card model-card"><span class="agent-role">${player.player_id}</span>${identity ? entrantIdentity(identity, { experiment_id: state.experimentId }) : `<b>${escapeHtml(player.label)}</b>`}</div>`;
  }).join("");
  return `<h3>Models</h3><div class="agent-grid">${modelCards}</div>
    <h3>Agents at this tick</h3><div class="agent-grid">${frame.actors.map(actor => `<div class="agent-card ${actor.alive ? "" : "inactive"}"><span class="agent-role">${escapeHtml(actor.role)}</span><b>${escapeHtml(actor.actor_id)}</b><small>${escapeHtml(actor.label)} · ${actor.alive ? "active" : "ended"}</small></div>`).join("") || '<div class="empty-detail">No agents in this frame.</div>'}</div>`;
}

function renderDetail() {
  if (!state.replay) return;
  $("#detail").innerHTML = state.tab === "events" ? renderEvents()
    : state.tab === "decisions" ? renderDecisions()
    : state.tab === "agents" ? renderAgents() : renderInfo();
}

function step(amount) {
  if (!state.replay) return;
  state.frameIndex = Math.max(0, Math.min(state.replay.frames.length - 1, state.frameIndex + amount));
  renderRun();
  if (state.frameIndex === state.replay.frames.length - 1) stopPlayback();
}

function stopPlayback() {
  if (state.timer) clearInterval(state.timer);
  state.timer = null; state.playing = false; $("#play").textContent = "▶";
}

function togglePlayback() {
  if (state.playing) { stopPlayback(); return; }
  if (!state.replay) return;
  if (state.frameIndex === state.replay.frames.length - 1) state.frameIndex = 0;
  state.playing = true; $("#play").textContent = "Ⅱ";
  const speed = Number($("#playback-speed").value);
  const stride = Math.max(1, Math.ceil(speed / 60));
  state.timer = setInterval(() => step(stride), Math.max(16, 1000 * stride / speed));
}

function seekTick(tick) {
  const frames = state.replay.frames;
  let index = 0;
  for (let i = 0; i < frames.length; i += 1) { if (frames[i].tick <= tick) index = i; else break; }
  state.frameIndex = index; renderRun();
}

function compactInitial(payload) {
  return {
    ...payload.initial,
    cells: payload.initial.cells.map(cell => ({
      row: cell[0], column: cell[1], terrain: cell[2], owner: cell[3], units: cell[4],
    })),
  };
}

function applyCompactDelta(frame, delta, tick) {
  for (const [cellIndex, owner, units] of delta[0]) {
    frame.cells[cellIndex].owner = owner;
    frame.cells[cellIndex].units = units;
  }
  if (delta[1] !== null) frame.players = delta[1];
  if (delta[2] !== null) frame.actors = delta[2];
  if (delta[1] !== null) updateCapturedCapitals(frame.cells, frame.players, frame.width, tick);
  frame.tick = tick;
}

function updateCapturedCapitals(cells, players, width, tick) {
  // The engine turns an inherited, eliminated player's Capital into a city.
  for (const player of players) {
    if (player.elimination_tick !== tick) continue;
    const cell = cells[player.hq[0] * width + player.hq[1]];
    const conqueror = players.find(other => other.player_id === cell.owner);
    if (conqueror && conqueror.elimination_tick === null) cell.terrain = "city";
  }
}

async function openFeaturedGame(item) {
  state.experimentId = item.id.split(":")[0];
  state.resultKey = item.result_key;
  state.view = "records";
  renderViewTabs();
  renderGroups();
  await loadGames();
  const game = state.games.find(candidate => candidate.id === item.id);
  if (game) await openGame(game);
}

async function loadFeatured() {
  if (state.featured.length) return;
  state.featured = await requestJson("featured.json");
  $("#featured-grid").innerHTML = state.featured.map((item, index) => `<article class="featured-card" data-index="${index}"><button class="featured-replay" aria-label="Open Game ${item.game_number} replay"><canvas width="480" height="270"></canvas></button><div class="featured-copy"><small>${escapeHtml(item.experiment)}</small><strong>Game ${item.game_number}</strong><span class="featured-matchup"><em><i style="--color:${PLAYER_COLORS.P0}"></i>${escapeHtml(item.players[0].label)}</em><em><i style="--color:${PLAYER_COLORS.P1}"></i>${escapeHtml(item.players[1].label)}</em></span></div><div class="featured-footer"><button class="featured-toggle" disabled>Pause</button><input class="featured-progress" type="range" min="0" max="1" value="0" aria-label="Replay progress" disabled><button class="featured-leaderboard">Leaderboard <span>→</span></button></div></article>`).join("");
  document.querySelectorAll(".featured-card").forEach(card => {
    const item = state.featured[Number(card.dataset.index)];
    card.querySelector(".featured-replay").onclick = () => openFeaturedGame(item).catch(showFailure);
    card.querySelector(".featured-leaderboard").onclick = () => {
      state.experimentId = item.id.split(":")[0];
      state.resultKey = item.result_key;
      selectView("leaderboards");
    };
    requestGzip(`replays/${item.replay_id.slice(0, 2)}/${item.replay_id}.json.gz`).then(payload => {
      const frame = compactInitial(payload);
      let tick = 0;
      let playing = true;
      let holdUntil = 0;
      const canvas = card.querySelector("canvas");
      const toggle = card.querySelector(".featured-toggle");
      const progress = card.querySelector(".featured-progress");
      const stride = Math.max(1, Math.ceil(payload.deltas.length / 85));
      const seek = target => {
        Object.assign(frame, compactInitial(payload));
        tick = 0;
        while (tick < target) {
          applyCompactDelta(frame, payload.deltas[tick], tick + 1);
          tick += 1;
        }
        progress.value = tick;
        drawBoard(canvas, frame);
      };
      toggle.disabled = false;
      progress.disabled = false;
      progress.max = payload.deltas.length;
      toggle.onclick = () => {
        playing = !playing;
        toggle.textContent = playing ? "Pause" : "Play";
        holdUntil = 0;
      };
      progress.oninput = event => {
        playing = false;
        toggle.textContent = "Play";
        holdUntil = 0;
        seek(Number(event.target.value));
      };
      drawBoard(canvas, frame);
      window.setInterval(() => {
        if (!playing) return;
        if (tick >= payload.deltas.length) {
          if (holdUntil === 0) holdUntil = Date.now() + 1800;
          if (Date.now() < holdUntil) return;
          holdUntil = 0;
          seek(0);
          return;
        }
        for (let count = 0; count < stride && tick < payload.deltas.length; count += 1) {
          applyCompactDelta(frame, payload.deltas[tick], tick + 1);
          tick += 1;
        }
        progress.value = tick;
        drawBoard(canvas, frame);
      }, 90);
    }).catch(showFailure);
  });
}

function showFailure(error) {
  console.error(error); setStatus(`Load failed: ${error.message}`, true);
}

async function initialize() {
  try {
    [state.experiments, state.boards] = await Promise.all([requestJson("experiments.json"), requestJson("leaderboards.json")]);
    const params = new URLSearchParams(location.search);
    state.view = ["overview", "leaderboards", "records"].includes(params.get("view")) ? params.get("view") : "overview";
    const requestedId = Object.entries(EXPERIMENT_SLUGS).find(([_id, slug]) => slug === params.get("evaluation"))?.[0];
    state.experimentId = state.experiments.some(item => item.id === requestedId) ? requestedId : state.experiments[0].id;
    const availableKeys = experiment().results.map(item => item.key);
    const requestedResult = experiment().results.find(item => item.id === params.get("result"));
    state.resultKey = requestedResult?.key || availableKeys[0];
    renderViewTabs(); renderLeaderboards(); renderGroups(); setStatus("Static results ready");
    document.querySelectorAll("[data-view]").forEach(button => button.onclick = () => selectView(button.dataset.view));
    $("#refresh").onclick = () => loadGames().catch(showFailure);
    $("#refresh-leaderboards").onclick = renderLeaderboards;
    $("#search").oninput = event => { state.search = event.target.value.trim(); state.page = 0; filterGames(); };
    $("#participant-filter").onchange = event => { state.participant = event.target.value; state.page = 0; filterGames(); };
    $("#status-filter").onchange = event => { state.status = event.target.value; state.page = 0; filterGames(); };
    $("#outcome-filter").onchange = event => { state.outcome = event.target.value; state.page = 0; filterGames(); };
    $("#tick-min").oninput = event => { state.tickMin = event.target.value === "" ? null : Number(event.target.value); state.page = 0; filterGames(); };
    $("#tick-max").oninput = event => { state.tickMax = event.target.value === "" ? null : Number(event.target.value); state.page = 0; filterGames(); };
    $("#previous-runs").onclick = () => { state.page -= 1; renderArtifacts(); };
    $("#next-runs").onclick = () => { state.page += 1; renderArtifacts(); };
    $("#previous").onclick = () => { stopPlayback(); step(-1); };
    $("#next").onclick = () => { stopPlayback(); step(1); };
    $("#play").onclick = togglePlayback;
    $("#timeline").oninput = event => { stopPlayback(); state.frameIndex = Number(event.target.value); renderRun(); };
    $("#tick-input").onchange = event => { stopPlayback(); seekTick(Number(event.target.value)); };
    $("#scroll-overview").onclick = () => $(".featured-section").scrollIntoView({ behavior: "smooth" });
    document.querySelectorAll("[data-tab]").forEach(button => button.onclick = () => { state.tab = button.dataset.tab; renderTabs(); renderDetail(); syncRoute(); });
    if (state.view === "records") {
      await loadGames();
      const requested = state.games.find(game => game.game_number === Number(params.get("game")));
      if (requested?.replay_id) {
        await openGame(requested);
        if (/^[0-9]+$/.test(params.get("tick") || "")) seekTick(Number(params.get("tick")));
        if (["info", "events", "decisions", "agents"].includes(params.get("tab"))) { state.tab = params.get("tab"); renderRun(); }
      }
    }
    if (state.view === "overview") await loadFeatured();
  } catch (error) { showFailure(error); }
}

initialize();

// Keep the self-contained rules tutorial sized to its content and pause offscreen.
const rulesTutorial = document.querySelector('#rules-tutorial');
window.addEventListener('message', event => {
  if (event.origin !== location.origin || event.source !== rulesTutorial.contentWindow) return;
  if (event.data?.type === 'generalsarena:height' && Number.isFinite(event.data.height)) {
    rulesTutorial.style.height = `${Math.max(200, Math.min(1800, event.data.height))}px`;
  }
});
new IntersectionObserver(entries => {
  if (!entries[0].isIntersecting) rulesTutorial.contentWindow.postMessage({ type: 'generalsarena:pause' }, location.origin);
}).observe(rulesTutorial);
