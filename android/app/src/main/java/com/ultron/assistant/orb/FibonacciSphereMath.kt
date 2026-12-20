package com.ultron.assistant.orb

import com.ultron.assistant.model.OrbState
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.exp
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sin
import kotlin.math.sqrt

data class SpherePoint(
    val x: Float,
    val y: Float,
    val z: Float,
    val phase: Float
)

data class ProjectedDot(
    val screenX: Float,
    val screenY: Float,
    val radiusPx: Float,
    val alpha: Float,
    val depth: Float
)

data class OrbAnimationTargets(
    val radiusMultiplier: Float,
    val dotScale: Float,
    val baseAlpha: Float,
    val rotationSpeedY: Float,
    val radialSpread: Float
)

object FibonacciSphereMath {
    const val DEFAULT_DOT_COUNT = 700
    val GOLDEN_ANGLE: Double = PI * (3.0 - sqrt(5.0))

    fun generatePoints(count: Int = DEFAULT_DOT_COUNT): List<SpherePoint> {
        require(count >= 2) { "Point count must be at least 2" }
        val denom = (count - 1).toDouble()
        return List(count) { i ->
            val y = 1.0 - (i / denom) * 2.0
            val radiusAtY = sqrt(max(0.0, 1.0 - y * y))
            val theta = GOLDEN_ANGLE * i
            SpherePoint(
                x = (cos(theta) * radiusAtY).toFloat(),
                y = y.toFloat(),
                z = (sin(theta) * radiusAtY).toFloat(),
                phase = ((i * 0.37) % (PI * 2.0)).toFloat()
            )
        }
    }

    fun computeTargets(
        state: OrbState,
        elapsedSeconds: Float,
        audioLevel: Float
    ): OrbAnimationTargets {
        val level = audioLevel.coerceIn(0f, 1f)
        return when (state) {
            OrbState.STANDBY -> {
                val breathe = sin(elapsedSeconds * 1.35f) * 0.025f
                OrbAnimationTargets(
                    radiusMultiplier = 1f + breathe,
                    dotScale = 0.96f,
                    baseAlpha = 0.44f,
                    rotationSpeedY = 0.18f,
                    radialSpread = 0f
                )
            }
            OrbState.LISTENING -> OrbAnimationTargets(
                radiusMultiplier = 1.03f + level * 0.14f,
                dotScale = 1.02f + level * 0.28f,
                baseAlpha = 0.78f + level * 0.22f,
                rotationSpeedY = 0.42f + level * 0.35f,
                radialSpread = level * 0.22f
            )
            OrbState.THINKING -> OrbAnimationTargets(
                radiusMultiplier = 0.93f + sin(elapsedSeconds * 3.8f) * 0.022f,
                dotScale = 0.74f,
                baseAlpha = 0.84f,
                rotationSpeedY = 1.68f,
                radialSpread = 0f
            )
            OrbState.SPEAKING -> OrbAnimationTargets(
                radiusMultiplier = 1.0f + level * 0.28f + 0.02f * sin(elapsedSeconds * 4.5f),
                dotScale = 1.06f + level * 0.56f,
                baseAlpha = 0.92f + level * 0.08f,
                rotationSpeedY = 0.54f + level * 0.42f,
                radialSpread = level * 0.12f
            )
        }
    }

    fun damp(current: Float, target: Float, dtSeconds: Float, response: Float = 9.5f): Float {
        val factor = 1f - exp((-dtSeconds * response).toDouble()).toFloat()
        return current + (target - current) * factor
    }

    fun projectPoint(
        point: SpherePoint,
        cosY: Float,
        sinY: Float,
        cosX: Float,
        sinX: Float,
        centerX: Float,
        centerY: Float,
        baseRadius: Float,
        radiusMultiplier: Float,
        radialSpread: Float,
        dotScale: Float,
        baseAlpha: Float,
        elapsedSeconds: Float,
        density: Float
    ): ProjectedDot {
        val x1 = point.x * cosY + point.z * sinY
        val z1 = -point.x * sinY + point.z * cosY
        val y2 = point.y * cosX - z1 * sinX
        val z2 = point.y * sinX + z1 * cosX

        val radialWave = if (radialSpread > 0.001f) {
            1f + radialSpread * (0.55f + 0.45f * sin(elapsedSeconds * 7.5f + point.phase))
        } else {
            1f
        }

        val radius = baseRadius * radiusMultiplier * radialWave
        val perspective = 2.8f / (2.8f - z2 * 0.6f)
        val px = centerX + x1 * radius * perspective
        val py = centerY + y2 * radius * perspective

        val depth = ((z2 + 1f) * 0.5f).coerceIn(0f, 1f)
        val dotRadius = (0.9f + depth * 1.45f) * density * dotScale * (0.85f + perspective * 0.15f)
        val alpha = min(1f, max(0.08f, baseAlpha * (0.20f + depth * 0.80f)))

        return ProjectedDot(
            screenX = px,
            screenY = py,
            radiusPx = dotRadius,
            alpha = alpha,
            depth = depth
        )
    }
}
