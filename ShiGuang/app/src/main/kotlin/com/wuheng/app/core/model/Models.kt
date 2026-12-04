package com.wuheng.app.core.model

/** 任务状态机：QUEUED → PROBING → CHOOSING? → RUNNING ⇄ PAUSED → FINISHING → DONE / FAILED */
enum class JobState {
    QUEUED, PROBING, CHOOSING, RUNNING, PAUSED, FINISHING, DONE, FAILED, CANCELLED
}

enum class EngineKind { DIRECT, HLS, YTDLP }

/** 15 个错误码：code 不随语言变，UI 只按 action() 渲染按钮 */
enum class ErrorCode(val action: Action) {
    NEED_LOGIN(Action.LOGIN),
    NEED_VERIFY(Action.OPEN_WEB),
    REGION_BLOCKED(Action.INFO),
    RATE_LIMITED(Action.AUTO_RETRY),
    NETWORK(Action.RETRY),
    REMOVED(Action.REMOVE),
    DRM(Action.INFO),
    PAYWALL_PREVIEW(Action.INFO),
    ENGINE_BROKEN(Action.INFO),
    STORAGE(Action.CHANGE_DIR),
    PAUSED_RESUME_FAIL(Action.RESTART),
    CANCELLED(Action.NONE),
    SUBTITLE_FAIL(Action.RETRY),
    OUTPUT_EXISTS(Action.RENAME),
    UNKNOWN(Action.COPY);

    /** 瞬时错误：驱动自动重试 */
    fun transient() = this == NETWORK || this == RATE_LIMITED

    companion object {
        fun fromName(n: String): ErrorCode = entries.firstOrNull { it.name == n } ?: UNKNOWN
    }
}

enum class Action { NONE, LOGIN, OPEN_WEB, INFO, AUTO_RETRY, RETRY, REMOVE, CHANGE_DIR, RESTART, RENAME, COPY }

/** 人话失败信息：message 随界面语言，raw 是引擎原文（可复制上报） */
data class Fail(
    val code: ErrorCode,
    val message: String,
    val raw: String? = null,
    val site: String? = null,
    val reason: String? = null,
)

enum class EngineKindHint { AUTO }

data class Quality(
    val id: String,        // 引擎内部格式 id
    val label: String,     // "1080p" "720p"
    val height: Int,
    val sizeBytes: Long,   // 0 = 未知
)

data class Entry(          // 播放列表 / 分 P / 多视频帖子的一项
    val id: String,
    val title: String,
    val index: Int,
    val durationMs: Long,
    val url: String,
)

data class Probe(          // 读信息结果（还没开始下）
    val title: String,
    val site: String?,
    val coverUrl: String?,
    val isLive: Boolean,
    val durationMs: Long,
    val qualities: List<Quality>,
    val entries: List<Entry>,   // 非空 = 需要用户选择（choosing）
)

enum class MediaKind { VIDEO, AUDIO, IMAGE, LIVE }

data class Job(
    val id: String,
    val url: String,
    val title: String,
    val state: JobState,
    val engine: EngineKind = EngineKind.DIRECT,
    val kind: MediaKind = MediaKind.VIDEO,
    val bytesDone: Long = 0,
    val bytesTotal: Long = -1,      // -1 未知
    val speedBps: Long = 0,
    val error: Fail? = null,
    val outPath: String? = null,    // 完成后的绝对路径
    val coverPath: String? = null,
    val durationMs: Long = 0,
    val createdAt: Long = System.currentTimeMillis(),
    val updatedAt: Long = System.currentTimeMillis(),
    val pausedByUser: Boolean = false,
    val autoRetryAt: Long = 0,      // 限流后自动重试时间戳，0=无
    val progressText: String? = null, // 人话进度："第 12/48 段" "已录 12:34"
)

data class LibraryAsset(
    val id: Long,
    val title: String,
    val sourceUrl: String?,
    val path: String,
    val kind: MediaKind,
    val durationMs: Long,
    val sizeBytes: Long,
    val coverPath: String?,
    val createdAt: Long,
    val live: Boolean,
)

data class CueHit(
    val assetId: Long,
    val title: String,
    val text: String,
    val startMs: Long,
)
