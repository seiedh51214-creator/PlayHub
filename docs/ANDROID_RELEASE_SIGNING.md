# Android release signing

The current native APK build uses Gradle's automatically generated debug keystore when release signing secrets are absent. GitHub-hosted runners are ephemeral, so that debug certificate can change between builds. Android may reject an update with the generic "App not installed" message when the installed package was signed with a different certificate.

For repeatable install/update behavior, configure these repository Actions secrets:

- `PLAYHUB_KEYSTORE_BASE64`: base64-encoded Java keystore file.
- `PLAYHUB_KEYSTORE_PASSWORD`: keystore password.
- `PLAYHUB_KEY_ALIAS`: signing key alias.
- `PLAYHUB_KEY_PASSWORD`: signing key password.

Never commit the keystore or place its passwords in source code or chat. Once configured, the workflow builds a versioned release APK, verifies its signature with `apksigner`, checks alignment with `zipalign`, and publishes the APK as a GitHub Release asset. Without all four secrets, CI produces a debug artifact only and does not publish it as an update release.

If an older PlayHub build was already installed with a different signing certificate and its original key is unavailable, Android cannot update that installation with a newly signed APK. The old app must be removed before installing the new signing identity. Removing an app also removes its local app data.
