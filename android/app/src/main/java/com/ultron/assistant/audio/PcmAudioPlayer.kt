package com.ultron.assistant.audio

import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import java.util.concurrent.locks.ReentrantLock
import kotlin.concurrent.withLock

class PcmAudioPlayer {
    private val lock = ReentrantLock()
    private var audioTrack: AudioTrack? = null

    fun start() {
        lock.withLock {
            if (audioTrack != null) return
            val minBuffer = AudioTrack.getMinBufferSize(
                PcmAudioUtils.OUTPUT_SAMPLE_RATE,
                AudioFormat.CHANNEL_OUT_MONO,
                AudioFormat.ENCODING_PCM_16BIT
            )
            val bufferSize = maxOf(minBuffer * 2, 16384)

            val attributes = AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_VOICE_COMMUNICATION)
                .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                .build()

            val format = AudioFormat.Builder()
                .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                .setSampleRate(PcmAudioUtils.OUTPUT_SAMPLE_RATE)
                .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                .build()

            val track = AudioTrack.Builder()
                .setAudioAttributes(attributes)
                .setAudioFormat(format)
                .setBufferSizeInBytes(bufferSize)
                .setTransferMode(AudioTrack.MODE_STREAM)
                .build()

            if (track.state != AudioTrack.STATE_INITIALIZED) {
                track.release()
                return
            }

            track.play()
            audioTrack = track
        }
    }

    fun write(pcmBytes: ByteArray) {
        if (pcmBytes.isEmpty()) return
        lock.withLock {
            val track = audioTrack ?: return
            if (track.playState != AudioTrack.PLAYSTATE_PLAYING) {
                try {
                    track.play()
                } catch (_: Throwable) {
                    return
                }
            }
            var offset = 0
            while (offset < pcmBytes.size) {
                val written = try {
                    track.write(pcmBytes, offset, pcmBytes.size - offset, AudioTrack.WRITE_BLOCKING)
                } catch (_: Throwable) {
                    break
                }
                if (written <= 0) break
                offset += written
            }
        }
    }

    fun flush() {
        lock.withLock {
            val track = audioTrack ?: return
            try {
                track.pause()
                track.flush()
                track.play()
            } catch (_: Throwable) {
                // ignore
            }
        }
    }

    fun stop() {
        lock.withLock {
            val track = audioTrack ?: return
            audioTrack = null
            try {
                track.pause()
                track.flush()
                track.stop()
            } catch (_: Throwable) {
            }
            try {
                track.release()
            } catch (_: Throwable) {
            }
        }
    }
}
