package com.wuheng.app.core.download

import com.wuheng.app.core.model.EngineKind
import com.wuheng.app.core.model.ErrorCode
import com.wuheng.app.core.model.Fail
import com.wuheng.app.core.model.MediaKind
import com.wuheng.app.core.model.Probe
import com.wuheng.app.core.model.Quality
import com.wuheng.app.core.platform.MediaSaver
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import java.io.IOException
import java.util.concurrent.TimeUnit
import kotlin.coroutines.coroutineContext

/** 让 Fail 能被抛出/捕获的包装（Fail 本身只是数据） */
class FailException(val fail: Fail) : Exception(fail.message)

/** 引擎共享的 HTTP 客户端（无代理：App 跑在用户设备上直连） */
object Http {
    val client: OkHttpClient = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(30, TimeUnit.SECONDS)
        .writeTimeout(30, TimeUnit.SECONDS)
        .followRedirects(true)
        .followSslRedirects(true)
        .build()

    const val UA =
        "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Mobile Safari/537.36"
}

/** 进度回调：done/total(-1未知)/speedBps/人话进度 */
typealias ProgressFn = (done: Long, total: Long, speed: Long, text: String?) -> Unit

class ProbeResult(
    val url: String,
    val kind: EngineKind,
    val mediaKind: MediaKind,
    val title: String,
    val contentType: String,
)

/** 探测远端资源类型并取标题；失败抛 FailException */
suspend fun probe(url: String): ProbeResult = withContext(Dispatchers.IO) {
    val req = Request.Builder().url(url).header("User-Agent", Http.UA).build()
    val resp = try {
        Http.client.newCall(req).execute()
    } catch (e: IOException) {
        throw FailException(Fail(ErrorCode.NETWORK, "网络连接失败", e.message))
    }
    resp.use {
        if (!resp.isSuccessful && resp.code !in 300..399) {
            throw when (resp.code) {
                401, 403 -> FailException(Fail(ErrorCode.NEED_LOGIN, "需要登录才能访问"))
                404, 410 -> FailException(Fail(ErrorCode.REMOVED, "资源不存在或已删除"))
                429 -> FailException(Fail(ErrorCode.RATE_LIMITED, "请求过于频繁"))
                else -> FailException(Fail(ErrorCode.NETWORK, "服务器返回 ${resp.code}"))
            }
        }
        val ct = resp.header("Content-Type")?.substringBefore(';')?.trim()?.lowercase() ?: ""
        val name = resp.header("Content-Disposition")?.let {
            Regex("filename\\*?=(?:UTF-8'')?\"?([^\";]+)", RegexOption.IGNORE_CASE)
                .find(it)?.groupValues?.get(1)
        }
        val finalUrl = resp.request.url.toString()
        val ext = finalUrl.substringAfterLast('.').substringBefore('?').substringBefore('#').lowercase()
        val engine: EngineKind
        val media: MediaKind
        when {
            ct.contains("mpegurl") || ext == "m3u8" -> {
                engine = EngineKind.HLS; media = MediaKind.VIDEO
            }
            ct.startsWith("video/") || ext in VIDEO_EXT -> {
                engine = EngineKind.DIRECT; media = MediaKind.VIDEO
            }
            ct.startsWith("audio/") || ext in AUDIO_EXT -> {
                engine = EngineKind.DIRECT; media = MediaKind.AUDIO
            }
            ct.startsWith("image/") || ext in IMAGE_EXT -> {
                engine = EngineKind.DIRECT; media = MediaKind.IMAGE
            }
            ct.startsWith("text/html") || ct.startsWith("application/xhtml") -> {
                throw FailException(
                    Fail(
                        ErrorCode.ENGINE_BROKEN,
                        "这是一个网页链接，需要完整下载引擎才能解析",
                        reason = "html",
                    )
                )
            }
            else -> {
                engine = EngineKind.DIRECT
                media = MediaKind.VIDEO
            }
        }
        ProbeResult(finalUrl, engine, media, name ?: titleFromUrl(finalUrl), ct)
    }
}

private val VIDEO_EXT = setOf("mp4", "m4v", "mkv", "webm", "mov", "flv", "avi", "ts", "3gp")
private val AUDIO_EXT = setOf("mp3", "m4a", "aac", "flac", "wav", "ogg", "opus", "wma")
private val IMAGE_EXT = setOf("jpg", "jpeg", "png", "webp", "gif", "bmp", "heic")

fun titleFromUrl(url: String): String {
    val path = url.substringBefore('?').substringBefore('#')
    val last = path.substringAfterLast('/').substringBeforeLast('.')
    val decoded = runCatching { java.net.URLDecoder.decode(last, "UTF-8") }.getOrDefault(last)
    return decoded.ifBlank {
        runCatching { java.net.URI(url).host ?: url }.getOrDefault(url)
    }
}

fun extFor(kind: MediaKind, contentType: String, url: String): String = when (kind) {
    MediaKind.IMAGE -> "jpg"
    MediaKind.AUDIO -> "m4a"
    else -> {
        val fromCt = when {
            contentType.contains("mp4") -> "mp4"
            contentType.contains("webm") -> "webm"
            contentType.contains("matroska") -> "mkv"
            contentType.contains("quicktime") -> "mov"
            contentType.contains("png") -> "png"
            contentType.contains("jpeg") -> "jpg"
            contentType.contains("webp") -> "webp"
            else -> ""
        }
        if (fromCt.isNotBlank()) fromCt
        else {
            val e = url.substringBefore('?').substringAfterLast('.').lowercase()
            if (e in VIDEO_EXT || e in AUDIO_EXT || e in IMAGE_EXT) e else "mp4"
        }
    }
}

/** 直链下载：流式写入 sink，按块上报进度 */
suspend fun downloadDirect(
    url: String,
    sink: MediaSaver.Sink,
    onProgress: ProgressFn,
) = withContext(Dispatchers.IO) {
    val req = Request.Builder().url(url).header("User-Agent", Http.UA).build()
    val resp = try {
        Http.client.newCall(req).execute()
    } catch (e: IOException) {
        throw FailException(Fail(ErrorCode.NETWORK, "下载连接失败", e.message))
    }
    resp.use {
        if (!resp.isSuccessful) {
            throw FailException(Fail(ErrorCode.NETWORK, "下载失败（${resp.code}）"))
        }
        val body = resp.body ?: throw FailException(Fail(ErrorCode.NETWORK, "空响应"))
        val total = body.contentLength()
        val input = body.byteStream()
        val buf = ByteArray(64 * 1024)
        val out = sink.output
        var done = 0L
        var lastTick = System.currentTimeMillis()
        var lastDone = 0L
        var n: Int
        while (input.read(buf).also { n = it } >= 0) {
            coroutineContext.ensureActive()
            out.write(buf, 0, n)
            done += n
            val now = System.currentTimeMillis()
            if (now - lastTick >= 500) {
                val speed = (done - lastDone) * 1000 / (now - lastTick)
                onProgress(done, total, speed, null)
                lastTick = now
                lastDone = done
            }
        }
        onProgress(done, if (total > 0) total else done, 0, null)
    }
}

fun simpleProbe(p: ProbeResult, durationMs: Long = 0): Probe =
    Probe(
        title = p.title,
        site = runCatching { java.net.URI(p.url).host }.getOrNull(),
        coverUrl = null,
        isLive = false,
        durationMs = durationMs,
        qualities = listOf(Quality("best", "默认", 0, 0)),
        entries = emptyList(),
    )

fun toFail(e: Throwable): Fail = when (e) {
    is FailException -> e.fail
    is kotlinx.coroutines.CancellationException -> throw e
    else -> Fail(ErrorCode.UNKNOWN, e.message ?: "未知错误", raw = e.toString())
}
