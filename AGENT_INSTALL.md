# 给 AI agent 的安装说明

你正在帮用户在本机的 Obsidian 里安装并启用 D2L 主题。默认做完第 1～4 步，第 5 步先问用户。

只改下面提到的文件，不要动用户的笔记，也不要删除其他主题、插件或代码片段。

## 1. 找到笔记库

读取 Obsidian 的笔记库列表，`vaults` 下每一项的 `path` 就是笔记库路径：

- macOS：`~/Library/Application Support/obsidian/obsidian.json`
- Windows：`%APPDATA%\obsidian\obsidian.json`
- Linux：`~/.config/obsidian/obsidian.json`（Flatpak 版在 `~/.var/app/md.obsidian.Obsidian/config/obsidian/obsidian.json`）

只有一个就直接用；有多个就列出来让用户选；找不到就问用户路径。

下文的 `<vault>` 指选定的笔记库。配置文件夹默认是 `<vault>/.obsidian`，如果不存在，先问用户，不要自己新建。

## 2. 下载主题

把下面两个文件下载到 `<vault>/.obsidian/themes/D2L/`（文件夹名必须是 `D2L`）：

- https://raw.githubusercontent.com/Hawkawk/obsidian-d2l-theme/main/theme.css
- https://raw.githubusercontent.com/Hawkawk/obsidian-d2l-theme/main/manifest.json

如果已经有同名文件，先备份到笔记库以外的地方，再覆盖。

下载后检查：`theme.css` 约 250 KB，开头有 `D2L for Obsidian`；`manifest.json` 是合法 JSON，`name` 为 `D2L`。不符合就停下来告诉用户。

## 3. 下载蓝色标题样式

这是仓库首图里的标题颜色，只在深色模式生效。保存为 `<vault>/.obsidian/snippets/莫兰迪标题颜色.css`，已有同名文件时同样先备份：

- https://raw.githubusercontent.com/Hawkawk/obsidian-d2l-theme/main/snippets/%E8%8E%AB%E5%85%B0%E8%BF%AA%E6%A0%87%E9%A2%98%E9%A2%9C%E8%89%B2.css

## 4. 启用

先检查 Obsidian 是否在运行。如果在运行，请用户自己退出，不要强制结束进程，等用户确认后再继续。

然后备份 `<vault>/.obsidian/appearance.json`（没有就新建一个），用 JSON 解析的方式修改，保留其他所有字段：

- `cssTheme` 设为 `"D2L"`。
- `enabledCssSnippets` 数组里加入 `"莫兰迪标题颜色"`，保留原有的项，不要重复添加。
- `theme` 保持不变。它控制深浅色：`"obsidian"` 是深色，`"moonstone"` 是浅色，`"system"` 是跟随系统。如果现在不是深色，告诉用户首图是深色效果，问要不要切换。

改完重新读取一遍，确认是合法 JSON 且内容正确。

## 5. 可选项（逐项问用户）

- **字体**：西文字体已内嵌在主题里。要和截图一致，还需要在系统里安装 Noto Sans SC（中文）和 JetBrains Mono（代码），已经装了就跳过。
  - macOS 有 Homebrew 时：`brew install --cask font-noto-sans-sc font-jetbrains-mono`
  - 其他情况从官方页面下载：[Noto Sans SC](https://fonts.google.com/noto/specimen/Noto+Sans+SC)、[JetBrains Mono](https://www.jetbrains.com/lp/mono/)
- **标题自动编号**：社区插件 Section Numbering。请用户打开 `obsidian://show-plugin?id=section-numbering` 自己安装并启用。
- **调整行宽、字间距和侧边栏缩进**：社区插件 Style Settings。请用户打开 `obsidian://show-plugin?id=obsidian-style-settings` 自己安装并启用。
- **正文字号**：设为 15 时尺寸与原网站一致，在“设置 → 外观”里调。

## 6. 向用户汇报

- 装到了哪个笔记库，新增和修改了哪些文件，备份放在哪里。
- 请用户打开 Obsidian 看效果。如果没有生效，到“设置 → 外观”里手动选择主题 D2L，并打开“莫兰迪标题颜色”代码片段。
- 怎么恢复：退出 Obsidian，用备份还原改过的文件，再删除这次新增的文件。
