package com.ultron.assistant.orb

import com.ultron.assistant.model.OrbState
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.sqrt

class FibonacciSphereMathTest {
    @Test
    fun generatesExact700UnitSpherePoints() {
        val points = FibonacciSphereMath.generatePoints(700)
        assertEquals(700, points.size)
        for (pt in points) {
            val len = sqrt((pt.x * pt.x + pt.y * pt.y + pt.z * pt.z).toDouble())
            assertTrue("Expected unit vector length near 1.0, got $len", len in 0.99..1.01)
        }
    }

    @Test
    fun generatesSymmetricPoles() {
        val points = FibonacciSphereMath.generatePoints(700)
        assertEquals(1f, points.first().y, 0.001f)
        assertEquals(-1f, points.last().y, 0.001f)
    }

    @Test
    fun speakingAndThinkingTargetsDifferClearlyFromStandby() {
        val standby = FibonacciSphereMath.computeTargets(OrbState.STANDBY, 1.0f, 0.0f)
        val thinking = FibonacciSphereMath.computeTargets(OrbState.THINKING, 1.0f, 0.0f)
        val speaking = FibonacciSphereMath.computeTargets(OrbState.SPEAKING, 1.0f, 0.8f)

        assertTrue(thinking.rotationSpeedY > standby.rotationSpeedY * 4f)
        assertTrue(speaking.radiusMultiplier > standby.radiusMultiplier)
        assertTrue(speaking.baseAlpha > standby.baseAlpha)
    }

    @Test
    fun projectionProducesBoundedAlphaAndPositiveRadius() {
        val points = FibonacciSphereMath.generatePoints(700)
        val dot = FibonacciSphereMath.projectPoint(
            point = points[100],
            cosY = 1f,
            sinY = 0f,
            cosX = 1f,
            sinX = 0f,
            centerX = 500f,
            centerY = 500f,
            baseRadius = 200f,
            radiusMultiplier = 1f,
            radialSpread = 0f,
            dotScale = 1f,
            baseAlpha = 0.8f,
            elapsedSeconds = 2f,
            density = 2f
        )
        assertTrue(dot.radiusPx > 0f)
        assertTrue(dot.alpha in 0.08f..1f)
        assertTrue(dot.depth in 0f..1f)
    }

    @Test
    fun dampConvergesMonotonicallyTowardTarget() {
        val next = FibonacciSphereMath.damp(current = 0f, target = 1f, dtSeconds = 0.016f)
        assertTrue("Expected damped value between 0 and 1, got $next", next > 0f && next < 1f)
    }
}
