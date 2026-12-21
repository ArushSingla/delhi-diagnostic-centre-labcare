# Implementation Plan: Homepage Minimal

## Overview

Surgical deletion of decorative and redundant JSX blocks from `HomePage` and `SiteFooter` in `client/src/App.jsx`, plus one CSS tweak in `App.css`. No new files, no server changes.

## Tasks

- [ ] 1. Slim the navigation header
  - [ ] 1.1. In `HomePage`, reduce `<nav className="home-links">` to 4 links: Home, Tests & Packages, About Us, Contact — delete the Health Packages, Why Choose Us, and Timings `<a>` elements
  _Requirements: 5.1, 5.2_

- [ ] 2. Simplify the hero section
  - [ ] 2.1. Remove the entire `.home-trust-ribbon` JSX block from `HomePage`
  _Requirements: 1.1_
  - [ ] 2.2. Remove the `.home-hero-art` div (orbit rings, cross elements, hero-med-card, float-card, float-badge) from the hero
  _Requirements: 1.3_
  - [ ] 2.3. Remove the `.home-trust-row` div (Free Home Pickup / Same-Day / Dr. Verified badges)
  _Requirements: 1.2_
  - [ ] 2.4. Shorten the hero sub-copy `<p>` to ≤15 words
  _Requirements: 1.1_

- [ ] 3. Strip Quick Strip sub-labels
  - [ ] 3.1. Remove all `<small>` tags inside the four `.home-quick-grid` buttons, keeping only icon, `<b>` title, and arrow `<i>`
  _Requirements: 2.1, 2.2_

- [ ] 4. Lean up the packages grid
  - [ ] 4.1. Simplify each `.package-card` to show only name, price, and a Book button — remove tagline, originalPrice, savingPercent, meta-row, and test-count bullets
  _Requirements: 3.1_

- [ ] 5. Trim the tests section
  - [ ] 5.1. Remove the category filter tab row (`home-test-search` + category buttons) and the `selectedCategory` state variable
  _Requirements: 3.3_
  - [ ] 5.2. Remove the description `<p>` from each `.home-test-card`
  _Requirements: 3.2_
  - [ ] 5.3. Remove `showAllTests` state and the "Show all tests" button; cap displayed tests at `filteredTests.slice(0, 6)`
  _Requirements: 3.4_

- [ ] 6. Delete redundant marketing sections
  - [ ] 6.1. Delete the entire `<section className="home-about-section">` block
  _Requirements: 4.1_
  - [ ] 6.2. Delete the entire `<section className="home-why">` block (Benefits / Why Choose Us)
  _Requirements: 4.2_
  - [ ] 6.3. Delete the entire `<section className="home-cta-band">` block
  _Requirements: 4.3_

- [ ] 7. Simplify the footer
  - [ ] 7.1. Rewrite `SiteFooter` to render only 2 columns: Brand (logo + address + phone + WhatsApp) and Quick Links (4–5 links)
  _Requirements: 6.1, 6.2, 6.4_
  - [ ] 7.2. Remove the "Software for Labs" promotional button from `SiteFooter`
  _Requirements: 6.3_
  - [ ] 7.3. Update `.home-footer-grid` in `App.css` to `grid-template-columns: 1fr 1fr`
  _Requirements: 6.1_

- [ ] 8. Smoke test
  - [ ] 8.1. Run `npm run dev` in `/client`, open the homepage, and verify: no hero art, 4 nav links, quick strip without sub-labels, ≤6 test cards, no About/Benefits/CTA sections, 2-column footer, staff login and dashboard unaffected, no console errors
  _Requirements: 1.1–7.2_

## Notes

- Tasks 2–6 all touch `App.jsx` and can be done in one editing pass once task 1 is complete.
- Task 7.3 (CSS) is a one-line change and can be done alongside task 7.1.
- Run the smoke test manually; no automated test suite exists for the public pages.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["2.1", "2.2", "2.3", "2.4"] },
    { "id": 2, "tasks": ["3.1", "4.1", "5.1", "5.2", "5.3"] },
    { "id": 3, "tasks": ["6.1", "6.2", "6.3"] },
    { "id": 4, "tasks": ["7.1", "7.2", "7.3"] },
    { "id": 5, "tasks": ["8.1"] }
  ]
}
```
