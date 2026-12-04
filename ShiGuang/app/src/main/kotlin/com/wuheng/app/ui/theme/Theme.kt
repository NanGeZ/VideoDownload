package com.wuheng.app.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

// ---- 清新青蓝主色板 ----
val CyanBlue = Color(0xFF14B8C4)          // 主色：清新青蓝
val CyanBlueDark = Color(0xFF0E8F99)      // 主色按下 / 深一档
val CyanBlueLight = Color(0xFF7FDDE4)     // 浅青（渐变、图标底）
val CyanBlueContainer = Color(0xFFC9F1F4) // 主色容器
val Ink = Color(0xFF17212B)              // 主文字（近黑蓝灰）
val InkSecondary = Color(0xFF6B7684)     // 次要灰字
val InkTertiary = Color(0xFF9AA4B0)      // 更弱灰字
val DividerGray = Color(0xFFE7ECF1)      // 分割线
val SurfaceWhite = Color(0xFFF6F9FB)     // 页面底色
val CardWhite = Color(0xFFFFFFFF)
val GlassWhiteTop = Color(0xCCFFFFFF)    // 玻璃填充（上）
val GlassWhiteBottom = Color(0x99FFFFFF) // 玻璃填充（下）
val GlassStroke = Color(0x33FFFFFF)      // 玻璃描边
val OkGreen = Color(0xFF2FBF71)
val WarnOrange = Color(0xFFFF9F43)
val ErrorRed = Color(0xFFE5484D)
val InfoBlue = Color(0xFF3E7BFA)

private val LightColors = lightColorScheme(
    primary = CyanBlue,
    onPrimary = Color.White,
    primaryContainer = CyanBlueContainer,
    onPrimaryContainer = Color(0xFF04424A),
    secondary = CyanBlueDark,
    onSecondary = Color.White,
    background = SurfaceWhite,
    onBackground = Ink,
    surface = CardWhite,
    onSurface = Ink,
    surfaceVariant = SurfaceWhite,
    onSurfaceVariant = InkSecondary,
    outline = DividerGray,
    outlineVariant = DividerGray,
    error = ErrorRed,
    onError = Color.White,
)

private val AppTypography = Typography(
    displaySmall = TextStyle(fontSize = 32.sp, fontWeight = FontWeight.Bold, color = Ink, letterSpacing = (-0.5).sp),
    headlineMedium = TextStyle(fontSize = 26.sp, fontWeight = FontWeight.Bold, color = Ink, letterSpacing = (-0.3).sp),
    titleLarge = TextStyle(fontSize = 20.sp, fontWeight = FontWeight.SemiBold, color = Ink),
    titleMedium = TextStyle(fontSize = 17.sp, fontWeight = FontWeight.SemiBold, color = Ink),
    titleSmall = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.SemiBold, color = Ink),
    bodyLarge = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Normal, color = Ink),
    bodyMedium = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Normal, color = Ink),
    bodySmall = TextStyle(fontSize = 12.sp, fontWeight = FontWeight.Normal, color = InkSecondary),
    labelLarge = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.SemiBold),
    labelMedium = TextStyle(fontSize = 12.sp, fontWeight = FontWeight.Medium, color = InkSecondary),
    labelSmall = TextStyle(fontSize = 11.sp, fontWeight = FontWeight.Medium, color = InkTertiary),
)

/** 浅色为主的新青蓝主题（暗色暂复用浅色，保持观感一致） */
@Composable
fun ShiGuangTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    content: @Composable () -> Unit,
) {
    MaterialTheme(
        colorScheme = LightColors,
        typography = AppTypography,
        content = content,
    )
}
