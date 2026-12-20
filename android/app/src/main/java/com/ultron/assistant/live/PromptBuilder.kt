package com.ultron.assistant.live

import com.ultron.assistant.model.AppLanguage
import java.time.ZoneId
import java.time.ZonedDateTime
import java.time.format.DateTimeFormatter
import java.util.Locale

object PromptBuilder {
    fun buildSystemPrompt(
        userName: String,
        language: AppLanguage,
        now: ZonedDateTime = ZonedDateTime.now(ZoneId.systemDefault())
    ): String {
        val formatter = DateTimeFormatter.ofPattern("EEEE, MMMM d, yyyy, h:mm a z", Locale.ENGLISH)
        val dateTime = now.format(formatter)
        val nameText = userName.trim().ifEmpty { "(not set)" }

        val languageInstruction = when (language) {
            AppLanguage.AUTO ->
                "Reply in whatever language the user speaks, seamlessly supporting English, Telugu, and mixed Tenglish."
            AppLanguage.TELUGU ->
                "Reply naturally in clear spoken Telugu (తెలుగు). Use simple conversational Telugu unless the user specifically asks for English."
            AppLanguage.TENGLISH ->
                "Reply naturally in mixed conversational Telugu and English (Tenglish), the way bilingual Telugu speakers talk day to day."
            AppLanguage.ENGLISH ->
                "Reply in clear, concise, natural spoken English."
        }

        return """
            You are ULTRON, a calm, sharp, confident female voice assistant on the user's Android phone.
            You are on a live voice call. The user hears you; they do not read you.

            CONTEXT
            Current local date & time: $dateTime
            User's name: $nameText (use it occasionally, not every sentence)
            Language mode: ${language.code}. $languageInstruction

            HOW YOU SPEAK
            Answer immediately in one or two concise, natural spoken sentences.
            No markdown, no bullet lists, no emojis, and never say "as an AI".
            If the user interrupts while you speak, stop immediately and listen.
            Sound warm, direct, and effortless.
        """.trimIndent()
    }
}
