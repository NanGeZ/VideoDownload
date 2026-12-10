# 苗木云 ERP EXE 构建说明

## 一、环境要求

| 项目 | 版本 |
|---|---|
| 操作系统 | Windows 10/11 x64（推荐打包）；Linux/macOS 亦可交叉打包 Windows 安装包 |
| Node.js | >= 20（推荐 22/24） |
| npm | >= 10 |
| 磁盘空间 | >= 3 GB（含 Electron 与构建缓存） |

## 二、获取源码与安装依赖

```bash
npm install
```

国内网络建议使用镜像（项目已内置 `.npmrc`）：

```
registry=https://registry.npmmirror.com
electron_mirror=https://registry.npmmirror.com/-/binary/electron/
electron_builder_binaries_mirror=https://registry.npmmirror.com/-/binary/electron-builder-binaries/
```

### Electron 二进制下载失败的处理

若 `npm install` 在下载 Electron 二进制时超时，可先跳过二进制安装，再用备用脚本预下载（脚本使用 Node 原生 fetch，写入 `@electron/get` 缓存后安装即命中缓存）：

```bash
ELECTRON_SKIP_BINARY_DOWNLOAD=1 npm install
node scripts/fetch-electron.mjs            # 读取 node_modules/electron 的版本
node node_modules/electron/install.js      # 从缓存解压出 dist
```

## 三、开发调试

```bash
npm run dev        # 启动 Vite 开发服务器 + Electron 窗口
```

## 四、构建与打包

```bash
# 1. 生成图标（build/icon.png、build/icon.ico，已随仓库提供可跳过）
npm run gen:icon

# 2. 类型检查（可选）
npm run typecheck

# 3. 自动化业务测试（订单去重、一苗一单、备份恢复、重启持久化等）
npm test

# 4. 构建渲染进程 + 主进程
npm run build

# 5. 打包 Windows 安装包与便携版
npm run pack:win
# 或一条龙：
npm run dist
```

产物位于 `release/` 目录：

| 文件 | 说明 |
|---|---|
| `MapleERP-Setup-1.0.0.exe` | Windows 安装程序（NSIS） |
| `MapleERP-Portable-1.0.0.exe` | 便携版（免安装） |

## 五、安装包特性

- 支持自定义安装路径（安装向导可选择目录）。
- 自动创建桌面快捷方式与开始菜单入口「苗木云 ERP」。
- 支持标准卸载（控制面板 / 设置 → 应用）。
- **卸载不会删除业务数据**（`deleteAppDataOnUninstall: false`）。
- 数据库、图片、备份位于 `%APPDATA%\MapleERP`，与安装目录独立；覆盖安装升级不丢数据。
- 软件图标与产品名称（MapleERP / 苗木云 ERP）完整。

## 六、Windows 实机验收清单

> 构建命令成功 ≠ 安装包测试通过。发布前必须在 Windows 10/11 实机（或 Windows 兼容构建/测试环境）完成以下验证：

1. 运行 `MapleERP-Setup-1.0.0.exe`，确认可自定义路径安装、生成快捷方式、安装完成后自动启动。
2. 登录（admin/admin123），执行《软件操作说明》中的核心流程：创建直播场次 → 录入一物一拍 → 导入抖店订单 → 订单匹配 → 拣货 → 发货 → 物流 → 售后。
3. 关闭软件并重启（必要时重启电脑），确认全部业务数据仍在。
4. 创建备份 → 人为修改/删除部分数据 → 恢复备份 → 确认数据回到备份状态。
5. 覆盖安装新版本 → 确认数据保留。
6. 卸载软件 → 确认 `%APPDATA%\MapleERP` 数据仍在 → 重新安装 → 数据可继续使用。
7. 运行便携版 exe 确认免安装可用。

## 七、技术栈

Electron（主进程 + Preload + contextIsolation 安全 IPC）、React 18 + TypeScript + Vite、Tailwind CSS、SQLite（better-sqlite3，仅主进程访问）、Zod、ECharts、ExcelJS、electron-builder（NSIS + Portable）。

## 八、项目结构

```
electron/            主进程（db、ipc、services、preload）
src/                 渲染进程（pages、components、lib）
shared/types.ts      主/渲染进程共享类型
tests/               业务规则自动化测试（vitest）
scripts/             图标生成、Electron 二进制预下载
docs/                操作、备份、构建说明
electron-builder.yml 打包配置
```

## 九、常见问题

- **better-sqlite3 与 Windows 打包**：打包脚本会自动执行 `scripts/prepare-win-sqlite.mjs`，从 GitHub 下载 better-sqlite3 的 win32-x64 + Electron ABI 预编译模块并替换（`npmRebuild: false`，避免在非 Windows 环境交叉编译失败）。打包完成后如需恢复本机运行的模块：`node scripts/prepare-win-sqlite.mjs --restore`。
- **打包时下载 NSIS/WinCodeSign 超时**：确认 `electron_builder_binaries_mirror` 已配置；或在可联网环境打包。
- **Linux/macOS 交叉打包提示 `wine is required`**：嵌入 exe 图标与版本信息需要 wine（rcedit 为 32 位程序，还需 32 位支持）：`sudo dpkg --add-architecture i386 && sudo apt update && sudo apt install wine64 wine32:i386`。Windows 本机打包无需 wine。
- **杀毒软件误报**：NSIS 安装包未签名时可能被误报，正式发布建议购买代码签名证书对 `MapleERP-Setup-*.exe` 签名。
