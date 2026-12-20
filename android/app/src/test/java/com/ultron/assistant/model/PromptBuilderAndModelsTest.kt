package com.ultron.assistant.model

import com.ultron.assistant.live.PromptBuilder
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.ZoneId
import java.time.ZonedDateTime

class PromptBuilderAndModelsTest {
    @Test
    fun defaultVoiceIsFemaleKore() {
        assertEquals("Kore", UltronVoices.DEFAULT_VOICE_ID)
        val resolved = UltronVoices.resolve("unknown-voice")
        assertEquals("Kore", resolved.id)
        assertEquals(VoiceGender.FEMALE, resolved.gender)
    }

    @Test
    fun teluguPromptIncludesTeluguGuidanceAndUserName() {
        val fixedNow = ZonedDateTime.of(2026, 12, 18, 10, 0, 0, 0, ZoneId.of("Asia/Kolkata"))
        val prompt = PromptBuilder.buildSystemPrompt(
            userName = "Deepak",
            language = AppLanguage.TELUGU,
            now = fixedNow
        )
        assertTrue(prompt.contains("Deepak"))
        assertTrue(prompt.contains("తెలుగు"))
        assertTrue(prompt.contains("Language mode: telugu"))
    }

    @Test
    fun stateMachineCoversAllFourStates() {
        assertEquals(OrbState.THINKING, UltronStateMachine.onConnectRequested(OrbState.STANDBY))
        assertEquals(OrbState.LISTENING, UltronStateMachine.onSessionReady())
        assertEquals(OrbState.SPEAKING, UltronStateMachine.onModelAudioChunk())
        assertEquals(OrbState.LISTENING, UltronStateMachine.onModelInterrupted())
        assertEquals(OrbState.LISTENING, UltronStateMachine.onTurnComplete())
        assertEquals(OrbState.STANDBY, UltronStateMachine.onSessionStopped())
    }

    @Test
    fun resolvesLanguagesAndFallsBackToAuto() {
        assertEquals(AppLanguage.TELUGU, AppLanguage.fromCode("TELUGU"))
        assertEquals(AppLanguage.TENGLISH, AppLanguage.fromCode(" tenglish "))
        assertEquals(AppLanguage.ENGLISH, AppLanguage.fromCode("english"))
        assertEquals(AppLanguage.AUTO, AppLanguage.fromCode(null))
        assertEquals(AppLanguage.AUTO, AppLanguage.fromCode("klingon"))
    }
}
