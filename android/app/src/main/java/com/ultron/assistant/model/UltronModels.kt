package com.ultron.assistant.model

enum class OrbState(val displayLabel: String, val teluguLabel: String) {
    STANDBY("standby", "సిద్ధంగా ఉంది"),
    LISTENING("listening", "వింటోంది"),
    THINKING("thinking", "ఆలోచిస్తోంది"),
    SPEAKING("speaking", "మాట్లాడుతోంది")
}

enum class VoiceGender(val label: String) {
    FEMALE("female"),
    MALE("male")
}

data class VoiceOption(
    val id: String,
    val gender: VoiceGender,
    val tone: String
)

enum class AppLanguage(
    val code: String,
    val displayName: String,
    val nativeLabel: String,
    val subtitle: String
) {
    AUTO("auto", "Auto", "ఆటో · English / తెలుగు", "Follows whatever language you speak"),
    TELUGU("telugu", "Telugu", "తెలుగు", "Speaks naturally in clear spoken Telugu"),
    TENGLISH("tenglish", "Tenglish", "తెలుగు + English", "Natural mixed Telugu and English"),
    ENGLISH("english", "English", "English", "Clear, natural spoken English");

    companion object {
        fun fromCode(code: String?): AppLanguage {
            val normalized = code?.trim()?.lowercase()
            return entries.firstOrNull { it.code == normalized } ?: AUTO
        }
    }
}

object UltronVoices {
    const val DEFAULT_VOICE_ID = "Kore"

    val ALL: List<VoiceOption> = listOf(
        VoiceOption("Kore", VoiceGender.FEMALE, "firm, warm, sharp"),
        VoiceOption("Aoede", VoiceGender.FEMALE, "breezy, calm, clear"),
        VoiceOption("Leda", VoiceGender.FEMALE, "youthful, crisp"),
        VoiceOption("Zephyr", VoiceGender.FEMALE, "bright, articulate"),
        VoiceOption("Charon", VoiceGender.MALE, "measured, informative"),
        VoiceOption("Fenrir", VoiceGender.MALE, "dynamic, direct"),
        VoiceOption("Orus", VoiceGender.MALE, "steady, grounded"),
        VoiceOption("Puck", VoiceGender.MALE, "light, quick")
    )

    fun resolve(name: String?): VoiceOption {
        val normalized = name?.trim()?.lowercase()
        return ALL.firstOrNull { it.id.lowercase() == normalized }
            ?: ALL.first { it.id == DEFAULT_VOICE_ID }
    }
}

data class UltronSettings(
    val apiKey: String = "",
    val voiceId: String = UltronVoices.DEFAULT_VOICE_ID,
    val language: AppLanguage = AppLanguage.AUTO,
    val userName: String = ""
) {
    val hasApiKey: Boolean get() = apiKey.isNotBlank()
}

sealed class ConnectionTestState {
    data object Idle : ConnectionTestState()
    data object Testing : ConnectionTestState()
    data object Success : ConnectionTestState()
    data class Failed(val reason: String) : ConnectionTestState()
}

enum class AppDestination {
    HOME,
    SETTINGS
}

object UltronStateMachine {
    fun onConnectRequested(current: OrbState): OrbState =
        if (current == OrbState.STANDBY) OrbState.THINKING else current

    fun onSessionReady(): OrbState = OrbState.LISTENING

    fun onUserSpeechEnded(): OrbState = OrbState.THINKING

    fun onModelAudioChunk(): OrbState = OrbState.SPEAKING

    fun onModelInterrupted(): OrbState = OrbState.LISTENING

    fun onTurnComplete(): OrbState = OrbState.LISTENING

    fun onSessionStopped(): OrbState = OrbState.STANDBY
}
