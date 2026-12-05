from pathlib import Path

p = Path("extracted/PlayHub-Native-Android/app/src/main/java/com/playhub/games/UnoGame.kt")
s = p.read_text(encoding="utf-8")
marker = "@Composable\nprivate fun UnoCardView"
if marker not in s:
    raise SystemExit("UnoCardView marker not found")
replacement = r'''@Composable
private fun UnoCardView(card: UnoCard, enabled: Boolean, onClick: () -> Unit) {
    val cardShape = RoundedCornerShape(13.dp)
    val face = if (card.wild) Color(0xFF08090B) else card.color.color
    Box(
        Modifier.width(76.dp).height(116.dp)
            .shadow(if (enabled) 7.dp else 2.dp, cardShape)
            .clip(cardShape).background(Color.White).padding(3.dp)
            .clip(RoundedCornerShape(10.dp)).background(face)
            .clickable(enabled = enabled) { onClick() }
    ) {
        Text(card.label, Modifier.align(Alignment.TopStart).padding(start = 4.dp, top = 2.dp),
            color = Color.White, fontSize = 12.sp, fontWeight = FontWeight.Black)
        Text(card.label, Modifier.align(Alignment.BottomEnd).padding(end = 4.dp, bottom = 2.dp),
            color = Color.White, fontSize = 12.sp, fontWeight = FontWeight.Black)
        if (card.wild) {
            Column(
                Modifier.align(Alignment.Center).fillMaxWidth(.84f).height(43.dp)
                    .clip(RoundedCornerShape(30.dp)).background(Color.White).padding(4.dp),
                verticalArrangement = Arrangement.spacedBy(1.dp)
            ) {
                listOf(Color(0xFFF44336), Color(0xFF4169E1), Color(0xFFFFD600), Color(0xFF35B85A)).forEach { stripe ->
                    Box(Modifier.weight(1f).fillMaxWidth().clip(RoundedCornerShape(8.dp)).background(stripe))
                }
            }
            Text(if (card.value == "DRAW4") "+۴" else "رنگ",
                Modifier.align(Alignment.BottomCenter).padding(bottom = 17.dp),
                color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.Black)
        } else {
            Box(
                Modifier.align(Alignment.Center).fillMaxWidth(.82f).height(66.dp)
                    .rotate(-27f).clip(RoundedCornerShape(50)).background(Color.White),
                contentAlignment = Alignment.Center
            ) {
                Text(
                    when (card.value) {
                        "SKIP" -> "⊘"
                        "REVERSE" -> "⇄"
                        "DRAW2" -> "+۲"
                        else -> card.value
                    },
                    color = card.color.color,
                    fontSize = if (card.value.length > 2) 25.sp else 39.sp,
                    fontWeight = FontWeight.Black,
                    textAlign = TextAlign.Center
                )
            }
        }
        if (!enabled) Box(Modifier.fillMaxSize().background(Color.Black.copy(alpha = .10f)))
        if (enabled) Box(Modifier.align(Alignment.BottomCenter).padding(bottom = 4.dp)
            .size(5.dp).clip(CircleShape).background(Color.White))
    }
}
'''
s = s[:s.index(marker)] + replacement
for imp in ["import androidx.compose.ui.draw.rotate", "import androidx.compose.ui.draw.shadow", "import androidx.compose.foundation.shape.CircleShape"]:
    if imp not in s:
        s = s.replace("import androidx.compose.ui.draw.clip", "import androidx.compose.ui.draw.clip\n" + imp, 1)
p.write_text(s, encoding="utf-8")
print("UNO visual card upgrade applied.")
