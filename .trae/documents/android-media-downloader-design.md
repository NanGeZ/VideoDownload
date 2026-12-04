# 安卓媒体下载 App — 设计方案产出计划

## Context

用户要在 Android 上开发一款独立的媒体下载工具 App，已确认三项决策：

1. **引擎路线**：复刻 Captae 的 yt-dlp 引擎打包方案（交叉编译 Python + ffmpeg + quickjs 打成 .so，支持上千网站）
2. **代码策略**：只借鉴 Captae 的设计（AGPL），代码全部重写，不直接复制
3. **本次交付**：只产出**设计方案文档**，不进行任何编译构建

功能范围（用户已选）：网页视频下载、直链 / M3U8 直播、本地素材库、剪贴板/分享入口，外加 Captae 中值得复刻的其他功能。

## 已完成的调研（输入材料）

三个 Explore 代理已产出完整调研，直接作为设计文档的素材：

- **引擎打包**：Captae 在 `scripts/mobile/android-engine/` 下的流程 —— NDK clang 编 Python 3.14（API 23）、裁剪版 ffmpeg 8（`--disable-everything` + 选配编码器）、quickjs、yt-dlp zipapp 改名 `.so` 打进 jniLibs/assets；启动链 = JNI bootstrap 解压（首解约 12MB）→ `android.os.execve` 执行可读 .so → `--js-runtimes quickjs --ffmpeg-location`。最大坑：双 ABI 工具链矩阵、16KB 对齐、YouTube JS 验证。
- **Android 无 aria2 时的兜底**：直链走纯 Rust 分块下载（HEAD/Range/合并），M3U8 无 ffmpeg 时用 Rust remux 封装 MP4 —— 新 App 若分阶段，可先做这两个自研引擎。
- **App 层可借鉴结构**：Application 单例 Runtime + StateFlow 监听模式、dataSync 前台服务（含 Android 15 每日 6 小时额度降级）、MediaStore 入库（IS_PENDING 防半文件）、Keystore AES-GCM 存密钥、自研多 Tab 返回栈导航、自研玻璃 UI 组件库、strings.xml 双语 + `Str.kt` 格式化。
- **功能清单与复杂度表**：15 错误码三元组设计（code/message/raw + action() 单点决定 UI + transient()/engine_fault() 谓词驱动重试）、队列状态机、FTS5 trigram 逐句字幕搜索、限流重试（15/45 分钟）、订阅、预设等。
- **砍掉的桌面依赖**：浏览器插件、MCP、读浏览器 cookie、微信视频号元宝解析、桌面配对遥控 → 替代为 App 内 WebView 登录、SHARE intent、打开时读一次剪贴板。

## 要做的事

在 `/workspace/` 下写**一份**设计文档（中文 Markdown），文件名 `安卓媒体下载App-设计方案.md`。这是唯一交付物，不建工程、不写代码、不装工具链。

### 文档结构

1. **产品定位与范围**：目标用户、功能范围（含明确的「不做」清单：DRM 不碰、无浏览器插件、无 MCP）、分发方式（侧载 APK，Play Store 不收下载类应用）
2. **总体架构**：分层图 —— UI (Compose) / 领域层（下载队列、素材库、错误码）/ 引擎层（yt-dlp 子进程、自研直链、自研 M3U8、ffmpeg 任务）/ 平台层（前台服务、MediaStore、剪贴板、WebView 登录）
3. **下载引擎设计**（重点章节）：
   - yt-dlp 打包流水线：各组件来源与版本、NDK 编译要点、改名进 jniLibs 的规则、bootstrap 启动链、双 ABI 策略（先 arm64-v8a）
   - 自研直链引擎与 M3U8 引擎（分片并发、AES-128、直播录制与「停止并保存」）
   - 引擎选择与降级：detect → yt-dlp / 直链 / M3U8 的判定
   - ffmpeg 任务（转换/剪辑/拼接/字幕烧录）作为独立子模块
4. **任务队列与错误体系**：任务状态机（借鉴 Captae queue.rs 设计）、15 错误码表逐条列出、action() 驱动 UI 的模式、限流重试与取消清理（防孤儿进程）
5. **素材库**：SQLite schema 设计（assets/tags/cues/subs）、FTS5 trigram 中文搜索、逐句字幕搜索规则（≥3 字走 FTS、短词退 LIKE）
6. **入口与交互**：SHARE intent、打开时读剪贴板（1 分钟内才提示的节制设计）、App 内 WebView 登录页
7. **后台与系统集成**：dataSync 前台服务、通知栏进度、Android 15 限额降级、MediaStore 入库、省电/厂商白名单提示
8. **UI 设计**：三 Tab（下载/素材库/搜索）+ 推入页、玻璃拟态视觉方向、多语言（zh 默认 + en）
9. **技术选型表**：Kotlin/Compose/版本、OkHttp、Room 或裸 SQLite、WorkManager（订阅定时）、whisper.cpp（后续阶段的字幕转写）
10. **里程碑划分**：M1 直链+M3U8 全链路（自研引擎先跑通）→ M2 接 yt-dlp 引擎 → M3 素材库+字幕 → M4 剪辑转换+订阅；每个里程碑列验收标准
11. **风险与对策**：工具链搭建坑、APK 体积（预计 40–80MB 单 ABI）、YouTube JS 验证依赖 quickjs、厂商后台限制、yt-dlp 网站改版失效时的引导话术
12. **合规**：不绕 DRM、AGPL 只借鉴不复制的边界说明、用户责任声明

### 写法要求

- 关键设计点标注「参考 Captae 的 <文件路径>，但重写」，保持借鉴可追溯
- 架构图、状态机用 Mermaid 或 ASCII 图
- 不出现任何「已实现」的表述——全文是待实施方案

## 验证

- 文档写完后自查：12 个章节齐全、功能范围与用户所选五项一一对应、无编译构建步骤混入（全文不应出现「运行 gradle build」之类的执行指令，只有设计层面的里程碑）
- 交付时用一段话总结文档核心结论 + `computer://` 链接
