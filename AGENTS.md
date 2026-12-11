# 网站仓库（pawamamama.github.io）

纯静态站：HTML + CSS + 原生 JS，没有构建工具。

## 数据源不在这里

唯一数据源是个人页仓库的 `data/projects.json`：

```text
pawamamama/pawamamama/data/projects.json
```

本仓库的 `data/projects.json` 是生成副本，**不要直接改**。线上页面会优先从个人页仓库的 raw 地址读取最新数据，读不到才用这份副本。

加项目时：去个人页仓库改数据，然后运行：

```bash
cd ../profile
SKIP_SHOT=1 node scripts/full-a.mjs
```

新脚本**不再同步**这份副本（2026-12-11 起）。线上页面读的是个人页仓库的 raw 数据，不受影响；本地预览需要最新数据时手动复制：

```bash
cp ../profile/data/projects.json data/projects.json
```

## 发布

GitHub Pages 从 `main` 分支根目录发布，没有 Actions 部署流程。不要加回 `upload-pages-artifact` 的 workflow；之前实测它只打包了一个文件。

## 本地预览

```bash
npx http-server . -p 4317
```

然后打开 http://localhost:4317 。

## 文件说明

- `index.html`：页面骨架，只留打印机、纸张容器和脚本入口。
- `main.js`：读数据，生成每一页，控制滚动打印。
- `style.css`：打印纸、齿孔、荧光笔、印章等全部样式。
- `trail.js`：鼠标荧光笔拖尾。
- `terminal.js`：最后一页能打字的终端（help / ls / cat / open / whoami / trail / sudo）。

## 改完检查

- 桌面 1280px 和手机 375px 都没有横向滚动条。
- 控制台没有报错。
- 最后一页终端能执行 `ls`、`cat newTank`，Tab 能补全项目名。
- 不想看动画的人打开“减少动态效果”后，内容应该直接全部显示。
