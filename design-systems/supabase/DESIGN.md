# Design System Inspired by Supabase

> Category: Backend & Data
> 开源 Firebase 替代。暗色翡翠主题，代码优先。

## 1. Visual Theme & Atmosphere

Supabase的网站是一个深色模式原生的开发者平台，散发着高级代码编辑器的美学——深邃的黑色背景（`#0f0f0f`、`#171717`），配以翡翠绿强调色（`#3ecf8e`、`#00c573`），呼应品牌的开源、PostgreSQL绿色身份。设计系统感觉像是诞生于终端窗口，然后演变成复杂的营销界面，而没有失去其开发者灵魂。

排版建立在"Circular"之上——一种带有圆润字端的几何无衬线体，柔和了技术边缘。在72px、1.00行高的情况下，英雄文字被压缩到绝对最小的垂直空间，创造出密集、有力的陈述，不浪费任何空间。等宽伴侣（Source Code Pro）谨慎地用于大写技术标签，配合1.2px字间距，创造出连接营销网站与产品体验的"开发者控制台"标记。

使Supabase独特的是其复杂的基于HSL的颜色令牌系统。Supabase使用HSL配合几乎每种颜色的alpha通道（`--colors-crimson4`、`--colors-purple5`、`--colors-slateA12`），实现了一个细致的分层系统，颜色通过透明度相互作用。这创造了一种通过半透明实现的深度——`rgba(46, 46, 46)`的边框、部分透明度的`rgba(41, 41, 41, 0.84)`表面和强调色都与深色背景混合，从最少的颜色成分创造丰富、有维度的调色板。

绿色强调色（`#3ecf8e`）有选择性地出现——在Supabase标志中、在链接颜色（`#00c573`）中、在边框高光（`rgba(62, 207, 142, 0.3)`）中——总是作为"这是Supabase"的信号，而不是装饰元素。药丸形按钮（9999px圆角）用于主要CTA，与标准6px圆角的次要元素形成对比，创造出清晰的视觉重要性层次。

**核心特征：**
- 深色模式原生：近黑色背景（`#0f0f0f`、`#171717`）——从不是纯黑
- 翡翠绿品牌强调色（`#3ecf8e`、`#00c573`）谨慎用作身份标记
- Circular字体——带有圆润字端的几何无衬线体
- Source Code Pro用于大写技术标签（1.2px字间距）
- 基于HSL的颜色令牌系统，配合alpha通道实现半透明分层
- 药丸按钮（9999px）用于主要CTA，6px圆角用于次要
- 从`#171717`到`#898989`再到`#fafafa`的中性灰度
- 使用深灰色（`#2e2e2e`、`#363636`、`#393939`）的边框系统
- 最小阴影——通过边框对比和透明度实现深度
- Radix颜色原语（深红、紫罗兰、紫水晶、靛蓝、黄、番茄、橙、板岩）

## 2. Color Palette & Roles

### Brand
- **Supabase Green** (`#3ecf8e`): 主要品牌色、标志、强调边框
- **Green Link** (`#00c573`): 链接和操作的交互绿色
- **Green Border** (`rgba(62, 207, 142, 0.3)`): 微妙的绿色边框强调

### Neutral Scale (Dark Mode)
- **Near Black** (`#0f0f0f`): 主要按钮背景、最深的表面
- **Dark** (`#171717`): 页面背景、主要画布
- **Dark Border** (`#242424`): 水平线、区域分隔线
- **Border Dark** (`#2e2e2e`): 卡片边框、标签边框
- **Mid Border** (`#363636`): 按钮边框、分隔线
- **Border Light** (`#393939`): 次要边框
- **Charcoal** (`#434343`): 三级边框、深色强调
- **Dark Gray** (`#4d4d4d`): 重次要文字
- **Mid Gray** (`#898989`): 淡化文字、链接颜色
- **Light Gray** (`#b4b4b4`): 次要链接文字
- **Near White** (`#efefef`): 浅色边框、微妙表面
- **Off White** (`#fafafa`): 主要文字、按钮文字

### Radix Color Tokens (HSL-based)
- **Slate Scale**: `--colors-slate5` through `--colors-slateA12` — 中性递进
- **Purple**: `--colors-purple4`、`--colors-purple5`、`--colors-purpleA7` — 强调光谱
- **Violet**: `--colors-violet10` (`hsl(251, 63.2%, 63.2%)`) — 生动强调
- **Crimson**: `--colors-crimson4`、`--colors-crimsonA9` — 暖色强调/警告
- **Indigo**: `--colors-indigoA2` — 微妙的蓝色清洗
- **Yellow**: `--colors-yellowA7` — 注意/警告
- **Tomato**: `--colors-tomatoA4` — 错误强调
- **Orange**: `--colors-orange6` — 暖色强调

### Surface & Overlay
- **Glass Dark** (`rgba(41, 41, 41, 0.84)`): 半透明深色叠加
- **Slate Alpha** (`hsla(210, 87.8%, 16.1%, 0.031)`): 超微妙蓝色清洗
- **Fixed Scale Alpha** (`hsla(200, 90.3%, 93.4%, 0.109)`): 浅色霜冻叠加

### Shadows
- Supabase在其深色主题中**几乎不使用阴影**。深度通过边框对比和表面颜色差异创造，而不是盒阴影。焦点状态使用`rgba(0, 0, 0, 0.1) 0px 4px 12px`——最小化、功能性。

## 3. Typography Rules

### Font Families
- **Primary**: `Circular`，回退字体：`custom-font, Helvetica Neue, Helvetica, Arial`
- **Monospace**: `Source Code Pro`，回退字体：`Office Code Pro, Menlo`

### Hierarchy

| Role | Font | Size | Weight | Line Height | Letter Spacing | Notes |
|------|------|------|--------|-------------|----------------|-------|
| Display Hero | Circular | 72px (4.50rem) | 400 | 1.00 (tight) | normal | Maximum density, zero waste |
| Section Heading | Circular | 36px (2.25rem) | 400 | 1.25 (tight) | normal | Feature section titles |
| Card Title | Circular | 24px (1.50rem) | 400 | 1.33 | -0.16px | Slight negative tracking |
| Sub-heading | Circular | 18px (1.13rem) | 400 | 1.56 | normal | Secondary headings |
| Body | Circular | 16px (1.00rem) | 400 | 1.50 | normal | Standard body text |
| Nav Link | Circular | 14px (0.88rem) | 500 | 1.00–1.43 | normal | Navigation items |
| Button | Circular | 14px (0.88rem) | 500 | 1.14 (tight) | normal | Button labels |
| Caption | Circular | 14px (0.88rem) | 400–500 | 1.43 | normal | Metadata, tags |
| Small | Circular | 12px (0.75rem) | 400 | 1.33 | normal | Fine print, footer links |
| Code Label | Source Code Pro | 12px (0.75rem) | 400 | 1.33 | 1.2px | `text-transform: uppercase` |

### Principles
- **Weight restraint**: 几乎所有文字都使用400字重（常规/图书）。500字重仅出现在导航链接和按钮标签中。检测到的系统中没有粗体（700）——层次通过大小而非字重创造。
- **1.00 hero line-height**: 英雄文字被压缩到绝对零行距。这是定义性的排版姿态——感觉像终端命令的文字：密集、高效、没有浪费的垂直空间。
- **Negative tracking on cards**: 卡片标题使用-0.16px字间距，微妙的收紧使它们与正文区分开来，而不会太明显。
- **Monospace as ritual**: 配合1.2px字间距的大写Source Code Pro是"开发者控制台"的声音——谨慎用于连接产品体验的技术标签。
- **Geometric personality**: Circular的圆润字端在可能冰冷的技朩界面中创造温暖。这个字体是人性化元素。

## 4. Component Stylings

### Buttons

**Primary Pill (Dark)**
- Background: `#0f0f0f`
- Text: `#fafafa`
- Padding: 8px 32px
- Radius: 9999px (full pill)
- Border: `1px solid #fafafa` (white border on dark)
- Focus shadow: `rgba(0, 0, 0, 0.1) 0px 4px 12px`
- Use: Primary CTA ("Start your project")

**Secondary Pill (Dark, Muted)**
- Background: `#0f0f0f`
- Text: `#fafafa`
- Padding: 8px 32px
- Radius: 9999px
- Border: `1px solid #2e2e2e` (dark border)
- Opacity: 0.8
- Use: Secondary CTA alongside primary

**Ghost Button**
- Background: transparent
- Text: `#fafafa`
- Padding: 8px
- Radius: 6px
- Border: `1px solid transparent`
- Use: Tertiary actions, icon buttons

### Cards & Containers
- Background: dark surfaces (`#171717` or slightly lighter)
- Border: `1px solid #2e2e2e` or `#363636`
- Radius: 8px–16px
- No visible shadows — borders define edges
- Internal padding: 16px–24px

### Tabs
- Border: `1px solid #2e2e2e`
- Radius: 9999px (pill tabs)
- Active: green accent or lighter surface
- Inactive: dark, muted

### Links
- **Green**: `#00c573` — Supabase-branded links
- **Primary Light**: `#fafafa` — standard links on dark
- **Secondary**: `#b4b4b4` — muted links
- **Muted**: `#898989` — tertiary links, footer

### Navigation
- Dark background matching page (`#171717`)
- Supabase logo with green icon
- Circular 14px weight 500 for nav links
- Clean horizontal layout with product dropdown
- Green "Start your project" CTA pill button
- Sticky header behavior

## 5. Layout Principles

### Spacing System
- Base unit: 8px
- Scale: 1px, 4px, 6px, 8px, 12px, 16px, 20px, 24px, 32px, 40px, 48px, 90px, 96px, 128px
- Notable large jumps: 48px → 90px → 96px → 128px for major section spacing

### Grid & Container
- Centered content with generous max-width
- Full-width dark sections with constrained inner content
- Feature grids: icon-based grids with consistent card sizes
- Logo grids for "Trusted by" sections
- Footer: multi-column on dark background

### Breakpoints
| Name | Width | Key Changes |
|------|-------|-------------|
| Mobile | <600px | Single column, stacked layout |
| Desktop | >600px | Multi-column grids, expanded layout |

*注：Supabase使用一个特别简洁的断点系统——主要是单一的600px断点，表明移动优先配合渐进增强的方法。*

### Whitespace Philosophy
- **Dramatic section spacing**: 主要区块之间90px–128px的间距创造了电影般的节奏——每个区块都是深空中自己的场景。
- **Dense content blocks**: 在区块内部，间距紧密（16px–24px），创造集中的信息集群。
- **Border-defined space**: Supabase不是用留白+阴影来分隔，而是使用深色背景上的细边框——通过线条而非间隙来分隔。

### Border Radius Scale
- Standard (6px): Ghost buttons, small elements
- Comfortable (8px): Cards, containers
- Medium (11px–12px): Mid-size panels
- Large (16px): Feature cards, major containers
- Pill (9999px): Primary buttons, tab indicators

## 6. Depth & Elevation

| Level | Treatment | Use |
|-------|-----------|-----|
| Flat (Level 0) | No shadow, border `#2e2e2e` | Default state, most surfaces |
| Subtle Border (Level 1) | Border `#363636` or `#393939` | Interactive elements, hover |
| Focus (Level 2) | `rgba(0, 0, 0, 0.1) 0px 4px 12px` | Focus states only |
| Green Accent (Level 3) | Border `rgba(62, 207, 142, 0.3)` | Brand-highlighted elements |

**Shadow Philosophy**: Supabase有意避免阴影。在深色模式原生的设计中，阴影几乎不可见，没有用途。深度通过复杂的边框层次来传达——从`#242424`（几乎不可见）通过`#2e2e2e`（标准）到`#393939`（突出）。绿色强调边框（`rgba(62, 207, 142, 0.3)`）在30%透明度下是"提升"状态——品牌色本身成为深度信号。

## 7. Do's and Don'ts

### Do
- Use near-black backgrounds (`#0f0f0f`, `#171717`) — depth comes from the gray border hierarchy
- Apply Supabase green (`#3ecf8e`, `#00c573`) sparingly — it's an identity marker, not a decoration
- Use Circular at weight 400 for nearly everything — 500 only for buttons and nav
- Set hero text to 1.00 line-height — the zero-leading is the typographic signature
- Create depth through border color differences (`#242424` → `#2e2e2e` → `#363636`)
- Use pill shape (9999px) exclusively for primary CTAs and tabs
- Employ HSL-based colors with alpha for translucent layering effects
- Use Source Code Pro uppercase labels for developer-context markers

### Don't
- Don't add box-shadows — they're invisible on dark backgrounds and break the border-defined depth system
- Don't use bold (700) text weight — the system uses 400 and 500 only
- Don't apply green to backgrounds or large surfaces — it's for borders, links, and small accents
- Don't use warm colors (crimson, orange) as primary design elements — they exist as semantic tokens for states
- Don't increase hero line-height above 1.00 — the density is intentional
- Don't use large border radius (16px+) on buttons — pills (9999px) or standard (6px), nothing in between
- Don't lighten the background above `#171717` for primary surfaces — the darkness is structural
- Don't forget the translucent borders — `rgba` border colors are the layering mechanism

## 8. Responsive Behavior

### Breakpoints
| Name | Width | Key Changes |
|------|-------|-------------|
| Mobile | <600px | Single column, stacked features, condensed nav |
| Desktop | >600px | Multi-column grids, full nav, expanded sections |

### Collapsing Strategy
- Hero: 72px → scales down proportionally
- Feature grids: multi-column → single column stacked
- Logo row: horizontal → wrapped grid
- Navigation: full → hamburger
- Section spacing: 90–128px → 48–64px
- Buttons: inline → full-width stacked

## 9. Agent Prompt Guide

### Quick Color Reference
- Background: `#0f0f0f` (button), `#171717` (page)
- Text: `#fafafa` (primary), `#b4b4b4` (secondary), `#898989` (muted)
- Brand green: `#3ecf8e` (brand), `#00c573` (links)
- Borders: `#242424` (subtle), `#2e2e2e` (standard), `#363636` (prominent)
- Green border: `rgba(62, 207, 142, 0.3)` (accent)

### Example Component Prompts
- "Create a hero section on #171717 background. Headline at 72px Circular weight 400, line-height 1.00, #fafafa text. Sub-text at 16px Circular weight 400, line-height 1.50, #b4b4b4. Pill CTA button (#0f0f0f bg, #fafafa text, 9999px radius, 8px 32px padding, 1px solid #fafafa border)."
- "Design a feature card: #171717 background, 1px solid #2e2e2e border, 16px radius. Title at 24px Circular weight 400, letter-spacing -0.16px. Body at 14px weight 400, #898989 text."
- "Build navigation bar: #171717 background. Circular 14px weight 500 for links, #fafafa text. Supabase logo with green icon left-aligned. Green pill CTA 'Start your project' right-aligned."
- "Create a technical label: Source Code Pro 12px, uppercase, letter-spacing 1.2px, #898989 text."
- "Design a framework logo grid: 6-column layout on dark, grayscale logos at 60% opacity, 1px solid #2e2e2e border between sections."

### Iteration Guide
1. Start with #171717 background — everything is dark-mode-native
2. Green is the brand identity marker — use it for links, logo, and accent borders only
3. Depth comes from borders (#242424 → #2e2e2e → #363636), not shadows
4. Weight 400 is the default for everything — 500 only for interactive elements
5. Hero line-height of 1.00 is the signature typographic move
6. Pill (9999px) for primary actions, 6px for secondary, 8-16px for cards
7. HSL with alpha channels creates the sophisticated translucent layering
