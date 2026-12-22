package com.playhub.games

import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import org.json.JSONObject
import java.io.IOException
import java.net.URLEncoder
import java.util.concurrent.TimeUnit

data class PlayHubUser(val id: String, val displayName: String, val provider: String = "guest", val username: String = "", val bio: String = "", val role: String = "user", val moderationStatus: String = "active")
data class PlayHubSession(val user: PlayHubUser, val expiresInSeconds: Long)
data class PlayHubBot(val id: String, val displayName: String, val accessToken: String)

class PlayHubApiException(val statusCode: Int, message: String) : IOException(message)

object PlayHubApi {
    private const val BASE_URL = "https://playhub-api.seiedh51214.workers.dev"
    private const val PROGRESSION_URL = "https://playhub-progression.seiedh51214.workers.dev"
    private const val API_PREFIX = "/api/v1"
    private val jsonMediaType = "application/json; charset=utf-8".toMediaType()

    // OkHttp's default TLS trust manager and hostname verification are intentionally retained.
    // No trust-all certificate manager, cleartext fallback, or API secret is embedded in the APK.
    private val client = OkHttpClient.Builder()
        .connectTimeout(20, TimeUnit.SECONDS)
        .readTimeout(45, TimeUnit.SECONDS)
        .writeTimeout(30, TimeUnit.SECONDS)
        .callTimeout(60, TimeUnit.SECONDS)
        .retryOnConnectionFailure(true)
        .pingInterval(25, TimeUnit.SECONDS)
        .build()

    suspend fun createGuest(context: Context, displayName: String): PlayHubSession {
        val safeName = displayName.trim().take(24).ifBlank { "Guest" }
        val payload = JSONObject().put("displayName", safeName)
        val result = execute(context, "$API_PREFIX/auth/guest", "POST", payload, authenticated = false)
        val userJson = result.getJSONObject("user")
        val token = result.getString("accessToken")
        require(token.length >= 32) { "سرور توکن نامعتبر برگرداند." }
        SecureTokenStore.save(context.applicationContext, token)
        return PlayHubSession(
            PlayHubUser(userJson.getString("id"), userJson.optString("displayName", safeName), "guest"),
            result.optLong("expiresIn", 0L)
        )
    }

    suspend fun me(context: Context): PlayHubUser {
        val result = execute(context, "$API_PREFIX/me", "GET", null, authenticated = true)
        val user = result.getJSONObject("user")
        return PlayHubUser(user.getString("id"), user.optString("displayName", "کاربر PlayHub"), user.optString("provider", "guest"), user.optString("username", ""), user.optString("bio", ""), user.optString("role", "user"), user.optString("moderationStatus", "active"))
    }

    suspend fun telegramBotUrl(context: Context): String {
        val result = execute(context, "$API_PREFIX/auth/telegram/info", "GET", null, authenticated = false)
        val url = result.getString("botUrl")
        val parsed = try { java.net.URI(url) }
            catch (_: Exception) { throw IOException("آدرس ربات تلگرام معتبر نیست.") }
        require(parsed.scheme == "https" && parsed.host == "t.me" && parsed.path.length > 1) {
            "سرور آدرس ربات تلگرام نامعتبر برگرداند."
        }
        return url
    }

    suspend fun requestTelegramCode(context: Context, phone: String): String {
        val normalized = phone
            .mapNotNull { it.digitToIntOrNull()?.let { digit -> ('0'.code + digit).toChar() } }
            .joinToString("")
        require(normalized.matches(Regex("09\\d{9}"))) { "شماره موبایل باید با 09 شروع شود و ۱۱ رقم باشد." }
        val payload = JSONObject().put("phone", normalized)
        val result = execute(context, "$API_PREFIX/auth/telegram/request", "POST", payload, authenticated = false)
        val url = result.getString("botUrl")
        val parsed = try { java.net.URI(url) }
            catch (_: Exception) { throw IOException("آدرس ورود ربات معتبر نیست.") }
        require(parsed.scheme == "https" && parsed.host == "t.me" && parsed.rawQuery?.contains("start=ph_") == true) {
            "سرور لینک ورود تلگرام نامعتبر برگرداند."
        }
        return url
    }

    suspend fun verifyTelegramCode(
        context: Context,
        code: String
    ): PlayHubSession {
        val safeCode = code.mapNotNull { it.digitToIntOrNull()?.let { digit -> ('0'.code + digit).toChar() } }.joinToString("").take(8)
        require(safeCode.matches(Regex("\\d{8}"))) { "کد ورود باید ۸ رقم باشد." }
        val payload = JSONObject().put("code", safeCode)
        val result = execute(context, "$API_PREFIX/auth/telegram/verify", "POST", payload, authenticated = false)
        val userJson = result.getJSONObject("user")
        require(userJson.optString("provider") == "telegram") { "حساب تلگرام تأیید نشد." }
        val token = result.getString("accessToken")
        require(token.length >= 32) { "سرور توکن نامعتبر برگرداند." }
        SecureTokenStore.save(context.applicationContext, token)
        return PlayHubSession(
            PlayHubUser(userJson.getString("id"), userJson.optString("displayName", "کاربر PlayHub"), "telegram", role = userJson.optString("role", "user"), moderationStatus = userJson.optString("moderationStatus", "active")),
            result.optLong("expiresIn", 0L)
        )
    }

    suspend fun addBot(context: Context, roomId: String, count: Int = 1): List<PlayHubBot> {
        require(roomId.matches(Regex("[a-fA-F0-9-]{36}"))) { "شناسه اتاق معتبر نیست." }
        val result = execute(context, "$API_PREFIX/rooms/$roomId/bot", "POST", JSONObject().put("count", count), true)
        val bots = result.optJSONArray("bots") ?: throw IOException("سرور رباتی برنگرداند.")
        return (0 until bots.length()).mapNotNull { i ->
            val item = bots.optJSONObject(i) ?: return@mapNotNull null
            val id = item.optString("id")
            val token = item.optString("accessToken")
            if (id.isBlank() || token.length < 32) null else PlayHubBot(id, item.optString("displayName", "ربات PlayHub"), token)
        }
    }

    suspend fun connectBotToRoom(context: Context, roomId: String, botToken: String, listener: WebSocketListener): WebSocket {
        require(botToken.length >= 32) { "توکن ربات معتبر نیست." }
        val result = execute(context, "$API_PREFIX/rooms/$roomId/ticket", "POST", JSONObject(), true, botToken)
        return openSocket(result.getString("websocketUrl"), listener)
    }

    private fun openSocket(socketUrl: String, listener: WebSocketListener): WebSocket {
        val parsed = try { java.net.URI(socketUrl) }
            catch (_: Exception) { throw IOException("آدرس WebSocket دریافتی معتبر نیست.") }
        require(parsed.scheme == "wss" && parsed.host == "playhub-api.seiedh51214.workers.dev") {
            "سرور آدرس WebSocket خارج از دامنه امن PlayHub برگرداند."
        }
        val httpsUrl = socketUrl.replaceFirst("wss://", "https://")
        return client.newWebSocket(Request.Builder().url(httpsUrl).build(), listener)
    }

    suspend fun createRoom(
        context: Context,
        gameType: String,
        maxPlayers: Int,
        visibility: String = "private"
    ): String {
        require(gameType == "uno" || gameType == "chess") { "نوع بازی معتبر نیست." }
        require(maxPlayers in (2..(if (gameType == "chess") 2 else 4))) { "تعداد بازیکنان معتبر نیست." }
        val payload = JSONObject()
            .put("gameType", gameType)
            .put("maxPlayers", maxPlayers)
            .put("visibility", if (visibility == "public") "public" else "private")
        return execute(context, "$API_PREFIX/rooms", "POST", payload, true)
            .getJSONObject("room").getString("id")
    }

    suspend fun joinRoom(context: Context, roomId: String) {
        require(roomId.matches(Regex("[a-fA-F0-9-]{36}"))) { "شناسه اتاق معتبر نیست." }
        execute(context, "$API_PREFIX/rooms/$roomId/join", "POST", JSONObject(), true)
    }

    suspend fun connectToRoom(
        context: Context,
        roomId: String,
        listener: WebSocketListener
    ): WebSocket {
        require(roomId.matches(Regex("[a-fA-F0-9-]{36}"))) { "شناسه اتاق معتبر نیست." }
        val result = execute(context, "$API_PREFIX/rooms/$roomId/ticket", "POST", JSONObject(), true)
        return openSocket(result.getString("websocketUrl"), listener)
    }

    suspend fun getNotifications(context: Context): JSONObject =
        execute(context, "$API_PREFIX/notifications", "GET", null, authenticated = true)

    suspend fun markNotificationRead(context: Context, notificationId: String): JSONObject =
        execute(context, "$API_PREFIX/notifications/read", "POST", JSONObject().put("notificationId", notificationId), authenticated = true)

    suspend fun submitSupportRequest(context: Context, subject: String, body: String): JSONObject =
        execute(context, "$API_PREFIX/support", "POST", JSONObject().put("subject", subject).put("body", body), authenticated = true)

    suspend fun getAdminOverview(context: Context): JSONObject =
        execute(context, "$API_PREFIX/admin/overview", "GET", null, authenticated = true)

    suspend fun searchAdminUsers(context: Context, query: String = ""): JSONObject {
        val encoded = URLEncoder.encode(query.trim(), "UTF-8")
        return execute(context, "$API_PREFIX/admin/users?q=$encoded&limit=40", "GET", null, authenticated = true)
    }

    suspend fun moderateAdminUser(context: Context, userId: String, status: String, reason: String): JSONObject =
        execute(context, "$API_PREFIX/admin/users/$userId/moderation", "PATCH",
            JSONObject().put("status", status).put("reason", reason), authenticated = true)

    suspend fun revokeAdminUserSessions(context: Context, userId: String): JSONObject =
        execute(context, "$API_PREFIX/admin/users/$userId/sessions", "DELETE", JSONObject(), authenticated = true)

    suspend fun sendAdminNotification(context: Context, title: String, body: String, recipientUserId: String? = null): JSONObject {
        val payload = JSONObject().put("title", title).put("body", body)
        if (!recipientUserId.isNullOrBlank()) payload.put("recipientUserId", recipientUserId)
        return execute(context, "$API_PREFIX/admin/notifications", "POST", payload, authenticated = true)
    }

    suspend fun getProgression(context: Context): JSONObject =
        progressionRequest(context, "/api/progression", "GET", null)

    suspend fun getLeaderboard(context: Context): JSONObject =
        progressionRequest(context, "/api/leaderboard", "GET", null)

    suspend fun claimGameRewards(context: Context, roomId: String): JSONObject {
        require(roomId.matches(Regex("[a-fA-F0-9-]{36}"))) { "شناسه اتاق معتبر نیست." }
        return progressionRequest(context, "/api/claim", "POST", JSONObject().put("roomId", roomId))
    }

    private suspend fun progressionRequest(context: Context, path: String, method: String, payload: JSONObject?): JSONObject = withContext(Dispatchers.IO) {
        val token = SecureTokenStore.read(context.applicationContext)
            ?: throw IOException("برای دریافت امتیازها ابتدا وارد حساب شو.")
        val builder = Request.Builder().url(PROGRESSION_URL + path)
            .header("Accept", "application/json").header("Authorization", "Bearer " + token)
        if (method == "POST") builder.post((payload ?: JSONObject()).toString().toRequestBody(jsonMediaType)) else builder.get()
        client.newCall(builder.build()).execute().use { response ->
            val raw = response.body?.string().orEmpty()
            val json = try { JSONObject(raw.ifBlank { "{}" }) } catch (_: Exception) { JSONObject().put("error", "پاسخ سامانه امتیازها قابل خواندن نیست.") }
            if (!response.isSuccessful) throw PlayHubApiException(response.code, json.optString("error", "دریافت امتیازها ناموفق بود."))
            json
        }
    }

    fun clearSession(context: Context) {
        SecureTokenStore.clear(context.applicationContext)
    }

    private suspend fun execute(
        context: Context,
        path: String,
        method: String,
        payload: JSONObject?,
        authenticated: Boolean,
        authToken: String? = null
    ): JSONObject = withContext(Dispatchers.IO) {
        val builder = Request.Builder()
            .url(BASE_URL + path)
            .header("Accept", "application/json")
        if (authenticated) {
            val token = authToken ?: SecureTokenStore.read(context.applicationContext)
                ?: throw IOException("نشست فعالی وجود ندارد؛ دوباره وارد شو.")
            builder.header("Authorization", "Bearer $token")
        }
        val body = payload?.toString()?.toRequestBody(jsonMediaType)
        when (method) {
            "POST" -> builder.post(body ?: ByteArray(0).toRequestBody(null))
            "GET" -> builder.get()
            "PATCH" -> builder.patch(body ?: ByteArray(0).toRequestBody(jsonMediaType))
            "DELETE" -> builder.delete(body ?: ByteArray(0).toRequestBody(jsonMediaType))
            else -> throw IllegalArgumentException("HTTP method is not supported")
        }
        client.newCall(builder.build()).execute().use { response ->
            val raw = response.body?.string().orEmpty()
            val json = try { JSONObject(raw.ifBlank { "{}" }) }
            catch (_: Exception) { JSONObject().put("error", "پاسخ سرور قابل خواندن نیست.") }
            if (!response.isSuccessful) {
                if (response.code == 401) SecureTokenStore.clear(context.applicationContext)
                throw PlayHubApiException(response.code, json.optString("error", "ارتباط با سرور ناموفق بود."))
            }
            json
        }
    }
}
