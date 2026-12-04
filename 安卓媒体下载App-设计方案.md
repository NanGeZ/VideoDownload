# 安卓媒体下载 App — 设计方案

> 状态：设计方案（未实施）。目标平台 Android 8.0+（minSdk 26），主架构 arm64-v8a。
> 本方案只借鉴 Captae（AGPL-3.0）的设计思想，所有代码重写，不复制其源码。

---

## 1. 产品定位与范围

### 1.1 一句话定位

手机上的本地媒体下载与素材管理工具：粘贴链接或从任意 App 分享进来，自动挑清晰度、下载、存成好用的文件，放进能按字幕全文搜索的素材库。

### 1.2 功能范围（MVP → 完整）

| # | 功能 | 阶段 |
|---|---|---|
| 1 | 网页视频下载（YouTube、B 站、抖音、TikTok、X、Instagram 等，走 yt-dlp，覆盖上千网站） | M2 |
| 2 | 直链下载（多线程分块、断点续传） | M1 |
| 3 | M3U8/HLS 流下载与直播录制（「从现在开始录」「停止并保存」） | M1 |
| 4 | 清晰度选择、播放列表/分 P 挑选、只下一段 | M2 |
| 15 | 15 个错误码 + 「原因 + 下一步按钮」的失败提示体系 | M1 |
| 6 | 分享入口（其他 App 分享文本/链接进来直接下载） | M1 |
| 7 | 剪贴板入口（打开 App 时读一次，1 分钟内的链接才提示） | M1 |
| 8 | 本地素材库：入库、分类、标签、全文搜索 | M3 |
| 9 | 逐句字幕搜索（搜到台词列出第几句、第几秒） | M3 |
| 10 | 字幕获取与本机转写（whisper.cpp，后续） | M4 |
| 11 | ffmpeg 任务：格式转换、精确剪辑、拼接、烧字幕 | M4 |
| 12 | 订阅频道（WorkManager 定时检查，新视频提醒/自动下载） | M4 |
| 13 | App 内 WebView 登录（要登录的网站登录一次） | M3 |

### 1.3 明确不做

- **不绕 DRM**：Netflix、Disney+、VIP 付费内容等识别后直接拒绝，给出说明，不尝试破解。
- **不做浏览器插件、MCP、命令行**：手机上没有这些接缝。
- **不读其他浏览器的 cookie**（Android 上拿不到），登录态只来自 App 内 WebView。
- **不做微信视频号**（Captae 借助桌面登录态解析，手机端风险高、收益低）。
- **不自动填验证码**：碰到人机验证打开网页让用户自己点。

### 1.4 分发方式

Google Play 明确禁止 YouTube 下载类应用，只能：
- 自签名 APK 直接分发（Release 页 / 网盘）；
- F-Droid（若开源）；
- 预期：首版只做侧载 APK，附 SHA256。

---

## 2. 总体架构

```
┌────────────────────────────────────────────────────────┐
│  UI 层  Compose + 自研玻璃组件库                          │
│  下载页 / 素材库 / 搜索 / 设置 / 任务详情 / WebView 登录    │
└──────────────┬─────────────────────────────────────────┘
               │ StateFlow 单向数据流（UI 零业务逻辑）
┌──────────────▼─────────────────────────────────────────┐
│  领域层  DownloadManager（队列状态机）                     │
│  ErrorKit（15 错误码） / LibraryRepo（素材库+FTS5）         │
│  Subscriptions（订阅） / Presets（预设）                    │
└──────┬───────────────────────┬─────────────────────────┘
       │                       │
┌──────▼──────────┐   ┌────────▼────────────────────────┐
│  引擎层（子进程）  │   │  ffmpeg 任务引擎（子进程）          │
│  · yt-dlp+Python │   │  转换 / 剪辑 / 拼接 / 烧字幕       │
│  · 自研直链引擎    │   └─────────────────────────────────┘
│  · 自研 M3U8 引擎 │
└──────┬──────────┘
┌──────▼─────────────────────────────────────────────────┐
│  平台层  前台服务(dataSync) / 通知栏进度 / MediaStore 入库   │
│  剪贴板 / SHARE intent / WebView 登录 / Keystore 密钥      │
└────────────────────────────────────────────────────────┘
```

**核心原则**（借鉴 Captae，重写实现）：

1. **UI 零业务逻辑**：界面只收集 StateFlow、发动作；失败原因、按钮、重试策略全在领域层。
2. **外部程序一律子进程调用**：不链接 yt-dlp/ffmpeg 的代码（许可证上是聚合而非衍生作品）。
3. **每个动作可取消**：取消后半成品和中间文件删掉，不留孤儿进程。
4. **代码里写中文原文**，包 `tr()` 查词表（i18n 设计，见 §8.4）。

---

## 3. 下载引擎设计（重点）

### 3.1 引擎选择与判定（detect）

```
输入 URL
 ├─ 匹配 m3u8(.m3u8 / application/vnd.apple.mpegurl) ──→ M3U8 引擎
 ├─ 常见媒体直链（.mp4/.mp3/.flac/… + Range 可用）    ──→ 直链引擎
 └─ 其他（网站域名白名单/特征）                        ──→ yt-dlp 引擎
       yt-dlp 读不了（网站改版、要登录、地区限制…）
         ──→ 按错误码给原因和下一步按钮（见 §5）
```

判定失败不硬猜：探测（HEAD / yt-dlp --flat-playlist 只读信息）拿到明确结果才开下。

### 3.2 yt-dlp 引擎打包（本项目最难的部分）

目标：在 Android 上跑通 `yt-dlp → Python 3.14 → quickjs(解 YouTube JS 验证) → ffmpeg` 整条链。

**流水线**（一次性搭好，脚本化）：

```
scripts/engine/
 ├─ fetch.sh        拉取：Python 3.14 官方 Android 包（含 libpython + 标准库）
 │                    ffmpeg 8.x（源码）、quickjs（源码）、yt-dlp zipapp + 官方公钥
 ├─ build-python.sh NDK clang（API 23）./configure --host aarch64-linux-android
 │                    拷入官方共享库与标准库，删掉 test/（约省 42MB）
 ├─ build-ffmpeg.sh 源码编译，--disable-everything 按裁剪清单选：
 │                    解封装(mp4/mpegts/hls) + 解码(h264/h265/aac/mp3) + 编码(libmp3lame/aac) + png/jpeg
 │                    不开 MediaCodec（子进程用不了 JVM）
 ├─ build-quickjs.sh 编成可执行，供 --js-runtimes 调用
 └─ stage.sh        改名规则打包：
                      ytdlp.zip        → ytdlp.zip （存 assets，解压）
                      bootstrap.py     → 存 assets
                      python/ffmpeg/qjs → lib<名>.so 进 jniLibs/<abi>/
```

**关键机制**：

- **为什么改名 .so**：Android 10 起只有安装器管理的原生库目录里的文件能 `execve`；且压缩包内非 `lib*.so` 的文件会被解压器处理/校验，改名可原样保留。
- **启动链**（Kotlin + 一个极小的 C 启动器）：
  1. App 首次启动，JNI 调 `bootstrap()` 把 assets 里的 `engine.zip` 解压到 `noBackupFilesDir/captae-engine/`（首解约 12MB，一两秒）；
  2. `Os.setenv` 设 `CAPTAE_ENGINE_HOME`、`TMPDIR`、`XDG_CACHE_HOME`、`HOME`、`SSL_CERT_FILE`（把系统证书库导出成 PEM——Android 系统证书目录是旧式哈希命名，OpenSSL 直接读不了）；
  3. 下载时用 C 启动器（无 shell）`execvp` 原生库目录里的 `libytdlp.so`，argv0 换成引擎名；
  4. 传参：`--js-runtimes quickjs --ffmpeg-location <dir> --no-part`（按需）。
- **证书**：`SSL_CERT_FILE` 指向导出的 PEM（AndroidCAStore 全量，含用户自装证书），yt-dlp 与 ffmpeg 的 OpenSSL 共用。
- **每日自检更新 yt-dlp**（可选，M3 后）：下载官方 zipapp → 官方公钥验签 + SHA256 → 自检通过才切换，坏了自动回退。
- **体积预估**：单 ABI（arm64）jniLibs + assets 压缩后约 40–60MB；MVP 只打 arm64-v8a，稳定后再加 armeabi-v7a/x86_64。

**风险与对策**（详见 §11）：双 ABI × Python/ffmpeg/quickjs 的工具链矩阵是最大坑——先单 ABI 打通，脚本全程固定版本号。

### 3.3 自研直链引擎（M1，不依赖 yt-dlp）

为什么自研而不用系统 DownloadManager：要进度、分块、并发、与队列/错误码体系统一。

- `HEAD` 探测拿 `Content-Length` / `Accept-Ranges`；服务器支持 Range → 8 路并发分块（OkHttp），不支持 → 单流；
- 分块写临时文件 `.part`，全部完成校验大小后原子改名；
- 断点续传：队列持久化已下载字节，重开接着写；
- 重定向、超时（连接 15s / 读 30s）、限速上报进任务日志；
- 无 Content-Length 时先显示 0，下起来后更新（Captae 同款处理）。

### 3.4 自研 M3U8 引擎（M1）

自己写的原因：要分片进度格、失败分片单独重试、直播「只在两段之间停」，yt-dlp/ffmpeg 给不出这些。

- **点播**：拉 master playlist → 选变体（默认最高档，UI 可切换）→ 拉 media playlist → 并发下载分片（8 路）→ 逐片校验 `#EXT-X-DISCONTINUITY` → 拼接 TS → 封装 MP4；
- **加密流**：`#EXT-X-KEY` AES-128-CBC，IV 按规范取（缺省用序列号），key 明文只在内存；
- **直播录制**：循环拉增量分片，UI 显示已录时长；「停止并保存」= 停拉 → 补齐在途分片 → 收尾封装 → 入库；直播自己结束自动保存；
- **封装**：有 ffmpeg 子进程时用 ffmpeg remux；没有（或未来不带 ffmpeg 的轻量包）时用纯 Rust/Kotlin 的 MP4 封装器（Captae `remux.rs` 的思路：H.264/AAC 直接裸流装箱，400–650 MB/s，卡在 IO）；
- **收尾数据**：录制中途被杀的原始分片留在 `cacheDir/.captae-tmp/`，下次启动检测到就续封装入库，7 天后清理。

### 3.5 ffmpeg 任务引擎（M4）

独立子进程模块，与下载引擎共用打包的 ffmpeg：

- 任务类型：`convert`（格式）、`trim`（剪辑，keyframe 快截 / `--precise` 精确重编码）、`concat`（拼接）、`burn-subtitles`（烧字幕）；
- 能只换封装就不重编码（先探测流兼容性）；
- 每个任务可取消，取消删中间文件；
- 输出命名：原名 + 后缀，重名加「(2)」，**绝不覆盖已有文件**。

---

## 4. 任务队列（DownloadManager）

### 4.1 状态机

```
            ┌──────── cancel ────────┐
            ▼                        │
 queued → probing → choosing → running ⇄ paused → finishing → done
            │          │        │                  │
            └──────────┴────────┴──── failed ◄─────┘
                                     (可 retry，按错误码决定延时)
```

- `probing`：读信息（时长、封面、各清晰度大小、是否直播）；
- `choosing`：播放列表/多视频帖子/清晰度需要用户选时停在这里，卡片上给选择 UI；
- `running ⇄ paused`：暂停发信号给子进程（SIGTERM 给进程组，不 `kill -9`），续传从 `.part` 接着写；
- `finishing`：校验、封装、入库前核对（网页、单张图片不许当视频入库）；
- **直播任务特殊**：录过的直播在素材库标 `live`，查重跳过（「这个视频下载过了」不适用于直播）；
- **只下一段特殊**：不算「下载过了」，文件名和标题带时间段。

### 4.2 持久化与进程模型

- 队列存 SQLite（`jobs` 表），App 被杀后重开恢复：暂停的保持暂停、在途的续传；
- 领域层跑在 Application 级单例（`SupervisorJob` + 自建 scope），Rust/引擎回调只更新 StateFlow；
- **进程树管理**：每个任务记 pid，取消/退出时对进程组发 SIGTERM（防孤儿 ffmpeg —— Captae 三轮测试里最常见的问题之一）；App 收 `onTaskRemoved`/SIGTERM 时先收拾子进程再退出。

### 4.3 限流重试

按错误码 `RATE_LIMITED`：自动重试两次，间隔 15 分钟、45 分钟，任务卡上显示「xx:xx 后自动重试」并允许手动立即重试。

---

## 5. 错误体系（ErrorKit）

借鉴 Captae `errors.rs` 的三元组设计，**逐条重写**：

### 5.1 结构

```kotlin
data class Fail(
  val code: ErrorCode,      // 机器读，固定枚举，不随语言变
  val message: String,      // 人话，随界面语言（15 条 × 8 语言词表）
  val raw: String?,         // 引擎原文末尾 12 行，可复制上报
  val site: String?,        // 站点名，「登录 B站」按钮和文案共用
  val reason: String?,      // 固定子原因码（image_post / radio…），UI 不做文字匹配
)
```

### 5.2 15 个错误码 → 15 个「下一步按钮」

| 错误码 | 含义 | action() 给的按钮 |
|---|---|---|
| `NEED_LOGIN` | 要登录 | 「登录 <site>」→ WebView 登录页 |
| `NEED_VERIFY` | 人机验证 | 「去验证」→ 打开网页 |
| `REGION_BLOCKED` | 地区限制 | 「知道了」+ 说明 |
| `RATE_LIMITED` | 被限流 | 「自动重试」（15/45 分钟） |
| `NETWORK` | 网络被拦/超时 | 「重试」 |
| `REMOVED` | 视频已删除 | 「移除任务」 |
| `DRM` | 受 DRM 保护 | 「为什么不行」说明 |
| `PAYWALL_PREVIEW` | 付费只拿到试看 | 「知道了」，**不入库** |
| `ENGINE_BROKEN` | 引擎暂时读不了该网站 | 「用分享方式试」/ 引导更新 yt-dlp |
| `STORAGE` | 空间不足/权限 | 「换保存位置」 |
| `PAUSED_RESUME_FAIL` | 续传失败 | 「重新开始」 |
| `CANCELLED` | 用户取消 | 静默 |
| `SUBTITLE_FAIL` | 字幕失败 | 「重试」 |
| `OUTPUT_EXISTS` | 输出已存在 | 「换个名字」 |
| `UNKNOWN` | 兜底 | 「复制错误信息」 |

**关键规则**：
- UI 里**零 if-else 判断失败原因**，只按 `code.action()` 渲染按钮；
- `transient()` 谓词（NETWORK/RATE_LIMITED）驱动自动重试，`engineFault()` 驱动「换引擎/引导插件」；
- 失败信息永远带站点名和可复制的原文，绝不只有一句「下载失败」。

---

## 6. 素材库（M3）

### 6.1 Schema（SQLite，Room 或裸 SQLite）

```sql
assets(id, title, source, source_url, path, kind, duration_s, width, height,
       size, cover_path, created_at, section_start, section_end, live, category_id)
tags(asset_id, tag)                 -- 多对多
cues(asset_id, idx, start_ms, end_ms, text, lang)   -- 逐句字幕
categories(id, name, merged_into)   -- 分类（可改名、合并）
subs(asset_id, lang, path)          -- 字幕文件
jobs(...)                           -- 下载队列（§4）
```

### 6.2 搜索（FTS5 trigram）

- 虚表 `cues_fts`（FTS5, tokenize='trigram'）+ `assets_fts`（title/description/tags）；
- **trigram 对中文免分词**，3 字及以上自动走 FTS；不足 3 字退回 `LIKE`（FTS5 trigram 的硬限制）；
- 搜台词结果格式：`「…这句台词…」 —— 视频标题 · 第 37 秒`，点进去从该秒起播；
- 「剪出这一句」= 拿 cues 的 start/end（前后各放宽 1 秒）调 `trim`。

### 6.3 入库流程

下载完成 → 校验（时长>0、能探测到流、非网页非纯图片）→ 拷/移到最终位置 → 写库 → 发 `libraryChanged` 事件 → UI 刷新。失败留在任务列表报错，不产生半入库记录。

---

## 7. 入口与交互

### 7.1 分享入口（M1）

- Manifest 注册 `ACTION_SEND text/plain` → `MainActivity` 提取文本里第一条 URL（正则，兼容抖音/小红书/B 站分享出来的一段话）→ 弹底部卡片确认「下载？」→ 入队；
- 支持一次多条链接，回车全部开始。

### 7.2 剪贴板入口（M1，节制设计）

- **复制的那一刻什么都不弹**（隐私红线）；
- 只在用户**打开 App 的瞬间**读一次剪贴板（`ClipboardManager.getPrimaryClip`），链接形似且**复制时间在 1 分钟内**才在下载页顶部提示「检测到链接，下载？」；
- 不做后台常驻剪贴板监听（Android 13+ 有系统级「剪贴板访问」提示，后台读还会吓到用户）。

### 7.3 App 内 WebView 登录（M3）

- 任务失败 `NEED_LOGIN` → 点按钮 → 全屏 WebView 打开该站登录页，顶部工具条显示「正在 <site> 输入密码」；
- 登录成功判定：目标域名 cookie 变化 / 页面跳转特征 → 存入 **EncryptedSharedPreferences（Android Keystore AES-GCM）** → 关窗，等待中的任务继续；
- 登录态只在下载时临时注入 yt-dlp（`--cookies` 临时文件，用完即删）；
- YouTube 默认不带登录态，仅年龄限制/会员内容时才带（防账号被风控），首次提示一句。

### 7.4 下载页

- 输入框 + 粘贴按钮（读剪贴板）+ 多链接粘贴；
- 任务卡片：封面、标题、进度条、速度、分片进度格（M3U8）、暂停/继续/取消、失败时的原因行 + action 按钮；
- `choosing` 状态的卡片内嵌选择器：清晰度列表（带各档大小）、播放列表勾选、分 P 勾选。

---

## 8. 后台、系统集成与 UI

### 8.1 前台服务

- `foregroundServiceType="dataSync"`，`POST_NOTIFICATIONS` 首次下载时申请；
- 通知：进度百分比、速度、暂停/继续按钮（PendingIntent action）；
- **Android 15 每日 6 小时 dataSync 额度**：`onTimeout` 到点把任务优雅暂停、通知提示「明天继续或点此重试」，而不是被系统硬杀；
- `startForegroundService` 失败（后台启动限制）→ 降级为「任务已排队，回到前台后继续」提示通知。

### 8.2 入库与存储

- **不需要存储权限**：视频/音频/图片用 `MediaStore` 写 `Movies|Music|Pictures/Captae/`（`IS_PENDING=1` 写完置 0，防相册看到半文件）；临时文件全在 `cacheDir`；
- 下载目录可设置（默认 `Movies/Captae`）；
- 存储不足：提前 `StatFs` 检查，`STORAGE` 错误给「换位置」按钮。

### 8.3 UI 与视觉

- Jetpack Compose + 自研玻璃组件层（取样背景模糊的卡片/面板/底部弹层/液态 Tab 栏）——视觉方向参考 Captae「轻玻璃」：中性近白底、唯一强调色、只有浮在内容上的东西用玻璃；
- 导航：三 Tab（下载 / 素材库 / 搜索）+ 每 Tab 独立返回栈 + 底部 Sheet（任务详情、选择器、设置），**不用 navigation-compose 也行，自研 Map<NavStack>**（简单可控）；
- 动效：统一曲线与时长表，系统「减少动态效果」开启时全部降级为淡入淡出；
- 字体/图标：Geist（OFL）+ 单一线性图标集。

### 8.4 多语言

- `res/values/strings.xml`（简中原文）+ `values-en/`，后续 8 语言；
- 代码里 `stringResource` 直接用；**失败文案等动态文本**走词表机制（key → 中文原文 → 译文），保证错误码文案随语言切换。

---

## 9. 技术选型

| 部分 | 选择 | 理由 |
|---|---|---|
| 语言/UI | Kotlin 2.x + Jetpack Compose | 现代、单语言栈 |
| 架构 | 单例 Runtime + StateFlow（手动 DI） | 项目规模不需要 Hilt；依赖少、可测 |
| 网络 | OkHttp | 下载、探测、代理都用它 |
| 数据 | SQLite（Room 可选）+ FTS5 trigram | 素材库全文搜索的核心，Room 不影响用裸 FTS |
| 定时 | WorkManager | 订阅频道 6 小时检查、限流延时重试 |
| WebView 登录 | 系统 WebView + Keystore 加密存储 | 无第三方 SDK |
| 下载执行 | 子进程（C 启动器 execvp） | yt-dlp/ffmpeg 不进进程，许可证与稳定性 |
| 字幕转写 | whisper.cpp（M4，后续评估） | Android 上 Python venv 不可行，whisper.cpp 有 Android 支持 |
| 构建 | Gradle + NDK r28 + cargo 不需要 | **本方案不引入 Rust**（Captae 用 Rust 是为四端共享核心；纯手机 App 用 Kotlin 重写队列/直链/M3U8，复杂度可控） |

> 关于「不引入 Rust」的取舍：Captae 的 Rust 核心价值在桌面/CLI/插件/MCP 四端复用；手机端独占时 Kotlin 可直接表达同样设计（状态机、错误码、分片引擎），省掉 UniFFI 与交叉编译一整层。若未来要做 iOS，再评估共享核心。

---

## 10. 里程碑

| 阶段 | 内容 | 验收标准 |
|---|---|---|
| **M1 直链 + M3U8 全链路** | 工程骨架、队列状态机、15 错误码、直链引擎、M3U8 引擎（含直播录制）、前台服务、通知、MediaStore 入库、分享入口、剪贴板入口、下载页 UI | 粘贴直链和 m3u8 链接能下完入相册；暂停/继续/取消不留孤儿进程；直播能「从现在开始录」到「停止并保存」；失败卡片都显示原因和按钮 |
| **M2 yt-dlp 引擎** | 引擎打包流水线（fetch/build/stage 脚本）、启动链、证书导出、probe（清晰度/时长/封面）、清晰度与播放列表选择、只下一段、代理 | arm64 包内 yt-dlp 能读 YouTube/B 站并下完；YouTube JS 验证通过（quickjs 生效）；读不了的站点按错误码给引导 |
| **M3 素材库 + 登录** | SQLite schema、FTS5 搜索、逐句字幕、WebView 登录、cookies 注入、素材详情页 | 下载完自动入库；搜台词命中到句和秒；B 站要登录的视频登录后能下 |
| **M4 ffmpeg 任务 + 订阅** | 转换/剪辑/拼接/烧字幕、whisper 转写、订阅频道、预设 | 转 MP3、剪一段、拼两个都成功且可取消；订阅到新视频有提醒/自动下载 |

每个里程碑结束跑一遍回归清单（Captae 的测试方法可借鉴：杀进程不留孤儿、暂停重开仍暂停、下载中更新/退出接着下）。

---

## 11. 风险与对策

| 风险 | 影响 | 对策 |
|---|---|---|
| yt-dlp 打包工具链搭不起来 | M2 阻塞 | 先单 ABI（arm64）；每步脚本固定版本可重跑；Captae 已验证此路线可行，坑点已知（见 §3.2） |
| YouTube 改版 / JS 验证失败 | 网页视频不可用 | quickjs 随包；yt-dlp 每日自检更新（验签）；失败给「更新引擎」按钮 |
| APK 体积 40–60MB+ | 用户下载门槛 | 单 ABI 起步；App Bundle 分发（若以后上架）；页面明示包含哪些组件 |
| 厂商后台限制（小米/华为杀后台） | 下载中断 | 前台服务 + 通知常驻；设置页给「自启动白名单」引导（按厂商分支） |
| 网站改版导致成功率下降 | 体验 | 错误码 `ENGINE_BROKEN` 明确归因，不报笼统失败；引导更新 yt-dlp |
| 分发被 Play 拒 | 无法上架 | 预期内，侧载 + SHA256，见 §1.4 |
| 法律/合规 | 用户风险 | 不绕 DRM；README/关于页放「只下载你有权下载的内容」声明；不内置任何绕过验证码逻辑 |

---

## 12. 合规与许可证

- **不绕 DRM**（§1.3），识别即拒绝；
- **本项目代码**：自定许可证（若开源建议 MPL-2.0 或 Apache-2.0，避免 AGPL 传染——因为我们只借鉴设计不复制代码）；
- **随包外部程序**：yt-dlp（Unlicense）、FFmpeg（GPL，**独立进程调用属聚合**，需在关于页附源码获取方式与 SHA256）、quickjs（MIT）、whisper.cpp（MIT）——发布时附 `THIRD_PARTY_NOTICES` 与 GPL 源码包；
- **不内置**：绕过验证码、破解会员、地理围栏规避类逻辑。

---

## 附：与 Captae 的对应关系（借鉴索引，代码均重写）

| 本方案章节 | 参考的 Captae 位置 |
|---|---|
| §3.2 引擎打包 | `scripts/mobile/android-engine/`、`apps/android/engine/` |
| §3.3/3.4 自研引擎 | `crates/captae-core/src/engine/{direct,hls,remux}.rs` |
| §4 队列状态机 | `crates/captae-core/src/queue.rs` |
| §5 错误码 | `crates/captae-core/src/errors.rs` |
| §6 素材库/FTS5/cues | `crates/captae-core/src/library.rs` |
| §7 剪贴板节制设计 | `crates/captae-core/src/clipboard.rs`、DESIGN 9.1 |
| §8.1 前台服务 | `apps/android/app/core/DownloadService.kt` 的设计（含 Android 15 限额处理） |
| §8.2 MediaStore | `apps/android/app/core/MediaSaver.kt` 的设计（IS_PENDING、catchUp） |
| §8.3 UI/玻璃组件 | `apps/android/glass/` 的设计、`docs/design/README.md` 视觉规范 |
| §10 里程碑回归清单 | `HANDOFF.md` 测试状态章节的方法 |
