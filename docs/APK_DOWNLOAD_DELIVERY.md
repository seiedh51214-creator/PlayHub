# APK download delivery

The website points to `https://playhub-api.seiedh51214.workers.dev/download/android`. The Production Worker streams the current GitHub Release APK, honors byte-range requests, and caches complete successful downloads at Cloudflare edge locations for up to seven days. The browser receives an APK MIME type, an attachment filename, and `nosniff`.

Range requests bypass the full-object cache and are forwarded upstream so download managers can resume partial transfers. The route does not require user authentication because the APK is a public release asset.
