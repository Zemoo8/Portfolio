# Content verification

Every public statement on the site, where it came from, and its status.
Source hierarchy: (1) user documents (CV, certificate PDF) → (2) project source code → (3) GitHub → (4) LinkedIn (read in Chrome, 2026-09-26).

Statuses: **VERIFIED BY PRIMARY SOURCE** (code, official document) · **VERIFIED** (two independent sources agree) · **SINGLE SOURCE** (user's own CV or LinkedIn only — published because it is the owner's own statement) · **CONFLICTING** (shown conservatively) · **OMIT** (not published).

## Identity

| Claim | Source 1 | Source 2 | Status |
|---|---|---|---|
| Name Ahmed Baghouli / أحمد بغولي | CV | LinkedIn, GitHub, Cambridge PDF | VERIFIED |
| Role "Full-stack & AI developer" | LinkedIn headline | GitHub bio ("AI & ML enthusiast… full-stack") | VERIFIED |
| Location: Tunis/Tunisia | LinkedIn (Tunis) | CV (Ariana), GitHub (Tunisia) | VERIFIED — shown as "Tunisia"/"Tunis" |
| Email ahmedbaghoulii@gmail.com | CV | GitHub profile README | VERIFIED (already public) |
| Phone number | CV | — | **OMIT** (private; not needed) — also removed from the downloadable CV |
| French: TCF B2, score 408 (session of 8 Oct 2026); language of instruction | TCF provisional results sheet (`TCF.pdf`: global 408 / B2; oral 392 B1, structures 389 B1, written 435 B2) | CV (`CV_Baghouli_Ahmed.pdf`) | VERIFIED BY PRIMARY SOURCE — replaces the earlier "B1". Shown among the credentials as a *provisional* results sheet (the sheet itself says only the final attestation is authoritative); candidate code and date of birth blurred |
| Downloadable CV (`/cv/ahmed-baghouli-cv.pdf`, English) | Ahmed's own `CV_Baghouli_Ahmed.pdf` | — | Published 2026-10-11 at Ahmed's request, without the phone number (`scripts/media/build-cv.py`); otherwise his document, unedited. It states things the site leaves out or words differently — "Jun 2027 (expected)", freelance start "Jun 2026", grades and rankings, chess ~1600. The older `CV - English.pdf` was online for about fifteen minutes the same day and removed: wrong CV |
| GitHub / LinkedIn URLs | CV | browser | VERIFIED |
| Seeking a Master's in AI (NLP + CV), then doctoral research | CV | — | SINGLE SOURCE |
| Chess since 2018; six years of Shotokan karate | CV | — | SINGLE SOURCE |
| "Estimated ~1600" chess strength, "advanced belt" | CV | — | **OMIT** (unnecessary detail) |

## Education

| Claim | Source 1 | Source 2 | Status |
|---|---|---|---|
| Université Sesame, Licence Informatique & Multimédia (L3) | CV | LinkedIn ("Computer Science") | VERIFIED |
| Expected completion | CV: **June 2027** | LinkedIn: **July 2029** | **CONFLICTING** → site shows "2024 — present" only |
| Integrated preparatory cycle MPI, 2024–2026 | CV | — | SINGLE SOURCE |
| Average 11.06 → 13.19/20; ranked 22/72 | CV | — | SINGLE SOURCE |
| Web Tech 2 18.20 (2nd), Python 17.16, DSA2 15.86, Numerical Analysis 15.29 (8th) | CV | — | SINGLE SOURCE |
| Baccalauréat, Computer Science stream, 2024 | CV | — | SINGLE SOURCE |

## Experience

| Claim | Source 1 | Source 2 | Status |
|---|---|---|---|
| Freelance web developer, Cheezy | CV | LinkedIn | VERIFIED |
| Start date | CV: **Jun 2026** | LinkedIn: **Jul 2026** | **CONFLICTING** → shown as "2026 — present" |
| Bilingual storefront, WhatsApp ordering, staff admin with password reset | LinkedIn | code (`cheezy/index.html`: admin login/reset, EN/FR) | VERIFIED BY PRIMARY SOURCE |
| AI assistant: retrieval + Groq + Gemini + Supabase memory | LinkedIn post | code (`cheezy/api/_lib/providers.js`, `knowledge.js`, `memory.js`) | VERIFIED BY PRIMARY SOURCE |
| Produced video content; Remotion + custom HTML/JS motion engine | LinkedIn | files (`cheezy/remotion-ad/out/*.mp4`, `motion-film/render.js`) | VERIFIED BY PRIMARY SOURCE |
| Retained for maintenance + mobile app | CV | LinkedIn post; `cheezy-app/` (Expo 55) | VERIFIED |
| "Three locations" (LinkedIn) | LinkedIn | live site shows 2 shops + "Me Time — coming soon" | Shown as "several shops" |
| Video campaign for a beverage retailer (CV) | CV | — | **OMIT** (no asset or second source found) |
| Sotetel introductory internship, 2025 | CV (Jun 2025, one month) | LinkedIn (Jun–Jul 2025) | VERIFIED — site shows "Jun 2025 — Jul 2025" per LinkedIn |

## Projects

| Claim | Evidence | Status |
|---|---|---|
| AI Eyes: six modes (narration, OCR ar/fr/en, description, object search, banknotes, assistant) | CV + LinkedIn project + LinkedIn post | VERIFIED |
| AI Eyes: double-shake activation, Whisper commands | code: `App.js` (Accelerometer, shake ×35, Whisper ×16) | VERIFIED BY PRIMARY SOURCE |
| AI Eyes: Telegram alert, GPS | code: `App.js` (TELEGRAM, expo-location) | VERIFIED BY PRIMARY SOURCE |
| AI Eyes: "every 30 s for five minutes" | CV | SINGLE SOURCE |
| AI Eyes: Groq Llama models | code: `meta-llama/llama-4-scout-17b-16e-instruct`, `llama-3.3-70b-versatile` | VERIFIED BY PRIMARY SOURCE |
| AI Eyes: YOLOv8n FastAPI server on Railway | code: `server/main.py`, `Dockerfile`; repo `aieyes-backend` description | VERIFIED |
| AI Eyes: >3,000 lines in main module | `App.js` = 3,095 lines | VERIFIED BY PRIMARY SOURCE |
| AI Eyes: defence 17.00/20, ranked 3rd; built solo; eight sprints | CV (+ LinkedIn "designed, built and deployed independently") | VERIFIED (solo) / SINGLE SOURCE (grade, sprints) |
| AI Eyes: project grade 14.70/20 | CV | **OMIT** (defence grade is shown; one grade is enough) |
| AI Eyes: "gap left by Seeing AI, Lookout, Envision" | CV | **OMIT** (competitor claim not independently verified) |
| AI Eyes: "under five seconds", "six tables", "seven APIs" | CV | **OMIT** (not verified in code) |
| AI Eyes: CLAUDE.md mentions Claude vision API | `AIEyes/CLAUDE.md` | **OMIT** — planning doc; code uses Groq/Gemini |
| Radar Interceptor (code package `aegis`): Kalman filter + 3-mode IMM, NEES/NIS, sweeps | code: `src/aegis/filters.py` (`KalmanFilter`, `IMMEstimator`), `results/summary.json` | VERIFIED BY PRIMARY SOURCE — note: `src/aegis` is **local, not yet pushed**; public repo has `kalman_missile_sim.py`, CI, test, THEORY.md |
| Radar Interceptor: IMM 43.2 m vs raw 79.4 m RMSE (−45.6 %), tuned KF 66.9 m, 100 runs | `results/summary.json` (seed 20260816) | VERIFIED BY PRIMARY SOURCE |
| Radar Interceptor: CI + Monte Carlo regression test | GitHub tree: `.github/workflows/ci.yml`, `tests/test_monte_carlo.py` | VERIFIED BY PRIMARY SOURCE |
| Books: requests/BS4 → pandas → SQLite → Flask → React/TS/Recharts; sklearn LinearRegression | local code + `frontend/package.json` | VERIFIED BY PRIMARY SOURCE |
| Books: stack on GitHub | public repo = Streamlit + Plotly | **CONFLICTING (versions)** → disclosed on the case study |
| Books: polite delay + descriptive User-Agent | `src/scraper.py` (`time.sleep`, `User-Agent`) | VERIFIED BY PRIMARY SOURCE |
| Sandy: 3 agents + planner, Groq `llama-3.3-70b-versatile`, 3-tier fallback, Web Speech API, streaming | README + code (`agents/`, `db/connection.py`) + live `/run` output | VERIFIED BY PRIMARY SOURCE |
| Sandy: Code It Up 6.0 top 5 | CV | SINGLE SOURCE |
| SubwayRunner: Unity 6, URP, Input System, 3 lanes, speed 8→22, 40-unit segments culled behind player | code: `PlayerController.cs` (startSpeed 8, maxSpeed 22), `TrackSpawner.cs` (segmentLength 40) | VERIFIED BY PRIMARY SOURCE |
| SubwayRunner grade 13.09/20 | CV | **OMIT** (not needed) |
| Attendance platform: roles, PHP MVC, MySQL, Flask chatbot, Apache proxy, campus-IP check; 18.20/20, 2nd | CV + GitHub languages (PHP) + LinkedIn post (team, ngrok/proxy) | VERIFIED — shown as a **team** project |
| Caffeine, Bubbleberry, Brew Bliss, aieyes-backend descriptions | each repo's own GitHub description + language stats | VERIFIED |
| Université Sesame website replica "without AI" (CV) | CV | **OMIT** (no repo or asset found) |

## Credentials (20) — primary sources

Ahmed supplied the certificate documents themselves (PDFs + two images) during the redesign. **The certificate is now the primary source** for title, issuer and date; LinkedIn and the CV are secondary. Every credential on the site is shown with its real document.

| Credential | Issuer | Date shown | Source | Status |
|---|---|---|---|---|
| Fundamentals of Deep Learning | NVIDIA DLI | Feb 2026 | certificate PDF + NVIDIA verify page | VERIFIED BY PRIMARY SOURCE (verify link) |
| IT Specialist — Artificial Intelligence | Certiport · Pearson VUE | Jan 2026 | certificate PDF + Credly | VERIFIED BY PRIMARY SOURCE (verify link) |
| AI Engineer for Data Scientists Associate | DataCamp | Jul 2026 | certificate PDF | VERIFIED BY PRIMARY SOURCE |
| Python Data Associate | DataCamp | **Feb 2026** | certificate PDF (LinkedIn said Mar 2026, CV Feb 2026) | CONFLICT RESOLVED → certificate date |
| Generative AI: Prompt Engineering Basics | IBM · Coursera | Jul 2026 | certificate image + Coursera verify page | VERIFIED BY PRIMARY SOURCE (verify link) |
| EU AI Act Literacy; Introduction to ChatGPT; Data Literacy; Introduction to NumPy; Introduction to GitHub Concepts | DataCamp | Jun 2026 | certificate PDFs | VERIFIED BY PRIMARY SOURCE (DataCamp pages return 403 to automated checks → no verify links) |
| CCNA: Introduction to Networks | Cisco NetAcad | Jun 2026 | certificate PDF | VERIFIED BY PRIMARY SOURCE |
| Python Essentials 1 & 2 | Cisco NetAcad · OpenEDG | Jun 2026 | certificate PDFs + Credly | VERIFIED BY PRIMARY SOURCE (verify links) |
| C Essentials 1 | Cisco NetAcad | Jun 2025 | certificate PDF + Credly | VERIFIED BY PRIMARY SOURCE (verify link) |
| B2 First — Pass at Grade B, 176 (Listening 190) | Cambridge English | Aug 2026 | Statement of Results PDF (exam **session** 25 Jul 2026) + LinkedIn (issue date Aug 2026) | VERIFIED BY PRIMARY SOURCE — the site shows the issue month; the session date is on the document |
| 2026 Aspire Leaders Program | Aspire Institute | Sep 2026 | LinkedIn + CV | VERIFIED |
| Introduction to Online Dialogue Facilitation | Soliya | Sep 2026 | certificate PDF | VERIFIED BY PRIMARY SOURCE |
| Open Science Essentials | NASA | Jul 2026 | certificate PDF | VERIFIED BY PRIMARY SOURCE |

**Competition certificate:** *Code It Up 5.0 — Certificate of competition* (IEEE ISET Bizerte Student Branch), from the supplied PDF; shown under Path → Competitions as **Participant** (the certificate states participation, no rank).

**Internship certificate:** Sotetel *Attestation de stage* (image supplied by Ahmed, `IMG-20250904-WA0000.jpg`): internship from 16 June to 15 July 2025, issued in Tunis on 21 August 2025 — matches the Path entry (Jun 2025 — Jul 2025). VERIFIED BY PRIMARY SOURCE. Published with the **national ID card number blurred**; the unredacted scan stays in `assets-source/certificates/` (git-ignored).

**Privacy of documents:** only trimmed WebP exports are published (`public/media/certificates/`). The PDFs and full-resolution renders stay in `assets-source/certificates/` (git-ignored, excluded from deploys). The photo on the Cambridge statement is blurred; its verification number is intentionally kept (it is what an employer needs to verify the result).

## Films (added after the redesign)

| Film | Source | Claim on the site | Status |
|---|---|---|---|
| AI Eyes — promotional film | `AI Eyes AD.mp4`, supplied by Ahmed | credit line "Promotional film for the app" (authorship not asserted) | SUPPLIED BY AHMED |
| Cheezy — opening film | `cheezy/LIVRAISON/Cheezy-Film.mp4` = byte-identical to `cheezy/remotion-ad/out/cheezy-film-v3.mp4` (Ahmed's Remotion project) | "Film made for the client"; note "built with Remotion" | VERIFIED BY PRIMARY SOURCE (MD5) |
| Cheezy — launch film | `cheezy/LIVRAISON/Cheezy-Film-II.mp4` = `cheezy/motion-film/Cheezy-Film-II.mp4` | "rendered from a small HTML/JavaScript motion engine I wrote" | VERIFIED BY PRIMARY SOURCE |

On-screen text inside the films (e.g. figures in the Cheezy film) belongs to those deliverables and is not repeated as a claim in the portfolio's own copy.

## Links taken off the pages (2026-12-24)

Checked on 2026-12-24: for a visitor these addresses answer 404. They are left out of the pages, with a note where each one belongs, and can go back in as soon as they answer.

| Address | Why | Where it belongs |
|---|---|---|
| `github.com/Zemoo8/Wickfall` and its release v1.0 | repository private since 2026-12-07 | `src/content/projects.ts`, WICKFALL ("Download for Windows", "Source") |
| `github.com/Zemoo8/Echo-game` | repository private since 2026-12-07 | `src/content/projects.ts`, ECHO ("Source") |
| `aieyes-dashboard.vercel.app` | no longer on Vercel | `src/content/projects.ts`, AI Eyes ("Live") |
| `caffeine-lake.vercel.app`, `bubbleberry-bliss.vercel.app` | no longer on Vercel | `src/content/more-work.ts` ("Live") |

The published CV (`public/cv/ahmed-baghouli-cv.pdf`) still links to the last three.

## Games (added 2026-10-25)

Sources: Ahmed's delivered folders `Portfolio/livrable` (WICKFALL) and `Portfolio/livrable1` (ECHO; it also holds a copy of WICKFALL's files), read only; the public repositories `Zemoo8/Wickfall` and `Zemoo8/Echo-game` (cloned shallow on 2026-10-25, both public, releases v1.0 and v1.0.0).

| Claim | Evidence | Status |
|---|---|---|
| WICKFALL: Unity 6 (6000.2.7f2), URP 2D, C#, top-down pixel-art action RPG, Windows, EN/FR | repo README, `livrable/2_Description/WICKFALL_Description.md`, release v1.0 | VERIFIED BY PRIMARY SOURCE |
| 6 regions, 5 flames, 6 relics, Hollow King in 3 phases, 3 endings | description + `Docs/GAME_IDEA.md` | VERIFIED (design docs of the shipped game) |
| Player flame is a URP 2D light with wall shadows; light size sets detection | description ("real 2D lights… shadows from walls"; "the Hollows see you from far away too") | VERIFIED |
| ScriptableObjects hold the design numbers, checked by a test; event channels; state machines; pools | description; `Assets/Scripts/Runtime/Core/Channels/*EventChannel.cs`; `Assets/Data/` | VERIFIED |
| Levels as text maps; pixel art, sound and music generated by Python | `Tools/levels/r1…r6_*.py`, `Tools/art/*.py`, `Tools/audio/make_audio.py` | VERIFIED BY PRIMARY SOURCE |
| 77 unit tests; a bot clears every region and reaches every ending | 63 `[Test]` + 14 `[TestCase]` in `Assets/Tests`; 46 `[UnityTest]`; `PRESENTATION_PHASES.md` (bot runs, 0 deaths R1–R5) | VERIFIED BY PRIMARY SOURCE |
| ~16,700 lines of runtime C# | `Assets/Scripts/Runtime/**/*.cs` = 16,664 lines (20,860 with editor tools) | VERIFIED BY PRIMARY SOURCE |
| "Game design" in WICKFALL's role | the design PDF is "the design file the user gave us" (`Docs/GAME_IDEA.md`), i.e. supplied by Ahmed | VERIFIED (wording kept neutral: "the design document") |
| ECHO: Unity 6, URP 2D, WebGL via the GamePix plugin 6.4, keyboard/gamepad/touch | repo README, `Docs/DESCRIPTION.md`, `appinfo.json` in the .gpx | VERIFIED BY PRIMARY SOURCE |
| 3 charges, every exit door needs a dash, core locks need saved charges | `Docs/DESCRIPTION.md` | VERIFIED |
| coyote 0.10 s, jump buffer 0.12 s, dash 4.5 units in 0.15 s | `Assets/Settings/Gameplay/PlayerTuning.asset` (coyoteTime 0.1, jumpBufferTime 0.12, dashDistance 4.5, dashDuration 0.15) | VERIFIED BY PRIMARY SOURCE |
| Guardian: 3 phases, hit only by a dash into the open core; death restarts the phase | `Docs/DESCRIPTION.md` | VERIFIED |
| 52 automated tests; bots play each level and beat the Guardian | 11 `[Test]` + 41 `[UnityTest]`; description notes 51/52 pass on 25/10/2026 (the whole-game run stalls at the Guardian; the boss-only bot wins) — the site does not claim the whole-game run passes | VERIFIED, wording limited accordingly |
| CC0 assets (Luis Zuno, Kenney, SRG774) + art drawn by `Tools/make_echo_art.py` | `ASSET_LICENSES.md`, description | VERIFIED |
| Coursework reviewed in eight stages | both `PRESENTATION_PHASES.md` (phases 1–8); course name not stated in the repos, so not named | VERIFIED (course left unnamed) |
| ECHO playable on the site | the .gpx's Unity build runs on localhost but hangs on any other domain: the GamePix plugin compiles in an allow-list (.gamepix.com, .gamedistribution.com, .facebook.com, localhost…) and loops in `gpxReady` elsewhere (stack sampled on the Vercel preview) | **NOT CLAIMED**: the site shows ECHO's film until a build without the plugin exists; the "play it right here" copy was removed |

## Translations

French and Arabic copy was written from the verified English source by the build agent (not machine-translated filler). Names of organisations, products and technologies are kept in their original form. **Ahmed should proof-read FR/AR before launch** — especially the About paragraphs and project summaries.

## Anti-hallucination sweep (final)

`grep -rniE "lorem|ipsum|example\.com|john doe|acme|10\+ years|award-winning|top 1%|millions|TODO|FIXME|placeholder" src` — re-run after the redesign (2026-09-26); results are listed in `docs/QA_REPORT.md`. No lorem ipsum, fake names, fake metrics, invented dates, awards or clients.
