# D2L for Obsidian

把[《动手学深度学习》网站](https://zh.d2l.ai/)的版式搬进 Obsidian 的主题，有深色和浅色两套。

*An unofficial Obsidian theme that brings the look of the [Dive into Deep Learning](https://zh.d2l.ai/) website to your notes, in dark and light.*

![深色模式](screenshots/dark.png)

## 灵感出处

灵感来自《动手学深度学习》（Dive into Deep Learning，D2L）的中文网站 **[zh.d2l.ai](https://zh.d2l.ai/)**。它的排版读起来很舒服，我想在自己的笔记里也用上，于是有了这个主题。感谢原书作者 Aston Zhang、Zachary C. Lipton、Mu Li 和 Alexander J. Smola。

- **浅色**：字体、字号、行高、间距和颜色按网站的实测值复刻。
- **深色**：版式与浅色相同，配色取自 [Dark Reader](https://github.com/darkreader/darkreader) 渲染该网站的效果。
- **改动**：表格宽度跟随内容、整体居中，只保留行间分割线；侧边栏缩进收窄，给文件名多留些位置。

这是个人制作的非官方主题，与原书作者及 D2L 项目没有关联。

## 更多截图

浅色模式：

![浅色模式](screenshots/light.png)

表格：

![表格](screenshots/dark-table.png)

Callout：

![Callout](screenshots/dark-callout.png)

## 安装

需要 Obsidian 1.8.0 或更高版本。

### 让 AI agent 安装

把这句话发给能读写本机文件的 agent（如 Claude Code、Codex）：

```text
帮我安装 Obsidian 的 D2L 主题，按这份说明操作：https://raw.githubusercontent.com/Hawkawk/obsidian-d2l-theme/main/AGENT_INSTALL.md
```

### 手动安装

1. 下载 [theme.css](theme.css) 和 [manifest.json](manifest.json)，放进笔记库的 `.obsidian/themes/D2L/` 文件夹（没有就新建）。
2. 打开 Obsidian 的“设置 → 外观”，在“主题”里选择 **D2L**。

也可以在笔记库根目录用 git 安装：

```bash
git clone https://github.com/Hawkawk/obsidian-d2l-theme.git .obsidian/themes/D2L
```

### 字体

西文字体 Source Sans 3 已内嵌，不用另装。下面两种字体装在系统里，效果才会和截图一致：

- 中文：[Noto Sans SC](https://fonts.google.com/noto/specimen/Noto+Sans+SC)，没装时使用系统自带的中文字体，如苹方、微软雅黑
- 代码：[JetBrains Mono](https://www.jetbrains.com/lp/mono/)，没装时使用系统等宽字体

正文字号设为 15 时，尺寸与网站一致；设成其他字号会等比缩放。

### 做出截图里的深色效果

深色截图里的蓝色标题和标题编号不是主题自带的，需要另外打开：

- **蓝色标题**：把 [snippets/莫兰迪标题颜色.css](snippets/莫兰迪标题颜色.css) 放进 `.obsidian/snippets/`，再到“设置 → 外观 → CSS 代码片段”里启用。不启用时，标题是接近白色的浅灰。
- **标题编号**：安装社区插件 [Section Numbering](https://github.com/perezamadorluisenrique-gif/section-numbering)，主题会把编号显示成灰色。

## 可调选项

安装 [Style Settings](https://github.com/community-archive/obsidian-style-settings) 插件后，可以调整：

| 选项 | 默认值 |
| --- | --- |
| 正文行宽 | 正文字号的 59.5 倍 |
| 正文字间距 | 0 |
| 侧边栏每层缩进 | 8px |

## 自己修改

样式都在 `theme.src.css` 里。改完运行下面的命令，会内嵌字体、生成 `theme.css`，并安装到指定的笔记库：

```bash
python3 build.py /path/to/vault
```

不写路径则只生成 `theme.css`。

## 许可

- 主题代码：[MIT](LICENSE)
- 内嵌字体 Source Sans 3：Copyright 2010-2020 Adobe，[SIL Open Font License 1.1](fonts/OFL.txt)
- 截图中的示例文字和代码：部分改编自《动手学深度学习》，原书文字采用 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)，示例代码采用[修改版 MIT](https://github.com/smolix/d2l-neu/blob/main/LICENSE-SAMPLECODE)。含有这些文字的截图同样按 CC BY-SA 4.0 提供。
