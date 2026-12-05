package com.playhub.games

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

private enum class UColor(val label: String, val shade: Color) {
    Red("قرمز", Color(0xFFE84B4B)), Blue("آبی", Color(0xFF3478D4)),
    Green("سبز", Color(0xFF269B69)), Yellow("زرد", Color(0xFFE6B92E)),
    Wild("وحشی", Color(0xFF343A40))
}
private data class UCard(val color: UColor, val value: String) {
    val title: String get() = when(value) {
        "SKIP" -> "رد نوبت"; "REV" -> "برعکس"; "D2" -> "+۲"
        "W" -> "تغییر رنگ"; "D4" -> "+۴"; else -> value
    }
}
private fun newDeck(): MutableList<UCard> {
    val d = mutableListOf<UCard>()
    UColor.values().filter { it != UColor.Wild }.forEach { c ->
        d.add(UCard(c,"0"))
        (1..9).forEach { n -> d.add(UCard(c,"$n")); d.add(UCard(c,"$n")) }
        listOf("SKIP","REV","D2").forEach { a -> repeat(2) { d.add(UCard(c,a)) } }
    }
    repeat(4) { d.add(UCard(UColor.Wild,"W")); d.add(UCard(UColor.Wild,"D4")) }
    return d.shuffled().toMutableList()
}

private class UGame(count: Int) {
    val hands = MutableList(count) { mutableListOf<UCard>() }
    private var pile = newDeck()
    val discard = mutableListOf<UCard>()
    var turn by mutableIntStateOf(0); private set
    var direction by mutableIntStateOf(1); private set
    var active by mutableStateOf(UColor.Red); private set
    var winner by mutableIntStateOf(-1); private set
    var pickingColor by mutableStateOf(false); private set
    var pending by mutableIntStateOf(0); private set
    var note by mutableStateOf("کارت هم‌رنگ، هم‌شماره یا هم‌نوع بازی کن.")
    private var drawn = false

    init {
        repeat(7) { hands.indices.forEach { hands[it].add(take()) } }
        var first = take()
        while (first.color == UColor.Wild) { pile.add(first); pile.shuffle(); first = take() }
        discard.add(first); active = first.color
        when(first.value) {
            "SKIP" -> turn = next(turn)
            "REV" -> direction = -1
            "D2" -> { pending = 2; turn = next(turn) }
        }
    }
    private fun next(p: Int, steps: Int = 1) = (p + direction * steps % hands.size + hands.size) % hands.size
    private fun take(): UCard {
        if (pile.isEmpty() && discard.size > 1) {
            val top = discard.removeAt(discard.lastIndex)
            pile = discard.shuffled().toMutableList(); discard.clear(); discard.add(top)
        }
        return if (pile.isEmpty()) UCard(UColor.Wild,"W") else pile.removeAt(pile.lastIndex)
    }
    fun playable(c: UCard): Boolean {
        if (winner >= 0 || pickingColor || pending > 0) return false
        if (c.value == "D4" && hands[turn].any { it.color == active }) return false
        return c.color == UColor.Wild || c.color == active || c.value == discard.last().value
    }
    fun play(index: Int) {
        if (index !in hands[turn].indices) return
        val c = hands[turn][index]
        if (!playable(c)) { note = "این کارت قابل بازی نیست."; return }
        val p = turn
        hands[p].removeAt(index); discard.add(c); drawn = false
        if (hands[p].isEmpty()) { winner = p; note = "بازیکن ${p+1} برنده شد!"; return }
        if (c.color == UColor.Wild) {
            pickingColor = true; note = "بازیکن ${p+1} رنگ بعدی را انتخاب کند."; return
        }
        active = c.color
        effect(c, p)
        if (hands[p].size == 1) note = "UNO! بازیکن ${p+1} فقط یک کارت دارد."
    }
    private fun effect(c: UCard, p: Int) {
        when(c.value) {
            "REV" -> { direction *= -1; turn = next(p); note = "جهت بازی عوض شد." }
            "SKIP" -> { turn = next(p,2); note = "نوبت بازیکن بعدی رد شد." }
            "D2" -> { val t=next(p); repeat(2) { hands[t].add(take()) }; turn=next(t); note="بازیکن ${t+1} دو کارت برداشت." }
            else -> { turn=next(p); note="نوبت بازیکن ${turn+1} است." }
        }
    }
    fun color(c: UColor) {
        if (!pickingColor || c == UColor.Wild) return
        pickingColor = false; active = c
        val p = turn
        if (discard.last().value == "D4") {
            val t=next(p); repeat(4) { hands[t].add(take()) }; turn=next(t)
            note="بازیکن ${t+1} چهار کارت برداشت."
        } else { turn=next(p); note="رنگ ${c.label} انتخاب شد." }
    }
    fun draw() {
        if (winner >= 0 || pickingColor) return
        if (pending > 0) {
            val amount=pending; repeat(amount) { hands[turn].add(take()) }
            pending=0; drawn=false; turn=next(turn); note="${amount} کارت برداشتی و نوبتت تمام شد."; return
        }
        if (hands[turn].any { playable(it) }) { note="یک کارت قابل بازی داری؛ آن را بازی کن."; return }
        if (drawn) { note="در این نوبت قبلاً کارت کشیده‌ای."; return }
        hands[turn].add(take()); drawn=true
        note="یک کارت برداشتی؛ اگر قابل بازی است انتخابش کن."
    }
    fun pass() {
        if (winner >= 0 || pickingColor) return
        if (hands[turn].any { playable(it) }) { note="ابتدا کارت قابل بازی را بازی کن یا کارت بکش."; return }
        drawn=false; turn=next(turn); note="نوبت بازیکن ${turn+1} است."
    }
}

@Composable
fun UnoGameScreen(onExit: () -> Unit) {
    var count by remember { mutableIntStateOf(2) }
    var game by remember { mutableStateOf<UGame?>(null) }
    var tick by remember { mutableIntStateOf(0) }
    val g=game
    MaterialTheme(colorScheme=darkColorScheme(primary=Color(0xFFC9F269), background=Color(0xFF101411), surface=Color(0xFF191F1B))) {
        Column(Modifier.fillMaxSize().background(Color(0xFF101411)).padding(16.dp)) {
            Row(verticalAlignment=Alignment.CenterVertically) {
                Text("اونو", color=Color.White, fontSize=25.sp, fontWeight=FontWeight.Black, modifier=Modifier.weight(1f))
                TextButton(onClick=onExit) { Text("بازگشت", color=Color(0xFFC9F269)) }
            }
            if (g==null) {
                Spacer(Modifier.height(28.dp)); Text("تعداد بازیکنان", color=Color.White, fontSize=18.sp)
                Row(horizontalArrangement=Arrangement.spacedBy(8.dp)) { (2..4).forEach { n -> FilterChip(selected=count==n,onClick={count=n},label={Text("$n نفر")}) } }
                Spacer(Modifier.height(16.dp))
                Text("بازی آفلاین روی یک گوشی؛ دستگاه را بین بازیکنان بچرخانید.", color=Color.LightGray)
                Spacer(Modifier.height(18.dp))
                Button(onClick={game=UGame(count);tick++},modifier=Modifier.fillMaxWidth()) { Text("شروع بازی") }
                Spacer(Modifier.height(12.dp))
                Text("قواعد: کارت هم‌رنگ، هم‌شماره یا هم‌نوع بازی کن. کارت‌های ویژه شامل رد نوبت، تغییر جهت، +۲، تغییر رنگ و +۴ هستند. انباشتن کارت‌های +۲ و +۴ پشتیبانی نمی‌شود.",color=Color.LightGray,fontSize=12.sp,lineHeight=19.sp)
            } else key(tick) {
                Text("کارت روی زمین",color=Color.LightGray)
                Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceEvenly,verticalAlignment=Alignment.CenterVertically) {
                    UCardView(g.discard.last(),false) {}
                    Text("رنگ فعال: ${g.active.label}",color=g.active.shade,fontWeight=FontWeight.Bold)
                }
                Spacer(Modifier.height(10.dp))
                Text("نوبت بازیکن ${g.turn+1} · ${g.hands[g.turn].size} کارت",color=Color(0xFFC9F269),fontSize=18.sp,fontWeight=FontWeight.Bold)
                Text(g.note,color=Color.White,fontSize=12.sp,minLines=2)
                if (g.pickingColor) {
                    Text("رنگ را انتخاب کن",color=Color.White)
                    Row(horizontalArrangement=Arrangement.spacedBy(6.dp)) { UColor.values().filter{it!=UColor.Wild}.forEach { c -> Button(onClick={g.color(c);tick++},colors=ButtonDefaults.buttonColors(containerColor=c.shade)){Text(c.label)} } }
                }
                if (g.winner>=0) {
                    Text("🏆 بازیکن ${g.winner+1} برنده شد!",color=Color(0xFFC9F269),fontSize=22.sp,fontWeight=FontWeight.Black)
                    Button(onClick={game=null}) { Text("بازی جدید") }
                } else {
                    Spacer(Modifier.height(8.dp)); Text("کارت‌های بازیکن ${g.turn+1}",color=Color.White)
                    LazyRow(horizontalArrangement=Arrangement.spacedBy(7.dp)) {
                        itemsIndexed(g.hands[g.turn]) { i,c -> UCardView(c,g.playable(c)) { g.play(i);tick++ } }
                    }
                    Spacer(Modifier.height(12.dp))
                    Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(8.dp)) {
                        Button(onClick={g.draw();tick++},modifier=Modifier.weight(1f)){Text(if(g.pending>0) "برداشتن ${g.pending} کارت" else "کشیدن کارت")}
                        OutlinedButton(onClick={g.pass();tick++},modifier=Modifier.weight(1f)){Text("رد نوبت")}
                    }
                    Spacer(Modifier.height(10.dp))
                    Text(g.hands.mapIndexed{i,h->"بازیکن ${i+1}: ${h.size}"}.joinToString("  |  "),color=Color.LightGray,fontSize=11.sp)
                }
            }
        }
    }
}
@Composable
private fun UCardView(card: UCard, enabled: Boolean, onClick: () -> Unit) {
    Column(Modifier.width(72.dp).height(108.dp).clip(RoundedCornerShape(12.dp)).background(card.color.shade).clickable(enabled=enabled){onClick()}.padding(5.dp),horizontalAlignment=Alignment.CenterHorizontally,verticalArrangement=Arrangement.Center) {
        Text(card.title,color=Color.White,fontSize=13.sp,fontWeight=FontWeight.Black,textAlign=TextAlign.Center)
        Text(if(enabled) "قابل بازی" else card.color.label,color=Color.White.copy(alpha=.8f),fontSize=8.sp)
    }
}
