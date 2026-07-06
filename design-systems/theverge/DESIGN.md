# Design System Inspired by The Verge

> Category: Media & Consumer
> 科技编辑媒体。酸薄荷和紫外强调，Manuka 展示，锐舞传单故事瓦片。

## 1. Visual Theme & Atmosphere

The Verge 2024 年改版就像有人把康泰纳仕杂志接上了芯片音乐声卡。画布几乎是黑色（`#131313`），标题由厚重得离谱的展示字体（Manuka）构建，最大达 107px，整页布满酸薄荷 `#3cffd0` 和紫外色 `#5200ff`，它们更像是警示胶带而非品牌色彩。故事瓦片不是安静灰卡——而是饱和、边缘出血的色块（黄、粉、橙、蓝、紫），看起来像粘贴排列成时间线的锐舞传单。氛围是"开发者控制台遇见俱乐部之夜遇见科技小报"：严肃到可以报道国会听证会，响亮到可以评测合成器。

让这个系统无可置疑的是 **StoryStream** 时间线：一个垂直信息流，每个帖子都是一个圆角矩形——通常是 20–40px 圆角——边缘到边缘填充颜色，用细边框框住，左侧轨道上有 mono 大写时间戳。故事不漂浮在网格上；它们堆叠在虚线垂直规则上，像 git log 中的提交一样。在此之上，巨大的 **"The Verge"** 标志主导报头，以英雄规模使用 Manuka，让读者在任何标题加载前就知道这是编辑领地，而非模板。

首页没有"浅色模式"——深色画布就是产品，唯一出现调色板反转的时候是单个故事瓦片采用薄荷色或黄色填充时。深度几乎完全是扁平的：**1px 毛发边框**（`#ffffff`、`#3cffd0` 或 `##5200ff`）做着 Material 风格网站阴影的工作。每个容器要么是带 1px 轮廓的 `#131313`，要么是饱和强调色块，要么是板岩灰 `#2d2d2d` 次要表面。

**核心特征：**
- 近黑编辑画布（`#131313`）作为默认表面——首页无浅色模式
- 酸薄荷 `#3cffd0` + 紫外 `#5200ff` 作为警示胶带强调，从不安静地作为背景冲洗
- 巨型 Manuka 展示标题高达 107px——主流科技媒体中最响亮的字体动作
- 圆角胶囊卡一切：20/24/30/40px 圆角，绝不方正
- 深色页面上的饱和色块故事瓦片（薄荷、紫、黄、粉、橙、电蓝）
- 时间线"StoryStream"信息流，带 mono 大写时间戳而非传统杂志网格
- 扁平深度——白色、薄荷、紫色的 1px 边框做着其他地方阴影的工作

## 2. Color Palette & Roles

### Primary (Brand Hazards)
- **Jelly Mint** (`#3cffd0`)：The Verge 的标志性酸薄荷强调。用于 CTA 按钮填充、链接下划线、活跃标签边框和高关注度故事瓦片背景。将其视为霓虹安全漆的视觉等价物——仅应用于屏幕上最重要的元素。
- **Verge Ultraviolet** (`#5200ff`)：互补品牌警示。用于次要色块瓦片、促销跨度，偶尔用于轮廓按钮。常以 0.9 透明度应用以软化其阴极强度。

### Secondary & Accent
- **Console Mint Border** (`#309875`)：深薄荷变体，用于纯薄荷会过度饱和的卡片轮廓和按钮边框。
- **Deep Link Blue** (`#3860be`)：链接*悬停*颜色——蓝出现的唯一时刻。它替换每个链接样式上的悬停薄荷/白/黑。
- **Focus Cyan** (`#1eaedb`)：保留用于按钮焦点环。仅在键盘焦点状态显示。
- **Purple Rule** (`#3d00bf`)：深紫外变体，用作 StoryStream `<li>` 项上的垂直边框。

### Surface & Background
- **Canvas Black** (`#131313`)：整个首页的默认深色表面。几乎是但不全是纯黑——有足够的温暖使其感觉像印刷报纸底片而非 OLED 虚空。
- **Surface Slate** (`#2d2d2d`)：次要卡片背景，用于不需要饱和色块的故事瓦片。
- **Image Frame** (`#313131`)：包裹内联图像的 1px 边框。
- **Hazard White** (`#ffffff`)：用作故事瓦片填充、按钮边框和主要文字。当白色作为大块出现时，这是编辑决定——对那个瓦片的"聚光灯"。
- **Absolute Black** (`#000000`)：保留用于薄荷/黄/白瓦片上的文字——唯一出现的地方。

### Neutrals & Text
- **Primary Text** (`#ffffff`)：画布上的标题和展示文字。
- **Secondary Text** (`#949494`)：署名、时间戳、图片署名。中灰锚定元数据层。
- **Muted Text** (`#e9e9e9`)：深板岩按钮上的按钮文字。略偏白以减少屏幕眩光。
- **Inverted Text** (`#131313`)：仅用于强调瓦片（薄荷、黄、白）以保持对比度可读。

### Semantic & Accent
- **Focus Ring** (`#1eaedb`)：仅键盘焦点。
- **Overlay Black** (`rgba(0, 0, 0, 0.33)`)：微妙 1px 环，用作堆叠卡片上安静的阴影替代。
- **Dim Gray** (`#8c8c8c`)：活跃/按压按钮背景——"按下"状态。

### Gradient System
The Verge 使用**零装饰渐变**。唯一的渐变式处理是从饱和强调故事瓦片（薄荷/紫/黄）回到行间 `#131313` 画布的过渡。颜色以纯色块应用，而非冲洗。这是一个刻意的选择——网站的警示胶带视觉标识如果有任何淡出就会瓦解。

## 3. Typography Rules

### Font Family
- **Manuka** (Klim Type Foundry) — fallback: Impact, Helvetica。The Verge 标志和特色标题的标志性展示字体。厚重字重（900）工业无衬线体，姿态紧凑、近乎运动感。在首页运行 60–107px，绝不小于此。
- **PolySans** (PanGram Pangram / Nikolas Wrobel) — fallback: Helvetica, Arial。UI 和次要标题主力。覆盖系统全范围的字重 300 / 500 / 700——从 kicker 说明文字到正文 deck 的所有内容。
- **PolySans Mono** — fallback: Courier New, Courier。其等宽兄弟，专用于全大写标签：kicker、时间戳、类别标签、按钮标签。这种 mono 大写用法是 Manuka 之后第二可识别的 Verge 细节。
- **FK Roman Standard** (Florian Karsten) — fallback: Georgia。衬线体，用于特定正文/说明处理的少量场合（文章节选、某些评测引用）。为 PolySans 堆栈添加"印刷杂志"对位。
- **Roboto** — fallback: `-apple-system`, `system-ui`。小部件和遗留模块的实用 UI 字体。

### Hierarchy

| Role | Font | Size | Weight | Line Height | Letter Spacing | Notes |
|---|---|---|---|---|---|---|
| Hero Wordmark / Display | Manuka | 107px / 6.69rem | 900 | 0.80 | 1.07px | 页面顶部 "The Verge" 标志和特色标题 |
| Secondary Display | Manuka | 90px / 5.63rem | 900 | 0.80 | — | 部分级特色标题 |
| Tertiary Display | Manuka | 60px / 3.75rem | 900 | 0.80 | — | 内联特色调用 |
| Large Headline | PolySans | 34px / 2.13rem | 700 | 1.00 | — | 部分和模块标题 |
| Heading Wide | PolySans | 32px / 2.00rem | 400 | 1.10 | 0.32px | 副英雄、促销单元 |
| Heading Medium | PolySans | 24px / 1.50rem | 700 | 1.00 | — | 主信息流中的故事瓦片标题 |
| Heading Small | PolySans | 20px / 1.25rem | 700 | 1.00 | — | 紧凑瓦片标题 |
| Light Capitalized Label | PolySans | 19px / 1.19rem | 300 | 1.20 | 1.9px | 细字重大写眉毛——独特的 Verge 动作 |
| All-Caps Label XL | PolySans | 18px / 1.13rem | 400 | 1.10 | 1.8px | 全大写部分 kicker |
| Bold Body | PolySans | 16px / 1.00rem | 700 | 1.00 | — | Deck 中的强调 |
| Body Relaxed | PolySans | 16px / 1.00rem | 500 | 1.60 | — | 长篇阅读正文 |
| Inline Label | PolySans | 15px / 0.94rem | 400 | 1.20 | 0.15px | UI 标签和次要标题 |
| Body Compact | PolySans | 13px / 0.81rem | 400 | 1.60 | — | 次要说明和 deck |
| Eyebrow All-Caps | PolySans | 12px / 0.75rem | 400 | 1.30 | 1.8px | 瓦片标题上方的大写 kicker |
| Tag Label | PolySans | 12px / 0.75rem | 400 | 1.20 | 0.72px | 全大写类别标签 |
| Caption Micro | PolySans | 11px / 0.69rem | 400 | 1.20 | 1.1px | 全大写署名 |
| Meta Nano | PolySans | 10px / 0.63rem | 500 | 1.40 | 1.5px | 全大写时间戳微文字 |
| Mono Button Label | PolySans Mono | 12px / 0.75rem | 600 | 2.00 | 1.5px | 全大写按钮文字，非常开放的行距 |
| Mono Timestamp | PolySans Mono | 11px / 0.69rem | 500/600 | 1.20 | 1.1–1.8px | 全大写 StoryStream 时间戳 |
| Serif Body | FK Roman Standard | 16px / 1.00rem | 400 | 1.30 | -0.16px | 评测 deck、印刷声音节选 |
| Serif Caption | FK Roman Standard | 20px / 1.25rem | 400 | 1.20 | — | 杂志风格引用 |

### Principles
- **Manuka 永远是英雄，绝非 UI。** 如果你看到 Manuka 小于 60px，你看到的是 bug。它的存在是为了*喊出品牌*，而非给按钮贴标签。
- **PolySans 是主力，PolySans Mono 是其制服兄弟。** Mono 专用于全大写标签、时间戳、标签和某些按钮。小写 mono 在此系统中不存在。
- **细字重（300）大写标题**是独特的 Verge 动作。19–20px 字重 300 加 1.9px 追踪创造"时尚杂志低语"与上方 107px Manuka 喊叫形成对比。这种低语 vs 喊叫对比是排版的指纹。
- **字间距有两个档位**：正数（0.72–1.9px）用于全大写 mono 和 sans 标签，负数（`-0.16px`）用于罕见的衬线出现，几乎正数（0.32px、1.07px）用于巨型展示。普通 0 字间距很少见。
- **FK Roman Standard 是编辑例外，非规则。** 将其保留用于长篇印刷声音时刻——评测、评论家引用、报头随笔。绝不要在 UI 中使用。
- **行高很紧**（0.80–1.30）用于每个展示和标签，仅正文阅读和 mono 按钮标签放松（1.60–2.00）。行距跳跃是刻意的——它给页面"电报自动收报机"节奏。

### Note on Font Substitutes
Manuka 展示（107px、90px、60px）的 0.80 行高假设是 **Klim Type Foundry 的专有 Manuka 字体**，它有大尺度运动姿态设计的激进垂直度量。如果你用宽度量开源压缩展示如 **Anton**、**Oswald**、**Bebas Neue** 或 **Archivo Black** 替代，放松展示行高约 **+0.10 到 +0.15** 以防止上伸/下伸冲突（如 0.80 → 0.95）。PolySans 替代品（Space Grotesk、DM Sans、Hanken Grotesk）在标记值下无需调整即可工作——它们的度量足够接近。PolySans Mono 替代品（Space Mono、JetBrains Mono）和 FK Roman 替代品（Newsreader、Literata）也无需调整即可工作。

## 4. Component Stylings

### Buttons

**Primary — Jelly Mint Pill**
- Background: `#3cffd0` (Jelly Mint)
- Text: `#000000` (Absolute Black), PolySans 16px / 700 或 PolySans Mono 12px / 600 UPPERCASE
- Border: none (pure fill)
- Border radius: `24px` — fully rounded pill
- Padding: `10px 24px`
- Outline: `none` at rest
- Hover: background shifts to `rgba(255, 255, 255, 0.2)` (translucent white), text stays black, adds a 1px `#c2c2c2` ring shadow
- Active: background `rgba(140, 140, 140, 0.87)`, opacity `0.5`, ring shadow `#8c8c8c`
- Focus: background `#1eaedb`, white text, 1px solid `#0500ff` border, translucent white focus ring
- Transition: ~180ms ease on background and shadow

**Secondary — Dark Slate Pill**
- Background: `#2d2d2d` (Surface Slate)
- Text: `#e9e9e9` (Muted Text), PolySans 16px / 400
- Border: none
- Border radius: `24px`
- Padding: `10px 24px`
- Outline: `rgb(233, 233, 233) none 0px`
- Hover: same translucent white invert as primary — `rgba(255, 255, 255, 0.2)` bg, black text, 1px `#c2c2c2` ring
- Focus: same cyan focus treatment as primary

**Tertiary — Outlined Mint**
- Background: transparent
- Text: `#3cffd0`, PolySans Mono 12px / 600 UPPERCASE, 1.5px tracking
- Border: `1px solid #3cffd0`
- Border radius: `40px` — larger pill for secondary outline style
- Padding: ~`10px 20px`
- Hover: inverts to mint fill, black text
- Transition: 150ms ease

**Outlined Ultraviolet (Promotional)**
- Background: transparent
- Text: `#5200ff` or `#ffffff`
- Border: `1px solid #5200ff`
- Border radius: `30px`
- Used for "Subscribe" or "Join the Stream" style promotional callouts

**Pill Tag (Non-interactive)**
- Background: saturated accent (`#3cffd0`, `#5200ff`, yellow, etc.)
- Text: black or white depending on background luminance
- Border radius: `20px` (tighter radius than buttons — this is the *text pill*)
- Font: PolySans Mono 11px / 600 UPPERCASE, 1.8px tracking
- Padding: ~`4px 10px`

### Cards & Containers

**StoryStream Tile**
- Background: either `#131313` + 1px white border, OR a saturated accent fill (mint, purple, yellow, pink, orange, white)
- Border radius: `20px` (standard) or `24px` (feature)
- Border: `1px solid #ffffff` (on dark) or `0px 0px 1px solid #3cffd0` (on mint) or nothing (on saturated fill)
- Padding: ~24–32px interior
- Hover: no lift, no scale — the headline text color transitions from white to `#3860be` (deep link blue)
- Transition: 150ms ease on color only

**Feature Card (Top Story)**
- Background: `#131313` with 1px hairline border, OR full-bleed color accent
- Border radius: `24px`
- Padding: 32px+
- Image inside: clipped to match the outer radius (`3px` or `4px` inner radius when nested)
- Hover: text color shift only; the image remains static

**StoryStream Rail (Timeline)**
- A vertical dashed or solid rule (1px `#3d00bf` or `#ffffff`) runs along the left edge of each item, marking the timeline spine
- Timestamps sit on the left rail in PolySans Mono 11px / 500 / UPPERCASE / 1.1px tracking
- Each entry is a pill-cornered rectangle separated from its neighbors by 12–16px vertical gap

### Inputs & Forms
- **Default**: `#131313` background, 1px solid `#ffffff` or `#949494` border, `2px` border radius (tight, newspaper-form feel), PolySans 15px text in `#ffffff`, placeholder in `#949494`.
- **Focus**: border transitions to `#3cffd0` (jelly mint) with optional `1px solid #5200ff` inner ring on deep focus. No glow.
- **Error**: border turns `#5200ff` (ultraviolet — used as error/alert accent here, not the usual red).
- **Transition**: ~150ms ease on border-color.

### Navigation

- **Top nav**: thin `#131313` bar with the Verge wordmark (Manuka) left-aligned, a search icon and a few UPPERCASE mono category links (12–14px, PolySans Mono, 1.5–1.8px tracking), and a single mint-pill CTA (usually "Subscribe") pinned right.
- **Wordmark**: massive on first scroll — the homepage treats the "The Verge" logo as a hero element, not a 32px corner logo.
- **Hover**: every link transitions from `#ffffff` to `#3860be` (deep link blue). No underline — it's a color-only response.
- **Active section**: marked by a 1px mint underline (inset box-shadow `0px -1px 0px 0px inset #3cffd0`)
- **Mobile**: the wordmark shrinks, category nav collapses into a hamburger drawer. Inside the drawer, links are mono-uppercase and stack with 16–20px gaps.

### Image Treatment

- **Aspect ratios**: 16:9 dominates for hero and feature images, 4:3 for mid-feed, 1:1 for thumbnails and author avatars.
- **Corners**: always rounded to match the parent card — `3px`, `4px`, or inherit `20px` / `24px` from the tile.
- **Frame**: 1px `#313131` or `#ffffff` hairline around photography, giving a "contained Polaroid" feel.
- **Full-bleed**: only within the color-block tiles, where the image runs to the padded edge of the accent fill.
- **Hover**: static — no zoom, no scale, no opacity shift. The headline below is the only interactive response.
- **Lazy loading**: `loading="lazy"` on everything below the first fold; eager on the masthead hero only.

### StoryStream Timeline Item (Distinctive)

- Vertical rail line (1px `#3d00bf` or `#ffffff` on `#131313`)
- Mono timestamp on the left in PolySans Mono 11px / UPPERCASE
- Pill-cornered body card (20px radius) with kicker, headline, and optional deck
- Stacked vertically with 12–16px gap, the rail continuing between them
- Often interleaved with full-bleed accent tiles that "break" the timeline rhythm for emphasis

## 5. Layout Principles

### Spacing System
- **Base unit**: 8px.
- **Scale**: 1, 2, 4, 5, 6, 8, 9, 10, 12, 14, 15, 16, 20, 24, 25px.
- **Section padding**: 32–64px vertical between major feed sections. StoryStream items themselves are tighter — 12–16px gaps.
- **Card padding**: 20–32px interior. Feature cards expand to 40–48px.
- **Inline spacing**: kickers sit ~6–10px above headlines; headlines sit ~10–14px above decks; timestamps sit ~6–8px below decks.
- **Micro-scale**: The 2/4/5/6/9/10px values are used inside buttons, pills, and tight label clusters, not in the editorial grid.

### Grid & Container
- **Max width**: ~1280–1300px (dembrandt detected breakpoints at 1200/1280/1300).
- **Column patterns**: a 12-column underlying grid that resolves into 3-column hero + 1-column StoryStream rail + feature panels. The homepage feels freeform because color-block tiles frequently span 2–3 columns on a whim.
- **Container padding**: 24px mobile / 48px desktop on the outer edges.
- **Gutters**: 16–24px between columns, tighter (8–12px) inside StoryStream items.

### Whitespace Philosophy
The Verge treats whitespace like a club DJ treats silence — as a dramatic reset between loud moments. The canvas is so dark and the accents are so saturated that even 32px of empty `#131313` between two tiles acts as a palette cleanser. The page is not airy like Apple or Stripe; it's **paced**, with loud hazard-color blocks interrupting stretches of near-black. Whitespace carries the rhythm, not the elegance.

### Border Radius Scale
- **2px** — inputs, small badges (feels like a typewriter tag)
- **3px** — inline images (just enough to soften against the canvas)
- **4px** — nested card images and small button variants
- **20px** — standard pill cards and color-block tiles
- **24px** — feature tile radius and primary button pill
- **30px** — large promotional buttons
- **40px** — outlined CTA pills (the loudest pill in the system)
- **50%** — avatar circles, icon buttons, and certain round badges

Eight discrete radius values — a **lot** for a single site. This is deliberate: the rhythm between 2px typewriter tags, 20px pill cards, and 40px outlined buttons creates a "nested scale" feel where every component announces its hierarchy through its corners.

## 6. Depth & Elevation

| Level | Treatment | Use |
|---|---|---|
| 0 | No border, no shadow | Default `#131313` canvas text |
| 1 | `rgba(0,0,0,0) 0px 0px 0px 0px inset` (placeholder) | Reset state for interactive elements |
| 2 | `1px solid #ffffff` or `#313131` hairline | Image frames and quiet card outlines |
| 3 | `1px solid #3cffd0` hairline | Active button outlines, focused story tiles |
| 4 | `1px solid #5200ff` hairline | Promotional/alternate state outlines |
| 5 | `rgba(0, 0, 0, 0.33) 0px 0px 0px 1px` | The single "atmospheric" ring — applied to layered cards |
| 6 | `0px -1px 0px 0px inset` (mint/black/white) | Active tab underline — a signature Verge move |
| 7 | Saturated accent fill (`#3cffd0`, `#5200ff`, white, yellow, pink) | Story-tile elevation via color, not shadow |

The Verge's depth philosophy is **color-as-elevation**. When something needs to stand out, it doesn't get a shadow — it gets a mint fill or a 1px hazard-color border. There are 14 shadow entries in the extracted tokens, but all of them are either inset underlines (0px -1px inset) or near-transparent 1px rings — none of them are traditional elevation shadows. The `#131313` canvas stays perfectly flat throughout, and hierarchy is carried by color saturation.

### Decorative Depth
- **1px inset underline** on active tabs/nav links (mint, black, or white depending on context)
- **Subtle `rgba(0, 0, 0, 0.33)` 1px ring** on stacked cards — the only effect that faintly resembles a shadow
- **No gradients, no glows, no atmospheric blurs** anywhere. The hazard-tape aesthetic would break if anything faded softly.

## 7. Do's and Don'ts

### Do
- **Do** use `#131313` as the canvas for every view. There is no light mode.
- **Do** use Jelly Mint (`#3cffd0`) and Verge Ultraviolet (`#5200ff`) as hazard accents — buttons, borders, active states, and saturated color-block tiles.
- **Do** use Manuka exclusively at 60px+ for hero headlines. Treat anything smaller as a bug.
- **Do** round everything: 20px for cards, 24px for feature cards, 30–40px for pill buttons.
- **Do** use PolySans Mono for UPPERCASE labels, timestamps, kickers, and button text. Lowercase mono doesn't exist here.
- **Do** apply 1.5–1.9px letter-spacing to every ALL-CAPS label — this is a Verge signature.
- **Do** use saturated color-block tiles (mint, purple, yellow, pink, orange, white) to elevate a story — never a drop shadow.
- **Do** use `#3860be` (deep link blue) as the hover color on every link, regardless of base color.
- **Do** apply the StoryStream timeline rail (1px dashed/solid `#3d00bf` or white) on feed views.
- **Do** use thin-weight (300) PolySans at 19–20px with 1.9px tracking for "fashion-whisper" capitalized eyebrows — the contrast with the 107px Manuka shout is the whole voice.

### Don't
- **Don't** use a light background. The dark canvas is the product.
- **Don't** add `box-shadow` for elevation. Use 1px borders or saturated accent fills instead.
- **Don't** use square corners. Every interactive and content container is rounded.
- **Don't** use Manuka for UI, buttons, or body copy. It's strictly display.
- **Don't** use lowercase mono. PolySans Mono is always UPPERCASE.
- **Don't** let mint and ultraviolet appear as background washes — they're hazard accents, not canvas tints.
- **Don't** use gradients anywhere. The system is solid color blocks only.
- **Don't** introduce new accent colors outside the declared mint / purple / yellow / pink / orange tile palette.
- **Don't** pair Manuka with FK Roman Standard in the same headline cluster — Manuka is the only display shout, serif pulls are reserved for body moments.
- **Don't** use `#3cffd0` text on a `#131313` background at under 16px — the contrast vibrates at small sizes.

## 8. Responsive Behavior

### Breakpoints

| Name | Width | Key Changes |
|---|---|---|
| Small Mobile | <400px | Single column, Manuka hero scales down to ~48–54px, StoryStream rail collapses to inline timestamps |
| Mobile | 400–549px | Single column, color-block tiles stack full-width, nav is a hamburger drawer |
| Large Mobile | 550–767px | Still single column but padding opens up, tile radii stay at 20px |
| Tablet | 768–1023px | 2-column StoryStream with feature card spanning, wordmark shrinks ~50% |
| Small Desktop | 1024–1179px | Full 3–4 column editorial grid, mint pill CTA restored to nav |
| Desktop | 1180–1299px | Max padding, Manuka wordmark at full hero scale |
| Large Desktop | ≥1300px | Container caps at ~1280–1300px, whitespace expands at the margins, no further scaling |

The dembrandt sweep detected 26 intermediate breakpoints (1300 → 1280 → 1200 → 1181 → 1180 → 1179 → 1024 → 1023 → 901 → 900 → 897 → 896 → 890 → 769 → 768 → 620 → 605 → 600 → 550 → 549 → 530 → 426 → 425 → 400 → 320). The Verge tunes its grid at virtually every major device boundary — an unusually aggressive responsive strategy.

### Touch Targets
- Primary pill buttons are ~44px minimum height (10px vertical padding + 16px text + 2px border) — meets WCAG AA.
- Mono uppercase nav links are smaller (~28–32px tall) — for derivative work, pad to 44px on mobile.
- Circle icon buttons are 40–44px circles, touch-friendly.

### Collapsing Strategy
- **Nav**: wordmark scales from hero (Manuka 60–107px) to ~24–32px on mobile. Category links collapse to a hamburger drawer below 900px.
- **Grid**: 4-col → 3-col → 2-col → 1-col. Feature cards that span 2 columns on desktop reflow to full-width single-column on mobile.
- **Spacing**: section padding tightens from 64px → 32px → 20px. Tile interior padding tightens from 32px → 20px.
- **Type**: Manuka hero scales from 107px to ~48–54px on mobile. PolySans headlines scale from 34px → 24px. Mono labels stay pinned at 11–12px (they don't shrink further or they become unreadable).
- **Color tiles**: accent story blocks never lose saturation on mobile — they just reflow to full width.

### Image Behavior
- Responsive raster via `srcset`, aspect ratios preserved.
- No art-direction swaps — same crop scales across all viewports.
- `loading="lazy"` on everything below the fold, `eager` on the masthead hero.
- Images inside color-block tiles inherit the tile's inner radius (4px or 20px nested).

## 9. Agent Prompt Guide

### Quick Color Reference
- **Primary CTA**: "Jelly Mint (`#3cffd0`)"
- **Background (Canvas)**: "Canvas Black (`#131313`)"
- **Accent (Secondary Hazard)**: "Verge Ultraviolet (`#5200ff`)"
- **Heading Text**: "Hazard White (`#ffffff`)"
- **Body Text**: "Hazard White (`#ffffff`)" (primary) or "Muted Text (`#e9e9e9`)"
- **Secondary Text / Metadata**: "Secondary Text (`#949494`)"
- **Card Border**: "Hazard White (`#ffffff`)" hairline on dark, "Console Mint Border (`#309875`)" on mint variants
- **Link Hover**: "Deep Link Blue (`#3860be`)"

### Example Component Prompts
1. *"Create a StoryStream timeline item on a `#131313` canvas: a 20px-radius rectangle with a 1px solid `#ffffff` border, a PolySans Mono 11px / 600 / UPPERCASE / 1.1px tracking timestamp on the left rail, a 12px PolySans UPPERCASE kicker in mint (`#3cffd0`), and a 24px / 700 PolySans headline in white below. No shadow, no lift — hover only shifts the headline color to `#3860be`."*
2. *"Design a primary subscribe button with a Jelly Mint (`#3cffd0`) fill, black text in PolySans Mono 12px / 600 / UPPERCASE / 1.5px tracking, 24px border radius, 10px × 24px padding. Hover state shifts to `rgba(255, 255, 255, 0.2)` background with a 1px `#c2c2c2` ring shadow, 180ms ease."*
3. *"Build a feature hero with a 107px Manuka 900 headline in white with 1.07px letter-spacing and 0.80 line-height, a thin-weight 300 PolySans 20px capitalized kicker above with 1.9px tracking, on a `#131313` canvas with 64px vertical padding."*
4. *"Create a color-block accent tile filled with Verge Ultraviolet (`#5200ff`) at 0.9 alpha, 24px border radius, white text, a PolySans Mono 11px UPPERCASE category label with 1.5px tracking at the top, and a 32px PolySans 400 capitalized headline with 0.32px tracking below."*
5. *"Design a dark slate secondary button with a `#2d2d2d` background, `#e9e9e9` PolySans 16px text, 24px radius pill shape, 10px × 24px padding. Hover matches the primary button — translucent white `rgba(255, 255, 255, 0.2)` bg with black text."*

### Iteration Guide
When refining existing screens generated with this design system:
1. **Audit the canvas.** If you see a light background anywhere on the homepage, flatten it to `#131313`. There is no light mode.
2. **Audit corners.** Every rectangle should land on 2/3/4/20/24/30/40px or 50%. Square corners break the voice.
3. **Audit shadows.** Strip every `box-shadow` that isn't a 1px inset underline or a 1px hazard-color border. The Verge uses color for elevation, not shadow.
4. **Audit type roles.** Manuka only ≥60px. PolySans Mono only UPPERCASE. PolySans 300 at 19–20px should have 1.9px tracking. FK Roman only for body/magazine moments, never UI.
5. **Audit accent usage.** Mint and ultraviolet should appear as hazard accents — buttons, 1px borders, active underlines, saturated tile fills. If they're appearing as background washes or gradient fades, correct to solid blocks.
6. **Audit labels.** Every kicker, timestamp, category tag, and button label should be ALL CAPS with 1.1–1.9px letter-spacing. Missing tracking = missing voice.
7. **Audit link hover.** Every link, regardless of its base color, should hover to `#3860be` deep link blue with no underline. Any other hover color is drift.
