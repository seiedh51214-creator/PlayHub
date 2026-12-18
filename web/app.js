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
      toast("پروفایل با موفقیت ذخیره شد");
    } catch (e) {
      $("profileStatus").textContent = e.message;
      toast(e.message);
    } finally {
      button.disabled = false;
    }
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