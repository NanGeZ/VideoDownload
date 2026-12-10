# 苗木云 ERP（MapleERP）

专为中小型苗木电商企业打造的**本地化 Windows 桌面 ERP**：订单、直播一物一拍、商品苗木、库存、仓库拣货、物流、售后、数据统计与权限管理。数据保存在本机 SQLite，不依赖服务器、域名与网络。

## 快速开始

```bash
npm install
npm run dev        # 开发运行
npm test           # 业务规则自动化测试
npm run dist       # 构建并打包 Windows EXE
```

打包产物：`release/MapleERP-Setup-*.exe`（安装版）、`release/MapleERP-Portable-*.exe`（便携版）。

初始账号：`admin` / `admin123`。

## 文档

- [软件操作说明](docs/软件操作说明.md)
- [数据备份与恢复说明](docs/数据备份与恢复说明.md)
- [EXE 构建说明](docs/EXE构建说明.md)

## 技术栈

Electron（contextIsolation + 安全 IPC）· React 18 · TypeScript · Vite · Tailwind CSS · SQLite（better-sqlite3）· ECharts · ExcelJS · electron-builder

## 数据安全

- 数据库与图片存放于 `%APPDATA%\MapleERP`，与安装目录独立，升级/卸载不丢数据。
- 一键备份/恢复（数据库 + 图片附件），恢复前自动备份当前数据。
- 密码加盐哈希存储，手机号脱敏显示，关键操作留操作日志。
