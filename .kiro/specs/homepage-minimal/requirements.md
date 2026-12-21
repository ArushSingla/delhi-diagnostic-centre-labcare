# Requirements Document

## Introduction

The public-facing homepage (`HomePage` component and its related public-info pages) of Delhi Diagnostic Centre is overbuilt. It contains redundant marketing boxes, repetitive text blocks, and decorative sections that create visual noise without adding patient value. This feature strips the homepage and public pages down to a minimal, fast-loading layout while keeping the existing navy/teal color theme and all functional links intact. All changes are local — no API, no server, no deployment.

## Glossary

- **HomePage**: The root public React component rendered for unauthenticated visitors at `/`.
- **Quick Strip**: The four-button service shortcut row below the hero.
- **Packages Section**: The grid of health-checkup package cards fetched from the API.
- **Tests Section**: The filterable grid of diagnostic test cards fetched from the API.
- **About Section**: The two-column layout with lab photo visual and copy block.
- **Benefits Section**: The four-column "Why Choose Us" grid of icon cards.
- **CTA Band**: The full-width dark-background call-to-action strip.
- **Trust Ribbon**: The thin top bar showing accreditation badges.
- **Color Theme**: Navy (`#102d40` / `#103b50`) and teal (`#087f8c` / `#078b86`) palette.
- **SiteFooter**: The dark footer component rendered on all public pages.
- **PublicInfoPage**: The catch-all component rendering sub-pages like `/tests-packages`, `/offers`, `/about`, etc.

## Requirements

### Requirement 1: Minimal Hero Section

**User Story:** As a patient visiting the homepage, I want a clean, minimal hero section with just the headline, one-line sub-copy, and two action buttons, so that I can quickly find what I need without reading walls of text.

#### Acceptance Criteria

1.1 THE HomePage SHALL render a hero section containing: the lab name, a headline, a sub-copy line of at most 15 words, a "Book Home Collection" primary button, and an "Explore Tests" secondary button.

1.2 THE HomePage SHALL omit trust-row badges (Free Home Pickup, Same-Day Reports, Dr. Verified) from the hero section.

1.3 THE HomePage SHALL omit the decorative orbit rings, floating cards, and hero art visual from the hero section.

### Requirement 2: Compact Quick Strip

**User Story:** As a patient, I want to see a compact four-button quick-access strip, so that I can jump to booking, tests, packages, or report download in one click.

#### Acceptance Criteria

2.1 THE HomePage SHALL retain the Quick Strip with four buttons: Book Home Collection, Test Directory, Full Body Checkups, Download Reports.

2.2 THE HomePage SHALL omit the descriptive sub-labels (`small` tags) inside each Quick Strip button, showing only the button title.

### Requirement 3: Lean Tests and Packages Grid

**User Story:** As a patient, I want to see the available tests and packages without category filter tabs and long card descriptions, so that the page loads fast and looks clean.

#### Acceptance Criteria

3.1 THE HomePage SHALL display a packages grid with package name, price, and a "Book" button per card — no taglines, no meta rows, no test-count bullets.

3.2 THE HomePage SHALL display a tests grid with test name, category pill, and price — no long description paragraph per card.

3.3 THE HomePage SHALL remove the category filter tab row from the tests section.

3.4 THE HomePage SHALL remove the "Show all tests" toggle and limit the visible tests to a maximum of 6.

### Requirement 4: Remove Redundant Marketing Sections

**User Story:** As a visitor, I want the About and Benefits sections removed from the homepage, so that the page is shorter and loads faster.

#### Acceptance Criteria

4.1 THE HomePage SHALL omit the About section (`.home-about-section`).

4.2 THE HomePage SHALL omit the Benefits / "Why Choose Us" section (`.home-why`, `.home-benefit-grid`).

4.3 THE HomePage SHALL omit the CTA Band section (`.home-cta-band`).

### Requirement 5: Slim Navigation Header

**User Story:** As a visitor, I want the navigation header to show only the most important links, so that the nav bar is not cluttered.

#### Acceptance Criteria

5.1 THE HomePage nav SHALL contain at most 4 links: Home, Tests & Packages, About Us, Contact.

5.2 THE HomePage nav SHALL retain the Sign In button and the Book a Test button.

### Requirement 6: Simplified Footer

**User Story:** As a patient, I want the footer to be simplified with fewer columns and shorter copy, so that it doesn't take up a full screen.

#### Acceptance Criteria

6.1 THE SiteFooter SHALL render at most 2 footer columns (Quick Links, Contact).

6.2 THE SiteFooter SHALL omit the "Patient Services" column.

6.3 THE SiteFooter SHALL omit the "Software for Labs" promotional button.

6.4 THE SiteFooter SHALL retain the lab address, phone link, and WhatsApp link.

### Requirement 7: Client-Only Changes

**User Story:** As a developer, I want all changes to stay within the client-side React source, so that no backend, server config, or deployment is affected.

#### Acceptance Criteria

7.1 THE system SHALL make all changes only within `/client/src/App.jsx` and `/client/src/App.css`.

7.2 THE color theme variables (`--navy`, `--teal`, `--teal-dark`) SHALL remain unchanged.
