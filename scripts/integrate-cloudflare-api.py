#!/usr/bin/env python3
from pathlib import Path
import sys

project = Path(sys.argv[1])
manifest = project / "app/src/main/AndroidManifest.xml"
main = project / "app/src/main/java/com/playhub/games/MainActivity.kt"
api = project / "app/src/main/java/com/playhub/games/PlayHubApi.kt"

xml = manifest.read_text()
permission = '    <uses-permission android:name="android.permission.INTERNET" />'
if "android.permission.INTERNET" not in xml:
    xml = xml.replace('<manifest xmlns:android="http://schemas.android.com/apk/res/android">', '<manifest xmlns:android="http://schemas.android.com/apk/res/android">\n' + permission, 1)
manifest.write_text(xml)

kotlin = r'''package com.playhub.games

import android.content.Context
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

private object PlayHubApi {
    private const val BASE_URL = "https://playhub-api.seiedh51214.workers.dev"
    private const val PREFS = "playhub_api_session"
    private const val TOKEN = "access_token"

    private data class Reply(val code: Int, val json: JSONObject)

    private fun request(path: String, method: String = "GET", token: String? = null, body: JSONObject? = null): Reply {
        val connection = (URL(BASE_URL + path).openConnection() as HttpURLConnection)
        try {
            connection.requestMethod = method
            connection.connectTimeout = 12000
            connection.readTimeout = 12000
            connection.setRequestProperty("Accept", "application/json")
            if (body != null) {
                connection.doOutput = true
                connection.setRequestProperty("Content-Type", "application/json; charset=utf-8")
            }
            if (!token.isNullOrBlank()) connection.setRequestProperty("Authorization", "Bearer " + token)
            if (body != null) {
                connection.outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
            }
            val code = connection.responseCode
            val stream = if (code in 200..299) connection.inputStream else connection.errorStream
            val raw = stream?.bufferedReader(Charsets.UTF_8)?.use { it.readText() } ?: "{}"
            val json = try { JSONObject(raw) } catch (_: Exception) { JSONObject() }
            return Reply(code, json)
        } finally {
            connection.disconnect()
        }
    }

    suspend fun connect(context: Context): String = withContext(Dispatchers.IO) {
        val health = request("/health")
        check(health.code == 200 && health.json.optString("status") == "ok" &&
            health.json.optString("database") == "connected") {
            "سرور یا پایگاه داده در دسترس نیست."
        }

        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        var token = prefs.getString(TOKEN, null)
        var me = if (!token.isNullOrBlank()) request("/api/v1/me", token = token) else Reply(401, JSONObject())

        if (me.code == 401 || token.isNullOrBlank()) {
            val guest = request(
                "/api/v1/auth/guest",
                method = "POST",
                body = JSONObject().put("displayName", "PlayHub Guest")
            )
            check(guest.code == 201) { "ورود مهمان به API انجام نشد (HTTP ${guest.code})." }
            token = guest.json.optString("accessToken")
            check(token.isNotBlank()) { "توکن ورود از سرور دریافت نشد." }
            prefs.edit().putString(TOKEN, token).apply()
            me = request("/api/v1/me", token = token)
        }

        check(me.code == 200 && me.optUserId().isNotBlank()) { "اعتبار نشست PlayHub تأیید نشد." }
        val games = request("/api/v1/games")
        check(games.code == 200 && games.json.optJSONArray("games") != null) {
            "ارتباط برقرار شد، اما دریافت فهرست بازی‌ها ناموفق بود."
        }
        "متصل به API و پایگاه دادهٔ PlayHub"
    }

    private fun Reply.optUserId(): String = json.optJSONObject("user")?.optString("id").orEmpty()
}

@Composable
internal fun ApiConnectionBanner() {
    val context = LocalContext.current
    var message by remember { mutableStateOf("در حال اتصال امن به سرور…") }
    var connected by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) {
        try {
            message = PlayHubApi.connect(context)
            connected = true
        } catch (error: Exception) {
            message = "اتصال API برقرار نشد: " + (error.message ?: "خطای شبکه")
            connected = false
        }
    }
    Surface(
        modifier = Modifier.fillMaxWidth().padding(top = 8.dp, bottom = 4.dp),
        color = if (connected) MaterialTheme.colorScheme.primary.copy(alpha = 0.13f)
                else MaterialTheme.colorScheme.surfaceVariant,
        shape = MaterialTheme.shapes.medium
    ) {
        Text(
            text = message,
            modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp),
            color = MaterialTheme.colorScheme.onSurface,
            style = MaterialTheme.typography.bodySmall
        )
    }
}
'''
api.parent.mkdir(parents=True, exist_ok=True)
api.write_text(kotlin)

source = main.read_text()
needle = '                Header(onLogin = { showLogin = true })'
if 'ApiConnectionBanner()' not in source:
    if needle not in source:
        raise SystemExit("MainActivity insertion point not found")
    source = source.replace(needle, needle + '\n                ApiConnectionBanner()', 1)
main.write_text(source)
print("Cloudflare API client integrated; Android INTERNET permission added; minSdk untouched.")
