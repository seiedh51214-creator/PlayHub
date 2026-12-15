# وضعیت اجرایی بک‌اند PlayHub

آخرین به‌روزرسانی: 2026-12-15

## منابع Cloudflare منتشرشده
- Worker: `playhub-api`
- URL: https://playhub-api.seiedh51214.workers.dev
- D1: `playhub-db` (jurisdiction: EU)
- D1 binding: `PLAYHUB_DB`
- Durable Object SQLite class: `RoomDurableObject`
- Durable Object binding: `ROOMS`

## قابلیت‌های پیاده‌سازی‌شده در Worker v0.3.0
- صفحه وب فارسی اولیه روی مسیر `/`
- سلامت دیتابیس روی `GET /health`
- وضعیت سرویس روی `GET /api/v1/status`
- فهرست بازی‌ها روی `GET /api/v1/games`
- ساخت حساب مهمان روی `POST /api/v1/auth/guest`
- خواندن پروفایل نشست روی `GET /api/v1/me`
- ساخت اتاق UNO/Chess روی `POST /api/v1/rooms`
- فهرست اتاق‌ها روی `GET /api/v1/rooms`
- پیوستن به اتاق روی `POST /api/v1/rooms/:id/join`
- صدور بلیت یک‌بارمصرف و کوتاه‌عمر WebSocket روی `POST /api/v1/rooms/:id/ticket`
- اتصال WebSocket و پیام‌های پایه ping/presence در Durable Object

## جداول D1
`users`, `profiles`, `rooms`, `room_players`, `game_events`, `game_results`, `auth_sessions`, `ws_tickets`.

## مواردی که هنوز کامل نیستند
- حساب مهمان قابل بازیابی نیست و ثبت‌نام دائمی/ایمیل/Google هنوز وجود ندارد.
- Telegram Mini App initData verification و Telegram bot هنوز پیکربندی نشده‌اند.
- WebSocket فعلاً اتصال و حضور را مدیریت می‌کند؛ حرکت‌های UNO و شطرنج رد می‌شوند تا قوانین سمت سرور نوشته شوند.
- کلاینت اندروید هنوز به API وصل نشده است.
- UI وب فعلاً نسخه آزمایشی برای ورود مهمان و مدیریت ابتدایی اتاق‌ها است، نه محصول نهایی.
- محدودسازی درخواست، محافظت ضدسوءاستفاده، مدیریت نشست و سیاست CORS برای تولید عمومی نیازمند تکمیل‌اند.
- R2 فعلاً لازم نشده و ساخته نشده است.

## نکته امنیتی
توکن مهمان به شکل هش‌شده در D1 نگهداری می‌شود. توکن WebSocket کوتاه‌عمر و یک‌بارمصرف است. هیچ توکن ربات تلگرام یا کلید خصوصی در مخزن قرار داده نشده است.

این فایل گزارش وضعیت است و به‌تنهایی ادعای تست کامل end-to-end یا آماده بودن بازی آنلاین ندارد.
