# Session State

Last updated: 2026-12-18. Branch `feat/focus-board-redesign` holds the "02 · Focus" rework (see the next section); `main` still has the 2026-10 redesign below.

## Done this session: "02 · Focus" rework (branch `feat/focus-board-redesign`)

Built from the Figma frames named "02 · Focus …" in file `5jZcNS6G9q8midRJa0I3Q0` (Board `19:572`, AI settings `19:3215`, Archive `19:3347`, Board settings `30:15`, popovers `19:3447`, `19:3473`, `19:3511`, `19:3540`, sort `34:143`, custom palette `33:40`, color schemes `32:25`, `32:251`, `32:477`).

- **Shell:** the top nav became a collapsible workspace sidebar (`src/components/AppShell.jsx`). `JobsProvider` now wraps the whole shell and loads once per session, so writes that used to rely on a remount go through `JobsContext` (the low-score threshold and the Feed preferences pull do).
- **Tokens and color schemes:** `src/styles/tokens.css` holds the Focus tokens (Focus Light, Midnight, Parchment, Sea Glass, Custom) selected by `data-theme` on `<html>`. The old variable names (`--ink`, `--accent`, …) are aliases, so screens not redrawn still follow the scheme. Building blocks are in `src/styles/focus.css` (`fx-` classes), `Icon` (SVGs from `src/assets/icons/` drawn as masks), `FocusWindow` and `Toggle`.
- **Preferences:** `src/lib/preferences.js` and `PreferencesContext` keep display and AI preferences per browser (localStorage key `pipeline_prefs`): theme and custom palette, sidebar state, hidden columns, density, card fields, AI toggles. They never change what the other board member sees.
- **Board:** five columns with native drag and drop and an Undo notice, posting cards, a right-hand inspector, and Feed tools, Add job, Sort and AI assistant windows. Added to the design: a Move to menu, Open posting and Full details in the inspector (keyboard stage changes, history, edit, delete); the applied-count badge; a spinning green refresh/AI icon while a feed pull or scoring runs; light-orange tag for PM/DEV hybrids.
- **Archive:** restyled with the same filters, selection, restore and delete logic.
- **Settings:** tabs for Workspace settings (AI toggles plus summaries), Search profile & resumes, Feed preferences and Board settings (hide columns, card density and fields, sidebar memory, color schemes, custom palette with a color picker). The profile and feed pages kept their content; they only got Focus cards and headings.
- **Dialogs:** Details and Edit job now use the Focus window; `src/components/legacy/` is gone.
- **AI assistant:** the window, AI settings and the `netlify/functions/ask-ai.js` function exist but are untested against the real API. Tracked in GitHub issue #22.

Decisions made with the user (kept over the mock): "Archive posting" only below the low-score threshold; no column cap (the footer reads "Showing N of N new jobs"); added-by name on every card; scoring stays manual (auto-score defaults Off and still asks first); sharing is read-only with no invite button; the design's Filters button and salary line are left out (no filters, no salary field).

Verified: every screen in local mode in headless Edge (clean profile) and the Board and Search profile pages in Chrome, including all four schemes. Not verified: Pull feed, scoring and shared mode against real Supabase and the Netlify functions, and a real-mouse drag.

## Earlier: Figma redesign, migrated to Vite + React

The single-file `index.html` app was replaced by a Vite 5 + React 18 + React Router app (plain JS), built page by page from the Figma file `5jZcNS6G9q8midRJa0I3Q0`. Six stacked PRs, all merged (#7 to #12):

| PR | Contents |
|---|---|
| #7 | Vite + React scaffold, data layer as modules in `src/lib/` |
| #8 | Sign-in, forgot password, set password, accept invite; "Stay signed in" fix |
| #9 | App shell, Settings: Search profile & resumes |
| #10 | Settings: Feed preferences and the full allowlist page |
| #11 | Board page |
| #12 | Archive, React local-mode sign-in, `legacy.html` removed |

Follow-up tweaks after review (also merged):
- Board, Archive and Settings sit in a centered 1200px column (`.page-centered` in `src/components/shell.css`).
- The selected stage on the Board uses the orange highlight (`--accent-tint` fill, `--accent` border), matching the active nav and Settings links.
- The "More filters" button and its top-12 tag popover are gone. A job's own tags show on the Board and Archive cards (orange, like the Details dialog) and in Details (PRs #17, #18).
- Fit scores are colored by strength (green 75+, orange 50-74, muted below), and the selected stage tab has dark text on the orange fill (PR #15).
- A trial of the old Fraunces font on the Board was reverted; the app stays on Lora.
- Archive search placeholder, "Date added", Restore to New, and delete-archived-only behave as decided with the user.
- `CLAUDE.md` was updated for the new stack (the file is local and untracked on purpose).

Verified: local mode end to end (headless Edge and Chrome), the Board, Archive and Settings against real Supabase data, and in-app password reset (worked).

Not verified: Pull feed and scoring through the Netlify functions, realtime between two sessions, resume upload to Storage, and the invite email. These code paths were ported unchanged.

## Post-MVP to-do (in the order to take them)

1. **Board sharing and invites.** Settings: Board sharing page (Figma frame `5:8271`). One primary user, everyone else a guest. Needs a Netlify function that invites by email with the Supabase service key, new SQL for roles (put it in `docs/user_commands.md`), the Invite email template change (also in `docs/user_commands.md`), and the "Shared board" chip.
2. **Account menu.** Account management behind the avatar dropdown (it only has Sign out today). Needs a design first.
3. **Local-mode redesign.** New local login and local settings variants. Local "Clear all data" stays local-only.
4. **Designs for the undesigned screens.** Search profile & resumes (the Figma frames only show a summary card; a two-column layout was tried and rejected, so the page stays one column until it is designed), Feed preferences and the full allowlist page, confirm dialogs (still `window.confirm`), plus forgot password, set password, accept invite and local sign-in (they pick up the blue accent only through the token aliases).
5. **Mobile layouts.** No mock exists yet; none of the pages are tuned below desktop width.

## Still open

- **Focus rework to confirm:** auto-score after a pull is Off by default; Login and the auth pages were not redrawn.
- **Branch history:** the first two Focus commits only run together with the third (the shell needs the jobs provider added in `App.jsx`).

- **Feed sources: one source of truth? (decide later.)** Feed companies live in two places: the Netlify env vars `GREENHOUSE_BOARDS`, `LEVER_COMPANIES`, `ASHBY_COMPANIES` (the base) and Supabase `settings.feed_sources` (companies added from Add a job). `fetch-jobs.js` merges and de-duplicates them. To unify: copy the three env lists into `feed_sources`, confirm Pull feed returns the same companies, then delete the env vars. Until then, removing a migrated company in Settings would do nothing, since the env var still pulls it.
- **Paste-a-link import** (`parse-job` function, Add a job dialog) is built but the page-plus-AI route (non-Greenhouse/Lever/Ashby sites) and the dialog itself are not yet tested in a browser.

- **Job posting quality and scoring** (user's top priority, in the untracked `docs/fix_list.md`): descriptions look cut off or arrive as escaped HTML, so the AI says the posting is incomplete and scores unreliably. Check what `fetch-jobs.js` stores in `notes`.
- **Database column.** `alter table jobs add column if not exists track text;` was flagged earlier but never confirmed as run in Supabase.
- **Earlier resume uploads may be untagged.** Tag each PM or Dev in Settings, then Search profile & resumes.
- **Unconfirmed choices I made** (change if you disagree): keyword groups are derived from the PM/Dev word lists; "Needs review" means an unscored job with an empty description; Feed preferences autosaves with no Save button; the Board's checkboxes select jobs but have no bulk action; Archive sort says "Newest added" (no archived-date column, and none is wanted for now).
- **Supabase dashboard steps** for the invite flow are in `docs/user_commands.md`. Only the reset-password redirect URL has been confirmed in use.

## Notes for the next session

- Run locally: `npm run dev` (netlify dev, uses the linked site `jobfinderpipeline`) for shared mode with the functions; `npm run dev:vite` for local mode only. `netlify link` state is git-ignored in `.netlify/`.
- Figma MCP needs the account `jcaddell.tech@gmail.com`; the other account is view-only.
- Where things live: pages in `src/pages/`, data and logic in `src/lib/`, jobs state in `src/context/JobsContext.jsx`, functions in `netlify/functions/`.
- Classification of PM vs Dev tracks is in `src/lib/tracks.js` and mirrored in `netlify/functions/fetch-jobs.js`; keep the two word lists in sync.
- Known limits: `MAX_YEARS_EXPERIENCE = 6` in `fetch-jobs.js` drops postings asking for more than 6 years; state-scoped Remote postings outside your locations are dropped; the feed only covers companies in the Netlify env vars `GREENHOUSE_BOARDS`, `LEVER_COMPANIES` and `ASHBY_COMPANIES`.
