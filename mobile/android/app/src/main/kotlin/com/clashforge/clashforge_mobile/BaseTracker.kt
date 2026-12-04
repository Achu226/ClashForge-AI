package com.clashforge.clashforge_mobile

import kotlin.math.abs
import kotlin.math.min
import kotlin.math.roundToInt

/** Keeps the attack marks on the base: finds how far the player dragged and zoomed the game view since the tap,
 *  by matching small blurred grayscale frames ([W] wide). Plain Kotlin, so it runs in unit tests.
 *  Prototype on real bases: drags found to 1 px, zooms to ~1 %, cost ≤ 6 on the same base, 12-16 on another screen.
 *  Position: current = [scale] * tapped + ([tx], [ty]), in small-frame pixels. */
class BaseTracker(ref: IntArray, val w: Int, val h: Int) {
    var scale = 1f; private set
    var tx = 0f; private set
    var ty = 0f; private set
    var cost = 0f; private set
    val lost get() = cost > LOST

    private val px: IntArray
    private val py: IntArray
    private val pv: IntArray

    init {  // up to 4 strongest-edge points per 12x12 cell of the middle of the screen (the game's buttons sit at the edges)
        val g = IntArray(w * h)
        for (y in 1 until h - 1) for (x in 1 until w - 1) {
            val i = y * w + x
            g[i] = abs(ref[i + 1] - ref[i - 1]) + abs(ref[i + w] - ref[i - w])
        }
        val xs = ArrayList<Int>(); val ys = ArrayList<Int>()
        var cy = (h * 0.15).toInt()
        while (cy <= (h * 0.85).toInt() - CELL) {
            var cx = (w * 0.15).toInt()
            while (cx <= (w * 0.85).toInt() - CELL) {
                val cell = (0 until CELL * CELL).map { (cy + it / CELL) * w + cx + it % CELL }
                for (i in cell.sortedByDescending { g[it] }.take(4)) if (g[i] > 6) { xs.add(i % w); ys.add(i / w) }
                cx += CELL
            }
            cy += CELL
        }
        px = xs.toIntArray(); py = ys.toIntArray(); pv = IntArray(px.size) { ref[py[it] * w + px[it]] }
    }

    /** Mean clipped gray difference over the points that land in the play area; too few there = no match. */
    fun cost(cur: IntArray, s: Float, tx: Float, ty: Float): Float {
        val x0 = (w * 0.08).toInt(); val x1 = (w * 0.92).toInt(); val y0 = (h * 0.1).toInt(); val y1 = (h * 0.9).toInt()
        var sum = 0; var n = 0
        for (k in px.indices) {
            val x = (s * px[k] + tx).roundToInt(); val y = (s * py[k] + ty).roundToInt()
            if (x < x0 || x >= x1 || y < y0 || y >= y1) continue
            sum += min(abs(cur[y * w + x] - pv[k]), CLIP); n++
        }
        return if (n < 0.3 * px.size) CLIP.toFloat() else sum.toFloat() / n
    }

    /** Update the position from a new frame ([prepare]d, same size as the tapped one). */
    fun track(cur: IntArray) {
        val r = if (lost) 60 else 30  // lost: look further
        var best = cost(cur, scale, tx, ty); var bs = scale; var bx = tx; var by = ty
        for (ss in floatArrayOf(scale, scale * 1.05f, scale / 1.05f, scale * 1.1f, scale / 1.1f, scale * 1.21f, scale / 1.21f)) {
            var dx = -r
            while (dx <= r) {
                var dy = -r
                while (dy <= r) {
                    val c = cost(cur, ss, tx + dx, ty + dy)
                    if (c < best) { best = c; bs = ss; bx = tx + dx; by = ty + dy }
                    dy += 2
                }
                dx += 2
            }
        }
        var s = bs; var x = bx; var y = by
        val cx = w / 2f; val cy = h / 2f
        for (st in floatArrayOf(2f, 1f, 0.5f)) {
            var improved = true
            while (improved) {
                improved = false
                for ((ds, ddx, ddy) in listOf(Triple(st * .02f, 0f, 0f), Triple(-st * .02f, 0f, 0f), Triple(0f, st, 0f),
                        Triple(0f, -st, 0f), Triple(0f, 0f, st), Triple(0f, 0f, -st))) {
                    val ns = s * (1 + ds)  // zoom about the screen centre, so a zoom step needs no big shift
                    val nx = x + ddx + (s - ns) * ((cx - x) / s); val ny = y + ddy + (s - ns) * ((cy - y) / s)
                    val c = cost(cur, ns, nx, ny)
                    if (c < best) { best = c; s = ns; x = nx; y = ny; improved = true }
                }
            }
        }
        scale = s; tx = x; ty = y; cost = best
    }

    companion object {
        const val W = 240  // small-frame width
        const val LOST = 9f
        private const val CLIP = 60
        private const val CELL = 12

        /** Small grayscale frame, blurred twice so a match is found a few pixels off, not only at the exact pixel. */
        fun prepare(gray: IntArray, w: Int, h: Int): IntArray = blur(blur(gray, w, h), w, h)

        private fun blur(a: IntArray, w: Int, h: Int, r: Int = 2): IntArray {  // separable box blur, edges repeated
            val k = 2 * r + 1
            val t = IntArray(w * h); val out = IntArray(w * h)
            for (y in 0 until h) for (x in 0 until w) {
                var s = 0
                for (d in -r..r) s += a[y * w + (x + d).coerceIn(0, w - 1)]
                t[y * w + x] = s / k
            }
            for (y in 0 until h) for (x in 0 until w) {
                var s = 0
                for (d in -r..r) s += t[(y + d).coerceIn(0, h - 1) * w + x]
                out[y * w + x] = s / k
            }
            return out
        }

        /** [W]-wide gray frame from any full-size picture; [argb] reads one pixel. Each small pixel averages 4x4 samples. */
        fun smallGray(fullW: Int, fullH: Int, argb: (Int, Int) -> Int): Pair<IntArray, Int> {
            val h = (fullH.toFloat() * W / fullW).roundToInt()
            val out = IntArray(W * h)
            val bx = fullW.toFloat() / W; val by = fullH.toFloat() / h
            for (y in 0 until h) for (x in 0 until W) {
                var s = 0
                for (j in 0 until 4) for (i in 0 until 4) {
                    val c = argb(((x + (i + .5f) / 4) * bx).toInt().coerceIn(0, fullW - 1), ((y + (j + .5f) / 4) * by).toInt().coerceIn(0, fullH - 1))
                    s += (((c shr 16) and 255) * 299 + ((c shr 8) and 255) * 587 + (c and 255) * 114) / 1000
                }
                out[y * W + x] = s / 16
            }
            return out to h
        }
    }
}
