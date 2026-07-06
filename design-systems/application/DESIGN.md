# Design System Inspired by Application

> Category: Professional & Corporate
> 带紫色调美学的应用仪表盘，顶栏导航，卡片式布局，开发者优先工作流。

## 1. Visual Theme & Atmosphere

紫色主题美学的应用仪表盘，顶栏导航，卡片式布局，开发者优先工作流。

- **Visual style:** 现代、简洁、高对比度、玻璃质感面板、柔和阴影、圆角组件
- **Color stance:** primary (purple), neutral, success, warning, danger
- **Design intent:** 保持输出对此风格家族的辨识度，同时保持可用性和可读性。

## 2. Color

- **Primary:** `#9333EA` — 来自风格基础的 token。
- **Secondary:** `#A855F7` — 来自风格基础的 token。
- **Success:** `#10B981` — 来自风格基础的 token。
- **Warning:** `#F59E0B` — 来自风格基础的 token。
- **Danger:** `#EF4444` — 来自风格基础的 token。
- **Surface:** `#FFFFFF` — 来自风格基础的 token。
- **Text:** `#09090B` — 来自风格基础的 token。
- **Neutral:** `#FFFFFF` — 为官方格式兼容性从 surface token 派生。

- CTA 强调优先使用 Primary (#9333EA)。
- 大背景和卡片使用 Surface (#FFFFFF)。
- 正文保持 Text (#09090B) 以确保可读性。

## 3. Typography

- **Scale:** 12/14/16/20/24/32
- **Families:** primary=Inter, display=Inter, mono=JetBrains Mono
- **Weights:** 100, 200, 300, 400, 500, 600, 700, 800, 900
- 标题应承载风格个性；正文应优化扫描性和对比度。

## 4. Spacing & Grid

- **Spacing scale:** 4/8/12/16/24/32
- 保持跨区域和组件的垂直节奏一致。
- 将列和模块对齐到可预测的网格；避免临时偏移。

## 5. Layout & Composition

- 优先使用具有一致内部 padding 的清晰内容块。
- 保持层级明显：标题 → 支持文字 → 主要行动。
- 在添加边框或阴影之前使用留白分隔关注点。

## 6. Components

- Buttons: 主要行动使用 `#9333EA`；次要行动保持中性。
- Inputs: 强大的 focus-visible 状态、清晰的标签和可预测的错误消息。
- Cards/sections: 跨页面使用一致的圆角、间距和抬升策略。

## 7. Motion & Interaction

- 使用微妙的过渡，强调 Primary (#9333EA) 作为交互信号。
- 默认为短暂、有目的的过渡（150–250ms）配合稳定缓动。
- 确保 hover、focus-visible、active、disabled 和 loading 状态明确。

## 8. Voice & Brand

- 语气应反映视觉风格：简洁、自信、特定于产品。
- 保持微文案以行动为导向，避免通用填充语言。
- 在标题中保留风格标识，同时保持 UI 标签字面和清晰。

## 9. Anti-patterns

- 当现有 token 可以解决问题时，不要引入调色板外的颜色。
- 不要通过对所有文字使用相同的字号/字重来扁平化层级。
- 不要添加降低可读性或可访问性的装饰效果。
- 不要在同一界面中混用不相关的视觉隐喻。
