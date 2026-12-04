package com.clashforge.clashforge_mobile

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.sin
import kotlin.math.floor

class BaseTrackerTest {
    private val w = 2392; private val h = 1080

    /** A textured "base": one round building of random shade per [cell] px, on wavy grass. */
    private fun scene(seed: Int, cell: Int = 60): (Double, Double) -> Int = { x, y ->
        val cx = floor(x / cell).toInt(); val cy = floor(y / cell).toInt()
        val n = ((cx * 73856093) xor (cy * 19349663) xor (seed * 83492791)) and 0x7fffffff
        val dx = x - (cx * cell + 20 + n % 20); val dy = y - (cy * cell + 20 + (n / 20) % 20)
        if (n % 3 != 0 && dx * dx + dy * dy < 300) 40 + (n / 400) % 180 else (90 + 20 * sin((x + seed * 500) / 37) * sin(y / 29)).toInt()
    }

    /** The screen after the player dragged by (tx, ty) and zoomed by s: new(x) = old((x - t) / s). */
    private fun frame(f: (Double, Double) -> Int, s: Double, tx: Double, ty: Double): IntArray {
        val (g, sh) = BaseTracker.smallGray(w, h) { x, y -> f((x - tx) / s, (y - ty) / s).let { (it shl 16) or (it shl 8) or it } }
        return BaseTracker.prepare(g, BaseTracker.W, sh)
    }

    @Test fun followsDragsAndZoomsAndLosesAnotherScreen() {
        val base = scene(1)
        val t = BaseTracker(frame(base, 1.0, 0.0, 0.0), BaseTracker.W, 108)
        val k = BaseTracker.W.toDouble() / w  // full -> small pixels
        for ((s, tx, ty) in listOf(Triple(1.0, 60.0, 0.0), Triple(1.0, 200.0, 50.0), Triple(1.08, 220.0, 40.0), Triple(1.15, 150.0, -40.0))) {
            t.track(frame(base, s, tx, ty))
            assertFalse("lost at s=$s", t.lost)
            assertEquals(s, t.scale.toDouble(), 0.03)
            assertEquals(tx * k, t.tx.toDouble(), 2.5)
            assertEquals(ty * k, t.ty.toDouble(), 2.5)
        }
        t.track(frame(scene(2, cell = 90), 1.0, 0.0, 0.0))  // another base / a menu (real screenshots scored 12-16)
        assertTrue("another screen must not match (cost ${t.cost})", t.lost)
    }
}
