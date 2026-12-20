package com.ultron.assistant.ui.orb

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import com.ultron.assistant.model.OrbState
import com.ultron.assistant.orb.FibonacciSphereMath
import kotlin.math.cos
import kotlin.math.sin

private class OrbMotionState {
    var elapsedSeconds: Float = 0f
    var rotY: Float = 0f
    var smoothLevel: Float = 0f
    var smoothRadiusMul: Float = 1f
    var smoothDotScale: Float = 0.96f
    var smoothBaseAlpha: Float = 0.44f
    var smoothSpeedY: Float = 0.18f
    var smoothSpread: Float = 0f
    var lastFrameNanos: Long = 0L
}

@Composable
fun FibonacciOrb(
    state: OrbState,
    audioLevel: Float,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val points = remember { FibonacciSphereMath.generatePoints(FibonacciSphereMath.DEFAULT_DOT_COUNT) }
    val motion = remember { OrbMotionState() }
    val currentState by rememberUpdatedState(state)
    val currentAudioLevel by rememberUpdatedState(audioLevel.coerceIn(0f, 1f))
    var frameTick by remember { mutableLongStateOf(0L) }

    LaunchedEffect(Unit) {
        while (true) {
            withFrameNanos { nanos ->
                val dt = if (motion.lastFrameNanos == 0L) {
                    1f / 60f
                } else {
                    ((nanos - motion.lastFrameNanos) / 1_000_000_000f).coerceIn(0.001f, 0.05f)
                }
                motion.lastFrameNanos = nanos
                motion.elapsedSeconds += dt

                motion.smoothLevel = FibonacciSphereMath.damp(
                    current = motion.smoothLevel,
                    target = currentAudioLevel,
                    dtSeconds = dt,
                    response = 14f
                )

                val targets = FibonacciSphereMath.computeTargets(
                    state = currentState,
                    elapsedSeconds = motion.elapsedSeconds,
                    audioLevel = motion.smoothLevel
                )

                motion.smoothRadiusMul = FibonacciSphereMath.damp(motion.smoothRadiusMul, targets.radiusMultiplier, dt)
                motion.smoothDotScale = FibonacciSphereMath.damp(motion.smoothDotScale, targets.dotScale, dt)
                motion.smoothBaseAlpha = FibonacciSphereMath.damp(motion.smoothBaseAlpha, targets.baseAlpha, dt)
                motion.smoothSpeedY = FibonacciSphereMath.damp(motion.smoothSpeedY, targets.rotationSpeedY, dt)
                motion.smoothSpread = FibonacciSphereMath.damp(motion.smoothSpread, targets.radialSpread, dt)

                motion.rotY += motion.smoothSpeedY * dt
                frameTick = nanos
            }
        }
    }

    val accessibilityText = when (state) {
        OrbState.STANDBY -> "ULTRON orb, standby. Tap to start live voice conversation."
        OrbState.LISTENING -> "ULTRON orb, listening. Tap to stop."
        OrbState.THINKING -> "ULTRON orb, thinking. Tap to cancel."
        OrbState.SPEAKING -> "ULTRON orb, speaking. Tap to stop."
    }

    val interactionSource = remember { MutableInteractionSource() }

    Canvas(
        modifier = modifier
            .widthIn(max = 340.dp)
            .fillMaxWidth(0.78f)
            .aspectRatio(1f)
            .clip(CircleShape)
            .semantics {
                contentDescription = accessibilityText
                role = Role.Button
            }
            .clickable(
                interactionSource = interactionSource,
                indication = null,
                onClick = onClick
            )
    ) {
        @Suppress("UNUSED_EXPRESSION")
        frameTick

        val cx = size.width * 0.5f
        val cy = size.height * 0.5f
        val baseRadius = minOf(size.width, size.height) * 0.34f
        val rotX = 0.22f + sin(motion.elapsedSeconds * 0.45f) * 0.12f

        val cosY = cos(motion.rotY)
        val sinY = sin(motion.rotY)
        val cosX = cos(rotX)
        val sinX = sin(rotX)

        for (i in points.indices) {
            val dot = FibonacciSphereMath.projectPoint(
                point = points[i],
                cosY = cosY,
                sinY = sinY,
                cosX = cosX,
                sinX = sinX,
                centerX = cx,
                centerY = cy,
                baseRadius = baseRadius,
                radiusMultiplier = motion.smoothRadiusMul,
                radialSpread = motion.smoothSpread,
                dotScale = motion.smoothDotScale,
                baseAlpha = motion.smoothBaseAlpha,
                elapsedSeconds = motion.elapsedSeconds,
                density = density
            )
            val shade = 0.45f + dot.depth * 0.55f
            drawCircle(
                color = Color(red = shade, green = shade, blue = shade, alpha = dot.alpha),
                radius = dot.radiusPx,
                center = Offset(dot.screenX, dot.screenY)
            )
        }
    }
}
