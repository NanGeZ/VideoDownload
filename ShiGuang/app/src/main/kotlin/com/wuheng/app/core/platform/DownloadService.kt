package com.wuheng.app.core.platform

import android.app.Notification
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.os.IBinder
import androidx.core.app.NotificationCompat
import com.wuheng.app.App
import com.wuheng.app.MainActivity
import com.wuheng.app.core.AppRuntime
import com.wuheng.app.core.download.DownloadQueue
import com.wuheng.app.core.model.JobState
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch

/**
 * dataSync 前台服务：只要队列里有活动任务就常驻，通知栏显示总进度。
 * 与队列只通过 StateFlow 单向通信。
 */
class DownloadService : Service() {

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private var watch: Job? = null

    override fun onCreate() {
        super.onCreate()
        watch = scope.launch {
            var shown = false
            AppRuntime.jobs.collect { jobs ->
                val active = jobs.count {
                    it.state == JobState.RUNNING || it.state == JobState.PROBING ||
                        it.state == JobState.FINISHING || it.state == JobState.QUEUED
                }
                val activeJobs = jobs.filter {
                    it.state == JobState.RUNNING || it.state == JobState.PROBING ||
                        it.state == JobState.FINISHING
                }
                when {
                    active > 0 -> {
                        startForeground(NOTIF_ID, buildNotification(active, activeJobs))
                        shown = true
                    }
                    shown -> {
                        stopForeground(STOP_FOREGROUND_REMOVE)
                        stopSelf()
                        shown = false
                    }
                }
            }
        }
    }

    private fun buildNotification(active: Int, activeJobs: List<com.wuheng.app.core.model.Job>): Notification {
        val top = activeJobs.firstOrNull()
        val content = if (top != null) {
            val pct = if (top.bytesTotal > 0) " ${(top.bytesDone * 100 / top.bytesTotal)}%" else ""
            "${top.title}$pct · 共 $active 个进行中"
        } else "共 $active 个任务进行中"
        val open = PendingIntent.getActivity(
            this, 0, Intent(this, MainActivity::class.java),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )
        return NotificationCompat.Builder(this, App.CHANNEL_DL)
            .setSmallIcon(android.R.drawable.stat_sys_download)
            .setContentTitle("拾光无痕")
            .setContentText(content)
            .setContentIntent(open)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setProgress(0, 0, true)
            .build()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int = START_STICKY

    override fun onDestroy() {
        watch?.cancel()
        scope.cancel()
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    companion object {
        private const val NOTIF_ID = 1001

        /** 队列有活动任务则保证服务在跑；幂等 */
        fun ensureWatching(context: Context) {
            val app = context.applicationContext
            AppRuntime.scope.launch {
                var started = false
                AppRuntime.jobs.collect { jobs ->
                    val active = jobs.any {
                        it.state == JobState.RUNNING || it.state == JobState.PROBING ||
                            it.state == JobState.FINISHING || it.state == JobState.QUEUED
                    }
                    if (active && !started) {
                        started = true
                        val i = Intent(app, DownloadService::class.java)
                        try {
                            app.startForegroundService(i)
                        } catch (_: Exception) {
                            // 后台启动受限：通知降级，任务照跑
                        }
                    } else if (!active && started) {
                        started = false
                        app.stopService(Intent(app, DownloadService::class.java))
                    }
                }
            }
        }
    }
}
