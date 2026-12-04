package com.wuheng.app.core.platform

import android.content.ContentValues
import android.content.Context
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import com.wuheng.app.core.model.MediaKind
import java.io.File
import java.io.FileOutputStream
import java.io.OutputStream

/**
 * 落盘层：把下载好的字节写进系统媒体库。
 *  API 29+：写 MediaStore（IS_PENDING），免权限、立即可见；
 *  API 26–28：直接写公共目录文件，再触发媒体扫描。
 */
object MediaSaver {

    class Sink internal constructor(
        /** 本地文件：<29 为最终文件；≥29 为 cache 临时文件 */
        val localFile: File,
        /** ≥29 的 MediaStore uri，<29 为 null */
        private val uri: Uri?,
        private val os: OutputStream,
        /** 记入素材库的路径：≥29 为 content uri 字符串，<29 为绝对文件路径 */
        val path: String,
        val displayName: String,
    ) {
        val output: OutputStream get() = os

        fun commit() {
            os.flush()
            os.close()
            if (uri != null) clearPending()
        }

        fun abort() {
            runCatching { os.close() }
            val u = uri
            if (u != null) {
                runCatching { appResolver.delete(u, null, null) }
            } else {
                runCatching { localFile.delete() }
            }
        }

        private fun clearPending() {
            val u = uri ?: return
            val v = ContentValues().apply { put(MediaStore.MediaColumns.IS_PENDING, 0) }
            runCatching { appResolver.update(u, v, null, null) }
        }
    }

    private lateinit var app: Context
    private val appResolver get() = app.contentResolver

    fun init(context: Context) {
        app = context.applicationContext
    }

    private fun sanitize(name: String): String {
        val base = name.replace(Regex("[\\\\/:*?\"<>|\\x00-\\x1f]"), "_").trim()
        return base.ifBlank { "shiguang_${System.currentTimeMillis()}" }
    }

    /** 打开一个输出目标；调用方写完调 commit()，失败调 abort() */
    fun begin(title: String, ext: String, kind: MediaKind): Sink {
        val name = sanitize("${title}.$ext")
        return if (Build.VERSION.SDK_INT >= 29) beginMediaStore(name, ext, kind)
        else beginLegacyFile(name, kind)
    }

    private fun mimeFor(ext: String): String = when (ext.lowercase()) {
        "mp4", "m4v", "mov", "mkv", "webm", "ts", "flv", "avi" -> "video/*"
        "mp3", "m4a", "aac", "flac", "wav", "ogg", "opus" -> "audio/*"
        "jpg", "jpeg", "png", "webp", "gif" -> "image/*"
        "srt", "vtt", "txt" -> "text/plain"
        else -> "application/octet-stream"
    }

    private fun beginMediaStore(name: String, ext: String, kind: MediaKind): Sink {
        val isVideo = kind == MediaKind.VIDEO || kind == MediaKind.LIVE
        val collection: Uri = if (isVideo) {
            MediaStore.Video.Media.EXTERNAL_CONTENT_URI
        } else {
            MediaStore.Downloads.EXTERNAL_CONTENT_URI
        }
        val relDir = if (isVideo) "Movies/ShiGuang" else "Download/ShiGuang"
        val unique = uniqueDisplayName(collection, name)
        val values = ContentValues().apply {
            put(MediaStore.MediaColumns.DISPLAY_NAME, unique)
            put(MediaStore.MediaColumns.MIME_TYPE, mimeFor(ext))
            put(MediaStore.MediaColumns.RELATIVE_PATH, relDir)
            put(MediaStore.MediaColumns.IS_PENDING, 1)
        }
        val uri = appResolver.insert(collection, values)
            ?: error("无法创建媒体库条目")
        val os = appResolver.openOutputStream(uri)
            ?: run { appResolver.delete(uri, null, null); error("无法打开媒体流") }
        val tmp = File(app.cacheDir, "dl_${System.currentTimeMillis()}.$ext")
        return Sink(tmp, uri, os, uri.toString(), unique)
    }

    private fun beginLegacyFile(name: String, kind: MediaKind): Sink {
        val publicDir = try {
            val base = if (kind == MediaKind.VIDEO || kind == MediaKind.LIVE)
                Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_MOVIES)
            else
                Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)
            val d = File(base, "ShiGuang")
            if (!d.exists()) d.mkdirs()
            d
        } catch (e: SecurityException) {
            null
        }
        val primary = publicDir
            ?: (app.getExternalFilesDir(
                if (kind == MediaKind.VIDEO || kind == MediaKind.LIVE)
                    Environment.DIRECTORY_MOVIES else Environment.DIRECTORY_DOWNLOADS
            ) ?: app.filesDir)
        val f = uniqueFile(primary, name)
        val (target, os) = try {
            f to FileOutputStream(f)
        } catch (e: SecurityException) {
            val fb = app.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS) ?: app.filesDir
            val f2 = uniqueFile(fb, name)
            f2 to FileOutputStream(f2)
        }
        return Sink(target, null, os, target.absolutePath, target.name)
    }

    private fun uniqueDisplayName(collection: Uri, name: String): String {
        val dot = name.lastIndexOf('.')
        val stem = if (dot > 0) name.substring(0, dot) else name
        val ext = if (dot > 0) name.substring(dot) else ""
        var candidate = name
        var i = 1
        while (exists(collection, candidate)) {
            candidate = "$stem ($i)$ext"
            i++
            if (i > 999) break
        }
        return candidate
    }

    private fun exists(collection: Uri, name: String): Boolean {
        appResolver.query(
            collection,
            arrayOf(MediaStore.MediaColumns._ID),
            "${MediaStore.MediaColumns.DISPLAY_NAME}=?",
            arrayOf(name),
            null
        )?.use { return it.count > 0 }
        return false
    }

    private fun uniqueFile(dir: File, name: String): File {
        val dot = name.lastIndexOf('.')
        val stem = if (dot > 0) name.substring(0, dot) else name
        val ext = if (dot > 0) name.substring(dot) else ""
        var f = File(dir, name)
        var i = 1
        while (f.exists()) {
            f = File(dir, "$stem ($i)$ext")
            i++
            if (i > 999) break
        }
        return f
    }
}
