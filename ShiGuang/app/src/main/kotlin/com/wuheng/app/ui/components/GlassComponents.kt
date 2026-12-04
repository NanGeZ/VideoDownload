package com.wuheng.app.ui.components

import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.wuheng.app.ui.theme.CyanBlue
import com.wuheng.app.ui.theme.CyanBlueDark
import com.wuheng.app.ui.theme.CyanBlueLight
import com.wuheng.app.ui.theme.GlassStroke
import com.wuheng.app.ui.theme.GlassWhiteBottom
import com.wuheng.app.ui.theme.GlassWhiteTop
import com.wuheng.app.ui.theme.Ink
import com.wuheng.app.ui.theme.InkSecondary
import kotlin.math.roundToInt

// ===================== 通用格式化 =====================

/** 1536 → "1.5 KB"；10485760 → "10.0 MB"；大数进 GB */
fun formatBytes(bytes: Long): String {
    if (bytes <= 0) return "0 B"
    val kb = bytes / 1024.0
    if (kb < 1) return "${bytes} B"
    val mb = kb / 1024.0
    if (mb < 1) return String.format("%.1f KB", kb)
    val gb = mb / 1024.0
    if (gb < 1) return String.format("%.1f MB", mb)
    return String.format("%.2f GB", gb)
}

/** 速度：bytes/s → "1.2 MB/s" */
fun formatSpeed(bps: Long): String = when {
    bps <= 0 -> "--"
    bps < 1024 -> "$bps B/s"
    else -> formatBytes(bps) + "/s"
}

/** 毫秒时长 → "12:34" / "1:02:03" */
fun formatDuration(ms: Long): String {
    if (ms <= 0) return "--:--"
    val totalSec = ms / 1000
    val h = totalSec / 3600
    val m = (totalSec % 3600) / 60
    val s = totalSec % 60
    return if (h > 0) String.format("%d:%02d:%02d", h, m, s)
    else String.format("%02d:%02d", m, s)
}

// ===================== 按压反馈 =====================

/** 按下轻微缩放的交互反馈（配合 interactionSource 使用） */
@Composable
fun Modifier.pressScale(interactionSource: MutableInteractionSource): Modifier {
    val pressed by interactionSource.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (pressed) 0.96f else 1f,
        animationSpec = spring(stiffness = Spring.StiffnessMediumLow),
        label = "pressScale",
    )
    return this.graphicsLayer {
        scaleX = scale
        scaleY = scale
    }
}

// ===================== 液态玻璃悬浮胶囊底部导航 =====================

data class GlassTabItem(val icon: ImageVector, val label: String)

/**
 * 液态玻璃悬浮胶囊底部导航。
 * 半透明白渐变填充 + 细描边 + 阴影；选中高亮块用 animateFloatAsState 平滑滑动。
 * （不使用 RenderEffect blur，API 31 以下也保持一致观感。）
 */
@Composable
fun GlassTabBar(
    items: List<GlassTabItem>,
    selected: Int,
    onSelect: (Int) -> Unit,
    modifier: Modifier = Modifier,
) {
    val shape = RoundedCornerShape(28.dp)
    val itemCount = items.size.coerceAtLeast(1)
    BoxWithConstraints(
        modifier = modifier
            .fillMaxWidth()
            .padding(horizontal = 20.dp)
            .shadow(
                elevation = 18.dp,
                shape = shape,
                ambientColor = Color(0x332A4A55),
                spotColor = Color(0x332A4A55),
            )
            .clip(shape)
            .background(
                Brush.verticalGradient(listOf(GlassWhiteTop, GlassWhiteBottom))
            )
            .border(1.dp, GlassStroke, shape),
    ) {
        val itemWidth = maxWidth
        val itemWidthPx = with(LocalDensity.current) { (itemWidth.value / itemCount).dp.toPx() }
        val itemCellWidth = (itemWidth.value / itemCount).dp

        // 选中高亮块：animateFloatAsState 驱动平滑滑动
        val fraction by animateFloatAsState(
            targetValue = selected.toFloat().coerceIn(0f, (itemCount - 1).toFloat()),
            animationSpec = spring(dampingRatio = 0.8f, stiffness = Spring.StiffnessMediumLow),
            label = "tabHighlight",
        )
        Box(modifier = Modifier.matchParentSize()) {
            Box(
                modifier = Modifier
                    .offset { IntOffset((fraction * itemWidthPx).roundToInt(), 0) }
                    .width(itemCellWidth)
                    .fillMaxHeight()
                    .padding(6.dp)
                    .clip(RoundedCornerShape(22.dp))
                    .background(
                        Brush.verticalGradient(
                            listOf(Color(0xFFFFFFFF), Color(0xE6F2FBFC))
                        )
                    )
                    .border(1.dp, Color(0x33FFFFFF), RoundedCornerShape(22.dp)),
            )
        }

        Row(
            modifier = Modifier
                .fillMaxWidth()
                .height(60.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            items.forEachIndexed { index, item ->
                val interactionSource = remember { MutableInteractionSource() }
                val isSelected = index == selected
                val tint by animateFloatAsState(
                    targetValue = if (isSelected) 1f else 0f,
                    label = "tabTint",
                )
                val iconColor = lerpColor(InkSecondary, CyanBlueDark, tint)
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.Center,
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxSize()
                        .pressScale(interactionSource)
                        .clickable(
                            interactionSource = interactionSource,
                            indication = null,
                        ) { onSelect(index) },
                ) {
                    Icon(
                        imageVector = item.icon,
                        contentDescription = item.label,
                        tint = iconColor,
                        modifier = Modifier.size(24.dp),
                    )
                    Text(
                        text = item.label,
                        fontSize = 11.sp,
                        fontWeight = if (isSelected) FontWeight.SemiBold else FontWeight.Medium,
                        color = iconColor,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }
        }
    }
}

/** 颜色插值（避免引入 animation-ui 依赖，手写线性插值） */
fun lerpColor(a: Color, b: Color, t: Float): Color {
    val f = t.coerceIn(0f, 1f)
    return Color(
        red = a.red + (b.red - a.red) * f,
        green = a.green + (b.green - a.green) * f,
        blue = a.blue + (b.blue - a.blue) * f,
        alpha = a.alpha + (b.alpha - a.alpha) * f,
    )
}

// ===================== 玻璃卡片 =====================

/** 大圆角玻璃卡片：白渐变半透填充 + 细描边 + 柔和阴影 */
@Composable
fun GlassCard(
    modifier: Modifier = Modifier,
    cornerRadius: Dp = 20.dp,
    contentPadding: PaddingValues = PaddingValues(16.dp),
    onClick: (() -> Unit)? = null,
    content: @Composable BoxScope.() -> Unit,
) {
    val shape = RoundedCornerShape(cornerRadius)
    val interactionSource = remember { MutableInteractionSource() }
    val base = modifier
        .shadow(
            elevation = 10.dp,
            shape = shape,
            ambientColor = Color(0x1F2A4A55),
            spotColor = Color(0x1F2A4A55),
        )
        .clip(shape)
        .background(
            Brush.verticalGradient(listOf(Color(0xFFFFFFFF), Color(0xFFF7FBFD)))
        )
        .border(1.dp, Color(0x14000000), shape)
    val clickableMod = if (onClick != null) {
        Modifier
            .pressScale(interactionSource)
            .clickable(interactionSource = interactionSource, indication = null, onClick = onClick)
    } else {
        Modifier
    }
    Box(
        modifier = base.then(clickableMod).padding(contentPadding),
        content = content,
    )
}

// ===================== 状态徽章 =====================

/** 圆角药丸状态徽章：小圆点 + 文字 */
@Composable
fun StatusBadge(
    text: String,
    fg: Color,
    bg: Color,
    modifier: Modifier = Modifier,
) {
    Row(
        modifier = modifier
            .clip(RoundedCornerShape(50))
            .background(bg)
            .padding(horizontal = 10.dp, vertical = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(5.dp),
    ) {
        Box(
            modifier = Modifier
                .size(6.dp)
                .clip(CircleShape)
                .background(fg),
        )
        Text(
            text = text,
            color = fg,
            fontSize = 12.sp,
            fontWeight = FontWeight.SemiBold,
            maxLines = 1,
        )
    }
}

// ===================== 圆角主按钮 =====================

/** 渐变青蓝圆角主按钮，按下轻微缩放 */
@Composable
fun PrimaryButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    height: Dp = 50.dp,
) {
    val shape = RoundedCornerShape(16.dp)
    val interactionSource = remember { MutableInteractionSource() }
    Box(
        modifier = modifier
            .height(height)
            .pressScale(interactionSource)
            .clip(shape)
            .background(
                if (enabled) {
                    Brush.horizontalGradient(listOf(CyanBlue, CyanBlueDark))
                } else {
                    Brush.horizontalGradient(listOf(Color(0xFFB9C6CC), Color(0xFFAFBDC4)))
                }
            )
            .clickable(
                interactionSource = interactionSource,
                indication = null,
                enabled = enabled,
                onClick = onClick,
            ),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            text = text,
            color = Color.White,
            fontSize = 16.sp,
            fontWeight = FontWeight.SemiBold,
            textAlign = TextAlign.Center,
        )
    }
}

/** 次要按钮：浅底描边圆角 */
@Composable
fun SecondaryButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    fg: Color = CyanBlueDark,
    bg: Color = Color(0xFFEAF6F8),
) {
    val shape = RoundedCornerShape(14.dp)
    val interactionSource = remember { MutableInteractionSource() }
    Box(
        modifier = modifier
            .height(40.dp)
            .pressScale(interactionSource)
            .clip(shape)
            .background(bg)
            .clickable(interactionSource = interactionSource, indication = null, onClick = onClick)
            .padding(horizontal = 14.dp),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            text = text,
            color = fg,
            fontSize = 14.sp,
            fontWeight = FontWeight.SemiBold,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
    }
}

// ===================== 分组标题 / 分割线 =====================

/** inset grouped 分组的区块标题 */
@Composable
fun SectionHeader(
    title: String,
    modifier: Modifier = Modifier,
) {
    Text(
        text = title,
        color = InkSecondary,
        fontSize = 13.sp,
        fontWeight = FontWeight.SemiBold,
        modifier = modifier.padding(start = 28.dp, end = 28.dp, top = 22.dp, bottom = 8.dp),
    )
}

/** 细分割线（inset，与文字左对齐） */
@Composable
fun ThinDivider(modifier: Modifier = Modifier, insetStart: Dp = 16.dp) {
    Box(
        modifier = modifier
            .fillMaxWidth()
            .padding(start = insetStart)
            .height(0.8.dp)
            .background(Color(0x14000000)),
    )
}

/** 大标题页头 */
@Composable
fun LargeTitleHeader(
    title: String,
    subtitle: String? = null,
    modifier: Modifier = Modifier,
) {
    Column(
        modifier = modifier.padding(start = 24.dp, end = 24.dp, top = 18.dp, bottom = 6.dp),
        verticalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        Text(
            text = title,
            fontSize = 30.sp,
            fontWeight = FontWeight.Bold,
            color = Ink,
            letterSpacing = (-0.5).sp,
        )
        if (subtitle != null) {
            Text(
                text = subtitle,
                fontSize = 14.sp,
                color = InkSecondary,
            )
        }
    }
}

/** 统一的玻璃高亮色调，供各页复用 */
val GlassAccent: Color = CyanBlueLight
