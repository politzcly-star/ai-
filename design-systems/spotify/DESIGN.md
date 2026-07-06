# Design System Inspired by Spotify

> Category: Media & Consumer
> 音乐流媒体。暗色上鲜艳绿，大胆字体，专辑封面驱动。

## 1. Visual Theme & Atmosphere

Spotify的网络界面是一个深色的沉浸式音乐播放器，将听众包裹在近黑色的茧中（`#121212`、`#181818`、`#1f1f1f`），专辑封面和内容成为色彩的主要来源。设计理念是"内容优先的黑暗"——界面退入阴影，让音乐、播客和播放列表发光。每个表面都是炭灰色的色调，创造出一种剧院般的环境，唯一真正的颜色来自标志性的Spotify绿（`#1ed760`）和专辑封面本身。

排版使用SpotifyMixUI和SpotifyMixUITitle——来自CircularSp家族（Lineto的Circular，为Spotify定制）的专有字体，具有广泛的回退堆叠，包括阿拉伯语、希伯来语、西里尔字母、希腊语、天城文和CJK字体，反映了Spotify的全球覆盖。类型系统紧凑实用：700（粗体）用于强调和导航，600（次粗体）用于次要强调，400（常规）用于正文。按钮使用大写配合正字间距（1.4px–2px），创造一种系统的、标签般的质感。

使Spotify独特的是其药丸和圆形几何。主要按钮使用500px–9999px圆角（全药丸），圆形播放按钮使用50%圆角，搜索输入是500px药丸。结合提升元素上的重阴影（`rgba(0,0,0,0.5) 0px 8px 24px`）和独特的内嵌边框阴影组合（`rgb(18,18,18) 0px 1px 0px, rgb(124,124,124) 0px 0px 0px 1px inset`），结果是界面感觉像一个高级音频设备——触感的、圆润的、为触摸而构建。

**核心特征：**
- 近黑色沉浸式深色主题（`#121212`–`#1f1f1f`）——内容背后UI消失
- Spotify绿（`#1ed760`）作为单一品牌强调色——从不是装饰性的，总是功能性的
- SpotifyMixUI/CircularSp字体家族，配合全球脚本支持
- 药丸按钮（500px–9999px）和圆形控件（50%）——圆润、触摸优化
- 大写按钮标签配合宽字间距（1.4px–2px）
- 提升元素上的重阴影（`rgba(0,0,0,0.5) 0px 8px 24px`）
- 语义颜色：负红色（`#f3727f`）、警告橙色（`#ffa42b`）、公告蓝色（`#539df5`）
- 专辑封面作为主要色彩来源——UI设计为无色彩的

## 2. Color Palette & Roles

### Primary Brand
- **Spotify Green** (`#1ed760`): 主要品牌强调色——播放按钮、激活状态、CTA
- **Near Black** (`#121212`): 最深的背景表面
- **Dark Surface** (`#181818`): 卡片、容器、提升表面
- **Mid Dark** (`#1f1f1f`): 按钮背景、交互表面

### Text
- **White** (`#ffffff`): `--text-base`，主要文字
- **Silver** (`#b3b3b3`): 次要文字、淡化标签、非激活导航
- **Near White** (`#cbcbcb`): 稍亮的次要文字
- **Light** (`#fdfdfd`): 近纯白用于最大强调

### Semantic
- **Negative Red** (`#f3727f`): `--text-negative`，错误状态
- **Warning Orange** (`#ffa42b`): `--text-warning`，警告状态
- **Announcement Blue** (`#539df5`): `--text-announcement`，信息状态

### Surface & Border
- **Dark Card** (`#252525`): 提升卡片表面
- **Mid Card** (`#272727`): 交替卡片表面
- **Border Gray** (`#4d4d4d`): 深色上的按钮边框
- **Light Border** (`#7c7c7c`): 轮廓按钮边框、淡化链接
- **Separator** (`#b3b3b3`): 分隔线
- **Light Surface** (`#eeeeee`): 浅色模式按钮（罕见）
- **Spotify Green Border** (`#1db954`): 绿色强调边框变体

### Shadows
- **Heavy** (`rgba(0,0,0,0.5) 0px 8px 24px`): 对话框、菜单、提升面板
- **Medium** (`rgba(0,0,0,0.3) 0px 8px 8px`): 卡片、下拉菜单
- **Inset Border** (`rgb(18,18,18) 0px 1px 0px, rgb(124,124,124) 0px 0px 0px 1px inset`): 输入边框阴影组合

## 3. Typography Rules

### Font Families
- **Title**: `SpotifyMixUITitle`，回退字体：`CircularSp-Arab, CircularSp-Hebr, CircularSp-Cyrl, CircularSp-Grek, CircularSp-Deva, Helvetica Neue, helvetica, arial, Hiragino Sans, Hiragino Kaku Gothic ProN, Meiryo, MS Gothic`
- **UI / Body**: `SpotifyMixUI`，相同的回退堆叠

### Hierarchy

| Role | Font | Size | Weight | Line Height | Letter Spacing | Notes |
|------|------|------|--------|-------------|----------------|-------|
| Section Title | SpotifyMixUITitle | 24px (1.50rem) | 700 | normal | normal | Bold title weight |
| Feature Heading | SpotifyMixUI | 18px (1.13rem) | 600 | 1.30 (tight) | normal | Semibold section heads |
| Body Bold | SpotifyMixUI | 16px (1.00rem) | 700 | normal | normal | Emphasized text |
| Body | SpotifyMixUI | 16px (1.00rem) | 400 | normal | normal | Standard body |
| Button Uppercase | SpotifyMixUI | 14px (0.88rem) | 600–700 | 1.00 (tight) | 1.4px–2px | `text-transform: uppercase` |
| Button | SpotifyMixUI | 14px (0.88rem) | 700 | normal | 0.14px | Standard button |
| Nav Link Bold | SpotifyMixUI | 14px (0.88rem) | 700 | normal | normal | Navigation |
| Nav Link | SpotifyMixUI | 14px (0.88rem) | 400 | normal | normal | Inactive nav |
| Caption Bold | SpotifyMixUI | 14px (0.88rem) | 700 | 1.50–1.54 | normal | Bold metadata |
| Caption | SpotifyMixUI | 14px (0.88rem) | 400 | normal | normal | Metadata |
| Small Bold | SpotifyMixUI | 12px (0.75rem) | 700 | 1.50 | normal | Tags, counts |
| Small | SpotifyMixUI | 12px (0.75rem) | 400 | normal | normal | Fine print |
| Badge | SpotifyMixUI | 10.5px (0.66rem) | 600 | 1.33 | normal | `text-transform: capitalize` |
| Micro | SpotifyMixUI | 10px (0.63rem) | 400 | normal | normal | Smallest text |

### Principles
- **Bold/regular binary**: 大多数文字是700（粗体）或400（常规），600谨慎使用。这通过字重对比创造清晰的视觉层次，而不是大小变化。
- **Uppercase buttons as system**: 按钮标签使用大写+宽字间距（1.4px–2px），创造一种与内容文字不同的系统"标签"声音。
- **Compact sizing**: 范围是10px–24px——比大多数系统更窄。Spotify的字体紧凑实用，为浏览播放列表而设计，不是阅读文章。
- **Global script support**: 广泛的回退堆叠（阿拉伯语、希伯来语、西里尔字母、希腊语、天城文、CJK）反映了Spotify在180+市场的覆盖。

## 4. Component Stylings

### Buttons

**Dark Pill**
- Background: `#1f1f1f`
- Text: `#ffffff` or `#b3b3b3`
- Padding: 8px 16px
- Radius: 9999px (full pill)
- Use: Navigation pills, secondary actions

**Dark Large Pill**
- Background: `#181818`
- Text: `#ffffff`
- Padding: 0px 43px
- Radius: 500px
- Use: Primary app navigation buttons

**Light Pill**
- Background: `#eeeeee`
- Text: `#181818`
- Radius: 500px
- Use: Light-mode CTAs (cookie consent, marketing)

**Outlined Pill**
- Background: transparent
- Text: `#ffffff`
- Border: `1px solid #7c7c7c`
- Padding: 4px 16px 4px 36px (asymmetric for icon)
- Radius: 9999px
- Use: Follow buttons, secondary actions

**Circular Play**
- Background: `#1f1f1f`
- Text: `#ffffff`
- Padding: 12px
- Radius: 50% (circle)
- Use: Play/pause controls

### Cards & Containers
- Background: `#181818` or `#1f1f1f`
- Radius: 6px–8px
- No visible borders on most cards
- Hover: slight background lightening
- Shadow: `rgba(0,0,0,0.3) 0px 8px 8px` on elevated

### Inputs
- Search input: `#1f1f1f` background, `#ffffff` text
- Radius: 500px (pill)
- Padding: 12px 96px 12px 48px (icon-aware)
- Focus: border becomes `#000000`, outline `1px solid`

### Navigation
- Dark sidebar with SpotifyMixUI 14px weight 700 for active, 400 for inactive
- `#b3b3b3` muted color for inactive items, `#ffffff` for active
- Circular icon buttons (50% radius)
- Spotify logo top-left in green

## 5. Layout Principles

### Spacing System
- Base unit: 8px
- Scale: 1px, 2px, 3px, 4px, 5px, 6px, 8px, 10px, 12px, 14px, 15px, 16px, 20px

### Grid & Container
- Sidebar (fixed) + main content area
- Grid-based album/playlist cards
- Full-width now-playing bar at bottom
- Responsive content area fills remaining space

### Whitespace Philosophy
- **Dark compression**: Spotify密集打包内容——播放列表网格、曲目列表和导航都紧密排列。深色背景在元素之间提供视觉休息，无需大间隙。
- **Content density over breathing room**: 这是一个应用，不是营销网站。每个像素都为聆听体验服务。

### Border Radius Scale
- Minimal (2px): Badges, explicit tags
- Subtle (4px): Inputs, small elements
- Standard (6px): Album art containers, cards
- Comfortable (8px): Sections, dialogs
- Medium (10px–20px): Panels, overlay elements
- Large (100px): Large pill buttons
- Pill (500px): Primary buttons, search input
- Full Pill (9999px): Navigation pills, search
- Circle (50%): Play buttons, avatars, icons

## 6. Depth & Elevation

| Level | Treatment | Use |
|-------|-----------|-----|
| Base (Level 0) | `#121212` background | Deepest layer, page background |
| Surface (Level 1) | `#181818` or `#1f1f1f` | Cards, sidebar, containers |
| Elevated (Level 2) | `rgba(0,0,0,0.3) 0px 8px 8px` | Dropdown menus, hover cards |
| Dialog (Level 3) | `rgba(0,0,0,0.5) 0px 8px 24px` | Modals, overlays, menus |
| Inset (Border) | `rgb(18,18,18) 0px 1px 0px, rgb(124,124,124) 0px 0px 0px 1px inset` | Input borders |

**Shadow Philosophy**: Spotify为一个深色主题应用使用显著的重阴影。0.5透明度的24px模糊阴影为对话框和菜单创造了一种"漂浮在黑暗中"的效果，而0.3透明度的8px模糊提供更微妙的卡片提升。输入上独特的内嵌边框阴影组合创造了一种凹陷的、触感的质感。

## 7. Do's and Don'ts

### Do
- Use near-black backgrounds (`#121212`–`#1f1f1f`) — depth through shade variation
- Apply Spotify Green (`#1ed760`) only for play controls, active states, and primary CTAs
- Use pill shape (500px–9999px) for all buttons — circular (50%) for play controls
- Apply uppercase + wide letter-spacing (1.4px–2px) on button labels
- Keep typography compact (10px–24px range) — this is an app, not a magazine
- Use heavy shadows (`0.3–0.5 opacity`) for elevated elements on dark backgrounds
- Let album art provide color — the UI itself is achromatic

### Don't
- Don't use Spotify Green decoratively or on backgrounds — it's functional only
- Don't use light backgrounds for primary surfaces — the dark immersion is core
- Don't skip the pill/circle geometry on buttons — square buttons break the identity
- Don't use thin/subtle shadows — on dark backgrounds, shadows need to be heavy to be visible
- Don't add additional brand colors — green + achromatic grays is the complete palette
- Don't use relaxed line-heights — Spotify's typography is compact and dense
- Don't expose raw gray borders — use shadow-based or inset borders instead

## 8. Responsive Behavior

### Breakpoints
| Name | Width | Key Changes |
|------|-------|-------------|
| Mobile Small | <425px | Compact mobile layout |
| Mobile | 425–576px | Standard mobile |
| Tablet | 576–768px | 2-column grid |
| Tablet Large | 768–896px | Expanded layout |
| Desktop Small | 896–1024px | Sidebar visible |
| Desktop | 1024–1280px | Full desktop layout |
| Large Desktop | >1280px | Expanded grid |

### Collapsing Strategy
- Sidebar: full → collapsed → hidden
- Album grid: 5 columns → 3 → 2 → 1
- Now-playing bar: maintained at all sizes
- Search: pill input maintained, width adjusts
- Navigation: sidebar → bottom bar on mobile

## 9. Agent Prompt Guide

### Quick Color Reference
- Background: Near Black (`#121212`)
- Surface: Dark Card (`#181818`)
- Text: White (`#ffffff`)
- Secondary text: Silver (`#b3b3b3`)
- Accent: Spotify Green (`#1ed760`)
- Border: `#4d4d4d`
- Error: Negative Red (`#f3727f`)

### Example Component Prompts
- "Create a dark card: #181818 background, 8px radius. Title at 16px SpotifyMixUI weight 700, white text. Subtitle at 14px weight 400, #b3b3b3. Shadow rgba(0,0,0,0.3) 0px 8px 8px on hover."
- "Design a pill button: #1f1f1f background, white text, 9999px radius, 8px 16px padding. 14px SpotifyMixUI weight 700, uppercase, letter-spacing 1.4px."
- "Build a circular play button: Spotify Green (#1ed760) background, #000000 icon, 50% radius, 12px padding."
- "Create search input: #1f1f1f background, white text, 500px radius, 12px 48px padding. Inset border: rgb(124,124,124) 0px 0px 0px 1px inset."
- "Design navigation sidebar: #121212 background. Active items: 14px weight 700, white. Inactive: 14px weight 400, #b3b3b3."

### Iteration Guide
1. Start with #121212 — everything lives in near-black darkness
2. Spotify Green for functional highlights only (play, active, CTA)
3. Pill everything — 500px for large, 9999px for small, 50% for circular
4. Uppercase + wide tracking on buttons — the systematic label voice
5. Heavy shadows (0.3–0.5 opacity) for elevation — light shadows are invisible on dark
6. Album art provides all the color — the UI stays achromatic
