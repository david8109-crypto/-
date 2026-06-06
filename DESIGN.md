# Design

## Visual Theme

The interface uses a night-stadium poster style for entry and a focused sportsbook-ticket style for the app. The hero image in `assets/worldcup-hero-cover.png` is the primary brand asset: trophy gold, floodlights, dark navy, grass, and red/blue event ribbons define the atmosphere. Main app surfaces should feel energetic but operational.

## Color

- Background: deep navy and near-black stadium tones.
- Surface: opaque dark panels with subtle borders, not default decorative glass.
- Primary action: trophy gold for submit and selected picks.
- Secondary action: grass green for active navigation and settled success.
- Status accents: blue for open/live, red for danger or connection issues.
- Text: bright ink on dark surfaces, with muted text kept strong enough for WCAG AA.

## Typography

Use the existing Chinese-first system stack: `"Microsoft YaHei", "PingFang SC", Arial, sans-serif`. Headlines can be bold and poster-like, while labels, odds, and admin text stay compact and practical. Avoid all-caps body copy and repeated small section eyebrows as a scaffold.

## Components

- Buttons: 8px radius, clear default/hover/focus/disabled states, action labels that say what happens.
- Tabs: segmented controls with strong active state and readable mobile labels.
- Match cards: structured as betting tickets with team row, play-type switcher, odds grid, selected state, and stake form.
- Pick buttons: selected state uses gold fill plus a check mark, disabled state remains readable.
- Admin forms: dense but organized, with clear grouping for match info, outcome odds, score odds, goals odds, settlement, and user bean editing.
- Toasts and banners: high-contrast dark surfaces with explicit status color.

## Layout

Desktop uses a constrained app shell with a strong hero entry and a content-first main view. Profile/admin side information appears only when it helps the current task. Mobile uses stacked sections, two-column dense odds where possible, and avoids shrinking text below readable sizes.

## Motion

Motion is short and stateful: hover lift, selected-pick feedback, tab switching, and toast entrance. Page content must never depend on animation to become visible. `prefers-reduced-motion: reduce` disables transforms and transitions.
