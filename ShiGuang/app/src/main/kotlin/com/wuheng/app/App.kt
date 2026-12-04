package com.wuheng.app

import android.app.Application
import android.app.NotificationChannel
import android.app.NotificationManager
import android.os.Build
import com.wuheng.app.core.AppRuntime

class App : Application() {
    override fun onCreate() {
        super.onCreate()
        createChannels()
        AppRuntime.init(this)
    }

    private fun createChannels() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val nm = getSystemService(NotificationManager::class.java)
            nm.createNotificationChannel(
                NotificationChannel(CHANNEL_DL, "下载", NotificationManager.IMPORTANCE_LOW)
            )
            nm.createNotificationChannel(
                NotificationChannel(CHANNEL_MSG, "提醒", NotificationManager.IMPORTANCE_DEFAULT)
            )
        }
    }

    companion object {
        const val CHANNEL_DL = "shiguang_download"
        const val CHANNEL_MSG = "shiguang_message"
    }
}
