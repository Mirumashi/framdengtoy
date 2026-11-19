# E2E Test Infra: Smart Rice Thailand

## Test Philosophy
- Opaque-box, requirement-driven. Derived from ORIGINAL_REQUEST.md.
- Verification mechanism: Node.js test script / browser test runner checking DOM structures, LocalStorage persistence, event handlers, styling, and business logic.
- Methodology: Category-Partition + Boundary Value Analysis + Pairwise + Real-World Workload Testing.

## Feature Inventory
| # | Feature | Source | Tier 1 | Tier 2 | Tier 3 |
|---|---------|--------|:------:|:------:|:------:|
| 1 | F1: Plot Color Customization & Picker | ORIGINAL_REQUEST §R1 | 5 | 5 | ✓ |
| 2 | F2: Owner Default Color Palette | ORIGINAL_REQUEST §R1 | 5 | 5 | ✓ |
| 3 | F3: Dynamic Color Reflection across UI | ORIGINAL_REQUEST §R1 | 5 | 5 | ✓ |
| 4 | F4: Facebook-Style Community Feed UI | ORIGINAL_REQUEST §R2 | 5 | 5 | ✓ |
| 5 | F5: Author Profile Badges | ORIGINAL_REQUEST §R2 | 5 | 5 | ✓ |
| 6 | F6: Interactive Reactions & Comments | ORIGINAL_REQUEST §R2 | 5 | 5 | ✓ |
| 7 | F7: Discussion Feed LocalStorage Persistence | ORIGINAL_REQUEST §R2 | 5 | 5 | ✓ |
| 8 | F8: Sample Images & Canvas Compression | ORIGINAL_REQUEST §R4 | 5 | 5 | ✓ |
| 9 | F9: Community vs Personal Map Toggle | ORIGINAL_REQUEST §R3 | 5 | 5 | ✓ |
| 10 | F10: Community Multi-Plot Layer & Cards | ORIGINAL_REQUEST §R3 | 5 | 5 | ✓ |
| 11 | F11: Personal Map Filtering & Metrics | ORIGINAL_REQUEST §R3 | 5 | 5 | ✓ |
| 12 | F12: Contiguous Farmland Mock Expansion | ORIGINAL_REQUEST §R3 | 5 | 5 | ✓ |
| 13 | F13: Verification & Responsive Aesthetics | ORIGINAL_REQUEST Criteria | 5 | 5 | ✓ |

## Test Architecture
- **Test Runner Location**: `tests/test-runner.js` and/or `tests/e2e-suite.js` (executable via Node.js).
- **DOM / Logic Verification**: Validates HTML markup, script functions, LocalStorage schemas, and mock data consistency.
- **Pass/Fail Semantics**: Process exits with code 0 on all tests passing, non-zero on any failure.

## Real-World Application Scenarios (Tier 4)
| # | Scenario | Features Exercised | Complexity |
|---|----------|--------------------|------------|
| 1 | Full Farmer Lifecycle: Login as VP Watchara, pick custom plot color, verify map polygon & list update | F1, F2, F3, F11 | Medium |
| 2 | Village Discussion: President creates post with attached sample photo, Farmer Khampan reacts and replies with comment | F4, F5, F6, F7, F8 | High |
| 3 | Community Map Inspection: Switch to Community All Plots, verify 8+ plots with distinct colors, hover/click plot for owner card | F9, F10, F12, F2, F3 | High |
| 4 | Offline Persistence & Migration: Reload browser with legacy LocalStorage without colors, verify auto-migration and persistence | F2, F7, F10, F11 | Medium |
| 5 | Mobile Viewport & Role Switch: Switch role to Member Somsak, verify My Plots filters correctly and community cards fit mobile screen | F5, F9, F11, F13 | Medium |

## Coverage Thresholds
- Tier 1: ≥ 65 tests (5 × 13 features)
- Tier 2: ≥ 65 tests (5 × 13 boundary/corner cases)
- Tier 3: ≥ 13 tests (pairwise cross-feature interactions)
- Tier 4: ≥ 5 realistic end-to-end user workflows
- **Total Threshold**: ≥ 148 test cases
