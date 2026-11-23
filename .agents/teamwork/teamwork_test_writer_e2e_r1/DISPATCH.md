## 2026-11-21T07:17:51Z
Dispatched by `c84840ee-25aa-402b-a25c-ce42c4c8da53` as `teamwork_test_writer` for the E2E Testing Track (opaque-box, requirement-driven).

- Write `TEST_INFRA.md`
- Update `tests/harness.js` (minimal backwards-compatible additions: `target` defaulting to `'legacy'`, `req`, `beforeAll`, `afterAll`)
- Update `tests/test-runner.js` (`--legacy`, `--nextjs`, `--live`, `--live-api`, `--live-ui`, `--api-url`, `--ui-url`, `--tier`, `--milestone`, `--feature`, `--req`, `--verify-suite`, `--bail`, `--verbose`, `--help`, token-exact `hasToken()`, `NX-F*`/`NX-M*` normalization, timeout guard, per-target + tier breakdowns, mode banner)
- Implement `tests/nextjs-harness.js` (3-mode non-cheating harness: Live FastAPI, Live Next.js, Offline TS/AST/Contract + R6 validators)
- Implement 141 tests across `tests/nextjs-tier1-features.js` (60), `tests/nextjs-tier2-boundaries.js` (60), `tests/nextjs-tier3-pairwise.js` (15), `tests/nextjs-tier4-scenarios.js` (6)
- Verify baseline legacy (152/152), `--feature F1`, `--verify-suite`, `--nextjs --tier 1..4`, `--nextjs --live` fail-loudly check, and `npm run typecheck`.
- Write `handoff.md` and report back via `send_message` to `c84840ee-25aa-402b-a25c-ce42c4c8da53`.
