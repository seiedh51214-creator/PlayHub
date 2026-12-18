from pathlib import Path

root = Path("extracted/PlayHub-Native-Android/app/src/main/java/com/playhub/games")
api_path = root / "PlayHubApi.kt"
main_path = root / "MainActivity.kt"

api = api_path.read_text(encoding="utf-8")
api = api.replace(
    'data class PlayHubUser(val id: String, val displayName: String, val provider: String = "guest")',
    'data class PlayHubUser(val id: String, val displayName: String, val provider: String = "guest", val username: String = "", val bio: String = "")'
)
api = api.replace(
    'PlayHubUser(user.getString("id"), user.optString("displayName", "کاربر PlayHub"), user.optString("provider", "guest"))',
    'PlayHubUser(user.getString("id"), user.optString("displayName", "کاربر PlayHub"), user.optString("provider", "guest"), user.optString("username", ""), user.optString("bio", ""))'
)
anchor = "    suspend fun createRoom("
methods = r"""
    suspend fun updateProfile(context: Context, displayName: String, username: String, bio: String): PlayHubUser {
        val payload = JSONObject().put("displayName", displayName.trim()).put("username", username.trim()).put("bio", bio.trim())
        val user = execute(context, "$API_PREFIX/me/profile", "PATCH", payload, true).getJSONObject("user")
        return PlayHubUser(user.getString("id"), user.optString("displayName", "کاربر PlayHub"), user.optString("provider", "telegram"), user.optString("username", ""), user.optString("bio", ""))
    }
    suspend fun friends(context: Context): JSONObject = execute(context, "$API_PREFIX/friends", "GET", null, true)
    suspend fun sendFriendRequest(context: Context, username: String): JSONObject =
        execute(context, "$API_PREFIX/friends/requests", "POST", JSONObject().put("username", username.trim().removePrefix("@")), true)
    suspend fun respondFriendRequest(context: Context, id: String, action: String): JSONObject =
        execute(context, "$API_PREFIX/friends/requests/$id", "PATCH", JSONObject().put("action", action), true)
    suspend fun removeFriend(context: Context, id: String): JSONObject =
        execute(context, "$API_PREFIX/friends/$id", "DELETE", null, true)
    suspend fun messages(context: Context, id: String): JSONObject =
        execute(context, "$API_PREFIX/messages/$id", "GET", null, true)
    suspend fun sendMessage(context: Context, id: String, body: String): JSONObject =
        execute(context, "$API_PREFIX/messages/$id", "POST", JSONObject().put("body", body.trim()), true)

"""
if anchor not in api: raise SystemExit("API anchor missing")
api = api.replace(anchor, methods + anchor, 1)
api = api.replace(
    '            "GET" -> builder.get()\n            else -> throw IllegalArgumentException("HTTP method is not supported")',
    '            "GET" -> builder.get()\n            "PATCH" -> builder.patch(body ?: ByteArray(0).toRequestBody(jsonMediaType))\n            "DELETE" -> builder.delete()\n            else -> throw IllegalArgumentException("HTTP method is not supported")'
)
api_path.write_text(api, encoding="utf-8")

dialog = r'''package com.playhub.games

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.text.font.FontWeight
import kotlinx.coroutines.launch

@Composable
fun ProfileSocialDialog(
    context: Context,
    initialUser: PlayHubUser?,
    onDismiss: () -> Unit,
    onSaved: (PlayHubUser) -> Unit
) {
    var displayName by remember(initialUser) { mutableStateOf(initialUser?.displayName.orEmpty()) }
    var username by remember(initialUser) { mutableStateOf(initialUser?.username.orEmpty()) }
    var bio by remember(initialUser) { mutableStateOf(initialUser?.bio.orEmpty()) }
    var friendName by remember { mutableStateOf("") }
    var data by remember { mutableStateOf(JSONObject()) }
    var selectedFriend by remember { mutableStateOf<JSONObject?>(null) }
    var messages by remember { mutableStateOf(JSONArray()) }
    var message by remember { mutableStateOf("") }
    var status by remember { mutableStateOf("نام کاربری یکتا و بیوگرافی خودت را تنظیم کن.") }
    var busy by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()

    suspend fun reload() { data = PlayHubApi.friends(context) }
    LaunchedEffect(Unit) {
        try { reload() } catch (e: Exception) { status = e.message ?: "دریافت دوستان ناموفق بود." }
    }

    AlertDialog(
        onDismissRequest = { if (!busy) onDismiss() },
        containerColor = Color(0xFF171F31),
        title = { Text("پروفایل و دوستان", color = Color(0xFFF4F6FB), fontWeight = FontWeight.Black) },
        text = {
            Column(Modifier.fillMaxWidth().heightIn(max = 540.dp).verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("پروفایل عمومی", color = Color(0xFF9B8CFF), fontSize = 12.sp, fontWeight = FontWeight.Bold)
                OutlinedTextField(displayName, { displayName = it.take(24) }, label = { Text("نام نمایشی") }, singleLine = true)
                OutlinedTextField(username, { username = it.take(20) }, label = { Text("نام کاربری") }, singleLine = true)
                OutlinedTextField(bio, { bio = it.take(160) }, label = { Text("بیوگرافی") }, minLines = 2)
                Button(
                    enabled = !busy,
                    onClick = { busy = true; scope.launch {
                        try { val u = PlayHubApi.updateProfile(context, displayName, username, bio); onSaved(u); status = "پروفایل ذخیره شد." }
                        catch (e: Exception) { status = e.message ?: "ذخیره پروفایل ناموفق بود." }
                        finally { busy = false }
                    } },
                    modifier = Modifier.fillMaxWidth(),
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF9B8CFF), contentColor = Color(0xFF0D1220))
                ) { Text("ذخیره پروفایل") }
                Text(status, color = Color(0xFFA5AFC3), fontSize = 10.sp)

                HorizontalDivider(color = Color(0xFF384139))
                Text("افزودن دوست با نام کاربری", color = Color(0xFF9B8CFF), fontSize = 12.sp, fontWeight = FontWeight.Bold)
                OutlinedTextField(friendName, { friendName = it.take(21) }, label = { Text("@username") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                Button(enabled = friendName.isNotBlank() && !busy, onClick = { busy = true; scope.launch {
                    try { PlayHubApi.sendFriendRequest(context, friendName); friendName = ""; status = "درخواست دوستی ارسال شد."; reload() }
                    catch (e: Exception) { status = e.message ?: "ارسال درخواست ناموفق بود." }
                    finally { busy = false }
                } }, modifier = Modifier.fillMaxWidth(), colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF9B8CFF), contentColor = Color(0xFF0D1220))) { Text("ارسال درخواست دوستی") }

                HorizontalDivider(color = Color(0xFF384139))
                Text("درخواست‌های دریافتی", color = Color(0xFF9B8CFF), fontSize = 12.sp, fontWeight = FontWeight.Bold)
                val incoming = data.optJSONArray("incoming") ?: JSONArray()
                if (incoming.length() == 0) Text("درخواستی نداری.", color = Color(0xFFA5AFC3), fontSize = 11.sp)
                for (i in 0 until incoming.length()) {
                    val item = incoming.optJSONObject(i) ?: continue
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text(item.optString("display_name", "بازیکن"), color = Color(0xFFF4F6FB), fontSize = 11.sp, modifier = Modifier.weight(1f))
                        TextButton(onClick = { scope.launch { try { PlayHubApi.respondFriendRequest(context, item.optString("id"), "accept"); reload() } catch (e: Exception) { status = e.message ?: "خطا" } } }) { Text("تأیید", color = Color(0xFF9B8CFF)) }
                        TextButton(onClick = { scope.launch { try { PlayHubApi.respondFriendRequest(context, item.optString("id"), "reject"); reload() } catch (e: Exception) { status = e.message ?: "خطا" } } }) { Text("رد", color = Color(0xFFFFB66D)) }
                    }
                }

                HorizontalDivider(color = Color(0xFF384139))
                Text("دوستان", color = Color(0xFF9B8CFF), fontSize = 12.sp, fontWeight = FontWeight.Bold)
                val friends = data.optJSONArray("friends") ?: JSONArray()
                if (friends.length() == 0) Text("هنوز دوستی اضافه نکرده‌ای.", color = Color(0xFFA5AFC3), fontSize = 11.sp)
                for (i in 0 until friends.length()) {
                    val item = friends.optJSONObject(i) ?: continue
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text(item.optString("display_name", "بازیکن"), color = Color(0xFFF4F6FB), fontSize = 11.sp, modifier = Modifier.weight(1f))
                        TextButton(onClick = { selectedFriend = item; scope.launch {
                            try { messages = PlayHubApi.messages(context, item.optString("id")).optJSONArray("messages") ?: JSONArray() }
                            catch (e: Exception) { status = e.message ?: "دریافت پیام ناموفق بود." }
                        } }) { Text("پیام", color = Color(0xFF9B8CFF)) }
                        TextButton(onClick = { scope.launch { try { PlayHubApi.removeFriend(context, item.optString("id")); selectedFriend = null; reload() } catch (e: Exception) { status = e.message ?: "خطا" } } }) { Text("حذف", color = Color(0xFFFFB66D)) }
                    }
                }
                if (selectedFriend != null) {
                    HorizontalDivider(color = Color(0xFF384139))
                    Text("گفتگو با " + selectedFriend!!.optString("display_name"), color = Color(0xFF9B8CFF), fontSize = 12.sp, fontWeight = FontWeight.Bold)
                    for (i in 0 until messages.length()) {
                        val item = messages.optJSONObject(i) ?: continue
                        Text(item.optString("body"), color = Color(0xFFF4F6FB), fontSize = 11.sp, modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(10.dp)).background(Color(0xFF202B40)).padding(9.dp))
                    }
                    OutlinedTextField(message, { message = it.take(1000) }, label = { Text("پیام") }, minLines = 2, modifier = Modifier.fillMaxWidth())
                    Button(enabled = message.isNotBlank() && !busy, onClick = { val body = message.trim(); busy = true; scope.launch {
                        try { PlayHubApi.sendMessage(context, selectedFriend!!.optString("id"), body); message = ""; messages = PlayHubApi.messages(context, selectedFriend!!.optString("id")).optJSONArray("messages") ?: JSONArray() }
                        catch (e: Exception) { status = e.message ?: "ارسال پیام ناموفق بود." }
                        finally { busy = false }
                    } }, modifier = Modifier.fillMaxWidth(), colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF9B8CFF), contentColor = Color(0xFF0D1220))) { Text("ارسال پیام") }
                }
            }
        },
        confirmButton = { TextButton(onClick = onDismiss) { Text("بستن", color = Color(0xFF9B8CFF)) } }
    )
}
'''
(root / "ProfileSocialDialog.kt").write_text(dialog, encoding="utf-8")

main = main_path.read_text(encoding="utf-8")
main = main.replace("private val Ink = Color(0xFF101411)", "private val Ink = Color(0xFF0D1220)")
main = main.replace("private val Panel = Color(0xFF191F1B)", "private val Panel = Color(0xFF171F31)")
main = main.replace("private val PanelSoft = Color(0xFF202821)", "private val PanelSoft = Color(0xFF202B40)")
main = main.replace("private val Lime = Color(0xFFC9F269)", "private val Lime = Color(0xFF9B8CFF)")
main = main.replace("private val Paper = Color(0xFFF3F2E9)", "private val Paper = Color(0xFFF4F6FB)")
main = main.replace("private val Muted = Color(0xFF9DA69C)", "private val Muted = Color(0xFFA5AFC3)")
main = main.replace("private val Coral = Color(0xFFFF8068)", "private val Coral = Color(0xFFFFB66D)")
main = main.replace("private val Blue = Color(0xFF9BC9FF)", "private val Blue = Color(0xFF62D8D0)")
main = main.replace(
    '    var currentUser by remember { mutableStateOf<String?>(null) }',
    '    var currentUser by remember { mutableStateOf<String?>(null) }\n    var profileData by remember { mutableStateOf<PlayHubUser?>(null) }\n    var profileOpen by remember { mutableStateOf(false) }'
)
main = main.replace(
    '            if (user.provider == "telegram") currentUser = user.displayName',
    '            if (user.provider == "telegram") { currentUser = user.displayName; profileData = user }'
)
main = main.replace(
    '    BackHandler(enabled = selected != null || showLogin) {',
    '    LaunchedEffect(currentUser) { if (currentUser != null) { try { profileData = PlayHubApi.me(appContext) } catch (_: Exception) { } } }\n\n    BackHandler(enabled = selected != null || showLogin) {'
)
main = main.replace(
    '    BackHandler(enabled = selected != null || showLogin) {\n        selected = null\n        showLogin = false\n    }',
    '    BackHandler(enabled = selected != null || showLogin || profileOpen) {\n        selected = null\n        showLogin = false\n        profileOpen = false\n    }'
)
main = main.replace(
    '                Header(onLogin = { showLogin = true }, loggedInName = currentUser)',
    '                Header(onLogin = { showLogin = true }, loggedInName = currentUser, onProfile = { profileOpen = true })'
)
main = main.replace(
    '            if (showLogin) TelegramLoginDialog(',
    '            if (profileOpen && currentUser != null) ProfileSocialDialog(context = appContext, initialUser = profileData, onDismiss = { profileOpen = false }, onSaved = { updated -> profileData = updated; currentUser = updated.displayName })\n            if (showLogin) TelegramLoginDialog('
)
main = main.replace(
    'private fun Header(onLogin: () -> Unit, loggedInName: String?) {',
    'private fun Header(onLogin: () -> Unit, loggedInName: String?, onProfile: () -> Unit) {'
)
main = main.replace(
    '        TextButton(onClick = onLogin, colors = ButtonDefaults.textButtonColors(containerColor = Lime, contentColor = Ink)) {',
    '        if (loggedInName == null) TextButton(onClick = onLogin, colors = ButtonDefaults.textButtonColors(containerColor = Lime, contentColor = Ink)) {'
),
    '        if (loggedInName != null) TextButton(onClick = onProfile, colors = ButtonDefaults.textButtonColors(containerColor = PanelSoft, contentColor = Lime)) { Icon(Icons.Default.AccountCircle, null); Text("پروفایل", fontSize = 11.sp) }\n        TextButton(onClick = onLogin, colors = ButtonDefaults.textButtonColors(containerColor = Lime, contentColor = Ink)) {'
)
if "ProfileSocialDialog(context = appContext" not in main:
    raise SystemExit("Native profile dialog insertion failed")
main_path.write_text(main, encoding="utf-8")
print("Native profile, friends, and private-message UI patch applied.")
