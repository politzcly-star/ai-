# Design System Inspired by Together AI

> Category: AI & LLM
> 开源 AI 基础设施。技术性，蓝图风格设计。

## 1. Visual Theme & Atmosphere

Together AI 的界面是为企业 AI 基础设施构建的粉彩渐变梦想世界——一种以某种方式让 GPU 集群和模型推理感觉轻盈、通风和乐观的设计。英雄区绽放着柔和的粉蓝薰衣草渐变和抽象、绘画感的插图，唤起云朵和飞翔的意象，建立"AI 原生云"主张的视觉隐喻。在这种柔和之上，字体以精准切割：64px 的"The Future"展示字体配合激进的负字间距（-1.92px），创造密集、权威的标题块。

设计横跨两个世界：一个明亮、白画布的亮面，粉彩渐变和统计卡片创造平易近人的平台概览，以及深海军蓝宇宙（`#010120`——不是灰黑而是深夜蓝）用于研究论文和技术内容。这种双世界方法优雅地分离了"商业"信息（浅色、友好、数据驱动）和"研究"信息（深色、严肃、学术）。

让 Together AI 与众不同的是其字体系统。"The Future"以几何现代主义美学处理所有展示和正文文字，而 "PP Neue Montreal Mono" 为大写标签提供精确的字间距——创造"有品味的技术基础设施公司"个性。品牌强调色——洋红（`#ef2cc1`）和橙色（`#fc4c02`）——在渐变和插图中少量出现，从不污染干净的 UI。

**核心特征：**
- 纯白画布上的柔和粉彩渐变（粉、蓝、薰衣草）
- 深午夜蓝（`#010120`）用于深色/研究区域——不是灰黑
- 定制"The Future"字体，整体采用激进负字间距
- PP Neue Montreal Mono 用于大写技术标签
- 锐利几何（4px、8px 圆角）——非圆润、非胶囊
- 洋红（#ef2cc1）+ 橙色（#fc4c02）品牌强调色仅在插图中
- 薰衣草（#bdbbff）作为柔和次要强调
- 企业统计数据突出显示（2x、60%、90%）
- 深蓝调阴影（rgba(1, 1, 32, 0.1)）

## 2. Color Palette & Roles

### Primary
- **Brand Magenta** (`#ef2cc1`)：主要品牌强调——鲜艳的粉洋红，用于渐变插图和最高信号品牌时刻。绝不用作 UI 装饰。
- **Brand Orange** (`#fc4c02`)：次要品牌强调——鲜艳的橙色，用于渐变端点和暖调强调时刻。
- **Dark Blue** (`#010120`)：主要深色表面——深夜蓝黑，用于研究区域、页脚和深色容器。不是灰色，不是黑色——明显是蓝色。

### Secondary & Accent
- **Soft Lavender** (`#bdbbff`)：柔和的蓝紫色，用于微妙强调、次要指标和柔和 UI 高亮。
- **Black 40** (`#00000066`)：半透明黑色，用于淡化叠加和次要文字。

### Surface & Background
- **Pure White** (`#ffffff`)：浅色区域主要页面背景。
- **Dark Blue** (`#010120`)：深色区域背景——研究、页脚、技术内容。
- **Glass Light** (`rgba(255, 255, 255, 0.12)`)：深色区域上的磨砂玻璃按钮背景。
- **Glass Dark** (`rgba(0, 0, 0, 0.08)`)：浅色区域上的微妙色调表面。

### Neutrals & Text
- **Pure Black** (`#000000`)：浅表面上的主要文字。
- **Pure White** (`#ffffff`)：深表面上的主要文字。
- **Black 8%** (`rgba(0, 0, 0, 0.08)`)：浅表面上的边框和微妙包含。
- **White 12%** (`rgba(255, 255, 255, 0.12)`)：深表面上的边框和包含。

### Gradient System
- **Pastel Cloud Gradient**：英雄插图中的柔和粉 → 薰衣草 → 柔蓝渐变。这些以抽象、绘画形式出现——云、羽毛、流动形状——创造视觉温暖而无语义含义。
- **Hero Gradient**：英雄背景在白色上叠加柔和粉彩色调，创造黎明般的大气效果。

## 3. Typography Rules

### Font Family
- **Primary**: `The Future`，回退：`Arial`
- **Monospace / Labels**: `PP Neue Montreal Mono`，回退：`Georgia`

### Hierarchy

| Role | Font | Size | Weight | Line Height | Letter Spacing | Notes |
|------|------|------|--------|-------------|----------------|-------|
| Display / Hero | The Future | 64px (4rem) | 400–500 | 1.00–1.10 (tight) | -1.92px | Maximum impact, dense blocks |
| Section Heading | The Future | 40px (2.5rem) | 500 | 1.20 (tight) | -0.8px | Feature section titles |
| Sub-heading | The Future | 28px (1.75rem) | 500 | 1.15 (tight) | -0.42px | Card headings |
| Feature Title | The Future | 22px (1.38rem) | 500 | 1.15 (tight) | -0.22px | Small feature headings |
| Body Large | The Future | 18px (1.13rem) | 400–500 | 1.30 (tight) | -0.18px | Descriptions, sections |
| Body / Button | The Future | 16px (1rem) | 400–500 | 1.25–1.30 | -0.16px | Standard body, nav, buttons |
| Caption | The Future | 14px (0.88rem) | 400–500 | 1.40 | normal | Metadata, descriptions |
| Mono Label | PP Neue Montreal Mono | 16px (1rem) | 500 | 1.00 (tight) | 0.08px | Uppercase section labels |
| Mono Small | PP Neue Montreal Mono | 11px (0.69rem) | 500 | 1.00–1.40 | 0.055–0.08px | Small uppercase tags |
| Mono Micro | PP Neue Montreal Mono | 10px (0.63rem) | 400 | 1.40 | 0.05px | Smallest uppercase labels |

### Principles
- **处处负追踪**：每个尺寸的"The Future"都使用负字间距（-0.16px 到 -1.92px），创造一致紧密、现代的文字。
- **Mono 用于结构**：PP Neue Montreal Mono 的大写配合正字间距创造技术"标签"时刻，在不与展示文字竞争的情况下构建页面。
- **字重 500 作为强调**：系统使用 400（常规）和 500（中等）——无粗体。中等字重标记标题和强调。
- **整体行高紧密**：即使正文也使用 1.25–1.30 行高——比典型更紧密，创造密集、信息丰富的感觉。

## 4. Component Stylings

### Buttons

**Glass on Dark**
- Background: `rgba(255, 255, 255, 0.12)` (frosted glass)
- Text: Pure White (`#ffffff`)
- Radius: sharp (4px)
- Opacity: 0.5
- Hover: transparent dark overlay
- Used on dark sections — subtle, glass-like

**Dark Solid**
- Background: Dark Blue (`#010120`) or Pure Black
- Text: Pure White
- Radius: sharp (4px)
- The primary CTA on light surfaces

**Outlined Light**
- Border: `1px solid rgba(0, 0, 0, 0.08)`
- Background: transparent or subtle glass
- Text: Pure Black
- Radius: sharp (4px)
- Secondary actions on light surfaces

### Cards & Containers
- Background: Pure White or subtle glass tint
- Border: `1px solid rgba(0, 0, 0, 0.08)` on light; `1px solid rgba(255, 255, 255, 0.12)` on dark
- Radius: sharp (4px) for badges and small elements; comfortable (8px) for larger containers
- Shadow: dark-blue-tinted (`rgba(1, 1, 32, 0.1) 0px 4px 10px`) — warm and subtle
- Stats cards with large numbers prominently displayed

### Badges / Tags
- Background: `rgba(0, 0, 0, 0.04)` (light) or `rgba(255, 255, 255, 0.12)` (dark)
- Text: Black (light) or White (dark)
- Padding: 2px 8px (compact)
- Radius: sharp (4px)
- Border: `1px solid rgba(0, 0, 0, 0.08)`
- PP Neue Montreal Mono, uppercase, 16px

### Navigation
- Clean horizontal nav on white/transparent
- Logo: Together AI wordmark
- Links: The Future at 16px, weight 400
- CTA: Dark solid button
- Hover: no text-decoration

### Image Treatment
- Abstract pastel gradient illustrations (cloud/feather forms)
- Product UI screenshots on dark/light surfaces
- Team photos in editorial style
- Research paper cards with dark backgrounds

### Distinctive Components

**Stats Bar**
- Large performance metrics (2x, 60%, 90%)
- Bold display numbers
- Short descriptive captions beneath
- Clean horizontal layout

**Mono Section Labels**
- PP Neue Montreal Mono, uppercase, 11px, letter-spacing 0.055px
- Used as navigational signposts throughout the page
- Technical, structured feel

**Research Section**
- Dark Blue (#010120) background
- White text, research paper thumbnails
- Creates a distinct "academic" zone

**Large Footer Logo**
- "together" wordmark rendered at massive scale in the dark footer
- Creates a brand-statement closing moment

## 5. Layout Principles

### Spacing System
- Base unit: 8px
- Scale: 1px, 2px, 4px, 8px, 10px, 12px, 16px, 20px, 24px, 32px, 44px, 48px, 80px, 100px, 120px
- Button/badge padding: 2px 8px (compact)
- Card internal padding: approximately 24–32px
- Section vertical spacing: generous (80–120px)

### Grid & Container
- Max container width: approximately 1200px, centered
- Hero: centered with pastel gradient background
- Feature sections: multi-column card grids
- Stats: horizontal row of metric cards
- Research: dark full-width section

### Whitespace Philosophy
- **Optimistic breathing room**: Generous spacing between sections creates an open, inviting feel that makes enterprise AI infrastructure feel accessible.
- **Dual atmosphere**: Light sections breathe with whitespace; dark sections are denser with content.
- **Stats as visual anchors**: Large numbers with small captions create natural focal points.

### Border Radius Scale
- Sharp (4px): Buttons, badges, tags, small interactive elements — the primary radius
- Comfortable (8px): Larger containers, feature cards

*This is a deliberately restrained radius system — no pills, no generous rounding. The sharp geometry contrasts with the soft pastel gradients.*

## 6. Depth & Elevation

| Level | Treatment | Use |
|-------|-----------|-----|
| Flat (Level 0) | No shadow, no border | Page background, text blocks |
| Contained (Level 1) | `1px solid rgba(0,0,0,0.08)` (light) or `rgba(255,255,255,0.12)` (dark) | Cards, badges, containers |
| Elevated (Level 2) | `rgba(1, 1, 32, 0.1) 0px 4px 10px` | Feature cards, hover states |
| Dark Zone (Level 3) | Dark Blue (#010120) full-width background | Research, footer, technical sections |

**Shadow Philosophy**: Together AI uses a single, distinctive shadow — tinted with Dark Blue (`rgba(1, 1, 32, 0.1)`) rather than generic black. This gives elevated elements a subtle blue-ish cast that ties them to the brand's midnight-blue dark mode. The shadow is soft (10px blur, 4px offset) and always downward — creating gentle paper-hover elevation.

## 7. Do's and Don'ts

### Do
- Use pastel gradients (pink/blue/lavender) for hero illustrations and decorative backgrounds
- Use Dark Blue (#010120) for dark sections — never generic gray-black
- Apply negative letter-spacing on all "The Future" text (scaled by size)
- Use PP Neue Montreal Mono in uppercase for section labels and technical markers
- Keep border-radius sharp (4px) for badges and interactive elements
- Use the dark-blue-tinted shadow for elevation
- Maintain the light/dark section duality — business (light) vs research (dark)
- Show enterprise stats prominently with large display numbers

### Don't
- Don't use Brand Magenta (#ef2cc1) or Brand Orange (#fc4c02) as UI colors — they're for illustrations only
- Don't use pill-shaped or generously rounded corners — the geometry is sharp
- Don't use generic gray-black for dark sections — always Dark Blue (#010120)
- Don't use positive letter-spacing on "The Future" — it's always negative
- Don't use bold (700+) weight — 400–500 is the full range
- Don't use warm-toned shadows — always dark-blue-tinted
- Don't reduce section spacing below 48px — the open feeling is core
- Don't mix in additional typefaces — "The Future" + PP Neue Montreal Mono is the pair

## 8. Responsive Behavior

### Breakpoints
| Name | Width | Key Changes |
|------|-------|-------------|
| Mobile | <479px | Compact layout, stacked everything |
| Large Mobile | 479–767px | Single column, hamburger nav |
| Tablet | 768–991px | 2-column grids begin |
| Desktop | 992px+ | Full multi-column layout |

### Touch Targets
- Buttons with adequate padding
- Card surfaces as touch targets
- Navigation links at comfortable 16px

### Collapsing Strategy
- **Navigation**: Collapses to hamburger on mobile
- **Hero text**: 64px → 40px → 28px progressive scaling
- **Stats bar**: Horizontal → stacked vertical
- **Feature grids**: Multi-column → single column
- **Research section**: Cards stack vertically

### Image Behavior
- Pastel illustrations scale proportionally
- Product screenshots maintain aspect ratio
- Team photos scale within containers

## 9. Agent Prompt Guide

### Quick Color Reference
- Primary Text (light): "Pure Black (#000000)"
- Primary Text (dark): "Pure White (#ffffff)"
- Page Background: "Pure White (#ffffff)"
- Dark Surface: "Dark Blue (#010120)"
- Brand Accent 1: "Brand Magenta (#ef2cc1)"
- Brand Accent 2: "Brand Orange (#fc4c02)"
- Soft Accent: "Soft Lavender (#bdbbff)"
- Border (light): "rgba(0, 0, 0, 0.08)"

### Example Component Prompts
- "Create a hero section on white with soft pastel gradients (pink → lavender → blue) as background. Headline at 64px 'The Future' weight 500, line-height 1.10, letter-spacing -1.92px. Pure Black text. Include a dark blue CTA button (#010120, 4px radius)."
- "Design a stats card: large display number (64px, weight 500) with a small caption below (14px). White background, 8px radius, dark-blue-tinted shadow (rgba(1, 1, 32, 0.1) 0px 4px 10px)."
- "Build a section label: PP Neue Montreal Mono, 11px, weight 500, uppercase, letter-spacing 0.055px. Black text on light, white on dark."
- "Create a dark research section: Dark Blue (#010120) background. White text, section heading at 40px 'The Future' weight 500, letter-spacing -0.8px. Cards with rgba(255, 255, 255, 0.12) border."
- "Design a badge: 4px radius, rgba(0, 0, 0, 0.04) background, 1px solid rgba(0, 0, 0, 0.08) border, 'The Future' 16px text. Padding: 2px 8px."

### Iteration Guide
1. Always specify negative letter-spacing for "The Future" — it's scaled by size
2. Dark sections use #010120 (midnight blue), never generic black
3. Shadows are always dark-blue-tinted: rgba(1, 1, 32, 0.1)
4. Mono labels are always uppercase with positive letter-spacing
5. Keep radius sharp (4px or 8px) — no pills, no generous rounding
6. Pastel gradients are for decoration, not UI chrome
