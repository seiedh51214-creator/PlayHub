package com.playhub.games

import android.os.Bundle
import android.net.Uri
import android.graphics.BitmapFactory
import java.io.File
import java.io.FileOutputStream
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import android.os.Handler
import android.os.Looper
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountCircle
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.EmojiEvents
import androidx.compose.material.icons.filled.Gamepad
import androidx.compose.material.icons.filled.Groups
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Send
import androidx.compose.material.icons.filled.Wifi
import androidx.compose.material.icons.filled.WifiOff
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import coil.request.ImageRequest
import kotlinx.coroutines.launch
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.withTimeout
import kotlinx.coroutines.delay
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID

private val Night = Color(0xFF0A1020)
private val Panel = Color(0xFF141E32)
private val PanelSoft = Color(0xFF1D2A43)
private val TextMain = Color(0xFFF4F6FC)
private val TextMuted = Color(0xFFA8B2C7)
private val Violet = Color(0xFF9B8CFF)
private val Teal = Color(0xFF5AD6C8)
private val Amber = Color(0xFFFFBD75)
private val Line = Color(0xFF2C3952)

private const val CHESS_IMAGE = "https://images.pexels.com/photos/20992933/pexels-photo-20992933.jpeg?cs=srgb&dl=pexels-amadeo-20992933.jpg&fm=jpg"
private const val UNO_IMAGE = "https://images.pexels.com/photos/9068986/pexels-photo-9068986.jpeg?cs=srgb&dl=pexels-yankrukov-9068986.jpg&fm=jpg"

private enum class AppPage { HOME, GAMES, ROOMS, PROFILE, ADMIN, ROOM }
private data class GameInfo(val type: String, val title: String, val subtitle: String, val players: String, val image: String, val accent: Color)
private data class RoomLine(val user: String, val text: String, val mine: Boolean)

private val defaultGames = listOf(
    GameInfo("chess", "شطرنج آنلاین", "بازی فکری و رقابتی", "۲ بازیکن", CHESS_IMAGE, Teal),
    GameInfo("uno", "اونو", "بازی کارتی گروهی", "۲ تا ۴ بازیکن", UNO_IMAGE, Amber)
)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent { PlayHubTheme { PlayHubApp() } }
    }
}

@Composable
private fun PlayHubTheme(content: @Composable () -> Unit) {
    val scheme = darkColorScheme(
        primary = Violet, secondary = Teal, tertiary = Amber,
        background = Night, surface = Panel, surfaceVariant = PanelSoft,
        onPrimary = Night, onSecondary = Night, onBackground = TextMain,
        onSurface = TextMain, onSurfaceVariant = TextMuted, outline = Line
    )
    MaterialTheme(colorScheme = scheme) {
        CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) { content() }
    }
}

@Composable
private fun PlayHubApp() {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val uriHandler = LocalUriHandler.current
    val clipboard = LocalClipboardManager.current
    val snackbar = remember { SnackbarHostState() }
    var snackbarMessage by remember { mutableStateOf<String?>(null) }
    val mainHandler = remember { Handler(Looper.getMainLooper()) }

    var page by remember { mutableStateOf(AppPage.HOME) }
    var previousPage by remember { mutableStateOf(AppPage.HOME) }
    var currentUser by remember { mutableStateOf<PlayHubUser?>(null) }
    var serverOnline by remember { mutableStateOf(false) }
    var serverStatus by remember { mutableStateOf("در حال بررسی سرور") }
    var games by remember { mutableStateOf(defaultGames) }
    var rooms by remember { mutableStateOf<List<JSONObject>>(emptyList()) }
    var isBusy by remember { mutableStateOf(false) }

    var showLogin by remember { mutableStateOf(false) }
    var showProfile by remember { mutableStateOf(false) }
    var loginPhone by remember { mutableStateOf("") }
    var loginCode by remember { mutableStateOf("") }
    var loginStatus by remember { mutableStateOf("برای ورود، شماره موبایل را وارد کن.") }
    var loginBusy by remember { mutableStateOf(false) }

    var roomIdInput by remember { mutableStateOf("") }
    var manualGameType by remember { mutableStateOf("chess") }
    var roomVisibility by remember { mutableStateOf("public") }
    var activeRoomId by remember { mutableStateOf<String?>(null) }
    var activeGameType by remember { mutableStateOf("chess") }
    var socket by remember { mutableStateOf<WebSocket?>(null) }
    var botSockets by remember { mutableStateOf<List<WebSocket>>(emptyList()) }
    var roomStatus by remember { mutableStateOf("در انتظار اتصال") }
    var roomMessages by remember { mutableStateOf<List<RoomLine>>(emptyList()) }
    var roomChatText by remember { mutableStateOf("") }
    var gameState by remember { mutableStateOf<JSONObject?>(null) }
    var selectedChessSquare by remember { mutableStateOf<String?>(null) }
    var lastGameSeq by remember { mutableIntStateOf(-1) }
    var roomRecoveryAttempted by remember { mutableStateOf(false) }
    var rewardClaimedRoom by remember { mutableStateOf<String?>(null) }

    fun notify(message: String) {
        snackbarMessage = message
    }

    LaunchedEffect(snackbarMessage) {
        val message = snackbarMessage ?: return@LaunchedEffect
        snackbar.showSnackbar(message)
        if (snackbarMessage == message) snackbarMessage = null
    }

    suspend fun refreshRooms() {
        if (currentUser == null) return
        try {
            val result = PlayHubApi.listRooms(context)
            val array = result.optJSONArray("rooms") ?: JSONArray()
            rooms = (0 until array.length()).mapNotNull { array.optJSONObject(it) }
                .filter { room -> room.optInt("player_count") < room.optInt("max_players") }
        } catch (e: Exception) {
            notify(e.message ?: "دریافت اتاق‌ها ناموفق بود.")
        }
    }

    suspend fun connectRoom(id: String, gameType: String, joinFirst: Boolean, preserveBots: Boolean = false) {
        if (currentUser == null) {
            showLogin = true
            return
        }
        isBusy = true
        try {
            if (joinFirst) PlayHubApi.joinRoom(context, id)
            socket?.close(1000, "replace_room")
            if (!preserveBots) {
                botSockets.forEach { it.close(1000, "replace_room") }
                botSockets = emptyList()
            }
            socket = null
            if (activeRoomId != id) roomRecoveryAttempted = false
            activeRoomId = id
            activeGameType = if (gameType == "uno") "uno" else "chess"
            gameState = null
            roomMessages = emptyList()
            selectedChessSquare = null
            lastGameSeq = -1
            roomStatus = "در حال اتصال به اتاق بازی..."
            previousPage = page
            page = AppPage.ROOM

            val listener = object : WebSocketListener() {
                override fun onOpen(webSocket: WebSocket, response: okhttp3.Response) {
                    // Request an authoritative snapshot after every connection/reconnection.
                    // This avoids relying on the first server push arriving after socket assignment.
                    webSocket.send(JSONObject().put("type", "sync").toString())
                    mainHandler.post {
                        if (activeRoomId == id) {
                            roomStatus = "اتصال زنده برقرار شد؛ در حال دریافت وضعیت بازی..."
                        }
                    }
                }
                override fun onMessage(webSocket: WebSocket, text: String) {
                    val data = try { JSONObject(text) } catch (_: Exception) { return }
                    val type = data.optString("type")
                    mainHandler.post {
                        if (activeRoomId != id || (socket != null && socket !== webSocket)) return@post
                        when (type) {
                            "connected" -> roomStatus = "اتصال زنده برقرار شد"
                            "waiting" -> roomStatus = "در انتظار بازیکن (" + data.optInt("players") + "/" + data.optInt("required") + ")"
                            "presence" -> roomStatus = "بازیکنان آنلاین: " + data.optInt("online")
                            "game_state" -> {
                                val seq = data.optInt("seq", -1)
                                if (seq != lastGameSeq) selectedChessSquare = null
                                lastGameSeq = seq
                                gameState = data
                                roomStatus = "بازی در حال اجرا"
                            }
                            "chat_message", "reaction" -> {
                                val body = data.optString("text").ifBlank { data.optString("emoji") }
                                roomMessages = (roomMessages + RoomLine(
                                    data.optString("displayName", "بازیکن"),
                                    body,
                                    data.optString("userId") == currentUser?.id
                                )).takeLast(100)
                            }
                            "error" -> roomStatus = "خطا: " + data.optString("error", "حرکت پذیرفته نشد")
                            "action_ack" -> Unit
                        }
                    }
                }
                override fun onFailure(webSocket: WebSocket, t: Throwable, response: okhttp3.Response?) {
                    mainHandler.post {
                        if (activeRoomId == id && (socket == null || socket === webSocket)) {
                            roomStatus = "خطای اتصال: " + (t.message ?: "شبکه در دسترس نیست")
                            socket = null
                            if (!roomRecoveryAttempted && currentUser != null) {
                                roomRecoveryAttempted = true
                                roomStatus = "ارتباط قطع شد؛ تلاش مجدد برای اتصال..."
                                scope.launch {
                                    delay(1200)
                                    if (activeRoomId == id && socket == null && currentUser != null) {
                                        connectRoom(id, gameType, false, preserveBots = botSockets.isNotEmpty())
                                    }
                                }
                            }
                        }
                    }
                }
                override fun onClosed(webSocket: WebSocket, code: Int, reason: String) {
                    mainHandler.post {
                        if (activeRoomId == id && (socket == null || socket === webSocket)) {
                            socket = null
                            if (!roomRecoveryAttempted && currentUser != null) {
                                roomRecoveryAttempted = true
                                roomStatus = "اتصال بسته شد؛ تلاش مجدد برای اتصال..."
                                scope.launch {
                                    delay(1200)
                                    if (activeRoomId == id && socket == null && currentUser != null) {
                                        connectRoom(id, gameType, false, preserveBots = botSockets.isNotEmpty())
                                    }
                                }
                            } else {
                                roomStatus = "اتصال بسته شد"
                            }
                        }
                    }
                }
            }
            socket = PlayHubApi.connectToRoom(context, id, listener)
        } catch (e: Exception) {
            roomStatus = e.message ?: "اتصال به اتاق ناموفق بود."
            notify(roomStatus)
            page = AppPage.ROOMS
        } finally {
            isBusy = false
        }
    }

    fun sendSocket(payload: JSONObject) {
        val active = socket
        if (active == null || !active.send(payload.toString())) notify("اتصال زنده برقرار نیست.")
    }

    fun sendGameAction(action: JSONObject) {
        sendSocket(JSONObject().put("type", "action").put("actionId", UUID.randomUUID().toString()).put("action", action))
    }

    fun leaveRoom() {
        socket?.close(1000, "user_left")
        botSockets.forEach { it.close(1000, "user_left") }
        botSockets = emptyList()
        socket = null
        activeRoomId = null
        gameState = null
        roomMessages = emptyList()
        selectedChessSquare = null
        roomStatus = "از اتاق خارج شدی"
        page = AppPage.ROOMS
    }

    fun createRoom(gameType: String, visibility: String, withBot: Boolean = false) {
        if (currentUser == null) { showLogin = true; return }
        if (isBusy) return
        scope.launch {
            isBusy = true
            try {
                val maxPlayers = if (gameType == "chess") 2 else 4
                val id = PlayHubApi.createRoom(context, gameType, maxPlayers, if (withBot) "private" else visibility)
                val bots = if (withBot) PlayHubApi.addBot(context, id, 1) else emptyList()
                bots.forEach { bot ->
                    var connected = false
                    var lastBotError: Exception? = null
                    for (attempt in 0 until 3) {
                        val botReady = CompletableDeferred<Unit>()
                        var lastBotSeq = -1
                        val botListener = object : WebSocketListener() {
                            override fun onOpen(webSocket: WebSocket, response: okhttp3.Response) {
                                botReady.complete(Unit)
                            }
                            override fun onMessage(webSocket: WebSocket, text: String) {
                                val data = try { JSONObject(text) } catch (_: Exception) { return }
                                if (data.optString("type") != "game_state" ||
                                    data.optString("currentPlayer") != bot.id ||
                                    data.optInt("seq", -1) <= lastBotSeq) return
                                lastBotSeq = data.optInt("seq", -1)
                                val action = playHubBotAction(data) ?: return
                                webSocket.send(JSONObject()
                                    .put("type", "action")
                                    .put("actionId", UUID.randomUUID().toString())
                                    .put("action", action).toString())
                            }
                            override fun onFailure(webSocket: WebSocket, t: Throwable, response: okhttp3.Response?) {
                                botReady.completeExceptionally(t)
                                mainHandler.post { notify("اتصال ربات قطع شد: " + (t.message ?: "خطای شبکه")) }
                            }
                            override fun onClosed(webSocket: WebSocket, code: Int, reason: String) {
                                if (!botReady.isCompleted) botReady.completeExceptionally(IllegalStateException("اتصال ربات بسته شد"))
                            }
                        }
                        var candidate: WebSocket? = null
                        try {
                            candidate = PlayHubApi.connectBotToRoom(context, id, bot.accessToken, botListener)
                            candidate?.let { botSockets = botSockets + it }
                            withTimeout(12000) { botReady.await() }
                            connected = true
                            break
                        } catch (e: Exception) {
                            lastBotError = e
                            candidate?.close(1000, "bot_connection_retry")
                            if (candidate != null) botSockets = botSockets.filterNot { it === candidate }
                            if (attempt < 2) delay(600L * (attempt + 1))
                        }
                    }
                    if (!connected) throw lastBotError ?: IllegalStateException("اتصال ربات برقرار نشد.")
                }
                // Bot socket is online before the human joins; this starts the match
                // immediately instead of creating a one-player waiting room.
                connectRoom(id, gameType, false, preserveBots = withBot)
                refreshRooms()
            } catch (e: Exception) {
                botSockets.forEach { try { it.close(1000, "room_setup_failed") } catch (_: Exception) {} }
                botSockets = emptyList()
                socket?.close(1000, "room_setup_failed")
                socket = null
                notify(e.message ?: "ساخت اتاق ناموفق بود.")
            } finally { isBusy = false }
        }
    }

    fun joinRoom(id: String, gameType: String) {
        if (currentUser == null) { showLogin = true; return }
        if (isBusy) return
        scope.launch { connectRoom(id.trim(), gameType, true) }
    }

    LaunchedEffect(Unit) {
        try {
            val health = PlayHubApi.health(context)
            serverOnline = health.optString("status", "ok") == "ok"
            serverStatus = if (serverOnline) "سرور آنلاین است" else "سرور پاسخ نامعتبر داد"
        } catch (_: Exception) {
            serverOnline = false
            serverStatus = "ارتباط با سرور برقرار نشد"
        }
        try {
            val catalog = PlayHubApi.games(context)
            val list = catalog.optJSONArray("games")
            if (list != null && list.length() > 0) {
                val available = (0 until list.length()).mapNotNull { i ->
                    val item = list.optJSONObject(i) ?: return@mapNotNull null
                    item.optString("gameType").ifBlank {
                        item.optString("game_type").ifBlank { item.optString("type").ifBlank { item.optString("id") } }
                    }
                }.toSet()
                val filtered = defaultGames.filter { it.type in available }
                if (filtered.isNotEmpty()) games = filtered
            }
        } catch (_: Exception) {
            // Keep only the two game engines currently supported by the backend.
        }
        val appPrefs = context.getSharedPreferences("playhub_app_state", android.content.Context.MODE_PRIVATE)
        val authSchema = "2026.12.22.1"
        if (appPrefs.getString("auth_schema_version", null) != authSchema) {
            PlayHubApi.clearSession(context)
            appPrefs.edit().putString("auth_schema_version", authSchema).apply()
        }
        try {
            val user = PlayHubApi.me(context)
            if (user.provider == "telegram") currentUser = user else PlayHubApi.clearSession(context)
        } catch (_: Exception) {
            // Browsing remains available during temporary network failures.
        }
    }

    LaunchedEffect(page, currentUser) {
        if (page == AppPage.ROOMS && currentUser != null) {
            while (true) {
                refreshRooms()
                delay(4_000)
            }
        }
    }

    LaunchedEffect(activeRoomId, gameState?.optBoolean("finished"), currentUser) {
        val id = activeRoomId
        val finished = gameState?.optBoolean("finished") == true
        if (id != null && finished && currentUser != null && rewardClaimedRoom != id) {
            rewardClaimedRoom = id
            try {
                delay(350)
                var result: JSONObject? = null
                var claimError: Exception? = null
                for (attempt in 0 until 12) {
                    try {
                        result = PlayHubApi.claimGameRewards(context, id)
                        claimError = null
                        break
                    } catch (e: Exception) {
                        claimError = e
                        val retryable = e is PlayHubApiException &&
                            e.statusCode == 409 &&
                            (e.message == "game_not_finished" || e.message == "game_result_pending")
                        if (!retryable || attempt == 11) throw e
                        delay(250L + attempt * 180L)
                    }
                }
                val finalResult = result ?: throw (claimError ?: IllegalStateException("ثبت نتیجه بازی ناموفق بود."))
                val award = finalResult.optJSONObject("award")
                if (award?.optBoolean("eligible") == true) {
                    val progress = finalResult.optJSONObject("progress")
                    notify("بازی ثبت شد؛ امتیاز تجربه فعلی: " + (progress?.optInt("xp") ?: 0))
                } else {
                    notify("بازی با ربات بود؛ امتیاز رقابتی به آن تعلق نمی‌گیرد.")
                }
            } catch (e: Exception) {
                rewardClaimedRoom = null
                notify(e.message ?: "ثبت امتیاز بازی ناموفق بود.")
            }
        }
    }



    BackHandler(enabled = page == AppPage.ROOM || page == AppPage.ADMIN || showLogin || showProfile) {
        when {
            showLogin -> showLogin = false
            showProfile -> showProfile = false
            page == AppPage.ROOM -> page = previousPage
            page == AppPage.ADMIN -> page = AppPage.PROFILE
        }
    }

    Scaffold(
        containerColor = Night,
        snackbarHost = { SnackbarHost(snackbar) },
        bottomBar = {
            if (page != AppPage.ROOM) {
                NavigationBar(containerColor = Panel, contentColor = TextMain) {
                    NavigationBarItem(page == AppPage.HOME, { page = AppPage.HOME }, icon = { Icon(Icons.Default.Home, null) }, label = { Text("خانه") })
                    NavigationBarItem(page == AppPage.GAMES, { page = AppPage.GAMES }, icon = { Icon(Icons.Default.Gamepad, null) }, label = { Text("بازی‌ها") })
                    NavigationBarItem(page == AppPage.ROOMS, { page = AppPage.ROOMS }, icon = { Icon(Icons.Default.Groups, null) }, label = { Text("اتاق‌ها") })
                    NavigationBarItem(page == AppPage.PROFILE, { page = AppPage.PROFILE }, icon = { Icon(Icons.Default.Person, null) }, label = { Text("پروفایل") })
                    if (currentUser?.role == "admin") NavigationBarItem(page == AppPage.ADMIN, { page = AppPage.ADMIN }, icon = { Text("⚙") }, label = { Text("مدیریت") })
                }
            }
        }
    ) { padding ->
        Column(Modifier.fillMaxSize().padding(padding)) {
            if (page != AppPage.ROOM) AppHeader(currentUser, serverOnline, serverStatus, { showLogin = true }, { page = AppPage.PROFILE })
            when (page) {
                AppPage.HOME -> HomeScreen(
                    currentUser, games, activeRoomId, isBusy,
                    onGame = { createRoom(it, "public") },
                    onPrivate = { createRoom(it, "private") },
                    onBot = { createRoom(it, "public", true) },
                    onResume = {
                        val id = activeRoomId
                        if (id != null) {
                            if (socket != null) page = AppPage.ROOM
                            else scope.launch { connectRoom(id, activeGameType, false) }
                        }
                    },
                    onRooms = { page = AppPage.ROOMS }
                )
                AppPage.GAMES -> GamesScreen(games, isBusy, { createRoom(it, "public") }, { createRoom(it, "private") }, { createRoom(it, "public", true) })
                AppPage.ROOMS -> RoomsScreen(
                    rooms, roomIdInput, { roomIdInput = it }, manualGameType, { manualGameType = it },
                    isBusy, activeRoomId, { scope.launch { refreshRooms() } },
                    { joinRoom(roomIdInput, manualGameType) },
                    { room ->
                        val type = room.optString("game_type", room.optString("gameType", "chess"))
                        joinRoom(room.optString("id"), type)
                    },
                    { type -> createRoom(type, roomVisibility) },
                    roomVisibility, { roomVisibility = it },
                    {
                        val id = activeRoomId
                        if (id != null) {
                            if (socket != null) page = AppPage.ROOM
                            else scope.launch { connectRoom(id, activeGameType, false) }
                        }
                    }
                )
                AppPage.PROFILE -> ProfileScreen(
                    currentUser,
                    { showLogin = true },
                    { showProfile = true },
                    { updated -> currentUser = updated },
                    { if (currentUser?.role == "admin") page = AppPage.ADMIN },
                    {
                        socket?.close(1000, "logout")
                        socket = null
                        PlayHubApi.clearSession(context)
                        currentUser = null
                        activeRoomId = null
                        gameState = null
                        roomMessages = emptyList()
                        notify("از حساب خارج شدی.")
                    }
                )
                AppPage.ADMIN -> AdminScreen(onBack = { page = AppPage.PROFILE })
                AppPage.ROOM -> RoomScreen(
                    activeRoomId.orEmpty(), activeGameType, roomStatus, gameState, currentUser?.id.orEmpty(),
                    roomMessages, roomChatText, { roomChatText = it },
                    {
                        val text = roomChatText.trim()
                        if (text.isNotEmpty()) {
                            sendSocket(JSONObject().put("type", "chat").put("text", text))
                            roomChatText = ""
                        }
                    },
                    { emoji -> sendSocket(JSONObject().put("type", "reaction").put("emoji", emoji)) },
                    { sendGameAction(it) },
                    { page = previousPage },
                    { scope.launch { connectRoom(activeRoomId.orEmpty(), activeGameType, false, preserveBots = true) } },
                    { leaveRoom() },
                    { clipboard.setText(AnnotatedString(activeRoomId.orEmpty())); notify("شناسه اتاق کپی شد.") }
                )
            }
        }
    }

    if (showLogin) {
        LoginDialog(
            loginPhone, loginCode, loginStatus, loginBusy,
            { loginPhone = it.filter(Char::isDigit).take(11) },
            { loginCode = it.filter(Char::isDigit).take(8) },
            { if (!loginBusy) showLogin = false },
            {
                scope.launch {
                    loginBusy = true
                    loginStatus = "در حال ساخت درخواست ورود..."
                    try {
                        val url = PlayHubApi.requestTelegramCode(context, loginPhone)
                        uriHandler.openUri(url)
                        loginStatus = "ربات تلگرام باز شد. پس از تأیید شماره، کد ۸ رقمی را اینجا وارد کن."
                    } catch (e: Exception) {
                        loginStatus = e.message ?: "ارسال درخواست ورود ناموفق بود."
                    } finally { loginBusy = false }
                }
            },
            {
                scope.launch {
                    loginBusy = true
                    loginStatus = "در حال بررسی کد..."
                    try {
                        val session = PlayHubApi.verifyTelegramCode(context, loginCode)
                        currentUser = session.user
                        showLogin = false
                        loginPhone = ""
                        loginCode = ""
                        notify("ورود با موفقیت انجام شد.")
                        if (page == AppPage.ROOMS) refreshRooms()
                    } catch (e: Exception) {
                        loginStatus = e.message ?: "کد ورود معتبر نیست."
                    } finally { loginBusy = false }
                }
            }
        )
    }

    if (showProfile && currentUser != null) {
        ProfileSocialDialog(
            context = context,
            initialUser = currentUser,
            onDismiss = { showProfile = false },
            onSaved = { updated -> currentUser = updated }
        )
    }
}

@Composable
private fun AppHeader(user: PlayHubUser?, online: Boolean, status: String, onLogin: () -> Unit, onProfile: () -> Unit) {
    Row(
        Modifier.fillMaxWidth().background(Night).padding(horizontal = 18.dp, vertical = 13.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text("PlayHub", fontSize = 23.sp, fontWeight = FontWeight.Black, color = TextMain)
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                Icon(if (online) Icons.Default.Wifi else Icons.Default.WifiOff, null, tint = if (online) Teal else Amber, modifier = Modifier.size(13.dp))
                Text(status, color = TextMuted, fontSize = 10.sp, maxLines = 1)
            }
        }
        if (user == null) {
            Button(onClick = onLogin, colors = ButtonDefaults.buttonColors(containerColor = Violet, contentColor = Night), shape = RoundedCornerShape(13.dp)) {
                Icon(Icons.Default.AccountCircle, null, modifier = Modifier.size(17.dp))
                Spacer(Modifier.width(6.dp))
                Text("ورود تلگرام", fontSize = 11.sp, fontWeight = FontWeight.Bold)
            }
        } else {
            OutlinedButton(onClick = onProfile, shape = RoundedCornerShape(13.dp), border = androidx.compose.foundation.BorderStroke(1.dp, Line)) {
                Icon(Icons.Default.Person, null, tint = Violet, modifier = Modifier.size(17.dp))
                Spacer(Modifier.width(5.dp))
                Text(user.displayName.take(12), color = TextMain, fontSize = 11.sp, maxLines = 1)
            }
        }
    }
}

@Composable
private fun HomeScreen(
    user: PlayHubUser?,
    games: List<GameInfo>,
    activeRoomId: String?,
    isBusy: Boolean,
    onGame: (String) -> Unit,
    onPrivate: (String) -> Unit,
    onBot: (String) -> Unit,
    onResume: () -> Unit,
    onRooms: () -> Unit
) {
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 16.dp, vertical = 10.dp), verticalArrangement = Arrangement.spacedBy(18.dp)) {
        Card(colors = CardDefaults.cardColors(containerColor = PanelSoft), shape = RoundedCornerShape(24.dp), modifier = Modifier.fillMaxWidth()) {
            Row(Modifier.fillMaxWidth().padding(18.dp), verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("PLAY TOGETHER · ONLINE", color = Teal, fontSize = 9.sp, fontWeight = FontWeight.Bold)
                    Text(if (user == null) "بازی بعدی‌ات اینجاست." else "خوش برگشتی، " + user.displayName, color = TextMain, fontSize = 21.sp, fontWeight = FontWeight.Black)
                    Text("اتاق بساز، دوستت را دعوت کن و آنلاین بازی کن.", color = TextMuted, fontSize = 11.sp, lineHeight = 18.sp)
                    Button(onClick = onRooms, colors = ButtonDefaults.buttonColors(containerColor = Violet, contentColor = Night), shape = RoundedCornerShape(12.dp)) {
                        Text("مشاهده اتاق‌ها", fontSize = 11.sp, fontWeight = FontWeight.Bold)
                    }
                }
                GameArtwork("uno", Modifier.width(112.dp).height(132.dp).clip(RoundedCornerShape(18.dp)))
            }
        }
        if (activeRoomId != null) {
            Card(colors = CardDefaults.cardColors(containerColor = Color(0xFF153D3B)), shape = RoundedCornerShape(16.dp), modifier = Modifier.fillMaxWidth().clickable { onResume() }) {
                Row(Modifier.fillMaxWidth().padding(15.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
                    Column {
                        Text("بازی فعال داری", color = Teal, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                        Text("برای برگشت به اتاق لمس کن", color = TextMuted, fontSize = 10.sp)
                    }
                    Text("ادامه بازی  ←", color = TextMain, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                }
            }
        }
        SectionTitle("بازی‌های آنلاین", "فقط بازی‌هایی که سرور PlayHub پشتیبانی می‌کند")
        games.forEach { game -> GameCard(game, isBusy, { onGame(game.type) }, { onPrivate(game.type) }, { onBot(game.type) }) }
        Card(colors = CardDefaults.cardColors(containerColor = Panel), shape = RoundedCornerShape(18.dp), modifier = Modifier.fillMaxWidth()) {
            Row(Modifier.fillMaxWidth().padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text("دوستانت را به بازی دعوت کن", color = TextMain, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                    Text("اتاق خصوصی بساز و شناسه‌اش را برای دوستت بفرست.", color = TextMuted, fontSize = 10.sp)
                }
                TextButton(onClick = onRooms) { Text("اتاق‌ها", color = Violet) }
            }
        }
        Spacer(Modifier.height(8.dp))
    }
}

@Composable
private fun GamesScreen(games: List<GameInfo>, isBusy: Boolean, onGame: (String) -> Unit, onPrivate: (String) -> Unit, onBot: (String) -> Unit) {
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
        SectionTitle("کتابخانه بازی", "فهرست بازی‌های فعال PlayHub")
        games.forEach { game -> GameCard(game, isBusy, { onGame(game.type) }, { onPrivate(game.type) }, { onBot(game.type) }) }
        Text("بازی‌های جدید پس از اتصال موتور بازی و سرور به این فهرست اضافه می‌شوند.", color = TextMuted, fontSize = 10.sp)
    }
}

@Composable
private fun SectionTitle(title: String, subtitle: String) {
    Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
        Text(title, color = TextMain, fontWeight = FontWeight.Black, fontSize = 18.sp)
        Text(subtitle, color = TextMuted, fontSize = 10.sp)
    }
}

@Composable
private fun GameCard(game: GameInfo, isBusy: Boolean, onPlay: () -> Unit, onPrivate: () -> Unit, onBot: () -> Unit) {
    Card(colors = CardDefaults.cardColors(containerColor = Panel), shape = RoundedCornerShape(20.dp), modifier = Modifier.fillMaxWidth()) {
        Column {
            Box(Modifier.fillMaxWidth().height(154.dp)) {
                var failed by remember(game.image) { mutableStateOf(false) }
                if (!failed) {
                    AsyncImage(
                        model = ImageRequest.Builder(LocalContext.current).data(game.image).crossfade(true).build(),
                        contentDescription = game.title,
                        contentScale = ContentScale.Crop,
                        modifier = Modifier.fillMaxSize(),
                        onError = { failed = true }
                    )
                } else {
                    GameArtwork(game.type, Modifier.fillMaxSize())
                }
                Box(Modifier.align(Alignment.BottomStart).fillMaxWidth().height(64.dp).background(Brush.verticalGradient(listOf(Color.Transparent, Color(0xE6000714)))))
                Column(Modifier.align(Alignment.BottomStart).padding(14.dp)) {
                    Text(game.title, color = Color.White, fontWeight = FontWeight.Black, fontSize = 18.sp)
                    Text(game.subtitle + " · " + game.players, color = Color(0xFFE0E6F2), fontSize = 10.sp)
                }
            }
            Column(Modifier.fillMaxWidth().padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Button(onClick = onPlay, enabled = !isBusy, modifier = Modifier.weight(1f), colors = ButtonDefaults.buttonColors(containerColor = Violet, contentColor = Night), shape = RoundedCornerShape(12.dp)) {
                        Text("اتاق عمومی", fontSize = 11.sp, fontWeight = FontWeight.Bold)
                    }
                    OutlinedButton(onClick = onPrivate, enabled = !isBusy, modifier = Modifier.weight(1f), border = androidx.compose.foundation.BorderStroke(1.dp, Line), shape = RoundedCornerShape(12.dp)) {
                        Text("اتاق خصوصی", color = TextMain, fontSize = 11.sp)
                    }
                }
                OutlinedButton(onClick = onBot, enabled = !isBusy, modifier = Modifier.fillMaxWidth(), border = androidx.compose.foundation.BorderStroke(1.dp, Teal), shape = RoundedCornerShape(12.dp)) {
                    Text("بازی آنلاین با ربات", color = Teal, fontSize = 11.sp)
                }
            }
        }
    }
}

@Composable
private fun GameArtwork(type: String, modifier: Modifier = Modifier) {
    Canvas(modifier.background(Brush.linearGradient(if (type == "chess") listOf(Color(0xFF183D46), Color(0xFF20264C)) else listOf(Color(0xFF402C58), Color(0xFF1C3551))))) {
        val w = size.width
        val h = size.height
        if (type == "chess") {
            val tile = w / 8f
            for (row in 0..7) for (col in 0..7) {
                drawRect(
                    color = if ((row + col) % 2 == 0) Color(0xFFB8C6C9).copy(alpha = .22f) else Color(0xFF0B1725).copy(alpha = .4f),
                    topLeft = androidx.compose.ui.geometry.Offset(w * .24f + col * tile * .56f, h * .26f + row * tile * .48f),
                    size = androidx.compose.ui.geometry.Size(tile * .56f, tile * .48f)
                )
            }
            drawCircle(Teal.copy(alpha = .22f), radius = w * .28f, center = androidx.compose.ui.geometry.Offset(w * .74f, h * .32f))
            drawRoundRect(Color(0xFFEAF1F3), topLeft = androidx.compose.ui.geometry.Offset(w * .58f, h * .23f), size = androidx.compose.ui.geometry.Size(w * .11f, h * .4f), cornerRadius = androidx.compose.ui.geometry.CornerRadius(w * .04f))
            drawCircle(Color(0xFFEAF1F3), radius = w * .07f, center = androidx.compose.ui.geometry.Offset(w * .635f, h * .2f))
        } else {
            val colors = listOf(Color(0xFFFF657D), Color(0xFFFFC75F), Color(0xFF54D5A5), Color(0xFF61A7FF))
            colors.forEachIndexed { index, color ->
                val x = w * (.22f + index * .12f)
                drawRoundRect(color, topLeft = androidx.compose.ui.geometry.Offset(x, h * (.22f + (index % 2) * .08f)), size = androidx.compose.ui.geometry.Size(w * .3f, h * .62f), cornerRadius = androidx.compose.ui.geometry.CornerRadius(w * .07f))
                drawRoundRect(Color.White.copy(alpha = .35f), topLeft = androidx.compose.ui.geometry.Offset(x + w * .04f, h * (.29f + (index % 2) * .08f)), size = androidx.compose.ui.geometry.Size(w * .22f, h * .05f), cornerRadius = androidx.compose.ui.geometry.CornerRadius(20f))
            }
            drawCircle(Color.White.copy(alpha = .7f), radius = w * .05f, center = androidx.compose.ui.geometry.Offset(w * .72f, h * .2f))
        }
    }
}

@Composable
private fun RoomsScreen(
    rooms: List<JSONObject>,
    roomId: String,
    onRoomIdChange: (String) -> Unit,
    gameType: String,
    onGameTypeChange: (String) -> Unit,
    isBusy: Boolean,
    activeRoomId: String?,
    onRefresh: () -> Unit,
    onJoin: () -> Unit,
    onJoinRoom: (JSONObject) -> Unit,
    onCreate: (String) -> Unit,
    visibility: String,
    onVisibility: (String) -> Unit,
    onResume: () -> Unit
) {
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
            SectionTitle("اتاق‌های آنلاین", "اتاق بساز یا به بازی دوستانت بپیوند")
            IconButton(onClick = onRefresh) { Icon(Icons.Default.Refresh, null, tint = Violet) }
        }
        if (activeRoomId != null) {
            OutlinedButton(onClick = onResume, modifier = Modifier.fillMaxWidth(), border = androidx.compose.foundation.BorderStroke(1.dp, Teal)) {
                Text("ادامه اتاق فعال", color = Teal)
            }
        }
        Card(colors = CardDefaults.cardColors(containerColor = Panel), shape = RoundedCornerShape(18.dp)) {
            Column(Modifier.fillMaxWidth().padding(15.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text("ساخت اتاق جدید", color = TextMain, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                Text("نوع بازی و دسترسی اتاق را انتخاب کن.", color = TextMuted, fontSize = 10.sp)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    FilterChip(selected = gameType == "chess", onClick = { onGameTypeChange("chess") }, label = { Text("شطرنج") })
                    FilterChip(selected = gameType == "uno", onClick = { onGameTypeChange("uno") }, label = { Text("اونو") })
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    FilterChip(selected = visibility == "public", onClick = { onVisibility("public") }, label = { Text("عمومی") })
                    FilterChip(selected = visibility == "private", onClick = { onVisibility("private") }, label = { Text("خصوصی") })
                }
                Button(onClick = { onCreate(gameType) }, enabled = !isBusy, modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(12.dp), colors = ButtonDefaults.buttonColors(containerColor = Violet, contentColor = Night)) {
                    Text(if (isBusy) "در حال ساخت..." else "ساخت اتاق آنلاین", fontWeight = FontWeight.Bold)
                }
            }
        }
        Card(colors = CardDefaults.cardColors(containerColor = Panel), shape = RoundedCornerShape(18.dp)) {
            Column(Modifier.fillMaxWidth().padding(15.dp), verticalArrangement = Arrangement.spacedBy(9.dp)) {
                Text("ورود با شناسه اتاق", color = TextMain, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                OutlinedTextField(
                    value = roomId, onValueChange = onRoomIdChange, modifier = Modifier.fillMaxWidth(),
                    singleLine = true, label = { Text("شناسه UUID اتاق") },
                    placeholder = { Text("xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Ascii)
                )
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    FilterChip(selected = gameType == "chess", onClick = { onGameTypeChange("chess") }, label = { Text("شطرنج") })
                    FilterChip(selected = gameType == "uno", onClick = { onGameTypeChange("uno") }, label = { Text("اونو") })
                }
                Button(onClick = onJoin, enabled = !isBusy && roomId.isNotBlank(), modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(12.dp)) {
                    Text("پیوستن به اتاق")
                }
            }
        }
        SectionTitle("اتاق‌های عمومی", "فهرست زنده از سرور PlayHub")
        if (rooms.isEmpty()) EmptyState("اتاق عمومی فعالی پیدا نشد. اولین اتاق را بساز!")
        else rooms.forEach { room ->
            val type = room.optString("game_type", room.optString("gameType", "chess"))
            Card(colors = CardDefaults.cardColors(containerColor = PanelSoft), shape = RoundedCornerShape(14.dp)) {
                Row(Modifier.fillMaxWidth().padding(13.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
                    Column(Modifier.weight(1f)) {
                        Text(if (type == "uno") "اونو" else "شطرنج", color = TextMain, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                        Text(room.optInt("player_count").toString() + " از " + room.optInt("max_players") + " بازیکن", color = TextMuted, fontSize = 10.sp)
                        Text(room.optString("id"), color = TextMuted, fontSize = 8.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    }
                    Button(onClick = { onJoinRoom(room) }, enabled = !isBusy, shape = RoundedCornerShape(10.dp)) { Text("پیوستن", fontSize = 10.sp) }
                }
            }
        }
    }
}

@Composable
private fun EmptyState(message: String) {
    Box(Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(Panel).padding(22.dp), contentAlignment = Alignment.Center) {
        Text(message, color = TextMuted, fontSize = 11.sp)
    }
}

@Composable
private fun ProfileScreen(
    user: PlayHubUser?,
    onLogin: () -> Unit,
    onSocial: () -> Unit,
    onSaved: (PlayHubUser) -> Unit,
    onAdmin: () -> Unit,
    onLogout: () -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val uriHandler = LocalUriHandler.current
    var notifications by remember(user?.id) { mutableStateOf<JSONArray?>(null) }
    var showNotifications by remember { mutableStateOf(false) }
    var showSupport by remember { mutableStateOf(false) }
    var supportSubject by remember { mutableStateOf("") }
    var supportBody by remember { mutableStateOf("") }
    var displayName by remember(user) { mutableStateOf(user?.displayName.orEmpty()) }
    var username by remember(user) { mutableStateOf(user?.username.orEmpty()) }
    var bio by remember(user) { mutableStateOf(user?.bio.orEmpty()) }
    var avatarPath by remember { mutableStateOf(File(context.filesDir, "profile-avatar.img").takeIf { it.exists() }?.absolutePath) }
    var status by remember { mutableStateOf("اطلاعات پروفایل را ویرایش کن.") }
    var busy by remember { mutableStateOf(false) }
    var progression by remember(user?.id) { mutableStateOf<JSONObject?>(null) }
    var leaderboard by remember { mutableStateOf<JSONObject?>(null) }
    var showLeaderboard by remember { mutableStateOf(false) }
    LaunchedEffect(user?.id) {
        if (user != null) {
            try { progression = PlayHubApi.getProgression(context) } catch (_: Exception) { progression = null }
            try { notifications = PlayHubApi.getNotifications(context).optJSONArray("notifications") ?: JSONArray() } catch (_: Exception) { notifications = JSONArray() }
        } else { progression = null; notifications = null }
    }
    val imagePicker = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { uri: Uri? ->
        if (uri != null) scope.launch {
            busy = true
            val result = withContext(Dispatchers.IO) {
                try {
                    val bytes = context.contentResolver.openInputStream(uri)?.use { it.readBytes() }
                        ?: throw IllegalStateException("خواندن تصویر ناموفق بود.")
                    if (bytes.size > 2 * 1024 * 1024) throw IllegalArgumentException("حجم تصویر باید حداکثر ۲ مگابایت باشد.")
                    val target = File(context.filesDir, "profile-avatar.img")
                    FileOutputStream(target).use { it.write(bytes) }
                    target.absolutePath
                } catch (e: Exception) { "ERROR:" + (e.message ?: "ذخیره تصویر ناموفق بود.") }
            }
            if (result.startsWith("ERROR:")) status = result.removePrefix("ERROR:")
            else { avatarPath = result; status = "عکس پروفایل روی همین دستگاه ذخیره شد." }
            busy = false
        }
    }

    if (showNotifications) {
        val rows = notifications ?: JSONArray()
        AlertDialog(
            onDismissRequest = { showNotifications = false },
            containerColor = Panel,
            title = { Text("اعلان‌ها و پیام‌های PlayHub", color = TextMain, fontWeight = FontWeight.Black) },
            text = {
                Column(Modifier.heightIn(max = 440.dp).verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(9.dp)) {
                    if (rows.length() == 0) Text("هنوز پیامی دریافت نکرده‌ای.", color = TextMuted)
                    (0 until rows.length()).forEach { i ->
                        val item = rows.optJSONObject(i) ?: JSONObject()
                        Card(colors = CardDefaults.cardColors(containerColor = PanelSoft), shape = RoundedCornerShape(12.dp)) {
                            Column(Modifier.fillMaxWidth().padding(11.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                    Text(item.optString("title"), color = TextMain, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                                    Text(if (item.optInt("is_read") == 1) "خوانده‌شده" else "جدید", color = Teal, fontSize = 9.sp)
                                }
                                Text(item.optString("body"), color = TextMuted, fontSize = 11.sp, lineHeight = 17.sp)
                                if (item.optInt("is_read") == 0) TextButton(onClick = {
                                    scope.launch {
                                        try {
                                            PlayHubApi.markNotificationRead(context, item.optString("id"))
                                            notifications = PlayHubApi.getNotifications(context).optJSONArray("notifications") ?: JSONArray()
                                        } catch (e: Exception) { status = e.message ?: "ثبت وضعیت پیام ناموفق بود." }
                                    }
                                }) { Text("خواندم") }
                            }
                        }
                    }
                }
            },
            confirmButton = { TextButton(onClick = { showNotifications = false }) { Text("بستن") } }
        )
    }

    if (showSupport) {
        AlertDialog(
            onDismissRequest = { if (!busy) showSupport = false },
            containerColor = Panel,
            title = { Text("درخواست پشتیبانی", color = TextMain, fontWeight = FontWeight.Black) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(9.dp)) {
                    OutlinedTextField(supportSubject, { supportSubject = it.take(120) }, label = { Text("موضوع") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(supportBody, { supportBody = it.take(3000) }, label = { Text("توضیحات") }, minLines = 4, modifier = Modifier.fillMaxWidth())
                    Text("درخواست به‌صورت مستقیم برای تیم PlayHub ثبت می‌شود.", color = TextMuted, fontSize = 10.sp)
                }
            },
            confirmButton = {
                Button(enabled = !busy && supportSubject.isNotBlank() && supportBody.isNotBlank(), onClick = {
                    scope.launch {
                        busy = true
                        try {
                            PlayHubApi.submitSupportRequest(context, supportSubject.trim(), supportBody.trim())
                            supportSubject = ""; supportBody = ""; showSupport = false
                            status = "درخواست پشتیبانی ثبت شد."
                        } catch (e: Exception) { status = e.message ?: "ثبت درخواست ناموفق بود." }
                        finally { busy = false }
                    }
                }) { Text(if (busy) "در حال ارسال..." else "ارسال درخواست") }
            },
            dismissButton = { TextButton(onClick = { showSupport = false }, enabled = !busy) { Text("انصراف") } }
        )
    }

    if (showLeaderboard) {
        val rows = leaderboard?.optJSONArray("leaderboard") ?: JSONArray()
        AlertDialog(
            onDismissRequest = { showLeaderboard = false },
            containerColor = Panel,
            title = { Text("جدول رتبه‌بندی PlayHub", color = TextMain, fontWeight = FontWeight.Black) },
            text = {
                Column(Modifier.heightIn(max = 420.dp).verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    if (rows.length() == 0) Text("هنوز رتبه‌ای ثبت نشده است.", color = TextMuted)
                    (0 until rows.length()).forEach { i ->
                        val row = rows.optJSONObject(i) ?: JSONObject()
                        Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(10.dp)).background(PanelSoft).padding(10.dp), verticalAlignment = Alignment.CenterVertically) {
                            Text("#${row.optInt("rank")}", color = Amber, fontWeight = FontWeight.Black, modifier = Modifier.width(38.dp))
                            Column(Modifier.weight(1f)) {
                                Text(row.optString("displayName"), color = TextMain, fontWeight = FontWeight.Bold, fontSize = 11.sp)
                                Text("سطح ${row.optInt("level")} · ${row.optInt("wins")} برد", color = TextMuted, fontSize = 9.sp)
                            }
                            Text("${row.optInt("xp")} XP", color = Teal, fontWeight = FontWeight.Bold, fontSize = 10.sp)
                        }
                    }
                }
            },
            confirmButton = { TextButton(onClick = { showLeaderboard = false }) { Text("بستن") } }
        )
    }

    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
        SectionTitle("پروفایل من", "حساب، تصویر و ارتباط با دوستان")
        if (user != null) {
            val p = progression?.optJSONObject("progress")
            val xp = p?.optInt("xp") ?: 0
            val level = p?.optInt("level") ?: 1
            val levelProgress = p?.optInt("levelProgress") ?: 0
            val badges = p?.optJSONArray("badges") ?: JSONArray()
            val badgeNames = mapOf(
                "first_game" to "اولین بازی",
                "first_win" to "اولین پیروزی",
                "ten_games" to "ده بازی",
                "five_wins" to "پنج پیروزی",
                "xp_500" to "۵۰۰ تجربه"
            )
            Card(colors = CardDefaults.cardColors(containerColor = Panel), shape = RoundedCornerShape(20.dp), modifier = Modifier.fillMaxWidth()) {
                Column(Modifier.fillMaxWidth().padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                        Text("پیشرفت و رتبه", color = Violet, fontWeight = FontWeight.Black, fontSize = 15.sp)
                        Text("سطح $level", color = Teal, fontWeight = FontWeight.Bold)
                    }
                    Text("$xp XP تجربه", color = TextMain, fontWeight = FontWeight.Bold, fontSize = 20.sp)
                    Box(Modifier.fillMaxWidth().height(9.dp).clip(CircleShape).background(PanelSoft)) {
                        Box(Modifier.fillMaxWidth(levelProgress.coerceIn(0, 100) / 100f).fillMaxHeight().clip(CircleShape).background(Brush.horizontalGradient(listOf(Violet, Teal))))
                    }
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text("رتبه: #${p?.optInt("rank") ?: "—"}", color = TextMuted, fontSize = 10.sp)
                        Text("بازی: ${p?.optInt("gamesPlayed") ?: 0}", color = TextMuted, fontSize = 10.sp)
                        Text("برد: ${p?.optInt("wins") ?: 0}", color = TextMuted, fontSize = 10.sp)
                    }
                    Text("نشان‌های افتخار", color = TextMain, fontWeight = FontWeight.Bold, fontSize = 11.sp)
                    if (badges.length() == 0) Text("با کامل‌کردن بازی‌های آنلاین نشان بگیر.", color = TextMuted, fontSize = 10.sp)
                    else Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        (0 until badges.length()).take(5).forEach { i ->
                            val id = badges.optJSONObject(i)?.optString("badge_id").orEmpty()
                            Surface(color = Color(0xFF2A3152), shape = RoundedCornerShape(10.dp)) {
                                Text(badgeNames[id] ?: id, color = Violet, modifier = Modifier.padding(horizontal = 8.dp, vertical = 6.dp), fontSize = 9.sp)
                            }
                        }
                    }
                    OutlinedButton(onClick = {
                        scope.launch {
                            try { leaderboard = PlayHubApi.getLeaderboard(context); showLeaderboard = true }
                            catch (e: Exception) { status = e.message ?: "دریافت جدول رتبه‌بندی ناموفق بود." }
                        }
                    }, modifier = Modifier.fillMaxWidth()) {
                        Icon(Icons.Default.EmojiEvents, null, tint = Amber)
                        Spacer(Modifier.width(7.dp))
                        Text("مشاهده جدول رتبه‌بندی")
                    }
                }
            }
        }

        Card(colors = CardDefaults.cardColors(containerColor = Panel), shape = RoundedCornerShape(22.dp), modifier = Modifier.fillMaxWidth()) {
            Column(Modifier.fillMaxWidth().padding(18.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Box(Modifier.size(104.dp).clip(CircleShape).background(PanelSoft), contentAlignment = Alignment.Center) {
                    if (avatarPath != null) AsyncImage(model = avatarPath, contentDescription = "تصویر پروفایل", contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize())
                    else Icon(Icons.Default.AccountCircle, null, tint = Violet, modifier = Modifier.size(72.dp))
                }
                OutlinedButton(onClick = { imagePicker.launch("image/*") }, enabled = !busy) {
                    Text("انتخاب عکس پروفایل · حداکثر ۲ مگابایت")
                }
                Text(if (user == null) "مهمان" else user.displayName, color = TextMain, fontWeight = FontWeight.Black, fontSize = 18.sp)
                Text(if (user == null) "برای ذخیره اطلاعات وارد حساب شو." else "حساب متصل‌شده با تلگرام", color = Teal, fontSize = 11.sp)
            }
        }
        if (user == null) {
            Button(onClick = onLogin, modifier = Modifier.fillMaxWidth()) { Text("ورود با تلگرام") }
        } else {
            Card(colors = CardDefaults.cardColors(containerColor = Panel), shape = RoundedCornerShape(20.dp)) {
                Column(Modifier.fillMaxWidth().padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("اطلاعات عمومی", color = Violet, fontWeight = FontWeight.Bold)
                    OutlinedTextField(displayName, { displayName = it.take(24) }, label = { Text("نام نمایشی") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(username, { username = it.take(20) }, label = { Text("نام کاربری یکتا") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(bio, { bio = it.take(160) }, label = { Text("بیوگرافی") }, minLines = 3, modifier = Modifier.fillMaxWidth())
                    Button(onClick = {
                        scope.launch {
                            busy = true
                            try {
                                onSaved(PlayHubApi.updateProfile(context, displayName, username, bio))
                                status = "پروفایل با موفقیت در سرور ذخیره شد."
                            } catch (e: Exception) { status = e.message ?: "ذخیره پروفایل ناموفق بود." }
                            finally { busy = false }
                        }
                    }, enabled = !busy, modifier = Modifier.fillMaxWidth()) { Text(if (busy) "در حال ذخیره..." else "ذخیره تغییرات") }
                    Text(status, color = TextMuted, fontSize = 10.sp, lineHeight = 16.sp)
                }
            }
            Button(onClick = onSocial, modifier = Modifier.fillMaxWidth(), colors = ButtonDefaults.buttonColors(containerColor = PanelSoft)) {
                Text("مدیریت دوستان و پیام‌ها")
            }
            OutlinedButton(onClick = { showNotifications = true }, modifier = Modifier.fillMaxWidth()) { Text("اعلان‌ها و پیام‌های PlayHub") }
            OutlinedButton(onClick = { showSupport = true }, modifier = Modifier.fillMaxWidth()) { Text("ارسال درخواست پشتیبانی") }
            if (user.role == "admin") {
                Button(onClick = onAdmin, modifier = Modifier.fillMaxWidth(), colors = ButtonDefaults.buttonColors(containerColor = Violet)) {
                    Text("بازکردن پنل مدیریت داخل اپلیکیشن")
                }
            }
            OutlinedButton(onClick = onLogout, modifier = Modifier.fillMaxWidth()) { Text("خروج از حساب") }
        }
        Text("عکس فعلاً به‌صورت محلی روی این دستگاه ذخیره می‌شود؛ برای نمایش یکسان در سایت و گوشی‌های دیگر، اتصال ذخیره‌سازی ابری R2 و API تصویر هنوز باید اضافه شود.", color = TextMuted, fontSize = 10.sp, lineHeight = 17.sp)
    }
}

@Composable
private fun AdminScreen(onBack: () -> Unit) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var overview by remember { mutableStateOf<JSONObject?>(null) }
    var users by remember { mutableStateOf<JSONArray?>(null) }
    var query by remember { mutableStateOf("") }
    var status by remember { mutableStateOf("در حال دریافت اطلاعات مدیریت...") }
    var busy by remember { mutableStateOf(false) }
    var showComposer by remember { mutableStateOf(false) }
    var recipientId by remember { mutableStateOf<String?>(null) }
    var recipientName by remember { mutableStateOf("") }
    var messageTitle by remember { mutableStateOf("") }
    var messageBody by remember { mutableStateOf("") }

    suspend fun refresh() {
        busy = true
        try {
            overview = PlayHubApi.getAdminOverview(context)
            users = PlayHubApi.searchAdminUsers(context, query).optJSONArray("users") ?: JSONArray()
            status = "اطلاعات پنل به‌روزرسانی شد."
        } catch (e: Exception) {
            status = e.message ?: "دریافت اطلاعات مدیریت ناموفق بود."
        } finally { busy = false }
    }
    LaunchedEffect(Unit) { refresh() }

    if (showComposer) {
        AlertDialog(
            onDismissRequest = { if (!busy) showComposer = false },
            containerColor = Panel,
            title = { Text(if (recipientId == null) "اعلان عمومی" else "پیام به " + recipientName, color = TextMain, fontWeight = FontWeight.Black) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(9.dp)) {
                    OutlinedTextField(messageTitle, { messageTitle = it.take(120) }, label = { Text("عنوان پیام") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(messageBody, { messageBody = it.take(2000) }, label = { Text("متن پیام") }, minLines = 4, modifier = Modifier.fillMaxWidth())
                }
            },
            confirmButton = {
                Button(enabled = !busy && messageTitle.isNotBlank() && messageBody.isNotBlank(), onClick = {
                    scope.launch {
                        busy = true
                        try {
                            PlayHubApi.sendAdminNotification(context, messageTitle.trim(), messageBody.trim(), recipientId)
                            messageTitle = ""; messageBody = ""; showComposer = false
                            status = "پیام با موفقیت در صندوق اعلان کاربر ثبت شد."
                        } catch (e: Exception) { status = e.message ?: "ارسال پیام ناموفق بود." }
                        finally { busy = false }
                    }
                }) { Text(if (busy) "در حال ارسال..." else "ارسال") }
            },
            dismissButton = { TextButton(onClick = { showComposer = false }, enabled = !busy) { Text("انصراف") } }
        )
    }

    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(14.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            Column {
                Text("مدیریت PlayHub", color = TextMain, fontWeight = FontWeight.Black, fontSize = 21.sp)
                Text("کاربران تأییدشده، پیام‌ها و کنترل حساب‌ها", color = TextMuted, fontSize = 10.sp)
            }
            TextButton(onClick = onBack) { Text("بازگشت") }
        }
        val stats = overview?.optJSONObject("stats")
        Card(colors = CardDefaults.cardColors(containerColor = Panel), shape = RoundedCornerShape(18.dp), modifier = Modifier.fillMaxWidth()) {
            Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    AdminMetric("کاربران تأییدشده", stats?.optInt("registeredUsers") ?: 0, Modifier.weight(1f))
                    AdminMetric("مهمان‌ها", stats?.optInt("guestAccounts") ?: 0, Modifier.weight(1f))
                    AdminMetric("ربات‌های بازی", stats?.optInt("botAccounts") ?: 0, Modifier.weight(1f))
                }
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    AdminMetric("بازیکنان فعال", stats?.optInt("playersInActiveGames") ?: 0, Modifier.weight(1f))
                    AdminMetric("اتاق‌های فعال", stats?.optInt("activeRooms") ?: 0, Modifier.weight(1f))
                }
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    AdminMetric("گزارش‌های باز", stats?.optInt("openReports") ?: 0, Modifier.weight(1f))
                    AdminMetric("پشتیبانی", stats?.optInt("openSupportRequests") ?: 0, Modifier.weight(1f))
                }
            }
        }
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Button(onClick = { recipientId = null; recipientName = ""; showComposer = true }, modifier = Modifier.weight(1f)) { Text("اعلان عمومی", fontSize = 11.sp) }
            OutlinedButton(onClick = { scope.launch { refresh() } }, enabled = !busy, modifier = Modifier.weight(1f)) { Text("به‌روزرسانی", fontSize = 11.sp) }
        }
        Text("مدیریت کاربران تأییدشده تلگرام", color = Violet, fontWeight = FontWeight.Bold, fontSize = 14.sp)
        Text("برای حفظ حریم خصوصی، شماره کامل ذخیره نمی‌شود؛ می‌توانی با شماره تأییدشده، حساب مربوط را پیدا کنی.", color = TextMuted, fontSize = 9.sp, lineHeight = 15.sp)
        OutlinedTextField(query, { query = it }, label = { Text("جست‌وجو با شماره تأییدشده، شناسه یا نام کاربری") }, singleLine = true, modifier = Modifier.fillMaxWidth())
        Button(onClick = { scope.launch { refresh() } }, enabled = !busy, modifier = Modifier.fillMaxWidth()) { Text("جست‌وجوی کاربران") }
        Text(status, color = TextMuted, fontSize = 10.sp)
        val rows = users ?: JSONArray()
        if (rows.length() == 0) Text("کاربر تأییدشده‌ای برای نمایش پیدا نشد.", color = TextMuted, fontSize = 11.sp)
        else (0 until rows.length()).forEach { index ->
            val item = rows.optJSONObject(index) ?: JSONObject()
            val id = item.optString("id")
            val name = item.optString("display_name", "کاربر PlayHub")
            val moderation = item.optString("moderation_status", "active")
            Card(colors = CardDefaults.cardColors(containerColor = Panel), shape = RoundedCornerShape(16.dp), modifier = Modifier.fillMaxWidth()) {
                Column(Modifier.padding(13.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(name, color = TextMain, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                    Text((if (item.optString("username").isBlank()) "بدون نام کاربری" else "@" + item.optString("username")) + " · تأییدشده با تلگرام", color = Teal, fontSize = 10.sp)
                    Text("شناسه: $id", color = TextMuted, fontSize = 8.sp)
                    Text("وضعیت: " + moderation + " · برد: " + item.optInt("wins") + " · بازی: " + item.optInt("games_played"), color = TextMuted, fontSize = 9.sp)
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        OutlinedButton(enabled = !busy && moderation != "restricted", onClick = {
                            scope.launch { busy = true; try { PlayHubApi.moderateAdminUser(context,id,"restricted","اقدام مدیریتی"); refresh() } catch(e:Exception){status=e.message?:"خطا"} finally{busy=false} }
                        }, modifier = Modifier.weight(1f)) { Text("محدودسازی", fontSize = 9.sp) }
                        OutlinedButton(enabled = !busy && moderation != "active", onClick = {
                            scope.launch { busy = true; try { PlayHubApi.moderateAdminUser(context,id,"active","رفع محدودیت"); refresh() } catch(e:Exception){status=e.message?:"خطا"} finally{busy=false} }
                        }, modifier = Modifier.weight(1f)) { Text("فعال‌سازی", fontSize = 9.sp) }
                    }
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        OutlinedButton(enabled = !busy, onClick = {
                            recipientId = id; recipientName = name; showComposer = true
                        }, modifier = Modifier.weight(1f)) { Text("پیام خصوصی", fontSize = 9.sp) }
                        OutlinedButton(enabled = !busy, onClick = {
                            scope.launch { busy = true; try { val result=PlayHubApi.revokeAdminUserSessions(context,id); status="نشست‌های لغوشده: "+result.optInt("revokedSessions"); refresh() } catch(e:Exception){status=e.message?:"خطا"} finally{busy=false} }
                        }, modifier = Modifier.weight(1f)) { Text("خروج از حساب", fontSize = 9.sp) }
                    }
                }
            }
        }
    }
}

@Composable
private fun AdminMetric(label: String, value: Int, modifier: Modifier = Modifier) {
    Card(colors = CardDefaults.cardColors(containerColor = PanelSoft), shape = RoundedCornerShape(12.dp), modifier = modifier) {
        Column(Modifier.fillMaxWidth().padding(10.dp)) {
            Text(label, color = TextMuted, fontSize = 9.sp)
            Text(value.toString(), color = TextMain, fontWeight = FontWeight.Black, fontSize = 20.sp)
        }
    }
}

@Composable
private fun LoginDialog(
    phone: String, code: String, status: String, busy: Boolean,
    onPhone: (String) -> Unit, onCode: (String) -> Unit, onDismiss: () -> Unit,
    onRequestCode: () -> Unit, onVerify: () -> Unit
) {
    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = Panel,
        title = { Text("ورود به PlayHub", color = TextMain, fontWeight = FontWeight.Black) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(9.dp)) {
                Text("شماره موبایل را وارد کن؛ ربات تلگرام برای تأیید حساب باز می‌شود.", color = TextMuted, fontSize = 11.sp, lineHeight = 18.sp)
                OutlinedTextField(value = phone, onValueChange = onPhone, singleLine = true, label = { Text("شماره موبایل") }, placeholder = { Text("09xxxxxxxxx") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone), modifier = Modifier.fillMaxWidth())
                Button(onClick = onRequestCode, enabled = !busy && phone.length == 11, modifier = Modifier.fillMaxWidth()) { Text("دریافت کد از ربات تلگرام") }
                OutlinedTextField(value = code, onValueChange = onCode, singleLine = true, label = { Text("کد ۸ رقمی") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number), modifier = Modifier.fillMaxWidth())
                Text(status, color = if (status.startsWith("خطا")) Amber else TextMuted, fontSize = 10.sp, lineHeight = 16.sp)
            }
        },
        confirmButton = { Button(onClick = onVerify, enabled = !busy && code.length == 8) { Text(if (busy) "در حال بررسی..." else "تأیید و ورود") } },
        dismissButton = { TextButton(onClick = onDismiss, enabled = !busy) { Text("بستن", color = TextMuted) } }
    )
}

@Composable
private fun WaitingGameBoard(type: String, modifier: Modifier = Modifier) {
    Card(
        modifier = modifier,
        shape = RoundedCornerShape(22.dp),
        colors = CardDefaults.cardColors(containerColor = Color(0xFF142238))
    ) {
        if (type == "chess") {
            val black = listOf("♜", "♞", "♝", "♛", "♚", "♝", "♞", "♜")
            val white = listOf("♖", "♘", "♗", "♕", "♔", "♗", "♘", "♖")
            Column(Modifier.fillMaxSize().padding(12.dp), verticalArrangement = Arrangement.Center) {
                repeat(8) { row ->
                    Row(Modifier.weight(1f).fillMaxWidth()) {
                        repeat(8) { col ->
                            val piece = when (row) {
                                0 -> black[col]
                                1 -> "♟"
                                6 -> "♙"
                                7 -> white[col]
                                else -> ""
                            }
                            val light = (row + col) % 2 == 0
                            Box(
                                Modifier.weight(1f).fillMaxHeight()
                                    .background(if (light) Color(0xFFE9E2D2) else Color(0xFF647F91)),
                                contentAlignment = Alignment.Center
                            ) {
                                if (piece.isNotEmpty()) Text(
                                    piece,
                                    color = if (row <= 1) Color(0xFF18243A) else Color(0xFFF9F7F0),
                                    fontSize = 25.sp,
                                    fontWeight = FontWeight.Black
                                )
                            }
                        }
                    }
                }
            }
        } else {
            Box(
                Modifier.fillMaxSize().background(
                    Brush.linearGradient(listOf(Color(0xFF1D6A65), Color(0xFF17394B), Color(0xFF25244C)))
                ),
                contentAlignment = Alignment.Center
            ) {
                Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Text("UNO", color = Color.White, fontWeight = FontWeight.Black, fontSize = 25.sp, letterSpacing = 3.sp)
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
                        listOf(
                            Triple("7", Color(0xFFE94E67), -9f),
                            Triple("+2", Color(0xFF4A83E8), 0f),
                            Triple("↻", Color(0xFF39B987), 9f)
                        ).forEach { (label, color, angle) ->
                            Card(
                                modifier = Modifier.width(72.dp).height(112.dp).rotate(angle),
                                shape = RoundedCornerShape(13.dp),
                                colors = CardDefaults.cardColors(containerColor = color),
                                border = androidx.compose.foundation.BorderStroke(2.dp, Color.White)
                            ) {
                                Box(Modifier.fillMaxSize().padding(5.dp).border(1.dp, Color.White.copy(alpha=.65f), RoundedCornerShape(40)), contentAlignment = Alignment.Center) {
                                    Text(label, color = Color.White, fontWeight = FontWeight.Black, fontSize = 30.sp)
                                }
                            }
                        }
                    }
                    Text("میز بازی آماده است", color = Color.White.copy(alpha=.8f), fontSize = 11.sp)
                }
            }
        }
    }
}

@Composable
private fun RoomScreen(
    roomId: String, gameType: String, status: String, gameState: JSONObject?, userId: String,
    messages: List<RoomLine>, chatText: String, onChatText: (String) -> Unit,
    onSendChat: () -> Unit, onReaction: (String) -> Unit, onAction: (JSONObject) -> Unit,
    onBack: () -> Unit, onRetry: () -> Unit, onLeave: () -> Unit, onCopy: () -> Unit
) {
    var threeDimensional by remember { mutableStateOf(true) }
    Column(Modifier.fillMaxSize()) {
        Row(Modifier.fillMaxWidth().background(Night).padding(horizontal = 12.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onBack) { Icon(Icons.Default.ArrowBack, null, tint = TextMain) }
            Column(Modifier.weight(1f)) {
                Text(if (gameType == "uno") "اتاق اونو" else "اتاق شطرنج", color = TextMain, fontWeight = FontWeight.Black, fontSize = 16.sp)
                Text(status, color = Teal, fontSize = 9.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
            TextButton(onClick = { threeDimensional = !threeDimensional }) { Text(if (threeDimensional) "سه‌بعدی" else "دوبعدی", color = if (threeDimensional) Teal else Violet, fontSize = 10.sp) }
            IconButton(onClick = onCopy) { Icon(Icons.Default.ContentCopy, null, tint = Violet) }
            TextButton(onClick = onLeave) { Text("خروج", color = Amber, fontSize = 11.sp) }
        }
        Row(Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 5.dp).clip(RoundedCornerShape(12.dp)).background(Panel).padding(10.dp), verticalAlignment = Alignment.CenterVertically) {
            Text("شناسه اتاق", color = TextMuted, fontSize = 9.sp)
            Spacer(Modifier.width(8.dp))
            Text(roomId, color = TextMain, fontSize = 9.sp, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f))
        }
        if (gameState == null) {
            Column(
                Modifier.weight(1f).fillMaxWidth().verticalScroll(rememberScrollState()).padding(horizontal = 16.dp, vertical = 12.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                WaitingGameBoard(gameType, Modifier.fillMaxWidth().height(if (gameType == "chess") 350.dp else 250.dp))
                Card(
                    colors = CardDefaults.cardColors(containerColor = Panel),
                    shape = RoundedCornerShape(20.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(
                        Modifier.fillMaxWidth().padding(18.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(9.dp)
                    ) {
                        CircularProgressIndicator(color = Violet, strokeWidth = 3.dp, modifier = Modifier.size(30.dp))
                        Text(
                            if (status.contains("در انتظار بازیکن")) "اتاق آماده است؛ منتظر حریف هستیم"
                            else "در حال آماده‌سازی میز بازی",
                            color = TextMain, fontWeight = FontWeight.Black, fontSize = 16.sp
                        )
                        Text(
                            status,
                            color = Teal, fontSize = 11.sp, textAlign = androidx.compose.ui.text.style.TextAlign.Center
                        )
                        Text(
                            if (gameType == "uno")
                                "به‌محض ورود بازیکن دوم، کارت‌ها و نوبت‌ها به‌صورت زنده نمایش داده می‌شوند."
                            else
                                "به‌محض ورود حریف، صفحه شطرنج و تمام مهره‌ها به‌صورت زنده بارگذاری می‌شوند.",
                            color = TextMuted, fontSize = 10.sp, lineHeight = 17.sp,
                            textAlign = androidx.compose.ui.text.style.TextAlign.Center
                        )
                    }
                }
                OutlinedButton(
                    onClick = onRetry,
                    modifier = Modifier.fillMaxWidth(),
                    border = androidx.compose.foundation.BorderStroke(1.dp, Violet),
                    shape = RoundedCornerShape(13.dp)
                ) {
                    Icon(Icons.Default.Refresh, null, tint = Violet)
                    Spacer(Modifier.width(8.dp))
                    Text("تلاش دوباره برای بارگذاری بازی", color = TextMain, fontSize = 11.sp)
                }
                Surface(
                    color = Color(0xFF1B2940),
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(Modifier.padding(13.dp), verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Default.Groups, null, tint = Teal, modifier = Modifier.size(20.dp))
                        Spacer(Modifier.width(9.dp))
                        Text(
                            "اتاق عمومی یا خصوصی برای شروع به دو بازیکن نیاز دارد. برای شروع فوری، از گزینه «بازی با ربات» در صفحه بازی‌ها استفاده کن.",
                            color = TextMuted, fontSize = 10.sp, lineHeight = 16.sp
                        )
                    }
                }
            }
        } else {
            Column(Modifier.weight(1f).fillMaxWidth().verticalScroll(rememberScrollState()).padding(horizontal = 12.dp, vertical = 8.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                if (gameType == "uno") UnoBoard(gameState, userId, onAction, threeDimensional) else ChessBoard(gameState, userId, onAction, threeDimensional)
            }
        }
        Column(Modifier.fillMaxWidth().background(Panel).padding(horizontal = 12.dp, vertical = 8.dp), verticalArrangement = Arrangement.spacedBy(7.dp)) {
            Text("گفت‌وگوی اتاق", color = TextMain, fontWeight = FontWeight.Bold, fontSize = 11.sp)
            LazyColumn(Modifier.fillMaxWidth().heightIn(min = 40.dp, max = 120.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
                if (messages.isEmpty()) item { Text("هنوز پیامی نیست؛ اولین پیام را بفرست.", color = TextMuted, fontSize = 9.sp) }
                items(messages) { line ->
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = if (line.mine) Arrangement.Start else Arrangement.End) {
                        Column(Modifier.clip(RoundedCornerShape(10.dp)).background(if (line.mine) Color(0xFF273354) else PanelSoft).padding(horizontal = 9.dp, vertical = 6.dp)) {
                            Text(line.user, color = if (line.mine) Violet else Teal, fontSize = 8.sp, fontWeight = FontWeight.Bold)
                            Text(line.text, color = TextMain, fontSize = 10.sp)
                        }
                    }
                }
            }
            LazyRow(horizontalArrangement = Arrangement.spacedBy(7.dp)) {
                items(listOf("👍", "❤️", "😂", "😮", "👏")) { emoji ->
                    Surface(onClick = { onReaction(emoji) }, color = PanelSoft, shape = CircleShape) {
                        Text(emoji, modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp), fontSize = 16.sp)
                    }
                }
            }
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(7.dp)) {
                OutlinedTextField(value = chatText, onValueChange = onChatText, modifier = Modifier.weight(1f), singleLine = true, placeholder = { Text("پیام بنویس...") })
                IconButton(onClick = onSendChat, enabled = chatText.isNotBlank()) { Icon(Icons.Default.Send, null, tint = if (chatText.isNotBlank()) Violet else TextMuted) }
            }
        }
    }
}

@Composable
private fun UnoBoard(state: JSONObject, userId: String, onAction: (JSONObject) -> Unit, threeDimensional: Boolean) {
    var pending by remember { mutableStateOf<Pair<String, Int>?>(null) }
    val hand = state.optJSONArray("hand") ?: JSONArray()
    val legal = state.optJSONArray("legalMoves") ?: JSONArray()
    val top = state.optJSONObject("topCard")
    val color = state.optString("color")
    val current = state.optString("currentPlayer")
    val winner = state.optString("winner")
    val pendingDraw = state.optJSONObject("pending")

    fun isLegalPlay(index: Int): Boolean = (0 until legal.length()).any {
        val item = legal.optJSONObject(it)
        item?.optString("type") == "play" && item.optInt("index", -1) == index
    }

    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Card(colors = CardDefaults.cardColors(containerColor = Panel), shape = RoundedCornerShape(16.dp)) {
            Column(Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
                Text(
                    when {
                        winner.isNotBlank() -> if (winner == userId) "برنده شدی!" else "بازی تمام شد"
                        current == userId -> "نوبت توست"
                        else -> "در انتظار حرکت حریف..."
                    },
                    color = if (current == userId) Teal else TextMain,
                    fontWeight = FontWeight.Black,
                    fontSize = 15.sp
                )
                Text("رنگ فعال: " + unoColorName(color), color = TextMuted, fontSize = 10.sp)
                if (pendingDraw != null) Text("جریمه در انتظار: " + pendingDraw.optInt("count") + " کارت", color = Amber, fontSize = 10.sp)
                if (state.optString("unoPending").isNotBlank()) Text("یکی از بازیکنان باید UNO را اعلام کند.", color = Amber, fontSize = 10.sp)
            }
        }
        Row(Modifier.fillMaxWidth().graphicsLayer {
            rotationX = if (threeDimensional) 10f else 0f
            cameraDistance = 26f * density
            shadowElevation = if (threeDimensional) 18f else 0f
        }.clip(RoundedCornerShape(18.dp)).background(Brush.linearGradient(listOf(Color(0xFF263B54), Color(0xFF111C2E)))).padding(vertical = 12.dp), horizontalArrangement = Arrangement.SpaceEvenly, verticalAlignment = Alignment.CenterVertically) {
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text("کارت روی زمین", color = TextMuted, fontSize = 9.sp)
                UnoCard(top, Modifier.width(82.dp).height(120.dp))
            }
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text("دسته کارت", color = TextMuted, fontSize = 9.sp)
                Box(Modifier.width(82.dp).height(120.dp).clip(RoundedCornerShape(14.dp)).background(Brush.linearGradient(listOf(Violet, Color(0xFF344C87)))).border(3.dp, Color(0xFFD7D0FF), RoundedCornerShape(14.dp)), contentAlignment = Alignment.Center) {
                    Text("UNO", color = TextMain, fontSize = 19.sp, fontWeight = FontWeight.Black)
                }
            }
        }
        Text("دست تو · " + hand.length() + " کارت", color = TextMain, fontWeight = FontWeight.Bold, fontSize = 13.sp)
        LazyRow(horizontalArrangement = Arrangement.spacedBy(7.dp), contentPadding = PaddingValues(vertical = 5.dp)) {
            items((0 until hand.length()).toList()) { index ->
                val card = hand.optJSONObject(index)
                val canPlay = isLegalPlay(index)
                Box(Modifier.alpha(if (canPlay) 1f else .45f).graphicsLayer {
                    rotationX = if (threeDimensional) 8f else 0f
                    cameraDistance = 30f * density
                    shadowElevation = if (threeDimensional && canPlay) 12f else 0f
                }.clickable(enabled = canPlay && winner.isBlank()) {
                    val type = card?.optString("type").orEmpty()
                    if (type == "wild" || type == "wild4") pending = "play" to index
                    else onAction(JSONObject().put("type", "play").put("index", index))
                }) {
                    UnoCard(card, Modifier.width(72.dp).height(108.dp), canPlay)
                }
            }
        }
        val labels = mapOf("draw" to "کشیدن کارت", "pass" to "رد نوبت", "accept" to "پذیرفتن جریمه", "challenge" to "چالش +۴", "callUno" to "اعلام UNO", "catchUno" to "گرفتن UNO")
        val actionItems = (0 until legal.length()).mapNotNull { legal.optJSONObject(it) }
        actionItems.filter { it.optString("type") != "play" }.forEach { move ->
            val type = move.optString("type")
            val index = move.optInt("index", -1)
            val card = if (index >= 0) hand.optJSONObject(index) else null
            val label = if (type == "stack") "ادامه زنجیره جریمه" else labels[type] ?: return@forEach
            OutlinedButton(
                onClick = {
                    if (type == "stack" && card?.optString("type") == "wild4") pending = "stack" to index
                    else {
                        val action = JSONObject().put("type", type)
                        if (type == "stack") action.put("index", index)
                        onAction(action)
                    }
                },
                modifier = Modifier.fillMaxWidth(),
                enabled = winner.isBlank()
            ) { Text(label) }
        }
        if (pending != null) {
            AlertDialog(
                onDismissRequest = { pending = null },
                containerColor = Panel,
                title = { Text("رنگ بعدی را انتخاب کن", color = TextMain) },
                text = {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf("red", "yellow", "green", "blue").forEach { c ->
                            Box(Modifier.weight(1f).height(42.dp).clip(RoundedCornerShape(10.dp)).background(unoColor(c)).clickable {
                                val selected = pending!!
                                onAction(JSONObject().put("type", selected.first).put("index", selected.second).put("color", c))
                                pending = null
                            })
                        }
                    }
                },
                confirmButton = { TextButton(onClick = { pending = null }) { Text("لغو") } }
            )
        }
    }
}

@Composable
private fun UnoCard(card: JSONObject?, modifier: Modifier = Modifier, playable: Boolean = false) {
    val type = card?.optString("type").orEmpty()
    val color = card?.optString("color").orEmpty().ifBlank { "wild" }
    val title = when (type) {
        "skip" -> "رد نوبت"
        "reverse" -> "برعکس"
        "draw2" -> "+۲"
        "wild" -> "تغییر رنگ"
        "wild4" -> "+۴"
        else -> type.ifBlank { "—" }
    }
    Box(modifier.clip(RoundedCornerShape(14.dp)).background(Brush.linearGradient(listOf(unoColor(color), unoColor(color).copy(alpha = .72f)))).border(if (playable) 3.dp else 1.dp, if (playable) Teal else Color.White.copy(alpha = .6f), RoundedCornerShape(14.dp)), contentAlignment = Alignment.Center) {
        Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text(title, color = if (color == "yellow") Night else Color.White, fontWeight = FontWeight.Black, fontSize = 14.sp)
            Text(unoColorName(color), color = if (color == "yellow") Night.copy(alpha = .75f) else Color.White.copy(alpha = .8f), fontSize = 8.sp)
        }
    }
}

private fun unoColor(color: String): Color = when (color) {
    "red" -> Color(0xFFED596D)
    "yellow" -> Color(0xFFFFCE5B)
    "green" -> Color(0xFF2FBA88)
    "blue" -> Color(0xFF4E83E8)
    else -> Color(0xFF7667D8)
}

private fun unoColorName(color: String): String = when (color) {
    "red" -> "قرمز"
    "yellow" -> "زرد"
    "green" -> "سبز"
    "blue" -> "آبی"
    else -> "رنگ آزاد"
}

@Composable
private fun ChessBoard(state: JSONObject, userId: String, onAction: (JSONObject) -> Unit, threeDimensional: Boolean) {
    var selected by remember { mutableStateOf<String?>(null) }
    val players = state.optJSONArray("players") ?: JSONArray()
    val myIndex = (0 until players.length()).indexOfFirst { players.optString(it) == userId }
    val blackSide = myIndex == 1
    val turn = state.optString("turn", "w")
    val current = state.optString("currentPlayer")
    val board = parseFen(state.optString("fen"))
    val legal = state.optJSONArray("legalMoves") ?: JSONArray()
    val legalList = (0 until legal.length()).mapNotNull { legal.optJSONObject(it) }

    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Card(colors = CardDefaults.cardColors(containerColor = Panel), shape = RoundedCornerShape(14.dp)) {
            Row(Modifier.fillMaxWidth().padding(12.dp), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Text(if (state.optString("winner").isNotBlank()) "بازی تمام شد" else if (current == userId) "نوبت توست" else "نوبت حریف", color = if (current == userId) Teal else TextMain, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                Text(if (turn == "w") "مهره سفید" else "مهره سیاه", color = TextMuted, fontSize = 10.sp)
            }
        }
        Column(Modifier.fillMaxWidth().graphicsLayer {
            rotationX = if (threeDimensional) 13f else 0f
            cameraDistance = 22f * density
            shadowElevation = if (threeDimensional) 22f else 0f
        }.clip(RoundedCornerShape(10.dp)).border(2.dp, Line, RoundedCornerShape(10.dp))) {
            for (visualRow in 0..7) {
                Row(Modifier.fillMaxWidth()) {
                    for (visualCol in 0..7) {
                        val row = if (blackSide) 7 - visualRow else visualRow
                        val col = if (blackSide) 7 - visualCol else visualCol
                        val square = ('a'.code + col).toChar().toString() + (8 - row)
                        val piece = board.getOrNull(row)?.getOrNull(col)
                        val isSelected = selected == square
                        val isTarget = selected != null && legalList.any { it.optString("from") == selected && it.optString("to") == square }
                        val light = (row + col) % 2 == 0
                        Box(
                            Modifier.weight(1f).aspectRatio(1f)
                                .background(if (isSelected) Violet else if (isTarget) Teal.copy(alpha = .55f) else if (light) Color(0xFFD9DDE7) else Color(0xFF56627A))
                                .clickable {
                                    if (current != userId || state.optString("winner").isNotBlank()) return@clickable
                                    if (selected != null && isTarget) {
                                        val move = legalList.firstOrNull { it.optString("from") == selected && it.optString("to") == square }
                                        if (move != null) {
                                            val payload = JSONObject().put("type", "move").put("move", JSONObject().put("from", move.optString("from")).put("to", move.optString("to")))
                                            if (move.has("promotion")) payload.getJSONObject("move").put("promotion", "q")
                                            onAction(payload)
                                        }
                                        selected = null
                                    } else if (piece != null && piece.first == turn) selected = square
                                    else selected = null
                                },
                            contentAlignment = Alignment.Center
                        ) {
                            if (piece != null) Text(chessSymbol(piece.first, piece.second), color = if (piece.first == "w") Color.White else Color(0xFF172033), fontSize = 25.sp, fontWeight = FontWeight.Black)
                        }
                    }
                }
            }
        }
        Text("برای حرکت، مهره خودت و سپس خانه مقصد را لمس کن. اعتبار حرکت در سرور بررسی می‌شود.", color = TextMuted, fontSize = 9.sp, lineHeight = 15.sp)
    }
}

private fun parseFen(fen: String): List<List<Pair<String, Char>?>> {
    val rows = fen.substringBefore(" ").split("/")
    return rows.map { row ->
        val cells = mutableListOf<Pair<String, Char>?>()
        row.forEach { char ->
            if (char in '1'..'8') repeat(char.digitToInt()) { cells.add(null) }
            else cells.add((if (char.isUpperCase()) "w" else "b") to char.lowercaseChar())
        }
        while (cells.size < 8) cells.add(null)
        cells.take(8)
    }
}

private fun chessSymbol(color: String, type: Char): String = when (color to type) {
    "w" to 'k' -> "♔"
    "w" to 'q' -> "♕"
    "w" to 'r' -> "♖"
    "w" to 'b' -> "♗"
    "w" to 'n' -> "♘"
    "w" to 'p' -> "♙"
    "b" to 'k' -> "♚"
    "b" to 'q' -> "♛"
    "b" to 'r' -> "♜"
    "b" to 'b' -> "♝"
    "b" to 'n' -> "♞"
    "b" to 'p' -> "♟"
    else -> ""
}


private fun playHubBotAction(state: JSONObject): JSONObject? {
    if (state.optString("gameType") == "uno") {
        val legal = state.optJSONArray("legalMoves") ?: JSONArray()
        val hand = state.optJSONArray("hand") ?: JSONArray()
        val moves = (0 until legal.length()).mapNotNull { legal.optJSONObject(it) }
        fun find(type: String) = moves.firstOrNull { it.optString("type") == type }
        find("callUno")?.let { return JSONObject().put("type", "callUno") }
        find("catchUno")?.let { return JSONObject().put("type", "catchUno") }
        find("stack")?.let { move ->
            val index = move.optInt("index")
            val card = hand.optJSONObject(index)
            val action = JSONObject().put("type", "stack").put("index", index)
            if (card?.optString("type") == "wild4") action.put("color", botPreferredColor(hand))
            return action
        }
        if (find("challenge") != null && Math.random() < 0.3) return JSONObject().put("type", "challenge")
        find("accept")?.let { return JSONObject().put("type", "accept") }
        val plays = moves.filter { it.optString("type") == "play" }
        if (plays.isNotEmpty()) {
            val move = plays.maxByOrNull { m ->
                when (hand.optJSONObject(m.optInt("index"))?.optString("type")) {
                    "wild4" -> 5; "draw2" -> 4; "skip" -> 3; "reverse" -> 2; "wild" -> 1; else -> 0
                }
            }!!
            val index = move.optInt("index")
            val card = hand.optJSONObject(index)
            val action = JSONObject().put("type", "play").put("index", index)
            if (card?.optString("type") == "wild" || card?.optString("type") == "wild4") action.put("color", botPreferredColor(hand))
            return action
        }
        find("draw")?.let { return JSONObject().put("type", "draw") }
        find("pass")?.let { return JSONObject().put("type", "pass") }
        return null
    }
    if (state.optString("gameType") == "chess") {
        val legal = state.optJSONArray("legalMoves") ?: JSONArray()
        val moves = (0 until legal.length()).mapNotNull { legal.optJSONObject(it) }
        val move = moves.maxByOrNull { m ->
            when (m.optString("captured")) { "q" -> 90; "r" -> 50; "b", "n" -> 30; "p" -> 10; else -> 0 } +
                if (m.has("promotion")) 80 else 0
        } ?: return null
        val payload = JSONObject().put("type", "move")
            .put("move", JSONObject().put("from", move.optString("from")).put("to", move.optString("to")))
        if (move.has("promotion")) payload.getJSONObject("move").put("promotion", "q")
        return payload
    }
    return null
}

private fun botPreferredColor(hand: JSONArray): String {
    val counts = mutableMapOf("red" to 0, "yellow" to 0, "green" to 0, "blue" to 0)
    for (i in 0 until hand.length()) {
        val color = hand.optJSONObject(i)?.optString("color")
        if (counts.containsKey(color)) counts[color!!] = counts.getValue(color) + 1
    }
    return counts.maxByOrNull { it.value }?.key ?: "blue"
}

