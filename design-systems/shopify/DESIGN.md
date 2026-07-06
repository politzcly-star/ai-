# Design System Inspired by Shopify

> Category: E-Commerce & Retail
> 电商平台。暗色优先电影感，霓虹绿强调，超轻字体。

## 1. Visual Theme & Atmosphere

Shopify.com 是一个暗色优先的数字剧场——一个将其电商平台像电影首映般呈现的网站。整个体验在近乎黑色的表面深渊中展开，带着一丝深海森林绿的耳语（`#02090A`、`#061A1C`、`#102620`），创造出一种夜间氛围，感觉更像是科技主题演讲中的独家产品发布，而非 SaaS 营销页面。这种黑暗不是冰冷或企业化的——它是奢侈体验的温暖、 enveloping 黑暗，就像坐在黑暗礼堂的前排。

排版是无可争议的明星。NeueHaasGrotesk——一种精炼的 Helvetica 后代——以 monument 级的规模出现（96px），配有难以置信的轻盈字重（330-400），创造出感觉像是用光而非墨水雕刻的标题。`ss03` OpenType 特性赋予字母形态独特的字符，将 Shopify 的字体与通用 Helvetica 用法区分开来。在展示层之下，Inter Variable 以精准的手术般精度处理正文，使用同样不寻常的可变字重（420、450、550），这些字重存在于传统字重刻度之间的空间。这种 precision 表明一家对每个细节精益求精的公司。

颜色的使用极为克制。主要强调色是 Shopify 霓虹绿（`#36F4A4`）——一种电薄荷绿，仅出现在焦点环和强调高亮上，像生物发光信号在暗色画布上跳动。柔和的绿色调（Aloe `#C1FBD4`、Pistachio `#D4F9E0`）提供大气感洗色。白色是深色表面上唯一重要的文字颜色，而锌基中性色阶（`#A1A1AA` 到 `#3F3F46`）处理安静信息的层次。结果是一种让商业技术感觉属于科幻未来的设计。

**关键特征：**
- 暗色优先设计，带有深森林色青色底色（非纯黑）
- 超轻展示字体（字重 330），monument 规模（96px），创造空灵存在感
- 霓虹绿 (`#36F4A4`) 作为黑暗中唯一的高能量强调色
- 完整药丸按钮（9999px 圆角）作为主要交互形状
- 多层、多级 box-shadow 创造摄影深度
- 产品截图嵌入暗色 UI 上下文，与周围黑暗匹配
- 锌基中性色阶用于文字层次——在暖色和冷色之间平衡

## 2. Color Palette & Roles

### Primary

- **Shopify White** (`#FFFFFF`): 深色表面上的主要文字，按钮填充，高对比元素
- **Shopify Black** (`#000000`): 正文背景，白色按钮文字，最大对比基础 (--color-shade-100)

### Secondary & Accent

- **Neon Green** (`#36F4A4`): 签名强调色——焦点环、交互高亮、激活状态指示器。电光和生物发光
- **Aloe** (`#C1FBD4`): 柔和绿色洗色用于装饰背景、大气卡片 (--color-aloe-10)
- **Pistachio** (`#D4F9E0`): 最浅绿色调用于微妙表面区分 (--color-pistachio-10)

### Surface & Background

- **Void** (`#000000`): 根页面背景——纯黑以获得最大深度
- **Deep Teal** (`#02090A`): 卡片表面、内容容器——近黑带绿色底色
- **Dark Forest** (`#061A1C`): 区块背景，带有可见绿色特征
- **Forest** (`#102620`): 提升的暗色表面、头部背景——最暖的暗色阴影
- **Dark Card Border** (`#1E2C31`): 暗色表面上的卡片边框，微妙边界定义

### Neutrals & Text (Zinc Scale)

- **Shade-30** (`#D4D4D8`): 最浅中性，黑暗中几乎看不见的边框 (--color-shade-30)
- **Muted Text** (`#A1A1AA`): 次要文字、元数据、描述——安静的声音
- **Shade-50** (`#71717A`): 第三级文字、时间戳、最不重要的信息 (--color-shade-50)
- **Shade-60** (`#52525B`): 禁用文字、装饰中性 (--color-shade-60)
- **Shade-70** (`#3F3F46`): 微妙的分隔线，几乎看不见的 UI 边界 (--color-shade-70)
- **Light Border** (`#E4E4E7`): 浅色表面上的边框（罕见——仅用于浅色模式模态框）

### Semantic & Accent

- **Link Muted** (`#9797A2`): 带下划线装饰的柔和链接文字
- **Link Sage** (`#9DABAD`): 青色色调的柔和链接
- **Link Lavender** (`#BDBDCA`): 较浅的链接变体
- **Link Mint** (`#99B3AD`): 主题区块的绿色调链接变体

### Gradient System

- **Dark Teal Wash**: 从 `#102620` 中心到 `#02090A` 边缘的径向渐变——用于产品展示背后
- **Green Atmospheric**: 英雄区块背后微妙的绿色调环境渐变，在不添加纯色的情况下创造深度
- **Spotlight**: 聚焦明亮区域渐变到黑色——创造主题演讲式演示照明

## 3. Typography Rules

### Font Family

**Display:** NeueHaasGrotesk (精炼的 Helvetica 后代，可变字体)
- Fallbacks: Helvetica, Arial, sans-serif
- OpenType features: `ss03` (stylistic set 3 — distinctive letterform alternates)
- Available weights: 330, 360, 400, 500, 750 (variable)
- Used for all headings, hero text, and large display elements

**Body:** Inter-Variable
- Fallbacks: Helvetica, Arial, sans-serif
- OpenType features: `ss03`
- Available weights: 400, 420, 450, 500, 550 (variable)
- Used for body text, links, buttons, UI elements

**Mono:** ui-monospace
- Fallbacks: SFMono-Regular, Menlo, Monaco, Consolas, Liberation Mono, Courier New
- Used for code snippets, data labels, technical content

### Hierarchy

| Role | Size | Weight | Line Height | Letter Spacing | Notes |
|------|------|--------|-------------|----------------|-------|
| Display XL | 96px | 400 | 1.00 | — | NeueHaasGrotesk, hero headlines, "ss03" |
| Display XL Bold | 90.74px | 750 | 1.00 | 4.54px | NeueHaasGrotesk, emphasis display |
| Display XL Tracked | 96px | 400 | 1.00 | 2.4px | NeueHaasGrotesk, spaced display |
| Display Light | 96px | 330 | 0.96 | — | NeueHaasGrotesk, ethereal display |
| Heading 1 | 70px | 330 | 1.00 | — | NeueHaasGrotesk, section titles |
| Heading 2 | 55px | 330 | 1.16 | — | NeueHaasGrotesk, subsections |
| Heading 3 | 48px | 330 | 1.14 | — | NeueHaasGrotesk, feature titles |
| Heading 4 | 32px | 360 | 1.14 | 0.32px | NeueHaasGrotesk, card headings |
| Heading 5 | 28px | 500 | 1.28 | 0.42px | NeueHaasGrotesk, small headings |
| Heading 6 | 24px | 400 | 1.14 | 0.36px | NeueHaasGrotesk, minor headings |
| Body Large | 20px | 500 | 1.40 | 0.3px | NeueHaasGrotesk / Inter, lead paragraphs |
| Body | 18px | 400 | 1.56 | — | Inter-Variable, standard body |
| Body Medium | 18px | 550 | 1.56 | — | Inter-Variable, emphasized body |
| Body Small | 16px | 400 | 1.50 | — | Inter / NeueHaasGrotesk, compact body |
| Body Small Medium | 16px | 420 | 1.50 | — | Inter-Variable, slightly emphasized |
| Button | 16px | 400 | 1.50 | — | NeueHaasGrotesk, CTA text |
| Nav Link | 18px | 500 | 1.25 | 0.72px | NeueHaasGrotesk, navigation items |
| Caption | 14px | 500 | 1.49 | 0.28px | NeueHaasGrotesk / Inter, metadata |
| Caption Medium | 14px | 550 | 1.49 | 0.28px | Inter-Variable, emphasized caption |
| Overline | 15.36px | 400 | 1.50 | 1.54px | NeueHaasGrotesk, wide-tracked labels |
| Micro | 13px | 500 | 1.50 | -0.13px | Inter, tight-tracked small text |
| Label | 12px | 400 | 1.20 | 0.72px | Inter, uppercase labels |
| Code | 16px | 400 | 1.50 | — | ui-monospace, uppercase, code blocks |
| Code Small | 12px | 400 | 1.33 | — | ui-monospace, uppercase, inline code |

### Principles

Shopify 的排版是可变字体精度的精通课程。展示层几乎专门使用 330-400 的字重——如羽毛般轻盈的文字，看起来像投影光而非墨水印刷般悬浮在暗色背景上方。这与大多数 SaaS 网站采用的大胆、厚重方法相反：当其他人高声呼喊时，Shopify 以规模低语。96px 标题在 330 字重时创造出巨大尺寸和精致笔划的矛盾，感觉既 monument 又脆弱。`ss03` OpenType 特性激活一个样式集，为特定字符（可能是 'a'、'g' 和某些数字）提供更精炼的外观，将 Shopify 的排版与标准 Helvetica Neue 用法区分开来。Inter Variable 以手术般精度处理正文层，使用存在于传统刻度之间的 420 和 550 等字重——每段文字都有它正好需要的视觉字重。

## 4. Component Stylings

### Buttons

**Primary (White Fill)**
- Background: White (`#FFFFFF`)
- Text: Black (`#000000`)
- Border: 2px solid transparent
- Border radius: full pill (9999px)
- Padding: 12px 26px 12px 16px (asymmetric — more right padding for visual balance)
- Hover: slight opacity reduction or background shift
- Focus: 2px `#36F4A4` (Neon Green) outline ring
- Transition: all 200ms ease

**Secondary (Ghost/Outlined)**
- Background: transparent
- Text: White (`#FFFFFF`)
- Border: 2px solid White (`#FFFFFF`)
- Border radius: full pill (9999px)
- Padding: 12px 26px 12px 16px
- Hover: fills to white bg with black text
- Focus: 2px `#36F4A4` outline

**Badge/Tag (Neutral Filled)**
- Background: `rgba(255, 255, 255, 0.2)` (frosted glass)
- Text: White (`#FFFFFF`)
- Border: none
- Border radius: subtly rounded (4px)
- Padding: 12px 16px
- Font: 16px regular

### Cards & Containers

- Background: Deep Teal (`#02090A`) on dark pages
- Border: 1px solid `#1E2C31` (Dark Card Border) — barely visible boundary
- Border radius: 8px for standard cards, 12px for featured cards, 20px 20px 0 0 for top-rounded cards
- Shadow: Multi-layered system:
  - Resting: `rgba(0,0,0,0.1) 0px 0px 0px 1px, rgba(0,0,0,0.1) 0px 2px 2px, rgba(0,0,0,0.1) 0px 4px 4px, rgba(0,0,0,0.1) 0px 8px 8px` + `rgba(255,255,255,0.03) 0px 1px 0px inset`
  - The inset white highlight creates a subtle top-edge glow
- Hover: shadow expands, card may slightly brighten
- Transition: box-shadow 300ms ease, transform 200ms ease

### Inputs & Forms

- Background: transparent or Dark Forest (`#061A1C`)
- Text: White (`#FFFFFF`)
- Border: 1px solid `#3F3F46` (Shade-70)
- Border radius: 8px
- Padding: 12px 16px
- Focus: 2px solid `#36F4A4` (Neon Green focus ring)
- Placeholder: Shade-50 (`#71717A`)
- Transition: border-color 200ms ease

### Navigation

- Background: transparent (overlaid on dark hero), becomes Forest (`#102620`) on scroll
- Height: ~64px
- Left: Shopify wordmark logo (SVG, white on dark)
- Center/Right: nav links in 18px/500 NeueHaasGrotesk, white, letter-spacing 0.72px
- CTA: White pill button "Start for free" (right)
- Secondary CTA: Ghost button with white border
- Hover: links shift to Muted Text (`#A1A1AA`) or gain underline
- Mobile: hamburger menu, full-screen dark overlay
- Transition: background 300ms ease on scroll

### Image Treatment

- Product screenshots: embedded in dark UI contexts, matching the surrounding darkness
- Admin interface previews: shown on dark backgrounds with subtle card borders
- Aspect ratios: varied — hero images are wide (16:9-ish), feature shots are flexible
- All images sit flush within dark containers — no bright borders or frames
- Lazy loading with dark placeholder surfaces

### Trust Indicators

- Statistics displayed prominently: "15+" (years), "150M+" (buyers)
- Numbers at display scale in NeueHaasGrotesk
- Partner/developer ecosystem callout sections
- Dark-themed testimonials integrated into the page flow

## 5. Layout Principles

### Spacing System

Base unit: 8px

| Token | Value | Use |
|-------|-------|-----|
| space-1 | 4px | Tight inline gaps |
| space-2 | 8px | Base unit, icon gaps |
| space-3 | 12px | Card padding, tight margins |
| space-4 | 16px | Standard element padding |
| space-5 | 24px | Card gaps, section padding |
| space-6 | 28px | Medium section spacing |
| space-7 | 32px | Section breaks |
| space-8 | 36px | Large padding |
| space-9 | 40px | Major section padding |
| space-10 | 64px | Hero section padding, large gaps |

### Grid & Container

- Max container width: ~1280px (centered)
- Hero: full-width, edge-to-edge dark background with centered text
- Feature sections: 2-column layouts with text and product screenshots
- Stats sections: horizontal layout with large numbers
- Horizontal padding: 64px desktop, 32px tablet, 16px mobile
- Grid gap: 24-32px between major content blocks

### Whitespace Philosophy

Shopify 的留白策略是戏剧性的。区块之间由大片暗色空间分隔——80px 到 120px 的纯黑呼吸空间——创造出主题演讲式滚动节奏，而非网页节奏。每个内容块都是主题演讲式滚动中的独立"幻灯片"。在区块内部，间距更紧密、更精细，在广阔虚空旁创造聚焦密度。宏观层面的空旷与微观层面的精确之间的对比赋予网站电影般的节奏感。

### Border Radius Scale

| Value | Context |
|-------|---------|
| 4px | Tags, badges, micro-elements |
| 8px | Standard cards, inputs, video containers |
| 12px | Featured cards, image containers, buttons (non-pill) |
| 20px | Top-rounded cards (20px 20px 0 0), modal headers |
| 340px | Large rounded decorative elements |
| 9999px | Pill buttons, pill badges, nav elements |

## 6. Depth & Elevation

| Level | Treatment | Use |
|-------|-----------|-----|
| Base | No shadow, dark surface | Default page background |
| Subtle | `rgba(0,0,0,0.1) 0px 0px 0px 1px` + inset white glow | Resting cards |
| Medium | Multi-layer: 1px ring + 2px + 4px + 8px shadow stack | Elevated cards, featured sections |
| High | `rgba(0,0,0,0.25) 0px 25px 50px -12px` | Modals, dropdowns, overlays |
| Focus | `0px 0px 0px 2px #36F4A4` | Keyboard focus ring (Neon Green) |

Shopify 的 shadow 系统异常复杂。与单值阴影不同，卡片采用堆叠、多层方法：1px 环用于边界定义，2px/4px/8px 渐进模糊用于自然光衰减，以及精致的内嵌白色高光（`rgba(255,255,255,0.03)`）模拟顶灯玻璃表面。在暗色背景上，阴影从已暗的表面变暗，因此阴影更多作为"环境遮蔽"而非传统提升——卡片似乎稍微沉入表面而非浮于其上。

### Decorative Depth

- **Dark teal gradients**: Hero 区块和产品展示背后的环境径向洗色
- **Spotlight effects**: 明亮中心区域渐变到黑色，创造主题演讲式戏剧照明
- **Edge glow**: 通过内嵌 box-shadow 在暗色卡片上创建微妙的高光边缘
- **Green atmospheric halos**: 背景渐变中的微弱绿色调，回声品牌强调色

## 7. Do's and Don'ts

### Do

- Use the dark teal-black surface hierarchy (Void → Deep Teal → Dark Forest → Forest) for depth
- Keep display typography at weight 330-400 — the ethereal lightness is the design's signature
- Use Neon Green (`#36F4A4`) exclusively for focus states and critical accent highlights
- Apply 9999px radius to all primary CTA buttons — the full pill is non-negotiable
- Use the multi-layered shadow system for card elevation — single shadows look flat
- Maintain the `ss03` OpenType feature across all text — it's part of the typographic identity
- Use Inter Variable for body text and NeueHaasGrotesk for headings — never mix their roles
- Create theatrical spacing between sections (80px+) for cinematic pacing

### Don't

- Don't use pure black (#000000) for text on dark backgrounds — use white (#FFFFFF) only
- Don't introduce warm colors (orange, red, yellow) — the palette is strictly cool (greens, teals, neutrals)
- Don't use font weights above 500 for NeueHaasGrotesk body text — heavy weights break the ethereal feel
- Don't apply green accents to large surfaces — Neon Green is for small, precise highlights only
- Don't use sharp corners (0px radius) on interactive elements — everything rounds
- Don't add bright backgrounds — the dark theme is fundamental, not optional
- Don't use single-layer box shadows — the stacked approach is the system
- Don't set line-height above 1.56 for body text — Shopify's text is relatively compact
- Don't mix NeueHaasGrotesk and Inter at the same size/role — their weight scales differ
- Don't use letter-spacing below 0 for headings — Shopify headings track neutral or positive

## 8. Responsive Behavior

### Breakpoints

| Name | Width | Key Changes |
|------|-------|-------------|
| Mobile | <640px | Single column, hamburger nav, display text scales to 48px, 16px padding |
| Tablet | 640-1024px | 2-column grids begin, display text at 70px, 32px padding |
| Desktop | 1024-1440px | Full layout, expanded nav, 96px display, 64px padding |
| Large Desktop | >1440px | Max-width container centered, increased section spacing |

### Touch Targets

- Minimum touch target: 44x44px (WCAG AAA)
- Pill buttons: 48px height minimum with generous horizontal padding
- Nav links: 44px touch area
- Card surfaces: full card is tappable where linked

### Collapsing Strategy

- **Navigation**: Full horizontal links → hamburger menu below 1024px; logo and CTA button remain visible
- **Hero section**: 96px display → 70px at tablet → 48px on mobile; maintains single-column center alignment
- **Feature sections**: 2-column text+image → stacked single column below 768px
- **Stats**: Horizontal row → stacked vertical on mobile
- **Section padding**: 64px → 40px → 24px → 16px as viewport narrows
- **Cards**: Grid → stack, maintaining full-width on mobile

### Image Behavior

- Product screenshots: responsive within dark containers, maintain aspect ratio
- Hero images: full-width on all breakpoints, lazy loaded with dark placeholders
- Admin UI previews: scale proportionally, may crop on mobile
- All images use CDN (`cdn.shopify.com`) with responsive srcset

## 9. Agent Prompt Guide

### Quick Color Reference

- Primary CTA: Shopify White (`#FFFFFF`)
- Page background: Void Black (`#000000`)
- Card surface: Deep Teal (`#02090A`)
- Section bg: Dark Forest (`#061A1C`)
- Elevated bg: Forest (`#102620`)
- Accent: Neon Green (`#36F4A4`)
- Body text: White (`#FFFFFF`)
- Muted text: Muted (`#A1A1AA`)
- Border dark: Dark Card Border (`#1E2C31`)

### Example Component Prompts

- "Create a hero section on true black (#000000) background with a 96px/330 NeueHaasGrotesk headline in white, a 20px/500 subtitle in #A1A1AA, and two pill buttons: white filled (9999px radius) and ghost with 2px white border"
- "Design a feature card on Deep Teal (#02090A) with 1px #1E2C31 border, 12px radius, multi-layer shadow (1px ring + 2px/4px/8px blur at 10% black), containing a 32px/360 white heading and 18px/400 #A1A1AA body text"
- "Build a stats section on Dark Forest (#061A1C) with 96px/750 white numbers (NeueHaasGrotesk), 16px/400 #A1A1AA descriptive labels, and generous 64px spacing between stat blocks"
- "Create a sticky nav with transparent background (becomes #102620 on scroll), white Shopify logo left, 18px/500 white nav links with 0.72px letter-spacing, and a white pill 'Start for free' button right"
- "Design a tag/badge with rgba(255,255,255,0.2) frosted glass background, 4px radius, 12px 16px padding, white 16px text — floating over a dark card surface"

### Iteration Guide

When refining existing screens generated with this design system:
1. Focus on ONE component at a time
2. Reference specific color names and hex codes from this document
3. Remember: this is a DARK-FIRST design — light surfaces are the exception, not the rule
4. Display text should always feel feather-light (weight 330-400) — if it looks heavy, reduce the weight
5. Neon Green (#36F4A4) is precious — use sparingly for focus and accent only
6. The dark surface hierarchy (black → deep teal → dark forest → forest) creates subtle depth
7. Shadows are multi-layered — a single `box-shadow` value won't capture the Shopify card feel
8. `ss03` OpenType feature must be active on all text for typographic consistency
