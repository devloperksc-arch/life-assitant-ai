// scripts/build-android-apk.js
// Builds the web dist/, syncs Capacitor Android assets, and compiles app-debug.apk

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const ANDROID_DIR = path.join(ROOT, 'android');
const OUT_DIR = path.join(ROOT, 'dist-android');

function resolveJdk() {
  if (process.env.JAVA_HOME && fs.existsSync(path.join(process.env.JAVA_HOME, 'bin', 'java.exe'))) {
    return process.env.JAVA_HOME;
  }
  const localJdk = path.join(process.env.LOCALAPPDATA || '', 'Programs', 'jdk-17');
  if (fs.existsSync(path.join(localJdk, 'bin', 'java.exe'))) {
    return localJdk;
  }
  return '';
}

function resolveSdk() {
  if (process.env.ANDROID_HOME && fs.existsSync(process.env.ANDROID_HOME)) {
    return process.env.ANDROID_HOME;
  }
  if (process.env.ANDROID_SDK_ROOT && fs.existsSync(process.env.ANDROID_SDK_ROOT)) {
    return process.env.ANDROID_SDK_ROOT;
  }
  const localSdk = path.join(process.env.LOCALAPPDATA || '', 'Android', 'Sdk');
  if (fs.existsSync(localSdk)) {
    return localSdk;
  }
  return '';
}

function main() {
  console.log('--- TADASHI ANDROID APK BUILD PIPELINE (M1) ---');

  // 1. Build dist/
  console.log('[1/4] Building web assets (dist/)...');
  execSync('node scripts/build-vercel.js', { cwd: ROOT, stdio: 'inherit' });

  // 2. Ensure Capacitor android/ exists
  if (!fs.existsSync(ANDROID_DIR)) {
    console.error('✗ Capacitor android/ project directory not found. Run: npx cap add android');
    process.exit(1);
  }

  // 3. Sync dist/ into android/app/src/main/assets/public
  console.log('[2/4] Syncing Capacitor Android project...');
  execSync('npx cap sync android', { cwd: ROOT, stdio: 'inherit' });

  // 4. Locate JDK 17 & Android SDK
  const jdk = resolveJdk();
  const sdk = resolveSdk();
  if (!jdk || !sdk) {
    console.error(`✗ Missing build toolchain. JAVA_HOME=${jdk || 'MISSING'}, ANDROID_HOME=${sdk || 'MISSING'}`);
    process.exit(1);
  }

  const os = require('os');
  const gradleHome = process.env.GRADLE_USER_HOME || (
    process.env.CI ? undefined : path.join(process.env.LOCALAPPDATA || os.homedir(), 'TADASHI-LifeOS', 'gradle-home')
  );
  const env = {
    ...process.env,
    ...(gradleHome ? { GRADLE_USER_HOME: gradleHome } : {}),
    JAVA_HOME: jdk,
    ANDROID_HOME: sdk,
    ANDROID_SDK_ROOT: sdk,
    PATH: `${path.join(jdk, 'bin')}${path.delimiter}${path.join(sdk, 'platform-tools')}${path.delimiter}${process.env.PATH}`
  };

  // Write local.properties so Android Studio & Gradle always find sdk.dir
  const sdkEscaped = sdk.replace(/\\/g, '\\\\');
  fs.writeFileSync(path.join(ANDROID_DIR, 'local.properties'), `sdk.dir=${sdkEscaped}\n`, 'utf8');

  // 5. Compile debug APK
  console.log('[3/4] Compiling debug APK via Gradle...');
  const isWin = process.platform === 'win32';
  const gradlew = isWin ? 'gradlew.bat' : './gradlew';
  execSync(`${gradlew} assembleDebug --no-daemon`, { cwd: ANDROID_DIR, env, stdio: 'inherit' });

  const builtApk = path.join(ANDROID_DIR, 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk');
  if (!fs.existsSync(builtApk)) {
    console.error(`✗ Expected APK not found at ${builtApk}`);
    process.exit(1);
  }

  fs.mkdirSync(OUT_DIR, { recursive: true });
  const targetApk = path.join(OUT_DIR, 'TADASHI-LifeOS-debug.apk');
  fs.copyFileSync(builtApk, targetApk);
  const stats = fs.statSync(targetApk);

  console.log('[4/4] APK Build Complete!');
  console.log(`✓ Output: ${targetApk} (${(stats.size / (1024 * 1024)).toFixed(2)} MB)`);
}

main();
