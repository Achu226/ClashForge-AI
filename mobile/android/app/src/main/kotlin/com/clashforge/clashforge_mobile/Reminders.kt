package com.clashforge.clashforge_mobile

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.SystemClock
import java.net.URLEncoder
import java.text.DateFormat
import java.util.Date

/** Hourly check of the linked account: clan war attacks left (urgent in the last 2 h), idle builders, next tasks. */
object Reminders {
    private const val CHANNEL = "reminders"
    private const val URGENT_CHANNEL = "war_urgent"
    private const val THREE_HOURS = 3 * 3600_000L
    private const val TWELVE_HOURS = 12 * 3600_000L
    private const val DAY = 24 * 3600_000L
    private const val URGENT_HOURS = 2.0  // "war ends soon" alert

    // shortcut: alarms stop after a phone restart until the app is opened again; add a BOOT_COMPLETED receiver if that matters.
    fun schedule(ctx: Context) {
        val am = ctx.getSystemService(AlarmManager::class.java)
        am.setInexactRepeating(AlarmManager.ELAPSED_REALTIME_WAKEUP, SystemClock.elapsedRealtime() + AlarmManager.INTERVAL_HOUR,
            AlarmManager.INTERVAL_HOUR, pending(ctx))
    }

    fun cancel(ctx: Context) = ctx.getSystemService(AlarmManager::class.java).cancel(pending(ctx))

    private fun pending(ctx: Context) = PendingIntent.getBroadcast(ctx, 0, Intent(ctx, ReminderReceiver::class.java),
        PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)

    /** Posts the reminders that are due (all of them when [force]); returns their titles, or the error. Network: call off the main thread. */
    fun check(ctx: Context, force: Boolean): List<String> {
        val prefs = ctx.getSharedPreferences(BubbleService.PREFS, Context.MODE_PRIVATE)
        val tag = prefs.getString("tag", null) ?: return listOf("Link your account first")
        val api = Link.api(ctx)
        val path = "/api/v1/player/" + URLEncoder.encode(tag, "UTF-8")
        val now = System.currentTimeMillis()
        val posted = mutableListOf<String>()
        return try {
            val war = api.get("$path/war")
            val state = war.optString("state")
            val left = war.optInt("attacks_left")
            val hours = if (war.isNull("hours_left")) "" else " · ${war.optDouble("hours_left").toInt()} h left"
            val key = "$state:$left:${war.optString("opponent")}"
            val due = force || key != prefs.getString("warKey", "") || now - prefs.getLong("warAt", 0) > THREE_HOURS
            val warNote = when {
                state == "inWar" && war.optBoolean("in_war") && left > 0 ->
                    "Clan war vs ${war.optString("opponent")}: $left attack${if (left > 1) "s" else ""} left$hours" to
                        "Open Clash of Clans and attack. Tap the ⚔ bubble on the enemy base for a plan."
                state == "preparation" && war.optBoolean("in_war") ->
                    "War vs ${war.optString("opponent")} starts soon$hours" to "Scout the enemy bases with the ⚔ bubble now."
                else -> null
            }
            if (warNote != null && due) {
                notify(ctx, 1, warNote.first, warNote.second); posted += warNote.first
                prefs.edit().putString("warKey", key).putLong("warAt", now).apply()
            }
            // Last hours of battle day with attacks unused: one loud alert per war, even if a reminder just went out.
            val hoursLeft = if (war.isNull("hours_left")) null else war.optDouble("hours_left")
            val urgentKey = "${war.optString("opponent")}:${war.optInt("team_size")}"
            if (state == "inWar" && war.optBoolean("in_war") && left > 0 && hoursLeft != null && hoursLeft <= URGENT_HOURS &&
                (force || prefs.getString("urgentKey", "") != urgentKey)) {
                val title = "War ends in ${if (hoursLeft < 1) "under 1 h" else "${hoursLeft.toInt()} h"}: " +
                    "$left attack${if (left > 1) "s" else ""} left!"
                notify(ctx, 3, title, "Attack now or the stars are lost. Tap the ⚔ bubble on the enemy base for a plan.",
                    urgent = true)
                posted += title
                prefs.edit().putString("urgentKey", urgentKey).apply()
            }
            WarRoomWidget.saveWar(ctx, war)
            // Idle builders, from the bubble's last village reading (the official API has no builders).
            val hud = runCatching { api.getOptional("/api/v1/village/hud") }.getOrNull()
            WarRoomWidget.saveHud(ctx, hud)
            val readAt = prefs.getLong("widgetHudAt", 0)
            val free = hud?.optInt("builders_free") ?: 0
            if (hud != null && free > 0 && now - readAt < DAY &&
                (force || prefs.getString("idleKey", "") != hud.optString("created_at"))) {
                val title = "$free builder${if (free > 1) "s are" else " is"} idle"
                val next = api.get(path).optJSONArray("tasks")?.let { t ->
                    (0 until t.length()).map { t.getString(it) }.firstOrNull { it.startsWith("Builder:") } }
                notify(ctx, 4, title, "Your village at ${DateFormat.getTimeInstance(DateFormat.SHORT).format(Date(readAt))} had " +
                    "$free of ${hud.optInt("builders_total")} builders free." + (next?.let { " Next: ${it.removePrefix("Builder: ")}." } ?: ""))
                posted += title
                prefs.edit().putString("idleKey", hud.optString("created_at")).apply()
            }
            WarRoomWidget.render(ctx)
            if (force || now - prefs.getLong("taskAt", 0) > TWELVE_HOURS) {
                val tasks = api.get(path).optJSONArray("tasks")
                if (tasks != null && tasks.length() > 0) {
                    val lines = (0 until tasks.length()).map { tasks.getString(it) }
                    notify(ctx, 2, "Builder tasks for today", lines.joinToString("\n")); posted += "Builder tasks"
                    prefs.edit().putLong("taskAt", now).apply()
                }
            }
            if (posted.isEmpty()) listOf(if (state == "inWar" || state == "preparation") "War: nothing to do" else "No war right now") else posted
        } catch (e: Exception) {
            Link.forget()
            listOf("Could not check: ${e.message}")  // laptop off or not reachable: try again next hour
        }
    }

    private fun notify(ctx: Context, id: Int, title: String, text: String, urgent: Boolean = false) {
        val nm = ctx.getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(NotificationChannel(CHANNEL, "War and builder reminders", NotificationManager.IMPORTANCE_DEFAULT))
        // Android 8+: the channel decides how loud a notification is (heads-up for this one).
        nm.createNotificationChannel(NotificationChannel(URGENT_CHANNEL, "War ending soon", NotificationManager.IMPORTANCE_HIGH))
        val open = ctx.packageManager.getLaunchIntentForPackage("com.supercell.clashofclans")
            ?: Intent(ctx, MainActivity::class.java)
        val n = Notification.Builder(ctx, if (urgent) URGENT_CHANNEL else CHANNEL)
            .setSmallIcon(android.R.drawable.ic_dialog_info)
            .setContentTitle(title).setContentText(text)
            .setStyle(Notification.BigTextStyle().bigText(text))
            .setContentIntent(PendingIntent.getActivity(ctx, id, open, PendingIntent.FLAG_IMMUTABLE))
            .setAutoCancel(true)
            .build()
        nm.notify(id, n)
    }
}

class ReminderReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val done = goAsync()
        Thread { try { Reminders.check(context, force = false) } finally { done.finish() } }.start()
    }
}
