import asyncio
import logging
import os
import re
import tempfile
import secrets
from pathlib import Path
from urllib.parse import urlparse

import yt_dlp
from aiogram import Bot, Dispatcher, F
from aiogram.filters import CommandStart
from aiogram.types import Message, CallbackQuery, InlineKeyboardMarkup, InlineKeyboardButton

TOKEN = os.getenv("TELEGRAM_BOT_TOKEN", "").strip()
MAX_FILE_BYTES = int(os.getenv("MAX_FILE_MB", "48")) * 1024 * 1024
MAX_DURATION = int(os.getenv("MAX_DURATION_SECONDS", "3600"))
DOWNLOAD_DIR = Path(os.getenv("DOWNLOAD_DIR", "/tmp/tg-ytdlp"))
DOWNLOAD_DIR.mkdir(parents=True, exist_ok=True)
logging.basicConfig(level=os.getenv("LOG_LEVEL", "INFO"))
log = logging.getLogger("youtube-bot")
if not TOKEN:
    raise RuntimeError("TELEGRAM_BOT_TOKEN is missing; set it in the host secret manager.")

dp = Dispatcher()
PENDING_URLS = {}
URL_RE = re.compile(r"https?://[^\s<>]+")

def is_youtube_url(value: str) -> bool:
    try:
        host = (urlparse(value).hostname or "").lower().rstrip(".")
        return host in {"youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be", "www.youtu.be", "youtube-nocookie.com", "www.youtube-nocookie.com"}
    except ValueError:
        return False

def extract_info(url: str) -> dict:
    opts = {"quiet": True, "no_warnings": True, "noplaylist": True, "skip_download": True, "socket_timeout": 20}
    with yt_dlp.YoutubeDL(opts) as ydl:
        return ydl.extract_info(url, download=False)

def download_media(url: str, mode: str, workdir: str) -> tuple[str, dict]:
    output = str(Path(workdir) / "%(title).80s-%(id)s.%(ext)s")
    opts = {
        "format": "bestaudio/best" if mode == "audio" else "best[ext=mp4]/best",
        "outtmpl": output, "quiet": True, "no_warnings": True,
        "noplaylist": True, "socket_timeout": 30, "max_filesize": MAX_FILE_BYTES,
        "merge_output_format": "mp4",
    }
    if mode == "audio":
        opts["postprocessors"] = [{"key": "FFmpegExtractAudio", "preferredcodec": "mp3", "preferredquality": "192"}]
    with yt_dlp.YoutubeDL(opts) as ydl:
        info = ydl.extract_info(url, download=True)
        expected = Path(ydl.prepare_filename(info))
        path = expected.with_suffix(".mp3") if mode == "audio" else expected
        if not path.exists():
            candidates = [p for p in Path(workdir).glob("*") if p.is_file()]
            if candidates:
                path = max(candidates, key=lambda p: p.stat().st_mtime)
        if not path.exists() or path.stat().st_size > MAX_FILE_BYTES:
            raise ValueError("File exceeds Telegram upload limit or was not created.")
        return str(path), info

@dp.message(CommandStart())
async def start(message: Message):
    await message.answer(
        "سلام! 👋\nلینک یک ویدئوی YouTube را بفرست تا اطلاعاتش بررسی شود.\n\n"
        "بعد می‌توانی دریافت ویدئو یا صدا را انتخاب کنی. فقط محتوایی را دریافت کن "
        "که مالک آن هستی یا اجازهٔ دانلودش را داری."
    )

@dp.message(F.text)
async def handle_url(message: Message):
    match = URL_RE.search(message.text or "")
    if not match:
        await message.answer("لطفاً یک لینک معتبر YouTube بفرست.")
        return
    url = match.group(0).rstrip(".,!?)،؛")
    if not is_youtube_url(url):
        await message.answer("فعلاً فقط لینک‌های YouTube پشتیبانی می‌شوند.")
        return
    status = await message.answer("در حال بررسی لینک…")
    try:
        info = await asyncio.wait_for(asyncio.to_thread(extract_info, url), timeout=45)
        duration = int(info.get("duration") or 0)
        if duration and duration > MAX_DURATION:
            await status.edit_text("مدت ویدئو از سقف مجاز این ربات بیشتر است.")
            return
        title = (info.get("title") or "بدون عنوان")[:180]
        duration_text = f"{duration // 60}:{duration % 60:02d}" if duration else "نامشخص"
        key = secrets.token_urlsafe(6)
        PENDING_URLS[key] = url
        keyboard = InlineKeyboardMarkup(inline_keyboard=[[
            InlineKeyboardButton(text="🎬 دریافت ویدئو", callback_data=f"get:v:{key}"),
            InlineKeyboardButton(text="🎵 دریافت صدا", callback_data=f"get:a:{key}")
        ]])
        await status.edit_text(f"<b>{title}</b>\nمدت: {duration_text}\n\nفرمت را انتخاب کن:", reply_markup=keyboard, parse_mode="HTML")
    except asyncio.TimeoutError:
        await status.edit_text("بررسی لینک بیش از حد طول کشید؛ دوباره تلاش کن.")
    except Exception as exc:
        log.warning("Metadata extraction failed: %s", exc)
        await status.edit_text("نتوانستم اطلاعات این لینک را بخوانم؛ ممکن است خصوصی، حذف‌شده یا پشتیبانی‌نشده باشد.")

@dp.callback_query(F.data.startswith("get:"))
async def get_media(callback: CallbackQuery, bot: Bot):
    await callback.answer()
    _, mode, key = callback.data.split(":", 2)
    url = PENDING_URLS.get(key, "")
    if not is_youtube_url(url):
        await callback.message.answer("لینک معتبر نیست.")
        return
    status = await callback.message.answer("دانلود شروع شد؛ لطفاً صبر کن…")
    try:
        with tempfile.TemporaryDirectory(dir=DOWNLOAD_DIR) as tempdir:
            path, info = await asyncio.wait_for(
                asyncio.to_thread(download_media, url, "audio" if mode == "a" else "video", tempdir),
                timeout=240
            )
            caption = (info.get("title") or "YouTube media")[:900]
            with open(path, "rb") as media:
                await bot.send_document(callback.from_user.id, document=media, caption=caption)
        await status.edit_text("ارسال انجام شد. ✅")
    except asyncio.TimeoutError:
        await status.edit_text("دانلود بیش از حد طول کشید و متوقف شد.")
    except Exception as exc:
        log.warning("Download failed: %s", exc)
        await status.edit_text("دانلود انجام نشد؛ ممکن است فایل بزرگ باشد یا YouTube دسترسی را محدود کرده باشد.")

async def main():
    bot = Bot(TOKEN)
    try:
        await dp.start_polling(bot, allowed_updates=dp.resolve_used_update_types())
    finally:
        await bot.session.close()

if __name__ == "__main__":
    asyncio.run(main())
