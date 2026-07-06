# Design System Inspired by GitHub

> Category: Developer Tools
> 代码优先平台。功能密度，蓝底白字精确，Primer 基础。

## 1. Visual Theme & Atmosphere

GitHub的界面是经过工程设计的，而非装饰的。每一个像素都表明一种立场：这是一个为关心diff、构建和pull request的人打造的工具。页面背景是纯净的 `#ffffff`（浅色）或 `#0d1117`（深色），内容排列在密集的矩形窗格上，由头发丝般的细边框分隔，而非负空间。信息密度就是品牌——列表行、代码行、仓库标题和通知卡片都紧密排列在一起，这样高级用户无需滚动就能浏览上百个项目。

标志性强调色是用于链接和主要操作的 **Primer蓝**（`#0969da`），以及用于合并状态、成功状态和合并按钮本身的 **GitHub绿**（`#1a7f37`）。两者与消费产品的蓝色和绿色相比都略显柔和——饱和度足以在密集的灰色文本上清晰可读，但又足够克制，当多个出现在一个视口时能融入背景。

字体排版使用整个产品线上的 **system-ui** 字体栈，使文本在每个操作系统上都能清晰渲染，配合 **SFMono / Menlo / Consolas** 用于代码。没有编辑性展示字体；GitHub的调性就是你所在系统的调性。

**关键特征：**
- 纯白画布（`#ffffff`）或深海黑（`#0d1117`）——无温暖、无色调
- 头发丝般的灰色边框（`#d0d7de`）定义每个窗格和面板
- Primer蓝（`#0969da`）用于链接/主要；GitHub绿（`#1a7f37`）用于成功/合并
- system-ui用于正文；SFMono用于代码——无自定义字体
- 密集列表行配最小内边距；留白很少见
- 16px / 24px的Octicon图标——单笔画、几何、一致
- 强色彩语义的胶囊形状态徽章

## 2. Color Palette & Roles

### Primary
- **Canvas Default** (`#ffffff`): 主页面背景，浅色主题。
- **Canvas Subtle** (`#f6f8fa`): 次表面、侧边栏、输入背景、标题条。
- **Canvas Inset** (`#eaeef2`): 代码块背景、深内嵌表面。
- **Fg Default** (`#1f2328`): 主要文本、标题、油墨。
- **Fg Muted** (`#656d76`): 次要文本、说明文字、文件路径。

### Brand Accent
- **Primer Blue** (`#0969da`): 链接、主要CTA、焦点环形基础——通用交互颜色。
- **Primer Blue Hover** (`#0550ae`): 主要蓝色的悬停/按下状态。
- **Accent Subtle** (`#ddf4ff`): 柔和蓝色表面，用于标注、信息横幅。

### Semantic
- **Success / Merge Green** (`#1a7f37`): 已合并的PR、成功徽章、合并按钮。
- **Success Subtle** (`#dafbe1`): 成功表面色调。
- **Open Green** (`#1a7f37`): "Open"问题/PR状态。
- **Closed / Danger Red** (`#cf222e`): 已关闭的PR、破坏性操作、验证错误。
- **Danger Subtle** (`#ffebe9`): 错误横幅表面。
- **Attention / Warning Yellow** (`#9a6700`): 琥珀色表面上的警告文本。
- **Attention Subtle** (`#fff8c5`): 警告横幅表面。
- **Done Purple** (`#8250df`): 合并并归档、"完成"状态、高级徽章。
- **Sponsor Pink** (`#bf3989`): 赞助者心形、GitHub赞助商品牌。

### Border & Divider
- **Border Default** (`#d0d7de`): 标准头发丝边框、面板轮廓。
- **Border Muted** (`#d8dee4`): 面板内的内部分隔线。
- **Border Subtle** (`#eaeef2`): 微弱表格行分隔线。

### Dark Theme
- **Dark Canvas** (`#0d1117`): 深色页面背景。
- **Dark Surface** (`#161b22`): 侧边栏、标题、次表面。
- **Dark Border** (`#30363d`): 标准深色模式边框。
- **Dark Fg** (`#e6edf3`): 深色上的主要文本。

## 3. Typography Rules

### Font Family
- **Body / UI**: `-apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", Helvetica, Arial, sans-serif`
- **Code / Mono**: `ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace`
- **Emoji**: `"Apple Color Emoji", "Segoe UI Emoji"`

### Hierarchy

| Role | Font | Size | Weight | Line Height | Letter Spacing | Notes |
|------|------|------|--------|-------------|----------------|-------|
| Display | system-ui | 32px (2rem) | 600 | 1.25 | -0.01em | Repo header, marketing hero |
| H1 | system-ui | 24px (1.5rem) | 600 | 1.25 | normal | Page heading |
| H2 | system-ui | 20px (1.25rem) | 600 | 1.25 | normal | Section heading |
| H3 | system-ui | 16px (1rem) | 600 | 1.25 | normal | Sub-section, panel header |
| Body | system-ui | 14px (0.875rem) | 400 | 1.5 | normal | Default text size — not 16px |
| Body Small | system-ui | 12px (0.75rem) | 400 | 1.4 | normal | Captions, file metadata |
| Code | SFMono | 12px (0.75rem) | 400 | 1.45 | normal | Code blocks, diff |
| Code Inline | SFMono | 0.85em | 400 | inherit | normal | Inline `code` spans |

### Principles
- **14px正文，非16px**: GitHub的正文密度就是其身份所在。产品以14px阅读，以便在视口中容纳更多行。
- **字重二元制**: 默认所有内容使用400；标题和强调使用600。不使用500，不使用700。
- **始终使用系统字体**: 永远不要为界面加载网络字体——文本必须在慢速连接上即时渲染。

## 4. Component Stylings

### Buttons

**Primary (Green)**
- Background: `#1f883d`
- Text: `#ffffff`
- Border: 1px solid `rgba(31, 35, 40, 0.15)`
- Padding: 5px 16px
- Radius: 6px
- Shadow: `0 1px 0 rgba(31,35,40,0.1)`
- Hover: background `#1a7f37`
- Use: "Create repository", "Merge pull request"

**Default**
- Background: `#f6f8fa`
- Text: `#1f2328`
- Border: 1px solid `#d0d7de`
- Padding: 5px 16px
- Radius: 6px
- Hover: background `#f3f4f6`, border `#d0d7de`

**Outline (Blue Link Style)**
- Background: `#ffffff`
- Text: `#0969da`
- Border: 1px solid `#d0d7de`
- Hover: background `#0969da`, text `#ffffff`

**Danger**
- Background: `#ffffff`
- Text: `#cf222e`
- Border: 1px solid `#d0d7de`
- Hover: background `#a40e26`, text `#ffffff`, border `#a40e26`

### Cards / Boxes
- Background: `#ffffff`
- Border: 1px solid `#d0d7de`
- Radius: 6px
- Padding: 16px (header) + 16px (body)
- Header has a `#f6f8fa` strip with bottom border.

### Inputs
- Background: `#ffffff`
- Border: 1px solid `#d0d7de`
- Radius: 6px
- Padding: 5px 12px
- Focus: border `#0969da`, ring `0 0 0 3px rgba(9,105,218,0.3)`

### Status Pills (Issue / PR)
- **Open**: background `#1a7f37`, text white, padding 4px 10px, radius 9999px.
- **Closed**: background `#cf222e`, text white.
- **Merged**: background `#8250df`, text white.
- **Draft**: background `#6e7781`, text white.

### Labels (Tags on Issues/PRs)
- Padding: 0 7px
- Radius: 9999px
- Font: 12px / 500
- Background and text are programmatic (label color → text computed for contrast).

## 5. Spacing & Layout

- **Base unit**: 4px. Spacing scale: 4, 8, 12, 16, 24, 32, 40, 48.
- **Page max-width**: 1280px (`Container-xl`).
- **Sidebar**: 296px on desktop, collapses below 1012px.
- **Row padding**: 16px horizontal, 12px vertical (lists are dense by design).

## 6. Motion

- **Duration**: 80ms for hover; 200ms for menu/popover open.
- **Easing**: `ease-out` for opens, `ease-in` for closes.
- **Avoided**: page-load animation, parallax, persistent micro-interactions. Things appear; they do not perform.
