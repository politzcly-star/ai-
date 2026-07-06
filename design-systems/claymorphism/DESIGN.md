# Design System Inspired by Claymorphism

> Category: Morphism & Effects
> 柔和圆润的类 3D 形状，模拟可塑黏土，带活泼膨胀元素和多彩表面。

## 1. Visual Theme & Atmosphere

柔和、圆润的类 3D 形状，模拟可塑黏土，带活泼、膨胀的元素和多彩的表面。

- **视觉风格：** 现代、高对比度、活泼
- **色彩立场：** 主要色、中性色、成功、警告、危险
- **设计意图：** 保持输出可识别为此风格家族，同时保留可用性和可读性。

## 2. Color

- **Primary:** `#3B82F6` — Token from style foundations.
- **Secondary:** `#FFFFFF` — Token from style foundations.
- **Success:** `#16A34A` — Token from style foundations.
- **Warning:** `#D97706` — Token from style foundations.
- **Danger:** `#DC2626` — Token from style foundations.
- **Surface:** `#FFFFFF` — Token from style foundations.
- **Text:** `#1C398E` — Token from style foundations.
- **Neutral:** `#FFFFFF` — Derived from the surface token for official format compatibility.

- 更倾向于使用 Primary（#3B82F6）作为 CTA 强调。
- 使用 Surface（#FFFFFF）作为大背景和卡片。
- 保持正文使用 Text（#1C398E）以确保可读性。

## 3. Typography

- **Scale:** desktop-first expressive scale
- **Families:** primary=Montserrat, display=Poppins, mono=JetBrains Mono
- **Weights:** 100, 200, 300, 400, 500, 600, 700, 800, 900
- 标题应承载风格个性；正文应优化扫描性和对比度。

## 4. Spacing & Grid

- **Spacing scale:** 4/8/12/16/24/32
- 在各部分和组件之间保持垂直节奏一致。
- 将列和模块对齐到可预测的网格；避免临时偏移。

## 5. Layout & Composition

- 更倾向于清晰的内容块和一致的内部填充。
- 保持层次明显：标题 → 支持文字 → 主要行动。
- 使用留白来分隔关注点，然后才添加边框或阴影。

## 6. Components

- 按钮：主要操作使用 `#3B82F6`；次要操作保持中性。
- 输入：强大的 focus-visible 状态、清晰的标签和可预测的错误消息。
- 卡片/区域：在整个页面使用一致的圆角、间距和提升策略。

## 7. Motion & Interaction

- 使用强调 Primary（#3B82F6）作为交互信号的微妙过渡。
- 默认使用短暂、有目的的过渡（150–250ms），配合稳定缓动。
- 确保 hover、focus-visible、active、disabled 和 loading 状态明确。

## 8. Voice & Brand

- 语气应反映视觉风格：简洁、自信、针对产品。
- 保持微文案以行动为导向，避免通用填充语言。
- 在标题中保留风格标识，同时保持 UI 标签文字化和清晰。

## 9. Anti-patterns

- 当现有令牌可以解决问题时，不要引入调色板外的颜色。
- 不要通过使用相同的字体大小/字重来扁平化层次。
- 不要添加降低可读性或可访问性的装饰效果。
- 不要在同一个界面中混合不相关的视觉隐喻。
