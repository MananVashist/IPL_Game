# Mobile / APK build

The web app is wrapped with **Capacitor 8** into a native Android project (`android/`).

## Build the APK
From the repo root:
```
npm run apk
```
This runs `vite build` → `cap sync android` → Gradle `assembleDebug`.

Output APK:
```
android\app\build\outputs\apk\debug\app-debug.apk   (~18–19 MB)
```

Other scripts:
- `npm run cap:sync` — build web + copy into the Android project (no APK).
- `npm run apk:open` — open the project in Android Studio (for signing a release build, emulator, etc.).

## Install on your phone
1. Enable **Developer options → USB debugging** (or **Install unknown apps** for the file manager).
2. Copy `app-debug.apk` to the phone and tap it, **or** with the phone plugged in:
   ```
   adb install -r android\app\build\outputs\apk\debug\app-debug.apk
   ```
   (`adb` is in `%LOCALAPPDATA%\Android\Sdk\platform-tools`.)

## Toolchain notes
- Capacitor 8 needs **JDK 21**. The machine's global `JAVA_HOME` is JDK 17, so
  Gradle is pinned to Android Studio's bundled JBR via
  `org.gradle.java.home` in `android/gradle.properties`. If Android Studio is
  reinstalled/moved, update that path.
- `compileSdk`/`targetSdk` = 36 (installed), `minSdk` = 24.

## Image weight (important)
Player headshots are the app's heaviest assets. Originals are **1024×1024 (~1 MB each)**
and were moved to `players_fullres_backup/` (repo root, NOT bundled). `public/players/`
holds **384px optimized** copies (~12.9 MB total vs 297 MB). Regenerate with:
```
node scripts/optimize_player_images.mjs
```
If you ever add new headshots, drop the full-res into `players_fullres_backup/` and
re-run that script so `public/players/` stays small before building the APK.

## Release (signed) APK — later
Debug APKs are fine for sideloading to your own phone. For a Play-Store / shareable
build you'll need a signed release: `apk:open` → Android Studio → Build → Generate
Signed Bundle/APK (create a keystore once). Not set up yet.
