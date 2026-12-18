# آماده‌سازی امن ربات تلگرام در محیط آزمایشی

## وضعیت فعلی

Worker آزمایشی `playhub-api-staging` منتشر شده و به دیتابیس آزمایشی `playhub-db-staging` متصل است. این secretها در Worker آزمایشی تنظیم شده‌اند:

- `OTP_HMAC_SECRET`
- `PHONE_HASH_SECRET`
- `TELEGRAM_WEBHOOK_SECRET`

توکن ربات در محیط آزمایشی تنظیم نشده است. مقدار secret موجود در Worker اصلی قابل خواندن از API نیست و نباید در GitHub یا گفت‌وگو ارسال شود.

## افزودن توکن ربات به محیط آزمایشی

1. Cloudflare Dashboard را باز کن.
2. به **Workers & Pages** برو و Worker با نام `playhub-api-staging` را انتخاب کن.
3. به **Settings → Variables and Secrets** برو.
4. یک Secret با نام دقیق `TELEGRAM_BOT_TOKEN` بساز و مقدار توکن ربات آزمایشی را در همان پنل وارد کن.
5. تغییرات را ذخیره و Worker را deploy کن.

توکن را در سورس کد، GitHub، APK، فایل تنظیمات عمومی یا چت قرار نده. اگر توکن فعلی را در اختیار نداری، مدیر ربات می‌تواند از مسیر رسمی مدیریت همان ربات، توکن را بازیابی/تعویض کند و مقدار جدید را مستقیماً در Cloudflare Secret ثبت کند.

## اتصال webhook آزمایشی

پس از تنظیم secret، یک نشست آزمایشی ایجاد کن و با همان نشست، درخواست `POST /api/v1/telegram/setup` را به Worker آزمایشی بفرست. این endpoint webhook را روی hostname همان Worker تنظیم می‌کند:

`https://playhub-api-staging.seiedh51214.workers.dev/telegram/webhook`

**توجه:** تنظیم webhook در تلگرام برای هر ربات سراسری است. اگر از ربات اصلی PlayHub استفاده می‌کنی، تنظیم webhook آزمایشی، webhook قبلی production را موقتاً جایگزین می‌کند. برای تست جداگانه، ربات آزمایشی مجزا امن‌تر است. پس از تست، webhook ربات اصلی باید دوباره روی Worker اصلی تنظیم شود.

## تست‌های فعلی

Workflow با نام **PlayHub Telegram Auth Staging Smoke** این موارد را بررسی می‌کند:

- سلامت Worker و اتصال D1
- فعال بودن routeهای ورود تلگرام
- رد کردن کد با قالب نامعتبر
- رد کردن webhook بدون secret header

پس از ثبت توکن، باید دریافت bot info، دریافت contact، ارسال کد، تأیید کد، ایجاد نشست و ورود وب/اندروید نیز به‌صورت end-to-end آزمایش شوند.

## مرز production

تا پایان تست کامل، Worker اصلی، D1 اصلی، webhook ربات اصلی و سایت منتشرشده نباید تغییر کنند.
