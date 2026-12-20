# ULTRON — Native Android App

- **Package**: `com.ultron.assistant`
- **Language**: Kotlin 2.0.21
- **UI**: Jetpack Compose + Material 3 (monochrome `#000000` / `#FFFFFF` / `#888888`)
- **Min SDK**: 26 (Target/Compile SDK 35)
- **Live Voice**: Gemini Live API (`gemini-4-live` via OkHttp WebSocket, 16 kHz PCM input / 24 kHz PCM output)
- **Default Voice**: `Kore` (female)
- **Languages**: Auto, Telugu (`తెలుగు`), Tenglish, English

## Option 1: Build APK Automatically on GitHub (No Android Studio Needed)

1. Push the contents of this `android/` folder to a GitHub repository.
2. Open the **Actions** tab → **Build Android Debug APK**.
3. Run the workflow (it runs automatically on push to `main`/`master`).
4. Download the `ultron-debug-apk` artifact containing `app-debug.apk`.

## Option 2: Open & Build in Android Studio

1. Open the `android/` directory in Android Studio (Ladybug or newer).
2. Let Gradle sync (uses Gradle 8.10.2 via `gradle/wrapper/gradle-wrapper.properties`).
3. Run unit tests: `testDebugUnitTest`.
4. Build debug APK: `assembleDebug` (or run `./build-apk.sh`).
   - Output APK: `app/build/outputs/apk/debug/app-debug.apk` (also copied to `debug.apk` by `build-apk.sh`).
