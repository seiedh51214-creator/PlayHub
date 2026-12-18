(() => {
  const API = "https://playhub-api.seiedh51214.workers.dev";
  const $ = (id) => document.getElementById(id);
  let token = localStorage.getItem("playhub_token") || "";
  let socket = null;
  let botSockets = [];
  let activeRoom = null;
  let currentUser = null;
  let botUrl = "";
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
    if (!response.ok) throw new Error(data.error || ("خطای سرور: " + response.status));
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
    $("profilePanel").classList.remove("hidden");
    loadProfile();
    refreshRooms();
  }
  async function loadProfile() {
    try {
      const data = await api("/api/v1/me");
      currentUser = data.user;
      $("profileDisplayName").value = data.user.displayName || "";
      $("profileUsername").value = data.user.username || "";
      $("profileBio").value = data.user.bio || "";
      updateProfileSummary(data.user);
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
      if (!data.rooms?.length) {
        list.append(document.createElement("div"));
        list.firstChild.className = "empty";
        list.firstChild.textContent = "فعلاً اتاق عمومی فعالی وجود ندارد. اولین اتاق را تو بساز!";
        return;
      }
      for (const room of data.rooms) {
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
  function closeSockets() {
    if (socket) socket.close();
    socket = null;
    botSockets.forEach((ws) => { try { ws.close(); } catch {} });
    botSockets = [];
  }
  async function createRoom(gameType, withBot = false, isPrivate = false) {
    if (!token) return toast("ابتدا با تلگرام وارد PlayHub شو");
    try {
      closeSockets();
      const maxPlayers = gameType === "chess" ? 2 : 4;
      const data = await api("/api/v1/rooms", {
        method: "POST",
        body: JSON.stringify({ gameType, maxPlayers, visibility: isPrivate ? "private" : "public" })
      });
      let bots = [];
      if (withBot) {
        const botData = await api("/api/v1/rooms/" + encodeURIComponent(data.room.id) + "/bot", {
          method: "POST",
          body: JSON.stringify({ count: 1 })
        });
        bots = botData.bots || [];
      }
      await connectRoom(data.room.id, gameType);
      for (const bot of bots) await connectBot(data.room.id, bot);
      refreshRooms();
    } catch (e) {
      toast(e.message);
    }
  }
  async function joinRoom(id) {
    if (!token) return toast("ابتدا با تلگرام وارد PlayHub شو");
    try {
      closeSockets();
      const data = await api("/api/v1/rooms/" + encodeURIComponent(id) + "/join", {
        method: "POST",
        body: "{}"
      });
      await connectRoom(data.room.id, data.room.gameType || data.room.game_type);
    } catch (e) {
      toast(e.message);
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
    $("livePanel").classList.remove("hidden");
    $("liveTitle").textContent = "اتاق " + (labels[gameType] || "بازی");
    $("liveRoomId").textContent = id;
    $("liveStatus").textContent = "در حال اتصال";
    $("liveLog").textContent = "درخواست اتصال زنده ارسال شد...";
    $("gameBoard").textContent = "در حال آماده‌سازی بازی...";
    const ticket = await api("/api/v1/rooms/" + encodeURIComponent(id) + "/ticket", {
      method: "POST",
      body: "{}"
    });
    socket = new WebSocket(ticket.websocketUrl);
    socket.addEventListener("open", () => {
      $("liveStatus").textContent = "متصل";
      log("اتصال زنده برقرار شد");
    });
    socket.addEventListener("message", (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === "connected") log("به اتاق بازی متصل شدی");
        else if (data.type === "waiting") {
          $("gameBoard").textContent = "در انتظار بازیکن دوم...";
          log("در انتظار بازیکن دیگر (" + data.players + "/" + data.required + ")");
        } else if (data.type === "presence") {
          $("liveStatus").textContent = "بازیکنان آنلاین: " + data.online;
        } else if (data.type === "game_state") {
          $("liveStatus").textContent = "بازی در حال اجرا";
          window.PlayHubGameUI?.render(data, currentUser?.id, sendGameAction);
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
    socket.addEventListener("close", () => {
      $("liveStatus").textContent = "قطع شده";
      log("اتصال بازی بسته شد");
    });
    socket.addEventListener("error", () => {
      $("liveStatus").textContent = "خطای اتصال";
      log("خطا در ارتباط زنده");
    });
    $("livePanel").scrollIntoView({ behavior: "smooth", block: "start" });
  }
  async function connectBot(roomId, bot) {
    const ticket = await api("/api/v1/rooms/" + encodeURIComponent(roomId) + "/ticket", {
      method: "POST",
      body: "{}"
    }, bot.accessToken);
    const botSocket = new WebSocket(ticket.websocketUrl);
    botSockets.push(botSocket);
    let lastSeq = -1;
    botSocket.addEventListener("message", (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type !== "game_state" || data.currentPlayer !== bot.id || data.seq <= lastSeq) return;
        lastSeq = data.seq;
        const action = window.PlayHubGameUI?.botAction(data);
        if (!action) return;
        setTimeout(() => {
          if (botSocket.readyState === WebSocket.OPEN) {
            botSocket.send(JSON.stringify({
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
    botSocket.addEventListener("error", () => log("ارتباط ربات با اتاق برقرار نشد"));
  }
  function leaveRoom() {
    closeSockets();
    activeRoom = null;
    $("livePanel").classList.add("hidden");
    refreshRooms();
  }

  $("requestCodeBtn").addEventListener("click", requestTelegramCode);
  $("profileMenuBtn").addEventListener("click", openProfileDrawer);
  $("closeProfileDrawer").addEventListener("click", closeProfileDrawer);
  $("profileDrawer").addEventListener("click", (event)=>{if(event.target===$("profileDrawer"))closeProfileDrawer()});
  $("sendFriendRequestBtn").addEventListener("click", addFriend);
  $("messageForm").addEventListener("submit", sendMessage);
  $("loginBtn").addEventListener("click", login);
  $("saveProfileBtn").addEventListener("click", saveProfile);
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
  $("copyRoomBtn").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText($("liveRoomId").textContent);
      toast("شناسه اتاق کپی شد");
    } catch {
      toast("کپی خودکار در دسترس نیست");
    }
  });

  (async () => {
    await checkServer();
    if (token) {
      try {
        const data = await api("/api/v1/me");
        if (data.user.provider === "telegram") setAccount(data.user);
        else {
          token = "";
          localStorage.removeItem("playhub_token");
          $("accountStatus").textContent = "برای استفاده از حساب مشترک، ورود تلگرامی را تکمیل کن.";
        }
      } catch {
        token = "";
        localStorage.removeItem("playhub_token");
        $("accountStatus").textContent = "نشست قبلی معتبر نیست؛ دوباره شماره‌ات را وارد کن.";
      }
    }
  })();
})();