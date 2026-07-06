# Design System Inspired by Airbnb

> Category: E-Commerce & Retail
> 旅行市场。温暖珊瑚色强调，摄影驱动，圆润 UI。

## 1. Visual Theme & Atmosphere

Airbnb 2026的设计风格如同旅行杂志与App的结合——洁白的画布让位于满屏摄影作品，界面本身退居幕后，让房源得以充分展示。标志性的 Rausch 珊瑚粉（`#ff385c`）使用克制却极具辨识度：搜索按钮、主要行动按钮、活跃标签指示器，偶尔用于价格或心愿单爱心图标。其他一切都是严谨的灰度色系，`#222222` 几乎承载了所有文字内容。

这个系统最令人过目不忘之处在于它对内容的极大"信任"。房源照片以英雄图级别展示，采用4:3比例并施以边缘到边缘的圆角处理。类别切换通过三标签选择器（Homes / Experiences / Services）实现，配备3D渲染的插画图标（带尖顶的房屋、热气球、服务铃）——实物感、触感强、几乎像玩具一般——配合清晰的 `Airbnb Cereal VF` 标签。这是罕见的3D渲染和纯文字UI和谐共存消费产品。

最新的产品线是 **Experiences** ——相同的界面框架，但更丰富的卡片密度、更多摄影内容，以及居中锚定的预订面板配以右侧固定定价。房源详情页（房间和体验）遵循紧凑的模板：满屏英雄图网格 → 重叠圆角预订卡片（滚动时固定）→ 设施 → 评价（"宾客之选"奖项使用居中的大号 `4.81` 评分配月桂花环组合）→ 地图 → 房东简介 → 披露信息。无论您是预订房间还是游艇游览，节奏都是一致的。

**核心特征：**
- Rausch 珊瑚粉（`#ff385c`）作为单一品牌强调色，仅用于主要 CTA 和搜索按钮
- 4:3 / 16:9 满屏摄影配合柔和圆角（14–20px）作为主要视觉语言
- 3D 渲染的类别图标配合文字标签——系统唯一允许插画的地方
- 50% 圆形的图标按钮（返回箭头、分享、收藏、轮播箭头）散布各处
- `Airbnb Cereal VF` 用于所有标签，从 8px 法律注释到 28px 章节标题——单一字体家族系统
- 按产品层级区分颜色：Airbnb Plus（品红 `#92174d`）、Airbnb Luxe（深紫 `#460479`）、Airbnb（Rausch 珊瑚粉）
- "宾客之选"奖项标识——在两个月桂花环之间居中的大号评分数字，是系统最具辨识度的视觉元素
- 预订面板固定在右侧轨道上（桌面端）或底部（移动端），按价格→日期→人数堆叠显示
- 移动端底部固定导航栏（探索/心愿单/登录），活跃状态使用 Rausch 色调

## 2. Color Palette & Roles

### Primary
- **Rausch** (`#ff385c`): 品牌标志性珊瑚粉。CSS 变量 `--palette-bg-primary-core`。用于：主要"预订"按钮、搜索提交按钮、活跃标签下划线、心愿单爱心填充、价格强调。这是每个页面上最高可见度的颜色。

### Secondary & Accent
- **Deep Rausch** (`#e00b41`): 更饱和的变体。CSS 变量 `--palette-bg-tertiary-core`。用于按下/激活按钮状态和渐变终端色。
- **Plus Magenta** (`#92174d`): CSS 变量 `--palette-bg-primary-plus`。Airbnb Plus 产品层级的品牌色——高端精选房源服务。
- **Luxe Purple** (`#460479`): CSS 变量 `--palette-bg-primary-luxe`。Airbnb Luxe 产品层级的品牌色——别墅/庄园级别租赁。
- **Info Blue** (`#428bff`): CSS 变量 `--palette-text-legal`。用于法律/信息链接（条款、隐私、披露）——系统中唯一的非单色链接颜色。

### Surface & Background
- **Canvas White** (`#ffffff`): 默认页面背景。每张卡片、每个容器、每个详情页都从这里开始。
- **Soft Cloud** (`#f7f7f7`): 微妙的底色，用于页脚背景、地图视图包装和想要从主白色中退后一步的"其他一切"区域。
- **Hairline Gray** (`#dddddd`): 无处不在的 1px 边框颜色——分隔卡片、设施行、评价面板、页脚列。布局系统的主力。

### Neutrals & Text
- **Ink Black** (`#222222`): CSS 变量 `--palette-text-primary`。系统的近黑色。每个标题、每个正文段落、每个导航标签、每个价格。页面上约90%的文字使用此色。
- **Charcoal** (`#3f3f3f`): CSS 变量 `--palette-text-focused`。用于聚焦状态输入文字和次一级强调文案。
- **Ash Gray** (`#6a6a6a`): CSS 变量 `--palette-bg-tertiary-hover`。次要标签、"乡村租赁"类城市名称下的副标题风格文案、柔和的页脚链接。
- **Mute Gray** (`#929292`): CSS 变量 `--palette-text-link-disabled`。禁用按钮和低优先级元数据。
- **Stone Gray** (`#c1c1c1`): 三级分隔线、图标描边、占位头像。

### Semantic & Accent
- **Error Red** (`#c13515`): CSS 变量 `--palette-text-primary-error`。表单验证错误、破坏性操作警告。
- **Deep Error** (`#b32505`): CSS 变量 `--palette-text-secondary-error-hover`。错误状态的按下/激活变体。
- **Translucent Black** (`rgba(0, 0, 0, 0.24)`): CSS 变量 `--palette-text-material-disabled`。禁用材质风格标签。

### Gradient System
Airbnb的品牌渐变很少出现，通常只在文字标记和搜索按钮的专属品牌时刻使用：

```
linear-gradient(90deg, #ff385c 0%, #e00b41 50%, #92174d 100%)
```

这个珊瑚色 → 品红色扫过是"品牌时刻"——绝不用作完整表面，只用作窄胶囊填充或 logo 效果。

## 3. Typography Rules

### Font Family
- **Airbnb Cereal VF**（主要且唯一）：承载整个系统的专有可变字重无衬线字体。备用字体（按顺序）：`Circular, -apple-system, system-ui, Roboto, Helvetica Neue, sans-serif`。

提取的字体中观察到的字重：500、600、700。没有400常规——系统的"正文"字重是500，这给每个文字块一种微妙但自信的密度感。

OpenType 特性：`salt`（字形替代）用于紧凑的11px和14px 600字重标签——可能用于更紧凑的数字和特殊字符造型。没有观察到连字或分数数字特性。

### Hierarchy

| Role | Size | Weight | Line Height | Letter Spacing | Notes |
|------|------|--------|-------------|----------------|-------|
| Section Heading | 28px / 1.75rem | 700 | 1.43 | 0 | "Inspiration for future getaways" — 页面级标题 |
| Subsection Heading | 22px / 1.38rem | 500 | 1.18 | -0.44px | "What this place offers", "Meet the hosts" — 内容分隔 |
| Card Title | 21px / 1.31rem | 700 | 1.43 | 0 | 评价面板标题、卡片主标题 |
| Listing Title | 20px / 1.25rem | 600 | 1.20 | -0.18px | "Small Group Yacht Tour, Unlimited Wine & Fruits" — 详情页房源标题 |
| Subtitle Bold | 16px / 1.00rem | 600 | 1.25 | 0 | 房东名称、城市名称 |
| Body Medium | 16px / 1.00rem | 500 | 1.25 | 0 | 详情页主要正文 |
| Button Large | 16px / 1.00rem | 500 | 1.25 | 0 | "Reserve", "Become a host" |
| Button Default | 14px / 0.88rem | 500 | 1.29 | 0 | 标准按钮标签 |
| Link | 14px / 0.88rem | 500 | 1.43 | 0 | 导航链接、页脚链接 |
| Caption Medium | 14px / 0.88rem | 500 | 1.29 | 0 | 元数据、副标题行（"Cottage rentals", "Villa rentals"） |
| Caption Bold | 14px / 0.88rem | 600 | 1.43 | 0 | 启用 `salt` 特性——数字统计、小字强调 |
| Caption Small | 13px / 0.81rem | 400 | 1.23 | 0 | 评价日期、微元数据 |
| Micro Default | 12px / 0.75rem | 400 | 1.33 | 0 | 页脚免责声明、法律微文案 |
| Micro Bold | 12px / 0.75rem | 700 | 1.33 | 0 | "NEW" 胶囊标签 |
| Badge Uppercase | 11px / 0.69rem | 600 | 1.18 | 0 | 启用 `salt` 特性——紧凑类别/状态徽章 |
| Superscript | 8px / 0.50rem | 700 | 1.25 | 0.32px | 大写——价格脚注、小数尾数 |

### Principles
- **一个家族，多种字重。** Airbnb Cereal VF 处理从8px法律文字到28px页面标题的一切——视觉识别来自字体家族本身，而非字体混搭。
- **500是新的400。** 系统的"常规"字重是500，给每个段落比网页默认更自信的纹理感。
- **负字间距仅用于展示类型。** 20px+ 标题的字间距压缩至-0.18至-0.44px以产生雕刻感；正文字号保持0字间距以确保可读性。
- **标题行高紧凑，正文行高宽松。** 展示字体运行在1.18–1.25（紧凑）；正文和说明文字放宽至1.43以适应长文舒适阅读。
- **除8px外不使用全大写。** 系统中唯一的大写变换是8px上标——其他所有地方，句首大写配合微妙的字重变化完成工作。

### Note on Font Substitutes
Airbnb Cereal VF 是专有的。最接近的开源替代品是 **Circular Std**（仍是商业字体）或 **Inter**（免费，Google Fonts）配合展示字号字间距减少-0.01em。要达到严格品牌保真度，备用字体链（`Circular, -apple-system, system-ui`）在 macOS/iOS 上可接受渲染，因为 `system-ui` 解析为 San Francisco，其比例相似。

## 4. Component Stylings

### Buttons

**Primary CTA** ("Reserve", "Search", "Add dates")
- Background: Rausch `#ff385c`
- Text: Canvas White `#ffffff`, Airbnb Cereal 500, 16px
- Padding: ~14px vertical, 24px horizontal
- Radius: 8px (矩形) 或 50% (圆形图标变体)
- Border: none
- Active/pressed: `transform: scale(0.92)` 加上 2px `#222222` 聚焦环 `0 0 0 2px`

**Secondary Button** ("Become a host", outlined tertiary actions)
- Background: `#ffffff`
- Text: Ink Black `#222222`, Airbnb Cereal 500, 14–16px
- Padding: 10px 16px
- Radius: 20px (胶囊) 或 8px (矩形)
- Border: 1px solid Hairline Gray `#dddddd`

**Icon-Only Circular Button** (back arrow, share, favorite, carousel controls)
- Background: `#f2f2f2` (略偏白色) 或带 1px 半透明黑色边框的白色
- Icon: `#222222` 描边, 16–20px
- Size: 32–44px 直径
- Radius: 50%
- Active/pressed: `transform: scale(0.92)`; 微妙的 4px 白色环 `0 0 0 4px rgb(255,255,255)` 以从彩色摄影背景中分离

**Disabled Button**
- Background: `#f2f2f2`
- Text: Stone Gray `#c1c1c1`
- Opacity: 0.5

**Pill Tab Button** (category selector "Homes / Experiences / Services")
- Background: transparent
- Text: Ink Black `#222222`, Airbnb Cereal 500, 16px
- Padding: 8px 14px
- Active state: 标签下方 2px Ink Black 下划线
- 配合标签上方 36–48px 3D 渲染插画图标

### Cards & Containers

**Listing Card** (homepage grid, search results)
- Background: `#ffffff`
- Radius: 图片 14px，文字直接位于透明背景下方
- Image: 4:3 比例，满屏，圆角 14px
- Padding: 外容器无内边距；图片与元数据行之间 12px 间距
- Shadow: 无——分离来自留白和照片的固有圆角
- Metadata pattern: 第1行城市/地区（16px 600），第2行距离/时长（14px 500 Ash Gray），第3行日期范围，底部价格行含"每晚"说明

**Detail Page Booking Panel** (sticky right rail on room/experience pages)
- Background: `#ffffff`
- Radius: 14–20px
- Border: 1px solid Hairline Gray `#dddddd`
- Shadow: `rgba(0, 0, 0, 0.02) 0 0 0 1px, rgba(0, 0, 0, 0.04) 0 2px 6px 0, rgba(0, 0, 0, 0.1) 0 4px 8px 0` —— 三层微妙抬升堆叠
- Padding: 24px
- Width: ~370px，距视口顶部固定 120–140px
- Content: 价格标题 → 日期选择器 → 人数下拉 → 主要 CTA → "暂不收费"脚注

**Amenity Grid Card** (on listing detail pages)
- Background: `#ffffff`
- Border: 行级别 1px solid Hairline Gray `#dddddd`（不是每个项目）
- Padding: 每行设施 16px 垂直
- Icon + label pattern: 左侧 24px 轮廓图标，右侧 16px 500 权重标签

**Review Card** (individual review on detail pages)
- Background: `#ffffff`, 无边框
- Padding: 0（依赖网格间距）
- Content: 第一行 40px 圆形头像 + 16px 600 权重姓名 + 14px 400 Ash Gray 日期，然后是下一行的 14px 500 正文段落

### Inputs & Forms

**Search Bar** (primary home page)
- Background: `#ffffff`
- Border: 1px solid Hairline Gray `#dddddd` 环绕三个分段（地点/日期/人数）
- Radius: 32px (完整胶囊)
- Shadow: `rgba(0, 0, 0, 0.04) 0 2px 6px 0` —— 微妙的浮动感
- Structure: 三个分段由细垂直分隔符划分，每个分段上方有 12px 500 标签，下方有 14px 500 占位符
- Submit: 右侧边缘的 Rausch 圆形图标按钮，48px 直径

**Text Input** (generic forms)
- Background: `#ffffff`
- Border: 1px solid Hairline Gray `#dddddd`
- Radius: 8px
- Padding: 14px 16px
- Focus: 边框切换至 Ink Black，添加 `0 0 0 2px` 黑色外环
- Error: 边框切换至 `#c13515` (Error Red)，辅助文字使用相同颜色

**Date Picker**
- Calendar grid: 7列布局，圆形 `50%` 日期单元格 40–44px 宽
- Selected range: Ink Black `#222222` 背景配白色数字
- 开始/结束锚点：更大的实心圆；中间日期使用 Soft Cloud `#f7f7f7` 色调

### Navigation

**Top Nav (Desktop)**
- Height: ~80px
- Background: `#ffffff`
- Left: Rausch 色的 Airbnb 文字+logo 组合（102×32px）
- Center: 三标签类别选择器（Homes / Experiences / Services），36–48px 3D 图标堆叠在 16px 500 标签上方；活跃标签有 2px Ink Black 下划线
- Right: "Become a host" 文字链接，然后 32px 圆形地球（语言），然后 36px 汉堡头像菜单
- Border-bottom: 1px solid Hairline Gray `#dddddd`

**Top Nav (Mobile)**
- 单行搜索胶囊占满宽度：带小放大镜图标的 "Start your search" 占位符
- 下方：三标签类别选择器保留（Homes / Experiences / Services）—— 插画图标缩小至约28px
- 底部固定标签栏：Explore（活跃状态 Rausch）/ Wishlists / Log in —— 24px 图标配 12px 标签

**Listing Detail Secondary Nav**
- 滚动超过英雄图后出现的锚点链接横向滚动条（Photos · Amenities · Reviews · Location · Host）
- Height: 56px
- Border-bottom: 1px solid Hairline Gray

### Image Treatment

- **主要比例**: 4:3 用于首页房源网格，16:9 用于体验英雄摄影，1:1 用于头像
- **Radius**: 房源网格图片 14px，详情页英雄图框 20px，`50%` 用于头像
- **详情页图片网格**: 五图网格，左侧单张大图（50%宽度），右侧2×2网格四张小图，全部共享20px外圆角容器
- **懒加载**: 大量使用 `loading="lazy"` 配模糊占位预览
- **轮播**: 圆形 32px 箭头按钮覆盖图片，垂直居中；点指示器位于底部边缘上方12px处

### Signature Components

**Guest Favorite Award Lockup** (featured prominently on high-rated listing detail pages)
- 居中评分数字，44–56px 700 权重
- 左右两侧各一个手绘月桂花环 SVG 插图，约48px高
- 下方：12px 700 大写 `0.32px` 字间距的 "Guest Favorite" 标签，和 14px 500 Ash Gray 副标签
- 全宽区块，无容器边框——直接置于白色画布上

**Tri-Tab Category Picker** (appears at the top of every browse surface)
- 三个标签：Homes / Experiences / Services
- 每个标签：~48px 高的 3D 渲染插画图标，上方配 16px 500 标签
- Experiences 和 Services 当前有深蓝色小 "NEW" 胶囊（12px 700 白色文字配深蓝背景）浮在图标右上角
- 活跃标签：标签下方 2px Ink Black 下划线

**Inspiration City Grid** (homepage "Inspiration for future getaways")
- 桌面端 6 列目的地链接网格，移动端 2 列
- 每个格子：第1行 16px 600 城市名，第2行 14px 500 Ash Gray 租赁类型副标题（"Cottage rentals", "Villa rentals"）
- 无图片——纯文字网格
- 上方有类别标签（Popular / Arts & culture / Beach / Mountains / Outdoors / Things to do / Travel tips & inspiration / Airbnb-friendly apartments）—— 活跃标签有 2px 下划线和字重变化

**Reserve Sticky Card** (listing detail pages)
- 桌面端用户滚动超过英雄图后固定在视口顶部下方 120px 处
- 移动端折叠为带 "From $X / night" 标签和 Rausch "Reserve" 胶囊的全宽底部栏
- 始终显示：价格标题 → 日期显示 → 人数选择 → Rausch CTA → "You won't be charged yet" 免责声明

**Experience Host Card** (experience detail pages)
- 顶部 3:2 封面照片的完整宽度圆角容器
- 房东头像（圆形，56px）覆盖封面底部边缘的 50%
- 重叠下方：16px 700 房东名称，14px 500 Ash Gray 房东资历，小型 Rausch "Message host" 胶囊按钮
- 用作评价与设施/位置区块之间的过渡

**"Things to know" Strip** (listing detail pages)
- 规则/政策块的三列网格（房屋守则、安全与财产、取消政策）
- 每列：顶部图标，16px 600 标题，14px 500 Ash Gray 正文，"Show more" Ink Black 下划线链接
- 分隔符：整体条带的顶部和底部 1px Hairline Gray 边框

## 5. Layout Principles

### Spacing System
- **Base unit**: 8px
- **Extracted scale**: 2, 3, 4, 5.5, 6, 8, 10, 11, 12, 15, 16, 18.5, 22, 24, 32px —— 细粒度，有少量用于像素级图标对齐的网格外值
- **Section padding**: 桌面端约 48–64px 上下，移动端 24–32px
- **Card internal padding**: 大卡片和预订面板 24px，设施行 16px，房源卡片元数据 12px
- **Gutter between listing cards**: 桌面端 24px，移动端 16px
- **Stacked text rows 之间**: 4–8px（非常紧凑——强化旅行房源的"信息密集"感）

### Grid & Container
- **Max content width**: 超宽屏 1760–1920px（Airbnb 让网格比大多数网站更透气）；大多数详情页 1280px
- **Homepage listing grid**: ≥1760px 6列，≥1440px 5列，≥1128px 4列，≥800px 3列，≥550px 2列，以下 1列
- **Detail page**: 2列非对称——主要内容约 58%，右侧固定预订面板约 36%，约 6% 间距
- **Footer**: 3列 Support / Hosting / Airbnb

### Whitespace Philosophy
Airbnb 信息密集但从不拥挤。留白用于*分组*——房源卡片有 24px 的 gutter 以便每张照片读作独立对象，但每张卡片下的元数据用 4–8px 间隙让价格/城市/日期感觉像单个单元。详情页预订面板有 24px 内部 padding，但面板内行（日期选择器、人数选择器、CTA）堆叠在 12px 处——卡片与页面之间的边界比内容内部的分离做得更多。

### Border Radius Scale
| Radius | Use |
|--------|-----|
| 4px | 内联锚点标签、标签芯片 |
| 8px | 文字按钮、下拉菜单、小型工具按钮 |
| 14px | 房源卡片摄影、通用内容容器、徽章 |
| 20px | 主要圆角按钮（胶囊形状）、大图片、预订面板 |
| 32px | 搜索栏胶囊、超大容器 |
| 50% | 所有圆形图标按钮、所有头像、心愿单爱心——系统标志性的圆形几何 |

## 6. Depth & Elevation

| Level | Treatment | Use |
|-------|-----------|-----|
| 0 | No shadow | 房源卡片、正文内容、纯文字区域 |
| 1 | `rgba(0, 0, 0, 0.08) 0 4px 12px` | 激活/按下图标按钮（如返回、分享、收藏）—— 微妙的抬升表示交互 |
| 2 | `rgba(0, 0, 0, 0.02) 0 0 0 1px, rgba(0, 0, 0, 0.04) 0 2px 6px 0, rgba(0, 0, 0, 0.1) 0 4px 8px 0` | 预订面板固定卡片、模态框、下拉菜单—— 系统标志性的三层抬升 |
| Focus Ring | `0 0 0 2px #222222` | 激活状态按钮、聚焦搜索输入框 |
| White Separator Ring | `rgb(255, 255, 255) 0 0 0 4px` | 覆盖照片的圆形按钮—— 4px 白色环干净地将按钮从彩色图像背景中分离 |

Shadow philosophy: Airbnb 使用**堆叠分层阴影**而不是单一的投影。三层预订面板阴影读起来像一个内聚的提升，但实际上是在不同透明度/模糊值下的三个独立阴影——在阴影边缘创建微妙的抗锯齿，感觉高端而不沉重。

### Decorative Depth
- **摄影即深度**: 系统严重依赖满屏摄影来创造视觉深度；阴影和渐变很少使用，这样照片可以承担繁重的工作
- **月桂花环组合**: "宾客之选"奖项使用两个 SVG 月桂插图，给原本扁平的评分数字一种仪式感、陈列感的存在
- **3D 渲染类别图标**: Homes/Experiences/Services 图标有自己的柔和内部照明和微妙投射阴影烘焙到作品中—— 这是品牌唯一允许"立体"插图的地方

## 7. Do's and Don'ts

### Do
- 将 Rausch `#ff385c` 保留用于主要行动和活跃标签指示器—— 绝不用装饰性用途稀释它。
- 让摄影呼吸—— 4:3 裁剪配 14–20px 圆角，无覆盖文字，无渐变遮罩。
- 对 Rausch 以下的每个文字层使用 Ink Black `#222222` —— 这是系统的近黑色，绝非纯 `#000000`。
- 将三标签类别选择器的 3D 插画图标与平面排版配对—— 不要在单个表面上混用插画风格。
- 堆叠三个低不透明度阴影（约 2%、4%、10%）以创建标志性的预订面板抬升。
- 对每个卡片间和行间分隔使用 Hairline Gray `#dddddd` 1px 边框。
- 将预订面板视为桌面端的固定面板，移动端折叠为底部锚定的预订栏。
- 元数据组内使用 4–8px 间距，卡片间使用 24px —— 信息密度是刻意的。

### Don't
- 不要在 Rausch / Plus Magenta / Luxe Purple 产品层级调色板之外引入次要强调色。
- 不要在照片内放置文字—— 注释始终位于图片下方，绝不覆盖。
- 除单一 8px 上标角色外不要使用全大写标签。
- 不要将图标按钮圆角改为50%以外的值—— 圆形是系统的标志性几何。
- 不要给房源卡片添加投影—— 它们置于白色画布上无抬升。
- 不要使用渐变背景—— 系统中唯一的渐变是文字标记上的窄 Rausch → 品红扫过。
- 不要使用 400 常规字重—— Airbnb Cereal 的正文字重是 500。
- 不要用不同的显示字体覆盖 Airbnb Cereal VF —— 系统有意设计为单一家族。

## 8. Responsive Behavior

### Breakpoints

Airbnb 声明约 60 个断点（其组件库的设计时产物），但有意义的布局变化发生在更小的集合：

| Name | Width | Key Changes |
|------|-------|-------------|
| Ultra-wide | ≥1760px | 6列房源网格，1760–1920px 最大内容宽度 |
| Desktop XL | 1440–1759px | 5列网格，完整导航可见，固定右侧轨道预订面板 |
| Desktop | 1128–1439px | 4列网格，固定预订面板持续存在 |
| Laptop | 1024–1127px | 3–4 列网格，类别导航保持横向 |
| Tablet | 800–1023px | 3列网格，全局搜索可能折叠为单行胶囊 |
| Small tablet | 550–799px | 2列网格，预订面板降为全宽内联块 |
| Mobile | 375–549px | 单列堆叠布局，出现底部固定标签栏（Explore / Wishlists / Log in） |
| Small mobile | <375px | 边缘 padding 收紧至 16px；类别选择器图标缩小至约28px |

### Touch Targets
所有交互元素达到或超过 44×44px。圆形图标按钮家族特别设计为 32–44px 配 8–12px 扩展点击区域 padding。Rausch 主要预订按钮约 48px 高。三标签类别选择器的点击区域是完整的标签+图标矩形（通常每个标签约 64×80px）。

### Collapsing Strategy
- **Nav**: 平板及以上保持 Airbnb 文字+三标签选择器；移动端选择器滑至搜索胶囊下方，地球/头像控件移至底部锚定标签栏。
- **Search bar**: 桌面端三段胶囊（Where / When / Who）配 Rausch 圆形提交按钮；移动端折叠为单行 "Start your search" 胶囊，点击后打开全屏搜索面板。
- **Booking panel**: ≥1128px 固定右侧轨道；800–1127px 内联于主要内容列；<800px 底部固定 "Reserve" 胶囊。
- **Listing grid**: 跨断点重排 6 → 5 → 4 → 3 → 2 → 1 列。
- **Detail-page image grid**: 桌面端五图布局（1大+4小）；移动端变为可滑动满屏轮播配页面点指示器。
- **Footer**: <800px 3列布局折叠为堆叠单列。

### Image Behavior
- `loading="lazy"` 通用，带模糊 `im_w=` URL 参数化预览缩略图优先服务
- 响应式图片使用 Airbnb 的 `muscache.com` CDN 配基于宽度的 `im_w` 查询参数交付（`im_w=240`, `im_w=720`, `im_w=1200`, `im_w=2400`）
- 无艺术方向裁剪—— 同一图片跨断点放大/缩小
- 轮播自动推进照片高度以无论源比例如何保持一致的 4:3 比例

## 9. Agent Prompt Guide

### Quick Color Reference
- Primary CTA: "Rausch (#ff385c)"
- Page background: "Canvas White (#ffffff)"
- Subsurface: "Soft Cloud (#f7f7f7)"
- Heading / body text: "Ink Black (#222222)"
- Secondary text: "Ash Gray (#6a6a6a)"
- Border / divider: "Hairline Gray (#dddddd)"
- Error: "Error Red (#c13515)"
- Info link: "Info Blue (#428bff)"
- Luxe tier accent: "Luxe Purple (#460479)"
- Plus tier accent: "Plus Magenta (#92174d)"

### Example Component Prompts
- "Create a primary Reserve button: Rausch (#ff385c) background, white Airbnb Cereal 500-weight label at 16px, 14px × 24px padding, 8px border-radius, no shadow. On active/pressed add `transform: scale(0.92)` with a 2px Ink Black focus ring (`0 0 0 2px #222222`)."
- "Build a listing card with a 4:3 full-bleed photograph at 14px border-radius, no container shadow; below the image stack three text rows with 4px gaps: city name at 16px 600 Ink Black, rental type at 14px 500 Ash Gray (#6a6a6a), and price range in 16px 500 Ink Black with a 14px `per night` suffix."
- "Design a sticky booking panel: white background, 14px border-radius, 1px Hairline Gray (#dddddd) border, 3-layer elevation shadow (`rgba(0,0,0,0.02) 0 0 0 1px, rgba(0,0,0,0.04) 0 2px 6px 0, rgba(0,0,0,0.1) 0 4px 8px 0`), 24px padding, 370px width, pinned 120px below viewport top on desktop. Contents: price headline, date picker, guest dropdown, Rausch primary CTA, and a 12px Ash Gray `You won't be charged yet` disclaimer."
- "Create a tri-tab category picker: three equal-width tabs labeled Homes, Experiences, Services; each tab has a ~48px 3D-rendered illustrated icon (house, balloon, bell) above a 16px 500 Ink Black label; active tab gets a 2px Ink Black underline; add a small 12px 700 white `NEW` pill on a dark navy background to the top-right of the Experiences and Services icons."
- "Render the Guest Favorite award lockup: a centered rating number at 52px 700-weight Ink Black, flanked left and right by hand-drawn SVG laurel wreaths at ~48px tall; below, a 12px 700 uppercase `GUEST FAVORITE` label with 0.32px tracking; sub-label at 14px 500 Ash Gray; full-width block sitting directly on white canvas with no container border."

### Iteration Guide
使用此设计系统优化现有屏幕时：
1. 一次专注于一个组件。
2. 引用此文档中的具体颜色名称和十六进制代码（如 "Ink Black #222222"，而非"深灰色"）。
3. 使用自然语言描述配合测量值（"微妙的三层抬升"而非长阴影字符串）。
4. 描述期望的"感觉"（"杂志风、摄影优先"vs"密集工具"）。
5. 始终默认使用 Airbnb Cereal VF 500 字重作为正文、600-700 作为强调—— 绝不使用 400。
6. 让 Rausch 粉色保持稀缺—— 如果每个视口出现多个 Rausch 颜色元素，考虑是否应将其中一个中和。

### Known Gaps
- **Homepage listing grid cards**: 主要房源卡片网格（airbnb.com 的主要视觉表面）未在提取的主页截图中完全捕获—— 内容仅部分加载。上方的 Listing Card 规格根据 Inspiration 网格结构和 Airbnb 更广泛的约定推断；生产使用前请根据实时网站确认确切比例和元数据层级。
- **Experiences category icons**: Homes / Experiences / Services 的 3D 插画图标作为光栅资源提供服务；其确切源文件规格（SVG vs PNG、渲染像素尺寸）未在此记录。
- **Animation and transition timings**: 未捕获—— 静态提取范围。
- **Dark mode**: Airbnb 在提取的产品表面中不提供原生暗模式；本文档仅描述单一浅色模式。
