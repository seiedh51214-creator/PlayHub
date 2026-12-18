from pathlib import Path

root = Path("extracted/PlayHub-Native-Android")
activity = root / "app/src/main/java/com/playhub/games/MainActivity.kt"
gradle = root / "app/build.gradle.kts"

text = activity.read_text(encoding="utf-8")
anchor = "        setContent { PlayHubApp() }"
replacement = """        setContent {
            var playHubWebView by remember { mutableStateOf<android.webkit.WebView?>(null) }
            BackHandler(enabled = playHubWebView?.canGoBack() == true) {
                playHubWebView?.goBack()
            }
            AndroidView(
                modifier = Modifier.fillMaxSize(),
                factory = { viewContext ->
                    android.webkit.WebView(viewContext).apply {
                        settings.javaScriptEnabled = true
                        settings.domStorageEnabled = true
                        settings.mixedContentMode = android.webkit.WebSettings.MIXED_CONTENT_NEVER_ALLOW
                        settings.allowFileAccess = false
                        settings.allowContentAccess = false
                        settings.javaScriptCanOpenWindowsAutomatically = false
                        webViewClient = object : android.webkit.WebViewClient() {
                            override fun shouldOverrideUrlLoading(
                                view: android.webkit.WebView?,
                                request: android.webkit.WebResourceRequest?
                            ): Boolean {
                                val uri = request?.url ?: return false
                                if (uri.scheme == "https" && uri.host == "t.me") {
                                    viewContext.startActivity(android.content.Intent(android.content.Intent.ACTION_VIEW, uri))
                                    return true
                                }
                                return false
                            }
                        }
                        webChromeClient = object : android.webkit.WebChromeClient() {
                            override fun onJsPrompt(
                                view: android.webkit.WebView?,
                                url: String?,
                                promptMessage: String?,
                                defaultValue: String?,
                                result: android.webkit.JsPromptResult?
                            ): Boolean {
                                val colors = arrayOf("red", "yellow", "green", "blue")
                                val labels = arrayOf("قرمز", "زرد", "سبز", "آبی")
                                android.app.AlertDialog.Builder(viewContext)
                                    .setTitle("انتخاب رنگ کارت")
                                    .setItems(labels) { _, which -> result?.confirm(colors[which]) }
                                    .setNegativeButton("لغو") { _, _ -> result?.cancel() }
                                    .setOnCancelListener { result?.cancel() }
                                    .show()
                                return true
                            }
                        }
                        playHubWebView = this
                        loadUrl("https://seiedh51214-creator.github.io/PlayHub/")
                    }
                },
                update = { playHubWebView = it }
            )
        }"""
if anchor not in text:
    raise SystemExit("Compose entrypoint anchor not found; WebView patch was not applied.")
text = text.replace(anchor, replacement)
for import_line in [
    "import androidx.activity.compose.BackHandler",
    "import androidx.compose.ui.viewinterop.AndroidView",
    "import androidx.compose.runtime.remember",
    "import androidx.compose.runtime.mutableStateOf"
]:
    if import_line not in text:
        text = text.replace("import android.os.Bundle\n", "import android.os.Bundle\n" + import_line + "\n", 1)
activity.write_text(text, encoding="utf-8")

gradle_text = gradle.read_text(encoding="utf-8")
gradle_text = gradle_text.replace("versionCode = 1", "versionCode = 2").replace('versionName = "1.0"', 'versionName = "1.1"')
gradle.write_text(gradle_text, encoding="utf-8")

print("PlayHub Android WebView shell and version 1.1 applied.")
