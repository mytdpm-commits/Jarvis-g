package com.ultron.assistant.live

import com.ultron.assistant.audio.MicRecorder
import com.ultron.assistant.audio.PcmAudioPlayer
import com.ultron.assistant.audio.PcmAudioUtils
import com.ultron.assistant.model.AppLanguage
import com.ultron.assistant.model.OrbState
import com.ultron.assistant.model.UltronStateMachine
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import okio.ByteString
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicBoolean

class GeminiLiveClient(
    private val okHttpClient: OkHttpClient = defaultHttpClient()
) {
    interface Listener {
        fun onStateChanged(state: OrbState)
        fun onAudioLevel(level: Float)
        fun onUserTranscript(text: String)
        fun onAssistantTranscript(text: String)
        fun onError(message: String)
        fun onDisconnected()
    }

    private var webSocket: WebSocket? = null
    private var sessionScope: CoroutineScope? = null
    private var micRecorder: MicRecorder? = null
    private var audioPlayer: PcmAudioPlayer? = null
    private var playbackChannel: Channel<ByteArray>? = null

    private val isActive = AtomicBoolean(false)
    private val isReady = AtomicBoolean(false)
    private val isModelSpeaking = AtomicBoolean(false)
    @Volatile
    private var lastSpeechTimestampMs = 0L

    fun startSession(
        apiKey: String,
        voiceId: String,
        language: AppLanguage,
        userName: String,
        listener: Listener
    ) {
        if (apiKey.isBlank()) {
            listener.onError("add your gemini api key in settings")
            return
        }

        stopSession()

        isActive.set(true)
        isReady.set(false)
        isModelSpeaking.set(false)
        lastSpeechTimestampMs = 0L

        val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
        sessionScope = scope

        listener.onStateChanged(UltronStateMachine.onConnectRequested(OrbState.STANDBY))

        val player = PcmAudioPlayer().apply { start() }
        audioPlayer = player

        val channel = Channel<ByteArray>(capacity = Channel.UNLIMITED)
        playbackChannel = channel
        scope.launch(Dispatchers.IO) {
            for (chunk in channel) {
                if (!isActive.get()) break
                player.write(chunk)
            }
        }

        val recorder = MicRecorder(
            onPcmChunk = { pcmBytes, level ->
                if (!isActive.get()) return@MicRecorder
                val ws = webSocket
                if (isReady.get() && ws != null) {
                    val payload = GeminiLiveProtocol.buildAudioInputMessage(pcmBytes)
                    ws.send(payload)
                }

                if (!isModelSpeaking.get()) {
                    listener.onAudioLevel(level)
                    val now = System.currentTimeMillis()
                    if (PcmAudioUtils.hasSpeechEnergy(level)) {
                        lastSpeechTimestampMs = now
                    } else if (
                        isReady.get() &&
                        lastSpeechTimestampMs > 0L &&
                        now - lastSpeechTimestampMs in 1100..2600
                    ) {
                        lastSpeechTimestampMs = 0L
                        listener.onStateChanged(UltronStateMachine.onUserSpeechEnded())
                    }
                }
            },
            onError = { message ->
                if (isActive.get()) {
                    listener.onError(message)
                    stopSession()
                    listener.onDisconnected()
                }
            }
        )
        micRecorder = recorder

        val request = Request.Builder()
            .url(GeminiLiveProtocol.buildWebSocketUrl(apiKey))
            .build()

        val systemPrompt = PromptBuilder.buildSystemPrompt(
            userName = userName,
            language = language
        )

        webSocket = okHttpClient.newWebSocket(request, object : WebSocketListener() {
            override fun onOpen(webSocket: WebSocket, response: Response) {
                if (!isActive.get()) {
                    webSocket.close(1000, "cancelled")
                    return
                }
                val setupJson = GeminiLiveProtocol.buildSetupMessage(
                    voiceId = voiceId,
                    systemInstruction = systemPrompt
                )
                webSocket.send(setupJson)
            }

            override fun onMessage(webSocket: WebSocket, text: String) {
                handleServerPayload(text, listener)
            }

            override fun onMessage(webSocket: WebSocket, bytes: ByteString) {
                handleServerPayload(bytes.utf8(), listener)
            }

            override fun onClosing(webSocket: WebSocket, code: Int, reason: String) {
                webSocket.close(code, reason)
                if (isActive.get()) {
                    if (code != 1000) {
                        listener.onError(GeminiLiveProtocol.formatFriendlyError(reason.ifBlank { "closed ($code)" }))
                    }
                    stopSession()
                    listener.onDisconnected()
                }
            }

            override fun onClosed(webSocket: WebSocket, code: Int, reason: String) {
                if (isActive.get()) {
                    stopSession()
                    listener.onDisconnected()
                }
            }

            override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
                if (isActive.get()) {
                    val codePrefix = response?.code?.let { "$it: " }.orEmpty()
                    val msg = GeminiLiveProtocol.formatFriendlyError(codePrefix + (t.message ?: "connection failed"))
                    listener.onError(msg)
                    stopSession()
                    listener.onDisconnected()
                }
            }
        })
    }

    private fun handleServerPayload(text: String, listener: Listener) {
        if (!isActive.get()) return
        val events = GeminiLiveProtocol.parseServerMessage(text)
        for (event in events) {
            when (event) {
                GeminiLiveEvent.SetupComplete -> {
                    isReady.set(true)
                    listener.onStateChanged(UltronStateMachine.onSessionReady())
                    sessionScope?.let { scope ->
                        micRecorder?.start(scope)
                    }
                }
                is GeminiLiveEvent.AudioChunk -> {
                    isModelSpeaking.set(true)
                    listener.onStateChanged(UltronStateMachine.onModelAudioChunk())
                    val level = PcmAudioUtils.computeRmsLevel(event.pcmBytes)
                    listener.onAudioLevel(level)
                    playbackChannel?.trySend(event.pcmBytes)
                }
                GeminiLiveEvent.Interrupted -> {
                    isModelSpeaking.set(false)
                    drainPlaybackQueue()
                    audioPlayer?.flush()
                    listener.onAudioLevel(0f)
                    listener.onStateChanged(UltronStateMachine.onModelInterrupted())
                }
                GeminiLiveEvent.TurnComplete -> {
                    isModelSpeaking.set(false)
                    listener.onAudioLevel(0f)
                    listener.onStateChanged(UltronStateMachine.onTurnComplete())
                }
                is GeminiLiveEvent.UserTranscript -> {
                    listener.onUserTranscript(event.text)
                }
                is GeminiLiveEvent.AssistantTranscript -> {
                    listener.onAssistantTranscript(event.text)
                }
                is GeminiLiveEvent.ServerError -> {
                    listener.onError(event.message)
                    stopSession()
                    listener.onDisconnected()
                }
                GeminiLiveEvent.GoAway -> {
                    listener.onError("session expired, tap to reconnect")
                    stopSession()
                    listener.onDisconnected()
                }
                GeminiLiveEvent.Ignored -> Unit
            }
        }
    }

    fun testConnection(
        apiKey: String,
        voiceId: String,
        onResult: (Result<Unit>) -> Unit
    ) {
        if (apiKey.isBlank()) {
            onResult(Result.failure(IllegalArgumentException("enter an api key first")))
            return
        }

        val completed = AtomicBoolean(false)
        val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

        val request = Request.Builder()
            .url(GeminiLiveProtocol.buildWebSocketUrl(apiKey))
            .build()

        val ws = okHttpClient.newWebSocket(request, object : WebSocketListener() {
            override fun onOpen(webSocket: WebSocket, response: Response) {
                val setupJson = GeminiLiveProtocol.buildSetupMessage(
                    voiceId = voiceId,
                    systemInstruction = "Respond briefly when prompted."
                )
                webSocket.send(setupJson)
            }

            override fun onMessage(webSocket: WebSocket, text: String) {
                val events = GeminiLiveProtocol.parseServerMessage(text)
                if (events.any { it is GeminiLiveEvent.SetupComplete }) {
                    if (completed.compareAndSet(false, true)) {
                        webSocket.close(1000, "test complete")
                        scope.cancel()
                        onResult(Result.success(Unit))
                    }
                } else {
                    val err = events.filterIsInstance<GeminiLiveEvent.ServerError>().firstOrNull()
                    if (err != null && completed.compareAndSet(false, true)) {
                        webSocket.close(1000, "test error")
                        scope.cancel()
                        onResult(Result.failure(RuntimeException(err.message)))
                    }
                }
            }

            override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
                if (completed.compareAndSet(false, true)) {
                    scope.cancel()
                    val codePrefix = response?.code?.let { "$it: " }.orEmpty()
                    onResult(
                        Result.failure(
                            RuntimeException(
                                GeminiLiveProtocol.formatFriendlyError(codePrefix + (t.message ?: "connection failed"))
                            )
                        )
                    )
                }
            }

            override fun onClosing(webSocket: WebSocket, code: Int, reason: String) {
                if (code != 1000 && completed.compareAndSet(false, true)) {
                    scope.cancel()
                    onResult(
                        Result.failure(
                            RuntimeException(
                                GeminiLiveProtocol.formatFriendlyError(reason.ifBlank { "closed ($code)" })
                            )
                        )
                    )
                }
            }
        })

        scope.launch {
            delay(9000L)
            if (completed.compareAndSet(false, true)) {
                ws.cancel()
                onResult(Result.failure(RuntimeException("connection timed out")))
            }
        }
    }

    private fun drainPlaybackQueue() {
        val channel = playbackChannel ?: return
        while (channel.tryReceive().isSuccess) {
            // discard queued PCM chunks on barge-in interrupt
        }
    }

    @Synchronized
    fun stopSession() {
        isActive.set(false)
        isReady.set(false)
        isModelSpeaking.set(false)

        playbackChannel?.close()
        playbackChannel = null

        micRecorder?.stop()
        micRecorder = null

        audioPlayer?.stop()
        audioPlayer = null

        val ws = webSocket
        webSocket = null
        try {
            ws?.close(1000, "user ended")
        } catch (_: Throwable) {
            ws?.cancel()
        }

        sessionScope?.cancel()
        sessionScope = null
    }

    companion object {
        private fun defaultHttpClient(): OkHttpClient =
            OkHttpClient.Builder()
                .readTimeout(0, TimeUnit.MILLISECONDS)
                .pingInterval(20, TimeUnit.SECONDS)
                .connectTimeout(12, TimeUnit.SECONDS)
                .build()
    }
}
