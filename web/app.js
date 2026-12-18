(() => {
  const API = "https://playhub-api.seiedh51214.workers.dev";
  const $ = (id) => document.getElementById(id);
  let token = localStorage.getItem("playhub_token") || "";
  let socket = null;
  let activeRoom = null;
  let botUrl = "";
  const labels = { uno: "اونو", chess: "شطرنج" };

  function toast(message) {
    const el = $("toast"); el.textContent = message; el.classList.add("show");
    clearTimeout(toast.timer); toast.timer = setTimeout(() => el.classList.remove("show"), 2800);
  }
  function log(message) {
    const el = $("liveLog"); el.textContent += "\n" + message;
    el.scrollTop = el.scrollHeight;
  }
  async function api(path, options = {}) {
    const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
    if (token) headers.Authorization = "Bearer " + token;
    const response = await fetch(API + path, { ...options, headers });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || ("خطای سرور: " + response.status));
    return data;
  }
  async function checkServer() {
    try {
      const data = await api("/health");
      $("apiDot").className = "ok";
      $("apiStatus").textContent = "سرور آنلاین است";
      return data;
    } catch (e) {
      $("apiDot").className = "bad";
      $("apiStatus").textContent = "ارتباط با سرور برقرار نشد";
      return null;
    }
  }
  function setAccount(user) {
    $("accountStatus").textContent = "وارد شدی: " + user.displayName;
    $("loginBtn").textContent = "ورود انجام شد";
    $("loginBtn").disabled = true;
    $("requestCodeBtn").disabled = true;
    $("loginPhone").disabled = true;
    $("displayName").disabled = true;
    $("loginCode").disabled = true;
    $("telegramBotLink").setAttribute("aria-disabled", "true");
    refreshRooms();
  }
  async function requestTelegramCode() {
    const phone = normalizePhoneDigits($("loginPhone").value);
    if (!/^09\\d{9}$/.test(phone)) return toast("شماره موبایل باید با 09 شروع شود و ۱۱ رقم باشد");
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
      $("accountStatus").textContent = "درخواست ثبت شد. حالا روی «ورود به ربات تلگرام» بزن، Start را انتخاب کن و شماره خودت را تأیید کن. کد به همین ربات ارسال می‌شود.";
      toast("درخواست ورود ساخته شد؛ ربات را باز کن");
    } catch (e) {
      $("accountStatus").textContent = e.message;
      toast(e.message);
    } finally {
      $("requestCodeBtn").disabled = false;
    }
  }
  function normalizePhoneDigits(value) {
    return String(value)
      .replace(/[۰-۹]/g, digit => String(digit.charCodeAt(0) - 1776))
      .replace(/[٠-٩]/g, digit => String(digit.charCodeAt(0) - 1632))
      .replace(/[^0-9]/g, "")
      .slice(0, 16);
  }
  async function login() {
    const code = normalizeDigits($("loginCode").value);
    const displayName = $("displayName").value.trim().slice(0, 24);
    if (!/^\d{8}$/.test(code)) return toast("کد ورود باید ۸ رقم باشد");
    $("loginBtn").disabled = true;
    try {
      const data = await api("/api/v1/auth/telegram/verify", {
        method: "POST",
        body: JSON.stringify({ code, displayName })
      });
      token = data.accessToken;
      localStorage.setItem("playhub_token", token);
      setAccount(data.user);
      toast("ورود با موفقیت انجام شد");
    } catch (e) { toast(e.message); $("loginBtn").disabled = false; }
  }
  async function refreshRooms() {
    if (!token) return;
    try {
      const data = await api("/api/v1/rooms");
      const list = $("roomsList"); list.replaceChildren();
      if (!data.rooms?.length) {
        list.innerHTML = '<div class="empty">فعلاً اتاق عمومی فعالی وجود ندارد. اولین اتاق را تو بساز!</div>';
        return;
      }
      for (const room of data.rooms) {
        const row = document.createElement("div"); row.className = "room-item";
        const info = document.createElement("div"); info.className = "room-info";
        const title = document.createElement("strong"); title.textContent = labels[room.game_type] || room.game_type;
        const meta = document.createElement("small"); meta.textContent = room.player_count + " از " + room.max_players + " بازیکن";
        info.append(title, meta);
        const button = document.createElement("button"); button.className = "button secondary small"; button.textContent = "پیوستن";
        button.addEventListener("click", () => joinRoom(room.id));
        row.append(info, button); list.append(row);
      }
    } catch (e) { $("roomsList").innerHTML = '<div class="empty">خطا در دریافت اتاق‌ها: ' + escapeHtml(e.message) + '</div>'; }
  }
  function normalizeDigits(value) {
    return String(value)
      .replace(/[۰-۹]/g, digit => String(digit.charCodeAt(0) - 1776))
      .replace(/[٠-٩]/g, digit => String(digit.charCodeAt(0) - 1632))
      .replace(/\D/g, "")
      .slice(0, 8);
  }
  function escapeHtml(s) { return String(s).replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c])); }
  async function createRoom(gameType) {
    if (!token) return toast("ابتدا وارد PlayHub شو");
    try {
      const maxPlayers = gameType === "chess" ? 2 : 4;
      const data = await api("/api/v1/rooms", { method: "POST", body: JSON.stringify({ gameType, maxPlayers, visibility: "public" }) });
      await connectRoom(data.room.id, gameType, false);
      refreshRooms();
    } catch (e) { toast(e.message); }
  }
  async function joinRoom(id) {
    if (!token) return toast("ابتدا وارد PlayHub شو");
    try {
      const data = await api("/api/v1/rooms/" + encodeURIComponent(id) + "/join", { method: "POST", body: "{}" });
      await connectRoom(data.room.id, data.room.gameType || data.room.game_type, false);
    } catch (e) { toast(e.message); }
  }
  async function connectRoom(id, gameType, shouldJoin) {
    if (socket) socket.close();
    if (shouldJoin) await api("/api/v1/rooms/" + encodeURIComponent(id) + "/join", { method: "POST", body: "{}" });
    const ticket = await api("/api/v1/rooms/" + encodeURIComponent(id) + "/ticket", { method: "POST", body: "{}" });
    activeRoom = id;
    $("livePanel").classList.remove("hidden");
    $("liveTitle").textContent = "اتاق " + (labels[gameType] || "بازی");
    $("liveRoomId").textContent = id;
    $("liveStatus").textContent = "در حال اتصال";
    $("liveLog").textContent = "درخواست اتصال زنده ارسال شد...";
    socket = new WebSocket(ticket.websocketUrl);
    socket.addEventListener("open", () => { $("liveStatus").textContent = "متصل"; log("WebSocket connected"); });
    socket.addEventListener("message", (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === "connected") log("اتصال به اتاق برقرار شد");
        else if (data.type === "waiting") log("در انتظار بازیکن دیگر (" + data.players + "/" + data.required + ")");
        else if (data.type === "presence") log("بازیکنان آنلاین: " + data.online);
        else if (data.type === "game_state") log("وضعیت بازی دریافت شد: " + data.gameType + " | نوبت: " + (data.currentPlayer || "—"));
        else log(JSON.stringify(data));
      } catch { log(String(event.data)); }
    });
    socket.addEventListener("close", () => { $("liveStatus").textContent = "قطع شده"; log("اتصال بسته شد"); });
    socket.addEventListener("error", () => { $("liveStatus").textContent = "خطای اتصال"; log("خطا در ارتباط زنده"); });
    $("livePanel").scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function leaveRoom() {
    if (socket) socket.close();
    socket = null; activeRoom = null;
    $("livePanel").classList.add("hidden");
    refreshRooms();
  }

  $("requestCodeBtn").addEventListener("click", requestTelegramCode);
  $("loginBtn").addEventListener("click", login);
  $("refreshBtn").addEventListener("click", refreshRooms);
  $("joinBtn").addEventListener("click", () => {
    const id = $("roomId").value.trim();
    if (!id) return toast("شناسه اتاق را وارد کن");
    joinRoom(id);
  });
  document.querySelectorAll(".create-game").forEach(btn => btn.addEventListener("click", () => createRoom(btn.dataset.game)));
  $("leaveBtn").addEventListener("click", leaveRoom);
  $("copyRoomBtn").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText($("liveRoomId").textContent); toast("شناسه اتاق کپی شد"); }
    catch { toast("کپی خودکار در دسترس نیست"); }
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