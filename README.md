# Cgo

**Cgo** 是一个面向 Windows 的本地图片素材管理桌面应用，使用 React + TypeScript + Electron 开发。

项目支持多文件与整文件夹导入、文件夹拖拽整理、组合筛选、大图预览、本地持久化和深浅主题，最终打包为无需安装的绿色版软件。

> 当前版本不预置任何素材或文件夹，首次启动为空库。  
> Windows 构建产物可在 [GitHub Releases](https://github.com/CazyF0310/victorlinrf/releases/tag/v0.1.0) 中获取。

![Cgo 深色界面](docs/screenshots/main-dark.png)

## 功能

- **素材导入**：多文件拖入、整个文件夹递归导入、文件选择、剪贴板粘贴、网页图片拖入
- **文件夹管理**：创建 / 重命名 / 删除、拖拽排序、拖拽成为子文件夹、拖入文件夹完成定向归类
- **素材浏览**：网格、瀑布流、自适应、列表四种视图
- **组合筛选**：颜色、标签、方向、评分、文件类型、文件夹、分辨率、尺寸等条件
- **标签与智能文件夹**：标签增删、标签反查、保存筛选条件为智能文件夹
- **预览与操作**：大图预览、缩放拖动、评分、收藏、备注、批量移动、回收站
- **桌面能力**：本地文件持久化、文件资源管理器定位、窗口位置记忆、系统托盘、关闭行为选择
- **界面设置**：深色 / 浅色主题、默认视图、筛选面板开关、启动状态恢复

## 界面

| 深色 | 浅色 |
| --- | --- |
| ![深色界面](docs/screenshots/main-dark.png) | ![浅色界面](docs/screenshots/main-light.png) |

| 多文件导入进度 | 文件夹拖拽 |
| --- | --- |
| ![导入进度](docs/screenshots/import-progress.png) | ![文件夹拖拽](docs/screenshots/folder-drag.png) |

| 设置页 | 空库状态 |
| --- | --- |
| ![设置](docs/screenshots/settings.png) | ![空库](docs/screenshots/empty-library.png) |

## 技术栈

- React 19
- TypeScript
- Vite 7
- Electron 33
- Node.js
- 自定义 CSS 主题令牌

## 架构

```text
React renderer
  ↓
preload / contextBridge
  ↓
Electron IPC
  ↓
本地媒体文件 + library.json
```

- 渲染进程不直接访问 Node.js 文件系统；
- 通过 `preload + contextBridge + IPC` 暴露受控能力；
- 窗口启用 `contextIsolation`、`sandbox`，禁用 `nodeIntegration`；
- 导入文件保存到 Electron userData 目录，元数据写入 `library.json`；
- 主进程内置本地 HTTP 服务，用于加载构建产物和本地媒体文件。

## 本地运行

```bash
pnpm install
pnpm dev
```

开发地址：`http://127.0.0.1:5173/`

## Windows 打包

```bash
pnpm build
pnpm exec electron-builder --win --dir
```

输出目录：`release/win-unpacked`。

> 生成的软件目录必须放在**纯英文路径**下运行，例如 `D:\Cgo`。  
> 当前未做代码签名，Windows SmartScreen 可能提示“未知发布者”。

## 数据存储

| 内容 | 位置 |
| --- | --- |
| 素材元数据 | `%APPDATA%\cgo\library.json` |
| 导入的素材文件 | `%APPDATA%\cgo\media\` |
| 窗口与关闭设置 | `%APPDATA%\cgo\settings.json` |

素材、文件夹、标签和界面状态会在关闭软件时持久化，再次启动后恢复。

## 已知限制

- 仅面向 Windows；
- 未做代码签名和自动更新；
- 数据层使用 JSON 文件，暂未使用 SQLite；
- 启动路径不能包含中文；
- 没有后端服务和多端同步；
- 当前为个人项目原型，非商业级产品。

## 第三方组件

部分交互控件样式改编自 [Uiverse.io](https://uiverse.io/)，包括右键菜单、文件夹翻转卡片、收藏按钮、回到顶部按钮等，具体作者与 MIT License 信息保留在对应源码注释中。

## License

本项目采用 [PolyForm Noncommercial License 1.0.0](LICENSE)。

- 允许个人学习、研究、测试和非商业项目使用；
- **禁止任何商业使用**；
- 商业授权需要另行获得书面许可；
- 该许可证属于 source-available，不是 OSI 定义的开源许可证。

## 项目状态

个人项目 · v0.1.0
