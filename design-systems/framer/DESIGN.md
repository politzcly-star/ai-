# Design System Inspired by Framer

> Category: Design & Creative
> 网站构建器。大胆黑白蓝，运动优先，设计导向。

## 1. Visual Theme & Atmosphere

Framer的网站是一个电影般的、痴迷于工具的深色画布，散发着由设计师打造的设计工具对工艺的崇拜所带来的自信。整个体验沉浸在纯黑色之中——不是温暖的炭黑色或舒适的深灰色，而是一片绝对的虚空（`#000000`），使每个元素、每个截图、每个字体排版的修饰都像是漂浮在深空中。这是一个将自身产品界面作为主角艺术的网站，将高保真截图和交互式演示直接嵌入叙事流程中。

字体排版是标志性手法：GT Walsheim配合极具压缩感的字间距（110px展示文本甚至达到-5.5px）创造出感觉被压缩、充满活力、几乎蓄势待发的标题——就像承受压力的文字，随时可能舒展开来。正文过渡到Inter是无缝的，辅以广泛的OpenType特性使用（`cv01`、`cv05`、`cv09`、`cv11`、`ss03`、`ss07`），即使是小的文本也具有精致、定制的感觉。Framer蓝（`#0099ff`）被谨慎但果断地使用——作为链接颜色、边框装饰和微妙的环形阴影——在无温暖的黑色中创造出冷冽、电力的主线。

整体效果是为网页设计师准备的夜店：黑暗、精确、诱人，而且毫不掩饰地以产品为导向。每个区域的存在都是为了展示工具能做什么，网站本身即是概念验证。

**关键特征：**
- 纯黑色（`#000000`）虚空画布——绝对的深色，而非温暖或灰色调
- GT Walsheim展示字体配合极端负字间距（110px时-5.5px）
- Framer蓝（`#0099ff`）作为唯一的强调色——冷冽、电力、精确
- 胶囊形按钮（40px–100px圆角）——交互元素无尖锐边角
- 产品截图作为主角艺术——工具本身就是营销
- 深色表面上使用 `rgba(255, 255, 255, 0.1)` 的磨砂玻璃按钮变体
- Inter上广泛的OpenType特性使用，打造精致的微字体排版

## 2. Color Palette & Roles

### Primary
- **Pure Black** (`#000000`): 主背景，定义Framer深色优先身份的虚空画布
- **Pure White** (`#ffffff`): 深色表面上的主要文本颜色，强调背景上的按钮文本
- **Framer Blue** (`#0099ff`): 主要强调色——链接、边框、环形阴影、交互高亮

### Secondary & Accent
- **Muted Silver** (`#a6a6a6`): 次要文本、暗淡标签、深色表面上的暗淡描述
- **Near Black** (`#090909`): 提升的深色表面，用于微妙深度分离的阴影环形颜色

### Surface & Background
- **Void Black** (`#000000`): 页面背景，主要画布
- **Frosted White** (`rgba(255, 255, 255, 0.1)`): 磨砂按钮背景，深色上的玻璃效果表面
- **Subtle White** (`rgba(255, 255, 255, 0.5)`): 略不透明的磨砂元素，用于悬停状态

### Neutrals & Text
- **Pure White** (`#ffffff`): 标题文本、高强调正文文本
- **Muted Silver** (`#a6a6a6`): 正文文本、描述、次要信息
- **Ghost White** (`rgba(255, 255, 255, 0.6)`): 第三级文本、深色表面上的占位符

### Semantic & Accent
- **Framer Blue** (`#0099ff`): 链接、交互边框、焦点环形
- **Blue Glow** (`rgba(0, 153, 255, 0.15)`): 焦点环形阴影、交互元素周围微妙的蓝色光晕
- **Default Link Blue** (`#0000ee`): 标准浏览器链接颜色（谨慎用于内容区域）

### Gradient System
- 没有突出的渐变使用——Framer依靠纯平黑色表面，偶尔使用蓝色微光营造深度
- 产品截图后方使用极低不透明度Framer蓝的微妙径向发光效果

## 3. Typography Rules

### Font Family
- **Display**: `GT Walsheim Framer Medium` / `GT Walsheim Medium` — 自定义几何无衬线，字重500。回退：`GT Walsheim Framer Medium Placeholder`，系统无衬线
- **Body/UI**: `Inter Variable` / `Inter` — 带广泛OpenType特性的可变无衬线。回退：`Inter Placeholder`，`-apple-system`，`system-ui`
- **Accent**: `Mona Sans` — GitHub开源字体，用于超轻字重（100）的精选元素
- **Monospace**: `Azeret Mono` — 代码和技术标签的配套等宽字体
- **Rounded**: `Open Runde` — 微标签的小型圆润配套字体

### Hierarchy

| Role | Font | Size | Weight | Line Height | Letter Spacing | Notes |
|------|------|------|--------|-------------|----------------|-------|
| Display Hero | GT Walsheim Framer Medium | 110px | 500 | 0.85 | -5.5px | Extreme negative tracking, compressed impact |
| Section Display | GT Walsheim Medium | 85px | 500 | 0.95 | -4.25px | OpenType: ss02, tnum |
| Section Heading | GT Walsheim Medium | 62px | 500 | 1.00 | -3.1px | OpenType: ss02 |
| Feature Heading | GT Walsheim Medium | 32px | 500 | 1.13 | -1px | Tightest of the smaller headings |
| Accent Display | Mona Sans | 61.5px | 100 | 1.00 | -3.1px | Ultra-light weight, ethereal |
| Card Title | Inter Variable | 24px | 400 | 1.30 | -0.01px | OpenType: cv01, cv05, cv09, cv11, ss03, ss07 |
| Feature Title | Inter | 22px | 700 | 1.20 | -0.8px | OpenType: cv05 |
| Sub-heading | Inter | 20px | 600 | 1.20 | -0.8px | OpenType: cv01, cv09 |
| Body Large | Inter Variable | 18px | 400 | 1.30 | -0.01px | OpenType: cv01, cv05, cv09, cv11, ss03, ss07 |
| Body | Inter Variable | 15px | 400 | 1.30 | -0.01px | OpenType: cv11 |
| Nav/UI | Inter Variable | 15px | 400 | 1.00 | -0.15px | OpenType: cv06, cv11, dlig, ss03 |
| Body Readable | Inter Framer Regular | 14px | 400 | 1.60 | normal | Long-form body text |
| Caption | Inter Variable | 14px | 400 | 1.40 | normal | OpenType: cv01, cv06, cv09, cv11, ss03, ss07 |
| Label | Inter | 13px | 500 | 1.60 | normal | OpenType: cv06, cv11, ss03 |
| Small Caption | Inter Variable | 12px | 400 | 1.40 | normal | OpenType: cv01, cv06, cv09, cv11, ss03, ss07 |
| Micro Code | Azeret Mono | 10.4px | 400 | 1.60 | normal | OpenType: cv06, cv11, ss03 |
| Badge | Open Runde | 9px | 600 | 1.11 | normal | OpenType: cv01, cv09 |
| Micro Uppercase | Inter Variable | 7px | 400 | 1.00 | 0.21px | uppercase transform |

### Principles
- **压缩即个性**: GT Walsheim的极端负字间距（110px时-5.5px）是定义性的字体排版姿态——标题感觉蓄势待发、急迫、近乎令人屏息
- **OpenType最大化**: Inter同时部署6+个OpenType特性（`cv01`、`cv05`、`cv09`、`cv11`、`ss03`、`ss07`），即使在正文大小也能创造出微妙的定制感
- **展示字重克制**: 所有GT Walsheim使用都采用字重500（中等）——从不使用粗体，从不使用常规。这创造出自信但不激进的展示调性
- **超紧凑行高**: 展示文本行高0.85意味着字母几乎垂直重叠——有意为之的密度，适合远距离阅读

## 4. Component Stylings

### Buttons
- **Frosted Pill**: `rgba(255, 255, 255, 0.1)` 背景，黑色文本（`#000000`），胶囊形状（40px圆角）。这种玻璃效果按钮位于深色表面上——半透明、环境感、微妙
- **Solid White Pill**: `rgb(255, 255, 255)` 背景，黑色文本（`#000000`），完整胶囊形状（100px圆角），内边距 `10px 15px`。主要CTA——在深色上干净、高对比度、不容错过
- **Ghost**: 无可见背景，白色文本，仅依靠文本样式。悬停时显示微妙磨砂背景
- **Transition**: 基于缩放的动画（带0.85缩放因子的矩阵变换），用于显示效果的透明度过渡

### Cards & Containers
- **Dark Surface Card**: 黑色或近黑色（`#090909`）背景，`rgba(0, 153, 255, 0.15) 0px 0px 0px 1px` 蓝色环形阴影边框，圆角（10px–15px）
- **Elevated Card**: 多层阴影——`rgba(255, 255, 255, 0.1) 0px 0.5px 0px 0.5px`（微妙顶部高光）+ `rgba(0, 0, 0, 0.25) 0px 10px 30px`（深层环境阴影）
- **Product Screenshots**: 全宽或内含在深色容器中，软件UI预览圆角8px–12px
- **Hover**: Framer蓝环形阴影微光增强，或磨砂表面亮度变化

### Inputs & Forms
- 营销网站上表单存在感极低
- 输入字段遵循深色主题：深色背景、微妙边框、白色文本
- 焦点状态：Framer蓝（`#0099ff`）环形边框，`1px solid #0099ff`
- 占位符文本使用 `rgba(255, 255, 255, 0.4)`

### Navigation
- **深色浮动导航栏**: 黑色背景配磨砂玻璃效果，白色文本链接
- **导航链接**: Inter 15px，字重400，白色文本配微妙悬停不透明度变化
- **CTA按钮**: 胶囊形，白色或磨砂，位于导航右侧
- **移动端**: 折叠为汉堡菜单，保持深色主题
- **粘性行为**: 导航在滚动时固定在顶部

### Image Treatment
- **产品截图作为主角艺术**: 全宽嵌入式UI截图，圆角（8px–12px）
- **深色配深色构图**: 截图放置在黑色背景上，配微妙阴影营造深度分离
- **16:9和自定义宽高比**: 产品演示填充其容器
- **无装饰图像**: 所有图像都是功能性的——展示工具、输出或工作流程

### Trust & Social Proof
- 深色表面上的客户标志和推荐信使用暗淡灰色
- 最小化装饰——产品截图即是信任信号

## 5. Layout Principles

### Spacing System
- **基础单位**: 8px
- **刻度**: 1px、2px、3px、4px、5px、6px、8px、10px、12px、15px、20px、30px、35px
- **区域间距**: 大垂直间距（区域之间80px–120px）
- **卡片间距**: 15px–30px内部间距
- **组件间距**: 相关元素之间8px–20px

### Grid & Container
- **最大宽度**: ~1200px容器，居中
- **列模式**: 全宽英雄区域、2列功能区域、单列产品展示
- **非对称布局**: 功能区域通常文本（40%）配截图（60%）

### Whitespace Philosophy
- **通过黑暗呼吸**: 区域之间的大量垂直间距——黑色背景意味着留白表现为虚空，在内容块之间创造戏剧性的停顿
- **内部紧凑，外部宽敞**: 单个组件紧密组合（紧凑行高、压缩文本）但漂浮在充裕的周围空间中
- **产品优先的密度**: 截图区域允许密集和信息丰富，与稀疏的营销文本形成对比

### Border Radius Scale
- **1px**: 微元素，几乎方形的精确边缘
- **5px–7px**: 小UI元素、图像缩略图——微妙柔化
- **8px**: 标准组件圆角——代码块、按钮、交互元素
- **10px–12px**: 卡片、产品截图——舒适圆角
- **15px–20px**: 大容器、功能卡片——充裕圆角
- **30px–40px**: 导航胶囊、分页——明显圆角
- **100px**: 完整胶囊形状——主要CTA、标签元素

## 6. Depth & Elevation

| Level | Treatment | Use |
|-------|-----------|-----|
| Level 0 (Flat) | No shadow, pure black surface | Page background, empty areas |
| Level 1 (Ring) | `rgba(0, 153, 255, 0.15) 0px 0px 0px 1px` | Card borders, interactive element outlines — Framer Blue glow ring |
| Level 2 (Contained) | `rgb(9, 9, 9) 0px 0px 0px 2px` | Near-black ring for subtle containment on dark surfaces |
| Level 3 (Floating) | `rgba(255, 255, 255, 0.1) 0px 0.5px 0px 0.5px, rgba(0, 0, 0, 0.25) 0px 10px 30px` | Elevated cards, floating elements — subtle white top-edge highlight + deep ambient shadow |

### Shadow Philosophy
Framer的高程系统与传统浅色主题设计相反。不是在浅色背景上使用深色阴影，而是：
- **蓝色微光环形阴影**以极低不透明度（0.15）用于容纳——这是一种标志性的手法，用微妙的品牌标识每个带边框的元素
- **白色边缘高光**（0.5px）在提升元素顶部边缘——模拟光线照射顶部表面
- **深层环境阴影**用于真正的浮动元素——大范围（30px）的 `rgba(0, 0, 0, 0.25)`

### Decorative Depth
- **蓝色光晕**: 关键交互区域后方使用微妙的Framer蓝（`#0099ff`）径向渐变
- **无背景模糊/玻璃拟态**: 尽管有磨砂按钮效果，但未使用厚重的玻璃模糊——半透明通过简单的rgba不透明度实现

## 7. Do's and Don'ts

### Do
- Use pure black (`#000000`) as the primary background — not dark gray, not charcoal
- Apply extreme negative letter-spacing on GT Walsheim display text (-3px to -5.5px)
- Keep all buttons pill-shaped (40px+ radius) — never use squared or slightly-rounded buttons
- Use Framer Blue (`#0099ff`) exclusively for interactive accents — links, borders, focus states
- Deploy `rgba(255, 255, 255, 0.1)` for frosted glass surfaces on dark backgrounds
- Maintain GT Walsheim at weight 500 only — the medium weight IS the brand
- Use extensive OpenType features on Inter text (cv01, cv05, cv09, cv11, ss03, ss07)
- Let product screenshots be the visual centerpiece — the tool markets itself
- Apply blue ring shadows (`rgba(0, 153, 255, 0.15) 0px 0px 0px 1px`) for card containment

### Don't
- Use warm dark backgrounds (no `#1a1a1a`, `#2d2d2d`, or brownish blacks)
- Apply bold (700+) weight to GT Walsheim display text — medium 500 only
- Introduce additional accent colors beyond Framer Blue — this is a one-accent-color system
- Use large border-radius on non-interactive elements (cards use 10px–15px, only buttons get 40px+)
- Add decorative imagery, illustrations, or icons — the product IS the illustration
- Use positive letter-spacing on headlines — everything is compressed, negative tracking
- Create heavy drop shadows — depth is communicated through subtle rings and minimal ambients
- Place light/white backgrounds behind content sections — the void is sacred
- Use serif or display-weight fonts — the system is geometric sans-serif only

## 8. Responsive Behavior

### Breakpoints
| Name | Width | Key Changes |
|------|-------|-------------|
| Mobile | <809px | Single column, stacked feature sections, reduced hero text (62px→40px), hamburger nav |
| Tablet | 809px–1199px | 2-column features begin, nav links partially visible, screenshots scale down |
| Desktop | >1199px | Full layout, expanded nav with all links + CTA, 110px display hero, side-by-side features |

### Touch Targets
- Pill buttons: minimum 40px height with 10px vertical padding — exceeds 44px WCAG minimum
- Nav links: 15px text with generous padding for touch accessibility
- Mobile CTA buttons: Full-width pills on mobile for easy thumb reach

### Collapsing Strategy
- **Navigation**: Full horizontal nav → hamburger menu at mobile breakpoint
- **Hero text**: 110px display → 85px → 62px → ~40px across breakpoints, maintaining extreme negative tracking proportionally
- **Feature sections**: Side-by-side (text + screenshot) → stacked vertically on mobile
- **Product screenshots**: Scale responsively within containers, maintaining aspect ratios
- **Section spacing**: Reduces proportionally — 120px desktop → 60px mobile

### Image Behavior
- Product screenshots are responsive, scaling within their container boundaries
- No art direction changes — same crops across breakpoints
- Dark background ensures screenshots maintain visual impact at any size
- Screenshots lazy-load as user scrolls into view

## 9. Agent Prompt Guide

### Quick Color Reference
- Primary Background: Void Black (`#000000`)
- Primary Text: Pure White (`#ffffff`)
- Accent/CTA: Framer Blue (`#0099ff`)
- Secondary Text: Muted Silver (`#a6a6a6`)
- Frosted Surface: Translucent White (`rgba(255, 255, 255, 0.1)`)
- Elevation Ring: Blue Glow (`rgba(0, 153, 255, 0.15)`)

### Example Component Prompts
- "Create a hero section on pure black background with 110px GT Walsheim heading in white, letter-spacing -5.5px, line-height 0.85, and a pill-shaped white CTA button (100px radius) with black text"
- "Design a feature card on black background with a 1px Framer Blue ring shadow border (rgba(0,153,255,0.15)), 12px border-radius, white heading in Inter at 22px weight 700, and muted silver (a6a6a6) body text"
- "Build a navigation bar with black background, white Inter text links at 15px, and a frosted pill button (rgba(255,255,255,0.1) background, 40px radius) as the CTA"
- "Create a product showcase section with a full-width screenshot embedded on black, 10px border-radius, subtle multi-layer shadow (white 0.5px top highlight + rgba(0,0,0,0.25) 30px ambient)"
- "Design a pricing card using pure black surface, Framer Blue (#0099ff) accent for the selected plan border, white text hierarchy (24px Inter bold heading, 14px regular body), and a solid white pill CTA button"

### Iteration Guide
When refining existing screens generated with this design system:
1. Focus on ONE component at a time — the dark canvas makes each element precious
2. Always verify letter-spacing on GT Walsheim headings — the extreme negative tracking is non-negotiable
3. Check that Framer Blue appears ONLY on interactive elements — never as decorative background or text color for non-links
4. Ensure all buttons are pill-shaped — any squared corner immediately breaks the Framer aesthetic
5. Test frosted glass surfaces by checking they have exactly `rgba(255, 255, 255, 0.1)` — too opaque looks like a bug, too transparent disappears
