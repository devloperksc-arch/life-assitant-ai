# TADASHI LifeOS — Android Build & Release Signing Instructions

## 1. Debug APK Build (Local)
```bash
npm run build
npx cap sync android
npm run android:apk
```
Output APK: `dist-android/TADASHI-LifeOS-debug.apk` (built from `android/app/build/outputs/apk/debug/app-debug.apk`).

Install over USB (`adb`):
```bash
adb install -r dist-android/TADASHI-LifeOS-debug.apk
```

---

## 2. Generate a Release Keystore (Do NOT Commit to Git)
Store your keystore outside the repository (or in a gitignored path such as `release-keystore.jks`).
```bash
keytool -genkey -v -keystore tadashi-release.jks -alias tadashi -keyalg RSA -keysize 2048 -validity 10000
```

---

## 3. Configure Release Signing (`android/keystore.properties` — gitignored)
Create `android/keystore.properties` locally (never commit passwords):
```properties
storeFile=/absolute/path/to/tadashi-release.jks
storePassword=<your-store-password>
keyAlias=tadashi
keyPassword=<your-key-password>
```
Then run:
```bash
cd android
./gradlew assembleRelease   # produces app-release.apk
./gradlew bundleRelease     # produces app-release.aab for Play Store
```

---

## 4. Security Notes for Release Builds (M6 / M8)
- Never bake API keys (`GEMINI_API_KEY`, `SESSION_SECRET`, OAuth client secrets) into `dist/` or the APK.
- Disable cleartext HTTP in `network_security_config.xml` before public release and require TLS or Tailscale encrypted transport for PC↔Android sync.
- Keep `android:allowBackup="false"` in `AndroidManifest.xml` so sensitive Keystore/local replicas are not exported to unencrypted cloud backups.
