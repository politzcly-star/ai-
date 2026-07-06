# Design System Inspired by Airtable

> Category: Design & Creative
> 电子表格数据库混合。多彩，友好，结构化数据美学。

## 1. Visual Theme & Atmosphere

Airtable 的网站是一个简洁、企业友好的平台，通过白色画布配深海蓝文字（`#181d26`）和 Airtable Blue（`#1b61c9`）作为主要交互强调色来传达"精妙的简约"。Haas 字体家族（展示+正文变体）创建了一个具有正向字间距的瑞士精准排版系统。

**核心特征：**
- 白色画布配深海蓝文字（`#181d26`）
- Airtable Blue（`#1b61c9`）作为主要 CTA 和链接颜色
- Haas + Haas Groot Disp 双字体系统
- 正文文字正向字间距（0.08px–0.28px）
- 12px 圆角按钮，16px–32px 卡片
- 多层蓝色调阴影：`rgba(45,127,249,0.28) 0px 1px 3px`
- 语义主题 token：`--theme_*` CSS 变量命名

## 2. Color Palette & Roles

### Primary
- **Deep Navy** (`#181d26`): 主要文字
- **Airtable Blue** (`#1b61c9`): CTA 按钮、链接
- **White** (`#ffffff`): 主要表面
- **Spotlight** (`rgba(249,252,255,0.97)`): `--theme_button-text-spotlight`

### Semantic
- **Success Green** (`#006400`): `--theme_success-text`
- **Weak Text** (`rgba(4,14,32,0.69)`): `--theme_text-weak`
- **Secondary Active** (`rgba(7,12,20,0.82)`): `--theme_button-text-secondary-active`

### Neutral
- **Dark Gray** (`#333333`): 次要文字
- **Mid Blue** (`#254fad`): 链接/强调蓝色变体
- **Border** (`#e0e2e6`): 卡片边框
- **Light Surface** (`#f8fafc`): 微妙表面

### Shadows
- **Blue-tinted** (`rgba(0,0,0,0.32) 0px 0px 1px, rgba(0,0,0,0.08) 0px 0px 2px, rgba(45,127,249,0.28) 0px 1px 3px, rgba(0,0,0,0.06) 0px 0px 0px 0.5px inset`)
- **Soft** (`rgba(15,48,106,0.05) 0px 0px 20px`)

## 3. Typography Rules

### Font Families
- **Primary**: `Haas`, 备用字体: `-apple-system, system-ui, Segoe UI, Roboto`
- **Display**: `Haas Groot Disp`, 备用字体: `Haas`

### Hierarchy

| Role | Font | Size | Weight | Line Height | Letter Spacing |
|------|------|------|--------|-------------|----------------|
| Display Hero | Haas | 48px | 400 | 1.15 | normal |
| Display Bold | Haas Groot Disp | 48px | 900 | 1.50 | normal |
| Section Heading | Haas | 40px | 400 | 1.25 | normal |
| Sub-heading | Haas | 32px | 400–500 | 1.15–1.25 | normal |
| Card Title | Haas | 24px | 400 | 1.20–1.30 | 0.12px |
| Feature | Haas | 20px | 400 | 1.25–1.50 | 0.1px |
| Body | Haas | 18px | 400 | 1.35 | 0.18px |
| Body Medium | Haas | 16px | 500 | 1.30 | 0.08–0.16px |
| Button | Haas | 16px | 500 | 1.25–1.30 | 0.08px |
| Caption | Haas | 14px | 400–500 | 1.25–1.35 | 0.07–0.28px |

## 4. Component Stylings

### Buttons
- **Primary Blue**: `#1b61c9`, 白色文字, 16px 24px padding, 12px radius
- **White**: 白色背景, `#181d26` 文字, 12px radius, 1px 边框
- **Cookie Consent**: `#1b61c9` 背景, 2px radius (sharp)

### Cards: `1px solid #e0e2e6`, 16px–24px radius
### Inputs: Standard Haas styling

## 5. Layout
- Spacing: 1–48px (8px base)
- Radius: 2px (small), 12px (buttons), 16px (cards), 24px (sections), 32px (large), 50% (circles)

## 6. Depth
- Blue-tinted multi-layer shadow system
- Soft ambient: `rgba(15,48,106,0.05) 0px 0px 20px`

## 7. Do's and Don'ts
### Do: CTA 使用 Airtable Blue，正向字间距的 Haas，12px 圆角按钮
### Don't: 跳过正向字间距，使用重阴影

## 8. Responsive Behavior
Breakpoints: 425–1664px (23 breakpoints)

## 9. Agent Prompt Guide
- Text: Deep Navy (`#181d26`)
- CTA: Airtable Blue (`#1b61c9`)
- Background: White (`#ffffff`)
- Border: `#e0e2e6`
