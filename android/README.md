# Minmini CRM: Android app

A thin Android shell around the live web app at **https://gateway.botkovai.in/** (set in `app/src/main/res/values/strings.xml` → `app_url`).

## Web updates reach the app on their own

The app loads the live site, so a web deploy shows up in the app without a new APK:

- **Every launch** loads the newest version.
- **Back from the background after 15+ minutes:** if a new version was deployed, the app reloads into it.
- **While the app stays open:** it checks every 30 minutes and shows a "New version available · Update" bar.

You only need to build a new APK when something in this `android/` folder changes, such as the icon, the URL or the native code.

## Building the APK

Needs Android Studio, for its bundled JDK and the Android SDK.

```powershell
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
cd android
.\gradlew.bat assembleRelease
# -> app\build\outputs\apk\release\app-release.apk
```

Before you build a new APK, raise `versionCode` (and `versionName`) in `app/build.gradle`, so it installs over the old one.

## Signing key (important)

Release builds are signed with `minmini-release.jks`, whose passwords are in `keystore.properties`. **Both files are deliberately not in git.**
Back them up somewhere safe. A future APK must be signed with the same key to install over the existing one. Without that key, everyone would have to uninstall the app first.

## What the shell adds to the web app

- The Android back button closes open menus, dialogs and lead details, then goes to the previous screen. Press it twice to leave the app.
  This is driven by `window.__minminiHandleBack` in `App.tsx`.
- Downloads (Excel exports, PDFs, HR documents) are saved to the phone's **Downloads** folder.
- File uploads come from the file picker, or from the camera for image fields.
- WhatsApp (`wa.me`), bills, certificates and other external links open in the right app.
- The app sits clear of the status bar and navigation bar, resizes when the keyboard opens, and follows the CRM's light or dark theme.
- When the phone is offline, a Retry screen appears.

`app/src/main/assets/bridge.js` is the script the app injects into the page for downloads, the clipboard, theme sync and update checks.
