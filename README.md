# GeneralsArena

Supplementary interactive website for **GeneralsArena: Evaluating End-to-End Agent Systems through Persistent Real-Time Competition**.

## View the website

Published website: https://generalsarena.github.io/

To view this package locally, extract the archive, open a terminal in the extracted directory, and run:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Then open http://127.0.0.1:8000/ in a modern browser. Serve the files over HTTP; opening `index.html` directly with `file://` will not reliably load the data. No build step, package installation, API key, or model service is required. Replay loading requires browser support for `DecompressionStream` (gzip).

## Contents and controls

- **Overview:** evaluation framework and a 3:30 animated rules tutorial. The framework image flips to the tutorial after approximately one second when visible. Reduced-motion preferences disable automatic playback. Use Overview / Video to switch, click the framework image to enlarge it, and use the progress bar, chapter nodes, playback-speed button, or fullscreen control. Leaving the visible tutorial pauses playback.
- **Leaderboards:** results for runtime services, harness–strategy interactions, subscription services, protocol comparisons, and robustness studies.
- **Match Replays:** filter recorded games and inspect exact-tick playback, key events, decisions, and participating agents.

The tutorial contains authored teaching examples, not recorded experimental matches. Its 16 × 9 schematic board differs from the default 12 × 12 experimental maps. Playback seconds are not game ticks except where an explicit demonstration clock is shown. The tutorial stops at Capital capture without assuming territory or troop inheritance rules.

## Data coverage

| Evaluation | Indexed game records |
| --- | ---: |
| Runtime services | 600 |
| Runtime service × harness × strategy prompt | 1,920 |
| Subscription services | 1,800 |
| Single-actor protocol | 600 |
| Turn-based protocol | 600 |
| Image-observation protocol | 600 |
| Rating evolution | 800 |
| Independent ladders | 1,800 (three groups of 600) |
| Late entry | 1,200 (two groups of 600) |
| Fixed scenarios | 100 (two groups of 50) |
| **Total indexed records** | **10,020** |

There are **9,420 unique replay files**: the independent-ladder baseline reuses the 600 runtime-service games. The subscription-service records include 39 failed games, which also have replay files. Fixed scenarios use a combined diagnostic summary rather than separate rating leaderboards.

## File layout

```text
index.html                 Website entry point
style.css                  Website styling
app.js                     Static data loading and replay viewer
assets/method.png          Evaluation framework figure
assets/tutorial.html       Self-contained tutorial code and vector assets
                           (uses method.png as its overview image)
data/experiments.json      Evaluation and result index
data/leaderboards.json     Leaderboard and diagnostic summaries
data/featured.json         Eight representative games
data/games/*.json.gz       Game indexes for 14 result groups
data/replays/*/*.json.gz   9,420 unique compressed replay payloads
.nojekyll                  GitHub Pages static-file marker
```

All website resources are included locally; the site does not require analytics, third-party scripts, or remote model endpoints. The paper is supplied separately. The supplementary archive excludes Git history, SSH keys, credentials, and local environment files.
