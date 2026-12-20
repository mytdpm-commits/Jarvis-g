package com.ultron.assistant.audio

import android.annotation.SuppressLint
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import android.media.audiofx.AcousticEchoCanceler
import android.media.audiofx.NoiseSuppressor
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch

class MicRecorder(
    private val onPcmChunk: (pcmBytes: ByteArray, rmsLevel: Float) -> Unit,
    private val onError: (String) -> Unit
) {
    private var audioRecord: AudioRecord? = null
    private var echoCanceler: AcousticEchoCanceler? = null
    private var noiseSuppressor: NoiseSuppressor? = null
    private var recordingJob: Job? = null

    @SuppressLint("MissingPermission")
    fun start(scope: CoroutineScope) {
        if (recordingJob != null) return

        val minBuffer = AudioRecord.getMinBufferSize(
            PcmAudioUtils.INPUT_SAMPLE_RATE,
            AudioFormat.CHANNEL_IN_MONO,
            AudioFormat.ENCODING_PCM_16BIT
        )
        if (minBuffer <= 0) {
            onError("microphone unavailable on this device")
            return
        }

        val chunkBytes = 3200
        val bufferSize = maxOf(minBuffer * 2, chunkBytes * 4)

        val record = createAudioRecord(bufferSize)
        if (record == null || record.state != AudioRecord.STATE_INITIALIZED) {
            record?.release()
            onError("failed to initialize microphone")
            return
        }

        audioRecord = record

        try {
            if (AcousticEchoCanceler.isAvailable()) {
                echoCanceler = AcousticEchoCanceler.create(record.audioSessionId)?.apply {
                    enabled = true
                }
            }
            if (NoiseSuppressor.isAvailable()) {
                noiseSuppressor = NoiseSuppressor.create(record.audioSessionId)?.apply {
                    enabled = true
                }
            }
        } catch (_: Throwable) {
            // Optional audio enhancements
        }

        try {
            record.startRecording()
        } catch (e: Throwable) {
            stop()
            onError(e.message ?: "unable to start microphone")
            return
        }

        recordingJob = scope.launch(Dispatchers.IO) {
            val buffer = ByteArray(chunkBytes)
            while (isActive) {
                val read = try {
                    record.read(buffer, 0, buffer.size)
                } catch (_: Throwable) {
                    break
                }
                if (read > 0) {
                    val copy = buffer.copyOf(read)
                    val level = PcmAudioUtils.computeRmsLevel(copy, read)
                    onPcmChunk(copy, level)
                } else if (read < 0) {
                    break
                }
            }
        }
    }

    @SuppressLint("MissingPermission")
    private fun createAudioRecord(bufferSize: Int): AudioRecord? {
        val sources = listOf(
            MediaRecorder.AudioSource.VOICE_COMMUNICATION,
            MediaRecorder.AudioSource.MIC
        )
        for (source in sources) {
            try {
                val candidate = AudioRecord(
                    source,
                    PcmAudioUtils.INPUT_SAMPLE_RATE,
                    AudioFormat.CHANNEL_IN_MONO,
                    AudioFormat.ENCODING_PCM_16BIT,
                    bufferSize
                )
                if (candidate.state == AudioRecord.STATE_INITIALIZED) {
                    return candidate
                }
                candidate.release()
            } catch (_: Throwable) {
                // try next source
            }
        }
        return null
    }

    fun stop() {
        recordingJob?.cancel()
        recordingJob = null

        try {
            echoCanceler?.release()
        } catch (_: Throwable) {
        }
        echoCanceler = null

        try {
            noiseSuppressor?.release()
        } catch (_: Throwable) {
        }
        noiseSuppressor = null

        val rec = audioRecord
        audioRecord = null
        if (rec != null) {
            try {
                if (rec.recordingState == AudioRecord.RECORDSTATE_RECORDING) {
                    rec.stop()
                }
            } catch (_: Throwable) {
            }
            try {
                rec.release()
            } catch (_: Throwable) {
            }
        }
    }
}
