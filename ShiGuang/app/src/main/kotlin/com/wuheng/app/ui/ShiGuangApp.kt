package com.wuheng.app.ui

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Downloading
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.VideoLibrary
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.wuheng.app.core.AppRuntime
import com.wuheng.app.ui.components.GlassTabBar
import com.wuheng.app.ui.components.GlassTabItem
import com.wuheng.app.ui.screens.DownloadScreen
import com.wuheng.app.ui.screens.LibraryScreen
import com.wuheng.app.ui.screens.SettingsScreen
import com.wuheng.app.ui.theme.ShiGuangTheme

/** 各滚动列表底部预留空间，防止被悬浮玻璃导航遮挡 */
val BottomBarContentPadding = PaddingValues(bottom = 112.dp)

private val tabs = listOf(
    GlassTabItem(Icons.Rounded.Downloading, "下载"),
    GlassTabItem(Icons.Rounded.VideoLibrary, "素材库"),
    GlassTabItem(Icons.Rounded.Settings, "设置"),
)

@Composable
fun ShiGuangApp() {
    ShiGuangTheme {
        var selectedTab by rememberSaveable { mutableIntStateOf(0) }
        val snackbarHostState = remember { SnackbarHostState() }
        val notice by AppRuntime.notice.collectAsState()

        // 消费一次性提示
        LaunchedEffect(notice) {
            val msg = notice ?: return@LaunchedEffect
            snackbarHostState.showSnackbar(msg)
        }

        Scaffold(
            containerColor = androidx.compose.ui.graphics.Color.Transparent,
            snackbarHost = {
                SnackbarHost(
                    hostState = snackbarHostState,
                    modifier = Modifier
                        .navigationBarsPadding()
                        .padding(bottom = 92.dp),
                )
            },
        ) { innerPadding ->
            Box(modifier = Modifier.fillMaxSize()) {
                when (selectedTab) {
                    0 -> DownloadScreen()
                    1 -> LibraryScreen()
                    else -> SettingsScreen()
                }

                // 液态玻璃悬浮胶囊底部导航
                GlassTabBar(
                    items = tabs,
                    selected = selectedTab,
                    onSelect = { selectedTab = it },
                    modifier = Modifier
                        .align(Alignment.BottomCenter)
                        .navigationBarsPadding()
                        .padding(bottom = 14.dp),
                )
            }
        }
    }
}
