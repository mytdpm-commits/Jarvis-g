package com.ultron.assistant.live

import com.ultron.assistant.audio.PcmAudioUtils
import com.ultron.assistant.model.UltronVoices
import org.json.JSONArray
import org.json.JSONObject
import java.net.URLEncoder
import java.nio.charset.StandardCharsets
import java.util.Base64

sealed class GeminiLiveEvent {
    data object SetupComplete : GeminiLiveEvent()
    data class AudioChunk(val pcmBytes: ByteArray) : GeminiLiveEvent()
    data object Interrupted : GeminiLiveEvent()
    data object TurnComplete : GeminiLiveEvent()
    data class UserTranscript(val text: String) : GeminiLiveEvent()
    data class AssistantTranscript(val text: String) : GeminiLiveEvent()
    data class ServerError(val message: String) : GeminiLiveEvent()
    data object GoAway : GeminiLiveEvent()
    data object Ignored : GeminiLiveEvent()
}

object GeminiLiveProtocol {
    const val LIVE_MODEL_RESOURCE = "models/gemini-4-live"
    const val LIVE_MODEL_DISPLAY = "gemini-4-live"
    private const val WS_BASE =
        "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent"

    fun buildWebSocketUrl(apiKey: String): String {
        val encoded = URLEncoder.encode(apiKey.trim(), StandardCharsets.UTF_8.name())
        return "$WS_BASE?key=$encoded"
    }

    fun buildSetupMessage(
        voiceId: String,
        systemInstruction: String,
        modelResource: String = LIVE_MODEL_RESOURCE
    ): String {
        val resolvedVoice = UltronVoices.resolve(voiceId).id
        val prebuilt = JSONObject().put("voiceName", resolvedVoice)
        val voiceConfig = JSONObject().put("prebuiltVoiceConfig", prebuilt)
        val speechConfig = JSONObject().put("voiceConfig", voiceConfig)
        val generationConfig = JSONObject()
            .put("responseModalities", JSONArray().put("AUDIO"))
            .put("speechConfig", speechConfig)

        val sysPart = JSONObject().put("text", systemInstruction)
        val sysInstructionObj = JSONObject().put("parts", JSONArray().put(sysPart))

        val vad = JSONObject()
            .put("disabled", false)
            .put("silenceDurationMs", 600)
        val realtimeInputConfig = JSONObject().put("automaticActivityDetection", vad)

        val setup = JSONObject()
            .put("model", modelResource)
            .put("generationConfig", generationConfig)
            .put("systemInstruction", sysInstructionObj)
            .put("realtimeInputConfig", realtimeInputConfig)
            .put("inputAudioTranscription", JSONObject())
            .put("outputAudioTranscription", JSONObject())

        return JSONObject().put("setup", setup).toString()
    }

    fun buildAudioInputMessage(pcmBytes: ByteArray): String {
        val encoded = Base64.getEncoder().encodeToString(pcmBytes)
        val audio = JSONObject()
            .put("mimeType", PcmAudioUtils.INPUT_MIME_TYPE)
            .put("data", encoded)
        return JSONObject()
            .put("realtimeInput", JSONObject().put("audio", audio))
            .toString()
    }

    fun parseServerMessage(rawJson: String): List<GeminiLiveEvent> {
        val events = mutableListOf<GeminiLiveEvent>()
        val root = try {
            JSONObject(rawJson)
        } catch (_: Throwable) {
            return listOf(GeminiLiveEvent.Ignored)
        }

        root.optJSONObject("error")?.let { errObj ->
            val msg = errObj.optString("message").ifBlank { "Gemini Live API error" }
            events.add(GeminiLiveEvent.ServerError(formatFriendlyError(msg)))
            return events
        }

        if (root.has("setupComplete")) {
            events.add(GeminiLiveEvent.SetupComplete)
        }

        if (root.has("goAway")) {
            events.add(GeminiLiveEvent.GoAway)
        }

        val serverContent = root.optJSONObject("serverContent")
        if (serverContent != null) {
            if (serverContent.optBoolean("interrupted", false)) {
                events.add(GeminiLiveEvent.Interrupted)
            }

            serverContent.optJSONObject("inputTranscription")?.optString("text")?.let { text ->
                if (text.isNotBlank()) {
                    events.add(GeminiLiveEvent.UserTranscript(text))
                }
            }

            serverContent.optJSONObject("outputTranscription")?.optString("text")?.let { text ->
                if (text.isNotBlank()) {
                    events.add(GeminiLiveEvent.AssistantTranscript(text))
                }
            }

            val modelTurn = serverContent.optJSONObject("modelTurn")
            val parts = modelTurn?.optJSONArray("parts")
            if (parts != null) {
                for (i in 0 until parts.length()) {
                    val part = parts.optJSONObject(i) ?: continue
                    val inlineData = part.optJSONObject("inlineData") ?: continue
                    val data = inlineData.optString("data")
                    if (data.isNotBlank()) {
                        val decoded = try {
                            Base64.getDecoder().decode(data)
                        } catch (_: Throwable) {
                            null
                        }
                        if (decoded != null && decoded.isNotEmpty()) {
                            events.add(GeminiLiveEvent.AudioChunk(decoded))
                        }
                    }
                }
            }

            if (serverContent.optBoolean("turnComplete", false)) {
                events.add(GeminiLiveEvent.TurnComplete)
            }
        }

        if (events.isEmpty()) {
            events.add(GeminiLiveEvent.Ignored)
        }
        return events
    }

    fun formatFriendlyError(raw: String?): String {
        val text = raw?.trim().orEmpty()
        val upper = text.uppercase()
        return when {
            text.isEmpty() -> "connection failed"
            upper.contains("API_KEY_INVALID") || upper.contains("401") || upper.contains("UNAUTHENTICATED") ->
                "invalid api key"
            upper.contains("PERMISSION_DENIED") || upper.contains("403") ->
                "api key denied access"
            upper.contains("RESOURCE_EXHAUSTED") || upper.contains("429") ->
                "quota exceeded"
            upper.contains("NOT_FOUND") || upper.contains("404") ->
                "live model unavailable"
            upper.contains("1007") ->
                "invalid live session config"
            text.length > 72 -> text.take(72).lowercase()
            else -> text.lowercase()
        }
    }
}
