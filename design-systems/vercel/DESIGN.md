# Design System Inspired by Vercel

> Category: Developer Tools
> 前端部署。黑白精确，Geist 字体。

## 1. Visual Theme & Atmosphere

Vercel的网站是开发者基础设施视觉化的完美诠释——一个极度克制的设计系统，几乎达到了哲学层面。整个页面以白色（`#ffffff`）为主，近黑色（`#171717`）的文字创造出一种画廊般的空灵感，每个元素都凭实力占据每一像素。这不是作为装饰的极简主义；这是作为工程原则的极简主义。Geist设计系统对待界面的方式，就像编译器对待代码一样——每个不必要的标记都被剥离，只留下结构。

自定义Geist字体家族是皇冠上的明珠。Geist Sans使用激进的负字间距（展示尺寸下为-2.4px至-2.88px），创造出紧凑、紧迫、工程化的标题——就像为生产环境压缩过的代码。正文尺寸下，字间距放宽但几何精度依然保持。Geist Mono作为等宽字体伴侣完成整个系统，用于代码、终端输出和技术标签。两种字体都在全局启用OpenType `"liga"`（连字），增加了一层值得细读的排版精致感。

使Vercel有别于其他单色设计系统的是其"阴影即边框"的理念。Vercel不使用传统CSS边框，而是使用`box-shadow: 0px 0px 0px 1px rgba(0,0,0,0.08)`——一种零偏移、零模糊、1px扩散的阴影，创造出类似边框的线条而没有盒子模型的影响。这种技术允许边框存在于阴影层中，实现更平滑的过渡、圆角不被裁剪、以及比传统边框更柔和的视觉重量。整个深度系统建立在分层、多值阴影堆叠之上，每一层都有特定用途：一层用于边框，一层用于柔和提升，一层用于环境深度。

**核心特征：**
- Geist Sans配合极端负字间距（展示尺寸下-2.4px至-2.88px）——文本如压缩的基础设施
- Geist Mono用于代码和技术标签，全局启用OpenType `"liga"`
- 阴影即边框技术：`box-shadow 0px 0px 0px 1px` 取代整个系统的传统边框
- 多层阴影堆叠实现细腻深度（边框 + 提升 + 环境在一组声明中）
- 近纯白画布配合`#171717`文字——不是纯黑，创造微对比的柔和感
- 工作流专用强调色：发布红（`#ff5b4f`）、预览粉（`#de1d8d`）、开发蓝（`#0a72ef`）
- 使用`hsla(212, 100%, 48%, 1)`的聚焦环系统——用于无障碍的高饱和蓝色
- 药丸徽章（9999px圆角）配合调色背景用于状态指示

## 2. Color Palette & Roles

### Primary
- **Vercel Black** (`#171717`): 主要文字、标题、深色表面背景。不是纯黑——微微的暖色调防止刺眼。
- **Pure White** (`#ffffff`): 页面背景、卡片表面、深色上的按钮文字。
- **True Black** (`#000000`): 次要用途，`--geist-console-text-color-default`，用于特定控制台/代码上下文。

### Workflow Accent Colors
- **Ship Red** (`#ff5b4f`): `--ship-text`，"发布到生产"工作流步骤——温暖、紧急的珊瑚红。
- **Preview Pink** (`#de1d8d`): `--preview-text`，预览部署工作流——生动的品红粉。
- **Develop Blue** (`#0a72ef`): `--develop-text`，开发工作流——明亮、专注的蓝色。

### Console / Code Colors
- **Console Blue** (`#0070f3`): `--geist-console-text-color-blue`，语法高亮蓝色。
- **Console Purple** (`#7928ca`): `--geist-console-text-color-purple`，语法高亮紫色。
- **Console Pink** (`#eb367f`): `--geist-console-text-color-pink`，语法高亮粉色。

### Interactive
- **Link Blue** (`#0072f5`): 带下划线装饰的主要链接颜色。
- **Focus Blue** (`hsla(212, 100%, 48%, 1)`): `--ds-focus-color`，交互元素的聚焦环。
- **Ring Blue** (`rgba(147, 197, 253, 0.5)`): `--tw-ring-color`，Tailwind环工具。

### Neutral Scale
- **Gray 900** (`#171717`): 主要文字、标题、导航文字。
- **Gray 600** (`#4d4d4d`): 次要文字、描述文案。
- **Gray 500** (`#666666`): 三级文字、淡化链接。
- **Gray 400** (`#808080`): 占位符文字、禁用状态。
- **Gray 100** (`#ebebeb`): 边框、卡片轮廓、分隔线。
- **Gray 50** (`#fafafa`): 微妙表面色调、内嵌阴影高光。

### Surface & Overlay
- **Overlay Backdrop** (`hsla(0, 0%, 98%, 1)`): `--ds-overlay-backdrop-color`，模态/对话框背景。
- **Selection Text** (`hsla(0, 0%, 95%, 1)`): `--geist-selection-text-color`，文字选择高亮。
- **Badge Blue Bg** (`#ebf5ff`): 药丸徽章背景、蓝色调表面。
- **Badge Blue Text** (`#0068d6`): 药丸徽章文字、更深的蓝色确保可读性。

### Shadows & Depth
- **Border Shadow** (`rgba(0, 0, 0, 0.08) 0px 0px 0px 1px`): 标志性——取代传统边框。
- **Subtle Elevation** (`rgba(0, 0, 0, 0.04) 0px 2px 2px`): 卡片最小提升。
- **Card Stack** (`rgba(0,0,0,0.08) 0px 0px 0px 1px, rgba(0,0,0,0.04) 0px 2px 2px, rgba(0,0,0,0.04) 0px 8px 8px -8px, #fafafa 0px 0px 0px 1px`): 完整多层卡片阴影。
- **Ring Border** (`rgb(235, 235, 235) 0px 0px 0px 1px`): 用于标签和图片的浅灰色环边框。

## 3. Typography Rules

### Font Family
- **Primary**: `Geist`，回退字体：`Arial, Apple Color Emoji, Segoe UI Emoji, Segoe UI Symbol`
- **Monospace**: `Geist Mono`，回退字体：`ui-monospace, SFMono-Regular, Roboto Mono, Menlo, Monaco, Liberation Mono, DejaVu Sans Mono, Courier New`
- **OpenType Features**: 所有Geist文字全局启用`"liga"`；特定说明文字使用`"tnum"`实现等宽数字。

### Hierarchy

| Role | Font | Size | Weight | Line Height | Letter Spacing | Notes |
|------|------|------|--------|-------------|----------------|-------|
| Display Hero | Geist | 48px (3.00rem) | 600 | 1.00–1.17 (tight) | -2.4px to -2.88px | Maximum compression, billboard impact |
| Section Heading | Geist | 40px (2.50rem) | 600 | 1.20 (tight) | -2.4px | Feature section titles |
| Sub-heading Large | Geist | 32px (2.00rem) | 600 | 1.25 (tight) | -1.28px | Card headings, sub-sections |
| Sub-heading | Geist | 32px (2.00rem) | 400 | 1.50 | -1.28px | Lighter sub-headings |
| Card Title | Geist | 24px (1.50rem) | 600 | 1.33 | -0.96px | Feature cards |
| Card Title Light | Geist | 24px (1.50rem) | 500 | 1.33 | -0.96px | Secondary card headings |
| Body Large | Geist | 20px (1.25rem) | 400 | 1.80 (relaxed) | normal | Introductions, feature descriptions |
| Body | Geist | 18px (1.13rem) | 400 | 1.56 | normal | Standard reading text |
| Body Small | Geist | 16px (1.00rem) | 400 | 1.50 | normal | Standard UI text |
| Body Medium | Geist | 16px (1.00rem) | 500 | 1.50 | normal | Navigation, emphasized text |
| Body Semibold | Geist | 16px (1.00rem) | 600 | 1.50 | -0.32px | Strong labels, active states |
| Button / Link | Geist | 14px (0.88rem) | 500 | 1.43 | normal | Buttons, links, captions |
| Button Small | Geist | 14px (0.88rem) | 400 | 1.00 (tight) | normal | Compact buttons |
| Caption | Geist | 12px (0.75rem) | 400–500 | 1.33 | normal | Metadata, tags |
| Mono Body | Geist Mono | 16px (1.00rem) | 400 | 1.50 | normal | Code blocks |
| Mono Caption | Geist Mono | 13px (0.81rem) | 500 | 1.54 | normal | Code labels |
| Mono Small | Geist Mono | 12px (0.75rem) | 500 | 1.00 (tight) | normal | `text-transform: uppercase`, technical labels |
| Micro Badge | Geist | 7px (0.44rem) | 700 | 1.00 (tight) | normal | `text-transform: uppercase`, tiny badges |

### Principles
- **Compression as identity**: Geist Sans在展示尺寸使用-2.4px至-2.88px的字间距——这是所有主要设计系统中最激进的负追踪。这创造出感觉像"压缩"过的文本，就像为生产优化过的代码。随着尺寸减小，追踪逐渐放宽：32px下-1.28px，24px下-0.96px，16px下-0.32px，14px恢复正常。
- **Ligatures everywhere**: 每个Geist文字元素都启用OpenType `"liga"`。连字不是装饰性的——它们是结构性的，创造更紧凑、更高效的字形组合。
- **Three weights, strict roles**: 400（正文/阅读）、500（UI/交互）、600（标题/强调）。除微小的微徽章外不使用粗体（700）。这个窄字重范围通过大小和追踪创造层次，而不是字重。
- **Mono for identity**: 使用`"tnum"`或`"liga"`的大写Geist Mono充当"开发者控制台"的声音——紧凑的技术标签，连接营销网站和产品体验。

## 4. Component Stylings

### Buttons

**Primary White (Shadow-bordered)**
- Background: `#ffffff`
- Text: `#171717`
- Padding: 0px 6px (minimal — content-driven width)
- Radius: 6px (subtly rounded)
- Shadow: `rgb(235, 235, 235) 0px 0px 0px 1px` (ring-border)
- Hover: background shifts to `var(--ds-gray-1000)` (dark)
- Focus: `2px solid var(--ds-focus-color)` outline + `var(--ds-focus-ring)` shadow
- Use: Standard secondary button

**Primary Dark (Inferred from Geist system)**
- Background: `#171717`
- Text: `#ffffff`
- Padding: 8px 16px
- Radius: 6px
- Use: Primary CTA ("Start Deploying", "Get Started")

**Pill Button / Badge**
- Background: `#ebf5ff` (tinted blue)
- Text: `#0068d6`
- Padding: 0px 10px
- Radius: 9999px (full pill)
- Font: 12px weight 500
- Use: Status badges, tags, feature labels

**Large Pill (Navigation)**
- Background: transparent or `#171717`
- Radius: 64px–100px
- Use: Tab navigation, section selectors

### Cards & Containers
- Background: `#ffffff`
- Border: via shadow — `rgba(0, 0, 0, 0.08) 0px 0px 0px 1px`
- Radius: 8px (standard), 12px (featured/image cards)
- Shadow stack: `rgba(0,0,0,0.08) 0px 0px 0px 1px, rgba(0,0,0,0.04) 0px 2px 2px, #fafafa 0px 0px 0px 1px`
- Image cards: `1px solid #ebebeb` with 12px top radius
- Hover: subtle shadow intensification

### Inputs & Forms
- Radio: standard styling with focus `var(--ds-gray-200)` background
- Focus shadow: `1px 0 0 0 var(--ds-gray-alpha-600)`
- Focus outline: `2px solid var(--ds-focus-color)` — consistent blue focus ring
- Border: via shadow technique, not traditional border

### Navigation
- Clean horizontal nav on white, sticky
- Vercel logotype left-aligned, 262x52px
- Links: Geist 14px weight 500, `#171717` text
- Active: weight 600 or underline
- CTA: dark pill buttons ("Start Deploying", "Contact Sales")
- Mobile: hamburger menu collapse
- Product dropdowns with multi-level menus

### Image Treatment
- Product screenshots with `1px solid #ebebeb` border
- Top-rounded images: `12px 12px 0px 0px` radius
- Dashboard/code preview screenshots dominate feature sections
- Soft gradient backgrounds behind hero images (pastel multi-color)

### Distinctive Components

**Workflow Pipeline**
- Three-step horizontal pipeline: Develop → Preview → Ship
- Each step has its own accent color: Blue → Pink → Red
- Connected with lines/arrows
- The visual metaphor for Vercel's core value proposition

**Trust Bar / Logo Grid**
- Company logos (Perplexity, ChatGPT, Cursor, etc.) in grayscale
- Horizontal scroll or grid layout
- Subtle `#ebebeb` border separation

**Metric Cards**
- Large number display (e.g., "10x faster")
- Geist 48px weight 600 for the metric
- Description below in gray body text
- Shadow-bordered card container

## 5. Layout Principles

### Spacing System
- Base unit: 8px
- Scale: 1px, 2px, 3px, 4px, 5px, 6px, 8px, 10px, 12px, 14px, 16px, 32px, 36px, 40px
- Notable gap: jumps from 16px to 32px — no 20px or 24px in primary scale

### Grid & Container
- Max content width: approximately 1200px
- Hero: centered single-column with generous top padding
- Feature sections: 2–3 column grids for cards
- Full-width dividers using `border-bottom: 1px solid #171717`
- Code/dashboard screenshots as full-width or contained with border

### Whitespace Philosophy
- **Gallery emptiness**: 各区块之间大量垂直间距（80px–120px+）。空白本身就是设计——传达Vercel无需证明什么，也无需隐藏什么。
- **Compressed text, expanded space**: 标题上激进的负字间距被周围慷慨的留白所平衡。文字是密集的；周围的留白是广阔的。
- **Section rhythm**: 白色区块与白色区块交替——区块之间没有颜色变化。分隔仅通过边框（阴影边框）和间距来实现。

### Border Radius Scale
- Micro (2px): Inline code snippets, small spans
- Subtle (4px): Small containers
- Standard (6px): Buttons, links, functional elements
- Comfortable (8px): Cards, list items
- Image (12px): Featured cards, image containers (top-rounded)
- Large (64px): Tab navigation pills
- XL (100px): Large navigation links
- Full Pill (9999px): Badges, status pills, tags
- Circle (50%): Menu toggle, avatar containers

## 6. Depth & Elevation

| Level | Treatment | Use |
|-------|-----------|-----|
| Flat (Level 0) | No shadow | Page background, text blocks |
| Ring (Level 1) | `rgba(0,0,0,0.08) 0px 0px 0px 1px` | Shadow-as-border for most elements |
| Light Ring (Level 1b) | `rgb(235,235,235) 0px 0px 0px 1px` | Lighter ring for tabs, images |
| Subtle Card (Level 2) | Ring + `rgba(0,0,0,0.04) 0px 2px 2px` | Standard cards with minimal lift |
| Full Card (Level 3) | Ring + Subtle + `rgba(0,0,0,0.04) 0px 8px 8px -8px` + inner `#fafafa` ring | Featured cards, highlighted panels |
| Focus (Accessibility) | `2px solid hsla(212, 100%, 48%, 1)` outline | Keyboard focus on all interactive elements |

**Shadow Philosophy**: Vercel可以说拥有现代网页设计中最复杂的阴影系统。Vercel不是以传统Material Design的方式使用阴影来提升，而是使用多值阴影堆叠，其中每一层都有明确的架构目的：一层创建"边框"（0px扩散，1px），另一层增加环境柔和度（2px模糊），另一层处理远距离深度（8px模糊配合负扩散），内环（`#fafafa`）创造出使卡片从内部"发光"的微妙高光。这种分层方法意味着卡片感觉是构建出来的，而不是漂浮的。

### Decorative Depth
- Hero gradient: soft, pastel multi-color gradient wash behind hero content (barely visible, atmospheric)
- Section borders: `1px solid #171717` (full dark line) between major sections
- No background color variation — depth comes entirely from shadow layering and border contrast

## 7. Do's and Don'ts

### Do
- Use Geist Sans with aggressive negative letter-spacing at display sizes (-2.4px to -2.88px at 48px)
- Use shadow-as-border (`0px 0px 0px 1px rgba(0,0,0,0.08)`) instead of traditional CSS borders
- Enable `"liga"` on all Geist text — ligatures are structural, not optional
- Use the three-weight system: 400 (body), 500 (UI), 600 (headings)
- Apply workflow accent colors (Red/Pink/Blue) only in their workflow context
- Use multi-layer shadow stacks for cards (border + elevation + ambient + inner highlight)
- Keep the color palette achromatic — grays from `#171717` to `#ffffff` are the system
- Use `#171717` instead of `#000000` for primary text — the micro-warmth matters

### Don't
- Don't use positive letter-spacing on Geist Sans — it's always negative or zero
- Don't use weight 700 (bold) on body text — 600 is the maximum, used only for headings
- Don't use traditional CSS `border` on cards — use the shadow-border technique
- Don't introduce warm colors (oranges, yellows, greens) into the UI chrome
- Don't apply the workflow accent colors (Ship Red, Preview Pink, Develop Blue) decoratively
- Don't use heavy shadows (> 0.1 opacity) — the shadow system is whisper-level
- Don't increase body text letter-spacing — Geist is designed to run tight
- Don't use pill radius (9999px) on primary action buttons — pills are for badges/tags only
- Don't skip the inner `#fafafa` ring in card shadows — it's the glow that makes the system work

## 8. Responsive Behavior

### Breakpoints
| Name | Width | Key Changes |
|------|-------|-------------|
| Mobile Small | <400px | Tight single column, minimal padding |
| Mobile | 400–600px | Standard mobile, stacked layout |
| Tablet Small | 600–768px | 2-column grids begin |
| Tablet | 768–1024px | Full card grids, expanded padding |
| Desktop Small | 1024–1200px | Standard desktop layout |
| Desktop | 1200–1400px | Full layout, maximum content width |
| Large Desktop | >1400px | Centered, generous margins |

### Touch Targets
- Buttons use comfortable padding (8px–16px vertical)
- Navigation links at 14px with adequate spacing
- Pill badges have 10px horizontal padding for tap targets
- Mobile menu toggle uses 50% radius circular button

### Collapsing Strategy
- Hero: display 48px → scales down, maintains negative tracking proportionally
- Navigation: horizontal links + CTAs → hamburger menu
- Feature cards: 3-column → 2-column → single column stacked
- Code screenshots: maintain aspect ratio, may horizontally scroll
- Trust bar logos: grid → horizontal scroll
- Footer: multi-column → stacked single column
- Section spacing: 80px+ → 48px on mobile

### Image Behavior
- Dashboard screenshots maintain border treatment at all sizes
- Hero gradient softens/simplifies on mobile
- Product screenshots use responsive images with consistent border radius
- Full-width sections maintain edge-to-edge treatment

## 9. Agent Prompt Guide

### Quick Color Reference
- Primary CTA: Vercel Black (`#171717`)
- Background: Pure White (`#ffffff`)
- Heading text: Vercel Black (`#171717`)
- Body text: Gray 600 (`#4d4d4d`)
- Border (shadow): `rgba(0, 0, 0, 0.08) 0px 0px 0px 1px`
- Link: Link Blue (`#0072f5`)
- Focus ring: Focus Blue (`hsla(212, 100%, 48%, 1)`)

### Example Component Prompts
- "Create a hero section on white background. Headline at 48px Geist weight 600, line-height 1.00, letter-spacing -2.4px, color #171717. Subtitle at 20px Geist weight 400, line-height 1.80, color #4d4d4d. Dark CTA button (#171717, 6px radius, 8px 16px padding) and ghost button (white, shadow-border rgba(0,0,0,0.08) 0px 0px 0px 1px, 6px radius)."
- "Design a card: white background, no CSS border. Use shadow stack: rgba(0,0,0,0.08) 0px 0px 0px 1px, rgba(0,0,0,0.04) 0px 2px 2px, #fafafa 0px 0px 0px 1px. Radius 8px. Title at 24px Geist weight 600, letter-spacing -0.96px. Body at 16px weight 400, #4d4d4d."
- "Build a pill badge: #ebf5ff background, #0068d6 text, 9999px radius, 0px 10px padding, 12px Geist weight 500."
- "Create navigation: white sticky header. Geist 14px weight 500 for links, #171717 text. Dark pill CTA 'Start Deploying' right-aligned. Shadow-border on bottom: rgba(0,0,0,0.08) 0px 0px 0px 1px."
- "Design a workflow section showing three steps: Develop (text color #0a72ef), Preview (#de1d8d), Ship (#ff5b4f). Each step: 14px Geist Mono uppercase label + 24px Geist weight 600 title + 16px weight 400 description in #4d4d4d."

### Iteration Guide
1. Always use shadow-as-border instead of CSS border — `0px 0px 0px 1px rgba(0,0,0,0.08)` is the foundation
2. Letter-spacing scales with font size: -2.4px at 48px, -1.28px at 32px, -0.96px at 24px, normal at 14px
3. Three weights only: 400 (read), 500 (interact), 600 (announce)
4. Color is functional, never decorative — workflow colors (Red/Pink/Blue) mark pipeline stages only
5. The inner `#fafafa` ring in card shadows is what gives Vercel cards their subtle inner glow
6. Geist Mono uppercase for technical labels, Geist Sans for everything else
