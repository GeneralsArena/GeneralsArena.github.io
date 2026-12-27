const STRINGS = {
  en: {
    'nav.brandSub': 'Real-Time Agent Platform',
    'nav.overview': 'Overview',
    'nav.paper': 'Paper (PDF)',
    'nav.replays': 'Replays',
    'nav.tournaments': 'Tournaments',
    'nav.sections': 'Sections',
    'nav.backOverview': 'Back to Overview',

    'hero.kicker': 'Configurable Real-Time Evaluation',
    'hero.title': 'Complete <em>Agent Systems</em>, Under Live Pressure',
    'hero.lead': 'Daily agent workflows demand both reasoning quality and timely action while the world keeps moving. GeneralsArena evaluates complete model, serving, harness, and delegation stacks across configurable real-time protocols.',
    'hero.linkChamp': 'Enter the Championship',
    'hero.linkWatch': 'Watch a match',
    'hero.linkArchive': 'All 300 replays',
    'hero.kpi1': 'Benchmark Seasons',
    'hero.kpi1Sub': '4 circuits · 1v1 & 4P FFA',
    'hero.kpi2': 'Models Evaluated',
    'hero.kpi2Sub': '17 harnesses · 5 backends',
    'hero.kpi3': 'Rated Matches',
    'hero.kpi3Sub': 'Full ledgers & telemetry',
    'hero.kpi4': 'Championship Replays',
    'hero.kpi4Sub': 'Full flagship match archive',
    'hero.pause': 'Pause',
    'hero.play': 'Play',

    'rules.eyebrow': '01 · Rules',
    'rules.title': 'Fog, Territory, and Multi-Way Combat',
    'rules.desc': 'Capture Capitals to eliminate; on timeout, rank by land then troops.',
    'rules.atlasTitle': 'Core Terrain & Fog-of-War Atlas',
    'rules.atlasHint': 'Click or focus any of the six core board states to inspect production and vision rules.',
    'rules.loopObserve': 'Observe (Fog)',
    'rules.loopProduce': 'Produce (+1/10t · +1/25t)',
    'rules.loopMove': 'Move (Adj. ≥2)',
    'rules.loopResolve': 'Resolve (Multi-way)',
    'rules.clashTitle': 'Multi-Way Combat Resolver',
    'rules.clashHint': 'Friendly troops merge, while a force captures a contested cell only if it outnumbers all opposing troops combined.',
    'rules.forceA': 'Force A',
    'rules.forceB': 'Force B',
    'rules.forceC': 'Force C',

    'champ.eyebrow': '02 · Flagship Tournament',
    'champ.title': 'Real-Time Championship',
    'champ.desc': '16 open-weight models · 300 live 1v1 matches · 12×12 board · unified agent harness.',
    'champ.tension': 'Nex-N2.5-mini finishes #1 by 11 rating points — yet CalibForge-35B-A3B wins 3 of their 5 meetings.',
    'champ.clearPin': 'Clear pin',
    'champ.tabStandings': 'Standings',
    'champ.tabH2H': 'Head-to-Head (16×16)',
    'champ.tabEvo': 'Rating Evolution (0→300)',
    'champ.ledgerSummary': 'Championship Match Ledger — All 300 Matches & Telemetry',
    'champ.ledgerBadge': '300 Playable Replays · 219 Decisive · 81 Timeouts',
    'champ.ledgerSub': 'Filter all 300 flagship matches by model or outcome, inspect full telemetry reports, or play any match directly in the theatre below.',
    'champ.searchPh': 'Filter by model or match #…',
    'champ.filterAll': 'All outcomes',
    'champ.filterElim': 'Decisive (219)',
    'champ.filterTime': 'Timeout (81)',
    'champ.openArchive': 'Full 300-match archive',
    'champ.jumpHub': 'Open full season archive',

    'ledger.colId': 'Match',
    'ledger.colSeasonId': 'Season / Match',
    'ledger.colMatchup': 'Matchup',
    'ledger.colOutcome': 'Outcome',
    'ledger.colTicks': 'Ticks',
    'ledger.colDuration': 'Duration',
    'ledger.colInspect': 'Inspect',
    'ledger.prev': '← Prev',
    'ledger.next': 'Next →',

    'theatre.eyebrow': '03 · Interactive Match Theatre',
    'theatre.title': 'Watch Real Matches Tick by Tick in 3D & 2D',
    'theatre.desc': 'Switch between omniscient broadcast view and each seat\'s true Fog-of-War perspective, scrub any tick, or jump via timeline event diamonds.',
    'theatre.stripLabel': 'Diverse Match Showcase · 3 Championship + 3 Protocol Contrasts',
    'theatre.jumpAll': 'Explore all 300 championship replays & 12 contrasts',

    'axes.eyebrow': '04 · Configurable Protocol Design',
    'axes.title': 'Configurable Design → Real-World Proxy',
    'axes.desc': 'Five independent protocol dials map real-world agent deployment pressures onto one controlled environment.',
    'axes.chipsTitle': 'Contrast Seasons in the Paper',
    'axes.chipsLink': 'Open Tournaments hub',
    'axes.mapRule': 'Configurable Rule',
    'axes.mapPressure': 'Real-World Pressure',
    'axes.mapImpact': 'Measured Empirical Impact',
    'axes.watchContrast': 'Watch matched contrast',
    'axes.highlightEffects': 'Highlight rank shifts',
    'axes.openSeason': 'Open season hub',
    'axes.rankStability': 'Rank Stability (ρ)',
    'axes.decisiveness': 'Decisiveness',
    'axes.medianDur': 'Median Wall Time',
    'effects.clearHighlight': 'Clear axis highlight',

    'effects.eyebrow': '05 · Effects',
    'effects.title': 'What Moves Rankings When the Dial Turns',
    'effects.desc': 'Protocol shifts, 46-model transfer, stack attribution, and external benchmark alignment.',
    'effects.bumpTitle': 'Seven-Condition Protocol Rank Shifts (16 Championship Models)',
    'effects.bumpSub': 'From Real Time (ρ=1.00) through Solo, board scale, PNG+Text, Turn Barrier, and Fixed Clock (ρ=0.50).',
    'effects.ffaTitle': '1v1 vs. 4-Player Free-for-All Transfer (46 Models)',
    'effects.ffaSub': 'Strong rank transfer (ρ=0.96) with rating compression from SD 261 to SD 213 across 900 four-player matches.',
    'effects.sheetSummary': 'Stack Attribution & External Alignment — Detailed Breakdowns',
    'effects.sheetBadge': 'Serving · Harness · τ²-bench & Terminal-Bench',
    'effects.sheetTitle': 'Stack Attribution & External Alignment',
    'effects.tabServing': 'Serving & Precision',
    'effects.tabHarness': 'Harness Spread',
    'effects.tabExternal': 'External Alignment',
    'effects.jumpHub': 'Open full analysis, H2H comparator & paper figures',

    'findings.eyebrow': '06 · Experimental Findings',
    'findings.title': 'Key Experimental Findings',
    'findings.desc': 'Core conclusions across 16 live seasons and simulated stress suites.',
    'findings.c1Kicker': 'Full-Stack Sensitivity',
    'findings.c1Metric': '163.0 · 112.8 · +34.6',
    'findings.c1Title': 'How serving, harnesses, and prompts affect ratings',
    'findings.c1Body': 'The mean absolute rating gap was 163.0 points across 34 serving contrasts and 112.8 points for matched vLLM harness pairs. Strategic prompts improved ratings for 12 of 16 models, averaging +34.6 points (p = 0.051). Ratings added predictive signal beyond speed and reliability.',
    'findings.c2Kicker': 'Real-World Alignment',
    'findings.c2Metric': 'ρ 0.83 / 0.82',
    'findings.c2Title': 'Live play tracks external agent benchmarks',
    'findings.c2Body': 'Aligns with τ²-Qwen (0.83), τ²-Gemma (0.73), and Terminal-Bench All (0.82); protocol shifts span Solo (0.97), 4P FFA (0.96), Scale (0.86–0.93), PNG+Text (0.80), Turn Barrier (0.66), and Fixed Clock (0.50).',
    'findings.c3Kicker': 'Ladder Reliability',
    'findings.c3Metric': '87 / 96',
    'findings.c3Title': 'Joint Lapse-BT refits stabilize dynamic ladders',
    'findings.c3Body': 'Outperforms legacy TrueSkill across all 10 stress families (87 of 96 simulated scenarios) while cleanly recovering mid-season entrant additions.',
    'findings.simNote': 'Full 96-scenario ablation, 10 stress families, and 16-slot concurrency simulation tables live in the Tournaments archive.',
    'findings.simLink': 'View simulation tables & paper figures',

    'tech.eyebrow': '07 · Technical Details',
    'tech.title': 'Canonical MCP Tools & Action Receipts',
    'tech.desc': 'Expand to inspect canonical arena tool groups and recorded match traces.',
    'tech.summary': '07 · Technical Details — Canonical MCP Tools & Action Receipts',
    'tech.summaryBadge': '19 Tools · 6 Delegation · 2 Traces',

    'replays.kicker': '300 Championship Replays · 12 Contrast Samples · 7,900 Rated Matches',
    'replays.title': 'Replays & Complete Match Ledger',
    'replays.lead': 'Play all 300 Real-Time Championship matches on demand, inspect 12 curated protocol and stack contrast replays, or search the full 7,900-match rated archive.',
    'replays.theatreEyebrow': '01 · Projection Stage',
    'replays.theatreTitle': 'Live 3D & 2D Match Theatre',
    'replays.theatreDesc': 'Inspect omniscient state or each seat\'s real Fog-of-War perspective with timeline event diamonds.',
    'replays.archEyebrow': '02 · Flagship Season Archive',
    'replays.archTitle': 'All 300 Real-Time Championship Matches',
    'replays.archDesc': 'Start from six highlighted duels or search and play every single rated match from the 16-model flagship season (216 Capital captures, 3 resignations, 81 timeouts).',
    'replays.archAll': 'All outcomes (300)',
    'replays.archCap': 'Capital Capture (216)',
    'replays.archRes': 'Resignation (3)',
    'replays.archTo': 'Clock Limit (81)',
    'replays.sortNum': 'Sort: Match #',
    'replays.sortFast': 'Sort: Shortest',
    'replays.sortLong': 'Sort: Longest',
    'replays.sortOps': 'Sort: Most Ops',
    'replays.colOps': 'Ops',
    'replays.conEyebrow': '03 · Protocol & Stack Analysis',
    'replays.conTitle': '12 Contrast-Season Sample Replays',
    'replays.conDesc': 'Representative replays across Turn Barrier, Fixed Clock, 4P FFA, Compact 8×8, Grand 16×16, Solo Agent, PNG+Text, full-stack sweeps, and mid-season entry.',
    'replays.ledSummary': '04 · Complete Rated Ledger — All 7,900 Matches Across 16 Seasons',
    'replays.ledBadge': '16 Seasons · 312 Playable Replays',
    'replays.ledDesc': 'Filter across all 16 seasons by season, outcome, or model name. Open full telemetry reports for every match or launch any of the 312 playable replays.',

    'tourn.kicker': '16 Benchmark Seasons · 46 Models · 123 System Configurations',
    'tourn.title': 'Tournaments, Trajectories & Stack Analysis',
    'tourn.lead': 'Explore all four benchmark circuits, 16 season standings with slide-over dossiers, convergence trajectories, full-stack attribution, 46-model H2H comparisons, and paper figures.',
    'tourn.seasonsEyebrow': '01 · Four Circuits · 16 Seasons',
    'tourn.seasonsTitle': 'Interactive Standings & Entrant Dossiers',
    'tourn.seasonsDesc': 'Select a circuit and season to inspect Lapse-BT ratings, uncertainty bands, seat-swap calibration pairs, and per-entrant dossiers.',
    'tourn.searchPh': 'Filter model, harness, or backend…',
    'tourn.trajEyebrow': '02 · Convergence & Protocol Shifts',
    'tourn.trajTitle': 'Rating Trajectories, Protocol Bump Chart & 4P FFA Transfer',
    'tourn.trajDesc': 'Track how championship ladders converge over 300 matches, how newcomers lock in mid-season, and how rankings move under seven rule conditions.',
    'tourn.attrEyebrow': '03 · Full-Stack Attribution',
    'tourn.attrTitle': 'Serving, Harness, Prompt & External Alignment',
    'tourn.attrDesc': 'Compare serving backends and quantization, cross-harness spreads, four tactical prompt tiers, and external benchmark correlations.',
    'tourn.h2hEyebrow': '04 · Model Comparator',
    'tourn.h2hTitle': '46-Model Global Head-to-Head Explorer',
    'tourn.h2hDesc': 'Pick any two distinct models to inspect 6,567 direct duel meetings and compare shared-season ratings.',
    'tourn.tabPrompt': 'Prompt Tiers',
    'tourn.simTabAbl': '96-Scenario Ablation',
    'tourn.simTabFam': '10 Stress Families',
    'tourn.simTabSlot': '16-Slot Concurrency',
    'tourn.figsEyebrow': '05 · Simulation Validation & Paper Figures',
    'tourn.figsTitle': '96-Scenario Ladder Stress Tables & Manuscript Figures',
    'tourn.figsDesc': 'Review full ladder ablation tables and open high-resolution manuscript figures in the lightbox.',

    'footer.note': 'GeneralsArena — Configurable real-time benchmark platform for evaluating complete language agent systems under partial information.',
    'footer.bibTitle': 'BibTeX Citation',
    'footer.copyBib': 'Copy',
    'footer.copied': 'Copied',

    'aria.primaryNav': 'Primary navigation',
    'aria.language': 'Language',
    'aria.pageSections': 'Page sections',
    'aria.arenaShowcase': 'Arena Showcase',
    'aria.pauseVideo': 'Pause background video',
    'aria.combatResolver': 'Multi-way combat resolver',
    'aria.filterMatches': 'Filter matches',
    'aria.filterOutcome': 'Filter outcome',
    'aria.featuredReplays': 'Featured match replays',
    'aria.backToTop': 'Back to top',
    'aria.featuredChampReplays': 'Featured Championship Replays',
    'aria.searchChampMatches': 'Search Championship matches',
    'aria.sortMatches': 'Sort matches',
    'aria.filterSeason': 'Filter season',
    'aria.searchMatches': 'Search matches',
    'aria.filterStandings': 'Filter season standings',
    'aria.metricToggle': 'Metric toggle',
    'aria.selectFirstModel': 'Select first model',
    'aria.swapModels': 'Swap models',
    'aria.selectSecondModel': 'Select second model',
    'aria.rulesLoop': 'Core turn cycle',
    'aria.protocolAxes': 'Configurable protocol axes',
  },
  zh: {
    'nav.brandSub': '实时语言代理评测平台',
    'nav.overview': '总览',
    'nav.paper': '论文下载（PDF）',
    'nav.replays': '回放',
    'nav.tournaments': '赛季',
    'nav.sections': '目录',
    'nav.backOverview': '返回总览',

    'hero.kicker': '可配置实时智能体评测',
    'hero.title': '完整<em>智能体系统</em>的实时压力评测',
    'hero.lead': '日常智能体任务要求模型在世界持续演进时兼顾推理质量与响应时效。GeneralsArena 在可配置实时协议下评测完整的模型、推理后端、代理框架与多代理委派系统。',
    'hero.linkChamp': '进入旗舰锦标赛',
    'hero.linkWatch': '观看精选回放',
    'hero.linkArchive': '全部 300 场回放',
    'hero.kpi1': '评测赛季',
    'hero.kpi1Sub': '4 大赛道 · 单挑与混战',
    'hero.kpi2': '参评模型',
    'hero.kpi2Sub': '17 代理框架 · 5 推理后端',
    'hero.kpi3': '排位对局',
    'hero.kpi3Sub': '完整赛果与遥测记录',
    'hero.kpi4': '旗舰赛全量回放',
    'hero.kpi4Sub': '实时锦标赛逐帧档案',
    'hero.pause': '暂停',
    'hero.play': '播放',

    'rules.eyebrow': '01 · 规则',
    'rules.title': '迷雾、领土与多方战斗',
    'rules.desc': '攻占首都即可淘汰对手；超时则依次按领土与兵力决胜。',
    'rules.atlasTitle': '核心地形与迷雾图鉴',
    'rules.atlasHint': '点击或聚焦任意一种核心棋盘状态，查看产兵周期与视野规则。',
    'rules.loopObserve': '观测（迷雾视野）',
    'rules.loopProduce': '产兵（10t/25t）',
    'rules.loopMove': '机动（相邻≥2兵）',
    'rules.loopResolve': '交战（多方结算）',
    'rules.clashTitle': '多方交战结算器',
    'rules.clashHint': '友军兵力合并；争夺格只有某一方兵力严格大于其余所有敌方之和时才会被占领，并保留差值兵力。',
    'rules.forceA': '势力 A',
    'rules.forceB': '势力 B',
    'rules.forceC': '势力 C',

    'champ.eyebrow': '02 · 旗舰赛事',
    'champ.title': '实时锦标赛',
    'champ.desc': '16 个开源模型 · 300 场实时 1v1 · 12×12 棋盘 · 统一代理框架。',
    'champ.tension': 'Nex-N2.5-mini 以 11 分优势夺得榜首，但次席 CalibForge-35B-A3B 在两人 5 次直接交手中赢下 3 局。',
    'champ.clearPin': '清除固定',
    'champ.tabStandings': '最终排名',
    'champ.tabH2H': '两两交手（16×16）',
    'champ.tabEvo': '评分演进（0→300）',
    'champ.ledgerSummary': '旗舰锦标赛对局记录 — 全部 300 场赛果与遥测',
    'champ.ledgerBadge': '300 场可播回放 · 219 场决胜 · 81 场超时',
    'champ.ledgerSub': '按模型或结果筛选全部 300 场旗舰赛，查看完整遥测战报或一键载入下方剧场逐帧观看。',
    'champ.searchPh': '按模型名或局号筛选…',
    'champ.filterAll': '全部结束方式',
    'champ.filterElim': '仅看决胜（219）',
    'champ.filterTime': '仅看超时（81）',
    'champ.openArchive': '打开 300 场全量回放馆',
    'champ.jumpHub': '打开完整赛季档案',

    'ledger.colId': '局号',
    'ledger.colSeasonId': '赛季 / 局号',
    'ledger.colMatchup': '对阵与胜负',
    'ledger.colOutcome': '结束方式',
    'ledger.colTicks': '步数',
    'ledger.colDuration': '时长',
    'ledger.colInspect': '查看',
    'ledger.prev': '← 上一页',
    'ledger.next': '下一页 →',

    'theatre.eyebrow': '03 · 交互式回放剧场',
    'theatre.title': '3D 与 2D 逐帧复盘真实对局',
    'theatre.desc': '自由切换上帝视角与各方真实战争迷雾，拖动进度条或点击时间轴菱形标记直达关键节点。',
    'theatre.stripLabel': '多样化战局精选 · 3 场旗舰锦标赛 + 3 场协议对照',
    'theatre.jumpAll': '浏览全部 300 场旗舰赛回放与 12 场协议对照',

    'axes.eyebrow': '04 · 多维协议设计',
    'axes.title': '多维协议设计 → 真实场景映射',
    'axes.desc': '五个可独立切换的协议维度，将真实世界智能体部署压力映射到统一受控环境中。',
    'axes.chipsTitle': '论文中的对照赛季',
    'axes.chipsLink': '打开赛季分析中心',
    'axes.mapRule': '可配置协议规则',
    'axes.mapPressure': '映射的真实部署压力',
    'axes.mapImpact': '实测榜单与对局效应',
    'axes.watchContrast': '观看对照回放',
    'axes.highlightEffects': '高亮对应重排',
    'axes.openSeason': '打开对应赛季',
    'axes.rankStability': '排序稳定性（ρ）',
    'axes.decisiveness': '决胜率',
    'axes.medianDur': '中位耗时',
    'effects.clearHighlight': '清除维度高亮',

    'effects.eyebrow': '05 · 效应',
    'effects.title': '旋钮一动，名次如何重排',
    'effects.desc': '协议对照重排、46 模型混战迁移、全栈归因与外部基准一致性。',
    'effects.bumpTitle': '七条件协议排名变化（16 个锦标赛模型）',
    'effects.bumpSub': '从实时默认（ρ=1.00）依次过渡到单代理、16×16、8×8、PNG+文本、回合屏障与固定时钟（ρ=0.50）。',
    'effects.ffaTitle': '1v1 与四人实时混战评分迁移（46 模型）',
    'effects.ffaSub': '跨赛制排名高度一致（ρ=0.96），同时 900 场四人混战使分数离散度从 SD 261 收敛至 SD 213。',
    'effects.sheetSummary': '全栈归因与外部基准对齐 — 详细图表与对照表',
    'effects.sheetBadge': '推理后端 · 代理框架 · τ²-bench 与 Terminal-Bench',
    'effects.sheetTitle': '全栈归因与外部基准对齐',
    'effects.tabServing': '推理后端与精度',
    'effects.tabHarness': '跨代理框架分差',
    'effects.tabExternal': '外部基准相关性',
    'effects.jumpHub': '进入深度赛季分析、两两对比与论文原图',

    'findings.eyebrow': '06 · 实验结论',
    'findings.title': '关键实验结论',
    'findings.desc': '来自 16 个实测赛季与模拟压力测试的核心结论。',
    'findings.c1Kicker': '全栈系统敏感性',
    'findings.c1Metric': '163.0 · 112.8 · +34.6',
    'findings.c1Title': '推理后端、代理框架与提示词如何影响评分',
    'findings.c1Body': '34 组推理配置的平均绝对分差为 163.0 分，匹配 vLLM 条件的代理框架平均相差 112.8 分。采用战略级提示词后，16 个模型中有 12 个评分提高，平均提高 34.6 分（p = 0.051）。在速度与可靠性之外，评分仍提供额外的预测信息。',
    'findings.c2Kicker': '真实基准对齐',
    'findings.c2Metric': 'ρ 0.83 / 0.82',
    'findings.c2Title': '实时博弈高度对齐真实交互式智能体基准',
    'findings.c2Body': '与 τ²-Qwen（0.83）、τ²-Gemma（0.73）和 Terminal-Bench All（0.82）强相关；协议切换覆盖单代理（0.97）、四人混战（0.96）、棋盘尺度（0.86–0.93）、多模态（0.80）、回合屏障（0.66）与固定时钟（0.50）。',
    'findings.c3Kicker': '天梯可靠性',
    'findings.c3Metric': '87 / 96',
    'findings.c3Title': '联合 Lapse-BT 重拟合保障动态天梯稳定收敛',
    'findings.c3Body': '在全部 10 类压力家族（96 组模拟场景中 87 组）优于传统 TrueSkill，并在赛季中途引入新选手时实现稳定排位恢复。',
    'findings.simNote': '完整的 96 场景消融、10 类压力家族与 16 槽位有限并发模拟表收录于赛季分析中心。',
    'findings.simLink': '查看模拟压力表与论文原图',

    'tech.eyebrow': '07 · 技术细节',
    'tech.title': '标准 MCP 工具集与动作回执',
    'tech.desc': '展开后可查阅论文标准工具分组与实录对局操作轨迹。',
    'tech.summary': '07 · 技术细节 — 标准 MCP 工具集与动作回执',
    'tech.summaryBadge': '19 项工具 · 6 项委派 · 2 份轨迹',

    'replays.kicker': '300 场旗舰赛全量回放 · 12 场协议对照 · 7,900 场排位记录',
    'replays.title': '回放剧场与全量对局档案',
    'replays.lead': '按需播放全部 300 场实时锦标赛实录，查阅 12 场协议与全栈对照样本，或检索全部 7,900 场排位赛战报。',
    'replays.theatreEyebrow': '01 · 投影剧场',
    'replays.theatreTitle': '3D 与 2D 交互式对局推演',
    'replays.theatreDesc': '支持上帝视角与席位战争迷雾视角，时间轴菱形标记直达关键交战与委派节点。',
    'replays.archEyebrow': '02 · 旗舰赛季全量档案',
    'replays.archTitle': '全部 300 场实时锦标赛对局',
    'replays.archDesc': '从六场焦点对决入手，或检索并即时播放 16 模型旗舰赛季中的任意一局（216 场攻克首都、3 场认输、81 场超时裁决）。',
    'replays.archAll': '全部结果（300）',
    'replays.archCap': '攻克首都（216）',
    'replays.archRes': '对方认输（3）',
    'replays.archTo': '时限裁决（81）',
    'replays.sortNum': '排序：局号',
    'replays.sortFast': '排序：最短步数',
    'replays.sortLong': '排序：最长步数',
    'replays.sortOps': '排序：最多操作',
    'replays.colOps': '操作数',
    'replays.conEyebrow': '03 · 协议与全栈对照分析',
    'replays.conTitle': '12 场对照赛季代表回放',
    'replays.conDesc': '覆盖回合屏障、固定时钟、四人混战、8×8 紧凑棋盘、16×16 宏大棋盘、单代理、多模态图文、全栈扫测与中途入场。',
    'replays.ledSummary': '04 · 完整排位记录表 — 横跨 16 赛季的全部 7,900 场对局',
    'replays.ledBadge': '16 个赛季 · 312 场可播回放',
    'replays.ledDesc': '按赛季、结束方式或模型名即时筛选全部对局，查看详细遥测战报或直达 312 场可播实录回放。',

    'tourn.kicker': '16 个评测赛季 · 46 个模型 · 123 组完整系统配置',
    'tourn.title': '赛季榜单、演进轨迹与全栈分析中心',
    'tourn.lead': '一站式探索四大基准赛道、16 个赛季完整排名与参赛者档案、评分收敛轨迹、全栈归因对照、46 模型两两交手及论文原图。',
    'tourn.seasonsEyebrow': '01 · 四大赛道 · 16 赛季',
    'tourn.seasonsTitle': '赛季积分榜与参赛者全栈档案',
    'tourn.seasonsDesc': '切换赛道与赛季查阅 Lapse-BT 评分、不确定度区间、交换座位校准赛对阵，点击行即可展开全栈档案抽屉。',
    'tourn.searchPh': '筛选模型、代理框架或推理后端…',
    'tourn.trajEyebrow': '02 · 收敛轨迹与协议重排',
    'tourn.trajTitle': '评分演进曲线、七条件协议重排与四人混战迁移',
    'tourn.trajDesc': '观察 300 局锦标赛的评分收敛、中途入场冷启动恢复以及七组受控规则下的排名重排。',
    'tourn.attrEyebrow': '03 · 全栈归因分析',
    'tourn.attrTitle': '推理后端、代理框架、提示词与外部基准对齐',
    'tourn.attrDesc': '拆解后端与精度配置、跨框架分差、四档提示词边际效应及外部交互基准相关性。',
    'tourn.h2hEyebrow': '04 · 模型两两对比器',
    'tourn.h2hTitle': '46 模型全局交手记录查询',
    'tourn.h2hDesc': '任选两个不同基础模型，对比其在 6,567 场直接单挑中的交手战绩与同赛区评分。',
    'tourn.tabPrompt': '提示词分层',
    'tourn.simTabAbl': '96 场景消融',
    'tourn.simTabFam': '10 类压力家族',
    'tourn.simTabSlot': '16 槽位并发',
    'tourn.figsEyebrow': '05 · 模拟验证与论文原图',
    'tourn.figsTitle': '96 场景天梯压力表与高清论文插图',
    'tourn.figsDesc': '查阅完整消融与有限并发调度模拟数据，点击插图可打开高清灯箱查看。',

    'footer.note': 'GeneralsArena — 面向完整语言代理系统的可配置实时不完全信息评测平台。',
    'footer.bibTitle': 'BibTeX 引用',
    'footer.copyBib': '复制',
    'footer.copied': '已复制',

    'aria.primaryNav': '主导航',
    'aria.language': '语言切换',
    'aria.pageSections': '页面目录',
    'aria.arenaShowcase': '实时对局展示',
    'aria.pauseVideo': '暂停背景视频',
    'aria.combatResolver': '多方交战推演器',
    'aria.filterMatches': '筛选对局',
    'aria.filterOutcome': '按结果筛选',
    'aria.featuredReplays': '精选对局回放',
    'aria.backToTop': '返回顶部',
    'aria.featuredChampReplays': '旗舰锦标赛精选回放',
    'aria.searchChampMatches': '搜索旗舰赛对局',
    'aria.sortMatches': '对局排序',
    'aria.filterSeason': '按赛季筛选',
    'aria.searchMatches': '搜索对局',
    'aria.filterStandings': '筛选赛季排行榜',
    'aria.metricToggle': '指标切换',
    'aria.selectFirstModel': '选择第一个模型',
    'aria.swapModels': '交换对比模型',
    'aria.selectSecondModel': '选择第二个模型',
    'aria.rulesLoop': '核心回合循环',
    'aria.protocolAxes': '可配置协议维度',
  },
};

let currentLang = 'en';

export function getLang() {
  return currentLang;
}

export function t(key, fallback = '') {
  return STRINGS[currentLang]?.[key] ?? STRINGS.en[key] ?? fallback ?? key;
}

export function bi(enVal, zhVal) {
  return currentLang === 'zh' ? (zhVal ?? enVal ?? '') : (enVal ?? zhVal ?? '');
}

export function buildPageUrl(path, extraParams = {}) {
  const out = new URLSearchParams();
  out.set('lang', currentLang);
  for (const [k, v] of Object.entries(extraParams)) {
    if (v != null && v !== '') out.set(k, String(v));
  }
  const qs = out.toString();
  const [base, hash] = path.split('#');
  return `${base}${qs ? `?${qs}` : ''}${hash ? `#${hash}` : ''}`;
}

export function syncLinks() {
  document.querySelectorAll('a[data-nav-href]').forEach((a) => {
    const raw = a.getAttribute('data-nav-href');
    const extra = {};
    for (const attr of ['season', 'replay', 'model', 'tab']) {
      const val = a.getAttribute(`data-nav-${attr}`);
      if (val != null && val !== '') extra[attr] = val;
    }
    a.setAttribute('href', buildPageUrl(raw, extra));
  });
}

export function applyDomTranslations() {
  document.documentElement.lang = currentLang === 'zh' ? 'zh' : 'en';
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    const val = t(key);
    if (el.hasAttribute('data-i18n-html')) {
      el.innerHTML = val;
    } else {
      el.textContent = val;
    }
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
    const key = el.getAttribute('data-i18n-placeholder');
    el.setAttribute('placeholder', t(key));
  });
  document.querySelectorAll('[data-i18n-aria]').forEach((el) => {
    const key = el.getAttribute('data-i18n-aria');
    el.setAttribute('aria-label', t(key));
  });
  document.querySelectorAll('[data-lang-btn]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.getAttribute('data-lang-btn') === currentLang);
  });
  syncLinks();
}

export function setLang(next, updateUrl = true) {
  const norm = next === 'zh' ? 'zh' : 'en';
  currentLang = norm;
  try {
    localStorage.setItem('ga_lang', norm);
  } catch {}
  if (updateUrl && window.history?.replaceState) {
    const url = new URL(window.location.href);
    url.searchParams.set('lang', norm);
    window.history.replaceState({}, '', url.toString());
  }
  applyDomTranslations();
  window.dispatchEvent(new CustomEvent('ga:langchange', { detail: { lang: norm } }));
}

export function initI18n() {
  const params = new URLSearchParams(window.location.search);
  const q = params.get('lang');
  let initial = 'en';
  if (q === 'zh' || q === 'en') {
    initial = q;
  } else {
    try {
      const saved = localStorage.getItem('ga_lang');
      if (saved === 'zh' || saved === 'en') initial = saved;
    } catch {}
  }
  currentLang = initial;
  applyDomTranslations();
  document.querySelectorAll('[data-lang-btn]').forEach((btn) => {
    btn.addEventListener('click', () => setLang(btn.getAttribute('data-lang-btn'), true));
  });
  window.addEventListener('popstate', () => {
    const p = new URLSearchParams(window.location.search);
    const ql = p.get('lang');
    const next = (ql === 'zh' || ql === 'en') ? ql : initial;
    if (next !== currentLang) setLang(next, false);
  });
  return currentLang;
}
