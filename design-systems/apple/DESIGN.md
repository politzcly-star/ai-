# Design System Inspired by Apple

> Category: Media & Consumer
> 消费电子。高级留白，SF Pro，电影感图像。

## 1. Visual Theme & Atmosphere

Apple 的网页语言是一个精密的编辑系统，在画廊般的宁静与零售密度的信息块之间交替。视觉基调保持克制：宽泛的中性画布、安静的界面元素，产品图像几乎承载所有表达重量。界面被设计成"消失"，让硬件、材质和配色方案成为叙事前景。

在分析的五个页面中，节奏一致但并非千篇一律。营销页面（首页和环境页面）使用电影般的黑白章节划分，而商业页面（Store 和 Shop 流程）引入更紧凑的间距、更多实用控件和更密集的卡片堆叠，同时不破坏核心品牌语法。结果是一个具有两种模式的系统：展示模式和交易模式。

排版是稳定器。SF Pro Display 承载英雄图和销售层级，配合紧凑的行高和受控的字间距，而 SF Pro Text 处理产品元数据、导航、筛选器和密集的选择 UI。排版保持低调，但比例范围足够宽以支持广告牌英雄信息和微实用标签。

**核心特征：**
- 二元章节节奏：深黑色场景（`#000000`）与浅中性区域（`#f5f5f7`）交替
- 单一蓝色强调家族用于行动和链接语义（`#0071e3`, `#0066cc`, `#2997ff`）
- 一个系统中的双重操作模式：电影感展示模块和密集商业配置器
- 重度依赖图像和材质效果；UI 元素在视觉上保持纤薄
- 紧凑的标题指标（SF Pro Display，semibold）配合紧凑的正文/链接排版（SF Pro Text）
- 胶囊和圆形几何作为标志性行动语言（`18px` 到 `980px` 和圆形控件）
- 深度使用克制；对比度和表面分离完成大部分层次工作
- 多页颜色块节奏：黑色英雄章节 → 浅中性商品区域 → 实用白色零售表面 → 控件深色微表面

## 2. Color Palette & Roles

> **Source Pages:** `https://www.apple.com/`, `https://www.apple.com/environment/`, `https://www.apple.com/store`, `https://www.apple.com/shop/buy-iphone/iphone-17-pro`, `https://www.apple.com/shop/accessories/all`

### Primary
- **Absolute Black** (`#000000`): 沉浸式英雄图画布、高戏剧性产品章节、深色 UI 锚点。
- **Pale Apple Gray** (`#f5f5f7`): 功能带、比较区块和编辑过渡的主要浅色表面。
- **Near-Black Ink** (`#1d1d1f`): 浅色画布上的主要文字和深色填充控件颜色。

### Secondary & Accent
- **Apple Action Blue** (`#0071e3`): 主要行动填充和聚焦信号品牌强调。
- **Body Link Blue** (`#0066cc`): 针对长文可读性优化的内联链接颜色。
- **High-Luminance Link Blue** (`#2997ff`): 在需要更强对比的较暗场景上使用的明亮链接处理。

### Surface & Background
- **Pure White Canvas** (`#ffffff`): 零售/产品列表背景和密集交易区域。
- **Graphite Surface A** (`#272729`): 深色卡片和媒体控件上下文层。
- **Graphite Surface B** (`#262629`): 用于控件分组的略深暗实用层。
- **Graphite Surface C** (`#28282b`): 抬升的深色支撑表面。
- **Graphite Surface D** (`#2a2a2c`): 在更丰富的暗色场景中用于分隔的最暗抬升层级。

### Neutrals & Text
- **Secondary Neutral Gray** (`#6e6e73`): 正文次要文案、辅助描述、三级元数据。
- **Soft Border Gray** (`#d2d2d7`): 分隔线、微妙轮廓和柔和的实用容器。
- **Mid Border Gray** (`#86868b`): 产品配置和筛选器上下文中更强的字段轮廓。
- **Utility Dark Gray** (`#424245`): 商店上下文中暗-中性文字/表面交叉。

### Semantic & Accent
- **Selection/Focus Signal** (`#0071e3`): 营销和商业上下文中共享的聚焦和选中状态信号。
- **Error/Warning/Success**: 在提取的表面集中没有持续可见的明显语义调色板。

### Gradient System
- 提取的页面主要使用纯色表面。视觉丰富度来自摄影和材质渲染，而非持续的 UI 渐变。

## 3. Typography Rules

### Font Family
- **Display Family:** `SF Pro Display`, 备用字体 `SF Pro Icons, Helvetica Neue, Helvetica, Arial, sans-serif`
- **Text Family:** `SF Pro Text`, 备用字体 `SF Pro Icons, Helvetica Neue, Helvetica, Arial, sans-serif`
- **Usage Split:** Display family 处理英雄/产品标题和销售标题；Text family 处理导航、控件、标签和密集的商业文案。

### Hierarchy
| Role | Size | Weight | Line Height | Letter Spacing | Notes |
|------|------|--------|-------------|----------------|-------|
| Hero Display XL | 80px | 600 | 1.00-1.05 | -1.2px | Environment/store hero scale |
| Hero Display L | 56px | 600 | 1.07 | -0.28px | Homepage hero moments |
| Section Display | 48px | 500-600 | 1.08 | -0.144px | Major chapter headings |
| Product Heading | 40px | 600 | 1.10 | normal | Product and campaign section titles |
| Feature Display | 38px | 600 | 1.21 | 0.152px | Device and merchandising callouts |
| Promo Display | 32px | 300-600 | 1.09-1.13 | 0.128px to 0.352px | Module-level sub-heroes |
| Card/Product Title | 28px | 600 | 1.14 | 0.196px | Tile-level naming and key copy |
| Utility Heading | 24px | 600 | 1.17 | 0.216px / -0.2px | Configurator and grouped content headers |
| Link/Action Heading | 21px | 600 | 1.14-1.38 | 0.231px | Larger promotional links |
| Subhead | 19px | 600 | 1.21 | 0.228px | Compact section intros |
| Body Primary | 17px | 400 | 1.47 | -0.374px | Standard body and retail descriptions |
| Body Emphasis | 17px | 600 | 1.24 | -0.374px | Emphasized labels and key values |
| Control Label | 14px | 400-600 | 1.29-1.47 | -0.224px | Buttons, helper labels, compact nav text |
| Micro UI | 12px | 400-600 | 1.00-1.33 | -0.12px | Fine print, micro labels |
| Legal/Meta | 10px | 400 | 1.30-1.47 | -0.08px | Dense metadata and legal support text |

### Principles
- **跨页面类型的连续性:** 相同的排版 DNA 跨越电影感发布和产品购买流程，防止营销与商业之间的品牌分裂。
- **比例压缩:** Display 层使用紧凑的行高和受控的字间距以产生机械感和产品优先感。
- **零售深度时可读性密度:** SF Pro Text 在紧凑性和足够垂直节奏之间取得平衡，以适应长产品列表和选项矩阵。
- **测量字重阶梯:** 600 是主要强调字重；700 选择性出现；300 少量使用以在较大行中形成对比。

### Note on Font Substitutes
- 最接近的免费替代品：文本密集实现用 `Inter`，标题用比例接近 `SF Pro Display` 的 `Inter Tight` 近似。
- 替换时，稍微增加正文字号的行高（+0.02 到 +0.06）并减少负字间距强度以保持可读性。

## 4. Component Stylings

### Buttons
- **Primary Fill Action:** `#0071e3` 背景, `#ffffff` 文字, 8px 圆角, 紧凑水平 padding（通常 8px 15px）。用于决定性的购买/进展行动。
- **Dark Fill Action:** `#1d1d1f` 背景, `#ffffff` 文字, 8px 圆角。当浅色表面需要克制的高对比度主要行动时使用。
- **Pill/Capsule Action Family:** 大胶囊行动 `18px`-`56px` 圆角和极端胶囊链接 `980px`。建立 Apple 柔和但精确的行动号召轮廓。
- **Utility Filter/Button Shells:** 浅色外壳（`#fafafc` 或半透明白色）配微妙灰色边框（`#d2d2d7` / `#86868b`）用于密集配置上下文。
- **Pressed Behavior:** 激活控件通常缩小比例或稍微变换填充以指示物理按压确认。

### Cards & Containers
- **Editorial/Product Cards:** `#f5f5f7` 或白色区域上的浅色卡片，最小边框和图像优先构图。
- **Dark Utility Cards:** 石墨层级（`#272729` 到 `#2a2a2c`）用于覆盖层、媒体控件和深色上下文模块。
- **Configurator Panels:** 圆角容器（通常 12px-18px）具有清晰但克制的边框定义。
- **Carousel/Spotlight Modules:** 更大的圆角外壳（`28px`-`36px`）用于精选内容通道。

### Inputs & Forms
- **Retail Input Fields:** 半透明或白色背景，深色文字（`#1d1d1f`），边框主导的容器（`#86868b`）。
- **Selection Controls:** 圆形/切换式控件几何在产品选择界面中频繁出现。
- **Density Strategy:** 表单字段在视觉上保持安静，以保持设备图像和价格层级主导。

### Navigation
- **Global Marketing Nav:** 紧凑的深色半透明栏，配小型文字链接和克制的图标。
- **Store/Sub-shop Nav Layers:** 用于类别和产品缩窄的额外实用栏、芯片和分段控件。
- **Link Hierarchy:** 链接蓝色保持主要交互信号，而中性文字支持密集导航集。

### Image Treatment
- **Object-First Photography:** 硬件和配件在受控实心表面上作为前景。
- **High-fidelity finish rendering:** 反光/材质细节是视觉说服的核心。
- **Mixed framing:** 满屏英雄场景与圆角零售卡片和紧凑裁剪的销售缩略图共存。

### Other Distinctive Components
- **Product Configurator Matrix:** 结合芯片、单选风格控件和上下文定价/摘要块的选项堆叠和选择器。
- **Carousel Control Dots/Arrows:** 用于画廊进度的柔和覆盖中的圆形控件词汇。
- **Environment Story Panels:** 将编辑排版与电影感产品/环境视觉混合的叙事章节。

## 5. Layout Principles

### Spacing System
- Base unit 实际上是 `8px`，但系统支持密集微步以实现精确对齐。
- 跨页面频繁重用的间距值：`2`, `4`, `6`, `7`, `8`, `9`, `10`, `12`, `14`, `17`, `20` px。
- 跨营销和零售流程可见的通用节奏常数：`8px` 单位脚手架配 `14-20px` 组件 padding 和列表间距的实用间隔。

### Grid & Container
- **展示页面:** 带宽泛水平透气空间的大中央列和全宽颜色章节。
- **商业页面:** 更紧凑的多列产品和控件网格，频繁模块化堆叠。
- **Container behavior:** 桌面宽度下受约束的可读核心配宽外边距。

### Whitespace Philosophy
- **Scene pacing:** 主要视觉章节使用宽泛的上下透气空间。
- **Information compaction where needed:** 零售页面刻意压缩间距以在每个视口暴露更多可操作信息。
- **Contrast-led separation:** 章节转换更多依赖表面变化而非装饰分隔符。

### Border Radius Scale
- **5px:** 微小实用链接/标签和小型小型外壳。
- **8px-12px:** 标准控件和紧凑字段。
- **16px-18px:** 卡片、模块框架和商业面板。
- **28px-36px:** 较大模块和聚焦容器。
- **56px / 100px / 980px:** 胶囊、大药丸和标志性拉长 CTA 形式。
- **50%:** 圆形媒体和选择控件。

## 6. Depth & Elevation

| Level | Treatment | Use |
|-------|-----------|-----|
| Level 0 | Flat neutral surfaces (`#ffffff`, `#f5f5f7`, `#000000`) | 主要叙事和产品舞台 |
| Level 1 | Subtle border containment (`#d2d2d7`, `#86868b`) | 筛选器、输入字段、实用卡片 |
| Level 2 | Soft shadow (`rgba(0,0,0,0.08)` to `rgba(0,0,0,0.22)` where present) | 高亮卡片和抬升的商品模块 |
| Level 3 | Dark-surface stepping (`#272729` -> `#2a2a2c`) | 覆盖层、媒体控件、深色实用集群 |
| Accessibility | Blue focus signal (`#0071e3`) | 键盘和选择强调 |

深度被刻意克制。Apple 更倾向于色调对比、表面步进和构图层级，而非重型阴影堆叠。

### Decorative Depth
- 装饰深度主要由摄影真实感和材质渲染创造，而非合成 UI 效果。
- 半透明覆盖层和玻璃般实用栏在导航和控件中提供轻微的大气分层。

## 7. Do's and Don'ts

### Do
- 使用中性三元组（`#000000`, `#f5f5f7`, `#ffffff`）作为结构基础。
- 将蓝色强调保留用于真正的行动和导航语义。
- 保持排版紧凑和刻意，尤其是在展示比例。
- 在控件和关键行动中保持胶囊/圆形几何语言。
- 让产品图像携带视觉戏剧性；保持界面元素低调。
- 在密集零售上下文中使用边框主导的容器而非重型卡片装饰。
- 在展示模块和交易模块之间保持清晰分隔，同时保持核心 token 共享。

### Don't
- 不要引入与 Apple 蓝色竞争的广泛次要强调调色板。
- 不要过度使用阴影、光晕效果或核心 UI 元素中的装饰渐变。
- 不要混用不相关的字体家族或随意放宽字间距。
- 不要将所有角都扁平化为单一圆角；Apple 使用有目的的圆角层级。
- 不要用粗边框或响亮的视觉效果加载商业模块。
- 不要移除深色和浅色章节之间的中性对比节奏。
- 不要将营销和购买流程视为独立的设计系统。

## 8. Responsive Behavior

### Breakpoints
| Name | Width | Key Changes |
|------|-------|-------------|
| Small Mobile | 374px 及以下 | 紧凑的零售控件、单列产品堆叠 |
| Mobile | 375px-640px | 单列模块、紧凑行动行、压缩选择器 |
| Tablet | 641px-833px | 扩展卡片和混合 1-2 列过渡 |
| Tablet Wide | 834px-1023px | 更稳定的多列商品、更大的文字区块 |
| Desktop | 1024px-1240px | 完整零售布局和产品比较结构 |
| Desktop Wide | 1241px-1440px | 营销英雄扩展和更宽的章节间距 |
| Large Desktop | 1441px+ | 最大章节透气空间和宽编辑构图 |

### Touch Targets
- 主要和次要行动通常以适合点击的药丸/按钮几何呈现。
- 圆形媒体和选择控件在移动上下文中与最小可触控意图对齐。
- 密集商业 UI 使用紧凑标签，但通过周围形状 padding 保持清晰的点击区域。

### Collapsing Strategy
- 营销英雄排版在离散层级中缩减，同时保持层级对比。
- 产品和商业网格从多列折叠为堆叠卡片，同时保持选择器可见性。
- 实用导航压缩成更简单的链接/控件分组，同时保留关键行动。
- 选项/配置集群变为垂直顺序以在小屏幕上保持购买流程线性。

### Image Behavior
- 产品图像在断点间保持纵横比和中心性。
- 英雄视觉在移动端保持主导，文字围绕媒体优先级重新定位。
- 零售缩略图通过更紧凑的裁剪逻辑和更密集的卡片堆叠保持可读性。
- 图像主导的模块继续作为布局密度增加时的节奏锚点。

## 9. Agent Prompt Guide

### Quick Color Reference
- Primary action blue: **Apple Action Blue** (`#0071e3`)
- Inline link blue: **Body Link Blue** (`#0066cc`)
- Dark chapter canvas: **Absolute Black** (`#000000`)
- Light chapter canvas: **Pale Apple Gray** (`#f5f5f7`)
- Primary text on light: **Near-Black Ink** (`#1d1d1f`)
- Secondary text: **Secondary Neutral Gray** (`#6e6e73`)
- Retail border soft: **Soft Border Gray** (`#d2d2d7`)
- Retail border strong: **Mid Border Gray** (`#86868b`)

### Example Component Prompts
- "Design an Apple-style product hero on a black canvas (`#000000`) with SF Pro Display semibold headline (48-56px), concise supporting copy, and two capsule CTAs using `#0071e3` and `#1d1d1f`."
- "Create a commerce configuration panel on white (`#ffffff`) with 18px rounded cards, `#86868b` border fields, SF Pro Text 17px body copy, and compact option selectors."
- "Build a merchandising card grid alternating `#f5f5f7` and white surfaces, with image-first cards, restrained shadows, and 14-17px SF Pro Text metadata."
- "Generate a carousel control cluster using circular buttons (50% radius), muted gray overlays, and clear active feedback for gallery navigation."
- "Compose a mixed marketing + retail page rhythm: dark showcase chapter -> light feature chapter -> dense product list module while keeping blue accents only for actions and links."

### Iteration Guide
1. 先锁定中性基础（`#000000`, `#f5f5f7`, `#ffffff`）再调整强调色。
2. 保持蓝色强调稀缺和有目的；如果一切都是蓝色，层级就会崩溃。
3. 按此顺序调整排版：展示比例、正文可读性、微标签。
4. 按组件类别匹配圆角（字段、卡片、胶囊、圆形）而非一刀切的圆角。
5. 从展示区域移至商业区域时逐渐增加密度。
6. 每次修订后验证产品图像仍然是最强的视觉层。

### Known Gaps
- 在提取的页面集中，明显的语义状态颜色（error/warning/success）未持续可见。
- 一些交互微状态因模块而异，未表示为通用系统 token。
- 少数零售模块暴露了不跨所有五个页面出现的上下文特定排版覆盖。
