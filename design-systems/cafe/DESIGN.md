# Design System Inspired by Cafe

> Category: Creative & Artistic
> 温馨咖啡馆启发的界面，暖色调，柔和字体排版和干净布局，营造轻松浏览体验。

## 1. Visual Theme & Atmosphere

温馨咖啡馆启发的界面，暖色调，柔和的字体排版和干净的布局，营造轻松愉悦的浏览体验。

- **视觉风格：** 极简、整洁
- **色彩基调：** 主色、中性色、成功、警告、危险
- **设计意图：** 保持输出可识别为此风格系列，同时兼顾可用性和可读性。

## 2. Color

- **Primary:** `#5D4432` — Token from style foundations.
- **Secondary:** `#E9E3DD` — Token from style foundations.
- **Success:** `#16A34A` — Token from style foundations.
- **Warning:** `#D97706` — Token from style foundations.
- **Danger:** `#DC2626` — Token from style foundations.
- **Surface:** `#F9F7F5` — Token from style foundations.
- **Text:** `#3E2B1E` — Token from style foundations.
- **Neutral:** `#F9F7F5` — Derived from the surface token for official format compatibility.

- Favor Primary (#5D4432) for CTA emphasis.
- Use Surface (#F9F7F5) for large backgrounds and cards.
- Keep body copy on Text (#3E2B1E) for legibility.

## 3. Typography

- **Scale:** desktop-first expressive scale
- **Families:** primary=Poppins, display=Poppins, mono=JetBrains Mono
- **Weights:** 100, 200, 300, 400, 500, 600, 700, 800, 900
- Headings should carry the style personality; body text should optimize scanability and contrast.

## 4. Spacing & Grid

- **Spacing scale:** 2/4/8/12/16/24/32/48
- Keep vertical rhythm consistent across sections and components.
- Align columns and modules to a predictable grid; avoid ad-hoc offsets.

## 5. Layout & Composition

- Prefer clear content blocks with consistent internal padding.
- Keep hierarchy obvious: headline → support text → primary action.
- Use whitespace to separate concerns before adding borders or shadows.

## 6. Components

- Buttons: primary action uses `#5D4432`; secondary actions stay neutral.
- Inputs: strong focus-visible states, clear labels, and predictable error messaging.
- Cards/sections: use consistent radii, spacing, and elevation strategy across the page.

## 7. Motion & Interaction

- Use subtle transitions that emphasize Primary (#5D4432) as the interaction signal.
- Default to short, purposeful transitions (150–250ms) with stable easing.
- Ensure hover, focus-visible, active, disabled, and loading states are explicit.

## 8. Voice & Brand

- Tone should reflect the visual style: concise, confident, and product-specific.
- Keep microcopy action-oriented and avoid generic filler language.
- Preserve the style identity in headlines while keeping UI labels literal and clear.

## 9. Anti-patterns

- Do not introduce off-palette colors when an existing token can solve the problem.
- Do not flatten hierarchy by using the same type size/weight for all text.
- Do not add decorative effects that reduce readability or accessibility.
- Do not mix unrelated visual metaphors in the same interface.
