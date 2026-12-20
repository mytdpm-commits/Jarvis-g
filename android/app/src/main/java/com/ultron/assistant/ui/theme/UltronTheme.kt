package com.ultron.assistant.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

object UltronColors {
    val Black = Color(0xFF000000)
    val Surface = Color(0xFF0A0A0A)
    val Elevated = Color(0xFF141414)
    val White = Color(0xFFFFFFFF)
    val OffWhite = Color(0xFFE0E0E0)
    val Gray = Color(0xFF888888)
    val DimGray = Color(0xFF4D4D4D)
    val Divider = Color(0xFF242424)
}

private val UltronDarkColorScheme = darkColorScheme(
    primary = UltronColors.White,
    onPrimary = UltronColors.Black,
    secondary = UltronColors.OffWhite,
    onSecondary = UltronColors.Black,
    tertiary = UltronColors.Gray,
    background = UltronColors.Black,
    onBackground = UltronColors.White,
    surface = UltronColors.Black,
    onSurface = UltronColors.White,
    surfaceVariant = UltronColors.Surface,
    onSurfaceVariant = UltronColors.Gray,
    outline = UltronColors.Divider,
    error = UltronColors.White,
    onError = UltronColors.Black
)

private val UltronTypography = Typography(
    displayLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Light,
        fontSize = 36.sp,
        letterSpacing = 6.sp,
        color = UltronColors.White
    ),
    titleMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Light,
        fontSize = 18.sp,
        letterSpacing = 0.5.sp,
        color = UltronColors.White
    ),
    bodyMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Light,
        fontSize = 15.sp,
        lineHeight = 22.sp,
        color = UltronColors.OffWhite
    ),
    bodySmall = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Normal,
        fontSize = 13.sp,
        lineHeight = 18.sp,
        color = UltronColors.Gray
    ),
    labelMedium = TextStyle(
        fontFamily = FontFamily.Monospace,
        fontWeight = FontWeight.Normal,
        fontSize = 12.sp,
        letterSpacing = 2.4.sp,
        color = UltronColors.Gray
    ),
    labelSmall = TextStyle(
        fontFamily = FontFamily.Monospace,
        fontWeight = FontWeight.Normal,
        fontSize = 11.sp,
        letterSpacing = 2.0.sp,
        color = UltronColors.Gray
    )
)

@Composable
fun UltronTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = UltronDarkColorScheme,
        typography = UltronTypography,
        content = content
    )
}
