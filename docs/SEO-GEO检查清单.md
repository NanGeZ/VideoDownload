# 枫友圈 · SEO / GEO 检查清单

> 用途：上线前与日常运营的自查清单；站长平台提交步骤供运营执行。
> 声明：GEO 措施均为辅助性优化，**不保证被任何 AI 系统引用、收录或推荐**（详见第 4 节）。

---

## 1. SEO 检查清单

### 1.1 URL 结构

- [ ] 全站 URL 语义化、稳定（`/wiki/[slug]`、`/guide/[slug]`、`/post/[id]`、`/product/[slug]`），无随机参数
- [ ] slug 一经发布不随意修改；如必须修改，旧 URL 做 301 跳转
- [ ] URL 层级不超过两级路径
- [ ] SITE_URL（`.env`）已配置为正式域名（https://），Canonical / Sitemap / RSS 均输出绝对地址
- [ ] http → https 强制跳转（Nginx 层配置）

### 1.2 Meta 与 Canonical

- [ ] 每个可索引页面有独立 SEO Title（含核心关键词、品牌词后缀）
- [ ] Meta Description 准确概括页面内容（建议 70–120 字），不堆砌关键词
- [ ] Meta Keywords 已填（仅兼容字段，不依赖其提升排名）
- [ ] Canonical 指向规范 URL；后台自定义 canonical 仅用于必要的合并场景
- [ ] 无需收录页面（后台/购物车/结算等）已被 robots.txt 屏蔽
- [ ] Robots Meta 正确（默认 index,follow；特殊页面按需 noindex）
- [ ] Open Graph title/description/image 完整（社媒分享卡片正常）
- [ ] 图片均有 ALT 文本（品种图、文章封面、商品图）
- [ ] 页面 H1 唯一且包含主题关键词；自定义 H1 需求已按页配置

### 1.3 结构化数据（Schema.org）

- [ ] 全站：Organization（企业实体）、WebSite + SearchAction（站内搜索）
- [ ] 文章页：Article（headline/datePublished/dateModified/author/publisher）
- [ ] 帖子页：DiscussionForumPosting（含回复数 InteractionCounter）
- [ ] 商品页：Product + Offer（**仅在有真实价格/库存时输出**，无真实数据不得伪造）
- [ ] 品种页：FAQPage（仅对真实可见的问答内容输出）
- [ ] 全页面：BreadcrumbList 与页面面包屑一致
- [ ] 用 Google Rich Results Test（或 Schema 校验工具）验证无错误
- [ ] 结构化数据与页面可见内容**完全一致**（不得虚标价格、库存、评分）

### 1.4 Sitemap / Robots / RSS

- [ ] `/sitemap.xml` 可访问，包含：静态页、分类、品种、文章、帖子、商品、企业页
- [ ] sitemap 中每条 URL 的 lastModified 与内容更新时间一致
- [ ] `/robots.txt` 可访问：允许抓取、屏蔽后台与交易路径、声明 sitemap 位置
- [ ] `/rss.xml` 可访问，条目链接可跳转
- [ ] `/sitemap`（HTML 站点地图）栏目链接完整
- [ ] sitemap 在三个站长平台均已提交（见 1.7）

### 1.5 内链与内容架构

- [ ] 主题集群成型：核心页「日本枫树品种大全」（/wiki）↔ 关联页（品种怎么养/土壤/叶色/组培苗区别/修剪/病虫害）
- [ ] 品种百科 ↔ 养护文章 ↔ 社区帖子 ↔ 商品 四向互链（页面相关推荐区）
- [ ] 面包屑导航全站可用（首页 → 栏目 → 内容）
- [ ] 正文内自然锚文本内链（避免「点击这里」式锚文本）
- [ ] 无孤儿页面（sitemap 中每个页面均可从站内至少两跳到达）
- [ ] **不批量生成低质量/重复/虚假文章**；宁缺毋滥，内容以专业可信为准

### 1.6 性能

- [ ] 移动端（Lighthouse 移动模式）首屏可交互时间可接受（建议 < 3s，4G 网络）
- [ ] 核心内容服务端渲染，抓取工具可见完整文本
- [ ] 图片懒加载生效；长缓存头生效（uploads 一年 immutable）
- [ ] 图片使用 WebP/AVIF（Nginx/CDN 层转换并验证）
- [ ] 无重复内容 URL（带参数与不带参数指向同一内容时 canonical 正确）
- [ ] 404 页面（not-found）友好且可返回首页

### 1.7 站长平台提交步骤

**百度搜索资源平台（ziyuan.baidu.com）**

1. 注册/登录百度搜索资源平台，「用户中心 → 站点管理」添加站点（https 域名）；
2. 选择验证方式「HTML 标签」，复制 `meta name="baidu-site-verification"` content 值；
3. 粘贴到后台「SEO → SEO 默认配置 → 百度验证码」，保存后回到百度点击「完成验证」；
4. 「数据引用 → sitemap」提交 `https://你的域名/sitemap.xml`；
5. 「链接提交」中开启自动推送（可将百度 JS 推送代码后续集成到布局）；「抓取诊断」抽查品种/文章页；
6. 后续在「索引量/流量与关键词」观察收录。

**Bing Webmaster Tools（bing.com/webmasters）**

1. 登录（可用 Microsoft 账号）→「Add a site」输入域名；
2. 选择「HTML Meta tag」验证，复制 content 值到后台「Bing 验证码」，回 Bing 验证；
3. 「Sitemaps」提交 `/sitemap.xml`；
4. 可选：配置 IndexNow（后续迭代）加速收录。

**Google Search Console（search.google.com/search-console）**

1. 添加域名或 URL 前缀资源；
2. 选择「HTML 标签」验证，复制 `google-site-verification` content 值到后台「Google 验证码」，回 GSC 验证；
3. 「Sitemaps」提交 `/sitemap.xml`；
4. 「网址检查」抽查品种/商品页可编入索引；「页面体验 / Core Web Vitals」持续关注移动端体验。

> 三个平台验证代码均由后台「SEO → SEO 默认配置」输出到页面 `<head>`，无需改代码。

---

## 2. GEO（生成式引擎优化）检查清单

> 目标：让 ChatGPT 搜索、Perplexity、Google AI、Bing Copilot 等 AI 检索系统**更容易理解**本站内容。
> 全部为辅助措施，效果不可控、不可承诺。

### 2.1 内容组织

- [ ] 页面标题明确表达主题（如「红舞姬（Acer palmatum 'Beni-maiko'）：品种特征、叶色与养护要点」）
- [ ] 文章/品种页开头 1–2 段提供简明、准确的核心答案（先结论后展开）
- [ ] H1/H2/H3 层级清晰，无跳级；小标题采用问题式或明确论点式
- [ ] 专业问题采用「问答」组织：品种 FAQ 字段每品种 3–5 组真实问答
- [ ] 重要概念提供准确定义（如「组培苗」「原生苗」「春色叶」）
- [ ] 品种参数、养护差异使用表格呈现（品种页参数表已内置）
- [ ] 每篇专业文章标注：作者、审核人、发布时间、更新时间（Article 字段 + 页面展示）
- [ ] 专业资料注明可靠来源（Species.sourceNote）；未核实内容标注「待核实」

### 2.2 实体与可引用性

- [ ] 每个品种有独立、完整、可引用的知识页（`/wiki/[slug]`，一主题一页）
- [ ] 企业实体信息统一：企业名称、品牌介绍、主营业务、联系方式在「关于我们」与 Organization JSON-LD 中一致
- [ ] 全站 NAP（名称/地址/电话）一致：页脚、联系页、结构化数据三处相同
- [ ] 清晰内链体系（AI 抓取时可沿链接理解主题集群）

### 2.3 AI 可读基础设施

- [ ] `/llms.txt` 可访问：含站点简介、核心栏目、品种与文章索引、企业信息
- [ ] `/sitemap.xml`、`/robots.txt` 完整（同 SEO 清单）
- [ ] 核心内容对爬虫可读（服务端渲染，非 JS 异步加载正文）
- [ ] llms.txt 内容与站内真实内容同步（动态生成，无需手工维护）

### 2.4 AI 爬虫策略管理

- [ ] 公司已决策 AI 爬虫策略（允许/禁止），后台「SEO → AI 爬虫策略」与决策一致
- [ ] 选择「允许」时：robots.txt 输出 GPTBot / PerplexityBot allow
- [ ] 选择「禁止」时：robots.txt 输出 GPTBot / ChatGPT-User / PerplexityBot / Google-Extended disallow
- [ ] 策略变更后用 robots.txt 在线检测工具复核

---

## 3. 日常运营节奏（建议）

| 频率 | 动作 |
| --- | --- |
| 每篇内容发布前 | 核对标题/摘要/层级/来源标注/核实状态（内容质量红线） |
| 每周 | 查看站长平台抓取与索引异常；处理死链/404 |
| 每月 | 抽查 5 个核心页结构化数据校验；核对内链完整性 |
| 每季度 | 全站 SEO 巡检（本清单 1.1–1.6）；llms.txt/robots 复核 |
| 每次大改版 | 重新提交 sitemap；URL 变更必做 301 |

---

## 4. 重要声明（必须保留）

1. **GEO 措施不保证效果**：本站所有 GEO 优化（llms.txt、问答式内容、结构化标注、内链体系等）仅为提高内容可理解性与可引用性的辅助措施，**不保证被任何 AI 搜索/生成系统引用、收录、推荐或排序**。任何 AI 系统的抓取与引用行为由其自身策略决定。
2. **llms.txt 的定位**：llms.txt 是辅助性内容索引文件，**不是**保证 AI 收录或引用的技术手段，其格式与采纳度由各 AI 系统自行决定。
3. **SEO 同样不承诺排名**：搜索引擎排名受数百项因素影响且算法持续变化，本文档措施为业界通行的良好实践，不构成排名承诺。
4. **内容合规优先**：禁止为 SEO/GEO 批量生成低质量、重复或虚假内容；结构化数据必须与页面真实可见内容一致；商品无真实价格/库存/交易信息时不得伪造 Offer 字段——长期可信度优于短期流量。
