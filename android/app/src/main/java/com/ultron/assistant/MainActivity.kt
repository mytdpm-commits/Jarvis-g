package com.ultron.assistant

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Bundle
import android.provider.Settings
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.viewModels
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.ultron.assistant.model.AppDestination
import com.ultron.assistant.ui.UltronViewModel
import com.ultron.assistant.ui.home.HomeScreen
import com.ultron.assistant.ui.settings.SettingsScreen
import com.ultron.assistant.ui.theme.UltronTheme

class MainActivity : ComponentActivity() {
    private val viewModel: UltronViewModel by viewModels()

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.dark(android.graphics.Color.BLACK),
            navigationBarStyle = SystemBarStyle.dark(android.graphics.Color.BLACK)
        )
        super.onCreate(savedInstanceState)

        setContent {
            UltronTheme {
                val uiState by viewModel.uiState.collectAsStateWithLifecycle()

                val micPermissionLauncher = rememberLauncherForActivityResult(
                    contract = ActivityResultContracts.RequestPermission()
                ) { granted ->
                    viewModel.updateMicPermission(granted)
                    if (!granted) {
                        viewModel.showTransientError("microphone permission denied")
                    }
                }

                LaunchedEffect(Unit) {
                    viewModel.updateMicPermission(hasRecordAudioPermission())
                }

                BackHandler(enabled = uiState.destination == AppDestination.SETTINGS) {
                    viewModel.navigateTo(AppDestination.HOME)
                }

                when (uiState.destination) {
                    AppDestination.HOME -> HomeScreen(
                        uiState = uiState,
                        onOrbClick = {
                            if (!uiState.settings.hasApiKey) {
                                viewModel.navigateTo(AppDestination.SETTINGS)
                            } else if (!hasRecordAudioPermission()) {
                                viewModel.updateMicPermission(false)
                                micPermissionLauncher.launch(Manifest.permission.RECORD_AUDIO)
                            } else {
                                viewModel.updateMicPermission(true)
                                viewModel.toggleConversation()
                            }
                        },
                        onOpenSettings = {
                            viewModel.navigateTo(AppDestination.SETTINGS)
                        },
                        onRequestMicPermission = {
                            micPermissionLauncher.launch(Manifest.permission.RECORD_AUDIO)
                        }
                    )

                    AppDestination.SETTINGS -> SettingsScreen(
                        uiState = uiState,
                        onBack = { viewModel.navigateTo(AppDestination.HOME) },
                        onSaveApiKey = { viewModel.saveApiKey(it) },
                        onClearApiKey = { viewModel.clearApiKey() },
                        onTestConnection = { viewModel.testConnection(it) },
                        onSelectVoice = { viewModel.selectVoice(it) },
                        onSelectLanguage = { viewModel.selectLanguage(it) },
                        onSaveUserName = { viewModel.saveUserName(it) },
                        onRequestMicPermission = {
                            if (hasRecordAudioPermission()) {
                                viewModel.updateMicPermission(true)
                            } else {
                                micPermissionLauncher.launch(Manifest.permission.RECORD_AUDIO)
                            }
                        },
                        onOpenAppSettings = { openAppSettings() }
                    )
                }
            }
        }
    }

    override fun onResume() {
        super.onResume()
        viewModel.updateMicPermission(hasRecordAudioPermission())
    }

    private fun hasRecordAudioPermission(): Boolean {
        return ContextCompat.checkSelfPermission(
            this,
            Manifest.permission.RECORD_AUDIO
        ) == PackageManager.PERMISSION_GRANTED
    }

    private fun openAppSettings() {
        try {
            val intent = Intent(
                Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                Uri.fromParts("package", packageName, null)
            )
            startActivity(intent)
        } catch (_: Throwable) {
            viewModel.showTransientError("unable to open app settings")
        }
    }
}
