(() => {
  const API = "https://playhub-api.seiedh51214.workers.dev";
  const PROGRESSION_API = "https://playhub-progression.seiedh51214.workers.dev";
  const $ = (id) => document.getElementById(id);
  const AUTH_SCHEMA_VERSION = "2026.12.21.2";
  const savedAuthVersion = localStorage.getItem("playhub_auth_version");
  let token = localStorage.getItem("playhub_token") || "";
  if (savedAuthVersion !== AUTH_SCHEMA_VERSION) { token = ""; localStorage.removeItem("playhub_token"); localStorage.setItem("playhub_auth_version", AUTH_SCHEMA_VERSION); }
  let socket = null;
  let botSockets = [];
  let roomHeartbeat = null;
  let roomReconnectTimer = null;
  let roomReconnectAttempts = 0;
  let activeRoom = null;
  let roomActionBusy = false;
  let currentUser = null;
  let botUrl = "";
  let claimedProgressRoom = null;
  const MY_GAMES_KEY = "playhub_active_games_v1";
  const labels = { uno: "اونو", chess: "شطرنج" };

  function toast(message) {
    const el = $("toast");
    el.textContent = message;
    el.classList.add("show");
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => el.classList.remove("show"), 2800);
  }
  function log(message) {
    const el = $("liveLog");
    if (!el) return;
    el.textContent += "\n" + message;
    el.scrollTop = el.scrollHeight;
  }
  async function api(path, options = {}, authToken = token) {
    const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
    if (authToken) headers.Authorization = "Bearer " + authToken;
    const response = await fetch(API + path, { ...options, headers });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) { const error = new Error(data.error || ("خطای سرور: " + response.status)); error.status = response.status; throw error; }
    return data;
  }
  async function checkServer() {
    try {
      await api("/health");
      $("apiDot").className = "ok";
      $("apiStatus").textContent = "سرور آنلاین است";
      return true;
    } catch {
      $("apiDot").className = "bad";
      $("apiStatus").textContent = "ارتباط با سرور برقرار نشد";
      return false;
    }
  }
  function setAccount(user) {
    currentUser = user;
    $("accountStatus").textContent = "وارد شدی: " + (user.displayName || "کاربر PlayHub");
    document.querySelector(".account-panel")?.classList.add("hidden");
    $("profileMenuBtn").classList.remove("hidden");
    refreshSocial();
    $("loginBtn").textContent = "ورود انجام شد";
    $("loginBtn").disabled = true;
    $("requestCodeBtn").disabled = true;
    $("loginPhone").disabled = true;
    $("loginCode").disabled = true;
    $("telegramBotLink").setAttribute("aria-disabled", "true");
    loadProfile();
    refreshRooms();
    renderMyGames();
  }
  function logoutAccount() {
    try { if (socket) socket.close(1000, "user_logout"); } catch (e) {}
    botSockets.forEach(ws => { try { ws.close(1000, "user_logout"); } catch (e) {} });
    socket = null; botSockets = []; activeRoom = null; token = ""; currentUser = null;
    localStorage.removeItem("playhub_token");
    document.querySelector(".account-panel")?.classList.remove("hidden");
    $("profileMenuBtn")?.classList.add("hidden");
    $("loginBtn").textContent = "تأیید کد و ورود"; $("loginBtn").disabled = false;
    $("requestCodeBtn").disabled = false; $("loginPhone").disabled = false; $("loginCode").disabled = false;
    $("accountStatus").textContent = "از حساب خارج شدی. برای ورود دوباره، کد تلگرام را دریافت کن.";
    closeProfileDrawer(); toast("با موفقیت از حساب خارج شدی.");
  }
  async function progressionApi(path, options = {}) {
    const response = await fetch(PROGRESSION_API + path, {
      ...options,
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + token, ...(options.headers || {}) }
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "دریافت اطلاعات پیشرفت ناموفق بود.");
    return data;
  }
  async function loadProgression() {
    if (!token) return;
    try {
      const data = await progressionApi("/api/progression");
      const p = data.progress || {};
      const stats = [["سطح",p.level||1],["تجربه",(p.xp||0)+" XP"],["رتبه","#"+(p.rank||"—")],["برد",p.wins||0]];
      const summary = $("progressSummary"); summary.replaceChildren();
      stats.forEach(([label,value]) => {
        const item=socialNode("div","progress-stat");
        item.append(socialNode("strong","",String(value)),socialNode("small","",label));
        summary.append(item);
      });
      const bar=socialNode("div","progress-level"), fill=socialNode("span");
      fill.style.width=(p.levelProgress||0)+"%"; bar.append(fill); summary.append(bar);
      const names={first_game:"اولین بازی",first_win:"اولین پیروزی",ten_games:"ده بازی",five_wins:"پنج پیروزی",xp_500:"۵۰۰ تجربه"};
      const badges=$("progressBadges"); badges.replaceChildren();
      (p.badges||[]).forEach(b=>badges.append(socialNode("span","progress-badge","🏅 "+(names[b.badge_id]||b.badge_id))));
      if(!(p.badges||[]).length) badges.append(socialNode("small","hint","با بازی‌های آنلاین نشان افتخار بگیر."));
    } catch(e) { $("progressSummary").textContent=e.message; }
  }
  async function loadLeaderboard() {
    const button=$("leaderboardBtn"); button.disabled=true;
    try {
      const data=await progressionApi("/api/leaderboard"), list=$("leaderboardList");
      list.replaceChildren();
      (data.leaderboard||[]).forEach(row=>{
        const item=socialNode("div","leaderboard-row");
        item.append(socialNode("span","leaderboard-rank","#"+row.rank));
        const person=socialNode("div");
        person.append(socialNode("strong","",row.displayName||"بازیکن PlayHub"));
        person.append(socialNode("small","","سطح "+row.level+" · "+row.wins+" برد"));
        item.append(person,socialNode("span","leaderboard-xp",row.xp+" XP")); list.append(item);
      });
      if(!list.childElementCount) list.append(socialNode("div","empty","هنوز رتبه‌ای ثبت نشده است."));
      list.classList.toggle("hidden");
      button.textContent=list.classList.contains("hidden")?"مشاهده جدول رتبه‌بندی":"بستن جدول رتبه‌بندی";
    } catch(e) { toast(e.message); }
    finally { button.disabled=false; }
  }

  async function loadProfile() {
    try {
      const data = await api("/api/v1/me");
      currentUser = data.user;
      $("profileDisplayName").value = data.user.displayName || "";
      $("profileUsername").value = data.user.username || "";
      $("profileBio").value = data.user.bio || "";
      updateProfileSummary(data.user);
      loadProgression();
      $("profileStatus").textContent = data.user.username
        ? "نام کاربری فعلی: @" + data.user.username
        : "هنوز نام کاربری انتخاب نکرده‌ای. یک نام یکتا انتخاب کن.";
    } catch (e) {
      $("profileStatus").textContent = e.message;
    }
  }
  async function saveProfile() {
    const button = $("saveProfileBtn");
    button.disabled = true;
    try {
      const data = await api("/api/v1/me/profile", {
        method: "PATCH",
        body: JSON.stringify({
          displayName: $("profileDisplayName").value.trim(),
          username: $("profileUsername").value.trim(),
          bio: $("profileBio").value.trim()
        })
      });
      currentUser = data.user;
      $("profileDisplayName").value = data.user.displayName || "";
      $("profileUsername").value = data.user.username || "";
      $("profileBio").value = data.user.bio || "";
      $("profileStatus").textContent = "پروفایل ذخیره شد. نام کاربری: @" + (data.user.username || "انتخاب نشده");
      $("accountStatus").textContent = "وارد شدی: " + data.user.displayName;
      updateProfileSummary(data.user);
      toast("پروفایل با موفقیت ذخیره شد");
    } catch (e) {
      $("profileStatus").textContent = e.message;
      toast(e.message);
    } finally {
      button.disabled = false;
    }
  }

  let activeFriend = null;
  function updateProfileSummary(user) {
    const name = user.displayName || "بازیکن PlayHub";
    const username = user.username ? "@" + user.username : "نام کاربری انتخاب نشده";
    const bio = user.bio || "هنوز بیوگرافی ثبت نشده است.";
    $("headerDisplayName").textContent = name;
    $("headerUsername").textContent = username;
    $("profileAvatar").textContent = (name.trim()[0] || "P").toUpperCase();
    $("drawerAvatar").textContent = (name.trim()[0] || "P").toUpperCase();
    $("drawerDisplayName").textContent = name;
    $("drawerUsername").textContent = username;
    $("drawerBio").textContent = bio;
  }
  function openProfileDrawer() {
    if (!token) return toast("ابتدا با تلگرام وارد شو");
    $("profileDrawer").classList.remove("hidden");
    $("profileDrawer").setAttribute("aria-hidden", "false");
    document.body.classList.add("drawer-open");
    refreshSocial();
    loadProgression();
  }
  function closeProfileDrawer() {
    $("profileDrawer").classList.add("hidden");
    $("profileDrawer").setAttribute("aria-hidden", "true");
    document.body.classList.remove("drawer-open");
  }
  function socialNode(tag, className, value) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (value !== undefined) el.textContent = value;
    return el;
  }
  async function refreshSocial() {
    if (!token) return;
    try {
      const data = await api("/api/v1/friends");
      const friends = $("friendsList"), incoming = $("incomingRequests");
      friends.replaceChildren(); incoming.replaceChildren();
      $("friendsCount").textContent = (data.friends || []).length + " دوست";
      if (!data.friends?.length) friends.append(socialNode("div","empty","هنوز دوستی اضافه نکرده‌ای."));
      (data.friends || []).forEach(person => {
        const row=socialNode("div","social-person");
        row.append(socialNode("div","person-avatar",(person.display_name || "P")[0]));
        const info=socialNode("div","person-info");
        info.append(socialNode("strong","",person.display_name || "بازیکن PlayHub"));
        info.append(socialNode("small","",person.username ? "@"+person.username : "بدون نام کاربری"));
        const actions=socialNode("div","person-actions");
        const profile=socialNode("button","button ghost","پروفایل");
        profile.addEventListener("click",()=>showPublicProfile(person.username));
        const message=socialNode("button","button secondary","پیام");
        message.addEventListener("click",()=>openChat(person));
        const remove=socialNode("button","button ghost","حذف");
        remove.addEventListener("click",()=>removeFriend(person.id));
        actions.append(profile,message,remove);row.append(info,actions);friends.append(row);
      });
      if (!data.incoming?.length) incoming.append(socialNode("div","empty","درخواست دریافتی وجود ندارد."));
      (data.incoming || []).forEach(request=>{
        const row=socialNode("div","social-person");
        row.append(socialNode("div","person-avatar",(request.display_name || "P")[0]));
        const info=socialNode("div","person-info");
        info.append(socialNode("strong","",request.display_name || "بازیکن PlayHub"));
        info.append(socialNode("small","",request.username ? "@"+request.username : ""));
        const actions=socialNode("div","person-actions");
        const accept=socialNode("button","button secondary","تأیید");
        accept.addEventListener("click",()=>respondFriendRequest(request.id,"accept"));
        const reject=socialNode("button","button ghost","رد");
        reject.addEventListener("click",()=>respondFriendRequest(request.id,"reject"));
        actions.append(accept,reject);row.append(info,actions);incoming.append(row);
      });
      (data.outgoing || []).forEach(request=>{
        const row=socialNode("div","social-person");
        row.append(socialNode("div","person-avatar",(request.display_name || "P")[0]));
        const info=socialNode("div","person-info");
        info.append(socialNode("strong","","در انتظار پاسخ"));
        info.append(socialNode("small","",request.username ? "@"+request.username : ""));
        row.append(info);friends.append(row);
      });
    } catch(e) {
      $("friendsStatus").textContent = e.message || "دریافت فهرست دوستان ناموفق بود.";
    }
  }
  async function addFriend() {
    const username=$("friendUsernameInput").value.trim().replace(/^@/,"");
    if(!username) return toast("نام کاربری دوستت را وارد کن");
    $("sendFriendRequestBtn").disabled=true;
    try {
      await api("/api/v1/friends/requests",{method:"POST",body:JSON.stringify({username})});
      $("friendUsernameInput").value="";
      $("friendsStatus").textContent="درخواست دوستی ارسال شد.";
      toast("درخواست دوستی ارسال شد");
      refreshSocial();
    } catch(e) { $("friendsStatus").textContent=e.message; toast(e.message); }
    finally { $("sendFriendRequestBtn").disabled=false; }
  }
  async function respondFriendRequest(id,action) {
    try {
      await api("/api/v1/friends/requests/"+encodeURIComponent(id),{method:"PATCH",body:JSON.stringify({action})});
      toast(action==="accept"?"درخواست پذیرفته شد":"درخواست رد شد");
      refreshSocial();
    } catch(e) { toast(e.message); }
  }
  async function removeFriend(id) {
    if(!confirm("این کاربر از فهرست دوستانت حذف شود؟")) return;
    try { await api("/api/v1/friends/"+encodeURIComponent(id),{method:"DELETE"}); toast("دوست حذف شد"); if(activeFriend?.id===id) closeChat(); refreshSocial(); }
    catch(e) { toast(e.message); }
  }
  async function showPublicProfile(username) {
    if(!username) return toast("این کاربر هنوز نام کاربری ندارد");
    try {
      const data=await api("/api/v1/profiles/"+encodeURIComponent(username));
      const p=data.profile;
      alert((p.displayName||"بازیکن PlayHub")+"\n@"+p.username+"\n\n"+(p.bio||"بدون بیوگرافی"));
    } catch(e) { toast(e.message); }
  }
  async function openChat(person) {
    activeFriend=person;
    $("chatWithLabel").textContent=person.display_name || person.username || "گفتگو";
    $("messageInput").disabled=false;$("sendMessageBtn").disabled=false;
    await refreshMessages();
  }
  function closeChat() {
    activeFriend=null;
    $("chatWithLabel").textContent="یک دوست را انتخاب کن";
    $("messageInput").disabled=true;$("sendMessageBtn").disabled=true;
    $("messageList").replaceChildren(socialNode("div","empty","برای شروع گفتگو، یکی از دوستانت را انتخاب کن."));
  }
  async function refreshMessages() {
    if(!activeFriend) return;
    try {
      const data=await api("/api/v1/messages/"+encodeURIComponent(activeFriend.id));
      const list=$("messageList");list.replaceChildren();
      if(!data.messages?.length) list.append(socialNode("div","empty","هنوز پیامی ردوبدل نشده است."));
      (data.messages||[]).forEach(message=>{
        const bubble=socialNode("div","message-bubble"+(message.sender_user_id===currentUser?.id?" mine":""),message.body);
        const time=new Date(message.created_at).toLocaleString("fa-IR",{hour:"2-digit",minute:"2-digit",month:"2-digit",day:"2-digit"});
        bubble.append(socialNode("small","",time));list.append(bubble);
      });
      list.scrollTop=list.scrollHeight;
    } catch(e) { $("messageList").textContent=e.message; }
  }
  async function sendMessage(event) {
    event.preventDefault();
    const body=$("messageInput").value.trim();
    if(!activeFriend || !body) return;
    $("sendMessageBtn").disabled=true;
    try {
      await api("/api/v1/messages/"+encodeURIComponent(activeFriend.id),{method:"POST",body:JSON.stringify({body})});
      $("messageInput").value="";
      await refreshMessages();
    } catch(e) { toast(e.message); }
    finally { $("sendMessageBtn").disabled=false; }
  }

  function normalizePhoneDigits(value) {
    return String(value)
      .replace(/[۰-۹]/g, digit => String(digit.charCodeAt(0) - 1776))
      .replace(/[٠-٩]/g, digit => String(digit.charCodeAt(0) - 1632))
      .replace(/[^0-9]/g, "")
      .slice(0, 16);
  }
  function normalizeDigits(value) {
    return String(value)
      .replace(/[۰-۹]/g, digit => String(digit.charCodeAt(0) - 1776))
      .replace(/[٠-٩]/g, digit => String(digit.charCodeAt(0) - 1632))
      .replace(/\D/g, "")
      .slice(0, 8);
  }
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  async function requestTelegramCode() {
    const phone = normalizePhoneDigits($("loginPhone").value);
    if (!/^09\d{9}$/.test(phone)) return toast("شماره موبایل باید با 09 شروع شود و ۱۱ رقم باشد");
    $("requestCodeBtn").disabled = true;
    $("accountStatus").textContent = "در حال ایجاد درخواست ورود امن...";
    try {
      const data = await api("/api/v1/auth/telegram/request", {
        method: "POST",
        body: JSON.stringify({ phone })
      });
      botUrl = data.botUrl;
      $("telegramBotLink").href = botUrl;
      $("telegramBotLink").setAttribute("aria-disabled", "false");
      $("accountStatus").textContent = "درخواست ثبت شد. ربات را باز کن، Start را بزن و شماره خودت را تأیید کن. کد ورود به همان ربات ارسال می‌شود.";
      toast("درخواست ورود ساخته شد؛ ربات را باز کن");
    } catch (e) {
      $("accountStatus").textContent = e.message;
      toast(e.message);
    } finally {
      $("requestCodeBtn").disabled = false;
    }
  }
  async function login() {
    const code = normalizeDigits($("loginCode").value);
    if (!/^\d{8}$/.test(code)) return toast("کد ورود باید ۸ رقم باشد");
    $("loginBtn").disabled = true;
    try {
      const data = await api("/api/v1/auth/telegram/verify", {
        method: "POST",
        body: JSON.stringify({ code })
      });
      token = data.accessToken;
      localStorage.setItem("playhub_token", token);
      setAccount(data.user);
      toast("ورود با موفقیت انجام شد");
    } catch (e) {
      toast(e.message);
      $("loginBtn").disabled = false;
    }
  }
  async function refreshRooms() {
    if (!token) return;
    try {
      const data = await api("/api/v1/rooms");
      const list = $("roomsList");
      list.replaceChildren();
      // Full waiting rooms cannot accept another player. They commonly remain
      // after a bot socket failed to connect, so never advertise them as joinable.
      const availableRooms = (data.rooms || []).filter((room) =>
        Number(room.player_count) < Number(room.max_players)
      );
      if (!availableRooms.length) {
        list.append(document.createElement("div"));
        list.firstChild.className = "empty";
        list.firstChild.textContent = "فعلاً اتاق عمومیِ قابل‌پیوستن وجود ندارد. اولین اتاق را تو بساز!";
        return;
      }
      for (const room of availableRooms) {
        const row = document.createElement("div");
        row.className = "room-item";
        const info = document.createElement("div");
        info.className = "room-info";
        const title = document.createElement("strong");
        title.textContent = labels[room.game_type] || room.game_type;
        const meta = document.createElement("small");
        meta.textContent = room.player_count + " از " + room.max_players + " بازیکن";
        info.append(title, meta);
        const button = document.createElement("button");
        button.className = "button secondary small";
        button.textContent = "پیوستن";
        button.addEventListener("click", () => joinRoom(room.id));
        row.append(info, button);
        list.append(row);
      }
    } catch (e) {
      $("roomsList").textContent = "خطا در دریافت اتاق‌ها: " + e.message;
    }
  }

  function readMyGames() {
    try { return JSON.parse(localStorage.getItem(MY_GAMES_KEY) || "[]").filter(x => x && x.id && x.gameType); } catch { return []; }
  }
  function saveMyGame(id, gameType, visibility) {
    const games = readMyGames().filter(x => x.id !== id);
    games.unshift({ id, gameType, visibility: visibility || "public", updatedAt: Date.now() });
    localStorage.setItem(MY_GAMES_KEY, JSON.stringify(games.slice(0, 12)));
    renderMyGames();
  }
  function removeMyGame(id) {
    localStorage.setItem(MY_GAMES_KEY, JSON.stringify(readMyGames().filter(x => x.id !== id)));
    renderMyGames();
  }
  function renderMyGames() {
    const panel = $("myGamesPanel"), list = $("myGamesList");
    if (!panel || !list || !token) return;
    const games = readMyGames();
    panel.classList.toggle("hidden", games.length === 0);
    list.replaceChildren();
    games.forEach(game => {
      const row = socialNode("div", "room-item"), info = socialNode("div", "room-info"), actions = socialNode("div", "person-actions");
      info.append(socialNode("strong", "", (labels[game.gameType] || "بازی") + (game.visibility === "private" ? " · خصوصی" : game.visibility === "bot" ? " · با ربات" : "")));
      info.append(socialNode("small", "", "شناسه: " + game.id));
      const resume = socialNode("button", "button secondary small", "ادامه بازی");
      resume.addEventListener("click", () => { if (activeRoom === game.id && socket?.readyState === WebSocket.OPEN) showGameScreen(); else joinRoom(game.id); });
      const remove = socialNode("button", "button ghost small", "حذف از فهرست");
      remove.addEventListener("click", () => removeMyGame(game.id));
      actions.append(resume, remove); row.append(info, actions); list.append(row);
    });
    if (!games.length) list.append(socialNode("div", "empty", "هنوز بازی فعالی ثبت نشده است."));
  }
  function showGameScreen() {
    document.body.classList.add("game-active");
    $("livePanel").classList.remove("hidden");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function backToHome() {
    document.body.classList.remove("game-active");
    refreshRooms(); renderMyGames();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function addRoomChatMessage(message) {
    const list = $("roomChatMessages"); if (!list) return;
    if (list.querySelector(".empty")) list.replaceChildren();
    const item = socialNode("div", "room-chat-message" + (message.userId === currentUser?.id ? " mine" : ""));
    item.append(socialNode("strong", "", message.displayName || "بازیکن"));
    item.append(socialNode("span", "", message.text || message.emoji || ""));
    item.append(socialNode("small", "", new Date(message.createdAt || Date.now()).toLocaleTimeString("fa-IR", {hour:"2-digit",minute:"2-digit"})));
    list.append(item); while (list.children.length > 100) list.firstChild.remove(); list.scrollTop = list.scrollHeight;
  }
  function sendRoomChat(event) {
    event.preventDefault(); const text = $("roomChatInput").value.trim();
    if (!text || !socket || socket.readyState !== WebSocket.OPEN) return toast("اتصال بازی برقرار نیست");
    socket.send(JSON.stringify({ type: "chat", text })); $("roomChatInput").value = "";
  }
  function sendRoomReaction(emoji) {
    if (!socket || socket.readyState !== WebSocket.OPEN) return toast("اتصال بازی برقرار نیست");
    socket.send(JSON.stringify({ type: "reaction", emoji }));
  }

  function closeSockets() {
    if (roomHeartbeat) clearInterval(roomHeartbeat);
    if (roomReconnectTimer) clearTimeout(roomReconnectTimer);
    roomHeartbeat = null;
    roomReconnectTimer = null;
    roomReconnectAttempts = 0;
    const current = socket;
    socket = null;
    if (current) { try { current.close(1000, "room_switch"); } catch {} }
    botSockets.forEach((ws) => { try { ws.close(1000, "room_switch"); } catch {} });
    botSockets = [];
  }
  function setRoomActionBusy(value) {
    roomActionBusy = value;
    document.querySelectorAll(".create-room,.create-bot,.create-private,#joinBtn,.room-item button").forEach(button => {
      button.disabled = value;
      button.setAttribute("aria-busy", value ? "true" : "false");
    });
    const status = $("roomActionStatus");
    if (status) {
      status.classList.toggle("hidden", !value);
      status.textContent = value ? "در حال اتصال به بازی؛ لطفاً چند لحظه صبر کن..." : "";
    }
  }
  async function createRoom(gameType, withBot = false, isPrivate = false) {
    if (roomActionBusy) return;
    if (!token) return toast("ابتدا با تلگرام وارد PlayHub شو");
    setRoomActionBusy(true);
    try {
      closeSockets();
      const maxPlayers = gameType === "chess" ? 2 : 4;
      const data = await api("/api/v1/rooms", {
        method: "POST",
        body: JSON.stringify({ gameType, maxPlayers, visibility: (withBot || isPrivate) ? "private" : "public" })
      });
      let bots = [];
      if (withBot) {
        const botData = await api("/api/v1/rooms/" + encodeURIComponent(data.room.id) + "/bot", {
          method: "POST",
          body: JSON.stringify({ count: 1 })
        });
        bots = botData.bots || [];
      }
      saveMyGame(data.room.id, gameType, withBot ? "bot" : isPrivate ? "private" : "public");
      for (const bot of bots) await connectBot(data.room.id, bot);
      await connectRoom(data.room.id, gameType);
      refreshRooms();
    } catch (e) {
      closeSockets();
      toast(e.message);
      log("ساخت اتاق ناموفق بود: " + e.message);
    } finally {
      setRoomActionBusy(false);
    }
  }
  async function joinRoom(id) {
    if (roomActionBusy) return;
    if (!token) return toast("ابتدا با تلگرام وارد PlayHub شو");
    setRoomActionBusy(true);
    try {
      closeSockets();
      let data;
      try {
        data = await api("/api/v1/rooms/" + encodeURIComponent(id) + "/join", {
          method: "POST",
          body: "{}"
        });
      } catch (joinError) {
        // The current Worker only permits a fresh join while a room is waiting.
        // Existing members can still request a WebSocket ticket for an active room.
        const saved = readMyGames().find(x => x.id === id);
        if (joinError.status !== 404 || !saved?.gameType) throw joinError;
        await connectRoom(id, saved.gameType);
        return;
      }
      const gameType = data.room.gameType || data.room.game_type;
      saveMyGame(data.room.id, gameType, readMyGames().find(x => x.id === data.room.id)?.visibility || "public");
      await connectRoom(data.room.id, gameType);
    } catch (e) {
      closeSockets();
      toast(e.message);
      log("ورود به اتاق ناموفق بود: " + e.message);
    } finally {
      setRoomActionBusy(false);
    }
  }
  function sendGameAction(action) {
    if (!socket || socket.readyState !== WebSocket.OPEN) return toast("اتصال بازی برقرار نیست");
    socket.send(JSON.stringify({
      type: "action",
      actionId: (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random()),
      action
    }));
  }
  async function connectRoom(id, gameType) {
    activeRoom = id;
    saveMyGame(id, gameType, readMyGames().find(x => x.id === id)?.visibility || "public");
    $("roomChatMessages").replaceChildren(socialNode("div", "empty", "در انتظار پیام‌های بازیکنان..."));
    showGameScreen();
    $("liveTitle").textContent = "اتاق " + (labels[gameType] || "بازی");
    $("liveRoomId").textContent = id;
    $("liveStatus").textContent = "در حال اتصال";
    $("liveLog").textContent = "درخواست اتصال زنده ارسال شد...";
    // Always paint a real game surface immediately; never leave the board blank
    // while the ticket or the first WebSocket event is in flight.
    const renderer = window.PlayHubGameUI;
    if (renderer && typeof renderer.renderPreview === "function") {
      renderer.renderPreview(gameType);
    } else {
      $("gameBoard").textContent = "صفحه بازی بارگذاری نشد؛ فایل رابط بازی در دسترس نیست.";
      log("خطای رابط بازی: PlayHubGameUI یا renderPreview بارگذاری نشده است");
    }
    if (roomReconnectTimer) clearTimeout(roomReconnectTimer);
    roomReconnectTimer = null;
    let connected = false;
    let lastConnectError = null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      let roomSocket = null;
      try {
        const ticket = await api("/api/v1/rooms/" + encodeURIComponent(id) + "/ticket", {
          method: "POST",
          body: "{}"
        });
        if (!ticket.websocketUrl || !ticket.websocketUrl.startsWith("wss://")) {
          throw new Error("نشانی اتصال امن بازی از سرور دریافت نشد");
        }
        roomSocket = new WebSocket(ticket.websocketUrl);
        socket = roomSocket;
        await new Promise((resolve, reject) => {
          let settled = false;
          const finish = (error) => {
            if (settled) return;
            settled = true;
            clearTimeout(timeout);
            error ? reject(error) : resolve();
          };
          const timeout = setTimeout(() => finish(new Error("اتصال به سرور بازی بیش از ۱۵ ثانیه طول کشید")), 15000);
          roomSocket.addEventListener("open", () => {
            if (socket !== roomSocket || activeRoom !== id) {
              finish(new Error("درخواست اتصال اتاق لغو شد"));
              return;
            }
            $("liveStatus").textContent = "متصل";
            log("اتصال زنده برقرار شد");
            if (roomHeartbeat) clearInterval(roomHeartbeat);
            roomHeartbeat = setInterval(() => {
              if (socket === roomSocket && roomSocket.readyState === WebSocket.OPEN) {
                try { roomSocket.send(JSON.stringify({ type: "ping" })); } catch {}
              }
            }, 25000);
            roomReconnectAttempts = 0;
            finish();
          }, { once: true });
          roomSocket.addEventListener("message", (event) => {
            if (socket !== roomSocket || activeRoom !== id) return;
            try {
              const data = JSON.parse(event.data);
              if (data.type === "pong") return;
              if (data.type === "connected") log("به اتاق بازی متصل شدی");
              else if (data.type === "chat_message" || data.type === "reaction") addRoomChatMessage(data);
              else if (data.type === "waiting") {
                window.PlayHubGameUI?.renderPreview(data.gameType || gameType || "chess");
                $("liveStatus").textContent = "در انتظار بازیکن (" + data.players + "/" + data.required + ")";
                log("در انتظار بازیکن دیگر (" + data.players + "/" + data.required + ")");
              } else if (data.type === "presence") {
                $("liveStatus").textContent = "بازیکنان آنلاین: " + data.online;
              } else if (data.type === "game_state") {
                $("liveStatus").textContent = "بازی در حال اجرا";
                if (typeof window.PlayHubGameUI?.render === "function") {
                  window.PlayHubGameUI.render(data, currentUser?.id, sendGameAction);
                } else {
                  $("gameBoard").textContent = "وضعیت بازی دریافت شد، اما فایل نمایش بازی بارگذاری نشده است.";
                  log("خطای رابط بازی: تابع render پیدا نشد");
                }
                if (data.winner && activeRoom && token && claimedProgressRoom !== activeRoom) {
                  claimedProgressRoom = activeRoom;
                  setTimeout(async () => {
                    try {
                      const reward = await progressionApi("/api/claim", { method:"POST", body:JSON.stringify({roomId:activeRoom}) });
                      if (reward.award?.eligible) { toast("بازی ثبت شد؛ امتیاز تجربه به‌روز شد."); loadProgression(); }
                    } catch(e) { claimedProgressRoom = null; log("ثبت امتیاز بازی: "+e.message); }
                  }, 1400);
                }
              } else if (data.type === "error") {
                log("خطای بازی: " + data.error);
                toast("حرکت انجام نشد: " + data.error);
              } else if (data.type === "action_ack") {
                // The server accepted the move; the next game_state carries the updated board.
              } else {
                log(JSON.stringify(data));
              }
            } catch {
              log(String(event.data));
            }
          });
          roomSocket.addEventListener("error", () => {
            if (!settled) finish(new Error("اتصال زنده به بازی برقرار نشد"));
            else {
              $("liveStatus").textContent = "خطای اتصال";
              log("اختلال موقت در ارتباط زنده");
            }
          });
          roomSocket.addEventListener("close", (event) => {
            if (socket !== roomSocket || activeRoom !== id) return;
            socket = null;
            if (roomHeartbeat) clearInterval(roomHeartbeat);
            roomHeartbeat = null;
            if (!settled) {
              finish(new Error("سرور اتصال بازی را پیش از شروع بست (" + event.code + ")"));
              return;
            }
            $("liveStatus").textContent = "قطع شده؛ تلاش برای اتصال دوباره...";
            log("اتصال بازی قطع شد؛ اتصال مجدد به‌صورت خودکار انجام می‌شود");
            if (roomReconnectAttempts < 5 && token && activeRoom === id) {
              const delay = Math.min(1000 * (2 ** roomReconnectAttempts), 15000);
              roomReconnectAttempts += 1;
              roomReconnectTimer = setTimeout(() => {
                if (activeRoom === id && token) {
                  connectRoom(id, gameType).catch((error) => {
                    $("liveStatus").textContent = "اتصال مجدد ناموفق بود";
                    log("اتصال مجدد ناموفق بود: " + error.message);
                  });
                }
              }, delay);
            } else {
              $("liveStatus").textContent = "اتصال قطع شد؛ برای تلاش دوباره وارد بازی شو";
            }
          });
        });
        connected = true;
        break;
      } catch (error) {
        lastConnectError = error;
        if (roomHeartbeat) clearInterval(roomHeartbeat);
        roomHeartbeat = null;
        if (roomSocket) {
          if (socket === roomSocket) socket = null;
          try { roomSocket.close(1000, "retry_connection"); } catch {}
        }
        if (attempt < 2) {
          $("liveStatus").textContent = "تلاش دوباره برای اتصال (" + (attempt + 2) + "/3)";
          log("اتصال برقرار نشد؛ تلاش مجدد: " + error.message);
          await new Promise((resolve) => setTimeout(resolve, 600 * (attempt + 1)));
        }
      }
    }
    if (!connected) throw lastConnectError || new Error("اتصال به سرور بازی برقرار نشد");
    $("livePanel").scrollTop = 0;
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  async function connectBot(roomId, bot) {
    let lastError = null;
    let lastSeq = -1;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      let candidate = null;
      try {
        const ticket = await api("/api/v1/rooms/" + encodeURIComponent(roomId) + "/ticket", {
          method: "POST",
          body: "{}"
        }, bot.accessToken);
        if (!ticket.websocketUrl || !ticket.websocketUrl.startsWith("wss://")) {
          throw new Error("نشانی اتصال امن ربات از سرور دریافت نشد");
        }
        candidate = new WebSocket(ticket.websocketUrl);
        botSockets.push(candidate);
        // Attach the message handler before waiting for "open": the Durable
        // Object may send the first game_state as part of the upgrade.
        candidate.addEventListener("message", (event) => {
          try {
            const data = JSON.parse(event.data);
            if (data.type !== "game_state" || data.currentPlayer !== bot.id || data.seq <= lastSeq) return;
            lastSeq = data.seq;
            const action = window.PlayHubGameUI?.botAction(data);
            if (!action) return;
            setTimeout(() => {
              if (candidate.readyState === WebSocket.OPEN) {
                candidate.send(JSON.stringify({
                  type: "action",
                  actionId: (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random()),
                  action
                }));
              }
            }, 550);
          } catch (e) {
            log("خطای ربات: " + e.message);
          }
        });
        await new Promise((resolve, reject) => {
          let settled = false;
          const finish = (error) => {
            if (settled) return;
            settled = true;
            clearTimeout(timeout);
            error ? reject(error) : resolve();
          };
          const timeout = setTimeout(() => finish(new Error("اتصال ربات بیش از حد طول کشید")), 12000);
          candidate.addEventListener("open", () => finish(), { once: true });
          candidate.addEventListener("error", () => finish(new Error("اتصال ربات برقرار نشد")), { once: true });
          candidate.addEventListener("close", () => finish(new Error("اتصال ربات پیش از شروع بسته شد")), { once: true });
        });
        candidate.addEventListener("error", () => log("ارتباط ربات با اتاق قطع شد"));
        return;
      } catch (error) {
        lastError = error;
        if (candidate) {
          try { candidate.close(); } catch {}
          botSockets = botSockets.filter((item) => item !== candidate);
        }
        if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 450 * (attempt + 1)));
      }
    }
    throw lastError || new Error("اتصال ربات برقرار نشد");
  }
  function leaveRoom() {
    // Leaving the game view is not deleting the room or forgetting it.
    // Keep the room ID so the same member can reconnect after returning home.
    closeSockets(); activeRoom = null;
    $("livePanel").classList.add("hidden"); backToHome();
  }

  $("requestCodeBtn").addEventListener("click", requestTelegramCode);
  $("profileMenuBtn").addEventListener("click", openProfileDrawer);
  $("closeProfileDrawer").addEventListener("click", closeProfileDrawer);
  $("profileDrawer").addEventListener("click", (event)=>{if(event.target===$("profileDrawer"))closeProfileDrawer()});
  $("sendFriendRequestBtn").addEventListener("click", addFriend);
  $("messageForm").addEventListener("submit", sendMessage);
  $("loginBtn").addEventListener("click", login);
  $("saveProfileBtn").addEventListener("click", saveProfile);
  $("logoutBtn").addEventListener("click", logoutAccount);
  $("leaderboardBtn").addEventListener("click", loadLeaderboard);
  $("refreshBtn").addEventListener("click", refreshRooms);
  $("joinBtn").addEventListener("click", () => {
    const id = $("roomId").value.trim();
    if (!id) return toast("شناسه اتاق را وارد کن");
    joinRoom(id);
  });
  document.querySelectorAll(".create-game").forEach((btn) => {
    btn.addEventListener("click", () => createRoom(btn.dataset.game, false));
  });
  document.querySelectorAll(".create-bot").forEach((btn) => {
    btn.addEventListener("click", () => createRoom(btn.dataset.game, true, false));
  });
  document.querySelectorAll(".create-private").forEach((btn) => {
    btn.addEventListener("click", () => createRoom(btn.dataset.game, false, true));
  });
  $("leaveBtn").addEventListener("click", leaveRoom);
  $("backHomeBtn").addEventListener("click", backToHome);
  $("refreshMyGamesBtn").addEventListener("click", renderMyGames);
  $("roomChatForm").addEventListener("submit", sendRoomChat);
  document.querySelectorAll(".reaction-button").forEach(button => button.addEventListener("click", () => sendRoomReaction(button.dataset.emoji)));
  $("copyRoomBtn").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText($("liveRoomId").textContent);
      toast("شناسه اتاق کپی شد");
    } catch {
      toast("کپی خودکار در دسترس نیست");
    }
  });

  async function restoreSession() {
    if (!token) return;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const data = await api("/api/v1/me");
        if (data.user.provider === "telegram") { setAccount(data.user); return; }
        token = ""; localStorage.removeItem("playhub_token");
        $("accountStatus").textContent = "برای استفاده از حساب مشترک، ورود تلگرامی را تکمیل کن."; return;
      } catch (error) {
        if (error.status === 401 || error.status === 403) {
          token = ""; localStorage.removeItem("playhub_token");
          $("accountStatus").textContent = "نشست قبلی منقضی شده است؛ دوباره با تلگرام وارد شو."; return;
        }
        if (attempt < 2) await new Promise(resolve => setTimeout(resolve, 700 * (attempt + 1)));
      }
    }
    $("accountStatus").textContent = "ارتباط موقتاً برقرار نشد؛ نشستت حفظ شده است. صفحه را دوباره بارگذاری کن.";
  }
  (async () => { await checkServer(); await restoreSession(); })();


// Keep public room discovery fresh without requiring a manual page refresh.
setInterval(() => {
  if (token && document.visibilityState === "visible") refreshRooms();
}, 5000);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && token) refreshRooms();
});

})();