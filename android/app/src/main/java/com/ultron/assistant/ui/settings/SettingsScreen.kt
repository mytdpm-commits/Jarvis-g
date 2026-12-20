package com.ultron.assistant.ui.settings

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ultron.assistant.model.AppLanguage
import com.ultron.assistant.model.ConnectionTestState
import com.ultron.assistant.model.UltronVoices
import com.ultron.assistant.ui.UltronUiState
import com.ultron.assistant.ui.theme.UltronColors

@Composable
fun SettingsScreen(
    uiState: UltronUiState,
    onBack: () -> Unit,
    onSaveApiKey: (String) -> Unit,
    onClearApiKey: () -> Unit,
    onTestConnection: (String) -> Unit,
    onSelectVoice: (String) -> Unit,
    onSelectLanguage: (AppLanguage) -> Unit,
    onSaveUserName: (String) -> Unit,
    onRequestMicPermission: () -> Unit,
    onOpenAppSettings: () -> Unit,
    modifier: Modifier = Modifier
) {
    var apiKeyDraft by remember(uiState.settings.apiKey) {
        mutableStateOf(uiState.settings.apiKey)
    }
    var userNameDraft by remember(uiState.settings.userName) {
        mutableStateOf(uiState.settings.userName)
    }
    var revealApiKey by remember { mutableStateOf(false) }

    val scrollState = rememberScrollState()

    Column(
        modifier = modifier
            .fillMaxSize()
            .background(UltronColors.Black)
            .statusBarsPadding()
            .navigationBarsPadding()
            .verticalScroll(scrollState)
            .padding(horizontal = 24.dp, vertical = 16.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            TextButton(
                onClick = onBack,
                contentPadding = PaddingValues(horizontal = 4.dp, vertical = 8.dp),
                modifier = Modifier.heightIn(min = 48.dp)
            ) {
                Text(
                    text = "back",
                    style = MaterialTheme.typography.labelMedium.copy(color = UltronColors.Gray)
                )
            }
            Text(
                text = "settings",
                style = MaterialTheme.typography.labelMedium.copy(color = UltronColors.White)
            )
        }

        Spacer(modifier = Modifier.height(20.dp))
        HorizontalDivider(color = UltronColors.Divider, thickness = 1.dp)

        SectionHeader(
            title = "gemini api key",
            trailing = if (uiState.settings.hasApiKey) "saved" else "not set"
        )
        OutlinedTextField(
            value = apiKeyDraft,
            onValueChange = { apiKeyDraft = it },
            singleLine = true,
            placeholder = {
                Text(
                    text = "AIza...",
                    style = MaterialTheme.typography.bodyMedium.copy(color = UltronColors.DimGray)
                )
            },
            visualTransformation = if (revealApiKey) {
                VisualTransformation.None
            } else {
                PasswordVisualTransformation()
            },
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password),
            trailingIcon = {
                TextButton(onClick = { revealApiKey = !revealApiKey }) {
                    Text(
                        text = if (revealApiKey) "hide" else "show",
                        style = MaterialTheme.typography.labelSmall.copy(color = UltronColors.Gray)
                    )
                }
            },
            colors = monochromeTextFieldColors(),
            shape = RoundedCornerShape(0.dp),
            modifier = Modifier.fillMaxWidth()
        )
        Spacer(modifier = Modifier.height(12.dp))
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            OutlinedButton(
                onClick = { onSaveApiKey(apiKeyDraft) },
                shape = RoundedCornerShape(0.dp),
                border = BorderStroke(1.dp, UltronColors.White),
                colors = ButtonDefaults.outlinedButtonColors(contentColor = UltronColors.White),
                modifier = Modifier.heightIn(min = 44.dp)
            ) {
                Text(
                    text = "save",
                    style = MaterialTheme.typography.labelSmall.copy(color = UltronColors.White)
                )
            }
            OutlinedButton(
                onClick = { onTestConnection(apiKeyDraft) },
                enabled = uiState.connectionTest != ConnectionTestState.Testing,
                shape = RoundedCornerShape(0.dp),
                border = BorderStroke(1.dp, UltronColors.DimGray),
                colors = ButtonDefaults.outlinedButtonColors(contentColor = UltronColors.OffWhite),
                modifier = Modifier.heightIn(min = 44.dp)
            ) {
                Text(
                    text = if (uiState.connectionTest == ConnectionTestState.Testing) {
                        "testing..."
                    } else {
                        "test live"
                    },
                    style = MaterialTheme.typography.labelSmall.copy(color = UltronColors.OffWhite)
                )
            }
            if (uiState.settings.hasApiKey) {
                TextButton(
                    onClick = {
                        apiKeyDraft = ""
                        onClearApiKey()
                    },
                    modifier = Modifier.heightIn(min = 44.dp)
                ) {
                    Text(
                        text = "clear",
                        style = MaterialTheme.typography.labelSmall.copy(color = UltronColors.Gray)
                    )
                }
            }
        }
        val testStatusCopy = when (val test = uiState.connectionTest) {
            ConnectionTestState.Idle -> "Stored locally using encrypted preferences."
            ConnectionTestState.Testing -> "Verifying Gemini Live WebSocket handshake..."
            ConnectionTestState.Success -> "Live connection verified (gemini-4-live)."
            is ConnectionTestState.Failed -> "Connection failed: ${test.reason}"
        }
        Spacer(modifier = Modifier.height(8.dp))
        Text(
            text = testStatusCopy,
            style = MaterialTheme.typography.bodySmall.copy(
                color = if (uiState.connectionTest == ConnectionTestState.Success) {
                    UltronColors.White
                } else {
                    UltronColors.Gray
                }
            )
        )

        Spacer(modifier = Modifier.height(24.dp))
        HorizontalDivider(color = UltronColors.Divider, thickness = 1.dp)

        SectionHeader(
            title = "voice",
            trailing = uiState.settings.voiceId.lowercase()
        )
        UltronVoices.ALL.forEachIndexed { index, voice ->
            val selected = voice.id == uiState.settings.voiceId
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable { onSelectVoice(voice.id) }
                    .padding(vertical = 14.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(
                            text = voice.id,
                            style = MaterialTheme.typography.bodyMedium.copy(
                                color = if (selected) UltronColors.White else UltronColors.OffWhite
                            )
                        )
                        if (voice.id == UltronVoices.DEFAULT_VOICE_ID) {
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(
                                text = "default",
                                style = MaterialTheme.typography.labelSmall.copy(
                                    color = UltronColors.Gray,
                                    fontSize = 10.sp
                                )
                            )
                        }
                    }
                    Spacer(modifier = Modifier.height(2.dp))
                    Text(
                        text = "${voice.gender.label} · ${voice.tone}",
                        style = MaterialTheme.typography.bodySmall.copy(color = UltronColors.Gray)
                    )
                }
                RadioIndicator(selected = selected)
            }
            if (index < UltronVoices.ALL.lastIndex) {
                HorizontalDivider(color = UltronColors.Divider.copy(alpha = 0.6f), thickness = 1.dp)
            }
        }

        Spacer(modifier = Modifier.height(24.dp))
        HorizontalDivider(color = UltronColors.Divider, thickness = 1.dp)

        SectionHeader(
            title = "language",
            trailing = uiState.settings.language.code
        )
        AppLanguage.entries.forEachIndexed { index, language ->
            val selected = language == uiState.settings.language
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable { onSelectLanguage(language) }
                    .padding(vertical = 14.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = language.nativeLabel,
                        style = MaterialTheme.typography.bodyMedium.copy(
                            color = if (selected) UltronColors.White else UltronColors.OffWhite
                        )
                    )
                    Spacer(modifier = Modifier.height(2.dp))
                    Text(
                        text = language.subtitle,
                        style = MaterialTheme.typography.bodySmall.copy(color = UltronColors.Gray)
                    )
                }
                RadioIndicator(selected = selected)
            }
            if (index < AppLanguage.entries.lastIndex) {
                HorizontalDivider(color = UltronColors.Divider.copy(alpha = 0.6f), thickness = 1.dp)
            }
        }

        Spacer(modifier = Modifier.height(24.dp))
        HorizontalDivider(color = UltronColors.Divider, thickness = 1.dp)

        SectionHeader(title = "your name", trailing = "optional")
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            OutlinedTextField(
                value = userNameDraft,
                onValueChange = { userNameDraft = it },
                singleLine = true,
                placeholder = {
                    Text(
                        text = "How ULTRON should address you",
                        style = MaterialTheme.typography.bodyMedium.copy(color = UltronColors.DimGray)
                    )
                },
                colors = monochromeTextFieldColors(),
                shape = RoundedCornerShape(0.dp),
                modifier = Modifier.weight(1f)
            )
            OutlinedButton(
                onClick = { onSaveUserName(userNameDraft) },
                shape = RoundedCornerShape(0.dp),
                border = BorderStroke(1.dp, UltronColors.DimGray),
                colors = ButtonDefaults.outlinedButtonColors(contentColor = UltronColors.White),
                modifier = Modifier.heightIn(min = 52.dp)
            ) {
                Text(
                    text = "set",
                    style = MaterialTheme.typography.labelSmall.copy(color = UltronColors.White)
                )
            }
        }

        Spacer(modifier = Modifier.height(24.dp))
        HorizontalDivider(color = UltronColors.Divider, thickness = 1.dp)

        SectionHeader(
            title = "microphone",
            trailing = if (uiState.micGranted) "granted" else "required"
        )
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            OutlinedButton(
                onClick = onRequestMicPermission,
                shape = RoundedCornerShape(0.dp),
                border = BorderStroke(1.dp, if (uiState.micGranted) UltronColors.DimGray else UltronColors.White),
                colors = ButtonDefaults.outlinedButtonColors(contentColor = UltronColors.White),
                modifier = Modifier.heightIn(min = 44.dp)
            ) {
                Text(
                    text = if (uiState.micGranted) "recheck mic" else "allow mic",
                    style = MaterialTheme.typography.labelSmall.copy(color = UltronColors.White)
                )
            }
            TextButton(
                onClick = onOpenAppSettings,
                modifier = Modifier.heightIn(min = 44.dp)
            ) {
                Text(
                    text = "app settings",
                    style = MaterialTheme.typography.labelSmall.copy(color = UltronColors.Gray)
                )
            }
        }

        Spacer(modifier = Modifier.height(36.dp))
    }
}

@Composable
private fun SectionHeader(title: String, trailing: String) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(top = 20.dp, bottom = 12.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(
            text = title,
            style = MaterialTheme.typography.labelMedium.copy(color = UltronColors.White)
        )
        Text(
            text = trailing,
            style = MaterialTheme.typography.labelSmall.copy(color = UltronColors.Gray)
        )
    }
}

@Composable
private fun RadioIndicator(selected: Boolean) {
    Box(
        modifier = Modifier
            .size(18.dp)
            .clip(CircleShape)
            .background(if (selected) UltronColors.White else UltronColors.Black)
            .then(
                if (selected) {
                    Modifier
                } else {
                    Modifier.border(1.dp, UltronColors.DimGray, CircleShape)
                }
            )
    )
}

@Composable
private fun monochromeTextFieldColors() = OutlinedTextFieldDefaults.colors(
    focusedTextColor = UltronColors.White,
    unfocusedTextColor = UltronColors.OffWhite,
    focusedBorderColor = UltronColors.White,
    unfocusedBorderColor = UltronColors.Divider,
    cursorColor = UltronColors.White,
    focusedContainerColor = UltronColors.Surface,
    unfocusedContainerColor = UltronColors.Surface
)
