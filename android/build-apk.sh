#!/usr/bin/env bash
set -euo pipefail

# Builds and unit-tests the native Android ULTRON app locally.
# Requires JDK 17 and Android SDK (API 35) with ANDROID_HOME set.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

if [ -x "./gradlew" ]; then
  GRADLE_CMD="./gradlew"
elif command -v gradle >/dev/null 2>&1; then
  GRADLE_CMD="gradle"
else
  echo "Error: Neither ./gradlew nor gradle was found. Open this folder in Android Studio." >&2
  exit 1
fi

"$GRADLE_CMD" testDebugUnitTest assembleDebug
APK_PATH="app/build/outputs/apk/debug/app-debug.apk"
if [ -f "$APK_PATH" ]; then
  cp "$APK_PATH" "$SCRIPT_DIR/debug.apk"
  echo "Success! Copied APK to: $SCRIPT_DIR/debug.apk"
fi
