const fs = require('fs');
const path = require('path');
const { withDangerousMod } = require('expo/config-plugins');

const RELEASE_MANIFEST = `<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:tools="http://schemas.android.com/tools">

    <!-- Offline release hardening: strip all network, overlay, storage, and unused permissions -->
    <uses-permission android:name="android.permission.INTERNET" tools:node="remove" />
    <uses-permission android:name="android.permission.SYSTEM_ALERT_WINDOW" tools:node="remove" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" tools:node="remove" />
    <uses-permission android:name="android.permission.ACCESS_LOCAL_NETWORK" tools:node="remove" />
    <uses-permission android:name="android.permission.CHANGE_WIFI_MULTICAST_STATE" tools:node="remove" />
    <uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" tools:node="remove" />
    <uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" tools:node="remove" />
    <uses-permission android:name="android.permission.VIBRATE" tools:node="remove" />

    <application
        android:allowBackup="false"
        android:usesCleartextTraffic="false"
        tools:replace="android:allowBackup,android:usesCleartextTraffic">

        <!-- Ensure runtime update checks are permanently disabled in release builds -->
        <meta-data
            android:name="expo.modules.updates.ENABLED"
            android:value="false"
            tools:replace="android:value" />
        <meta-data
            android:name="expo.modules.updates.EXPO_UPDATES_CHECK_ON_LAUNCH"
            android:value="NEVER"
            tools:replace="android:value" />
    </application>
</manifest>
`;

/**
 * Generates android/app/src/release/AndroidManifest.xml during `expo prebuild`
 * so debug dev-client continues to connect to local Metro while release builds
 * remain strictly offline, zero-cleartext, and update-disabled.
 */
module.exports = function withOfflineRelease(config) {
  return withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const releaseDir = path.join(
        modConfig.modRequest.platformProjectRoot,
        'app',
        'src',
        'release',
      );
      fs.mkdirSync(releaseDir, { recursive: true });
      fs.writeFileSync(
        path.join(releaseDir, 'AndroidManifest.xml'),
        RELEASE_MANIFEST,
        'utf8',
      );
      return modConfig;
    },
  ]);
};
