package com.ultron.assistant.ui

import android.app.Application
import android.os.Handler
import android.os.Looper
import androidx.lifecycle.AndroidViewModel
import com.ultron.assistant.data.PreferencesRepository
import com.ultron.assistant.live.GeminiLiveClient
import com.ultron.assistant.model.AppDestination
import com.ultron.assistant.model.AppLanguage
import com.ultron.assistant.model.ConnectionTestState
import com.ultron.assistant.model.OrbState
import com.ultron.assistant.model.UltronSettings
import com.ultron.assistant.model.UltronStateMachine
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update

data class UltronUiState(
    val destination: AppDestination = AppDestination.HOME,
    val settings: UltronSettings = UltronSettings(),
    val orbState: OrbState = OrbState.STANDBY,
    val audioLevel: Float = 0f,
    val micGranted: Boolean = false,
    val transcriptLine: String = "",
    val errorMessage: String? = null,
    val connectionTest: ConnectionTestState = ConnectionTestState.Idle
)

class UltronViewModel(application: Application) : AndroidViewModel(application) {
    private val prefs = PreferencesRepository(application)
    private val liveClient = GeminiLiveClient()
    private val mainHandler = Handler(Looper.getMainLooper())

    private val _uiState = MutableStateFlow(
        UltronUiState(settings = prefs.load())
    )
    val uiState: StateFlow<UltronUiState> = _uiState.asStateFlow()

    private val clearErrorRunnable = Runnable {
        _uiState.update { it.copy(errorMessage = null) }
    }

    fun navigateTo(destination: AppDestination) {
        if (destination == AppDestination.SETTINGS && _uiState.value.orbState != OrbState.STANDBY) {
            stopConversation()
        }
        _uiState.update { it.copy(destination = destination) }
    }

    fun updateMicPermission(granted: Boolean) {
        _uiState.update { it.copy(micGranted = granted) }
    }

    fun saveApiKey(rawKey: String) {
        val trimmed = rawKey.trim()
        prefs.saveApiKey(trimmed)
        _uiState.update {
            it.copy(
                settings = it.settings.copy(apiKey = trimmed),
                connectionTest = ConnectionTestState.Idle,
                errorMessage = null
            )
        }
    }

    fun clearApiKey() {
        prefs.clearApiKey()
        _uiState.update {
            it.copy(
                settings = it.settings.copy(apiKey = ""),
                connectionTest = ConnectionTestState.Idle
            )
        }
    }

    fun selectVoice(voiceId: String) {
        prefs.saveVoice(voiceId)
        _uiState.update { it.copy(settings = it.settings.copy(voiceId = voiceId)) }
    }

    fun selectLanguage(language: AppLanguage) {
        prefs.saveLanguage(language)
        _uiState.update { it.copy(settings = it.settings.copy(language = language)) }
    }

    fun saveUserName(name: String) {
        val trimmed = name.trim()
        prefs.saveUserName(trimmed)
        _uiState.update { it.copy(settings = it.settings.copy(userName = trimmed)) }
    }

    fun testConnection(candidateKey: String? = null) {
        val key = (candidateKey ?: _uiState.value.settings.apiKey).trim()
        if (key.isEmpty()) {
            _uiState.update {
                it.copy(connectionTest = ConnectionTestState.Failed("enter an api key first"))
            }
            return
        }
        _uiState.update { it.copy(connectionTest = ConnectionTestState.Testing) }
        liveClient.testConnection(
            apiKey = key,
            voiceId = _uiState.value.settings.voiceId
        ) { result ->
            mainHandler.post {
                _uiState.update {
                    it.copy(
                        connectionTest = result.fold(
                            onSuccess = { ConnectionTestState.Success },
                            onFailure = { err ->
                                ConnectionTestState.Failed(err.message ?: "connection failed")
                            }
                        )
                    )
                }
            }
        }
    }

    fun toggleConversation() {
        if (_uiState.value.orbState != OrbState.STANDBY) {
            stopConversation()
        } else {
            startConversation()
        }
    }

    fun startConversation() {
        val current = _uiState.value
        if (!current.settings.hasApiKey) {
            showTransientError("add your gemini api key in settings")
            return
        }
        if (!current.micGranted) {
            showTransientError("microphone permission required")
            return
        }

        _uiState.update { it.copy(errorMessage = null, transcriptLine = "") }

        liveClient.startSession(
            apiKey = current.settings.apiKey,
            voiceId = current.settings.voiceId,
            language = current.settings.language,
            userName = current.settings.userName,
            listener = object : GeminiLiveClient.Listener {
                override fun onStateChanged(state: OrbState) {
                    mainHandler.post {
                        _uiState.update { it.copy(orbState = state) }
                    }
                }

                override fun onAudioLevel(level: Float) {
                    mainHandler.post {
                        _uiState.update { it.copy(audioLevel = level) }
                    }
                }

                override fun onUserTranscript(text: String) {
                    mainHandler.post {
                        _uiState.update { it.copy(transcriptLine = text.trim()) }
                    }
                }

                override fun onAssistantTranscript(text: String) {
                    mainHandler.post {
                        _uiState.update { it.copy(transcriptLine = text.trim()) }
                    }
                }

                override fun onError(message: String) {
                    mainHandler.post {
                        showTransientError(message)
                    }
                }

                override fun onDisconnected() {
                    mainHandler.post {
                        _uiState.update {
                            it.copy(
                                orbState = UltronStateMachine.onSessionStopped(),
                                audioLevel = 0f
                            )
                        }
                    }
                }
            }
        )
    }

    fun stopConversation() {
        liveClient.stopSession()
        _uiState.update {
            it.copy(
                orbState = UltronStateMachine.onSessionStopped(),
                audioLevel = 0f,
                transcriptLine = ""
            )
        }
    }

    fun showTransientError(message: String) {
        mainHandler.removeCallbacks(clearErrorRunnable)
        _uiState.update { it.copy(errorMessage = message.lowercase()) }
        mainHandler.postDelayed(clearErrorRunnable, 4500L)
    }

    override fun onCleared() {
        mainHandler.removeCallbacks(clearErrorRunnable)
        liveClient.stopSession()
        super.onCleared()
    }
}
