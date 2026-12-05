package com.clashforge.clashforge_mobile

import android.Manifest
import android.content.ContentValues
import android.content.Intent
import android.provider.MediaStore
import android.os.Build
import android.media.projection.MediaProjectionManager
import android.net.Uri
import android.provider.Settings
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel
import org.json.JSONObject

/** Flutter screen = settings; this bridge stores them and starts the bubble service with screen-capture consent. */
class MainActivity : FlutterActivity() {
    private var pending: MethodChannel.Result? = null

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "warroom").setMethodCallHandler { call, result ->
            val prefs = getSharedPreferences(BubbleService.PREFS, MODE_PRIVATE)
            when (call.method) {
                "canDrawOverlays" -> result.success(Settings.canDrawOverlays(this))
                "hasUsageAccess" -> result.success(BubbleService.hasUsageAccess(this))
                "openUsageSettings" -> {
                    startActivity(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS, Uri.parse("package:$packageName")))
                    result.success(null)
                }
                "openOverlaySettings" -> {
                    startActivity(Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:$packageName")))
                    result.success(null)
                }
                "load" -> result.success(mapOf(
                    "baseUrl" to prefs.getString("baseUrl", "http://127.0.0.1:8000"),
                    "th" to prefs.getInt("th", 12),
                    "playstyle" to prefs.getString("playstyle", "hybrid"),
                    "heroes" to prefs.getString("heroes", "Barbarian King|Archer Queen|Grand Warden")!!
                        .split("|").filter { it.isNotBlank() },
                    "running" to BubbleService.running,
                    "marks" to prefs.getBoolean("marks", true),  // draw the entry arrow + threat rings on enemy bases
                    "tag" to prefs.getString("tag", null),
                    "account" to prefs.getString("account", null),
                    "reminders" to prefs.getBoolean("reminders", false),
                    "accounts" to prefs.getString("accounts", "{}"),  // every linked account: tag -> account JSON
                    "hud" to prefs.getString("hud", null),  // builders + resources the bubble read from the village
                    "hudAt" to prefs.getLong("hudAt", 0L),
                    "layouts" to prefs.getString("layouts", "[]"),  // saved base layout links: [{name, url}]
                ).also { if (prefs.getBoolean("reminders", false)) Reminders.schedule(this) })  // re-arm after a reboot
                "saveLayouts" -> {
                    prefs.edit().putString("layouts", call.argument<String>("layouts")!!).apply(); result.success(null)
                }
                "openLink" -> result.success(runCatching {  // Clash of Clans opens a layout link and asks to copy it
                    startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(call.argument<String>("url")!!)))
                }.isSuccess)
                "saveSettings" -> { saveSettings(call.arguments as Map<*, *>); result.success(null) }
                "saveAccount" -> {  // also = switch: the saved account becomes the current one
                    val tag = call.argument<String>("tag")!!
                    val account = call.argument<String>("account")!!
                    val all = JSONObject(prefs.getString("accounts", "{}")!!).put(tag, JSONObject(account))
                    val switched = prefs.getString("tag", null) != tag
                    prefs.edit().putString("tag", tag).putString("account", account).putString("accounts", all.toString())
                        .apply { if (switched) remove("hud").remove("hudAt") }.apply()  // the village reading was another account's
                    result.success(null)
                }
                "http" -> Thread {  // app screens: one call through the link (USB, else internet tunnel + key)
                    val r = runCatching {
                        Link.call(applicationContext) { api ->
                            api.call(call.argument<String>("method")!!, call.argument<String>("path")!!) to api.viaInternet
                        }
                    }
                    runOnUiThread {
                        r.fold({ (res, net) -> result.success(mapOf("code" to res.first, "body" to res.second, "internet" to net)) },
                            { Link.forget(); result.error("offline", it.message ?: "War Room not reachable", null) })
                    }
                }.start()
                "httpBytes" -> Thread {  // base layout pictures, through the same link
                    val r = runCatching { Link.call(applicationContext) { it.bytes(call.argument<String>("path")!!) } }
                    runOnUiThread { r.fold({ result.success(it) }, { result.error("offline", it.message, null) }) }
                }.start()
                "saveImage" -> result.success(runCatching {  // into the gallery: Pictures/ClashForge
                    // shortcut: RELATIVE_PATH needs Android 10+; older phones get false (would need storage permission)
                    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) error("Android 10+ only")
                    val values = ContentValues().apply {
                        put(MediaStore.Images.Media.DISPLAY_NAME, call.argument<String>("name")!!)
                        put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg")
                        put(MediaStore.Images.Media.RELATIVE_PATH, "Pictures/ClashForge")
                    }
                    val uri = contentResolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values)!!
                    contentResolver.openOutputStream(uri)!!.use { it.write(call.argument<ByteArray>("bytes")!!) }
                }.isSuccess)
                "refreshWidget" -> {
                    Thread { WarRoomWidget.refresh(applicationContext) }.start(); result.success(null)
                }
                "mergeAccounts" -> {  // accounts linked on the website: added, the current one stays current
                    val all = JSONObject(prefs.getString("accounts", "{}")!!)
                    val add = JSONObject(call.argument<String>("accounts")!!)
                    add.keys().forEach { all.put(it, add.getJSONObject(it)) }
                    val edit = prefs.edit().putString("accounts", all.toString())
                    if (prefs.getString("tag", null) == null) add.keys().asSequence().firstOrNull()?.let {
                        edit.putString("tag", it).putString("account", add.getJSONObject(it).toString())
                    }
                    edit.apply(); result.success(null)
                }
                "unlink" -> {  // removes the current account; the next linked one (if any) becomes current
                    val all = JSONObject(prefs.getString("accounts", "{}")!!).apply { remove(prefs.getString("tag", "")) }
                    val next = all.keys().asSequence().firstOrNull()
                    val edit = prefs.edit().putString("accounts", all.toString()).remove("hud").remove("hudAt")
                    if (next != null) {
                        edit.putString("tag", next).putString("account", all.getJSONObject(next).toString())
                    } else {
                        edit.remove("tag").remove("account").putBoolean("reminders", false)
                        Reminders.cancel(this)
                    }
                    edit.apply(); result.success(null)
                }
                "enableReminders" -> {
                    if (Build.VERSION.SDK_INT >= 33) requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 1)
                    prefs.edit().putBoolean("reminders", true).apply()
                    Reminders.schedule(this); result.success(null)
                }
                "checkNow" -> Thread {
                    val posted = Reminders.check(applicationContext, force = true)
                    runOnUiThread { result.success(posted) }
                }.start()
                "start" -> {
                    saveSettings(call.arguments as Map<*, *>)
                    if (BubbleService.running) { result.success(true); return@setMethodCallHandler }  // settings updated
                    pending = result
                    @Suppress("DEPRECATION")
                    startActivityForResult(getSystemService(MediaProjectionManager::class.java).createScreenCaptureIntent(), REQ)
                }
                "stop" -> { stopService(Intent(this, BubbleService::class.java)); result.success(null) }
                else -> result.notImplemented()
            }
        }
    }

    private fun saveSettings(a: Map<*, *>) {
        getSharedPreferences(BubbleService.PREFS, MODE_PRIVATE).edit()
            .putString("baseUrl", a["baseUrl"] as String)
            .putInt("th", (a["th"] as Number).toInt())
            .putString("playstyle", a["playstyle"] as String)
            .putString("heroes", (a["heroes"] as List<*>).joinToString("|"))
            .putBoolean("marks", a["marks"] as? Boolean ?: true)
            .apply()
    }

    @Deprecated("FlutterActivity delivers activity results here")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode != REQ) return
        val ok = resultCode == RESULT_OK && data != null
        if (ok) {
            startForegroundService(Intent(this, BubbleService::class.java).putExtra("code", resultCode).putExtra("data", data))
        }
        pending?.success(ok)
        pending = null
    }

    companion object { private const val REQ = 4711 }
}
