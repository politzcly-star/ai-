# Design System Inspired by Neobrutalism

> Category: Bold & Expressive
> 现代粗野主义，大胆边框，鲜艳强调色，暖色表面上的粗犷高对比度布局。

## 1. 视觉主题与氛围

现代粗野主义的新诠释，大胆边框、鲜艳的强调色，在温暖表面上的原始、高对比度布局。

- **视觉风格：** 现代、简洁、高对比度
- **色彩立场：** 主要色、中性色、成功、警告、危险
- **设计意图：** 保持输出可识别于这种风格家族，同时保持可用性和可读性。

## 2. Color

- **Primary:** `#FDC800` — Token from style foundations.
- **Secondary:** `#432DD7` — Token from style foundations.
- **Success:** `#16A34A` — Token from style foundations.
- **Warning:** `#D97706` — Token from style foundations.
- **Danger:** `#DC2626` — Token from style foundations.
- **Surface:** `#FBFBF9` — Token from style foundations.
- **Text:** `#1C293C` — Token from style foundations.
- **Neutral:** `#FBFBF9` — Derived from the surface token for official format compatibility.

- Favor Primary (#FDC800) for CTA emphasis.
- Use Surface (#FBFBF9) for large backgrounds and cards.
- Keep body copy on Text (#1C293C) for legibility.

## 3. Typography

- **Scale:** 13/15/17/21/27/35
- **Families:** primary=Inter, display=Inter, mono=JetBrains Mono
- **Weights:** 100, 200, 300, 400, 500, 600, 700, 800, 900
- Headings should carry the style personality; body text should optimize scanability and contrast.

## 4. Spacing & Grid

- **Spacing scale:** 4/8/12/16/24/32
- Keep vertical rhythm consistent across sections and components.
- Align columns and modules to a predictable grid; avoid ad-hoc offsets.

## 5. Layout & Composition

- Prefer clear content blocks with consistent internal padding.
- Keep hierarchy obvious: headline → support text → primary action.
- Use whitespace to separate concerns before adding borders or shadows.

## 6. Components

- Buttons: primary action uses `#FDC800`; secondary actions stay neutral.
- Inputs: strong focus-visible states, clear labels, and predictable error messaging.
- Cards/sections: use consistent radii, spacing, and elevation strategy across the page.

## 7. Motion & Interaction

- Use subtle transitions that emphasize Primary (#FDC800) as the interaction signal.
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
