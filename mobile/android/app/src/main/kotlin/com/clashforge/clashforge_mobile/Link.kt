package com.clashforge.clashforge_mobile

import android.content.Context
import android.content.SharedPreferences
import org.json.JSONObject
import java.io.IOException
import java.net.ConnectException
import java.net.HttpURLConnection
import java.net.URL
import java.net.UnknownHostException
import javax.crypto.Mac
import javax.crypto.spec.SecretKeySpec

/** Which War Room address answers now: the phone on USB (adb reverse) first, else the internet tunnel with its key.
 *  The tunnel address changes when the laptop restarts it (backend/scripts/tunnel.py): a dead one is replaced from
 *  the relay, and only trusted when it is signed with this phone's key. Network: call off the main thread. */
object Link {
    const val LOCAL = "http://127.0.0.1:8000"
    private const val RELAY = "https://ntfy.sh/"
    @Volatile private var cached: Pair<WarRoomApi, Long>? = null

    fun api(ctx: Context): WarRoomApi {
        cached?.let { (api, at) -> if (System.currentTimeMillis() - at < 30_000) return api }
        return find(ctx.getSharedPreferences(BubbleService.PREFS, Context.MODE_PRIVATE)).also {
            cached = it to System.currentTimeMillis()
        }
    }

    /** A call just failed: look for a working address again on the next one. */
    fun forget() { cached = null }

    /** One call. If the remembered address is gone (USB wire pulled, tunnel restarted), find a working one and retry once,
     *  so unplugging switches to the internet at once instead of showing "offline" for up to 30 s. */
    fun <T> call(ctx: Context, block: (WarRoomApi) -> T): T {
        val remembered = cached != null
        return try { block(api(ctx)) } catch (e: IOException) {
            if (e !is ConnectException && e !is UnknownHostException) throw e  // not a dead address (e.g. slow laptop)
            forget()
            if (!remembered) throw e
            block(api(ctx))
        }
    }

    private fun find(p: SharedPreferences): WarRoomApi {
        val local = p.getString("baseUrl", LOCAL)!!
        if (alive(local, null)) {  // on USB: also pick up the key and the tunnel address (pairing)
            runCatching { WarRoomApi(local).get("/api/v1/connect") }.getOrNull()?.let { c ->
                val e = p.edit()
                for ((json, pref) in listOf("tunnel_url" to "tunnelUrl", "key" to "apiKey", "relay_topic" to "relayTopic"))
                    if (!c.isNull(json)) e.putString(pref, c.getString(json))
                e.apply()
            }
            return WarRoomApi(local)
        }
        val key = p.getString("apiKey", null) ?: return WarRoomApi(local)  // never paired: only USB can work
        p.getString("tunnelUrl", null)?.let { if (alive(it, key)) return WarRoomApi(it, key) }
        relayed(p.getString("relayTopic", null), key)?.let { url ->
            p.edit().putString("tunnelUrl", url).apply()
            if (alive(url, key)) return WarRoomApi(url, key)
        }
        return WarRoomApi(local)  // nothing answers: callers show their "laptop not reachable" message
    }

    private fun alive(url: String, key: String?): Boolean = runCatching {
        val c = (URL(url.trimEnd('/') + "/health").openConnection() as HttpURLConnection).apply {
            connectTimeout = 3_000; readTimeout = 6_000
            key?.let { setRequestProperty("X-War-Room-Key", it) }
        }
        try { c.responseCode == 200 } finally { c.disconnect() }
    }.getOrDefault(false)

    /** Newest tunnel address on the relay that carries a valid signature ("<url> <hmac-sha256 hex>"). */
    private fun relayed(topic: String?, key: String): String? {
        if (topic.isNullOrBlank()) return null
        val text = runCatching {
            val c = (URL("$RELAY$topic/json?poll=1&since=12h").openConnection() as HttpURLConnection).apply {
                connectTimeout = 5_000; readTimeout = 10_000
            }
            try { c.inputStream.bufferedReader().readText() } finally { c.disconnect() }
        }.getOrNull() ?: return null
        return text.lines().filter { it.isNotBlank() }.mapNotNull { line ->
            val parts = runCatching { JSONObject(line).optString("message") }.getOrDefault("").split(" ")
            parts.takeIf { it.size == 2 && it[0].startsWith("https://") && it[1] == sign(it[0], key) }?.get(0)
        }.lastOrNull()
    }

    fun sign(url: String, key: String): String =
        Mac.getInstance("HmacSHA256").apply { init(SecretKeySpec(key.toByteArray(), "HmacSHA256")) }
            .doFinal(url.toByteArray()).joinToString("") { "%02x".format(it) }
}
