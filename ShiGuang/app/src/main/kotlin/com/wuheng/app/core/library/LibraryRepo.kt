package com.wuheng.app.core.library

import android.content.Context
import com.wuheng.app.core.model.CueHit
import com.wuheng.app.core.model.LibraryAsset
import com.wuheng.app.core.model.MediaKind
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

/**
 * 本地素材库。文件式 JSON 持久化（无 Room 依赖），读写都在 IO 调度器。
 * version 每次增删 +1，UI 据此重新查询。
 */
object LibraryRepo {

    private const val FILE = "library.json"

    private val _version = MutableStateFlow(0L)
    val version: StateFlow<Long> = _version

    private lateinit var app: Context
    private val items = ArrayList<LibraryAsset>()
    private var loaded = false

    fun init(context: Context) {
        app = context.applicationContext
    }

    private fun file() = File(app.filesDir, FILE)

    private fun ensureLoaded() {
        if (loaded) return
        loaded = true
        items.clear()
        val f = file()
        if (!f.isFile) return
        runCatching {
            val arr = JSONArray(f.readText())
            for (i in 0 until arr.length()) {
                val o = arr.getJSONObject(i)
                items.add(
                    LibraryAsset(
                        id = o.getLong("id"),
                        title = o.optString("title"),
                        sourceUrl = o.optString("sourceUrl").takeIf { it.isNotBlank() },
                        path = o.optString("path"),
                        kind = runCatching { MediaKind.valueOf(o.optString("kind")) }
                            .getOrDefault(MediaKind.VIDEO),
                        durationMs = o.optLong("durationMs"),
                        sizeBytes = o.optLong("sizeBytes"),
                        coverPath = o.optString("coverPath").takeIf { it.isNotBlank() },
                        createdAt = o.optLong("createdAt"),
                        live = o.optBoolean("live"),
                    )
                )
            }
        }
    }

    private fun persist() {
        val arr = JSONArray()
        for (a in items) {
            val o = JSONObject()
            o.put("id", a.id)
            o.put("title", a.title)
            o.put("sourceUrl", a.sourceUrl ?: "")
            o.put("path", a.path)
            o.put("kind", a.kind.name)
            o.put("durationMs", a.durationMs)
            o.put("sizeBytes", a.sizeBytes)
            o.put("coverPath", a.coverPath ?: "")
            o.put("createdAt", a.createdAt)
            o.put("live", a.live)
            arr.put(o)
        }
        val f = file()
        val tmp = File(f.parentFile, f.name + ".part")
        tmp.writeText(arr.toString())
        if (!tmp.renameTo(f)) f.writeText(arr.toString())
    }

    /** 下载完成入库；同一路径只保留一条（覆盖旧记录） */
    suspend fun add(asset: LibraryAsset): Unit = withContext(Dispatchers.IO) {
        ensureLoaded()
        items.removeAll { it.path == asset.path }
        items.add(0, asset)
        persist()
        _version.value = _version.value + 1
    }

    suspend fun search(q: String): List<LibraryAsset> = withContext(Dispatchers.IO) {
        ensureLoaded()
        val key = q.trim()
        if (key.isEmpty()) items.sortedByDescending { it.createdAt }
        else items.filter {
            it.title.contains(key, true) ||
                (it.sourceUrl?.contains(key, true) == true) ||
                it.path.contains(key, true)
        }.sortedByDescending { it.createdAt }
    }

    /** 字幕/文本检索（M1 暂无转写数据，返回空；接口保留给 M3） */
    suspend fun searchCues(q: String): List<CueHit> = withContext(Dispatchers.IO) {
        emptyList()
    }

    suspend fun delete(id: Long, deleteFile: Boolean): Unit = withContext(Dispatchers.IO) {
        ensureLoaded()
        val idx = items.indexOfFirst { it.id == id }
        if (idx >= 0) {
            if (deleteFile) runCatching { File(items[idx].path).delete() }
            items.removeAt(idx)
            persist()
            _version.value = _version.value + 1
        }
    }

    suspend fun byPath(path: String): LibraryAsset? = withContext(Dispatchers.IO) {
        ensureLoaded()
        items.firstOrNull { it.path == path }
    }
}
