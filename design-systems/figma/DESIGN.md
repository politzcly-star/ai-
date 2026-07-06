# Design System Inspired by Figma

> Category: Design & Creative
> 协作设计工具。生动多彩，活泼但专业。

## 1. Visual Theme & Atmosphere

Figma的界面本身就是设计工具——这是一场字体排版的精妙大师课，其自定义可变字体（figmaSans）在极细字重（320）到粗体字重（700）之间灵活变化，并设有非常规的中间字重（330、340、450、480、540），这是大多数字体系统从未涉足的领域。这种精细的字重控制使每个文本元素都拥有精确校准的视觉重量，通过微小的差异而非"常规vs粗体"这种粗暴手段来创建层级。

页面呈现出一种迷人的二元性：界面框架严格采用黑白两色（界面中检测到的颜色仅有 `#000000` 和 `#ffffff`），而英雄区域和产品展示却以充满活力的多色彩渐变爆发——电光绿、明亮黄、深紫、热粉。这种分离意味着设计系统本身是无色的，将产品的彩色输出作为主角内容。Figma的营销页面本质上是一面白色画廊墙，展示着五彩缤纷的艺术作品。

使Figma与众不同的是其圆形和胶囊形几何语言。除了可变字体之外，按钮使用50px圆角（胶囊形）或50%（完美圆形用于图标按钮），创造出一种有机的、工具调色板般的感觉。虚线轮廓焦点指示器（`dashed 2px`）是一个深思熟虑的设计选择，呼应了Figma编辑器中的选择手柄——网站的用户界面语言参考了产品的用户界面语言。

**关键特征：**
- 自定义可变字体（figmaSans）具有非常规字重档位：320、330、340、450、480、540、700
- 严格的纯黑白界面框架——颜色仅存在于产品内容中
- figmaMono用于大写技术标签，配合宽字间距
- 胶囊形（50px）和圆形（50%）按钮几何
- 虚线焦点轮廓呼应Figma编辑器的选择手柄
- 充满活力的多色彩英雄区域渐变（绿、黄、紫、粉）
- 全局启用OpenType `"kern"` 特性
- 贯穿全篇的负字间距——正文文本甚至使用-0.14px至-0.26px

## 2. Color Palette & Roles

### Primary
- **Pure Black** (`#000000`): 所有文本、所有实心按钮、所有边框。界面的唯一"颜色"。
- **Pure White** (`#ffffff`): 所有背景、白色按钮、深色表面上的文本。双色系统的另一半。

*注：Figma的营销网站仅使用这两种颜色作为界面层。所有鲜艳颜色仅出现在产品截图、英雄区域渐变和嵌入内容中。*

### Surface & Background
- **Pure White** (`#ffffff`): 主页面背景和卡片表面。
- **Glass Black** (`rgba(0, 0, 0, 0.08)`): 次级圆形按钮和玻璃效果的微妙深色叠加。
- **Glass White** (`rgba(255, 255, 255, 0.16)`): 深色/彩色表面按钮的磨砂玻璃叠加。

### Gradient System
- **Hero Gradient**: 使用电光绿、亮黄、深紫和热粉色等多段鲜艳渐变。这个渐变是英雄区域的视觉标志——代表该工具的创意可能性。
- **Product Section Gradients**: 各个产品区域（Design、Dev Mode、Prototyping）可能在展示中采用不同的色彩主题。

## 3. Typography Rules

### Font Family
- **Primary**: `figmaSans`，回退字体：`figmaSans Fallback, SF Pro Display, system-ui, helvetica`
- **Monospace / Labels**: `figmaMono`，回退字体：`figmaMono Fallback, SF Mono, menlo`

### Hierarchy

| Role | Font | Size | Weight | Line Height | Letter Spacing | Notes |
|------|------|------|--------|-------------|----------------|-------|
| Display / Hero | figmaSans | 86px (5.38rem) | 400 | 1.00 (tight) | -1.72px | Maximum impact, extreme tracking |
| Section Heading | figmaSans | 64px (4rem) | 400 | 1.10 (tight) | -0.96px | Feature section titles |
| Sub-heading | figmaSans | 26px (1.63rem) | 540 | 1.35 | -0.26px | Emphasized section text |
| Sub-heading Light | figmaSans | 26px (1.63rem) | 340 | 1.35 | -0.26px | Light-weight section text |
| Feature Title | figmaSans | 24px (1.5rem) | 700 | 1.45 | normal | Bold card headings |
| Body Large | figmaSans | 20px (1.25rem) | 330–450 | 1.30–1.40 | -0.1px to -0.14px | Descriptions, intros |
| Body / Button | figmaSans | 16px (1rem) | 330–400 | 1.40–1.45 | -0.14px to normal | Standard body, nav, buttons |
| Body Light | figmaSans | 18px (1.13rem) | 320 | 1.45 | -0.26px to normal | Light-weight body text |
| Mono Label | figmaMono | 18px (1.13rem) | 400 | 1.30 (tight) | 0.54px | Uppercase section labels |
| Mono Small | figmaMono | 12px (0.75rem) | 400 | 1.00 (tight) | 0.6px | Uppercase tiny tags |

### Principles
- **可变字体精度**: figmaSans使用的字重是大多数系统从未触及的——320、330、340、450、480、540。这通过微妙的字重差异而非戏剧性的跳跃来创建层级。330和340之间的差异几乎难以察觉，但在结构上意义重大。
- **浅色作为基础**: 大多数正文文本使用320–340（比典型的400"常规"更轻），创造出与设计工具美学相匹配的空灵、通透的阅读体验。
- **无处不在的字距调整**: 每个文本元素都启用OpenType `"kern"` 特性——字距调整不是可选的，它是结构性的。
- **默认负字间距**: 即使是正文文本也使用-0.1px到-0.26px的字间距，创造普遍紧凑的文本。展示文本进一步压缩至-0.96px和-1.72px。
- **等宽字体用于结构**: figmaMono以大写配合正字间距（0.54px–0.6px）创建技术路标标签。

## 4. Component Stylings

### Buttons

**Black Solid (Pill)**
- Background: Pure Black (`#000000`)
- Text: Pure White (`#ffffff`)
- Radius: circle (50%) for icon buttons
- Focus: dashed 2px outline
- Maximum emphasis

**White Pill**
- Background: Pure White (`#ffffff`)
- Text: Pure Black (`#000000`)
- Padding: 8px 18px 10px (asymmetric vertical)
- Radius: pill (50px)
- Focus: dashed 2px outline
- Standard CTA on dark/colored surfaces

**Glass Dark**
- Background: `rgba(0, 0, 0, 0.08)` (subtle dark overlay)
- Text: Pure Black
- Radius: circle (50%)
- Focus: dashed 2px outline
- Secondary action on light surfaces

**Glass Light**
- Background: `rgba(255, 255, 255, 0.16)` (frosted glass)
- Text: Pure White
- Radius: circle (50%)
- Focus: dashed 2px outline
- Secondary action on dark/colored surfaces

### Cards & Containers
- Background: Pure White
- Border: none or minimal
- Radius: 6px (small containers), 8px (images, cards, dialogs)
- Shadow: subtle to medium elevation effects
- Product screenshots as card content

### Navigation
- Clean horizontal nav on white
- Logo: Figma wordmark in black
- Product tabs: pill-shaped (50px) tab navigation
- Links: black text, underline 1px decoration
- CTA: Black pill button
- Hover: text color via CSS variable

### Distinctive Components

**Product Tab Bar**
- Horizontal pill-shaped tabs (50px radius)
- Each tab represents a Figma product area (Design, Dev Mode, Prototyping, etc.)
- Active tab highlighted

**Hero Gradient Section**
- Full-width vibrant multi-color gradient background
- White text overlay with 86px display heading
- Product screenshots floating within the gradient

**Dashed Focus Indicators**
- All interactive elements use `dashed 2px` outline on focus
- References the selection handles in the Figma editor
- A meta-design choice connecting website and product

## 5. Layout Principles

### Spacing System
- Base unit: 8px
- Scale: 1px, 2px, 4px, 4.5px, 8px, 10px, 12px, 16px, 18px, 24px, 32px, 40px, 46px, 48px, 50px

### Grid & Container
- Max container width: up to 1920px
- Hero: full-width gradient with centered content
- Product sections: alternating showcases
- Footer: dark full-width section
- Responsive from 559px to 1920px

### Whitespace Philosophy
- **Gallery-like pacing**: Generous spacing lets each product section breathe as its own exhibit.
- **Color sections as visual breathing**: The gradient hero and product showcases provide chromatic relief between the monochrome interface sections.

### Border Radius Scale
- Minimal (2px): Small link elements
- Subtle (6px): Small containers, dividers
- Comfortable (8px): Cards, images, dialogs
- Pill (50px): Tab buttons, CTAs
- Circle (50%): Icon buttons, circular elements

## 6. Depth & Elevation

| Level | Treatment | Use |
|-------|-----------|-----|
| Flat (Level 0) | No shadow | Page background, most text |
| Surface (Level 1) | White card on gradient/dark section | Cards, product showcases |
| Elevated (Level 2) | Subtle shadow | Floating cards, hover states |

**Shadow Philosophy**: Figma uses shadows sparingly. The primary depth mechanisms are **background contrast** (white content on colorful/dark sections) and the inherent dimensionality of the product screenshots themselves.

## 7. Do's and Don'ts

### Do
- Use figmaSans with precise variable weights (320–540) — the granular weight control IS the design
- Keep the interface strictly black-and-white — color comes from product content only
- Use pill (50px) and circular (50%) geometry for all interactive elements
- Apply dashed 2px focus outlines — the signature accessibility pattern
- Enable `"kern"` feature on all text
- Use figmaMono in uppercase with positive letter-spacing for labels
- Apply negative letter-spacing throughout (-0.1px to -1.72px)

### Don't
- Don't add interface colors — the monochrome palette is absolute
- Don't use standard font weights (400, 500, 600, 700) — use the variable font's unique stops (320, 330, 340, 450, 480, 540)
- Don't use sharp corners on buttons — pill and circular geometry only
- Don't use solid focus outlines — dashed is the signature
- Don't increase body font weight above 450 — the light-weight aesthetic is core
- Don't use positive letter-spacing on body text — it's always negative

## 8. Responsive Behavior

### Breakpoints
| Name | Width | Key Changes |
|------|-------|-------------|
| Small Mobile | <560px | Compact layout, stacked |
| Tablet | 560–768px | Minor adjustments |
| Small Desktop | 768–960px | 2-column layouts |
| Desktop | 960–1280px | Standard layout |
| Large Desktop | 1280–1440px | Expanded |
| Ultra-wide | 1440–1920px | Maximum width |

### Collapsing Strategy
- Hero text: 86px → 64px → 48px
- Product tabs: horizontal scroll on mobile
- Feature sections: stacked single column
- Footer: multi-column → stacked

## 9. Agent Prompt Guide

### Quick Color Reference
- Everything: "Pure Black (#000000)" and "Pure White (#ffffff)"
- Glass Dark: "rgba(0, 0, 0, 0.08)"
- Glass Light: "rgba(255, 255, 255, 0.16)"

### Example Component Prompts
- "Create a hero on a vibrant multi-color gradient (green, yellow, purple, pink). Headline at 86px figmaSans weight 400, line-height 1.0, letter-spacing -1.72px. White text. White pill CTA button (50px radius, 8px 18px padding)."
- "Design a product tab bar with pill-shaped buttons (50px radius). Active: Black bg, white text. Inactive: transparent, black text. figmaSans at 20px weight 480."
- "Build a section label: figmaMono 18px, uppercase, letter-spacing 0.54px, black text. Kern enabled."
- "Create body text at 20px figmaSans weight 330, line-height 1.40, letter-spacing -0.14px. Pure Black on white."

### Iteration Guide
1. Use variable font weight stops precisely: 320, 330, 340, 450, 480, 540, 700
2. Interface is always black + white — never add colors to chrome
3. Dashed focus outlines, not solid
4. Letter-spacing is always negative on body, always positive on mono labels
5. Pill (50px) for buttons/tabs, circle (50%) for icon buttons
