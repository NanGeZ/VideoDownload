package com.wuheng.app.core.download

import android.content.Context
import com.wuheng.app.core.library.LibraryRepo
import com.wuheng.app.core.model.EngineKind
import com.wuheng.app.core.model.Fail
import com.wuheng.app.core.model.Job
import com.wuheng.app.core.model.JobState
import com.wuheng.app.core.model.LibraryAsset
import com.wuheng.app.core.model.MediaKind
import com.wuheng.app.core.platform.MediaSaver
import com.wuheng.app.core.platform.SettingsStore
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job as KJob
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import java.util.concurrent.ConcurrentHashMap

/**
 * 下载队列状态机。并发上限 MAX_CONCURRENT，超出的排队（QUEUED）。
 * 与 UI 只通过 jobs StateFlow 单向通信。
 */
object DownloadQueue {

    private const val MAX_CONCURRENT = 3

    private val _jobs = MutableStateFlow<List<Job>>(emptyList())
    val jobs: StateFlow<List<Job>> = _jobs

    private lateinit var app: Context
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
    private val runners = ConcurrentHashMap<String, KJob>()
    private val retryCount = ConcurrentHashMap<String, Int>()
    private val lock = Any()

    fun init(context: Context) {
        app = context.applicationContext
        MediaSaver.init(app)
    }

    // ---------- 对外动作 ----------

    fun enqueue(url: String) {
        val id = "j" + System.currentTimeMillis().toString(36) + (0..999).random().toString(36)
        val job = Job(
            id = id,
            url = url,
            title = titleFromUrl(url),
            state = JobState.QUEUED,
            createdAt = System.currentTimeMillis(),
        )
        _jobs.value = listOf(job) + _jobs.value
        pump()
    }

    fun pause(id: String) {
        val j = get(id) ?: return
        when (j.state) {
            JobState.QUEUED -> set(id) { it.copy(state = JobState.PAUSED, pausedByUser = true) }
            JobState.RUNNING, JobState.PROBING, JobState.FINISHING -> {
                set(id) { it.copy(pausedByUser = true) }
                runners[id]?.cancel()
            }
            else -> Unit
        }
    }

    fun resume(id: String) {
        val j = get(id) ?: return
        if (j.state == JobState.PAUSED) {
            retryCount.remove(id)
            set(id) { it.copy(state = JobState.QUEUED, pausedByUser = false, error = null, autoRetryAt = 0) }
            pump()
        }
    }

    fun cancel(id: String) {
        val j = get(id) ?: return
        when (j.state) {
            JobState.DONE, JobState.FAILED, JobState.CANCELLED -> Unit
            else -> {
                set(id) { it.copy(pausedByUser = false) }
                val r = runners[id]
                if (r != null && r.isActive) r.cancel()
                else set(id) { it.copy(state = JobState.CANCELLED) }
            }
        }
    }

    fun retry(id: String) {
        val j = get(id) ?: return
        if (j.state == JobState.FAILED || j.state == JobState.CANCELLED) {
            retryCount.remove(id)
            set(id) { it.copy(state = JobState.QUEUED, error = null, autoRetryAt = 0, bytesDone = 0) }
            pump()
        }
    }

    fun dismiss(id: String) {
        val r = runners[id]
        if (r != null && r.isActive) r.cancel()
        _jobs.value = _jobs.value.filterNot { it.id == id }
        runners.remove(id)
        pump()
    }

    /** CHOOSING：M1 默认已自动选档，这里把选择结果转成继续 */
    fun choose(id: String, qualityId: String?, entryIds: List<String>?) {
        val j = get(id) ?: return
        if (j.state == JobState.CHOOSING) {
            set(id) { it.copy(state = JobState.QUEUED) }
            pump()
        }
    }

    // ---------- 内部 ----------

    private fun get(id: String): Job? = _jobs.value.firstOrNull { it.id == id }

    private fun set(id: String, transform: (Job) -> Job) {
        _jobs.value = _jobs.value.map { if (it.id == id) transform(it) else it }
    }

    private fun pump() {
        synchronized(lock) {
            val active = runners.values.count { it.isActive }
            var slots = MAX_CONCURRENT - active
            if (slots <= 0) return
            val queued = _jobs.value
                .filter { it.state == JobState.QUEUED }
                .sortedBy { it.createdAt }
            for (j in queued) {
                if (slots <= 0) break
                val existing = runners[j.id]
                if (existing != null && existing.isActive) continue
                runners[j.id] = scope.launch { runJob(j.id) }
                slots--
            }
        }
    }

    private suspend fun runJob(id: String) {
        var sink: MediaSaver.Sink? = null
        try {
            set(id) { it.copy(state = JobState.PROBING, error = null, updatedAt = now()) }
            val url = get(id)?.url ?: return
            val p = probe(url)
            set(id) {
                it.copy(
                    title = p.title,
                    engine = p.kind,
                    kind = p.mediaKind,
                    updatedAt = now(),
                )
            }
            when (p.kind) {
                EngineKind.HLS -> {
                    val info = HlsEngine.inspect(p.url)
                    val ext = if (info.fmp4) "mp4" else "ts"
                    sink = MediaSaver.begin(p.title, ext, p.mediaKind)
                    set(id) { it.copy(state = JobState.RUNNING) }
                    HlsEngine.download(info.mediaUrl, sink!!) { d, t, s, txt ->
                        onProgress(id, d, t, s, txt)
                    }
                }
                else -> {
                    val ext = extFor(p.mediaKind, p.contentType, p.url)
                    sink = MediaSaver.begin(p.title, ext, p.mediaKind)
                    set(id) { it.copy(state = JobState.RUNNING) }
                    downloadDirect(p.url, sink!!) { d, t, s, txt ->
                        onProgress(id, d, t, s, txt)
                    }
                }
            }
            set(id) { it.copy(state = JobState.FINISHING, speedBps = 0, updatedAt = now()) }
            val doneBytes = get(id)?.bytesDone ?: 0
            sink!!.commit()
            val path = sink!!.path
            LibraryRepo.add(
                LibraryAsset(
                    id = System.currentTimeMillis(),
                    title = get(id)?.title ?: p.title,
                    sourceUrl = p.url,
                    path = path,
                    kind = p.mediaKind,
                    durationMs = 0,
                    sizeBytes = doneBytes,
                    coverPath = null,
                    createdAt = now(),
                    live = false,
                )
            )
            set(id) {
                it.copy(
                    state = JobState.DONE,
                    outPath = path,
                    bytesTotal = if (it.bytesTotal > 0) it.bytesTotal else doneBytes,
                    speedBps = 0,
                    progressText = null,
                    updatedAt = now(),
                )
            }
        } catch (e: CancellationException) {
            sink?.abort()
            val j = get(id)
            if (j != null) {
                set(id) {
                    if (it.pausedByUser) it.copy(state = JobState.PAUSED, speedBps = 0)
                    else it.copy(state = JobState.CANCELLED, speedBps = 0)
                }
            }
            throw e
        } catch (e: Throwable) {
            sink?.abort()
            val fail = toFail(e)
            set(id) { it.copy(state = JobState.FAILED, error = fail, speedBps = 0, updatedAt = now()) }
            if (fail.code.transient()) scheduleAutoRetry(id)
        } finally {
            runners.remove(id)
            pump()
        }
    }

    private fun onProgress(id: String, done: Long, total: Long, speed: Long, text: String?) {
        set(id) {
            it.copy(
                bytesDone = done,
                bytesTotal = total,
                speedBps = speed,
                progressText = text ?: it.progressText,
                updatedAt = now(),
            )
        }
    }

    private fun scheduleAutoRetry(id: String) {
        val n = retryCount.merge(id, 1) { a, b -> a + b } ?: 1
        if (n > 3) return
        set(id) { it.copy(autoRetryAt = now() + 5000) }
        scope.launch {
            delay(5000)
            val j = get(id) ?: return@launch
            if (j.state == JobState.FAILED && j.error?.code?.transient() == true) {
                set(id) { it.copy(state = JobState.QUEUED, error = null, autoRetryAt = 0) }
                pump()
            }
        }
    }

    private fun now() = System.currentTimeMillis()
}
