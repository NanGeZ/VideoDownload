# 枫友圈 · 专业植物爱好者社区与企业电商官网

「枫友圈」是亿园生态农业有限公司的垂直植物兴趣社区与企业官方网站，整合 **枫树百科 · 交流社区 · 种植养护 · 品种鉴定 · 植物商城 · 企业官网 · SEO/GEO 内容体系**，初期以日本枫树、组培枫树苗为核心，架构上支持向盆景、花卉、园艺用品等品类扩展。

## 技术栈

- **前端**：Next.js 14（App Router、服务端渲染）+ React 18 + TypeScript + Tailwind CSS
- **后端**：Next.js Server Components / Server Actions / Route Handlers
- **数据库**：Prisma ORM + SQLite（本地开发开箱即用）/ PostgreSQL（生产部署）
- **部署**：Docker + Docker Compose（含 PostgreSQL 与自动备份服务）

## 快速开始

```bash
# 1. 安装依赖
npm install

# 2. 配置环境变量（本地开发可直接使用默认值）
cp .env.example .env

# 3. 初始化数据库与演示数据
npm run db:init        # = prisma db push + 种子数据

# 4. 启动开发服务器
npm run dev            # http://localhost:3000
```

**管理员账号**：`admin@fengyouquan.com` / `admin123456`（正式部署后请立即在「账号设置」修改密码）

演示用户：`demo1@example.com` ~ `demo5@example.com` / `demo123456`

## 常用命令

| 命令 | 说明 |
| --- | --- |
| `npm run dev` | 启动开发服务器 |
| `npm run build` | 生产构建 |
| `npm run start` | 运行生产构建 |
| `npm run db:init` | 初始化数据库 + 种子数据 |
| `npm run db:seed` | 仅执行种子（库中已有用户时需 `FORCE_SEED=1`） |
| `npm run db:studio` | 打开 Prisma Studio 数据管理界面 |
| `npm run backup` | 备份 SQLite 数据库到 `backups/` |

## 目录结构

```
├── prisma/            # 数据库 Schema 与种子脚本
├── public/            # 静态资源、上传目录、SVG 品牌图
├── scripts/           # 备份等运维脚本
├── src/
│   ├── app/           # 页面路由（前台 + /admin 后台 + SEO 路由）
│   │   ├── admin/     # 管理后台（仪表盘/内容/社区/商品/营销/SEO/系统）
│   │   ├── wiki/      # 枫树百科（品种数据库）
│   │   ├── guide/     # 种植养护知识库
│   │   ├── forum/     # 交流社区（论坛）
│   │   ├── shop/      # 植物商城
│   │   ├── product/   # 商品详情
│   │   ├── sitemap.ts / robots.ts / rss.xml / llms.txt   # SEO/GEO 基础设施
│   │   └── ...
│   ├── components/    # UI 组件、卡片、互动组件、后台组件
│   └── lib/           # 数据库、认证、SEO、工具、Server Actions
├── docs/              # PRD、架构设计、开发计划、测试报告等项目文档
├── docker-compose.yml # 生产部署（Web + PostgreSQL + 自动备份）
└── Dockerfile
```

## 部署（生产）

```bash
cp .env.example .env   # 填写 SESSION_SECRET、SITE_URL、POSTGRES_PASSWORD
# 将 prisma/schema.prisma 中 provider 改为 "postgresql"
docker compose up -d --build
docker compose exec web npx prisma db push    # 初始化表结构
```

Nginx 反向代理 + HTTPS、数据库备份恢复、管理员初始化等详见 `docs/` 目录下的说明文档。

## 重要说明

1. **数据驱动**：品种分类、商品分类、社区板块、首页模块等均为数据库配置，新增植物品类无需修改核心代码。
2. **内容可信度**：品种资料支持「待核实 / 已核实」标注，AI 辅助内容需人工审核后发布，社区鉴定结果不作为权威结论。
3. **演示数据**：种子中的品种资料、企业介绍均为示例内容（页面已标注），正式上线前请在后台替换为真实信息并完成专业核实。
4. **合规提示**：正式在中国大陆运营时，请根据实际情况完成 ICP 备案、公安联网备案及网络交易相关合规要求。
