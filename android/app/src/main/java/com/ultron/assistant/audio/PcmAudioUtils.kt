package com.ultron.assistant.audio

import kotlin.math.sqrt

object PcmAudioUtils {
    const val INPUT_SAMPLE_RATE = 16000
    const val OUTPUT_SAMPLE_RATE = 24000
    const val INPUT_MIME_TYPE = "audio/pcm;rate=16000"

    fun computeRmsLevel(pcmBytes: ByteArray, length: Int = pcmBytes.size): Float {
        val safeLength = length.coerceIn(0, pcmBytes.size)
        val sampleCount = safeLength / 2
        if (sampleCount <= 0) return 0f

        var sumSquares = 0.0
        var i = 0
        val limit = sampleCount * 2
        while (i < limit) {
            val lo = pcmBytes[i].toInt() and 0xFF
            val hi = pcmBytes[i + 1].toInt()
            val sample = (hi shl 8) or lo
            val normalized = sample / 32768.0
            sumSquares += normalized * normalized
            i += 2
        }

        val rms = sqrt(sumSquares / sampleCount)
        return (rms * 3.4).toFloat().coerceIn(0f, 1f)
    }

    fun shortsToPcm16Le(samples: ShortArray, count: Int = samples.size): ByteArray {
        val bytes = ByteArray(count * 2)
        for (i in 0 until count) {
            val value = samples[i].toInt()
            bytes[i * 2] = (value and 0xFF).toByte()
            bytes[i * 2 + 1] = ((value shr 8) and 0xFF).toByte()
        }
        return bytes
    }

    fun hasSpeechEnergy(rmsLevel: Float, threshold: Float = 0.08f): Boolean {
        return rmsLevel >= threshold
    }
}
