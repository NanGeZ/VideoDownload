package com.wuheng.app.core.platform

import android.content.Context
import android.os.Environment
import java.io.File

/**
 * 轻量设置存储（SharedPreferences）。目前只持久化下载目录。
 */
object SettingsStore {

    private const val PREFS = "shiguang_settings"
    private const val KEY_DIR = "storage_dir"

    private lateinit var app: Context

    @Volatile private var cachedDir: String? = null

    fun init(context: Context) {
        app = context.applicationContext
    }

    /** 默认下载目录：外部公共 Movies/ShiGuang，回退到应用私有目录 */
    fun defaultDir(): String {
        val pub = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_MOVIES)
        val f = File(pub, "ShiGuang")
        return try {
            if (f.exists() || f.mkdirs()) f.absolutePath
            else (app.getExternalFilesDir(Environment.DIRECTORY_MOVIES) ?: app.filesDir).absolutePath
        } catch (e: SecurityException) {
            (app.getExternalFilesDir(Environment.DIRECTORY_MOVIES) ?: app.filesDir).absolutePath
        }
    }

    fun storageDir(): String {
        cachedDir?.let { return it }
        val sp = app.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val v = sp.getString(KEY_DIR, null)?.takeIf { it.isNotBlank() } ?: defaultDir()
        cachedDir = v
        return v
    }

    fun setStorageDir(dir: String) {
        val f = File(dir)
        try {
            if (!f.exists()) f.mkdirs()
        } catch (_: SecurityException) {
        }
        app.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .edit().putString(KEY_DIR, f.absolutePath).apply()
        cachedDir = f.absolutePath
    }
}
