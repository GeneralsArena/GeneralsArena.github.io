# GeneralsArena — Project Page

Interactive project website for **GeneralsArena: A Configurable Real-Time Evaluation Platform for End-to-End Language Agent Systems**.

[Download the anonymous paper (PDF)](assets/GeneralsArena_ACL2027.pdf)

## Contents

- `index.html` — Overview, platform architecture, five configurable axes, headline findings, and embedded 3D showcase.
- `tournaments.html` — Interactive 16-season tournament explorer (7,900 rated matches across 46 models, 17 harnesses, and 5 serving backends).
- `replays.html` — Interactive replay viewer featuring the complete Canonical Real Time season plus representative cross-axis matches.
- `assets/` — Self-contained local CSS, JS, fonts, 3D viewer, figures, showcase video, and anonymized replay/leaderboard JSON data (zero external CDN requests).

## Local Preview

```bash
python3 -m http.server 8000
# Open http://localhost:8000/
```

## GitHub Pages

Publish the contents of this folder at the root of the existing main branch. Include .nojekyll, the favicon, and the anonymous PDF. Preserve the repository history and review the file changes before pushing.
