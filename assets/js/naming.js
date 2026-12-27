import { getLang } from './i18n.js';

/**
 * Single authoritative public naming, slug, and sprite-coordinate dictionary.
 * Zero raw internal experiment codes (E1-r1, E2', E5-T3L, E3-ffa, etc.) in public UI copy.
 */

export const CIRCUITS = {
  canonical: {
    en: 'Real-Time Championship Circuit',
    zh: '实时锦标赛赛道',
    desc_en: 'Canonical 16-model real-time 1v1 championship, mid-season newcomer entry, and independent replications.',
    desc_zh: '标准 16 模型实时 1v1 锦标赛、中途新玩家入场测试及独立复现赛季。',
  },
  ecosystem: {
    en: 'Ecosystem & Stack Circuit',
    zh: '生态与全栈赛道',
    desc_en: 'Up to 123 complete model–backend–harness stacks tested across open 1v1 duels and 4-player free-for-all.',
    desc_zh: '高达 123 个完整模型—后端—框架栈，覆盖开放单挑、四人混战与全栈因子对照。',
  },
  axes: {
    en: 'Protocol Dial Circuit',
    zh: '协议旋钮赛道',
    desc_en: 'Six controlled rule variations isolating timing, board scale, delegation, and multimodal observation.',
    desc_zh: '六组受控规则对照赛季，独立检视时钟协议、棋盘尺度、委派机制与多模态感知。',
  },
  validation: {
    en: 'Calibration & Ladder Circuit',
    zh: '校准与天梯赛道',
    desc_en: 'Direct seat-swapped paired calibration series and large serving-runtime rating sweeps.',
    desc_zh: '交换座位直接对阵校准系列，以及大规模推理运行时天梯扫描。',
  },
};

export const SEASONS = {
  'E1-r1': {
    slug: 'rtc',
    en: 'Real-Time Championship',
    zh: '实时锦标赛',
    short_en: 'Championship',
    short_zh: '实时锦标赛',
    desc_en: 'Flagship 16-model real-time 1v1 tournament on a 12×12 board under a unified agent harness.',
    desc_zh: '旗舰 16 模型实时 1v1 锦标赛：12×12 棋盘、统一代理框架。',
  },
  'E1-late': {
    slug: 'midentry',
    en: 'Mid-Season Entry Cup',
    zh: '中途入场杯',
    short_en: 'Mid-Season Entry',
    short_zh: '中途入场杯',
    desc_en: 'Three held-out models enter mid-season to test cold-start rank recovery without resetting the ladder.',
    desc_zh: '三名新参赛者在赛季中途加入，检验天梯在不重置积分下的冷启动收敛能力。',
  },
  'E1-r2': {
    slug: 'replay2',
    en: 'Championship Replay II',
    zh: '锦标赛复现 II',
    short_en: 'Replay II',
    short_zh: '锦标赛复现 II',
    desc_en: 'Independent 300-match replication of the Real-Time Championship under fresh map seeds.',
    desc_zh: '在全新地图随机种子下对实时锦标赛进行的 300 局独立复现。',
  },
  'E1-r3': {
    slug: 'replay3',
    en: 'Championship Replay III',
    zh: '锦标赛复现 III',
    short_en: 'Replay III',
    short_zh: '锦标赛复现 III',
    desc_en: 'Third independent 300-match championship replication validating cross-run ranking stability.',
    desc_zh: '第三轮 300 局独立复现赛季，用于验证跨轮次排名的长期稳定性。',
  },
  'E3-duel': {
    slug: 'openduel',
    en: 'Open Ecosystem Duel',
    zh: '开放生态单挑',
    short_en: 'Open Duel',
    short_zh: '开放生态单挑',
    desc_en: 'Full-scale 123-configuration real-time 1v1 ladder spanning 46 models, 17 harnesses, and 5 backends.',
    desc_zh: '123 组完整配置的大规模实时 1v1 天梯，横跨 46 个模型、17 个框架与 5 个后端。',
  },
  'E3-ffa': {
    slug: 'openffa',
    en: 'Open Ecosystem Free-for-All',
    zh: '开放生态混战',
    short_en: 'Open FFA',
    short_zh: '开放生态混战',
    desc_en: '900 four-player real-time matches across all 123 ecosystem stacks testing multi-front diplomacy and timing.',
    desc_zh: '123 组全栈配置的 900 场四人实时混战，检验多线推进与动态博弈能力。',
  },
  'E2': {
    slug: 'factorial',
    en: 'Full-Stack Factorial',
    zh: '全栈因子赛',
    short_en: 'Full-Stack Factorial',
    short_zh: '全栈因子赛',
    desc_en: '1,000 matches across 82 model–backend–precision–harness combinations isolating full-stack sensitivity.',
    desc_zh: '82 组模型—后端—精度—框架组合的 1,000 局对照，系统剥离全栈配置影响。',
  },
  "E2'": {
    slug: 'prompts',
    en: 'Harness × Prompt Ladder',
    zh: '框架×提示词天梯',
    short_en: 'Harness × Prompt',
    short_zh: '框架×提示词',
    desc_en: 'Controlled ladder crossing agent harnesses with four tactical prompt tiers from minimal rules to full playbook.',
    desc_zh: '将代理框架与四档策略提示词正交组合，评估提示工程与系统架构的边际贡献。',
  },
  'E5-T1': {
    slug: 'turnbarrier',
    en: 'Turn Barrier Season',
    zh: '回合屏障赛季',
    short_en: 'Turn Barrier',
    short_zh: '回合屏障',
    desc_en: 'Synchronized turn-barrier timing where the board waits for every player before advancing.',
    desc_zh: '同步回合屏障协议：棋盘等待双方完成思考并提交操作后再步进。',
  },
  'E5-T2': {
    slug: 'fixedclock',
    en: 'Fixed Clock Season',
    zh: '固定时钟赛季',
    short_en: 'Fixed Clock',
    short_zh: '固定时钟',
    desc_en: 'Bundled fixed-clock timing with discrete turn windows, relaxing real-time responsiveness pressure.',
    desc_zh: '固定时钟组合协议，放宽实时响应压力以对比纯思考与实时交互的排名差异。',
  },
  'E5-T3S': {
    slug: 'compact',
    en: 'Compact Board Season',
    zh: '紧凑棋盘赛季',
    short_en: 'Compact Board',
    short_zh: '紧凑棋盘',
    desc_en: 'Tight 8×8 arenas where capitals start close and opening tempo dominates.',
    desc_zh: '8×8 紧凑棋盘，双方首都距离极近，开局节奏与反应速度决定胜负。',
  },
  'E5-T3L': {
    slug: 'grand',
    en: 'Grand Board Season',
    zh: '宏大棋盘赛季',
    short_en: 'Grand Board',
    short_zh: '宏大棋盘',
    desc_en: 'Expansive 16×16 arenas demanding long-horizon expansion, city economy, and multi-front logistics.',
    desc_zh: '16×16 宏大棋盘，强调长视野扩张、城池经济运营与多线后勤调度。',
  },
  'E5-T4': {
    slug: 'solo',
    en: 'Solo Agent Season',
    zh: '单代理赛季',
    short_en: 'Solo Agent',
    short_zh: '单代理',
    desc_en: 'Real-time 1v1 with subagent delegation disabled so a single actor manages scouting, expansion, and defense.',
    desc_zh: '禁用子代理委派的实时 1v1，由单一代理统筹侦察、扩张与首都防卫。',
  },
  'E5-T5': {
    slug: 'multimodal',
    en: 'Multimodal Season',
    zh: '多模态赛季',
    short_en: 'Multimodal',
    short_zh: '多模态',
    desc_en: 'Agents receive rendered board images paired with text summaries instead of compact ASCII grids.',
    desc_zh: '智能体接收渲染后的棋盘图像与文本摘要，检验多模态空间理解与实时决策。',
  },
  'E4a': {
    slug: 'seatswap',
    en: 'Seat-Swap Calibration',
    zh: '换位校准系列',
    short_en: 'Seat-Swap Series',
    short_zh: '换位校准',
    desc_en: 'Eight fixed model pairs playing 10 direct games each on mirrored seeds with swapped starting seats.',
    desc_zh: '八组固定对手在镜像地图上交换先手座位各战 10 局，直接检验评分预测校准度。',
  },
  'E6-ladder': {
    slug: 'serving',
    en: 'Serving Runtime Ladder',
    zh: '推理运行时天梯',
    short_en: 'Serving Runtime',
    short_zh: '推理运行时',
    desc_en: '45 inference runtime configurations comparing engines, quantization precisions, and speculative decoding.',
    desc_zh: '45 组推理运行时配置对照，比较不同推理引擎、量化精度与推测解码对实战强度的影响。',
  },
};

export const REPLAY_META = {
  e1r1_g00237: {
    en: 'Balanced Border War',
    zh: '均势边境扩张战',
    sub_en: 'Agents-A1 vs CalibForge · 74% map · 65 flips · capture at t1227',
    sub_zh: 'Agents-A1 对阵 CalibForge · 74% 覆盖 · 65 次易手 · 第 1227 刻破城',
    badge_en: 'Full Board',
    badge_zh: '全局铺开',
  },
  e1r1_g00129: {
    en: 'Full-Board Comeback',
    zh: '全域铺开逆转战',
    sub_en: 'Intern-S2 vs Qwen3.8 · 81% map · 97 flips · comeback at t3140',
    sub_zh: 'Intern-S2 对阵 Qwen3.8 · 81% 覆盖 · 97 次易手 · 第 3140 刻翻盘',
    badge_en: 'Comeback',
    badge_zh: '全域逆转',
  },
  e1r1_g00034: {
    en: 'Peak Coverage Multi-Delegate',
    zh: '全域多代理拉锯战',
    sub_en: 'EXAONE vs Muse-Glimmer · 89% map · 8 delegates · 50–46 clockout',
    sub_zh: 'EXAONE 对阵 Muse-Glimmer · 89% 覆盖 · 8 子代理 · 50–46 领土裁决',
    badge_en: '89% Map',
    badge_zh: '89% 全图',
  },
  e1r1_g00079: {
    en: 'Delegation Breakdown',
    zh: '委派决胜',
    sub_en: 'Apodex vs Nex · Nex wins at tick 155',
    sub_zh: 'Apodex 对阵 Nex · Nex 于第 155 刻获胜',
    badge_en: 'Delegation',
    badge_zh: '委派协同',
  },
  e1r1_g00241: {
    en: 'Frontier Clash',
    zh: '前沿对决',
    sub_en: 'CalibForge vs Qwen3.8 · CalibForge wins at tick 173',
    sub_zh: 'CalibForge 对阵 Qwen3.8 · CalibForge 于第 173 刻获胜',
    badge_en: 'Showcase',
    badge_zh: '焦点战',
  },
  e1r1_g00260: {
    en: 'Tempo Pressure',
    zh: '节奏压制',
    sub_en: 'Qwen3.6 vs Intern-S2 · Qwen3.6 wins at tick 197',
    sub_zh: 'Qwen3.6 对阵 Intern-S2 · Qwen3.6 于第 197 刻获胜',
    badge_en: 'Tempo',
    badge_zh: '节奏压制',
  },
  e1r1_g00035: {
    en: 'Early Capital Push',
    zh: '早期破城',
    sub_en: 'Nemotron vs gemma-4-31B · gemma wins at tick 137',
    sub_zh: 'Nemotron 对阵 gemma-4-31B · gemma 于第 137 刻获胜',
    badge_en: 'Sprint',
    badge_zh: '闪击破城',
  },
  e3duel_g00383: {
    en: 'Cross-Harness Showdown',
    zh: '跨框架巅峰对决',
    badge_en: 'Open Duel',
    badge_zh: '开放单挑',
  },
  e3ffa_g00992: {
    en: 'Four-Player Ecosystem Brawl',
    zh: '四人生态混战',
    badge_en: '4P FFA',
    badge_zh: '四人混战',
  },
  e3ffa_g00123: {
    en: 'Four-Player Multi-Front War',
    zh: '四人混战全域多线博弈',
    sub_en: '4 seats · 82% map · 164 border flips · 8 cities captured',
    sub_zh: '四方混战 · 82% 覆盖 · 164 次边境易手 · 夺取 8 座城池',
    badge_en: '4P FFA',
    badge_zh: '四人混战',
  },
  e2_g00346: {
    en: 'Harness & Backend Contrast',
    zh: '框架与后端对照局',
    badge_en: 'Full-Stack',
    badge_zh: '全栈对照',
  },
  e6_g00214: {
    en: 'Serving Runtime Showdown',
    zh: '推理运行时对决',
    badge_en: 'Serving',
    badge_zh: '推理运行时',
  },
  e4a_g00026: {
    en: 'Seat-Swapped Calibration Duel',
    zh: '换位校准对决',
    badge_en: 'Seat-Swap',
    badge_zh: '换位校准',
  },
  e5t1_g00045: {
    en: 'Turn Barrier Tempo Match',
    zh: '回合屏障节奏对决',
    badge_en: 'Turn Barrier',
    badge_zh: '回合屏障',
  },
  e5t1_g00101: {
    en: 'Turn Barrier Frontline Duel',
    zh: '回合屏障前线拉锯',
    sub_en: 'CalibForge vs Intern-S2 · 44% map · 82 flips · capture at t2186',
    sub_zh: 'CalibForge 对阵 Intern-S2 · 44% 覆盖 · 82 次易手 · 第 2186 刻破城',
    badge_en: 'Turn Barrier',
    badge_zh: '回合屏障',
  },
  e5t2_g00154: {
    en: 'Fixed Clock Deliberation War',
    zh: '固定时钟深度博弈战',
    sub_en: 'Qwen3.6 vs Muse-Glimmer · 52% map · 142 flips · 4 delegates',
    sub_zh: 'Qwen3.6 对阵 Muse-Glimmer · 52% 覆盖 · 142 次易手 · 4 子代理',
    badge_en: 'Fixed Clock',
    badge_zh: '固定时钟',
  },
  e5t3s_g00257: {
    en: 'Compact 8×8 Sprint',
    zh: '8×8 紧凑棋盘快攻',
    badge_en: 'Compact 8×8',
    badge_zh: '紧凑棋盘',
  },
  e5t3l_g00125: {
    en: 'Grand 16×16 Clash',
    zh: '16×16 宏大棋盘对决',
    badge_en: 'Grand 16×16',
    badge_zh: '宏大棋盘',
  },
  e5t3l_g00219: {
    en: 'Expanded 16×16 Macro War',
    zh: '16×16 宏大长程扩张战',
    sub_en: 'CalibForge vs Nex · 106/207 tiles · 7 delegates · 6 cities',
    sub_zh: 'CalibForge 对阵 Nex · 106/207 格扩张 · 7 子代理 · 6 座城池',
    badge_en: '16×16 Scale',
    badge_zh: '16×16 宏大盘',
  },
  e5t5_g00130: {
    en: 'Multimodal Image + Text Duel',
    zh: '多模态图文混合对决',
    badge_en: 'Multimodal',
    badge_zh: '多模态',
  },
  e5t5_g00026: {
    en: 'Multimodal Full-Board Sweep',
    zh: '多模态图文全域铺开战',
    sub_en: 'Nex vs Muse-Glimmer · 93% map · 88 flips · 5 cities captured',
    sub_zh: 'Nex 对阵 Muse-Glimmer · 93% 覆盖 · 88 次易手 · 5 座城池',
    badge_en: 'PNG + Text',
    badge_zh: '多模态图文',
  },
  e1r1_g00092: {
    en: '160-Tick Blitz Capture',
    zh: '160 拍速攻破城',
    sub_en: 'Ornith-1.5 vs gemma-4 · Ornith captures Capital at tick 160',
    sub_zh: 'Ornith-1.5 对阵 gemma-4 · Ornith 于第 160 拍攻克首都',
    badge_en: 'Blitz Capture',
    badge_zh: '速攻破城',
  },
  e1r1_g00002: {
    en: 'Top-Seed Showdown',
    zh: '榜首强强对话',
    sub_en: 'Nex-N2.5 vs CalibForge-35B · 348 ops · Nex wins at tick 871',
    sub_zh: 'Nex-N2.5 对阵 CalibForge-35B · 348 次操作 · Nex 第 871 拍获胜',
    badge_en: 'Top-Tier Clash',
    badge_zh: '榜首对决',
  },
  e5t2_g00038: {
    en: 'Fixed Clock Deliberation Duel',
    zh: '固定时钟深度思考对决',
    badge_en: 'Fixed Clock',
    badge_zh: '固定时钟',
  },
  e5t4_g00163: {
    en: 'Solo Loop Without Delegation',
    zh: '单代理无委派主循环对局',
    badge_en: 'Solo Agent',
    badge_zh: '单代理对照',
  },
  e1late_g00274: {
    en: 'Mid-Season Newcomer Convergence',
    zh: '赛季中段新参赛者收敛战',
    badge_en: 'Mid-Season Entry',
    badge_zh: '中段入场',
  },
};

export const BUMP_CONDITION_LABELS = {
  'E1-r1': { en: 'Real Time', zh: '实时标准' },
  'E5-T4': { en: 'Solo Agent', zh: '单代理' },
  'E5-T3L': { en: 'Grand Board', zh: '宏大棋盘' },
  'E5-T3S': { en: 'Compact Board', zh: '紧凑棋盘' },
  'E5-T5': { en: 'Multimodal', zh: '多模态' },
  'E5-T1': { en: 'Turn Barrier', zh: '回合屏障' },
  'E5-T2': { en: 'Fixed Clock', zh: '固定时钟' },
};

export const TRAJ_LABELS = {
  e1_r1: { en: 'Real-Time Championship', zh: '实时锦标赛', code: 'E1-r1' },
  e1_late: { en: 'Mid-Season Entry Cup', zh: '中途入场杯', code: 'E1-late' },
  e1_r2: { en: 'Championship Replay II', zh: '锦标赛复现 II', code: 'E1-r2' },
  e1_r3: { en: 'Championship Replay III', zh: '锦标赛复现 III', code: 'E1-r3' },
};

export const CURATED_SAMPLE_CODES = [
  'E1-late',
  'E1-r2',
  'E3-duel',
  'E3-ffa',
  'E2',
  'E5-T2',
  'E5-T5',
  'E6-ladder',
];

const SLUG_TO_CODE = Object.fromEntries(
  Object.entries(SEASONS).map(([code, meta]) => [meta.slug, code]),
);

export function seasonSlug(code) {
  return SEASONS[code]?.slug || String(code || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
}

export function seasonCodeFromParam(param) {
  if (!param) return null;
  const raw = String(param).trim();
  if (SEASONS[raw]) return raw;
  const low = raw.toLowerCase();
  if (SLUG_TO_CODE[low]) return SLUG_TO_CODE[low];
  if (low.includes('e1-r1')) return 'E1-r1';
  if (low.includes('e1-late')) return 'E1-late';
  if (low.includes('e1-r2')) return 'E1-r2';
  if (low.includes('e1-r3')) return 'E1-r3';
  if (low.includes('e3-duel')) return 'E3-duel';
  if (low.includes('e3-ffa')) return 'E3-ffa';
  if (low.includes('e2p') || low.includes("e2'")) return "E2'";
  if (low.includes('e2-factorial') || low === 'e2') return 'E2';
  if (low.includes('e5-t1')) return 'E5-T1';
  if (low.includes('e5-t2')) return 'E5-T2';
  if (low.includes('e5-t3s')) return 'E5-T3S';
  if (low.includes('e5-t3l')) return 'E5-T3L';
  if (low.includes('e5-t4')) return 'E5-T4';
  if (low.includes('e5-t5')) return 'E5-T5';
  if (low.includes('e4a')) return 'E4a';
  if (low.includes('e6')) return 'E6-ladder';
  return null;
}

export function seasonName(code, lang = getLang()) {
  const m = SEASONS[code];
  if (!m) return String(code || '');
  return lang === 'zh' ? m.zh : m.en;
}

export function seasonShort(code, lang = getLang()) {
  const m = SEASONS[code];
  if (!m) return String(code || '');
  return lang === 'zh' ? m.short_zh : m.short_en;
}

export function seasonDesc(code, lang = getLang()) {
  const m = SEASONS[code];
  if (!m) return '';
  return lang === 'zh' ? m.desc_zh : m.desc_en;
}

export function circuitName(id, lang = getLang()) {
  const c = CIRCUITS[id];
  if (!c) return String(id || '');
  return lang === 'zh' ? c.zh : c.en;
}

export function circuitDesc(id, lang = getLang()) {
  const c = CIRCUITS[id];
  if (!c) return '';
  return lang === 'zh' ? c.desc_zh : c.desc_en;
}

export function sanitizePublicCopy(text) {
  return String(text || '')
    .replace(/\(\s*Solo\s*,\s*E5-T4\s*\)/gi, '(Solo Agent)')
    .replace(/（\s*单代理\s*[，,]\s*E5-T4\s*）/gi, '（单代理）')
    .replace(/\bE\d(?:'|-r\d|-late|-duel|-ffa|-T\d[SL]?|-ladder)\b/gi, '')
    .replace(/\(\s*g\d{4,5}\s*\)/gi, '')
    .replace(/\(\s*,\s*/g, '(')
    .replace(/,\s*\)/g, ')')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function replayTitle(item, lang = getLang()) {
  if (!item) return '';
  const m = REPLAY_META[item.id];
  if (m) return lang === 'zh' ? m.zh : m.en;
  return sanitizePublicCopy(lang === 'zh' ? (item.title_zh || item.title_en || '') : (item.title_en || ''));
}

export function replaySubtitle(item, lang = getLang()) {
  if (!item) return '';
  const m = REPLAY_META[item.id];
  if (m && (m.sub_en || m.sub_zh)) return lang === 'zh' ? (m.sub_zh || m.sub_en) : m.sub_en;
  return sanitizePublicCopy(lang === 'zh' ? (item.subtitle_zh || item.subtitle_en || '') : (item.subtitle_en || ''));
}

export function replayBadge(item, lang = getLang()) {
  if (!item) return '';
  const m = REPLAY_META[item.id];
  if (m && (m.badge_en || m.badge_zh)) return lang === 'zh' ? (m.badge_zh || m.badge_en) : m.badge_en;
  return seasonShort(item.season_code, lang);
}

export function replayContextLabel(raw, lang = getLang()) {
  if (!raw) return '';
  if (SEASONS[raw.season_code]) return seasonShort(raw.season_code, lang);
  return sanitizePublicCopy(raw.season_code || '');
}

export function bumpLabel(code, fallbackEn, fallbackZh, lang = getLang()) {
  const m = BUMP_CONDITION_LABELS[code];
  if (m) return lang === 'zh' ? m.zh : m.en;
  return lang === 'zh' ? (fallbackZh || fallbackEn) : fallbackEn;
}

export function endingLabel(endCode, lang = getLang()) {
  const zh = lang === 'zh';
  if (endCode === 'last_standing') return zh ? '歼灭' : 'Elimination';
  if (endCode === 'wall_clock') return zh ? '超时' : 'Timeout';
  if (endCode === 'fixed_clock' || endCode === 'fixed_clock_limit') return zh ? '固定时钟' : 'Fixed Clock';
  return String(endCode || '');
}

const PROMPT_TIER_NAMES = {
  p0: { en: 'Minimal Rules', zh: '极简规则' },
  p1: { en: 'Standard Tactical', zh: '标准战术' },
  p2: { en: 'Structured Plan', zh: '结构化规划' },
  p3: { en: 'Full Strategy', zh: '完整战略指南' },
};

export function promptTierLabel(code, lang = getLang()) {
  const key = String(code || '').trim().toLowerCase();
  const m = PROMPT_TIER_NAMES[key];
  if (!m) return String(code || '');
  return lang === 'zh' ? m.zh : m.en;
}

const STRESS_FAMILY_NAMES = {
  combo_ecosystem: { en: 'Ecosystem Mixture', zh: '生态复合压力' },
  flow: { en: 'Entry & Attrition Flow', zh: '选手进出流动' },
  gameplay: { en: 'Match Noise & Draw Skew', zh: '对局噪声与平局偏斜' },
  combo_scale_flow: { en: 'Scale + Dynamic Flow', zh: '大规模动态流' },
  scale: { en: 'Pool Size Scaling', zh: '参赛规模扩展' },
  ability: { en: 'Skill Spread & Ties', zh: '实力分布与胶着' },
  combo_stress_boundary: { en: 'Boundary Stress Combo', zh: '边界极值复合' },
  attendance: { en: 'Uneven Attendance', zh: '出勤不均' },
  frequency: { en: 'Scheduling Frequency', zh: '排赛频次波动' },
  combo_ability_game: { en: 'Skill + Noise Combo', zh: '实力与噪声复合' },
};

export function stressFamilyLabel(id, lang = getLang()) {
  const m = STRESS_FAMILY_NAMES[id];
  if (!m) return String(id || '').replace(/_/g, ' ');
  return lang === 'zh' ? m.zh : m.en;
}

export function formatLabel(fmt, lang = getLang()) {
  const zh = lang === 'zh';
  const norm = String(fmt || '').trim().toLowerCase();
  if (norm === '4ffa' || norm === '4p_ffa' || norm === '4p ffa') return zh ? '四人混战' : '4P FFA';
  return fmt || '1v1';
}

export function traceLabel(key, lang = getLang()) {
  const zh = lang === 'zh';
  if (key === 'g00079') {
    return zh ? '实时锦标赛 · 委派决胜' : 'Championship · Delegation Breakdown';
  }
  return zh ? '开放生态混战 · 四人混战' : 'Open FFA · Four-Player Brawl';
}
