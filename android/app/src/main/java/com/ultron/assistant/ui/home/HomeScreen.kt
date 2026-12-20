package com.ultron.assistant.ui.home

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ultron.assistant.model.AppLanguage
import com.ultron.assistant.model.OrbState
import com.ultron.assistant.ui.UltronUiState
import com.ultron.assistant.ui.orb.FibonacciOrb
import com.ultron.assistant.ui.theme.UltronColors

@Composable
fun HomeScreen(
    uiState: UltronUiState,
    onOrbClick: () -> Unit,
    onOpenSettings: () -> Unit,
    onRequestMicPermission: () -> Unit,
    modifier: Modifier = Modifier
) {
    val showTeluguSubtitle = uiState.settings.language == AppLanguage.TELUGU ||
        uiState.settings.language == AppLanguage.TENGLISH

    Box(
        modifier = modifier
            .fillMaxSize()
            .background(UltronColors.Black)
            .statusBarsPadding()
            .navigationBarsPadding()
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 24.dp, vertical = 16.dp)
                .align(Alignment.TopCenter),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = "ULTRON",
                style = MaterialTheme.typography.labelMedium.copy(
                    color = UltronColors.White,
                    fontSize = 13.sp,
                    letterSpacing = 5.sp,
                    fontWeight = FontWeight.Light
                )
            )
            TextButton(
                onClick = onOpenSettings,
                contentPadding = PaddingValues(horizontal = 8.dp, vertical = 8.dp),
                modifier = Modifier.heightIn(min = 48.dp)
            ) {
                Text(
                    text = "settings",
                    style = MaterialTheme.typography.labelMedium.copy(
                        color = UltronColors.Gray
                    )
                )
            }
        }

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .align(Alignment.Center)
                .padding(horizontal = 24.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            FibonacciOrb(
                state = uiState.orbState,
                audioLevel = uiState.audioLevel,
                onClick = onOrbClick
            )

            Spacer(modifier = Modifier.height(28.dp))

            AnimatedContent(
                targetState = uiState.orbState,
                transitionSpec = { fadeIn() togetherWith fadeOut() },
                label = "orb_state_label"
            ) { state ->
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(
                        text = state.displayLabel,
                        style = MaterialTheme.typography.labelMedium.copy(
                            color = if (state == OrbState.STANDBY) UltronColors.Gray else UltronColors.White,
                            fontSize = 12.sp,
                            letterSpacing = 3.2.sp
                        )
                    )
                    if (showTeluguSubtitle) {
                        Spacer(modifier = Modifier.height(6.dp))
                        Text(
                            text = state.teluguLabel,
                            style = MaterialTheme.typography.bodySmall.copy(
                                color = UltronColors.DimGray,
                                fontSize = 13.sp
                            )
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(18.dp))

            val statusCopy = uiState.errorMessage ?: uiState.transcriptLine
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 44.dp),
                contentAlignment = Alignment.Center
            ) {
                if (statusCopy.isNotBlank()) {
                    Text(
                        text = statusCopy,
                        style = MaterialTheme.typography.bodySmall.copy(
                            color = if (uiState.errorMessage != null) UltronColors.White else UltronColors.Gray,
                            fontFamily = if (uiState.errorMessage != null) FontFamily.Monospace else FontFamily.SansSerif,
                            letterSpacing = if (uiState.errorMessage != null) 1.sp else 0.2.sp
                        ),
                        textAlign = TextAlign.Center,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.padding(horizontal = 16.dp)
                    )
                }
            }
        }

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .align(Alignment.BottomCenter)
                .padding(horizontal = 24.dp, vertical = 28.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            when {
                !uiState.settings.hasApiKey -> {
                    OutlinedButton(
                        onClick = onOpenSettings,
                        shape = RoundedCornerShape(0.dp),
                        border = BorderStroke(1.dp, UltronColors.White),
                        colors = ButtonDefaults.outlinedButtonColors(contentColor = UltronColors.White),
                        modifier = Modifier.heightIn(min = 48.dp)
                    ) {
                        Text(
                            text = "configure api key",
                            style = MaterialTheme.typography.labelMedium.copy(color = UltronColors.White)
                        )
                    }
                }

                !uiState.micGranted -> {
                    OutlinedButton(
                        onClick = onRequestMicPermission,
                        shape = RoundedCornerShape(0.dp),
                        border = BorderStroke(1.dp, UltronColors.White),
                        colors = ButtonDefaults.outlinedButtonColors(contentColor = UltronColors.White),
                        modifier = Modifier.heightIn(min = 48.dp)
                    ) {
                        Text(
                            text = "allow microphone",
                            style = MaterialTheme.typography.labelMedium.copy(color = UltronColors.White)
                        )
                    }
                }

                else -> {
                    Text(
                        text = if (uiState.orbState == OrbState.STANDBY) {
                            "tap orb to speak"
                        } else {
                            "tap orb to end"
                        },
                        style = MaterialTheme.typography.labelSmall.copy(color = UltronColors.DimGray)
                    )
                }
            }

            Spacer(modifier = Modifier.height(10.dp))

            Text(
                text = "${uiState.settings.voiceId.lowercase()} · ${uiState.settings.language.code}",
                style = MaterialTheme.typography.labelSmall.copy(color = UltronColors.Gray)
            )
        }
    }
}
