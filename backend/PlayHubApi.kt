package com.playhub.games

import android.content.Context
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

private object PlayHubApi {
    private const val BASE = "https://playhub-api.seiedh51214.workers.dev"

    private fun request(path: String, method: String = "GET", token: String? = null, body: JSONObject? = null): JSONObject {
        val c = (URL(BASE + path).openConnection() as HttpURLConnection)
        try {
            c.requestMethod = method
            c.connectTimeout = 12000
            c.readTimeout = 12000
            c.setRequestProperty("Accept", "application/json")
            if (token != null) c.setRequestProperty("Authorization", "Bearer $token")
            if (body != null) {
                c.doOutput = true
                c.setRequestProperty("Content-Type", "application/json; charset=utf-8")
                c.outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
            }
            val code = c.responseCode
            val stream = if (code in 200..299) c.inputStream else c.errorStream
            val text = stream?.bufferedReader(Charsets.UTF_8)?.use { it.readText() } ?: "{}"
            val json = JSONObject(text)
            if (code !in 200..299) throw IllegalStateException(json.optString("error", "HTTP $code"))
            return json
        } finally { c.disconnect() }
    }

    fun connect(context: Context): String {
        val health = request("/health")
        if (health.optString("status") != "ok" || health.optString("database") != "connected") {
            throw IllegalStateException("سرور یا پایگاه داده آماده نیست")
        }
        val prefs = context.getSharedPreferences("playhub_api", Context.MODE_PRIVATE)
        var token = prefs.getString("access_token", null)
        var valid = false
        if (!token.isNullOrBlank()) {
            try { request("/api/v1/me", token = token); valid = true } catch (_: Exception) { valid = false }
        }
        if (!valid) {
            val guest = request("/api/v1/auth/guest", "POST", body = JSONObject().put("displayName", "PlayHub Android"))
            token = guest.optString("accessToken")
            if (token.isNullOrBlank()) throw IllegalStateException("توکن ورود مهمان دریافت نشد")
            prefs.edit().putString("access_token", token).apply()
            request("/api/v1/me", token = token)
        }
        return "متصل به Cloudflare و D1 · ورود مهمان فعال"
    }
}

@Composable
fun ApiConnectionCard() {
    val context = LocalContext.current
    var status by remember { mutableStateOf("در حال اتصال به API و پایگاه داده…") }
    var ok by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) {
        try {
            val result = withContext(Dispatchers.IO) { PlayHubApi.connect(context.applicationContext) }
            status = result
            ok = true
        } catch (e: Exception) {
            status = "اتصال برقرار نشد: " + (e.message ?: "خطای شبکه")
            ok = false
        }
    }
    Card(
        modifier = Modifier.fillMaxWidth().padding(horizontal = 18.dp, vertical = 8.dp),
        colors = CardDefaults.cardColors(containerColor = Color(0xFF202821)),
        shape = RoundedCornerShape(14.dp)
    ) {
        Column(Modifier.padding(14.dp)) {
            Text("وضعیت اتصال PlayHub", color = Color(0xFFC9F269), style = MaterialTheme.typography.titleSmall)
            Spacer(Modifier.height(5.dp))
            Text(status, color = if (ok) Color(0xFFC9F269) else Color(0xFFF3F2E9), style = MaterialTheme.typography.bodySmall)
        }
    }
}
