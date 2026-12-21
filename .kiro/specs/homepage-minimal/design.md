# Design Document

## Overview

Minimal redesign of the public-facing `HomePage` and `SiteFooter` components in `client/src/App.jsx`. No new components, no new files, no server changes. The goal is surgical deletion of markup and CSS — removing decorative sections, cutting long text, and trimming the nav and footer — while keeping the navy/teal theme, all functional routes, and the existing staff dashboard untouched.

## Key Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Scope | Only `App.jsx` + `App.css` | Req 7.1 — no server or build changes |
| Approach | Delete JSX blocks in-place | Safer than rewriting components from scratch |
| Color theme | Unchanged | Req 7.2 |
| Staff dashboard | Untouched | Out of scope |
| PublicInfoPage sub-pages | Untouched | Acceptable clutter at depth, not on the landing |

## Architecture

No architectural change. The app remains:

```
BrowserRouter
 └─ App (Ctx.Provider)
      ├─ Public routes: /book, /report/:token, /pricing, /tests-packages, ...
      └─ Catch-all → HomePage (unauthenticated) | Staff shell (authenticated)
```

The only components modified are `HomePage` and `SiteFooter`.

## Component Changes

### HomePage — Hero Section (Req 1)

**Remove:**
- `.home-trust-ribbon` and `home-topline` bars
- Entire `.home-hero-art` div (orbit rings, floating cards, decorative crosses, hero-med-card)
- `.home-trust-row` (Free Home Pickup / Same-Day / Dr. Verified badges)

**Keep:**
- `.home-hero-copy`: headline, ≤15-word sub-copy, two buttons
- Hero section background gradient

**Result:** single-column hero, no decorative art.

### HomePage — Quick Strip (Req 2)

**Remove:** `<small>` tags inside each button (sub-labels).

**Keep:** button icon + `<b>` title + arrow `i`.

### HomePage — Packages Section (Req 3.1)

Each `.package-card` becomes:
```
package name  |  ₹price  |  [Book] button
```
Remove: tagline `p`, price-orig/save, meta-row (clock/flask), test-count bullets, "Included Tests" accordion.

### HomePage — Tests Section (Req 3.2 – 3.4)

**Remove:**
- Category filter tab row (`.home-test-search` + category buttons)
- Description `p` inside each `.home-test-card`
- "Show all tests" button + `showAllTests` state
- Limit rendered tests to `filteredTests.slice(0, 6)`

Each card becomes: icon + category eyebrow + test name + price + "Book" button.

### HomePage — Section Removals (Req 4)

Delete entire JSX blocks for:
- `<section className="home-about-section">` (About)
- `<section className="home-why">` (Benefits / Why Us)
- `<section className="home-cta-band">` (CTA band)

### HomePage — Navigation (Req 5)

Nav links reduced to 4:
```
Home | Tests & Packages | About Us | Contact
```
Remove: Health Packages, Why Choose Us, Timings.

### SiteFooter (Req 6)

Change `home-footer-grid` from 4 columns to 2:
1. Brand column (keep logo + address + phone + WhatsApp)
2. Quick Links column (keep 4–5 links)

Remove:
- "Patient Services" column
- "Software for Labs" promotional button

## CSS Changes (`App.css`)

- Change `.home-footer-grid` `grid-template-columns` from `1.4fr 0.8fr 0.8fr 1.1fr` to `1fr 1fr`
- Remove `.home-hero-art` related rules (orbit, cross, float-card, med-card) — optional cleanup

## Components and Interfaces

| Component | File | Change |
|---|---|---|
| `HomePage` | `client/src/App.jsx` | Remove hero art, trust row, about/benefits/CTA sections, trim nav and category filter |
| `SiteFooter` | `client/src/App.jsx` | Reduce to 2 footer columns, remove SaaS promo button |

No new props, context values, or APIs are introduced. Existing `fetchPublicTests` and `fetchPublicPackages` remain unchanged.

## Data Models

No data model changes. The shape of test and package objects from the API is unchanged. The only state variable removed is `showAllTests` (boolean) in `HomePage`, which is no longer needed once the 6-card limit is hardcoded.

## Error Handling

No new error paths. The API-fetched packages and tests keep their existing loading/empty states.

## Testing Strategy

Manual smoke test after changes:
1. Homepage loads, hero shows headline + 2 buttons, no art on the right.
2. Quick strip shows 4 buttons without sub-labels.
3. Packages grid shows name + price + Book button only.
4. Tests grid shows max 6 cards, no category tabs.
5. No About, Benefits, or CTA band sections visible.
6. Nav shows exactly 4 links + Sign In + Book a Test.
7. Footer shows 2 columns.
8. Staff login and dashboard are unaffected.
9. No JS console errors.
