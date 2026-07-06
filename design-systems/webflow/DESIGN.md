# Design System Inspired by Webflow

> Category: Design & Creative
> 视觉 Web 构建器。蓝色强调，精致营销站点美学。

## 1. Visual Theme & Atmosphere

Webflow的网站是一个视觉丰富、以工具为导向的平台，通过干净的白色表面、标志性的Webflow蓝（`#146ef5`）和丰富的次要色彩调色板（紫色、粉色、绿色、橙色、黄色、红色）传达"无需代码的设计"理念。自定义WF Visual Sans Variable字体创建了一个自信、精确的排版系统，标题使用600字重，正文使用500字重。

**核心特征：**
- 白色画布配合近黑色（`#080808`）文字
- Webflow蓝（`#146ef5`）作为主要品牌和交互色
- WF Visual Sans Variable——自定义可变字体，字重500–600
- 丰富的次要调色板：紫色`#7a3dff`、粉色`#ed52cb`、绿色`#00d722`、橙色`#ff6b00`、黄色`#ffae13`、红色`#ee1d36`
- 保守的4px–8px圆角——锐利，不圆润
- 多层阴影堆叠（5层级联阴影）
- 大写标签：10px–15px，字重500–600，宽字间距（0.6px–1.5px）
- 按钮上的translate(6px)悬停动画

## 2. Color Palette & Roles

### Primary
- **Near Black** (`#080808`): 主要文字
- **Webflow Blue** (`#146ef5`): `--_color---primary--webflow-blue`，主要CTA和链接
- **Blue 400** (`#3b89ff`): `--_color---primary--blue-400`，较浅的交互蓝色
- **Blue 300** (`#006acc`): `--_color---blue-300`，较深的蓝色变体
- **Button Hover Blue** (`#0055d4`): `--mkto-embed-color-button-hover`

### Secondary Accents
- **Purple** (`#7a3dff`): `--_color---secondary--purple`
- **Pink** (`#ed52cb`): `--_color---secondary--pink`
- **Green** (`#00d722`): `--_color---secondary--green`
- **Orange** (`#ff6b00`): `--_color---secondary--orange`
- **Yellow** (`#ffae13`): `--_color---secondary--yellow`
- **Red** (`#ee1d36`): `--_color---secondary--red`

### Neutral
- **Gray 800** (`#222222`): 深色次要文字
- **Gray 700** (`#363636`): 中等文字
- **Gray 300** (`#ababab`): 淡化文字、占位符
- **Mid Gray** (`#5a5a5a`): 链接文字
- **Border Gray** (`#d8d8d8`): 边框、分隔线
- **Border Hover** (`#898989`): 悬停边框

### Shadows
- **5-layer cascade**: `rgba(0,0,0,0) 0px 84px 24px, rgba(0,0,0,0.01) 0px 54px 22px, rgba(0,0,0,0.04) 0px 30px 18px, rgba(0,0,0,0.08) 0px 13px 13px, rgba(0,0,0,0.09) 0px 3px 7px`

## 3. Typography Rules

### Font: `WF Visual Sans Variable`, fallback: `Arial`

| Role | Size | Weight | Line Height | Letter Spacing | Notes |
|------|------|--------|-------------|----------------|-------|
| Display Hero | 80px | 600 | 1.04 | -0.8px | |
| Section Heading | 56px | 600 | 1.04 | normal | |
| Sub-heading | 32px | 500 | 1.30 | normal | |
| Feature Title | 24px | 500–600 | 1.30 | normal | |
| Body | 20px | 400–500 | 1.40–1.50 | normal | |
| Body Standard | 16px | 400–500 | 1.60 | -0.16px | |
| Button | 16px | 500 | 1.60 | -0.16px | |
| Uppercase Label | 15px | 500 | 1.30 | 1.5px | uppercase |
| Caption | 14px | 400–500 | 1.40–1.60 | normal | |
| Badge Uppercase | 12.8px | 550 | 1.20 | normal | uppercase |
| Micro Uppercase | 10px | 500–600 | 1.30 | 1px | uppercase |
| Code: Inconsolata (companion monospace font)

## 4. Component Stylings

### Buttons
- Transparent: text `#080808`, translate(6px) on hover
- White circle: 50% radius, white bg
- Blue badge: `#146ef5` bg, 4px radius, weight 550

### Cards: `1px solid #d8d8d8`, 4px–8px radius
### Badges: Blue-tinted bg at 10% opacity, 4px radius

## 5. Layout
- Spacing: fractional scale (1px, 2.4px, 3.2px, 4px, 5.6px, 6px, 7.2px, 8px, 9.6px, 12px, 16px, 24px)
- Radius: 2px, 4px, 8px, 50% — conservative, sharp
- Breakpoints: 479px, 768px, 992px

## 6. Depth: 5-layer cascading shadow system

## 7. Do's and Don'ts
- Do: Use WF Visual Sans Variable at 500–600. Blue (#146ef5) for CTAs. 4px radius. translate(6px) hover.
- Don't: Round beyond 8px for functional elements. Use secondary colors on primary CTAs.

## 8. Responsive: 479px, 768px, 992px

## 9. Agent Prompt Guide
- Text: Near Black (`#080808`)
- CTA: Webflow Blue (`#146ef5`)
- Background: White (`#ffffff`)
- Border: `#d8d8d8`
- Secondary: Purple `#7a3dff`, Pink `#ed52cb`, Green `#00d722`
