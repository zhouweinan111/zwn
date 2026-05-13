# QA Report — 小学班主任AI助手

| Field | Value |
|-------|-------|
| Date | 2026-05-13 |
| URL | http://127.0.0.1:5173/ |
| Tier | Standard |
| Duration | ~5 min |
| Pages visited | 10 |
| Framework | React + Tailwind (Vite) |
| Console errors | 0 (after data seeding) |

## Health Score: **92/100**

| Category | Score | Weight | Notes |
|----------|-------|--------|-------|
| Console | 100 | 15% | Clean after class info exists |
| Links | 100 | 10% | No broken links |
| Visual | 90 | 10% | Clean layout, minor: no loading skeleton |
| Functional | 90 | 20% | All CRUD works, AI blocked by rate limit |
| UX | 90 | 15% | Good flow, minor: no empty state CTA on fresh DB |
| Performance | 95 | 10% | Fast page loads, Vite optimized |
| Content | 90 | 5% | All labels in Chinese, good placeholder text |
| Accessibility | 90 | 15% | Semantic nav, reasonable contrast |

## Issues Found

### ISSUE-001 — Dashboard: 404 on fresh database
- **Severity:** Medium
- **Category:** Functional
- **Page:** Dashboard (/)
- **Description:** `GET /api/class/` returns 404 when no class info exists (empty database). Dashboard handles this with `catch(() => null)` but the 404 error appears in browser console.
- **Repro:** Delete `class_ai.db`, restart backend, open Dashboard.
- **Fix:** Return `null` or empty object instead of 404 from `GET /api/class/`.
- **Status:** Fix proposed

### ISSUE-002 — AI functions all blocked (GLM-4.7-Flash rate limit)  
- **Severity:** High (but external)
- **Category:** Functional
- **Description:** All 8 AI-powered functions return 429 rate limit from Zhipu API. This is an account-level quota issue, not a code bug. Retry logic works correctly (3 attempts, exponential backoff).
- **Status:** External — needs Zhipu account quota upgrade

## Pages Tested

| # | Page | Route | Status | Console |
|---|------|-------|--------|---------|
| 1 | Dashboard | / | 200 | Clean |
| 2 | Student List | /students | 200 | Clean |
| 3 | Student Detail | /students/1 | 200 | Clean |
| 4 | Student Edit | /students/1/edit | 200 | Clean |
| 5 | Class Info | /class-info | 200 | Clean |
| 6 | Events | /events | 200 | Clean |
| 7 | Event Form | /events/new | 200 | Clean |
| 8 | Comments | /comments | 200 | Clean |
| 9 | Communication | /communication | 200 | Clean |
| 10 | Activities | /activities | 200 | Clean |
| 11 | Mediation | /mediation | 200 | Clean |
| 12 | Tree Hole | /treehole | 200 | Clean |
| 13 | Observations | /observations | 200 | Clean |

## Interactions Tested

- Navigation: all 10 sidebar links functional
- Student edit form: tags toggle, learning profile add/remove, parent form expand/collapse
- Parent dimension: add parent, relationship dropdown, education style dropdown, availability tags
- Event creation form: student selection, event nature tabs, description input

## Responsive

- Desktop (1280x720): Clean layout
- Tablet (768x1024): Clean, sidebar still visible
- Mobile (375x812): Sidebar takes full width, content scrollable

## Recommendation

1. Fix ISSUE-001: change `GET /api/class/` to return 200 with `null` when no class info exists
2. Upgrade Zhipu API quota for AI functionality
3. Consider adding a loading skeleton component for better perceived performance
