// Everything that changes between a laptop and the real phone line, read once at boot.
const num = (value, fallback) => (Number.isFinite(Number(value)) && value !== undefined && value !== '' ? Number(value) : fallback);

export function readConfig(env = process.env) {
  const publicUrl = (env.PUBLIC_URL || '').replace(/\/+$/, '');
  return {
    port: num(env.PORT, 8080),
    publicUrl,                                     // https://… as Twilio sees it; signatures are checked against it
    twilioAuthToken: env.TWILIO_AUTH_TOKEN || '',
    phoneNumber: env.PHONE_NUMBER || '',           // shown on the page, for example +1 226 555 0123

    model: env.GOOSE_MODEL || 'claude-opus-5-6',
    effort: env.GOOSE_EFFORT || 'low',             // a phone call is the wrong place for long thinking
    scoreEffort: env.SCORE_EFFORT || 'medium',
    understudy: env.UNDERSTUDY === '1',            // scripted lines, no AI, no key: for tests and UI work

    ttsProvider: env.TTS_PROVIDER || '',           // empty = Twilio's own default
    ttsVoice: env.TTS_VOICE || '',

    simulator: env.SIMULATOR === '1',              // lets a browser play the part of Twilio. Never on in public
    watchKey: env.WATCH_KEY || '',                 // opens /?watch=KEY, which mirrors live calls for filming

    questions: Math.min(5, Math.max(1, num(env.QUESTIONS, 3))),
    maxCalls: num(env.MAX_CALLS, 10),
    callsPerCaller: num(env.CALLS_PER_CALLER, 12), // per number, per day
    wrapUpAfterMs: num(env.WRAP_UP_AFTER_S, 390) * 1000,
    hardStopMs: num(env.HARD_STOP_S, 600) * 1000,
    cardTtlMs: num(env.CARD_TTL_H, 24) * 3600_000,
  };
}
