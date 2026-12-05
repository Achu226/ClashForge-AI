package com.clashforge.clashforge_mobile

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.AppOpsManager
import android.app.Service
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.Image
import android.media.ImageReader
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.os.IBinder
import android.os.Looper
import android.util.DisplayMetrics
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import org.json.JSONObject
import java.util.concurrent.Executors
import kotlin.math.abs

/** Floating bubble over any app (Clash of Clans): tap = capture the screen, send it to the War Room, show the plan. */
class BubbleService : Service() {
    companion object {
        const val PREFS = "warroom"
        @Volatile var running = false
        private const val CHANNEL = "warroom"
        private val GOLD = Color.parseColor("#F7C548")
        private val GOLD_DEEP = Color.parseColor("#B8860B")
        private val INK = Color.parseColor("#140D07")
        private val GREEN = Color.parseColor("#6DBE2F")
        private val RED = Color.parseColor("#D9342B")
        const val GAME = "com.supercell.clashofclans"

        /** Usage access (special permission) lets the bubble see which app is open; without it the bubble is always shown. */
        fun hasUsageAccess(ctx: Context): Boolean {
            val ops = ctx.getSystemService(AppOpsManager::class.java)
            val mode = if (Build.VERSION.SDK_INT >= 29)
                ops.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, android.os.Process.myUid(), ctx.packageName)
            else @Suppress("DEPRECATION") ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, android.os.Process.myUid(), ctx.packageName)
            return mode == AppOpsManager.MODE_ALLOWED
        }
    }

    private lateinit var wm: WindowManager
    private var projection: MediaProjection? = null
    private var display: VirtualDisplay? = null
    private var reader: ImageReader? = null
    private var latest: Image? = null  // newest screen frame, kept so a tap never gets a stale one
    private val lock = Any()
    private lateinit var bubble: TextView
    private var panel: View? = null
    private var marks: View? = null
    private val clearMarks = Runnable { removeMarks() }
    private val main = Handler(Looper.getMainLooper())
    private val frames = HandlerThread("frames").apply { start() }
    private val onFrames = Handler(frames.looper)
    @Volatile private var tracker: BaseTracker? = null  // follows the base the marks were drawn on
    private var trackedAt = 0L  // timestamp of the last frame tracked
    private var lostSince = 0L  // when the tracker last lost the base (0 = it sees it)
    private val trackLoop = object : Runnable {
        override fun run() {
            val t = tracker
            if (t != null) {
                var fullW = 0
                val frame = synchronized(lock) {
                    val img = latest
                    if (img == null || img.timestamp == trackedAt) null  // screen unchanged
                    else { trackedAt = img.timestamp; fullW = img.width; smallGray(img) }
                }
                if (frame != null && frame.size == t.w * t.h) {
                    t.track(BaseTracker.prepare(frame, t.w, t.h))
                    val f = fullW.toFloat() / t.w
                    val s = t.scale; val ox = t.tx * f; val oy = t.ty * f; val lost = t.lost
                    main.post { (marks as? MarksView)?.move(s, ox, oy, lost) }
                    lostSince = if (!lost) 0L else lostSince.takeIf { it > 0 } ?: System.currentTimeMillis()
                }
                // Gone 2 s (left the base, loading screen): drop the marks, or a look-alike base (home) gets them.
                if (lostSince > 0 && System.currentTimeMillis() - lostSince > 2000) {
                    lostSince = 0L; tracker = null; main.post { removeMarks() }; return
                }
            }
            onFrames.postDelayed(this, 160)
        }
    }
    private val io = Executors.newSingleThreadExecutor()
    private var busy = false
    private var inGame = true  // stays true without usage access (no way to tell)
    private var online = true
    private var lastPoll = System.currentTimeMillis() - 3_600_000  // first poll looks back 1 h for the open app
    private val resumed = LinkedHashSet<String>()  // apps with a resumed activity, newest last
    private lateinit var bubbleBg: GradientDrawable
    private var offlinePanel = false
    private val net = object : ConnectivityManager.NetworkCallback() {
        override fun onCapabilitiesChanged(n: Network, caps: NetworkCapabilities) {
            val ok = caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) &&
                caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)
            main.post { setOnline(ok) }
        }
        override fun onLost(n: Network) { main.post { setOnline(false) } }
    }
    private val gamePoll = object : Runnable {
        override fun run() {
            if (hasUsageAccess(this@BubbleService)) foregroundApp()?.let { pkg ->
                val now = pkg == GAME
                if (now != inGame) { inGame = now; applyVisibility() }
            }
            main.postDelayed(this, 1500)
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        startInForeground()  // Android 14+: must run before getMediaProjection
        if (projection == null && intent != null) {
            val data: Intent? = if (Build.VERSION.SDK_INT >= 33) intent.getParcelableExtra("data", Intent::class.java)
            else @Suppress("DEPRECATION") intent.getParcelableExtra("data")
            if (data == null) { stopSelf(); return START_NOT_STICKY }
            val mpm = getSystemService(MediaProjectionManager::class.java)
            val mp = mpm.getMediaProjection(intent.getIntExtra("code", 0), data)
            if (mp == null) { stopSelf(); return START_NOT_STICKY }  // consent token rejected
            mp.registerCallback(object : MediaProjection.Callback() {
                override fun onStop() { stopSelf() }
            }, main)
            projection = mp
            val (w, h, dpi) = screen()
            reader = newReader(w, h)
            display = projection!!.createVirtualDisplay(
                "warroom", w, h, dpi, DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR, reader!!.surface, null, null)
            wm = getSystemService(WindowManager::class.java)
            showBubble()
            if (hasUsageAccess(this)) { inGame = false; applyVisibility() }  // shown once Clash of Clans is open
            main.post(gamePoll)
            getSystemService(ConnectivityManager::class.java).registerDefaultNetworkCallback(net, main)
        }
        running = true
        return START_NOT_STICKY
    }

    override fun onDestroy() {
        running = false
        main.removeCallbacks(gamePoll)
        runCatching { getSystemService(ConnectivityManager::class.java).unregisterNetworkCallback(net) }
        runCatching { wm.removeView(bubble) }
        panel?.let { runCatching { wm.removeView(it) } }
        removeMarks()
        display?.release(); reader?.close(); synchronized(lock) { latest?.close(); latest = null }
        projection?.stop(); frames.quitSafely(); io.shutdownNow()
        super.onDestroy()
    }

    private fun startInForeground() {
        val nm = getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(NotificationChannel(CHANNEL, "War Room bubble", NotificationManager.IMPORTANCE_LOW))
        val n = Notification.Builder(this, CHANNEL)
            .setContentTitle("ClashForge War Room")
            .setContentText("Tap the floating bubble to analyze the enemy base")
            .setSmallIcon(android.R.drawable.ic_menu_camera)
            .build()
        if (Build.VERSION.SDK_INT >= 29) startForeground(1, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION)
        else startForeground(1, n)
    }

    private fun screen(): Triple<Int, Int, Int> {
        val wmgr = getSystemService(WindowManager::class.java)
        val dpi = resources.displayMetrics.densityDpi
        return if (Build.VERSION.SDK_INT >= 30) {
            val b = wmgr.currentWindowMetrics.bounds
            Triple(b.width(), b.height(), dpi)
        } else {
            val m = DisplayMetrics()
            @Suppress("DEPRECATION") wmgr.defaultDisplay.getRealMetrics(m)
            Triple(m.widthPixels, m.heightPixels, dpi)
        }
    }

    private fun newReader(w: Int, h: Int): ImageReader =
        ImageReader.newInstance(w, h, PixelFormat.RGBA_8888, 3).apply {
            setOnImageAvailableListener({ r ->
                val img = runCatching { r.acquireLatestImage() }.getOrNull() ?: return@setOnImageAvailableListener
                synchronized(lock) { latest?.close(); latest = img }
            }, onFrames)
        }

    /** RGBA_8888 frame -> the tracker's small gray frame; call holding [lock] (the frame is not closed). */
    private fun smallGray(img: Image): IntArray {
        val p = img.planes[0]; val buf = p.buffer; val rs = p.rowStride; val ps = p.pixelStride
        return BaseTracker.smallGray(img.width, img.height) { x, y ->
            val o = y * rs + x * ps
            ((buf.get(o).toInt() and 255) shl 16) or ((buf.get(o + 1).toInt() and 255) shl 8) or (buf.get(o + 2).toInt() and 255)
        }.first
    }

    private fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()

    private fun overlayParams(w: Int, h: Int) = WindowManager.LayoutParams(
        w, h, WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
        WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE, PixelFormat.TRANSLUCENT)

    /** The app in front: the newest app that resumed and has not paused since; null = unknown (keep the last answer).
     *  Not just "the last app that resumed": a back-swipe preview resumes and pauses the launcher while the game
     *  stays in front without a new resume event (seen live: the bubble hid inside the game). */
    private fun foregroundApp(): String? {
        val end = System.currentTimeMillis()
        val events = getSystemService(UsageStatsManager::class.java).queryEvents(lastPoll - 2_000, end)
        lastPoll = end
        val e = UsageEvents.Event()
        while (events.hasNextEvent()) {
            events.getNextEvent(e)
            @Suppress("DEPRECATION")
            when (e.eventType) {
                UsageEvents.Event.MOVE_TO_FOREGROUND -> { resumed.remove(e.packageName); resumed.add(e.packageName) }  // = ACTIVITY_RESUMED
                UsageEvents.Event.MOVE_TO_BACKGROUND -> resumed.remove(e.packageName)  // = ACTIVITY_PAUSED
            }
        }
        return resumed.lastOrNull()
    }

    /** Only inside Clash of Clans: leaving the game hides the bubble and closes the panel. */
    private fun applyVisibility() {
        if (busy) return  // mid-capture the bubble is hidden on purpose; the result panel checks inGame
        bubble.visibility = if (inGame) View.VISIBLE else View.GONE
        if (!inGame) { closePanel(); removeMarks() }
    }

    /** Phone internet lost = Clash of Clans disconnects: say so on the bubble and in a panel. */
    private fun setOnline(ok: Boolean) {
        if (ok == online) return
        online = ok
        bubbleBg.colors = if (ok) intArrayOf(GOLD, GOLD_DEEP) else intArrayOf(RED, Color.parseColor("#7A1410"))
        if (!busy) bubble.text = if (ok) "⚔" else "!"
        if (!ok && inGame) {
            showPanel(WarRoomApi.Plan("Game disconnected", -1, "Your phone has no internet",
                "Clash of Clans needs internet and will show \"Connection lost\".\n\n" +
                    "• Turn Wi-Fi or mobile data back on\n• Then tap Reload in the game\n\n" +
                    "The War Room itself still works over USB."))
            offlinePanel = true
        } else if (ok && offlinePanel) {
            closePanel()
        }
    }

    private fun showBubble() {
        bubbleBg = GradientDrawable().apply {
            shape = GradientDrawable.OVAL; gradientType = GradientDrawable.RADIAL_GRADIENT; gradientRadius = dp(34).toFloat()
            colors = intArrayOf(GOLD, GOLD_DEEP); setStroke(dp(3), INK)
        }
        bubble = TextView(this).apply {
            text = "⚔"; textSize = 24f; gravity = Gravity.CENTER; setTextColor(INK)
            background = bubbleBg
            elevation = dp(6).toFloat()
            contentDescription = "Analyze enemy base"
        }
        val lp = overlayParams(dp(56), dp(56)).apply { gravity = Gravity.TOP or Gravity.START; x = dp(8); y = dp(120) }
        var downX = 0f; var downY = 0f; var startX = 0; var startY = 0
        bubble.setOnTouchListener { v, e ->
            when (e.action) {
                MotionEvent.ACTION_DOWN -> { downX = e.rawX; downY = e.rawY; startX = lp.x; startY = lp.y; true }
                MotionEvent.ACTION_MOVE -> {
                    lp.x = startX + (e.rawX - downX).toInt(); lp.y = startY + (e.rawY - downY).toInt()
                    wm.updateViewLayout(bubble, lp); true
                }
                MotionEvent.ACTION_UP -> {
                    if (abs(e.rawX - downX) < dp(8) && abs(e.rawY - downY) < dp(8)) { v.performClick(); onTap() }
                    true
                }
                else -> false
            }
        }
        wm.addView(bubble, lp)
    }

    private fun onTap() {
        if (busy) return
        busy = true
        closePanel(); removeMarks()  // also keeps the old marks out of the new screenshot
        bubble.visibility = View.INVISIBLE  // keep the bubble out of the screenshot
        val (w, h, dpi) = screen()
        val r = reader!!
        if (r.width != w || r.height != h) {  // rotated since start (Clash of Clans runs in landscape)
            val nr = newReader(w, h)
            display!!.resize(w, h, dpi)
            display!!.surface = nr.surface
            synchronized(lock) { latest?.close(); latest = null }
            r.close(); reader = nr
        }
        main.postDelayed({ grab() }, 350)  // let a fresh frame without the bubble arrive
    }

    private fun grab() {
        val img = synchronized(lock) { latest.also { latest = null } }
        bubble.visibility = View.VISIBLE
        if (img == null) { showPanel(WarRoomApi.Plan("Not ready", -1, "", "No screen frame yet. Wait a second and tap again.")); busy = false; return }
        val bmp = try { toBitmap(img) } finally { img.close() }
        onFrames.post {  // the marks are drawn on this screenshot: the tracker follows it from here
            val (g, h) = BaseTracker.smallGray(bmp.width, bmp.height) { x, y -> bmp.getPixel(x, y) }
            tracker = BaseTracker(BaseTracker.prepare(g, BaseTracker.W, h), BaseTracker.W, h)
            lostSince = 0L
        }
        val started = System.currentTimeMillis()
        val tick = object : Runnable {
            override fun run() {
                bubble.textSize = 15f  // "120s" must fit the 56dp bubble
                bubble.text = "${(System.currentTimeMillis() - started) / 1000}s"; main.postDelayed(this, 1000)
            }
        }
        main.post(tick)
        val prefs = getSharedPreferences(PREFS, MODE_PRIVATE)
        io.execute {
            val plan = try {
                val api = Link.api(this)
                var draftAt = 0L
                var weak: CharSequence = ""
                val result = api.analyze(
                    bmp, prefs.getInt("th", 12),
                    prefs.getString("heroes", "")!!.split("|").filter { it.isNotBlank() },
                    prefs.getString("playstyle", "hybrid")!!,
                    { m -> weak = WarRoomApi.weakPoint(m); if (prefs.getBoolean("marks", true)) main.post { showMarks(m) } },
                ) { tactician ->
                    draftAt = (System.currentTimeMillis() - started) / 1000
                    val d = WarRoomApi.formatDraft(tactician)
                    main.post { showPanel(WarRoomApi.Plan(d.title, d.stars, d.stats + " in $draftAt s", withWeak(weak, d.body))) }
                }
                val secs = (System.currentTimeMillis() - started) / 1000
                val offline = if (online) "" else "\n⚠ Phone offline: Clash of Clans is disconnected"
                when (result.optString("stage")) {
                    "village" -> {
                        val hud = result.getJSONObject("hud")
                        prefs.edit().putString("hud", hud.toString()).putLong("hudAt", System.currentTimeMillis()).apply()
                        WarRoomWidget.saveHud(this, hud)
                        WarRoomWidget.render(this)
                        val tasks = prefs.getString("account", null)?.let { runCatching { JSONObject(it).optJSONArray("tasks") }.getOrNull() }
                        val p = WarRoomApi.formatVillage(hud, tasks)
                        WarRoomApi.Plan(p.title, p.stars, p.stats + " · read in $secs s" + offline, p.body)
                    }
                    "review" -> WarRoomApi.formatReview(result.getJSONObject("review")).let {
                        WarRoomApi.Plan(it.title, it.stars, it.stats + offline, it.body)
                    }
                    "other" -> WarRoomApi.Plan("Nothing to do here", -1, "", result.optString("message") + offline)
                    else -> WarRoomApi.format(result.getJSONObject("result")).let {
                        WarRoomApi.Plan(it.title, it.stars, it.stats + "\nPlan in $draftAt s, checked in $secs s" + offline, withWeak(weak, it.body))
                    }
                }
            } catch (e: java.net.SocketTimeoutException) {
                WarRoomApi.Plan("War Room too slow", -1, "No answer in 5 minutes",
                    "The laptop is busy (is something else using the GPU?).\nClose other heavy apps on the laptop and tap the bubble again.")
            } catch (e: Exception) {
                Link.forget()  // the next tap looks for a working address again (USB or internet)
                WarRoomApi.Plan("Could not analyze", -1, e.message.orEmpty(),
                    "Check on the laptop:\n• start.bat is running (backend + internet tunnel)\n" +
                        "• paired once: phone on USB, open the ClashForge app\n• on USB: adb reverse tcp:8000 tcp:8000")
            }
            main.post {
                main.removeCallbacks(tick); bubble.textSize = 24f; bubble.text = if (online) "⚔" else "!"
                busy = false; showPanel(plan); applyVisibility()
            }
        }
    }

    private fun withWeak(weak: CharSequence, body: CharSequence): CharSequence =
        if (weak.isEmpty()) body else android.text.SpannableStringBuilder(weak).append('\n').append(body)

    /** Entry arrow + threat rings over the base. Touches pass through to the game.
     *  Dragging or zooming the game moves the marks with the base ([BaseTracker]); hidden while the base is not found. */
    private fun showMarks(m: JSONObject) {
        removeMarks()
        if (!inGame) return
        val (w, h, _) = screen()
        val v = MarksView(m, w, h)
        val lp = WindowManager.LayoutParams(w, h, WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE or
                WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
            PixelFormat.TRANSLUCENT).apply {
            gravity = Gravity.TOP or Gravity.START
            if (Build.VERSION.SDK_INT >= 28) layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
        }
        wm.addView(v, lp)
        marks = v
        onFrames.post(trackLoop)
        main.postDelayed(clearMarks, 240_000)  // stale after the attack (30 s scouting + 3 min battle)
    }

    private fun removeMarks() {
        main.removeCallbacks(clearMarks)
        onFrames.removeCallbacks(trackLoop)  // keep [tracker]: showMarks clears old marks after grab() built it
        marks?.let { runCatching { wm.removeView(it) } }
        marks = null
    }

    private inner class MarksView(private val m: JSONObject, private val sw: Int, private val sh: Int) : View(this@BubbleService) {
        private val ring = android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG).apply {
            style = android.graphics.Paint.Style.STROKE; strokeWidth = dp(4).toFloat(); setShadowLayer(4f, 0f, 0f, Color.BLACK)
        }
        private val fill = android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG)
        private val text = android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.WHITE; textSize = dp(12).toFloat(); textAlign = android.graphics.Paint.Align.CENTER
            typeface = font(); setShadowLayer(4f, 0f, 1f, Color.BLACK)
        }
        private val at = IntArray(2)
        private var s = 1f; private var ox = 0f; private var oy = 0f  // where the base moved since the tap

        fun move(scale: Float, dx: Float, dy: Float, lost: Boolean) {
            s = scale; ox = dx; oy = dy
            alpha = if (lost) 0f else 1f  // base not found (left it, menu open): no marks in the wrong place
            invalidate()
        }

        override fun onDraw(c: android.graphics.Canvas) {
            getLocationOnScreen(at)  // screenshot fractions are of the whole screen; this view may sit lower
            fun px(o: JSONObject) = o.optDouble("x").toFloat() * sw * s + ox - at[0] to o.optDouble("y").toFloat() * sh * s + oy - at[1]
            val threats = m.optJSONArray("threats")
            if (threats != null) for (i in 0 until threats.length()) {
                val t = threats.getJSONObject(i); val (x, y) = px(t)
                ring.color = RED; c.drawCircle(x, y, dp(20) * s, ring)
                c.drawText(t.optString("name"), x, y + dp(34) * s, text)
            }
            val e = m.optJSONObject("entry") ?: return
            val (ex, ey) = px(e)
            m.optJSONObject("center")?.let { ctr ->  // arrow from the entry toward the core
                val (cx, cy) = px(ctr)
                val len = Math.hypot((cx - ex).toDouble(), (cy - ey).toDouble()).toFloat().coerceAtLeast(1f)
                val ux = (cx - ex) / len; val uy = (cy - ey) / len
                val tipX = ex + ux * minOf(len * 0.45f, dp(110).toFloat()); val tipY = ey + uy * minOf(len * 0.45f, dp(110).toFloat())
                ring.color = GREEN; c.drawLine(ex + ux * dp(24), ey + uy * dp(24), tipX, tipY, ring)
                val head = dp(14).toFloat()
                c.drawLine(tipX, tipY, tipX - head * (ux - uy * 0.6f), tipY - head * (uy + ux * 0.6f), ring)
                c.drawLine(tipX, tipY, tipX - head * (ux + uy * 0.6f), tipY - head * (uy - ux * 0.6f), ring)
            }
            fill.color = Color.argb(150, 109, 190, 47); c.drawCircle(ex, ey, dp(22).toFloat(), fill)
            ring.color = Color.WHITE; c.drawCircle(ex, ey, dp(22).toFloat(), ring)
            text.textSize = dp(14).toFloat(); c.drawText("START HERE", ex, ey + dp(40), text); text.textSize = dp(12).toFloat()
        }
    }

    private fun toBitmap(img: Image): Bitmap {
        val p = img.planes[0]
        val rowPixels = p.rowStride / p.pixelStride  // rows can be padded
        val full = Bitmap.createBitmap(rowPixels, img.height, Bitmap.Config.ARGB_8888)
        full.copyPixelsFromBuffer(p.buffer)
        return if (rowPixels == img.width) full else Bitmap.createBitmap(full, 0, 0, img.width, img.height)
    }

    private fun font(): Typeface =  // the Flutter-bundled display font
        runCatching { Typeface.createFromAsset(assets, "flutter_assets/assets/fonts/LilitaOne-Regular.ttf") }.getOrDefault(Typeface.DEFAULT_BOLD)

    private fun showPanel(plan: WarRoomApi.Plan) {
        closePanel()
        if (!inGame) return  // left the game while the War Room was thinking
        val (w, _, _) = screen()
        val display = font()
        fun label(text: CharSequence, size: Float, color: Int, face: Typeface? = null) = TextView(this).apply {
            this.text = text; textSize = size; setTextColor(color); face?.let { typeface = it }
            setShadowLayer(3f, 0f, 2f, Color.BLACK)
        }
        val box = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(14), dp(12), dp(14), dp(10))
            background = GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM,
                intArrayOf(Color.argb(245, 74, 50, 32), Color.argb(245, 20, 13, 7))).apply {
                cornerRadius = dp(16).toFloat(); setStroke(dp(3), GOLD_DEEP)
            }
        }
        box.addView(label(plan.title, 20f, GOLD, display))
        if (plan.stars >= 0) box.addView(label("★".repeat(plan.stars) + "☆".repeat(3 - plan.stars), 26f, GOLD))
        if (plan.stats.isNotBlank()) box.addView(label(plan.stats, 12f, Color.argb(220, 255, 255, 255)))
        box.addView(View(this).apply { setBackgroundColor(GOLD_DEEP) },
            LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(2)).apply { topMargin = dp(8); bottomMargin = dp(6) })
        val body = label(plan.body, 13f, Color.WHITE).apply { setShadowLayer(0f, 0f, 0f, 0); setLineSpacing(0f, 1.15f) }
        box.addView(ScrollView(this).apply { addView(body) }, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f))
        box.addView(label("CLOSE", 18f, Color.WHITE, display).apply {
            gravity = Gravity.CENTER; setPadding(0, dp(8), 0, dp(10))
            background = GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, intArrayOf(GREEN, Color.parseColor("#3B7A10"))).apply {
                cornerRadius = dp(12).toFloat(); setStroke(dp(3), INK)
            }
            setOnClickListener { closePanel() }
        }, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply { topMargin = dp(8) })
        val lp = overlayParams(maxOf(dp(300), (w * 0.45).toInt()), WindowManager.LayoutParams.MATCH_PARENT)
            .apply { gravity = Gravity.END or Gravity.TOP; x = dp(8) }
        wm.addView(box, lp)
        panel = box
    }

    private fun closePanel() {
        panel?.let { runCatching { wm.removeView(it) } }
        panel = null
        offlinePanel = false
    }
}
