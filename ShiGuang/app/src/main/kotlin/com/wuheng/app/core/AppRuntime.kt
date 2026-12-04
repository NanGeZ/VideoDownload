package com.wuheng.app.core

import android.content.Context
import com.wuheng.app.core.download.DownloadQueue
import com.wuheng.app.core.library.LibraryRepo
import com.wuheng.app.core.platform.DownloadService
import com.wuheng.app.core.platform.SettingsStore
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch

/**
 * Application 级单例。UI 只依赖这里的 StateFlow 和动作方法，
 * 不感知引擎/数据库细节。回调只更新 Flow，不碰 Composable。
 */
object AppRuntime {

    val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)

    /** 下载任务列表（按 createdAt 倒序） */
    val jobs: StateFlow<List<com.wuheng.app.core.model.Job>> get() = DownloadQueue.jobs

    /** 素材库版本号：每次增删 +1，UI 据此重新查询 */
    val libraryVersion: StateFlow<Long> get() = LibraryRepo.version

    /** 一次性提示（Snackbar） */
    private val _notice = MutableStateFlow<String?>(null)
    val notice: StateFlow<String?> = _notice

    @Volatile private var started = false

    fun init(context: Context) {
        if (started) return
        synchronized(this) {
            if (started) return
            started = true
            val app = context.applicationContext
            SettingsStore.init(app)
            LibraryRepo.init(app)
            DownloadQueue.init(app)
            DownloadService.ensureWatching(app)
        }
    }

    fun notice(msg: String) {
        _notice.value = msg
        scope.launch {
            kotlinx.coroutines.delay(3000)
            if (_notice.value == msg) _notice.value = null
        }
    }

    // ---- 下载动作 ----
    fun enqueue(url: String) = DownloadQueue.enqueue(url)
    fun pause(id: String) = DownloadQueue.pause(id)
    fun resume(id: String) = DownloadQueue.resume(id)
    fun cancel(id: String) = DownloadQueue.cancel(id)
    fun retry(id: String) = DownloadQueue.retry(id)
    fun dismiss(id: String) = DownloadQueue.dismiss(id)
    /** choosing 状态：用户选定清晰度/分P后继续 */
    fun choose(id: String, qualityId: String?, entryIds: List<String>?) =
        DownloadQueue.choose(id, qualityId, entryIds)

    // ---- 素材库 ----
    suspend fun searchAssets(q: String) = LibraryRepo.search(q)
    suspend fun searchCues(q: String) = LibraryRepo.searchCues(q)
    suspend fun deleteAsset(id: Long, deleteFile: Boolean) = LibraryRepo.delete(id, deleteFile)

    fun setStorageDir(dir: String) = SettingsStore.setStorageDir(dir)
    fun storageDir(): String = SettingsStore.storageDir()
}
