# Design System Inspired by Pinterest

> Category: Media & Consumer
> 视觉发现。红色强调，Masonry 网格，图片优先。

## 1. Visual Theme & Atmosphere

Pinterest 的网站是一个温暖、以灵感为导向的画布，将视觉发现视为一种生活方式。设计采用柔和、略带暖意的白色背景，以 Pinterest 红 (`#e60023`) 作为唯一而大胆的品牌强调色。与大多数科技平台的冷色调蓝色不同，Pinterest 的中性色阶有着明显的暖色调——灰色偏向橄榄色/沙色 (`#91918c`、`#62625b`、`#e5e5e0`) 而不是冷调钢灰色，营造出一种温馨、手工感十足的氛围，鼓励用户浏览探索。

字体系统使用 Pin Sans——一种自定义专有字体，包含广泛的回退字体栈（包括日文字体），反映了 Pinterest 的全球覆盖。在展示级字体（70px，字重 600）时，Pin Sans 营造出宏大、吸引人的标题。在较小尺寸时，系统非常紧凑：按钮为 12px，文字说明为 12–14px。CSS 变量命名系统（`--comp-*`、`--sema-*`、`--base-*`）揭示了一个复杂的三层设计令牌架构：组件级、语义级和基础级令牌。

Pinterest 的独特之处在于其慷慨的圆角系统（12px–40px，外加 50% 用于圆形）和暖色调按钮背景。次要按钮（`#e5e5e0`）有着明显的温暖、沙质色调，而非冷灰色。主红色按钮使用 16px 圆角——圆润但不是药丸形状。结合温暖的徽章背景（`hsla(60,20%,98%,.5)`——一种微妙的黄暖色调）和以摄影为主的内容布局，结果是一种感觉手工制作和个性化的设计，而非企业化和冰冷的。

**关键特征：**
- 暖白色画布配橄榄色/沙色调的中性色——温馨而非医疗感
- Pinterest 红 (`#e60023`) 作为唯一大胆的强调色——从不低调，始终自信
- Pin Sans 自定义字体配全球化回退字体栈（包括 CJK）
- 三层令牌架构：`--comp-*` / `--sema-*` / `--base-*`
- 温暖的次要表面：沙灰色 (`#e5e5e0`)，暖色调徽章 (`hsla(60,20%,98%,.5)`)
- 慷慨的圆角：标准 16px，大型容器可达 40px
- 摄影优先的内容——图钉/图片是主要的视觉元素
- 深紫近黑色文字 (`#211922`)——温暖，带有一丝梅子色调

## 2. Color Palette & Roles

### Primary Brand
- **Pinterest Red** (`#e60023`): 主要 CTA，品牌强调色——大胆、自信的红
- **Green 700** (`#103c25`): `--base-color-green-700`，成功/自然强调色
- **Green 700 Hover** (`#0b2819`): `--base-color-hover-green-700`，按下的绿色

### Text
- **Plum Black** (`#211922`): 主要文字——温暖的近黑色，带有梅子底色
- **Black** (`#000000`): 次要文字，按钮文字
- **Olive Gray** (`#62625b`): 次要描述，柔和文字
- **Warm Silver** (`#91918c`): `--comp-button-color-text-transparent-disabled`，禁用文字，输入框边框
- **White** (`#ffffff`): 深色/彩色表面上的文字

### Interactive
- **Focus Blue** (`#435ee5`): `--comp-button-color-border-focus-outer-transparent`，焦点环
- **Performance Purple** (`#6845ab`): `--sema-color-hover-icon-performance-plus`，性能功能
- **Recommendation Purple** (`#7e238b`): `--sema-color-hover-text-recommendation`，AI 推荐
- **Link Blue** (`#2b48d4`): 链接文字颜色
- **Facebook Blue** (`#0866ff`): `--facebook-background-color`，社交登录
- **Pressed Blue** (`#617bff`): `--base-color-pressed-blue-200`，按下状态

### Surface & Border
- **Sand Gray** (`#e5e5e0`): 次要按钮背景——温暖，手工感
- **Warm Light** (`#e0e0d9`): 圆形按钮背景，徽章
- **Warm Wash** (`hsla(60, 20%, 98%, 0.5)`): `--comp-badge-color-background-wash-light`，微妙的暖色调徽章背景
- **Fog** (`#f6f6f3`): 浅色表面（50% 透明度）
- **Border Disabled** (`#c8c8c1`): `--sema-color-border-disabled`，禁用边框
- **Hover Gray** (`#bcbcb3`): `--base-color-hover-grayscale-150`，悬停边框
- **Dark Surface** (`#33332e`): 深色区块背景

### Semantic
- **Error Red** (`#9e0a0a`): 复选框/表单错误状态

## 3. Typography Rules

### Font Family
- **Primary**: `Pin Sans`，回退字体：`-apple-system, system-ui, Segoe UI, Roboto, Oxygen-Sans, Apple Color Emoji, Segoe UI Emoji, Segoe UI Symbol, Ubuntu, Cantarell, Fira Sans, Droid Sans, Helvetica Neue, Helvetica, ヒラギノ角ゴ Pro W3, メイリオ, Meiryo, ＭＳ Ｐゴシック, Arial`

### Hierarchy

| Role | Font | Size | Weight | Line Height | Letter Spacing | Notes |
|------|------|------|--------|-------------|----------------|-------|
| Display Hero | Pin Sans | 70px (4.38rem) | 600 | normal | normal | Maximum impact |
| Section Heading | Pin Sans | 28px (1.75rem) | 700 | normal | -1.2px | Negative tracking |
| Body | Pin Sans | 16px (1.00rem) | 400 | 1.40 | normal | Standard reading |
| Caption Bold | Pin Sans | 14px (0.88rem) | 700 | normal | normal | Strong metadata |
| Caption | Pin Sans | 12px (0.75rem) | 400–500 | 1.50 | normal | Small text, tags |
| Button | Pin Sans | 12px (0.75rem) | 400 | normal | normal | Button labels |

### Principles
- **紧凑的字体比例**：范围从 12px 到 70px，有显著的跳跃——大多数功能文字是 12–16px，创造出密集、应用般的信息层级。
- **温暖的字重分布**：标题 600–700，正文 400–500。没有超细字重——字体始终感觉有实质。
- **标题的负字距**：28px 标题上的 -1.2px 字距创造出温馨、私密的区块标题。
- **单一字体家族**：Pin Sans 处理一切——未检测到次要展示或等宽字体。

## 4. Component Stylings

### Buttons

**Primary Red**
- Background: `#e60023` (Pinterest Red)
- Text: `#000000` (black — unusual choice for contrast on red)
- Padding: 6px 14px
- Radius: 16px (generously rounded, not pill)
- Border: `2px solid rgba(255, 255, 255, 0)` (transparent)
- Focus: semantic border + outline via CSS variables

**Secondary Sand**
- Background: `#e5e5e0` (warm sand gray)
- Text: `#000000`
- Padding: 6px 14px
- Radius: 16px
- Focus: same semantic border system

**Circular Action**
- Background: `#e0e0d9` (warm light)
- Text: `#211922` (plum black)
- Radius: 50% (circle)
- Use: Pin actions, navigation controls

**Ghost / Transparent**
- Background: transparent
- Text: `#000000`
- No border
- Use: Tertiary actions

### Cards & Containers
- Photography-first pin cards with generous radius (12px–20px)
- No traditional box-shadow on most cards
- White or warm fog backgrounds
- 8px white thick border on some image containers

### Inputs
- Email input: white background, `1px solid #91918c` border, 16px radius, 11px 15px padding
- Focus: semantic border + outline system via CSS variables

### Navigation
- Clean header on white or warm background
- Pinterest logo + search bar centered
- Pin Sans 16px for nav links
- Pinterest Red accents for active states

### Image Treatment
- Pin-style masonry grid (signature Pinterest layout)
- Rounded corners: 12px–20px on images
- Photography as primary content — every pin is an image
- Thick white borders (8px) on featured image containers

## 5. Layout Principles

### Spacing System
- Base unit: 8px
- Scale: 4px, 6px, 7px, 8px, 10px, 11px, 12px, 16px, 18px, 20px, 22px, 24px, 32px, 80px, 100px
- Large jumps: 32px → 80px → 100px for section spacing

### Grid & Container
- Masonry grid for pin content (signature layout)
- Centered content sections with generous max-width
- Full-width dark footer
- Search bar as primary navigation element

### Whitespace Philosophy
- **灵感密度**：Masonry 网格紧密排列图钉——内容密度本身就是价值主张。留白存在于区块之间，而非网格内部。
- **上方呼吸，下方密集**：Hero/特色区块有慷慨的内边距；图钉网格则紧凑而沉浸。

### Border Radius Scale
- Standard (12px): Small cards, links
- Button (16px): Buttons, inputs, medium cards
- Comfortable (20px): Feature cards
- Large (28px): Large containers
- Section (32px): Tab elements, large panels
- Hero (40px): Hero containers, large feature blocks
- Circle (50%): Action buttons, tab indicators

## 6. Depth & Elevation

| Level | Treatment | Use |
|-------|-----------|-----|
| Flat (Level 0) | No shadow | Default — pins rely on content, not shadow |
| Subtle (Level 1) | Minimal shadow (from tokens) | Elevated overlays, dropdowns |
| Focus (Accessibility) | `--sema-color-border-focus-outer-default` ring | Focus states |

**Shadow Philosophy**: Pinterest uses minimal shadows. The masonry grid relies on content (photography) to create visual interest rather than elevation effects. Depth comes from the warmth of surface colors and the generous rounding of containers.

## 7. Do's and Don'ts

### Do
- Use warm neutrals (`#e5e5e0`, `#e0e0d9`, `#91918c`) — the warm olive/sand tone is the identity
- Apply Pinterest Red (`#e60023`) only for primary CTAs — it's bold and singular
- Use Pin Sans exclusively — one font for everything
- Apply generous border-radius: 16px for buttons/inputs, 20px+ for cards
- Keep the masonry grid dense — content density is the value
- Use warm badge backgrounds (`hsla(60,20%,98%,.5)`) for subtle warm washes
- Use `#211922` (plum black) for primary text — it's warmer than pure black

### Don't
- Don't use cool gray neutrals — always warm/olive-toned
- Don't use pure black (`#000000`) as primary text — use plum black (`#211922`)
- Don't use pill-shaped buttons — 16px radius is rounded but not pill
- Don't add heavy shadows — Pinterest is flat by design, depth from content
- Don't use small border-radius (<12px) on cards — the generous rounding is core
- Don't introduce additional brand colors — red + warm neutrals is the complete palette
- Don't use thin font weights — Pin Sans at 400 minimum

## 8. Responsive Behavior

### Breakpoints
| Name | Width | Key Changes |
|------|-------|-------------|
| Mobile | <576px | Single column, compact layout |
| Mobile Large | 576–768px | 2-column pin grid |
| Tablet | 768–890px | Expanded grid |
| Desktop Small | 890–1312px | Standard masonry grid |
| Desktop | 1312–1440px | Full layout |
| Large Desktop | 1440–1680px | Expanded grid columns |
| Ultra-wide | >1680px | Maximum grid density |

### Collapsing Strategy
- Pin grid: 5+ columns → 3 → 2 → 1
- Navigation: search bar + icons → simplified mobile nav
- Feature sections: side-by-side → stacked
- Hero: 70px → scales down proportionally
- Footer: dark multi-column → stacked

## 9. Agent Prompt Guide

### Quick Color Reference
- Brand: Pinterest Red (`#e60023`)
- Background: White (`#ffffff`)
- Text: Plum Black (`#211922`)
- Secondary text: Olive Gray (`#62625b`)
- Button surface: Sand Gray (`#e5e5e0`)
- Border: Warm Silver (`#91918c`)
- Focus: Focus Blue (`#435ee5`)

### Example Component Prompts
- "Create a hero: white background. Headline at 70px Pin Sans weight 600, plum black (#211922). Red CTA button (#e60023, 16px radius, 6px 14px padding). Secondary sand button (#e5e5e0, 16px radius)."
- "Design a pin card: white background, 16px radius, no shadow. Photography fills top, 16px Pin Sans weight 400 description below in #62625b."
- "Build a circular action button: #e0e0d9 background, 50% radius, #211922 icon."
- "Create an input field: white background, 1px solid #91918c, 16px radius, 11px 15px padding. Focus: blue outline via semantic tokens."
- "Design the dark footer: #33332e background. Pinterest script logo in white. 12px Pin Sans links in #91918c."

### Iteration Guide
1. Warm neutrals everywhere — olive/sand grays, never cool steel
2. Pinterest Red for CTAs only — bold and singular
3. 16px radius on buttons/inputs, 20px+ on cards — generous but not pill
4. Pin Sans is the only font — compact at 12px for UI, 70px for display
5. Photography carries the design — the UI stays warm and minimal
6. Plum black (#211922) for text — warmer than pure black
