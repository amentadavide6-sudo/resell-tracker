const fs = require('fs');
const path = require('path');

const gradlePath = path.join(__dirname, '..', 'android', 'app', 'build.gradle');
if (!fs.existsSync(gradlePath)) {
  console.log('android/app/build.gradle not found, skipping signing setup.');
  process.exit(0);
}

// 1. Write release.jks if ANDROID_KEYSTORE_BASE64 is present
const keystoreBase64 = process.env.ANDROID_KEYSTORE_BASE64;
if (keystoreBase64) {
  const keystoreDest = path.join(__dirname, '..', 'android', 'app', 'release.jks');
  fs.writeFileSync(keystoreDest, Buffer.from(keystoreBase64, 'base64'));
  console.log('Successfully wrote release.jks to', keystoreDest);
}

// 2. Patch android/app/build.gradle
let gradle = fs.readFileSync(gradlePath, 'utf8');

const targetBlock = `    signingConfigs {
        debug {
            storeFile file('debug.keystore')
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
        }
    }`;

const replacementBlock = `    signingConfigs {
        debug {
            storeFile file('debug.keystore')
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
        }
        release {
            if (file('release.jks').exists()) {
                storeFile file('release.jks')
                storePassword System.getenv("ANDROID_KEYSTORE_PASSWORD")
                keyAlias System.getenv("ANDROID_KEY_ALIAS")
                keyPassword System.getenv("ANDROID_KEY_PASSWORD")
            }
        }
    }`;

if (gradle.includes(targetBlock)) {
  gradle = gradle.replace(targetBlock, replacementBlock);
}

// Replace signingConfig under release
gradle = gradle.replace(
  /release \{\s*\/\/[^\n]*\s*\/\/[^\n]*\s*signingConfig signingConfigs\.debug/m,
  `release {
            // Configured production release signing
            signingConfig (file('release.jks').exists() ? signingConfigs.release : signingConfigs.debug)`
);

fs.writeFileSync(gradlePath, gradle, 'utf8');
console.log('Successfully configured release signing in android/app/build.gradle');

// 3. Append ProGuard/R8 keep rules for AdMob, WorkManager/Room & RevenueCat so release minification never strips native modules or RoomDatabase_Impl
const proguardPath = path.join(__dirname, '..', 'android', 'app', 'proguard-rules.pro');
if (fs.existsSync(proguardPath)) {
  let proguard = fs.readFileSync(proguardPath, 'utf8');
  const marker = '# ResellTracker AdMob, WorkManager/Room & IAP keep rules';
  if (!proguard.includes(marker)) {
    const keepRules = `
${marker}
-keep class io.invertase.googlemobileads.** { *; }
-keep class com.google.android.gms.ads.** { *; }
-keep class com.google.android.ump.** { *; }
-keep class com.revenuecat.purchases.** { *; }
-keep class androidx.work.** { *; }
-keep class * extends androidx.room.RoomDatabase { *; }
-keep class androidx.room.** { *; }
-keep class androidx.startup.** { *; }
-dontwarn com.google.android.gms.ads.**
-dontwarn com.google.android.ump.**
-dontwarn androidx.work.**
`;
    fs.writeFileSync(proguardPath, proguard + keepRules, 'utf8');
    console.log('Successfully appended AdMob, WorkManager/Room & IAP keep rules to android/app/proguard-rules.pro');
  }
}
