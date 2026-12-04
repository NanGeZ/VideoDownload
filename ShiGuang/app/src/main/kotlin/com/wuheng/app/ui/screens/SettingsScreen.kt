package com.wuheng.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.material.icons.rounded.Folder
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.wuheng.app.core.AppRuntime
import com.wuheng.app.ui.components.LargeTitleHeader
import com.wuheng.app.ui.components.SectionHeader
import com.wuheng.app.ui.components.ThinDivider
import com.wuheng.app.ui.components.pressScale
import com.wuheng.app.ui.theme.CyanBlue
import com.wuheng.app.ui.theme.CyanBlueDark
import com.wuheng.app.ui.theme.Ink
import com.wuheng.app.ui.theme.InkSecondary
import com.wuheng.app.ui.theme.InkTertiary

@Composable
fun SettingsScreen() {
    var showDirDialog by remember { mutableStateOf(false) }
    var storageDir by remember { mutableStateOf(AppRuntime.storageDir()) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState()),
    ) {
        LargeTitleHeader(title = "设置", subtitle = "拾光无痕 · 让保存悄无声息")

        // ---- 存储 ----
        SectionHeader(title = "存储")
        SettingsGroup {
            SettingsRow(
                title = "存储目录",
                value = storageDir,
                leadingIcon = Icons.Rounded.Folder,
                onClick = { showDirDialog = true },
            )
        }

        // ---- 下载（占位） ----
        SectionHeader(title = "下载")
        SettingsGroup {
            SettingsRow(
                title = "默认画质",
                value = "自动（推荐）",
                onClick = { AppRuntime.notice("默认画质功能即将上线") },
            )
            ThinDivider(insetStart = 20.dp)
            SettingsRow(
                title = "自动重试",
                value = "开",
                onClick = { AppRuntime.notice("自动重试已开启，暂不支持关闭") },
            )
            ThinDivider(insetStart = 20.dp)
            SettingsRow(
                title = "并发下载数",
                value = "3",
                onClick = { AppRuntime.notice("并发下载数设置即将上线") },
            )
        }

        // ---- 其他（占位） ----
        SectionHeader(title = "其他")
        SettingsGroup {
            SettingsRow(
                title = "清理已完成记录",
                value = "",
                onClick = { AppRuntime.notice("清理功能即将上线") },
            )
            ThinDivider(insetStart = 20.dp)
            SettingsRow(
                title = "问题反馈",
                value = "",
                onClick = { AppRuntime.notice("反馈渠道即将开放") },
            )
            ThinDivider(insetStart = 20.dp)
            SettingsRow(
                title = "关于拾光无痕",
                value = "",
                onClick = { AppRuntime.notice("拾光无痕 1.0.0 · 感谢你的使用") },
            )
        }

        // ---- 关于 ----
        SectionHeader(title = "关于")
        SettingsGroup {
            SettingsRow(title = "版本", value = "1.0.0", onClick = null)
            ThinDivider(insetStart = 20.dp)
            SettingsRow(title = "包名", value = "com.wuheng.app", onClick = null)
        }

        // 底部留白，防止最后一组被悬浮导航遮挡
        Box(modifier = Modifier.height(130.dp))
    }

    // 存储目录编辑对话框
    if (showDirDialog) {
        StorageDirDialog(
            current = storageDir,
            onConfirm = { dir ->
                showDirDialog = false
                if (dir.isNotBlank()) {
                    AppRuntime.setStorageDir(dir.trim())
                    storageDir = AppRuntime.storageDir()
                    AppRuntime.notice("存储目录已更新")
                }
            },
            onDismiss = { showDirDialog = false },
        )
    }
}

// ===================== 分组 / 行 =====================

@Composable
private fun SettingsGroup(content: @Composable ColumnScope.() -> Unit) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 20.dp)
            .clip(RoundedCornerShape(18.dp))
            .background(Color.White),
        content = content,
    )
}

@Composable
private fun SettingsRow(
    title: String,
    value: String,
    leadingIcon: androidx.compose.ui.graphics.vector.ImageVector? = null,
    onClick: (() -> Unit)? = null,
) {
    val interactionSource = remember { MutableInteractionSource() }
    val base = if (onClick != null) {
        Modifier
            .pressScale(interactionSource)
            .clickable(interactionSource = interactionSource, indication = null, onClick = onClick)
    } else {
        Modifier
    }
    Row(
        modifier = base
            .fillMaxWidth()
            .height(52.dp)
            .padding(horizontal = 20.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        if (leadingIcon != null) {
            Icon(
                imageVector = leadingIcon,
                contentDescription = null,
                tint = CyanBlue,
                modifier = Modifier.size(20.dp),
            )
        }
        Text(
            text = title,
            fontSize = 16.sp,
            color = Ink,
            fontWeight = FontWeight.Normal,
        )
        Box(modifier = Modifier.weight(1f))
        if (value.isNotBlank()) {
            Text(
                text = value,
                fontSize = 14.sp,
                color = InkTertiary,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.weight(1.4f),
            )
        }
        if (onClick != null) {
            Icon(
                imageVector = Icons.Rounded.ChevronRight,
                contentDescription = null,
                tint = InkTertiary,
                modifier = Modifier.size(20.dp),
            )
        }
    }
}

// ===================== 存储目录对话框 =====================

@Composable
private fun StorageDirDialog(
    current: String,
    onConfirm: (String) -> Unit,
    onDismiss: () -> Unit,
) {
    var text by remember { mutableStateOf(current) }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("修改存储目录", fontWeight = FontWeight.SemiBold) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("请输入新的存储目录路径", fontSize = 13.sp, color = InkSecondary)
                OutlinedTextField(
                    value = text,
                    onValueChange = { text = it },
                    modifier = Modifier.fillMaxWidth(),
                    singleLine = true,
                    shape = RoundedCornerShape(12.dp),
                    placeholder = { Text("例如：/storage/emulated/0/ShiGuang") },
                )
            }
        },
        confirmButton = {
            TextButton(onClick = { onConfirm(text) }) {
                Text("保存", color = CyanBlueDark, fontWeight = FontWeight.SemiBold)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text("取消", color = InkSecondary)
            }
        },
    )
}
