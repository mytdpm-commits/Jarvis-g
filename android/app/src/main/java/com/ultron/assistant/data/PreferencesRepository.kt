package com.ultron.assistant.data

import android.content.Context
import android.content.SharedPreferences
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import com.ultron.assistant.model.AppLanguage
import com.ultron.assistant.model.UltronSettings
import com.ultron.assistant.model.UltronVoices

class PreferencesRepository(context: Context) {
    private val appContext = context.applicationContext

    private val securePrefs: SharedPreferences = createSecurePrefs(appContext)
    private val standardPrefs: SharedPreferences =
        appContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    fun load(): UltronSettings {
        val apiKey = securePrefs.getString(KEY_API_KEY, "") ?: ""
        val voiceId = UltronVoices.resolve(
            standardPrefs.getString(KEY_VOICE_ID, UltronVoices.DEFAULT_VOICE_ID)
        ).id
        val language = AppLanguage.fromCode(
            standardPrefs.getString(KEY_LANGUAGE, AppLanguage.AUTO.code)
        )
        val userName = standardPrefs.getString(KEY_USER_NAME, "") ?: ""
        return UltronSettings(
            apiKey = apiKey,
            voiceId = voiceId,
            language = language,
            userName = userName
        )
    }

    fun saveApiKey(apiKey: String) {
        securePrefs.edit().putString(KEY_API_KEY, apiKey.trim()).apply()
    }

    fun clearApiKey() {
        securePrefs.edit().remove(KEY_API_KEY).apply()
    }

    fun saveVoice(voiceId: String) {
        val resolved = UltronVoices.resolve(voiceId).id
        standardPrefs.edit().putString(KEY_VOICE_ID, resolved).apply()
    }

    fun saveLanguage(language: AppLanguage) {
        standardPrefs.edit().putString(KEY_LANGUAGE, language.code).apply()
    }

    fun saveUserName(userName: String) {
        standardPrefs.edit().putString(KEY_USER_NAME, userName.trim()).apply()
    }

    private fun createSecurePrefs(context: Context): SharedPreferences {
        return try {
            val masterKey = MasterKey.Builder(context)
                .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
                .build()
            EncryptedSharedPreferences.create(
                context,
                SECURE_PREFS_NAME,
                masterKey,
                EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
                EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
            )
        } catch (_: Throwable) {
            context.getSharedPreferences(SECURE_PREFS_FALLBACK_NAME, Context.MODE_PRIVATE)
        }
    }

    companion object {
        private const val PREFS_NAME = "ultron_preferences"
        private const val SECURE_PREFS_NAME = "ultron_secure_preferences"
        private const val SECURE_PREFS_FALLBACK_NAME = "ultron_secure_fallback"
        private const val KEY_API_KEY = "gemini_api_key"
        private const val KEY_VOICE_ID = "voice_id"
        private const val KEY_LANGUAGE = "language"
        private const val KEY_USER_NAME = "user_name"
    }
}
