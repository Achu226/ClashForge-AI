package com.clashforge.clashforge_mobile

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.widget.RemoteViews
import org.json.JSONObject
import java.net.URLEncoder
import java.text.DateFormat
import java.time.Instant
import java.util.Date
import java.util.Locale

/** Home-screen widget: free builders, resources (last village reading) and clan war attacks left. */
class WarRoomWidget : AppWidgetProvider() {
    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
        render(context)  // saved data at once, fresh data when the laptop answers
        val done = goAsync()
        Thread { try { refresh(context) } finally { done.finish() } }.start()
    }

    companion object {
        /** Fetch the latest reading and war from the War Room, keep them, redraw. Network: call off the main thread. */
        fun refresh(ctx: Context) {
            val prefs = ctx.getSharedPreferences(BubbleService.PREFS, Context.MODE_PRIVATE)
            val api = Link.api(ctx)
            runCatching { api.getOptional("/api/v1/village/hud") }.onSuccess { saveHud(ctx, it) }
            prefs.getString("tag", null)?.let { tag ->
                runCatching { api.get("/api/v1/player/" + URLEncoder.encode(tag, "UTF-8") + "/war") }
                    .onSuccess { saveWar(ctx, it) }
            }
            render(ctx)  // laptop off: the last saved numbers stay, with their time
        }

        /** [hud] from the backend (has created_at) or from a bubble tap (read now). */
        fun saveHud(ctx: Context, hud: JSONObject?) {
            if (hud == null) return
            val at = hud.optString("created_at").takeIf { it.isNotEmpty() }
                ?.let { runCatching { Instant.parse(it).toEpochMilli() }.getOrNull() } ?: System.currentTimeMillis()
            ctx.getSharedPreferences(BubbleService.PREFS, Context.MODE_PRIVATE).edit()
                .putString("widgetHud", hud.toString()).putLong("widgetHudAt", at).apply()
        }

        fun saveWar(ctx: Context, war: JSONObject) {
            ctx.getSharedPreferences(BubbleService.PREFS, Context.MODE_PRIVATE).edit()
                .putString("widgetWar", war.toString()).putLong("widgetWarAt", System.currentTimeMillis()).apply()
        }

        fun render(ctx: Context) {
            val manager = AppWidgetManager.getInstance(ctx)
            val ids = manager.getAppWidgetIds(ComponentName(ctx, WarRoomWidget::class.java))
            if (ids.isEmpty()) return
            val prefs = ctx.getSharedPreferences(BubbleService.PREFS, Context.MODE_PRIVATE)
            val hud = prefs.getString("widgetHud", null)?.let { runCatching { JSONObject(it) }.getOrNull() }
            val war = prefs.getString("widgetWar", null)?.let { runCatching { JSONObject(it) }.getOrNull() }
            val views = RemoteViews(ctx.packageName, R.layout.widget_war_room)
            if (hud == null) {
                views.setTextViewText(R.id.widget_builders, "No village reading yet")
                views.setTextViewText(R.id.widget_resources, "Tap the ⚔ bubble on your home village")
                views.setTextViewText(R.id.widget_time, "")
            } else {
                val free = hud.optInt("builders_free")
                views.setTextViewText(R.id.widget_builders,
                    if (free > 0) "👷 $free of ${hud.optInt("builders_total")} builders free" else "👷 All builders busy")
                views.setTextViewText(R.id.widget_resources, "🪙 ${short(hud.optLong("gold"))}   " +
                    "💧 ${short(hud.optLong("elixir"))}   ⚫ ${short(hud.optLong("dark_elixir"))}")
                views.setTextViewText(R.id.widget_time, "Village read " +
                    DateFormat.getTimeInstance(DateFormat.SHORT).format(Date(prefs.getLong("widgetHudAt", 0))))
            }
            views.setTextViewText(R.id.widget_war, warLine(war))
            val open = ctx.packageManager.getLaunchIntentForPackage("com.supercell.clashofclans")
                ?: Intent(ctx, MainActivity::class.java)
            views.setOnClickPendingIntent(R.id.widget_root,
                PendingIntent.getActivity(ctx, 10, open, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
            manager.updateAppWidget(ids, views)
        }

        private fun warLine(w: JSONObject?): String {
            if (w == null) return "⚔ War: link your account in the app"
            val hours = if (w.isNull("hours_left")) "" else " · ${w.optDouble("hours_left").toInt()} h left"
            return when (w.optString("state")) {
                "noClan" -> "⚔ Not in a clan"
                "private" -> "⚔ Clan war log is private"
                "preparation" -> "⚔ Prep day vs ${w.optString("opponent")}$hours"
                "inWar" -> if (w.optBoolean("in_war")) "⚔ ${w.optInt("attacks_left")} war attack(s) left$hours"
                           else "⚔ War on, you are not in the lineup"
                "warEnded" -> "⚔ War ended"
                else -> "⚔ No war right now"
            }
        }

        private fun short(v: Long): String = when {
            v >= 1_000_000 -> String.format(Locale.US, "%.2fM", v / 1_000_000.0)
            v >= 1_000 -> "${v / 1_000}K"
            else -> v.toString()
        }
    }
}
