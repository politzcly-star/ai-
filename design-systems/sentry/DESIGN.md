# Design System Inspired by Sentry

> Category: Backend & Data
> 错误监控。暗色仪表盘，数据密集，粉紫强调。

## 1. Visual Theme & Atmosphere

Sentry的网站是一个深色模式优先的开发者工具界面，说着代码编辑器和终端窗口的语言。整个美学扎根于深邃的紫黑色背景（`#1f1633`、`#150f23`），唤起Sentry为之而生的深夜调试会话。在这种墨色画布上，精心策划的紫色、粉色和独特的青柠绿强调色（`#c2ef4e`）创造了一个同时感觉技朩性和充满活力的视觉系统。

排版配对是经过深思熟虑的："Dammit Sans"以英雄规模出现（88px，700字重），作为一种具有个性和态度的展示字体，匹配Sentry不敬的品牌声音（"代码会坏。快点修好。"），而Rubik作为整个功能文字的工作字体——标题、正文、按钮、说明和导航。Monaco为代码片段和技术内容提供等宽层，完成了开发者工具三位一体。

使Sentry独特的是其拥抱"深色IDE"美学而不感觉冰冷或单调。温暖的紫色调取代了开发者工具中典型的冷灰色，大胆的插图元素（3D角色、彩色产品截图）在深色画布上点缀。按钮系统使用标志性的柔和紫色（`#79628c`）配合内嵌阴影，创造了一种触感的、几乎物理的质感——按钮感觉可以被按入表面。

**核心特征：**
- 深紫黑色背景（`#1f1633`、`#150f23`）——从不是纯黑
- 暖紫色强调光谱：从深色（`#362d59`）到中间（`#79628c`、`#6a5fc1`）到生动（`#422082`）
- 青柠绿强调色（`#c2ef4e`）用于高可见性CTA和高光
- 粉色/珊瑚强调色（`#ffb287`、`#fa7faa`）用于焦点状态和次要高光
- "Dammit Sans"展示字体用于英雄规模品牌个性
- Rubik作为主要UI字体，配合大写字间距标签
- Monaco等宽字体用于代码元素
- 按钮上的内嵌阴影创造触觉深度
- 毛玻璃效果配合`blur(18px) saturate(180%)`

## 2. Color Palette & Roles

### Primary Brand
- **Deep Purple** (`#1f1633`): 主要背景，品牌的定义色
- **Darker Purple** (`#150f23`): 更深的区块、页脚、次要背景
- **Border Purple** (`#362d59`): 边框、分隔线、微妙的结构线条

### Accent Colors
- **Sentry Purple** (`#6a5fc1`): 主要交互色——链接、悬停状态、聚焦环
- **Muted Purple** (`#79628c`): 按钮背景、次要交互元素
- **Deep Violet** (`#422082`): 下拉选择、激活状态、高强调表面
- **Lime Green** (`#c2ef4e`): 高可见性强调、特殊链接、徽章高光
- **Coral** (`#ffb287`): 焦点状态背景、暖色强调
- **Pink** (`#fa7faa`): 焦点轮廓、装饰强调

### Text Colors
- **Pure White** (`#ffffff`): 深色背景上的主要文字
- **Light Gray** (`#e5e7eb`): 次要文字、淡化内容
- **Code Yellow** (`#dcdcaa`): 语法高亮、代码标记

### Surface & Overlay
- **Glass White** (`rgba(255, 255, 255, 0.18)`): 毛玻璃按钮背景
- **Glass Dark** (`rgba(54, 22, 107, 0.14)`): 玻璃元素悬停叠加
- **Input White** (`#ffffff`): 表单输入背景（浅色上下文）
- **Input Border** (`#cfcfdb`): 表单字段边框

### Shadows
- **Ambient Glow** (`rgba(22, 15, 36, 0.9) 0px 4px 4px 9px`): 深紫色环境阴影
- **Button Hover** (`rgba(0, 0, 0, 0.18) 0px 0.5rem 1.5rem`): 提升悬停状态
- **Card Shadow** (`rgba(0, 0, 0, 0.1) 0px 10px 15px -3px`): 标准卡片提升
- **Inset Button** (`rgba(0, 0, 0, 0.1) 0px 1px 3px 0px inset`): 触觉按下效果

## 3. Typography Rules

### Font Families
- **Display**: `Dammit Sans` — 英雄标题的品牌个性字体
- **Primary UI**: `Rubik`，回退字体：`-apple-system, system-ui, Segoe UI, Helvetica, Arial`
- **Monospace**: `Monaco`，回退字体：`Menlo, Ubuntu Mono`

### Hierarchy

| Role | Font | Size | Weight | Line Height | Letter Spacing | Notes |
|------|------|------|--------|-------------|----------------|-------|
| Display Hero | Dammit Sans | 88px (5.50rem) | 700 | 1.20 (tight) | normal | Maximum impact, brand voice |
| Display Secondary | Dammit Sans | 60px (3.75rem) | 500 | 1.10 (tight) | normal | Secondary hero text |
| Section Heading | Rubik | 30px (1.88rem) | 400 | 1.20 (tight) | normal | Major section titles |
| Sub-heading | Rubik | 27px (1.69rem) | 500 | 1.25 (tight) | normal | Feature section headers |
| Card Title | Rubik | 24px (1.50rem) | 500 | 1.25 (tight) | normal | Card and block headings |
| Feature Title | Rubik | 20px (1.25rem) | 600 | 1.25 (tight) | normal | Emphasized feature names |
| Body | Rubik | 16px (1.00rem) | 400 | 1.50 | normal | Standard body text |
| Body Emphasis | Rubik | 16px (1.00rem) | 500–600 | 1.50 | normal | Bold body, nav items |
| Nav Label | Rubik | 15px (0.94rem) | 500 | 1.40 | normal | Navigation links |
| Uppercase Label | Rubik | 15px (0.94rem) | 500 | 1.25 (tight) | normal | `text-transform: uppercase` |
| Button Text | Rubik | 14px (0.88rem) | 500–700 | 1.14–1.29 (tight) | 0.2px | `text-transform: uppercase` |
| Caption | Rubik | 14px (0.88rem) | 500–700 | 1.00–1.43 | 0.2px | Often uppercase |
| Small Caption | Rubik | 12px (0.75rem) | 600 | 2.00 (relaxed) | normal | Subtle annotations |
| Micro Label | Rubik | 10px (0.63rem) | 600 | 1.80 (relaxed) | 0.25px | `text-transform: uppercase` |
| Code | Monaco | 16px (1.00rem) | 400–700 | 1.50 | normal | Code blocks, technical text |

### Principles
- **Dual personality**: Dammit Sans在展示规模带来不敬的品牌特色；Rubik为所有功能性内容提供干净的专业性。
- **Uppercase as system**: 按钮、说明、标签和小字都使用`text-transform: uppercase`配合微妙的字间距（0.2px–0.25px），在整个系统中创造系统的"技术标签"模式。
- **Weight stratification**: Rubik使用400（正文）、500（强调/导航）、600（标题/强）、700（按钮/CTA）——一个干净的四层字重系统。
- **Tight headings, relaxed body**: 所有标题使用1.10–1.25行高；正文使用1.50；小说明扩展到2.00以确保小尺寸的可读性。

## 4. Component Stylings

### Buttons

**Primary Muted Purple**
- Background: `#79628c` (rgb(121, 98, 140))
- Text: `#ffffff`, uppercase, 14px, weight 500–700, letter-spacing 0.2px
- Border: `1px solid #584674`
- Radius: 13px
- Shadow: `rgba(0, 0, 0, 0.1) 0px 1px 3px 0px inset` (tactile inset)
- Hover: elevated shadow `rgba(0, 0, 0, 0.18) 0px 0.5rem 1.5rem`

**Glass White**
- Background: `rgba(255, 255, 255, 0.18)` (frosted glass)
- Text: `#ffffff`
- Padding: 8px
- Radius: 12px (left-aligned variant: `12px 0px 0px 12px`)
- Shadow: `rgba(0, 0, 0, 0.08) 0px 2px 8px`
- Hover background: `rgba(54, 22, 107, 0.14)`
- Use: Secondary actions on dark surfaces

**White Solid**
- Background: `#ffffff`
- Text: `#1f1633`
- Padding: 12px 16px
- Radius: 8px
- Hover: background transitions to `#6a5fc1`, text to white
- Focus: background `#ffb287` (coral), outline `rgb(106, 95, 193) solid 0.125rem`
- Use: High-visibility CTA on dark backgrounds

**Deep Violet (Select/Dropdown)**
- Background: `#422082`
- Text: `#ffffff`
- Padding: 8px 16px
- Radius: 8px

### Inputs

**Text Input**
- Background: `#ffffff`
- Text: `#1f1633`
- Border: `1px solid #cfcfdb`
- Padding: 8px 12px
- Radius: 6px
- Focus: border-color stays `#cfcfdb`, shadow `rgba(0, 0, 0, 0.15) 0px 2px 10px inset`

### Links
- **Default on dark**: `#ffffff`, underline decoration
- **Hover**: color transitions to `#6a5fc1` (Sentry Purple)
- **Purple links**: `#6a5fc1` default, hover underline
- **Lime accent links**: `#c2ef4e` default, hover to `#6a5fc1`
- **Dark context links**: `#362d59`, hover to `#ffffff`

### Cards & Containers
- Background: semi-transparent or dark purple surfaces
- Radius: 8px–12px
- Shadow: `rgba(0, 0, 0, 0.1) 0px 10px 15px -3px`
- Backdrop filter: `blur(18px) saturate(180%)` for glass effects

### Navigation
- Dark transparent header over hero content
- Rubik 15px weight 500 for nav links
- White text, hover to Sentry Purple (`#6a5fc1`)
- Uppercase labels with 0.2px letter-spacing for categories
- Mobile: hamburger menu, full-width expanded

## 5. Layout Principles

### Spacing System
- Base unit: 8px
- Scale: 1px, 2px, 4px, 5px, 6px, 8px, 12px, 16px, 24px, 32px, 40px, 44px, 45px, 47px

### Grid & Container
- Max content width: 1152px (XL breakpoint)
- Responsive padding: 2rem (mobile) → 4rem (tablet+)
- Content centered within container
- Full-width dark sections with contained inner content

### Breakpoints
| Name | Width | Key Changes |
|------|-------|-------------|
| Mobile | < 576px | Single column, stacked layout |
| Small Tablet | 576–640px | Minor width adjustments |
| Tablet | 640–768px | 2-column begins |
| Small Desktop | 768–992px | Full nav visible |
| Desktop | 992–1152px | Standard layout |
| Large Desktop | 1152–1440px | Max-width content |

### Whitespace Philosophy
- **Dark breathing room**: 区块之间慷慨的垂直间距（64px–80px+）让深色背景作为视觉休息。
- **Content islands**: 特性区块是在深紫色海洋中漂浮的自包含区块，每个都有自己内部的间距节奏。
- **Asymmetric padding**: 按钮使用不对称的padding模式（12px 16px，8px 12px），感觉有机而非僵硬。

### Border Radius Scale
- Minimal (6px): Form inputs, small interactive elements
- Standard (8px): Buttons, cards, containers
- Comfortable (10px–12px): Larger containers, glass panels
- Rounded (13px): Primary muted buttons
- Pill (18px): Image containers, badges

## 6. Depth & Elevation

| Level | Treatment | Use |
|-------|-----------|-----|
| Sunken (Level -1) | Inset shadow `rgba(0, 0, 0, 0.1) 0px 1px 3px inset` | Primary buttons (tactile pressed feel) |
| Flat (Level 0) | No shadow | Default surfaces, dark backgrounds |
| Surface (Level 1) | `rgba(0, 0, 0, 0.08) 0px 2px 8px` | Glass buttons, subtle cards |
| Elevated (Level 2) | `rgba(0, 0, 0, 0.1) 0px 10px 15px -3px` | Cards, floating panels |
| Prominent (Level 3) | `rgba(0, 0, 0, 0.18) 0px 0.5rem 1.5rem` | Hover states, modals |
| Ambient (Level 4) | `rgba(22, 15, 36, 0.9) 0px 4px 4px 9px` | Deep purple ambient glow around hero |

**Shadow Philosophy**: Sentry使用独特的内嵌阴影（按钮感觉被按入表面）和环境光晕（内容从深色背景辐射）的组合。深紫色环境阴影（`rgba(22, 15, 36, 0.9)`）是标志性的——它创造了一种生物发光品质，内容似乎发射自己的紫色调光。

## 7. Do's and Don'ts

### Do
- Use deep purple backgrounds (`#1f1633`, `#150f23`) — never pure black (`#000000`)
- Apply inset shadows on primary buttons for the tactile pressed effect
- Use Dammit Sans ONLY for hero/display headings — Rubik for everything else
- Apply `text-transform: uppercase` with `letter-spacing: 0.2px` on buttons and labels
- Use the lime-green accent (`#c2ef4e`) sparingly for maximum impact
- Employ frosted glass effects (`blur(18px) saturate(180%)`) for layered surfaces
- Maintain the warm purple shadow tones — shadows should feel purple-tinted, not neutral gray
- Use Rubik's 4-tier weight system: 400 (body), 500 (nav/emphasis), 600 (titles), 700 (CTAs)

### Don't
- Don't use pure black (`#000000`) for backgrounds — always use the warm purple-blacks
- Don't apply Dammit Sans to body text or UI elements — it's display-only
- Don't use standard gray (`#666`, `#999`) for borders — use purple-tinted grays (`#362d59`, `#584674`)
- Don't drop the uppercase treatment on buttons — it's a system-wide pattern
- Don't use sharp corners (0px radius) — minimum 6px for all interactive elements
- Don't mix the lime-green accent with the coral/pink accents in the same component
- Don't use flat (non-inset) shadows on primary buttons — the tactile quality is signature
- Don't forget letter-spacing on uppercase text — 0.2px minimum

## 8. Responsive Behavior

### Breakpoints
| Name | Width | Key Changes |
|------|-------|-------------|
| Mobile | <576px | Single column, hamburger nav, stacked CTAs |
| Tablet | 576–768px | 2-column feature grids begin |
| Small Desktop | 768–992px | Full navigation, side-by-side layouts |
| Desktop | 992–1152px | Max-width container, full layout |
| Large | >1152px | Content max-width maintained, generous margins |

### Collapsing Strategy
- Hero text: 88px Dammit Sans → 60px → mobile scales
- Navigation: horizontal → hamburger with slide-out
- Feature sections: side-by-side → stacked cards
- Buttons: inline → full-width stacked on mobile
- Container padding: 4rem → 2rem

## 9. Agent Prompt Guide

### Quick Color Reference
- Background: `#1f1633` (primary), `#150f23` (deeper)
- Text: `#ffffff` (primary), `#e5e7eb` (secondary)
- Interactive: `#6a5fc1` (links/hover), `#79628c` (buttons)
- Accent: `#c2ef4e` (lime highlight), `#ffb287` (coral focus)
- Border: `#362d59` (dark), `#cfcfdb` (light context)

### Example Component Prompts
- "Create a hero section on deep purple background (#1f1633). Headline at 88px Dammit Sans weight 700, line-height 1.20, white text. Sub-text at 16px Rubik weight 400, line-height 1.50. White solid CTA button (8px radius, 12px 16px padding), hover transitions to #6a5fc1."
- "Design a navigation bar: transparent over dark background. Rubik 15px weight 500, white text. Uppercase category labels with 0.2px letter-spacing. Hover color #6a5fc1."
- "Build a primary button: background #79628c, border 1px solid #584674, inset shadow rgba(0,0,0,0.1) 0px 1px 3px, white uppercase text at 14px Rubik weight 700, letter-spacing 0.2px, radius 13px. Hover: shadow rgba(0,0,0,0.18) 0px 0.5rem 1.5rem."
- "Create a glass card panel: background rgba(255,255,255,0.18), backdrop-filter blur(18px) saturate(180%), radius 12px. White text content inside."
- "Design a feature section: #150f23 background, 24px Rubik weight 500 heading, 16px Rubik weight 400 body text. 14px uppercase lime-green (#c2ef4e) label above heading."

### Iteration Guide
1. Always start with the dark purple background — the color palette is built FOR dark mode
2. Use inset shadows on buttons, ambient purple glows on hero sections
3. Uppercase + letter-spacing is the systematic pattern for labels, buttons, and captions
4. Lime green (#c2ef4e) is the "pop" color — use once per section maximum
5. Frosted glass for overlaid panels, solid purple for primary surfaces
6. Rubik handles 90% of typography — Dammit Sans is hero-only
