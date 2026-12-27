# 给 AI agent 的安装说明

你正在帮用户在本机的 Obsidian 里安装并启用 D2L 主题。需要的文件都在这个仓库里。

只改下面提到的文件，不要动用户的笔记，也不要删除其他主题、插件或代码片段。覆盖或修改任何已有文件前，先备份到笔记库以外的地方。

## 1. 找到笔记库

读取 Obsidian 的笔记库列表，`vaults` 下每一项的 `path` 就是笔记库路径：

- macOS：`~/Library/Application Support/obsidian/obsidian.json`
- Windows：`%APPDATA%\obsidian\obsidian.json`
- Linux：`~/.config/obsidian/obsidian.json`（Flatpak 版在 `~/.var/app/md.obsidian.Obsidian/config/obsidian/obsidian.json`）

只有一个就直接用；有多个就让用户选；找不到就问用户路径。

下文的 `<vault>` 指选定的笔记库。配置文件夹默认是 `<vault>/.obsidian`，如果不存在，先问用户，不要自己新建。

## 2. 一次问清楚

主题和蓝色标题样式默认安装。下面几项一次性问用户要哪些：

- **字体**：Noto Sans SC（中文）和 JetBrains Mono（代码），装到系统里，效果才会和截图一致。
- **Section Numbering 插件**：给标题显示灰色编号，不改笔记内容。
- **Style Settings 插件**：可以调行宽、字间距和侧边栏缩进。
- **深色模式**：仓库首图是深色效果。如果用户现在不是深色，问要不要切换。

两个插件是第三方代码，用户同意后再装。

如果 Obsidian 正在运行，同时请用户自己退出，不要强制结束进程。确认已退出后再继续。

## 3. 下载仓库

下载到系统临时目录，不要放进笔记库：

```bash
git clone --depth 1 https://github.com/Hawkawk/obsidian-d2l-theme.git
```

没有 git 就下载并解压 https://github.com/Hawkawk/obsidian-d2l-theme/archive/refs/heads/main.zip 。下文的 `<repo>` 指这个文件夹，大小约 20 MB。

## 4. 复制文件

| 从 `<repo>` 复制 | 到 | 条件 |
| --- | --- | --- |
| `theme.css`、`manifest.json` | `<vault>/.obsidian/themes/D2L/` | 必装 |
| `snippets/莫兰迪标题颜色.css` | `<vault>/.obsidian/snippets/` | 必装 |
| `assets/plugins/section-numbering/` 整个文件夹 | `<vault>/.obsidian/plugins/section-numbering/` | 用户选了 |
| `assets/plugins/obsidian-style-settings/` 整个文件夹 | `<vault>/.obsidian/plugins/obsidian-style-settings/` | 用户选了 |

主题文件夹名必须是 `D2L`。如果某个插件用户已经装过，就跳过复制，保留原来的版本和设置。

用户选了字体时，先检查系统里有没有，已有的跳过。字体文件是 `assets/fonts/` 下的三个 `.ttf`：

- macOS：复制到 `~/Library/Fonts/`。
- Linux：复制到 `~/.local/share/fonts/`，然后运行 `fc-cache -f`。
- Windows：打开字体所在的文件夹，请用户选中这三个文件，右键选择“安装”。

## 5. 启用

用 JSON 解析的方式修改，保留原有内容，改完重新读取确认是合法 JSON。文件不存在就新建。

`<vault>/.obsidian/appearance.json`：

- `cssTheme` 设为 `"D2L"`。
- `enabledCssSnippets` 数组里加入 `"莫兰迪标题颜色"`，不要重复添加。
- 用户同意切换深色时，`theme` 设为 `"obsidian"`；否则不动这个字段。

`<vault>/.obsidian/community-plugins.json`（内容是一个数组，装了插件才改）：

- 加入对应的插件 ID：`"section-numbering"`、`"obsidian-style-settings"`，不要重复添加。

## 6. 向用户汇报

- 装到了哪个笔记库，新增和修改了哪些文件，备份放在哪里。
- 请用户打开 Obsidian 看效果。主题没生效时，到“设置 → 外观”里手动选择 D2L，并打开“莫兰迪标题颜色”代码片段。
- 装了插件但没生效时，到“设置 → 第三方插件”里关闭安全模式，再启用插件。这一步只能由用户在 Obsidian 里操作。
- 正文字号设为 15 时，尺寸与原网站一致，可以在“设置 → 外观”里调。
- 怎么恢复：退出 Obsidian，用备份还原改过的文件，再删除这次新增的文件。
