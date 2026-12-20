package com.ultron.assistant.audio

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class PcmAudioUtilsTest {
    @Test
    fun silentBufferReturnsZeroRms() {
        val silence = ByteArray(640)
        assertEquals(0f, PcmAudioUtils.computeRmsLevel(silence), 0.0001f)
        assertFalse(PcmAudioUtils.hasSpeechEnergy(0f))
    }

    @Test
    fun loudBufferReturnsClampedPositiveRms() {
        val samples = ShortArray(160) { 12000 }
        val pcm = PcmAudioUtils.shortsToPcm16Le(samples)
        val level = PcmAudioUtils.computeRmsLevel(pcm)
        assertTrue(level in 0.5f..1f)
        assertTrue(PcmAudioUtils.hasSpeechEnergy(level))
    }

    @Test
    fun shortsConvertToLittleEndianCorrectly() {
        val bytes = PcmAudioUtils.shortsToPcm16Le(shortArrayOf(0x1234, -1))
        assertEquals(0x34.toByte(), bytes[0])
        assertEquals(0x12.toByte(), bytes[1])
        assertEquals(0xFF.toByte(), bytes[2])
        assertEquals(0xFF.toByte(), bytes[3])
    }

    @Test
    fun handlesInvalidAndOddBufferLengthsSafely() {
        val tiny = byteArrayOf(0x01)
        assertEquals(0f, PcmAudioUtils.computeRmsLevel(tiny), 0.0001f)
        assertEquals(0f, PcmAudioUtils.computeRmsLevel(tiny, length = 99), 0.0001f)
        assertEquals(0f, PcmAudioUtils.computeRmsLevel(tiny, length = -4), 0.0001f)
    }
}
