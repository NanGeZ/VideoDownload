package com.wuheng.app.core.download

import com.wuheng.app.core.model.ErrorCode
import com.wuheng.app.core.model.Fail
import com.wuheng.app.core.platform.MediaSaver
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.withContext
import okhttp3.Request
import java.io.IOException
import java.net.URI
import kotlin.coroutines.coroutineContext

/** HLS 检查结果 */
data class HlsInfo(
    val mediaUrl: String,
    val fmp4: Boolean,
    val live: Boolean,
    val bandwidth: Long,
    val height: Int,
    val segmentCount: Int,
)

object HlsEngine {

    /** 解析主/媒体播放列表，确定最终媒体地址与容器 */
    suspend fun inspect(masterUrl: String): HlsInfo = withContext(Dispatchers.IO) {
        var url = masterUrl
        var fmp4 = false
        var live = true
        var bw = 0L
        var height = 0
        var count = 0
        var guard = 0
        while (guard++ < 4) {
            val text = fetchText(url)
            if (text.contains("#EXT-X-STREAM-INF")) {
                val v = pickVariant(text, url) ?: throw FailException(
                    Fail(ErrorCode.NETWORK, "无法解析清晰度列表")
                )
                url = v.first
                bw = v.second
                height = parseHeight(text)
            } else {
                fmp4 = text.contains("#EXT-X-MAP")
                live = !text.contains("#EXT-X-ENDLIST")
                count = text.lineSequence().count { it.startsWith("#EXTINF") }
                break
            }
        }
        HlsInfo(url, fmp4, live, bw, height, count)
    }

    /** 下载媒体播放列表的所有分片，顺序写入 sink */
    suspend fun download(
        mediaUrl: String,
        sink: MediaSaver.Sink,
        onProgress: ProgressFn,
    ) = withContext(Dispatchers.IO) {
        val base = URI(mediaUrl)
        var text = fetchText(mediaUrl)
        var live = !text.contains("#EXT-X-ENDLIST")
        var init = extractInit(text, base)
        val out = sink.output
        var done = 0L
        val seen = HashSet<String>()
        var index = 0
        var totalSegments = text.lineSequence().count { it.startsWith("#EXTINF") }

        // 初始化分片（fMP4）
        if (init != null && seen.add(init)) {
            val bytes = fetchBytes(resolve(base, init))
            out.write(bytes); done += bytes.size
            onProgress(done, -1, 0, if (totalSegments > 0) "第 0/$totalSegments 段" else null)
        }

        while (true) {
            coroutineContext.ensureActive()
            val segs = parseSegments(text, base)
            var newSegs = 0
            for ((uri, dur) in segs) {
                if (!seen.add(uri)) continue
                coroutineContext.ensureActive()
                val bytes = try {
                    fetchBytes(uri)
                } catch (e: IOException) {
                    // 直播分片可能已轮转，跳过
                    continue
                }
                out.write(bytes)
                done += bytes.size
                newSegs++
                index++
                val text2 = if (totalSegments > 0) "第 $index/$totalSegments 段"
                else fmtDuration(done, index)
                onProgress(done, -1, 0, text2)
            }
            if (!live) break
            // 直播：等待后拉取新分片
            val target = (parseTargetDuration(text) * 1000).toLong().coerceIn(1000, 10000)
            delay(target)
            text = try {
                fetchText(mediaUrl)
            } catch (e: IOException) {
                break
            }
            val nowLive = !text.contains("#EXT-X-ENDLIST")
            if (!nowLive) {
                // 直播结束：把剩下的下完
                live = false
                continue
            }
        }
        onProgress(done, done, 0, null)
    }

    private fun fmtDuration(bytes: Long, segs: Int): String {
        val est = segs * 6 // 粗略按 6s/段
        val m = est / 60; val s = est % 60
        return "已录 %d:%02d".format(m, s)
    }

    private suspend fun fetchText(url: String): String {
        val req = Request.Builder().url(url).header("User-Agent", Http.UA).build()
        val resp = try {
            Http.client.newCall(req).execute()
        } catch (e: IOException) {
            throw FailException(Fail(ErrorCode.NETWORK, "读取播放列表失败", e.message))
        }
        resp.use {
            if (!resp.isSuccessful) throw FailException(Fail(ErrorCode.NETWORK, "播放列表返回 ${resp.code}"))
            return resp.body?.string() ?: throw FailException(Fail(ErrorCode.NETWORK, "空播放列表"))
        }
    }

    private fun fetchBytes(url: String): ByteArray {
        val req = Request.Builder().url(url).header("User-Agent", Http.UA).build()
        val resp = try {
            Http.client.newCall(req).execute()
        } catch (e: IOException) {
            throw IOException(e.message)
        }
        resp.use {
            if (!resp.isSuccessful) throw IOException("segment ${resp.code}")
            return resp.body?.bytes() ?: throw IOException("empty segment")
        }
    }

    private fun resolve(base: URI, ref: String): String = base.resolve(ref).toString()

    /** 从主播放列表挑带宽最高的变体，返回 (url, bandwidth) */
    private fun pickVariant(text: String, masterUrl: String): Pair<String, Long>? {
        val base = URI(masterUrl)
        val lines = text.lines()
        var bestUrl: String? = null
        var bestBw = -1L
        var i = 0
        while (i < lines.size) {
            val line = lines[i].trim()
            if (line.startsWith("#EXT-X-STREAM-INF")) {
                val bw = Regex("BANDWIDTH=(\\d+)").find(line)?.groupValues?.get(1)?.toLongOrNull() ?: 0L
                // 下一个非空、非注释行是 URI
                var j = i + 1
                while (j < lines.size && (lines[j].isBlank() || lines[j].trim().startsWith("#"))) j++
                if (j < lines.size) {
                    val uri = lines[j].trim()
                    if (bw > bestBw) {
                        bestBw = bw
                        bestUrl = resolve(base, uri)
                    }
                }
                i = j
            }
            i++
        }
        return bestUrl?.let { it to bestBw.coerceAtLeast(0L) }
    }

    private fun parseHeight(text: String): Int {
        // 粗略：从 RESOLUTION=1920x1080 里取高
        return Regex("RESOLUTION=\\d+x(\\d+)").findAll(text)
            .map { it.groupValues[1].toIntOrNull() ?: 0 }
            .maxOrNull() ?: 0
    }

    private fun extractInit(text: String, base: URI): String? {
        val m = Regex("#EXT-X-MAP:URI=\"([^\"]+)\"").find(text)
            ?: return null
        return resolve(base, m.groupValues[1])
    }

    private fun parseSegments(text: String, base: URI): List<Pair<String, Long>> {
        val out = ArrayList<Pair<String, Long>>()
        var pendingMs = 0L
        for (raw in text.lines()) {
            val line = raw.trim()
            if (line.startsWith("#EXTINF")) {
                val sec = line.substringAfter(':').substringBefore(',').toDoubleOrNull() ?: 0.0
                pendingMs = (sec * 1000).toLong()
            } else if (line.isNotEmpty() && !line.startsWith("#")) {
                out.add(resolve(base, line) to pendingMs)
                pendingMs = 0L
            }
        }
        return out
    }

    private fun parseTargetDuration(text: String): Double {
        val m = Regex("#EXT-X-TARGETDURATION:([\\d.]+)").find(text)
        return m?.groupValues?.get(1)?.toDoubleOrNull() ?: 6.0
    }
}
