package com.wuheng.app

import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import com.wuheng.app.core.AppRuntime
import com.wuheng.app.ui.ShiGuangApp
import java.util.regex.Pattern

class MainActivity : ComponentActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent { ShiGuangApp() }
        handleIntent(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handleIntent(intent)
    }

    /** 分享进来的文本 / 浏览器点开的链接 → 提取第一条 URL 入队 */
    private fun handleIntent(intent: Intent?) {
        if (intent == null) return
        val text = when (intent.action) {
            Intent.ACTION_SEND -> intent.getStringExtra(Intent.EXTRA_TEXT)
            Intent.ACTION_VIEW -> intent.dataString
            else -> null
        } ?: return
        extractFirstUrl(text)?.let { AppRuntime.enqueue(it) }
    }

    companion object {
        private val URL_PAT: Pattern =
            Pattern.compile("https?://[\\w.-]+(?:\\.[\\w.-]+)+[^\\s\\u4e00-\\u9fff\"'<>）】」]*")

        fun extractFirstUrl(text: String): String? {
            val m = URL_PAT.matcher(text)
            return if (m.find()) m.group().trimEnd('.', ',', '，', '。', '）', ')') else null
        }
    }
}
