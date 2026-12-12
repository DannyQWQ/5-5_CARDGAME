# Five by Five

A shared-screen tactical card game for two players. Each player starts with 5 HP. A turn contains six randomly ordered steps, three per player. Open a board card or play a magic card on your step; the first player to reach zero HP loses.

## Play locally

Requires Node 22.13+ and pnpm 10+.

```sh
cd frontend
pnpm install --frozen-lockfile
pnpm dev
```

Before a new match, choose **Standard** or **Custom board**. Custom counts must be whole numbers totaling 25 and become the base for every turn; next-turn Magic effects apply on top for that turn only. Use **How to play** on the table for a quick introduction. Select cards to inspect them, then confirm the action in Card Details. Both hands are public.

Matches save automatically on this device. Refreshing restores the last successful action. A confirmed Reset starts a new match and replaces that save. Saves use browser storage, so private browsing, storage restrictions, or clearing site data can prevent recovery. Different tabs share the latest saved match; keep one active match per browser profile. The rule fixes use a new save format; older matches display a warning and require a new match rather than replaying under different rules.

## Checks

```sh
python3 -m unittest discover -s tests -v
cd frontend
pnpm test
pnpm exec tsc --noEmit
pnpm lint
STATIC_EXPORT=true pnpm build:pages
```

Python is the terminal game and reference implementation. The TypeScript engine powers the browser game without a backend. GitHub Pages deployment runs through `.github/workflows/deploy-pages.yml`; tests, types, and lint must pass before publishing.
