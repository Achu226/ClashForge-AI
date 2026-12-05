package com.clashforge.clashforge_mobile

import android.graphics.Bitmap
import android.graphics.Typeface
import android.text.SpannableStringBuilder
import android.text.Spanned
import android.text.style.ForegroundColorSpan
import android.text.style.RelativeSizeSpan
import android.text.style.StyleSpan
import com.google.android.gms.tasks.Tasks
import com.google.firebase.auth.FirebaseAuth
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.TimeUnit

/** War Room backend calls. [key] is set when going through the internet tunnel (see [Link]). */
class WarRoomApi(private val baseUrl: String, private val key: String? = null) {
    val viaInternet get() = key != null

    /** One bubble tap. The backend looks at the screen and answers with a stage: done (battle plan), village, review
     *  or other. For a base, [onPlan] gets the Tactician's plan ~4 s before the checked result. */
    fun analyze(screen: Bitmap, townHall: Int, heroes: List<String>, playstyle: String,
                onMarks: (JSONObject) -> Unit, onPlan: (JSONObject) -> Unit): JSONObject {
        // 1280 px wide, q75: ~200 KB instead of ~1.1 MB, so the internet tunnel uploads 5x faster. Same readings in tests
        // (the defense detector works at 1024 px; village digits are read from fractional crops).
        val small = if (screen.width > 1280) Bitmap.createScaledBitmap(screen, 1280, screen.height * 1280 / screen.width, true) else screen
        val jpeg = ByteArrayOutputStream().also { small.compress(Bitmap.CompressFormat.JPEG, 75, it) }.toByteArray()
        val uploadId = upload(jpeg).getString("upload_id")
        val body = JSONObject()
            .put("upload_id", uploadId)
            .put("attacker_town_hall", townHall)
            .put("available_heroes", JSONArray(heroes))
            .put("preferred_playstyle", playstyle)
            .toString().toByteArray()
        val conn = open("/api/v1/battle/analyze?stream=true", "application/json", body)
        try {
            conn.outputStream.use { it.write(body) }
            val code = conn.responseCode
            if (code !in 200..299) {
                throw IllegalStateException("HTTP $code: ${errorMessage(conn.errorStream?.bufferedReader()?.readText().orEmpty())}")
            }
            conn.inputStream.bufferedReader().useLines { lines ->
                for (line in lines) {
                    if (line.isBlank()) continue
                    val step = JSONObject(line)
                    when (step.optString("stage")) {
                        "marks" -> step.optJSONObject("marks")?.let(onMarks)
                        "plan" -> onPlan(step.getJSONObject("tactician_plan"))
                        "done", "village", "review", "other" -> return step
                        "error" -> throw IllegalStateException(step.optString("message", "War Room failed"))
                    }
                }
            }
            throw IllegalStateException("War Room stopped before the plan was ready")
        } finally {
            conn.disconnect()
        }
    }

    private fun upload(jpeg: ByteArray): JSONObject {
        val boundary = "----warroom${System.nanoTime()}"
        val head = "--$boundary\r\nContent-Disposition: form-data; name=\"file\"; filename=\"base.jpg\"\r\n" +
            "Content-Type: image/jpeg\r\n\r\n"
        val body = head.toByteArray() + jpeg + "\r\n--$boundary--\r\n".toByteArray()
        return post("/api/v1/battle/upload", "multipart/form-data; boundary=$boundary", body)
    }

    private fun open(path: String, contentType: String, body: ByteArray) =
        (URL(baseUrl.trimEnd('/') + path).openConnection() as HttpURLConnection).apply {
            requestMethod = "POST"; doOutput = true
            connectTimeout = 10_000; readTimeout = 300_000  // a battle run takes ~15 s; slack for a busy laptop
            setRequestProperty("Content-Type", contentType)
            auth()
            setFixedLengthStreamingMode(body.size)
        }

    private fun post(path: String, contentType: String, body: ByteArray): JSONObject {
        val conn = open(path, contentType, body)
        try {
            conn.outputStream.use { it.write(body) }
            val code = conn.responseCode
            val text = (if (code in 200..299) conn.inputStream else conn.errorStream)?.bufferedReader()?.readText().orEmpty()
            if (code !in 200..299) throw IllegalStateException("HTTP $code: ${errorMessage(text)}")
            return JSONObject(text)
        } finally {
            conn.disconnect()
        }
    }

    fun get(path: String): JSONObject = JSONObject(getText(path))

    /** For endpoints that answer `null` when there is nothing yet (e.g. no village reading). */
    fun getOptional(path: String): JSONObject? = getText(path).let { if (it.trim() == "null") null else JSONObject(it) }

    private fun getText(path: String): String {
        val (code, text) = call("GET", path)
        if (code !in 200..299) throw IllegalStateException(errorMessage(text))
        return text
    }

    /** Any call without a body (GET, DELETE): status code and response text. */
    fun call(method: String, path: String): Pair<Int, String> {
        val conn = (URL(baseUrl.trimEnd('/') + path).openConnection() as HttpURLConnection).apply {
            requestMethod = method; connectTimeout = 10_000; readTimeout = 30_000
            auth()
        }
        try {
            val code = conn.responseCode
            return code to (if (code in 200..299) conn.inputStream else conn.errorStream)?.bufferedReader()?.readText().orEmpty()
        } finally {
            conn.disconnect()
        }
    }

    /** A picture (base layout) from the War Room; throws on any non-2xx answer. */
    fun bytes(path: String): ByteArray {
        val conn = (URL(baseUrl.trimEnd('/') + path).openConnection() as HttpURLConnection).apply {
            connectTimeout = 10_000; readTimeout = 30_000
            auth()
        }
        try {
            if (conn.responseCode !in 200..299) throw IOException("HTTP ${conn.responseCode}")
            return conn.inputStream.readBytes()
        } finally {
            conn.disconnect()
        }
    }

    /** The tunnel key, and who is signed in: the Google user's Firebase ID token (Firebase refreshes it near expiry). */
    private fun HttpURLConnection.auth() {
        key?.let { setRequestProperty("X-War-Room-Key", it) }
        runCatching {  // no Firebase app or nobody signed in: no token (the laptop's own website works without one)
            FirebaseAuth.getInstance().currentUser?.let { Tasks.await(it.getIdToken(false), 15, TimeUnit.SECONDS).token }
        }.getOrNull()?.let { setRequestProperty("Authorization", "Bearer $it") }
    }

    private fun errorMessage(text: String): String = runCatching {
        val j = JSONObject(text)  // backend ApiError: {code, message, details}
        j.optString("message").takeIf { it.isNotBlank() } ?: j.optString("detail", text)
    }.getOrDefault(text).take(300)

    /** What the result panel shows: a headline block plus a styled body. */
    class Plan(val title: String, val stars: Int, val stats: String, val body: CharSequence)

    companion object {
        private const val GOLD = 0xFFF7C548.toInt()

        fun format(r: JSONObject): Plan {
            val bp = r.getJSONObject("final_blueprint")
            val s = bp.getJSONObject("approved_strategy")
            val scout = r.getJSONObject("scout_report")
            val conf = (bp.getJSONObject("confidence").optDouble("score", 0.0) * 100).toInt()
            val th = if (scout.isNull("estimated_town_hall")) "" else "Enemy TH${scout.optInt("estimated_town_hall")} · "
            val stats = "${s.optInt("expected_destruction_pct")}% destruction · confidence $conf%\n" +
                "$th${scout.optJSONArray("defenses")?.length() ?: 0} defenses spotted"
            val out = strategy(s)
            section(out, "CHIEF'S FIXES", bp.optJSONArray("key_adjustments_applied")) { null }
            header(out, "VERDICT"); out.append(bp.optString("war_room_verdict"))
            return Plan(s.getString("strategy_name"), s.optInt("expected_stars").coerceIn(0, 3), stats, out)
        }

        /** Builders and resources read from the home village, plus the account's next upgrades (saved on the phone). */
        fun formatVillage(hud: JSONObject, tasks: JSONArray?): Plan {
            val free = hud.optInt("builders_free"); val total = hud.optInt("builders_total")
            val out = SpannableStringBuilder()
            header(out, "RESOURCES")
            for ((sym, color, name, key) in listOf(
                listOf("●", 0xFFF7C548.toInt(), "Gold", "gold"), listOf("●", 0xFFE85CE8.toInt(), "Elixir", "elixir"),
                listOf("●", 0xFF9A8CFF.toInt(), "Dark elixir", "dark_elixir"), listOf("◆", 0xFF6DDE5A.toInt(), "Gems", "gems"))) {
                val at = out.length
                out.append(sym as String)
                out.setSpan(ForegroundColorSpan(color as Int), at, out.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
                out.append(" $name ${num(hud.optLong(key as String))}\n")
            }
            header(out, "BUILDERS")
            out.append(if (free > 0) "$free of $total builders are free: start upgrades!\n" else "All $total builders are busy.\n")
            section(out, "MAIN UPGRADES", tasks) { null }
            return Plan("Your village", -1, "$free/$total builders free", out)
        }

        /** The Critic's review of a finished attack. */
        fun formatReview(r: JSONObject): Plan {
            val out = SpannableStringBuilder()
            if (!r.isNull("plan_name")) { header(out, "PLAN USED"); out.append(r.optString("plan_name")).append('\n') }
            section(out, "GOOD", r.optJSONArray("good_points")) { null }
            section(out, "MISTAKES", r.optJSONArray("mistakes")) { null }
            section(out, "NEXT TIME", r.optJSONArray("next_time")) { null }
            return Plan("Attack review", r.optInt("stars").coerceIn(0, 3), "${r.optInt("destruction_pct")}% destruction", out)
        }

        private fun num(v: Long) = String.format(java.util.Locale.US, "%,d", v)

        /** Where to start and what to kill first, from the detector marks (same data as the arrow and rings). */
        fun weakPoint(marks: JSONObject?): SpannableStringBuilder {
            val out = SpannableStringBuilder()
            if (marks == null) return out
            header(out, "WEAK POINT")
            marks.optJSONObject("entry")?.let {
                val n = it.optInt("defenses")
                out.append("Start at ${it.optString("sector")}: only $n defense${if (n == 1) "" else "s"} there\n")
            }
            val threats = marks.optJSONArray("threats")
            if (threats != null && threats.length() > 0) {
                val counts = LinkedHashMap<String, Int>()
                for (i in 0 until threats.length()) threats.getJSONObject(i).optString("name").let { counts[it] = (counts[it] ?: 0) + 1 }
                out.append("Kill or spell first: ").append(counts.entries.joinToString(", ") { if (it.value > 1) "${it.key} ×${it.value}" else it.key }).append('\n')
            }
            return out
        }

        /** The Tactician's plan before the Critic and Chief finish: army already fitted by code, verdict to come. */
        fun formatDraft(tacticianPlan: JSONObject): Plan {
            val s = tacticianPlan.getJSONObject("primary_strategy")
            val out = strategy(s)
            header(out, "VERDICT"); out.append("Critic and Chief are checking this plan…")
            return Plan(s.getString("strategy_name"), s.optInt("expected_stars").coerceIn(0, 3),
                "${s.optInt("expected_destruction_pct")}% destruction · draft", out)
        }

        private fun strategy(s: JSONObject): SpannableStringBuilder {
            val out = SpannableStringBuilder()
            section(out, "ARMY", s.optJSONArray("army_composition")) { "${it.optInt("count")} × ${it.optString("name")}" }
            section(out, "SPELLS", s.optJSONArray("spells")) { "${it.optInt("count")} × ${it.optString("name")}" }
            if (!s.isNull("siege_machine") && s.optString("siege_machine").isNotBlank()) {
                header(out, "SIEGE"); out.append(s.optString("siege_machine")).append('\n')
            }
            section(out, "HEROES", s.optJSONArray("hero_roles")) { null }
            section(out, "ATTACK PLAN", s.optJSONArray("phases")) {
                val timing = if (it.isNull("timing_note")) "" else " (${it.optString("timing_note")})"
                "${it.optInt("phase_number")}. ${it.optString("title")} — ${it.optString("entry_sector")}\n   ${it.optString("objective")}$timing"
            }
            return out
        }

        private fun header(out: SpannableStringBuilder, title: String) {
            if (out.isNotEmpty()) out.append('\n')
            val at = out.length
            out.append(title).append('\n')
            out.setSpan(ForegroundColorSpan(GOLD), at, out.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
            out.setSpan(StyleSpan(Typeface.BOLD), at, out.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
            out.setSpan(RelativeSizeSpan(1.15f), at, out.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
        }

        private fun section(out: SpannableStringBuilder, title: String, items: JSONArray?, line: (JSONObject) -> String?) {
            if (items == null || items.length() == 0) return
            header(out, title)
            for (i in 0 until items.length()) {
                val o = items.optJSONObject(i)
                out.append("• ").append(if (o != null) line(o) else items.optString(i)).append('\n')
            }
        }
    }
}
