# Design System Inspired by Stripe

> Category: Fintech & Crypto
> 支付基础设施。标志性紫渐变，weight-300 优雅。

## 1. Visual Theme & Atmosphere

Stripe 的网站是金融科技设计的 gold standard——一个同时做到技术性和奢华性、精确性和温暖性的系统。页面在干净的白色画布（`#ffffff`）上打开，深海军蓝标题（`#061b31`）和标志性紫色（`#533afd`）作为品牌锚点和交互强调色。这不是企业软件冰冷、临床的紫色；它是一种丰富、饱和的紫罗兰，读起来自信和 premium。总体印象是由世界级字体铸造厂重新设计的金融机构。

自定义 `sohne-var` 可变字体是 Stripe 视觉识别的定义元素。每个文字元素启用 OpenType `"ss01"` 样式集，修改字符形状以获得明显的几何、现代感觉。在展示尺寸（48px-56px）时，sohne-var 运行在字重 300——这是标题异常轻盈的字重，创造出空灵、几乎低语的权威感。这与"粗体 Hero 标题" convention 相反；Stripe 的标题感觉它们不需要喊叫。负字距（56px 时 -1.4px，48px 时 -0.96px）将文字收紧为密集、 engineered 的块。在较小尺寸时，系统也使用字重 300，比例减少字距，并通过 `"tnum"` 为财务数据显示表格数字。

真正区分 Stripe 的是其 shadow 系统。与大多数网站的平面或单层方法不同，Stripe 使用多层、蓝色调的阴影：标志性的 `rgba(50,50,93,0.25)` 结合 `rgba(0,0,0,0.1)` 创造出带有凉爽、几乎大气深度的阴影——就像元素漂浮在暮光天空中。主要阴影颜色（50,50,93）的蓝灰色调直接连接到海军蓝-紫色品牌调色板，使即使提升也感觉在品牌上。

**关键特征：**
- 所有文字上的 sohne-var 配 OpenType `"ss01"`——定义品牌字形的自定义样式集
- 字重 300 作为标志性标题字重——轻盈、自信、反传统
- 展示尺寸的负字距（56px 时 -1.4px，向下渐进放松）
- 使用 `rgba(50,50,93,0.25)` 的蓝色调多层阴影——感觉品牌色的提升
- 深海军蓝（`#061b31`）标题而非黑色——温暖、premium、金融级
- 保守的圆角（4px-8px）——没有药丸形状，没有尖锐
- 红宝石（`#ea2261`）和洋红色（`#f96bee`）强调色用于渐变和装饰元素
- `SourceCodePro` 作为代码和技术标签的等宽伴侣

## 2. Color Palette & Roles

### Primary
- **Stripe Purple** (`#533afd`): 主要品牌色、CTA 背景、链接文字、交互高亮。饱和的蓝紫色锚定整个系统。
- **Deep Navy** (`#061b31`): `--hds-color-heading-solid`。主要标题颜色。不是黑色，不是灰色——非常深的蓝色为文字增加温暖和深度。
- **Pure White** (`#ffffff`): 页面背景、卡片表面、深色背景上的按钮文字。

### Brand & Dark
- **Brand Dark** (`#1c1e54`): `--hds-color-util-brand-900`。深靛蓝用于深色区域、页脚背景和沉浸式品牌时刻。
- **Dark Navy** (`#0d253d`): `--hds-color-core-neutral-975`。最暗的中性色——几乎是黑色带蓝色底调以获得最大深度而不刺眼。

### Accent Colors
- **Ruby** (`#ea2261`): `--hds-color-accentColorMode-ruby-icon-solid`。暖红色用于图标、警报和强调元素。
- **Magenta** (`#f96bee`): `--hds-color-accentColorMode-magenta-icon-gradientMiddle`。鲜艳的粉紫色用于渐变和装饰高亮。
- **Magenta Light** (`#ffd7ef`): `--hds-color-util-accent-magenta-100`。用于紫红色卡片和徽章的着色表面。

### Interactive
- **Primary Purple** (`#533afd`): 主要链接颜色、激活状态、选中元素。
- **Purple Hover** (`#4434d4`): 主元素悬停状态的深紫色。
- **Purple Deep** (`#2e2b8c`): `--hds-color-button-ui-iconHover`。图标悬停状态的深紫色。
- **Purple Light** (`#b9b9f9`): `--hds-color-action-bg-subduedHover`。柔和的薰衣草色用于柔和悬停背景。
- **Purple Mid** (`#665efd`): `--hds-color-input-selector-text-range`。范围选择器和输入高亮颜色。

### Neutral Scale
- **Heading** (`#061b31`): 主要标题、导航文字、强标签。
- **Label** (`#273951`): `--hds-color-input-text-label`。表单标签、次要标题。
- **Body** (`#64748d`): 次要文字、描述、说明文字。
- **Success Green** (`#15be53`): 状态徽章、成功指示器（背景/边框 alpha 为 0.2-0.4）。
- **Success Text** (`#108c3d`): 成功徽章文字颜色。
- **Lemon** (`#9b6829`): `--hds-color-core-lemon-500`。警告和高亮强调。

### Surface & Borders
- **Border Default** (`#e5edf5`): 卡片、分隔线和容器的标准边框颜色。
- **Border Purple** (`#b9b9f9`): 按钮和输入上激活/选中状态的边框。
- **Border Soft Purple** (`#d6d9fc`): 次要元素的柔和紫色边框。
- **Border Magenta** (`#ffd7ef`): 紫红色元素的粉色调边框。
- **Border Dashed** (`#362baa`): 下拉区域和占位符元素的虚线边框。

### Shadow Colors
- **Shadow Blue** (`rgba(50,50,93,0.25)`): 标志性——蓝调主阴影颜色。
- **Shadow Dark Blue** (`rgba(3,3,39,0.25)`): 提升元素的更深蓝色阴影。
- **Shadow Black** (`rgba(0,0,0,0.1)`): 深度强化的次要阴影层。
- **Shadow Ambient** (`rgba(23,23,23,0.08)`): 柔和的环境阴影用于微妙提升。
- **Shadow Soft** (`rgba(23,23,23,0.06)`): 最小环境阴影用于轻微抬起。

## 3. Typography Rules

### Font Family
- **Primary**: `sohne-var`，回退：`SF Pro Display`
- **Monospace**: `SourceCodePro`，回退：`SFMono-Regular`
- **OpenType Features**: 所有 sohne-var 文字全局启用 `"ss01"`；财务数据和说明文字使用 `"tnum"` 用于表格数字。

### Hierarchy

| Role | Font | Size | Weight | Line Height | Letter Spacing | Features | Notes |
|------|------|------|--------|-------------|----------------|----------|-------|
| Display Hero | sohne-var | 56px (3.50rem) | 300 | 1.03 (tight) | -1.4px | ss01 | 最大尺寸，低语字重的权威感 |
| Display Large | sohne-var | 48px (3.00rem) | 300 | 1.15 (tight) | -0.96px | ss01 | 次要英雄标题 |
| Section Heading | sohne-var | 32px (2.00rem) | 300 | 1.10 (tight) | -0.64px | ss01 | 功能区标题 |
| Sub-heading Large | sohne-var | 26px (1.63rem) | 300 | 1.12 (tight) | -0.26px | ss01 | 卡片标题、次节 |
| Sub-heading | sohne-var | 22px (1.38rem) | 300 | 1.10 (tight) | -0.22px | ss01 | 较小节头 |
| Body Large | sohne-var | 18px (1.13rem) | 300 | 1.40 | normal | ss01 | 功能描述、介绍文字 |
| Body | sohne-var | 16px (1.00rem) | 300-400 | 1.40 | normal | ss01 | 标准阅读文字 |
| Button | sohne-var | 16px (1.00rem) | 400 | 1.00 (tight) | normal | ss01 | 主要按钮文字 |
| Button Small | sohne-var | 14px (0.88rem) | 400 | 1.00 (tight) | normal | ss01 | 次要/紧凑按钮 |
| Link | sohne-var | 14px (0.88rem) | 400 | 1.00 (tight) | normal | ss01 | 导航链接 |
| Caption | sohne-var | 13px (0.81rem) | 400 | normal | normal | ss01 | 小标签、元数据 |
| Caption Small | sohne-var | 12px (0.75rem) | 300-400 | 1.33-1.45 | normal | ss01 | 细则、时间戳 |
| Caption Tabular | sohne-var | 12px (0.75rem) | 300-400 | 1.33 | -0.36px | tnum | 财务数据、数字 |
| Micro | sohne-var | 10px (0.63rem) | 300 | 1.15 (tight) | 0.1px | ss01 | 微小标签、坐标标记 |
| Micro Tabular | sohne-var | 10px (0.63rem) | 300 | 1.15 (tight) | -0.3px | tnum | 图表数据、小数字 |
| Nano | sohne-var | 8px (0.50rem) | 300 | 1.07 (tight) | normal | ss01 | 最小标签 |
| Code Body | SourceCodePro | 12px (0.75rem) | 500 | 2.00 (relaxed) | normal | -- | 代码块、语法 |
| Code Bold | SourceCodePro | 12px (0.75rem) | 700 | 2.00 (relaxed) | normal | -- | 粗体代码、关键字 |
| Code Label | SourceCodePro | 12px (0.75rem) | 500 | 2.00 (relaxed) | normal | uppercase | 技术标签 |
| Code Micro | SourceCodePro | 9px (0.56rem) | 500 | 1.00 (tight) | normal | ss01 | 微小代码注释 |

### Principles
- **轻盈作为标志**: 字重 300 在展示尺寸是 Stripe 最独特的字体排版选择。当其他人使用 600-700 来吸引注意时，Stripe 使用轻盈作为奢华——文字如此自信以至于不需要字重来具有权威性。
- **ss01 无处不在**: `"ss01"` 样式集是不可协商的。它修改特定字形（可能是替代的 `a`、`g`、`l` 形式）以在所有 sohne-var 文字上创造更几何、现代的感觉。
- **两种 OpenType 模式**: `"ss01"` 用于展示/正文文字，`"tnum"` 用于财务数据中的表格数字。这些从不重叠——段落中的数字使用 ss01，数据表中的数字使用 tnum。
- **渐进字距**: 字距随尺寸成比例收紧：56px 时 -1.4px，48px 时 -0.96px，32px 时 -0.64px，26px 时 -0.26px，16px 及以下正常。
- **两种字重简洁**: 主要 300（正文和标题）和 400（UI/按钮）。主字体没有粗体（700）——SourceCodePro 使用 500/700 用于代码对比。

## 4. Component Stylings

### Buttons

**Primary Purple**
- Background: `#533afd`
- Text: `#ffffff`
- Padding: 8px 16px
- Radius: 4px
- Font: 16px sohne-var weight 400, `"ss01"`
- Hover: `#4434d4` background
- Use: 主要 CTA（"Start now", "Contact sales"）

**Ghost / Outlined**
- Background: transparent
- Text: `#533afd`
- Padding: 8px 16px
- Radius: 4px
- Border: `1px solid #b9b9f9`
- Font: 16px sohne-var weight 400, `"ss01"`
- Hover: background shifts to `rgba(83,58,253,0.05)`
- Use: 次要操作

**Transparent Info**
- Background: transparent
- Text: `#2874ad`
- Padding: 8px 16px
- Radius: 4px
- Border: `1px solid rgba(43,145,223,0.2)`
- Use: 第三级/信息级操作

**Neutral Ghost**
- Background: transparent (`rgba(255,255,255,0)`)
- Text: `rgba(16,16,16,0.3)`
- Padding: 8px 16px
- Radius: 4px
- Outline: `1px solid rgb(212,222,233)`
- Use: 禁用或柔和操作

### Cards & Containers
- Background: `#ffffff`
- Border: `1px solid #e5edf5`（标准）或 `1px solid #061b31`（深色强调）
- Radius: 4px（紧凑）、5px（标准）、6px（舒适）、8px（特色）
- Shadow（标准）: `rgba(50,50,93,0.25) 0px 30px 45px -30px, rgba(0,0,0,0.1) 0px 18px 36px -18px`
- Shadow（环境）: `rgba(23,23,23,0.08) 0px 15px 35px 0px`
- Hover: 阴影增强，通常添加蓝调层

### Badges / Tags / Pills
**Neutral Pill**
- Background: `#ffffff`
- Text: `#000000`
- Padding: 0px 6px
- Radius: 4px
- Border: `1px solid #f6f9fc`
- Font: 11px weight 400

**Success Badge**
- Background: `rgba(21,190,83,0.2)`
- Text: `#108c3d`
- Padding: 1px 6px
- Radius: 4px
- Border: `1px solid rgba(21,190,83,0.4)`
- Font: 10px weight 300

### Inputs & Forms
- Border: `1px solid #e5edf5`
- Radius: 4px
- Focus: `1px solid #533afd` 或紫色环
- Label: `#273951`, 14px sohne-var
- Text: `#061b31`
- Placeholder: `#64748d`

### Navigation
- 白色上的清洁水平导航，模糊背景粘性
- 品牌标志左对齐
- Links: sohne-var 14px weight 400，`#061b31` 文字配 `"ss01"`
- Radius: 导航容器 6px
- CTA: 紫色按钮右对齐（"Sign in", "Start now"）
- Mobile: 汉堡菜单切换，6px 圆角

### Decorative Elements
**Dashed Borders**
- `1px dashed #362baa`（紫色）用于占位符/下拉区域
- `1px dashed #ffd7ef`（紫红色）用于紫红色装饰边框

**Gradient Accents**
- 红宝石到紫红渐变（`#ea2261` 到 `#f96bee`）用于英雄装饰
- 品牌深色区域使用 `#1c1e54` 背景配白色文字

## 5. Layout Principles

### Spacing System
- Base unit: 8px
- Scale: 1px, 2px, 4px, 6px, 8px, 10px, 11px, 12px, 14px, 16px, 18px, 20px
- 注意：刻度在小端密集（4-12 每 2px），反映 Stripe 用于财务数据的精确导向 UI

### Grid & Container
- 最大内容宽度：约 1080px
- Hero: 居中单列，充裕内边距，轻量标题
- 功能区：2-3 列网格用于功能卡片
- 全宽深色区域使用 `#1c1e54` 背景实现品牌沉浸
- 代码/仪表板预览作为带蓝调阴影的包容卡片

### Whitespace Philosophy
- **精确间距**: 与极简主义系统的空旷不同，Stripe 使用有测量、有目的的留白。每个间距都是深思熟虑的字体排版选择。
- **密集数据、充裕装饰**: 财务数据显示（表格、图表）紧密排列，但周围的 UI 装饰间距充裕。这创造了一种受控密度的感觉——就像装在漂亮框架中的整理良好的电子表格。
- **区域节奏**: 白色区域与深色品牌区域（`#1c1e54`）交替，创造出戏剧性的明暗节奏，防止单调而不引入任意颜色。

### Border Radius Scale
- Micro (1px): 细粒度元素、微圆角
- Standard (4px): 按钮、输入、徽章、卡片——主力
- Comfortable (5px): 标准卡片容器
- Relaxed (6px): 导航、较大交互元素
- Large (8px): 特色卡片、英雄元素
- Compound: `0px 0px 6px 6px` 用于底部圆形容器（标签面板、下拉页脚）

## 6. Depth & Elevation

| Level | Treatment | Use |
|-------|-----------|-----|
| Flat (Level 0) | No shadow | 页面背景、内联文字 |
| Ambient (Level 1) | `rgba(23,23,23,0.06) 0px 3px 6px` | 微卡片抬起、悬停提示 |
| Standard (Level 2) | `rgba(23,23,23,0.08) 0px 15px 35px` | 标准卡片、内容面板 |
| Elevated (Level 3) | `rgba(50,50,93,0.25) 0px 30px 45px -30px, rgba(0,0,0,0.1) 0px 18px 36px -18px` | 特色卡片、下拉、弹出框 |
| Deep (Level 4) | `rgba(3,3,39,0.25) 0px 14px 21px -14px, rgba(0,0,0,0.1) 0px 8px 17px -8px` | 模态框、浮动面板 |
| Ring (Accessibility) | `2px solid #533afd` outline | 键盘焦点环 |

**Shadow Philosophy**: Stripe 的阴影系统建立在色深度原理之上。大多数设计系统使用中性灰或黑色阴影，而 Stripe 的主要阴影颜色（`rgba(50,50,93,0.25)`）是深蓝灰色，回声品牌的海军色调。这创造的阴影不只是增加深度——它们增加了品牌氛围。多层方法将蓝调阴影与不同偏移的纯黑色次要层（`rgba(0,0,0,0.1)`）配对，创造视差般的深度，品牌阴影比元素更远，中性阴影更近。负扩散值（-30px、-18px）确保阴影不在水平方向超出元素的范围，保持提升垂直和受控。

### Decorative Depth
- 深色品牌区域（`#1c1e54`）通过背景颜色对比创造沉浸式深度
- 红宝石到紫红过渡的渐变叠加用于英雄装饰
- 粘性元素顶部阴影使用阴影颜色 `rgba(0,55,112,0.08)`（`--hds-color-shadow-sm-top`）

## 7. Do's and Don'ts

### Do
- 在每个文字元素上使用 sohne-var 配 `"ss01"`——样式集就是品牌
- 在所有标题和正文文字上使用字重 300——轻盈是标志
- 在所有提升元素上应用蓝调阴影（`rgba(50,50,93,0.25)`）
- 使用 `#061b31`（深海军蓝）用于标题而非 `#000000`——温暖很重要
- 保持边框半径在 4px-8px 之间——保守圆角是有意的
- 在任何表格/财务数字显示中使用 `"tnum"`
- 层叠阴影：蓝调远 + 中性近用于深度视差
- 使用 `#533afd` 紫色作为主要交互/CTA 颜色

### Don't
- 不要在 sohne-var 标题上使用字重 600-700——字重 300 是品牌声音
- 不要在卡片或按钮上使用大圆角（12px+、药丸形状）——Stripe 是保守的
- 不要使用中性灰阴影——总是用蓝色（`rgba(50,50,93,...)`）着色
- 不要在任何 sohne-var 文字上跳过 `"ss01"`——替代字形定义个性
- 不要使用纯黑色（`#000000`）用于标题——总是 `#061b31` 深海军蓝
- 不要在交互元素上使用暖强调色（橙色、黄色）——紫色是主要的
- 不要在展示尺寸应用正字距——Stripe 字距紧
- 不要将紫红/红宝石强调用于按钮或链接——它们仅用于装饰/渐变

## 8. Responsive Behavior

### Breakpoints
| Name | Width | Key Changes |
|------|-------|-------------|
| Mobile | <640px | 单列、缩小标题尺寸、堆叠卡片 |
| Tablet | 640-1024px | 2 列网格、适中内边距 |
| Desktop | 1024-1280px | 完整布局、3 列功能网格 |
| Large Desktop | >1280px | 居中内容配充裕边距 |

### Touch Targets
- 按钮使用舒适内边距（8px-16px 垂直）
- 导航链接 14px 配充足间距
- 徽章至少 6px 水平内边距用于点击目标
- 移动导航切换带 6px 圆角按钮

### Collapsing Strategy
- Hero: 56px 展示 → 移动端 32px，保持字重 300
- 导航：水平链接 + CTA → 汉堡菜单切换
- 功能卡片：3 列 → 2 列 → 单列堆叠
- 深色品牌区域：保持全宽处理，减少内部内边距
- 财务数据表格：移动端水平滚动
- 区域间距：64px+ → 移动端 40px
- 字体排版比例压缩：56px → 48px → 32px 英雄尺寸跨断点

### Image Behavior
- 仪表板/产品截图在所有尺寸保持蓝调阴影
- 英雄渐变装饰在移动端简化
- 代码块保持 `SourceCodePro` 处理，可能水平滚动
- 卡片图像保持一致的 4px-6px 边框半径

## 9. Agent Prompt Guide

### Quick Color Reference
- 主要 CTA: Stripe Purple (`#533afd`)
- CTA Hover: Purple Dark (`#4434d4`)
- Background: Pure White (`#ffffff`)
- Heading text: Deep Navy (`#061b31`)
- Body text: Slate (`#64748d`)
- Label text: Dark Slate (`#273951`)
- Border: Soft Blue (`#e5edf5`)
- Link: Stripe Purple (`#533afd`)
- Dark section: Brand Dark (`#1c1e54`)
- Success: Green (`#15be53`)
- Accent decorative: Ruby (`#ea2261`), Magenta (`#f96bee`)

### Example Component Prompts
- "Create a hero section on white background. Headline at 48px sohne-var weight 300, line-height 1.15, letter-spacing -0.96px, color #061b31, font-feature-settings 'ss01'. Subtitle at 18px weight 300, line-height 1.40, color #64748d. Purple CTA button (#533afd, 4px radius, 8px 16px padding, white text) and ghost button (transparent, 1px solid #b9b9f9, #533afd text, 4px radius)."
- "Design a card: white background, 1px solid #e5edf5 border, 6px radius. Shadow: rgba(50,50,93,0.25) 0px 30px 45px -30px, rgba(0,0,0,0.1) 0px 18px 36px -18px. Title at 22px sohne-var weight 300, letter-spacing -0.22px, color #061b31, 'ss01'. Body at 16px weight 300, #64748d."
- "Build a success badge: rgba(21,190,83,0.2) background, #108c3d text, 4px radius, 1px 6px padding, 10px sohne-var weight 300, border 1px solid rgba(21,190,83,0.4)."
- "Create navigation: white sticky header with backdrop-filter blur(12px). sohne-var 14px weight 400 for links, #061b31 text, 'ss01'. Purple CTA 'Start now' right-aligned (#533afd bg, white text, 4px radius). Nav container 6px radius."
- "Design a dark brand section: #1c1e54 background, white text. Headline 32px sohne-var weight 300, letter-spacing -0.64px, 'ss01'. Body 16px weight 300, rgba(255,255,255,0.7). Cards inside use rgba(255,255,255,0.1) border with 6px radius."

### Iteration Guide
1. Always enable `font-feature-settings: "ss01"` on sohne-var text -- this is the brand's typographic DNA
2. Weight 300 is the default; use 400 only for buttons/links/navigation
3. Shadow formula: `rgba(50,50,93,0.25) 0px Y1 B1 -S1, rgba(0,0,0,0.1) 0px Y2 B2 -S2` where Y1/B1 are larger (far shadow) and Y2/B2 are smaller (near shadow)
4. Heading color is `#061b31` (deep navy), body is `#64748d` (slate), labels are `#273951` (dark slate)
5. Border-radius stays in the 4px-8px range -- never use pill shapes or large rounding
6. Use `"tnum"` for any numbers in tables, charts, or financial displays
7. Dark sections use `#1c1e54` -- not black, not gray, but a deep branded indigo
8. SourceCodePro for code at 12px/500 with 2.00 line-height (very generous for readability)
