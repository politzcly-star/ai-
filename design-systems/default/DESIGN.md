# Neutral Modern

> Category: Starter
> 干净、以产品为导向的默认设置。当简报没有指定特定氛围时使用——适合 B2B 工具、仪表盘和工具页面。

## Visual Theme & Atmosphere
沉静、功能、默默自信。无装饰。内容优先，界面其次。

## Color Palette & Roles
- **Background（背景）：** `#FAFAFA`
- **Foreground（前景）：** `#111111`
- **Accent（强调）：** `#2F6FEB`（钴蓝色）——主 CTA、链接、每屏一个英雄元素
- **Muted（淡化）：** `#6B6B6B`——副文本、标题
- **Border（边框）：** `#E5E5E5`
- **Surface（表面）：** `#FFFFFF`——卡片、模态框
- **Success（成功）：** `#17A34A`，**Warn（警告）：** `#EAB308`，**Danger（危险）：** `#DC2626`
不要使用纯黑；背景永不使用纯白。

## Typography Rules
- **Display / 标题：** `'Inter', -apple-system, system-ui, sans-serif`，字重 600
- **Body / 正文：** `'Inter', -apple-system, system-ui, sans-serif`，字重 400
- **Mono / 等宽：** `ui-monospace, 'JetBrains Mono', monospace`
- 字号比例 (px)：12 · 14 · 16 · 20 · 24 · 32 · 48 · 64
- 行高：正文 1.5，标题 1.2
- 字间距：显示尺寸 ≥32px 时 -0.01em

## Component Stylings
- **按钮：** 8px 圆角，10px 块内内边距，16px 行内内边距。主按钮 = 钴蓝色填充，白色标签。副按钮 = 1px 边框，透明填充。
- **卡片：** 白色，1px 边框，12px 圆角，20px 内部内边距，默认无阴影。
- **输入框：** 1px 边框，8px 圆角，10px 垂直内边距，聚焦时钴蓝色边框。
- **链接：** 钴蓝色，默认无下划线，悬停时有下划线。

## Layout Principles
- 12 栏网格，1200px 最大宽度，24px 间距。
- Hero：40–60vh。内容顶部偏重，永不垂直居中。
- 章节：桌面上间距 80px 上下，平板 48px，手机 32px。
- 使用留白作为主要分隔符。仅在不相关的顶级章节之间使用分隔线。

## Depth & Elevation
仅两个层级：
- **Flat（扁平）(0)：** 默认。
- **Raised（凸起）(1)：** 下拉、模态框、浮动按钮。Y 偏移 2px，模糊 8px，前景色 8% 不透明度。
禁止新拟态，禁止毛玻璃。

## Do's and Don'ts
- ✅ 让留白发挥作用。
- ✅ 每屏一个强调元素。
- ✅ 默认使用句首大写标题；仅对品牌名称使用首字母大写。
- ❌ 禁止渐变（英雄元素上强调色 → 强调色 80% 除外，克制使用）。
- ❌ 禁止在输入框上使用投影。
- ❌ 单屏不超过三个字号。

## Responsive Behavior
- **桌面 ≥ 1024px：** 12 栏网格。
- **平板 640–1023px：** 8 栏网格，16px 间距。
- **手机 < 640px：** 4 栏网格，12px 间距；hero 降至 40vh。

## Agent Prompt Guide
- 有疑问时，做减法。更少的盒子，更少的界面元素，更多的空间。
- 谨慎使用强调色——每屏最多一个英雄强调色和一个 CTA 强调色。
- 不要在此调色板之外发明十六进制值。如果请求需要一个，在 artifact 中显示警告注释并使用最接近的现有 token。
