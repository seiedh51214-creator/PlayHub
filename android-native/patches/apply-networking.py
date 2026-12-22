from pathlib import Path
import re

root = Path("extracted/PlayHub-Native-Android")
activity = root / "app/src/main/java/com/playhub/games/MainActivity.kt"
gradle = root / "app/build.gradle.kts"
manifest = root / "app/src/main/AndroidManifest.xml"
network_source = Path("android-native/PlayHubApi.kt")
token_source = Path("android-native/SecureTokenStore.kt")

text = activity.read_text(encoding="utf-8")

# Always request an authoritative room snapshot after opening or reconnecting a WebSocket.
new_open = """                override fun onOpen(webSocket: WebSocket, response: okhttp3.Response) {
                    webSocket.send(JSONObject().put("type", "sync").toString())
                    mainHandler.post {
                        if (activeRoomId == id) {
                            roomStatus = "اتصال زنده برقرار شد؛ در حال دریافت وضعیت بازی..."
                        }
                    }
                }"""
text, open_count = re.subn(
    r"                override fun onOpen\\(webSocket: WebSocket, response: okhttp3.Response\\) \\{.*?\\n                \\}",
    lambda _: new_open,
    text,
    count=1,
    flags=re.S,
)
if open_count != 1:
    raise SystemExit("WebSocket onOpen method not found in Android source.")
old_guard = "                        if (activeRoomId != id || socket !== webSocket) return@post"
if old_guard not in text:
    raise SystemExit("WebSocket message guard not found in Android source.")
text = text.replace(old_guard, "                        if (activeRoomId != id || (socket != null && socket !== webSocket)) return@post")
old_failure = "                        if (socket === webSocket && activeRoomId == id) {"
if text.count(old_failure) < 2:
    raise SystemExit("WebSocket failure/close guards not found.")
text = text.replace(old_failure, "                        if (activeRoomId == id && (socket == null || socket === webSocket)) {")

text = text.replace(old_open, new_open)
old_guard = "                        if (activeRoomId != id || socket !== webSocket) return@post"
if old_guard not in text:
    raise SystemExit("WebSocket message guard not found in Android source.")
text = text.replace(old_guard, "                        if (activeRoomId != id || (socket != null && socket !== webSocket)) return@post")
old_failure = "                        if (socket === webSocket && activeRoomId == id) {"
if text.count(old_failure) < 2:
    raise SystemExit("WebSocket failure/close guards not found.")
text = text.replace(old_failure, "                        if (activeRoomId == id && (socket == null || socket === webSocket)) {")
text = text.replace(
    "import android.os.Bundle\n",
    "import android.os.Bundle\n"
    "import androidx.compose.ui.platform.LocalContext\n"
    "import androidx.compose.ui.platform.LocalUriHandler\n"
    "import androidx.compose.foundation.text.KeyboardOptions\n"
    "import androidx.compose.ui.text.input.KeyboardType\n"
    "import kotlinx.coroutines.launch\n"
)

text = text.replace(
    "    var showLogin by remember { mutableStateOf(false) }\n",
    """    var showLogin by remember { mutableStateOf(false) }
    val appContext = LocalContext.current
    var currentUser by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(Unit) {
        try {
            val user = PlayHubApi.me(appContext)
            if (user.provider == "telegram") currentUser = user.displayName
            else PlayHubApi.clearSession(appContext)
        } catch (_: Exception) {
            PlayHubApi.clearSession(appContext)
        }
    }
"""
)

text = text.replace(
    "                Header(onLogin = { showLogin = true })",
    "                Header(onLogin = { showLogin = true }, loggedInName = currentUser)"
)

old_dialog = """            if (showLogin) AlertDialog(
                onDismissRequest = { showLogin = false },
                containerColor = Panel,
                title = { Text("ورود با گوگل", color = Paper) },
                text = { Text("اتصال ورود گوگل برای نسخه Native باید با تنظیمات OAuth اندروید تکمیل شود. در این نسخه هنوز ورود واقعی فعال نشده است.", color = Muted) },
                confirmButton = { TextButton(onClick = { showLogin = false }) { Text("متوجه شدم", color = Lime) } }
            )"""
new_dialog = """            if (showLogin) TelegramLoginDialog(
                onDismiss = { showLogin = false },
                onLoggedIn = { name -> currentUser = name; showLogin = false }
            )"""
if old_dialog not in text:
    raise SystemExit("Login dialog anchor not found; refusing to patch a different UI.")
text = text.replace(old_dialog, new_dialog)

text = text.replace(
    "private fun Header(onLogin: () -> Unit) {",
    "private fun Header(onLogin: () -> Unit, loggedInName: String?) {"
)
text = text.replace(
    '            Text("ورود با گوگل", fontSize = 11.sp, fontWeight = FontWeight.Bold)',
    '            Text(loggedInName ?: "ورود با تلگرام", fontSize = 11.sp, fontWeight = FontWeight.Bold)'
)

if "private fun TelegramLoginDialog(" not in text:
    text += '''

@Composable
private fun TelegramLoginDialog(onDismiss: () -> Unit, onLoggedIn: (String) -> Unit) {
    val context = LocalContext.current
    val uriHandler = LocalUriHandler.current
    val scope = rememberCoroutineScope()
    var phone by remember { mutableStateOf("") }
    var code by remember { mutableStateOf("") }
    var botUrl by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }

    AlertDialog(
        onDismissRequest = { if (!busy) onDismiss() },
        containerColor = Panel,
        title = { Text("ورود با تلگرام به PlayHub", color = Paper) },
        text = {
            Column {
                Text(
                    "۱. شماره موبایل ایران را وارد کن.\\n۲. وارد ربات PlayHub شو و شماره خودت را تأیید کن.\\n۳. کد ۸ رقمی را اینجا وارد کن.",
                    color = Muted,
                    fontSize = 12.sp,
                    lineHeight = 19.sp
                )
                Spacer(Modifier.height(10.dp))
                OutlinedTextField(
                    value = phone,
                    onValueChange = { raw -> phone = raw.mapNotNull { it.digitToIntOrNull()?.let { digit -> ('0'.code + digit).toChar() } }.joinToString("").take(11); error = null },
                    singleLine = true,
                    label = { Text("شماره موبایل ایران") },
                    placeholder = { Text("09940946359") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone)
                )
                TextButton(
                    enabled = !busy && phone.length == 11,
                    onClick = {
                        busy = true
                        error = null
                        scope.launch {
                            try {
                                botUrl = PlayHubApi.requestTelegramCode(context, phone)
                                uriHandler.openUri(botUrl)
                            } catch (e: Exception) {
                                error = e.message ?: "ساخت درخواست ورود ناموفق بود."
                            } finally {
                                busy = false
                            }
                        }
                    }
                ) { Text(if (busy) "در حال ثبت درخواست..." else "دریافت کد و ورود به ربات", color = Lime) }
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(
                    value = code,
                    onValueChange = { raw -> code = raw.mapNotNull { it.digitToIntOrNull()?.let { digit -> ('0'.code + digit).toChar() } }.joinToString("").take(8); error = null },
                    singleLine = true,
                    label = { Text("کد ۸ رقمی") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number)
                )
                if (error != null) {
                    Spacer(Modifier.height(8.dp))
                    Text(error!!, color = Coral, fontSize = 12.sp)
                }
            }
        },
        confirmButton = {
            TextButton(
                enabled = !busy && code.length == 8,
                onClick = {
                    busy = true
                    error = null
                    scope.launch {
                        try {
                            val session = PlayHubApi.verifyTelegramCode(context, code)
                            onLoggedIn(session.user.displayName)
                        } catch (e: Exception) {
                            error = e.message ?: "کد ورود تأیید نشد."
                        } finally {
                            busy = false
                        }
                    }
                }
            ) { Text(if (busy) "در حال بررسی..." else "ورود با کد", color = Lime) }
        },
        dismissButton = {
            TextButton(enabled = !busy, onClick = onDismiss) { Text("انصراف", color = Muted) }
        }
    )
}
'''
activity.write_text(text, encoding="utf-8")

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
m = m.replace(
    '<manifest xmlns:android="http://schemas.android.com/apk/res/android">',
    '<manifest xmlns:android="http://schemas.android.com/apk/res/android">\n    <uses-permission android:name="android.permission.INTERNET" />'
)
m = m.replace(
    'android:allowBackup="true"',
    'android:allowBackup="false"\n        android:usesCleartextTraffic="false"'
)
manifest.write_text(m, encoding="utf-8")

print("Telegram login and secure networking patch applied.")
