from pathlib import Path

root = Path("extracted/PlayHub-Native-Android")
activity = root / "app/src/main/java/com/playhub/games/MainActivity.kt"
gradle = root / "app/build.gradle.kts"
manifest = root / "app/src/main/AndroidManifest.xml"
network_source = Path("android-native/PlayHubApi.kt")
token_source = Path("android-native/SecureTokenStore.kt")

text = activity.read_text(encoding="utf-8")
text = text.replace(
    "import android.os.Bundle\n",
    "import android.os.Bundle\nimport androidx.compose.ui.platform.LocalContext\nimport kotlinx.coroutines.launch\n"
)
text = text.replace(
    '    var showLogin by remember { mutableStateOf(false) }\n',
    '''    var showLogin by remember { mutableStateOf(false) }
    val appContext = LocalContext.current
    var currentUser by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(Unit) {
        try {
            currentUser = PlayHubApi.me(appContext).displayName
        } catch (_: Exception) {
            PlayHubApi.clearSession(appContext)
        }
    }
'''
)
text = text.replace(
    '                Header(onLogin = { showLogin = true })',
    '                Header(onLogin = { showLogin = true }, loggedInName = currentUser)'
)
old_dialog = '''            if (showLogin) AlertDialog(
                onDismissRequest = { showLogin = false },
                containerColor = Panel,
                title = { Text("ورود با گوگل", color = Paper) },
                text = { Text("اتصال ورود گوگل برای نسخه Native باید با تنظیمات OAuth اندروید تکمیل شود. در این نسخه هنوز ورود واقعی فعال نشده است.", color = Muted) },
                confirmButton = { TextButton(onClick = { showLogin = false }) { Text("متوجه شدم", color = Lime) } }
            )'''
new_dialog = '''            if (showLogin) GuestLoginDialog(
                onDismiss = { showLogin = false },
                onLoggedIn = { name -> currentUser = name; showLogin = false }
            )'''
if old_dialog not in text:
    raise SystemExit("Login dialog anchor not found; refusing to patch a different UI.")
text = text.replace(old_dialog, new_dialog)
text = text.replace(
    'private fun Header(onLogin: () -> Unit) {',
    'private fun Header(onLogin: () -> Unit, loggedInName: String?) {'
)
text = text.replace(
    '            Text("ورود با گوگل", fontSize = 11.sp, fontWeight = FontWeight.Bold)',
    '            Text(loggedInName ?: "ورود موقت", fontSize = 11.sp, fontWeight = FontWeight.Bold)'
)
if "private fun GuestLoginDialog(" not in text:
    text += '''

@Composable
private fun GuestLoginDialog(onDismiss: () -> Unit, onLoggedIn: (String) -> Unit) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var displayName by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }

    AlertDialog(
        onDismissRequest = { if (!busy) onDismiss() },
        containerColor = Panel,
        title = { Text("ورود موقت به PlayHub", color = Paper) },
        text = {
            Column {
                Text("برای آزمایش اتصال امن، یک نام نمایشی وارد کن. این روش فعلاً حساب مهمان می‌سازد.", color = Muted)
                Spacer(Modifier.height(12.dp))
                OutlinedTextField(
                    value = displayName,
                    onValueChange = { displayName = it.take(24); error = null },
                    singleLine = true,
                    label = { Text("نام نمایشی") },
                    placeholder = { Text("مثلاً Player") }
                )
                if (error != null) {
                    Spacer(Modifier.height(8.dp))
                    Text(error!!, color = Coral, fontSize = 12.sp)
                }
            }
        },
        confirmButton = {
            TextButton(
                enabled = !busy,
                onClick = {
                    busy = true
                    error = null
                    scope.launch {
                        try {
                            val session = PlayHubApi.createGuest(context, displayName)
                            onLoggedIn(session.user.displayName)
                        } catch (e: Exception) {
                            error = e.message ?: "اتصال به سرور انجام نشد."
                        } finally {
                            busy = false
                        }
                    }
                }
            ) { Text(if (busy) "در حال اتصال..." else "اتصال امن", color = Lime) }
        },
        dismissButton = {
            TextButton(enabled = !busy, onClick = onDismiss) { Text("انصراف", color = Muted) }
        }
    )
}
'''
activity.write_text(text, encoding="utf-8")

# Add the networking classes into the extracted Android package.
package_dir = root / "app/src/main/java/com/playhub/games"
(package_dir / "PlayHubApi.kt").write_text(network_source.read_text(encoding="utf-8"), encoding="utf-8")
(package_dir / "SecureTokenStore.kt").write_text(token_source.read_text(encoding="utf-8"), encoding="utf-8")

g = gradle.read_text(encoding="utf-8")
anchor = '    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.8.7")\n'
if anchor not in g:
    raise SystemExit("Gradle dependency anchor not found.")
g = g.replace(anchor, anchor + '    implementation("com.squareup.okhttp3:okhttp:4.12.0")\n    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")\n')
gradle.write_text(g, encoding="utf-8")

m = manifest.read_text(encoding="utf-8")
m = m.replace('<manifest xmlns:android="http://schemas.android.com/apk/res/android">', '<manifest xmlns:android="http://schemas.android.com/apk/res/android">\n    <uses-permission android:name="android.permission.INTERNET" />')
m = m.replace('android:allowBackup="true"', 'android:allowBackup="false"\n        android:usesCleartextTraffic="false"')
manifest.write_text(m, encoding="utf-8")

print("Networking patch applied to extracted Android source.")
