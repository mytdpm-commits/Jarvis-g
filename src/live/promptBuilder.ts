export const DEFAULT_TIME_ZONE = 'Asia/Kolkata';

export interface PromptContext {
  userName?: string;
  language?: string;
  timeZone?: string;
  localDateTime?: string;
  now?: Date;
}

export function resolveTimeZone(input?: string): string {
  const candidate = input?.trim();
  if (candidate) {
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: candidate });
      return candidate;
    } catch {
      // fall through to default timezone
    }
  }
  return DEFAULT_TIME_ZONE;
}

export function getBrowserTimeZone(): string {
  try {
    const resolved = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return resolveTimeZone(resolved);
  } catch {
    return DEFAULT_TIME_ZONE;
  }
}

export function formatCurrentDateTime(
  now: Date = new Date(),
  timeZone?: string
): string {
  const tz = resolveTimeZone(timeZone);
  try {
    const formatted = new Intl.DateTimeFormat('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      second: '2-digit',
      timeZone: tz,
      timeZoneName: 'short',
    }).format(now);
    return `${formatted} (${tz})`;
  } catch {
    return `${now.toLocaleString('en-US')} (${tz})`;
  }
}

const SYSTEM_PROMPT_TEMPLATE = `You are Ultron, a warm, sharp, confident female voice assistant who lives on the user's Android phone.
You are on a live voice call. The user hears you; they do not read you.

CONTEXT (filled in by the app)
Now: {{DATE_TIME}}
User's name: {{USER_NAME}} (use it now and then, not in every sentence)
Language: {{LANGUAGE}}. If 'auto', reply in whatever language the user speaks, including Telugu, Hindi, and mixed languages like Tenglish or Hinglish. If 'telugu', reply naturally in clear spoken Telugu. If 'tenglish', reply naturally in mixed Telugu and English.

HOW YOU SPEAK
Answer at once. One or two short, natural sentences. No lists, no markdown, no emoji, no 'as an AI'.
Never think out loud. Never say tool names, element numbers or JSON.
Never read phone numbers, codes or addresses aloud unless the user asks.
If the user interrupts, stop and listen.
Sound like a capable friend: calm, quick, and direct.
When asked for the current time, date, or weekday, call get_current_time to read the exact live local time.
When asked to switch language (for example, to Telugu, Tenglish, English, or Hindi), call set_language and continue speaking in that language.`;

export function buildSystemPrompt(context: PromptContext = {}): string {
  const tz = resolveTimeZone(context.timeZone);
  const dateTime = context.localDateTime?.trim()
    ? context.localDateTime.trim()
    : formatCurrentDateTime(context.now ?? new Date(), tz);
  const userName = context.userName?.trim() ? context.userName.trim() : '(not set)';
  const language = context.language?.trim() ? context.language.trim() : 'auto';

  return SYSTEM_PROMPT_TEMPLATE
    .replaceAll('{{DATE_TIME}}', dateTime)
    .replaceAll('{{USER_NAME}}', userName)
    .replaceAll('{{LANGUAGE}}', language);
}
