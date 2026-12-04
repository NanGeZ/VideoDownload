package com.wuheng.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.VideoLibrary
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TextField
import androidx.compose.material3.TextFieldDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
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
import com.wuheng.app.core.model.LibraryAsset
import com.wuheng.app.core.model.MediaKind
import com.wuheng.app.ui.BottomBarContentPadding
import com.wuheng.app.ui.components.GlassCard
import com.wuheng.app.ui.components.LargeTitleHeader
import com.wuheng.app.ui.components.StatusBadge
import com.wuheng.app.ui.components.formatBytes
import com.wuheng.app.ui.components.formatDuration
import com.wuheng.app.ui.theme.CyanBlue
import com.wuheng.app.ui.theme.ErrorRed
import com.wuheng.app.ui.theme.Ink
import com.wuheng.app.ui.theme.InkSecondary
import com.wuheng.app.ui.theme.InkTertiary
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

@Composable
fun LibraryScreen() {
    var query by remember { mutableStateOf("") }
    var assets by remember { mutableStateOf<List<LibraryAsset>>(emptyList()) }
    val version by AppRuntime.libraryVersion.collectAsState()
    val scope = rememberCoroutineScope()
    var pendingDelete by remember { mutableStateOf<LibraryAsset?>(null) }

    // 输入防抖查询；libraryVersion 变化（增删素材）时重新查询
    LaunchedEffect(query, version) {
        delay(300)
        assets = runCatching { AppRuntime.searchAssets(query) }
            .onFailure { AppRuntime.notice("素材库读取失败，请稍后重试") }
            .getOrElse { emptyList() }
    }

    Column(modifier = Modifier.fillMaxSize()) {
        LargeTitleHeader(title = "素材库", subtitle = "下载完成的视频与音频都在这里")

        // 搜索框
        TextField(
            value = query,
            onValueChange = { query = it },
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp, vertical = 8.dp),
            placeholder = { Text("搜索标题或来源", color = InkTertiary, fontSize = 15.sp) },
            leadingIcon = {
                Icon(
                    imageVector = Icons.Rounded.Search,
                    contentDescription = null,
                    tint = InkTertiary,
                )
            },
            singleLine = true,
            shape = RoundedCornerShape(18.dp),
            colors = TextFieldDefaults.colors(
                focusedContainerColor = Color.White,
                unfocusedContainerColor = Color.White,
                focusedIndicatorColor = Color.Transparent,
                unfocusedIndicatorColor = Color.Transparent,
                disabledIndicatorColor = Color.Transparent,
            ),
        )

        if (assets.isEmpty()) {
            EmptyLibraryState(
                searching = query.isNotBlank(),
                modifier = Modifier.weight(1f),
            )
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
                items(items = assets, key = { it.id }) { asset ->
                    AssetCard(
                        asset = asset,
                        onDelete = { pendingDelete = asset },
                    )
                }
            }
        }
    }

    // 删除二次确认
    pendingDelete?.let { asset ->
        AlertDialog(
            onDismissRequest = { pendingDelete = null },
            title = { Text("删除素材", fontWeight = FontWeight.SemiBold) },
            text = {
                Text("将删除「${asset.title}」及其本地文件，此操作不可恢复。")
            },
            confirmButton = {
                TextButton(onClick = {
                    val target = asset
                    pendingDelete = null
                    // 删除（含本地文件），libraryVersion 抬升会自动触发重查
                    scope.launch {
                        runCatching { AppRuntime.deleteAsset(target.id, true) }
                            .onSuccess { AppRuntime.notice("已删除「${target.title}」") }
                            .onFailure { AppRuntime.notice("删除失败，请稍后重试") }
                    }
                }) {
                    Text("删除", color = ErrorRed, fontWeight = FontWeight.SemiBold)
                }
            },
            dismissButton = {
                TextButton(onClick = { pendingDelete = null }) {
                    Text("取消", color = InkSecondary)
                }
            },
        )
    }
}

// ===================== 素材卡片 =====================

@Composable
private fun AssetCard(asset: LibraryAsset, onDelete: () -> Unit) {
    GlassCard(modifier = Modifier.fillMaxWidth()) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            // 封面占位（无图片加载依赖，用渐变圆角块 + 类型图标）
            Box(
                modifier = Modifier
                    .size(56.dp)
                    .clip(RoundedCornerShape(14.dp))
                    .background(CyanBlue.copy(alpha = 0.12f)),
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    text = asset.kindLabel(),
                    fontSize = 13.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = CyanBlue,
                )
            }

            Column(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(5.dp),
            ) {
                Text(
                    text = asset.title.ifBlank { "未命名素材" },
                    fontSize = 15.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = Ink,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                )
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    StatusBadge(
                        text = formatDuration(asset.durationMs),
                        fg = InkSecondary,
                        bg = InkTertiary.copy(alpha = 0.12f),
                    )
                    StatusBadge(
                        text = formatBytes(asset.sizeBytes),
                        fg = InkSecondary,
                        bg = InkTertiary.copy(alpha = 0.12f),
                    )
                }
                Text(
                    text = asset.sourceLabel(),
                    fontSize = 12.sp,
                    color = InkTertiary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }

            // 删除按钮（≥44dp 触控区）
            Box(
                modifier = Modifier
                    .size(44.dp)
                    .clip(CircleShape),
                contentAlignment = Alignment.Center,
            ) {
                TextButton(
                    onClick = onDelete,
                    contentPadding = PaddingValues(0.dp),
                    modifier = Modifier.size(44.dp),
                ) {
                    Icon(
                        imageVector = Icons.Rounded.DeleteOutline,
                        contentDescription = "删除",
                        tint = ErrorRed.copy(alpha = 0.85f),
                        modifier = Modifier.size(22.dp),
                    )
                }
            }
        }
    }
}

private fun LibraryAsset.kindLabel(): String = when (kind) {
    MediaKind.VIDEO -> "视频"
    MediaKind.AUDIO -> "音频"
    MediaKind.IMAGE -> "图片"
    MediaKind.LIVE -> "直播"
}

private fun LibraryAsset.sourceLabel(): String {
    val url = sourceUrl ?: return "本地导入"
    return runCatching {
        android.net.Uri.parse(url).host ?: url
    }.getOrElse { url }
}

// ===================== 空状态 =====================

@Composable
private fun EmptyLibraryState(searching: Boolean, modifier: Modifier = Modifier) {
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
                    imageVector = Icons.Rounded.VideoLibrary,
                    contentDescription = null,
                    tint = CyanBlue,
                    modifier = Modifier.size(44.dp),
                )
            }
            Text(
                text = if (searching) "没有找到相关内容" else "素材库空空如也",
                fontSize = 18.sp,
                fontWeight = FontWeight.SemiBold,
                color = Ink,
            )
            Text(
                text = if (searching) "换个关键词试试" else "下载完成的素材会出现在这里",
                fontSize = 14.sp,
                color = InkSecondary,
            )
        }
    }
}
