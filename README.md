# HomeQuest

A warm, tactile, mobile-first family chore and reward game web app designed for households. HomeQuest opens straight into the household workspace without login walls or mandatory sign-in gates, letting family members add or edit profiles, switch active players on the fly, complete daily quests, build streaks, spin for bonus rewards, and redeem points in a household reward shop.

## Key Features

- **No Login Walls:** Opens directly into the household board with zero sign-in gates or passwords. Add members, edit names and avatars, and switch the active player anytime from the top header switcher or the **Family** view.
- **Dynamic Household & Empty-State Seeding:** Starts fresh on a new household rather than loading hardcoded dummy members, with an optional **"Load sample household"** action available when no members exist yet.
- **Quest Board:** View and create daily quests with point values, difficulty tiers (`Quick`, `Medium`, `Big`), streak support, a *"Pick one for me"* helper, instant completion, and an **Undo** action for recent completions.
- **Reward Shop & Daily Spin:** Track live point balances and streaks (`tabular-nums`) for the active member, take a daily spin, and redeem points for household rewards.
- **Backend Sync + On-Device Fallback:** Routes member management, player switching, quest creation/completion/undo, mystery spins, reward redemptions, and sample seeding through `/api/*` endpoints (`src/services/homequestApi.ts`) targeting a Netlify server (`netlify/server/index.ts`), falling back to local device storage (`"Saved on this device"`) when `/api/status` does not respond.

## Tech Stack

- **Framework:** TanStack Start (built on [Lovable](https://lovable.dev/projects/d819e731-9561-4b99-b50f-8a4cebee4220))
- **API Client:** `src/services/homequestApi.ts` (`/api/*` routes)
- **Backend Target:** Netlify server (`netlify/server/index.ts`)

## `/api/*` Endpoints Reference

Check the top of `src/services/homequestApi.ts` for the full contract expected by `netlify/server/index.ts`, including:

- **Status & Room State:** `GET /api/status` and room state routes
- **Members & Active Player:** Adding/editing room members (including `PATCH /api/rooms/:id/members/:memberId`), switching the active player (`POST /api/rooms/:id/active`), and seeding sample data (`POST /api/rooms/:id/sample`)
- **Quests, Spins & Shop:** Creating quests, completing or undoing quests, running daily spins, and redeeming shop rewards

## Getting Started

1. Install dependencies:
   ```bash
   npm install
