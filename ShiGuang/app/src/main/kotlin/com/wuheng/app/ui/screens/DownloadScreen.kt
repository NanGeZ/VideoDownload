package com.wuheng.app.ui.screens

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.CloudDownload
import androidx.compose.material.icons.rounded.Loop
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.material3.TextField
import androidx.compose.material3.TextFieldDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.wuheng.app.core.AppRuntime
import com.wuheng.app.core.model.Action
import com.wuheng.app.core.model.Job
import com.wuheng.app.core.model.JobState
import com.wuheng.app.ui.BottomBarContentPadding
import com.wuheng.app.ui.components.GlassCard
import com.wuheng.app.ui.components.LargeTitleHeader
import com.wuheng.app.ui.components.PrimaryButton
import com.wuheng.app.ui.components.SecondaryButton
import com.wuheng.app.ui.components.StatusBadge
import com.wuheng.app.ui.components.formatBytes
import com.wuheng.app.ui.components.formatSpeed
import com.wuheng.app.ui.theme.CyanBlue
import com.wuheng.app.ui.theme.CyanBlueDark
import com.wuheng.app.ui.theme.ErrorRed
import com.wuheng.app.ui.theme.InfoBlue
import com.wuheng.app.ui.theme.Ink
import com.wuheng.app.ui.theme.InkSecondary
import com.wuheng.app.ui.theme.InkTertiary
import com.wuheng.app.ui.theme.OkGreen
import com.wuheng.app.ui.theme.WarnOrange

@Composable
fun DownloadScreen() {
    val jobs by AppRuntime.jobs.collectAsState()
    var urlText by remember { mutableStateOf("") }

    Column(modifier = Modifier.fillMaxSize()) {
        LargeTitleHeader(title = "下载", subtitle = "粘贴链接，静默保存到本地")

        // 链接输入 + 下载按钮
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp, vertical = 10.dp),
            horizontalArrangement = Arrangement.spacedBy(10.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            TextField(
                value = urlText,
                onValueChange = { urlText = it },
                modifier = Modifier.weight(1f),
                placeholder = { Text("粘贴视频链接", color = InkTertiary, fontSize = 15.sp) },
                singleLine = true,
                shape = RoundedCornerShape(18.dp),
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Uri),
                colors = TextFieldDefaults.colors(
                    focusedContainerColor = Color.White,
                    unfocusedContainerColor = Color.White,
                    focusedIndicatorColor = Color.Transparent,
                    unfocusedIndicatorColor = Color.Transparent,
                    disabledIndicatorColor = Color.Transparent,
                ),
            )
            PrimaryButton(
                text = "下载",
                onClick = {
                    val url = urlText.trim()
                    if (url.isEmpty()) {
                        AppRuntime.notice("请先粘贴链接")
                    } else {
                        AppRuntime.enqueue(url)
                        urlText = ""
                    }
                },
                modifier = Modifier.width(96.dp),
                height = 54.dp,
            )
        }

        if (jobs.isEmpty()) {
            EmptyDownloadState(modifier = Modifier.weight(1f))
        } else {
            LazyColumn(
                modifier = Modifier.weight(1f),
                contentPadding = PaddingValues(
                    start = 20.dp,
                    end = 20.dp,
                    top = 6.dp,
                    bottom = BottomBarContentPadding.calculateBottomPadding(),
                ),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                items(items = jobs, key = { it.id }) { job ->
                    JobCard(job = job)
                }
            }
        }
    }
}

// ===================== 任务卡片 =====================

@Composable
private fun JobCard(job: Job) {
    GlassCard(modifier = Modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(
                verticalAlignment = Alignment.Top,
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                Text(
                    text = job.title.ifBlank { job.url },
                    fontSize = 16.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = Ink,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f),
                )
                JobStatusBadge(job = job)
            }

            // 进行中的任务：进度条 + 速度 / 进度文本
            if (job.state.isActive()) {
                JobProgress(job = job)
            }

            // 完成：徽章 + 路径
            if (job.state == JobState.DONE) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    Icon(
                        imageVector = Icons.Rounded.CheckCircle,
                        contentDescription = null,
                        tint = OkGreen,
                        modifier = Modifier.size(16.dp),
                    )
                    Text(
                        text = job.outPath ?: "已保存",
                        fontSize = 12.sp,
                        color = InkSecondary,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }

            // 失败：人话错误信息
            val fail = job.error
            if (job.state == JobState.FAILED && fail != null) {
                Text(
                    text = fail.message,
                    fontSize = 13.sp,
                    color = ErrorRed,
                    maxLines = 3,
                    overflow = TextOverflow.Ellipsis,
                )
            }

            JobActions(job = job)
        }
    }
}

@Composable
private fun JobStatusBadge(job: Job) {
    when (job.state) {
        JobState.QUEUED -> StatusBadge("排队中", InfoBlue, InfoBlue.copy(alpha = 0.12f))
        JobState.PROBING -> StatusBadge("读取中", InfoBlue, InfoBlue.copy(alpha = 0.12f))
        JobState.CHOOSING -> StatusBadge("待选择", WarnOrange, WarnOrange.copy(alpha = 0.14f))
        JobState.RUNNING -> StatusBadge("下载中", CyanBlueDark, CyanBlue.copy(alpha = 0.14f))
        JobState.PAUSED -> StatusBadge("已暂停", WarnOrange, WarnOrange.copy(alpha = 0.14f))
        JobState.FINISHING -> StatusBadge("收尾中", CyanBlueDark, CyanBlue.copy(alpha = 0.14f))
        JobState.DONE -> StatusBadge("已完成", OkGreen, OkGreen.copy(alpha = 0.12f))
        JobState.FAILED -> StatusBadge("失败", ErrorRed, ErrorRed.copy(alpha = 0.10f))
        JobState.CANCELLED -> StatusBadge("已取消", InkSecondary, InkTertiary.copy(alpha = 0.15f))
    }
}

@Composable
private fun JobProgress(job: Job) {
    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        if (job.bytesTotal > 0) {
            val fraction = (job.bytesDone.toFloat() / job.bytesTotal.toFloat()).coerceIn(0f, 1f)
            LinearProgressIndicator(
                progress = { fraction },
                modifier = Modifier
                    .fillMaxWidth()
                    .height(8.dp)
                    .clip(RoundedCornerShape(50)),
                trackColor = CyanBlue.copy(alpha = 0.14f),
                color = CyanBlue,
            )
        } else {
            LinearProgressIndicator(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(8.dp)
                    .clip(RoundedCornerShape(50)),
                trackColor = CyanBlue.copy(alpha = 0.14f),
                color = CyanBlue,
            )
        }
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                text = if (job.state == JobState.RUNNING) formatSpeed(job.speedBps) else " ",
                fontSize = 12.sp,
                color = CyanBlueDark,
                fontWeight = FontWeight.Medium,
            )
            Text(
                text = job.progressText ?: job.byteProgressText(),
                fontSize = 12.sp,
                color = InkSecondary,
            )
        }
    }
}

private fun Job.byteProgressText(): String = when {
    bytesTotal > 0 -> {
        val percent = (bytesDone * 100 / bytesTotal).coerceIn(0, 100)
        "$percent% · ${formatBytes(bytesDone)} / ${formatBytes(bytesTotal)}"
    }
    bytesDone > 0 -> "已下载 ${formatBytes(bytesDone)}"
    else -> "准备中…"
}

private fun JobState.isActive(): Boolean =
    this == JobState.QUEUED || this == JobState.PROBING || this == JobState.RUNNING ||
        this == JobState.PAUSED || this == JobState.FINISHING || this == JobState.CHOOSING

// ===================== 任务操作按钮 =====================

@Composable
private fun JobActions(job: Job) {
    val clipboard = LocalClipboardManager.current
    val context = LocalContext.current

    Row(
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        when (job.state) {
            JobState.RUNNING -> {
                SecondaryButton(text = "暂停", onClick = { AppRuntime.pause(job.id) })
            }

            JobState.PAUSED -> {
                SecondaryButton(text = "继续", onClick = { AppRuntime.resume(job.id) })
            }

            JobState.QUEUED, JobState.PROBING, JobState.CHOOSING, JobState.FINISHING -> {
                SecondaryButton(
                    text = "取消",
                    onClick = { AppRuntime.cancel(job.id) },
                    fg = ErrorRed,
                    bg = ErrorRed.copy(alpha = 0.08f),
                )
            }

            JobState.DONE -> {
                SecondaryButton(
                    text = "完成",
                    onClick = { AppRuntime.notice("文件已保存到：${job.outPath ?: "存储目录"}") },
                    fg = OkGreen,
                    bg = OkGreen.copy(alpha = 0.10f),
                )
            }

            JobState.CANCELLED -> {
                SecondaryButton(
                    text = "移除",
                    onClick = { AppRuntime.dismiss(job.id) },
                    fg = InkSecondary,
                    bg = InkTertiary.copy(alpha = 0.15f),
                )
            }

            JobState.FAILED -> {
                FailActions(
                    job = job,
                    onCopy = {
                        clipboard.setText(AnnotatedString(job.error?.raw ?: job.error?.message ?: "无错误详情"))
                        AppRuntime.notice("已复制错误详情")
                    },
                    onOpenWeb = {
                        runCatching {
                            context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(job.url)))
                        }.onFailure { AppRuntime.notice("无法打开浏览器") }
                    },
                )
            }
        }
    }
}

@Composable
private fun FailActions(job: Job, onCopy: () -> Unit, onOpenWeb: () -> Unit) {
    val fail = job.error ?: return
    when (fail.code.action) {
        Action.RETRY -> SecondaryButton(text = "重试", onClick = { AppRuntime.retry(job.id) })

        Action.REMOVE -> SecondaryButton(
            text = "移除",
            onClick = { AppRuntime.dismiss(job.id) },
            fg = ErrorRed,
            bg = ErrorRed.copy(alpha = 0.08f),
        )

        Action.OPEN_WEB -> SecondaryButton(
            text = "打开网页",
            onClick = onOpenWeb,
            fg = InfoBlue,
            bg = InfoBlue.copy(alpha = 0.10f),
        )

        Action.LOGIN -> SecondaryButton(
            text = "去登录",
            onClick = { AppRuntime.notice("请先在浏览器中登录该网站，再重新下载") },
            fg = WarnOrange,
            bg = WarnOrange.copy(alpha = 0.12f),
        )

        Action.CHANGE_DIR -> SecondaryButton(
            text = "改目录",
            onClick = { AppRuntime.notice("请到「设置」中修改存储目录后重试") },
            fg = WarnOrange,
            bg = WarnOrange.copy(alpha = 0.12f),
        )

        Action.COPY -> SecondaryButton(text = "复制", onClick = onCopy)

        Action.AUTO_RETRY -> AutoRetryBadge()

        Action.INFO -> SecondaryButton(
            text = "知道了",
            onClick = { AppRuntime.dismiss(job.id) },
            fg = InkSecondary,
            bg = InkTertiary.copy(alpha = 0.15f),
        )

        Action.RESTART -> SecondaryButton(
            text = "重新下载",
            onClick = { AppRuntime.retry(job.id) },
        )

        Action.RENAME -> SecondaryButton(
            text = "换名保存",
            onClick = { AppRuntime.retry(job.id) },
        )

        Action.NONE -> {
            // 无需操作（如已取消）
        }
    }
}

/** 自动重试中：不可点的状态胶囊 */
@Composable
private fun AutoRetryBadge() {
    Row(
        modifier = Modifier
            .clip(RoundedCornerShape(14.dp))
            .background(InkTertiary.copy(alpha = 0.12f))
            .padding(horizontal = 14.dp)
            .height(40.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        Icon(
            imageVector = Icons.Rounded.Loop,
            contentDescription = null,
            tint = InkSecondary,
            modifier = Modifier.size(16.dp),
        )
        Text(
            text = "自动重试中…",
            color = InkSecondary,
            fontSize = 14.sp,
            fontWeight = FontWeight.Medium,
        )
    }
}

// ===================== 空状态 =====================

@Composable
private fun EmptyDownloadState(modifier: Modifier = Modifier) {
    Box(modifier = modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(12.dp),
            modifier = Modifier.padding(bottom = 100.dp),
        ) {
            Box(
                modifier = Modifier
                    .size(96.dp)
                    .clip(CircleShape)
                    .background(CyanBlue.copy(alpha = 0.10f)),
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    imageVector = Icons.Rounded.CloudDownload,
                    contentDescription = null,
                    tint = CyanBlue,
                    modifier = Modifier.size(44.dp),
                )
            }
            Text(
                text = "还没有下载任务",
                fontSize = 18.sp,
                fontWeight = FontWeight.SemiBold,
                color = Ink,
            )
            Text(
                text = "复制视频链接，粘贴到上方开始下载",
                fontSize = 14.sp,
                color = InkSecondary,
            )
        }
    }
}
