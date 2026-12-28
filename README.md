# Kevin Jiang — Portfolio

A dark, terminal-style portfolio, one project per chapter, each with a live demo:

- **Hero:** a 3D cutaway of Mirum's reference regeneratively cooled thrust chamber (three.js).
- **Mirum:** a replay of the Mirum terminal app with its real output, the 2D drawings it makes, a thrust-chamber
  configurator using Mirum's real design rules, and a solver-graded beam.
- **Morpheus** (Mirum's kernel): a 3D model of the EV platform (battery pack, drive, cooling loop, electronics bay,
  wheels) placed from the kernel's vehicle fixture, with the configurations the kernel checked.
- **Reverie** (the design language, called MEL until Dec 24, 2026): a mounting plate compiled by its real compiler,
  plus full documentation at `/reverie/`. The old `/mel/` address redirects there.
- **The film** (`assets/film/motor.mp4`): one motor from a sentence to its files, 61 seconds, no sound. It plays while it is on screen.
- **SignLine, Speak Up, OnPaper, BenchCAD, XVANT** and contact. Press `Ctrl K` or `/` to jump anywhere.

The previous "Messenger Between Atoms & Agents" site, with its glider flight lab and leaderboard, is kept at
`/classic/`.

No framework and no build step. `index.html` is the whole main page; three.js loads from cdnjs.

### Demos that need Claude

The SignLine camera demo and the Speak Up speech grader use Claude, which is only available when the page is
opened as an artifact on claude.ai. Everywhere else those two blocks are hidden and the page links to the live
SignLine and Speak Up apps. No API keys are in this repository.

## Run locally

Requires **Node 24 or newer**.

```powershell
node server.js
```

Open **http://127.0.0.1:8000**. Scores persist in `data/flights.sqlite` (gitignored).
Set `PORT`, `HOST` or `GLIDER_DB_PATH` to override the defaults. With the Node server running,
different visitors to the same server share a flight log. The local preview's log is separate from production.

```powershell
node --test
```

Tests cover geometry, score validation, storage across restart, ranking/deduplication, HTTP limits
and private-file isolation. No browser packages are needed for these tests.

## Flight estimate

All ranked flights use the same 10 m launch height, still air, fixed body/conventional tail and NACA 2412 wing.
Span (0.60–1.40 m), root chord (0.10–0.22 m), taper (0.35–1.00) and effective dihedral (3–12°) follow
Mirum's parameter ranges. Its polyhedral center is flat; the outer 45% rises to the effective tip height.
Aspect ratios above 14 are excluded. Other structural/stability checks are not performed.

The compact model uses a parabolic drag polar: `CD = 0.035 + CL² / (π × e × AR)`, with
`e = 0.82 × (1 - 0.2 × (taper - 0.5)²) × cos(dihedral)²`, and best-glide `CL` capped at 0.85.
Distance is `10 × L/D`, rounded to 0.1 m. Mass is `0.110 kg + 0.30 kg/m² × wing area`.
These are educational estimates, **not Mirum's AeroSandbox trim analysis, CFD, or measured flights**.
The four-second animation compresses flight time and its progress display is illustrative.

The server computes scores from validated specifications and rejects submitted distances. Aliases are
accountless and are not verified identities. An identical alias/design appears once (case-insensitive alias).
Rankings are versioned as `compact-v1`; at most 5,000 entries are retained and the top ten are displayed.
Submissions are limited to 20 per minute per remote address. Request bodies are limited to 2 KB.

## Hosting

**Static / GitHub Pages:** every page, including the classic site's practice animation, works with any static server, including
`python -m http.server 8000`. The UI labels flights practice-only when no API exists. A shared leaderboard
requires the Node server; GitHub Pages alone cannot save rankings. Failed/uncertain network writes are
not retried automatically.

**Fly.io:** the included Dockerfile runs the Node server on port 8080. `fly.toml` mounts a persistent
`glider_data` volume at `/data`. Before a future deployment, create the volume in the app's region:

```powershell
fly volumes create glider_data --region iad --size 1 --app kevinportfolio
fly deploy --ha=false
```

Use **one machine**: SQLite lives on that machine's volume, not a shared replicated database. Scaling to
multiple machines requires a shared database. Back up the volume before replacing it. These instructions
configure a future deployment; implementing the demo does not deploy it.

Geometry attribution and the Mirum MIT notice are in `assets/MIRUM-LICENSE.txt`.

## Editing content

The main page is the single file `index.html`. The Reverie docs are `reverie/index.html`. The previous site lives in
`classic/` (its console answers are in `classic/main.js`). The resume is served from `assets/Kevin-Jiang-Resume.pdf`.
