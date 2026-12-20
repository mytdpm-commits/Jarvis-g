package com.ultron.assistant.live

import org.json.JSONObject
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.util.Base64

class GeminiLiveProtocolTest {
    @Test
    fun buildsValidSetupPayloadWithKoreVoiceAndGemini4Live() {
        val json = GeminiLiveProtocol.buildSetupMessage(
            voiceId = "Kore",
            systemInstruction = "Be concise."
        )
        val root = JSONObject(json)
        val setup = root.getJSONObject("setup")
        assertEquals("models/gemini-4-live", setup.getString("model"))

        val genCfg = setup.getJSONObject("generationConfig")
        assertEquals("AUDIO", genCfg.getJSONArray("responseModalities").getString(0))
        val voiceName = genCfg
            .getJSONObject("speechConfig")
            .getJSONObject("voiceConfig")
            .getJSONObject("prebuiltVoiceConfig")
            .getString("voiceName")
        assertEquals("Kore", voiceName)
    }

    @Test
    fun buildsRealtimeAudioInputUsingAudioFieldNotDeprecatedMediaChunks() {
        val pcm = byteArrayOf(0x01, 0x02, 0x03, 0x04)
        val json = GeminiLiveProtocol.buildAudioInputMessage(pcm)
        val root = JSONObject(json)
        val realtime = root.getJSONObject("realtimeInput")
        assertFalse(realtime.has("mediaChunks"))
        assertFalse(realtime.has("media"))
        val audio = realtime.getJSONObject("audio")
        assertEquals("audio/pcm;rate=16000", audio.getString("mimeType"))
        assertEquals(Base64.getEncoder().encodeToString(pcm), audio.getString("data"))
    }

    @Test
    fun parsesSetupAudioInterruptedAndTurnComplete() {
        val pcm = byteArrayOf(10, 20, 30, 40)
        val b64 = Base64.getEncoder().encodeToString(pcm)
        val message = """
            {
              "setupComplete": {},
              "serverContent": {
                "interrupted": true,
                "turnComplete": true,
                "inputTranscription": { "text": "హలో అల్ట్రాన్" },
                "outputTranscription": { "text": "Hello!" },
                "modelTurn": {
                  "parts": [
                    { "inlineData": { "mimeType": "audio/pcm;rate=24000", "data": "$b64" } }
                  ]
                }
              }
            }
        """.trimIndent()

        val events = GeminiLiveProtocol.parseServerMessage(message)
        assertTrue(events.any { it is GeminiLiveEvent.SetupComplete })
        assertTrue(events.any { it is GeminiLiveEvent.Interrupted })
        assertTrue(events.any { it is GeminiLiveEvent.TurnComplete })
        assertTrue(events.any { it is GeminiLiveEvent.UserTranscript && it.text == "హలో అల్ట్రాన్" })
        assertTrue(events.any { it is GeminiLiveEvent.AssistantTranscript && it.text == "Hello!" })

        val audioEvent = events.filterIsInstance<GeminiLiveEvent.AudioChunk>().first()
        assertArrayEquals(pcm, audioEvent.pcmBytes)
    }

    @Test
    fun formatsCommonErrorMessagesCleanly() {
        assertEquals("invalid api key", GeminiLiveProtocol.formatFriendlyError("401 API_KEY_INVALID"))
        assertEquals("quota exceeded", GeminiLiveProtocol.formatFriendlyError("RESOURCE_EXHAUSTED 429"))
        assertEquals("api key denied access", GeminiLiveProtocol.formatFriendlyError("403 PERMISSION_DENIED"))
    }

    @Test
    fun encodesApiKeyInWebSocketUrl() {
        val url = GeminiLiveProtocol.buildWebSocketUrl("  key+with space  ")
        assertTrue(url.startsWith("wss://generativelanguage.googleapis.com/"))
        assertTrue(url.endsWith("?key=key%2Bwith+space"))
    }

    @Test
    fun parsesErrorGoAwayAndMalformedJsonSafely() {
        val errEvents = GeminiLiveProtocol.parseServerMessage("""{"error":{"message":"API_KEY_INVALID"}}""")
        assertTrue(errEvents.any { it is GeminiLiveEvent.ServerError && it.message == "invalid api key" })

        val goAwayEvents = GeminiLiveProtocol.parseServerMessage("""{"goAway":{"timeLeft":"5s"}}""")
        assertTrue(goAwayEvents.any { it is GeminiLiveEvent.GoAway })

        val invalidEvents = GeminiLiveProtocol.parseServerMessage("not-valid-json")
        assertEquals(listOf(GeminiLiveEvent.Ignored), invalidEvents)

        val badAudio = GeminiLiveProtocol.parseServerMessage(
            """{"serverContent":{"modelTurn":{"parts":[{"inlineData":{"data":"***"}}]},"turnComplete":true}}"""
        )
        assertTrue(badAudio.none { it is GeminiLiveEvent.AudioChunk })
        assertTrue(badAudio.any { it is GeminiLiveEvent.TurnComplete })
    }
}
