<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- All HomeQuest data access goes through `src/services/homequestApi.ts` (calls `/api/*`, falls back to on-device demo state). Why: a standalone backend can be plugged in without touching screens.
- Game rules (points, streaks, redeeming, spin) live as pure functions in `src/services/homequestLocal.ts`, tested in `src/test/homequest.test.ts`. Why: one tested source of truth for the fallback and a reference for any backend.
- Do not add app routes under `/api/*`. Why: that prefix is reserved for the external backend.
- Screens read household state from `useHomeQuest()` (`src/hooks/use-homequest.tsx`) and load it in the browser only. Why: demo state lives in localStorage, which the server render cannot read.
- The active player is `activeMemberId` in the household state, changed with `homequestApi.switchMember` (the hook shows it optimistically). Why: switching goes through `/api/*` like every other action.
- A new household is empty; sample content comes only from `loadSample`, allowed while there are no members. Why: the user wants no built-in dummy data on screens.
- Every `/api/*` endpoint is listed in the header of `src/services/homequestApi.ts`; update it with any new call. Why: it is the contract for the external backend.
- The family switcher lives once in the header (`MemberSwitcher` in `src/components/homequest/shared.tsx`); pages never render their own. Why: switching must look and work the same on every screen.
- Tinted surfaces use the `tint-coral` / `tint-amber` / `tint-sage` tokens, and tappables use the `press` utility. Why: one surface and press language across screens.
- The spin page holds the household update until the wheel stops (inside its `act` call). Why: the header's point burst must not reveal the prize early.
