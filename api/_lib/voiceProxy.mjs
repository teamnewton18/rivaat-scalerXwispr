export const ALLOWED_VOICE_LANGS = new Set([
  'en-IN',
  'hinglish',
  'hi-IN',
  'bn-IN',
  'te-IN',
  'ta-IN',
  'mr-IN',
  'gu-IN',
  'kn-IN',
  'ml-IN',
]);

const MAX_AUDIO_BYTES = 8 * 1024 * 1024;
const MAX_ANALYZE_BYTES = 32 * 1024;
const GROQ_TRANSCRIBE_URL = 'https://api.groq.com/openai/v1/audio/transcriptions';
const GROQ_CHAT_URL = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_MODELS_URL = 'https://api.groq.com/openai/v1/models';
const GROQ_WHISPER_MODEL = 'whisper-large-v3-turbo';
const GROQ_NLU_CANDIDATES = [
  'llama-3.1-8b-instant',
  'qwen/qwen3.8-27b',
  'openai/gpt-oss-20b',
  'llama-3.3-70b-versatile',
  'openai/gpt-oss-120b',
  'allam-2-7b',
];
let cachedNluModel = '';

async function resolveGroqNluModel(apiKey) {
  const configured = sanitizeApiKeyHeader(process.env.GROQ_NLU_MODEL || '');
  if (configured) return configured;
  if (cachedNluModel) return cachedNluModel;

  try {
    const res = await fetch(GROQ_MODELS_URL, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (res.ok) {
      const json = await res.json().catch(() => ({}));
      const ids = Array.isArray(json?.data) ? json.data.map((m) => String(m?.id || '')) : [];
      const preferred = GROQ_NLU_CANDIDATES.find((candidate) => ids.includes(candidate));
      const anyChat =
        preferred ||
        ids.find(
          (id) =>
            id &&
            !id.includes('whisper') &&
            !id.includes('guard') &&
            !id.includes('orpheus') &&
            !id.includes('safeguard')
        );
      if (anyChat) {
        cachedNluModel = anyChat;
        return cachedNluModel;
      }
    }
  } catch {
    // Fall back to default candidate list below
  }
  return GROQ_NLU_CANDIDATES[1];
}

const ISO_LANG_MAP = {
  'en-IN': 'en',
  hinglish: null,
  'hi-IN': 'hi',
  'bn-IN': 'bn',
  'te-IN': 'te',
  'ta-IN': 'ta',
  'mr-IN': 'mr',
  'gu-IN': 'gu',
  'kn-IN': 'kn',
  'ml-IN': 'ml',
};

function sanitizeApiKeyHeader(raw) {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 256 || /[\r\n\s]/.test(trimmed)) return '';
  return trimmed;
}

function getServerApiConfig() {
  const groqKey = sanitizeApiKeyHeader(process.env.GROQ_API_KEY || '');
  if (groqKey) {
    return { provider: 'groq', apiKey: groqKey, model: GROQ_WHISPER_MODEL };
  }
  return { provider: null, apiKey: '', model: null };
}

export function getVoiceServerConfig() {
  const serverCloud = getServerApiConfig();
  return {
    publicMode: true,
    requiresSecretKeys: false,
    cloudApiAvailable: Boolean(serverCloud.apiKey),
    cloudProvider: serverCloud.provider,
    cloudModel: serverCloud.model,
    byoKeySupported: false,
    envKeySupported: true,
    sttEngine: serverCloud.apiKey ? 'groq-api' : 'open-whisper-browser',
    whisperModel: 'onnx-community/whisper-base',
    ttsMode: 'static-neural-and-webspeech',
  };
}

function sendJson(res, statusCode, payload, extraHeaders = {}) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  res.end(JSON.stringify(payload));
}

function readRawBody(req, maxBytes = MAX_AUDIO_BYTES) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      total += buf.length;
      if (total > maxBytes) {
        reject(Object.assign(new Error('Audio clip too large (max 8 MB).'), { statusCode: 413 }));
        req.destroy();
        return;
      }
      chunks.push(buf);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', (err) => reject(err));
  });
}

function inferAudioFilename(mimeType) {
  const clean = String(mimeType || '').split(';')[0].trim().toLowerCase();
  if (clean.includes('mp4') || clean.includes('m4a')) return { ext: 'm4a', mime: 'audio/mp4' };
  if (clean.includes('ogg')) return { ext: 'ogg', mime: 'audio/ogg' };
  if (clean.includes('wav')) return { ext: 'wav', mime: 'audio/wav' };
  if (clean.includes('mpeg') || clean.includes('mp3')) return { ext: 'mp3', mime: 'audio/mpeg' };
  return { ext: 'webm', mime: 'audio/webm' };
}

function cleanCloudTranscript(dataOrRaw) {
  const isObj = dataOrRaw && typeof dataOrRaw === 'object';
  let text = String(isObj ? dataOrRaw.text || '' : dataOrRaw || '')
    .replace(/\[(?:BLANK_AUDIO|SILENCE|MUSIC|APPLAUSE|NOISE|INAUDIBLE)\]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const duration = isObj ? Number(dataOrRaw.duration || 0) : 0;
  const firstSeg = isObj && Array.isArray(dataOrRaw.segments) ? dataOrRaw.segments[0] : null;
  const avgLogprob = firstSeg && typeof firstSeg.avg_logprob === 'number' ? firstSeg.avg_logprob : 0;
  const isShortSilentHallucination =
    Boolean(firstSeg) &&
    (avgLogprob < -0.65 || (duration > 0 && duration < 1.2 && Number(firstSeg.end || 0) >= 28)) &&
    /^(?:thank you|thanks|you|bye|ok|okay)[.!]*$/i.test(text);

  if (
    isShortSilentHallucination ||
    /^(?:thanks|thank you)\s+(?:so much\s+)?for\s+watching[.!]*$/i.test(text) ||
    /^(?:please\s+)?subscribe(?:\s+to\s+(?:the|my|our)\s+channel)?[.!]*$/i.test(text) ||
    /^subtitles?\s+(?:by|from)\b/i.test(text) ||
    /\bamara\.org\b/i.test(text)
  ) {
    return '';
  }

  const repeated = text.match(/^(.{2,80}?)(?:[\s,;।]+)\1$/i);
  if (repeated?.[1]) {
    text = repeated[1].trim();
  }
  return text;
}

export async function handleCapabilitiesRequest(req, res, securityHeaders = {}) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    sendJson(res, 405, { error: 'Method Not Allowed' }, { ...securityHeaders, Allow: 'GET, HEAD' });
    return;
  }

  if (req.method === 'HEAD') {
    res.writeHead(200, {
      ...securityHeaders,
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    });
    res.end();
    return;
  }

  const serverCloud = getServerApiConfig();

  sendJson(
    res,
    200,
    {
      publicMode: true,
      requiresSecretKeys: false,
      cloudApiAvailable: Boolean(serverCloud.apiKey),
      cloudProvider: serverCloud.provider,
      cloudModel: serverCloud.model,
      byoKeySupported: false,
      envKeySupported: true,
      whisperAvailable: Boolean(serverCloud.apiKey),
      localWhisperSupported: true,
      whisperModel: 'onnx-community/whisper-base',
      ttsAvailable: false,
      staticNeuralVoices: true,
      webSpeechSupported: true,
    },
    securityHeaders
  );
}

export async function handleTranscribeRequest(req, res, securityHeaders = {}) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method Not Allowed' }, { ...securityHeaders, Allow: 'POST' });
    return;
  }

  const serverCloud = getServerApiConfig();
  const provider = serverCloud.provider;
  const apiKey = serverCloud.apiKey;
  const model = GROQ_WHISPER_MODEL;

  if (!apiKey || !provider) {
    sendJson(
      res,
      410,
      {
        error:
          'No GROQ_API_KEY set in server .env. Voice Assistant continues running 100% keyless via Browser Mic and Open Whisper.',
        publicMode: true,
      },
      securityHeaders
    );
    return;
  }

  let audioBuffer;
  try {
    audioBuffer = await readRawBody(req);
  } catch (err) {
    const code = err?.statusCode === 413 ? 413 : 400;
    sendJson(res, code, { error: err?.message || 'Unable to read audio body.' }, securityHeaders);
    return;
  }

  if (!audioBuffer || audioBuffer.length < 128) {
    sendJson(res, 400, { error: 'Audio recording was empty. Speak clearly and try again.' }, securityHeaders);
    return;
  }

  const reqUrl = new URL(req.url || '/api/voice/transcribe', 'http://localhost');
  const rawLang = reqUrl.searchParams.get('lang') || 'en-IN';
  const safeLang = ALLOWED_VOICE_LANGS.has(rawLang) ? rawLang : 'en-IN';
  const isoLang = ISO_LANG_MAP[safeLang] ?? null;

  const { ext, mime } = inferAudioFilename(req.headers['content-type']);
  const form = new FormData();
  form.append('file', new Blob([audioBuffer], { type: mime }), `speech.${ext}`);
  form.append('model', model);
  form.append('temperature', '0');
  form.append('response_format', 'verbose_json');
  if (isoLang) {
    form.append('language', isoLang);
  }
  if (safeLang === 'en-IN' || safeLang === 'hinglish') {
    form.append(
      'prompt',
      'Rivaat voice shopping assistant commands: hello, hi, namaste, show sarees, banarasi silk saree, kurta, sherwani, open bag, book home trial, chandni chowk, lajpat nagar, karol bagh, print bill, shop catalog, sales, step 3, upi.'
    );
  }

  try {
    const upstream = await fetch(GROQ_TRANSCRIBE_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      body: form,
    });

    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      const upstreamMsg = data?.error?.message || `Groq Voice API returned HTTP ${upstream.status}.`;
      sendJson(
        res,
        upstream.status === 401 ? 401 : 502,
        { error: upstreamMsg, provider: 'groq' },
        securityHeaders
      );
      return;
    }

    const transcript = cleanCloudTranscript(data);
    sendJson(
      res,
      200,
      {
        transcript,
        engine: 'groq-api',
        provider: 'groq',
        model,
      },
      securityHeaders
    );
  } catch (err) {
    sendJson(
      res,
      502,
      { error: err instanceof Error ? err.message : 'Unable to reach Speech API.' },
      securityHeaders
    );
  }
}

export async function handleAnalyzeRequest(req, res, securityHeaders = {}) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method Not Allowed' }, { ...securityHeaders, Allow: 'POST' });
    return;
  }

  const serverCloud = getServerApiConfig();
  const apiKey = serverCloud.apiKey;
  if (!apiKey) {
    sendJson(
      res,
      410,
      { error: 'Optional Groq NLU disabled without GROQ_API_KEY in server .env.', publicMode: true },
      securityHeaders
    );
    return;
  }

  let bodyBuf;
  try {
    bodyBuf = await readRawBody(req, MAX_ANALYZE_BYTES);
  } catch (err) {
    sendJson(res, err?.statusCode === 413 ? 413 : 400, { error: err?.message || 'Bad request.' }, securityHeaders);
    return;
  }

  let payload;
  try {
    payload = JSON.parse(bodyBuf.toString('utf8'));
  } catch {
    sendJson(res, 400, { error: 'Invalid JSON payload.' }, securityHeaders);
    return;
  }

  const transcript = String(payload?.transcript || '').trim().slice(0, 400);
  const systemPrompt = String(payload?.systemPrompt || '').trim().slice(0, 3500);
  if (!transcript || !systemPrompt) {
    sendJson(res, 400, { error: 'Missing transcript or context.' }, securityHeaders);
    return;
  }

  try {
    const nluModel = await resolveGroqNluModel(apiKey);
    const upstream = await fetch(GROQ_CHAT_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: nluModel,
        temperature: 0,
        max_tokens: 512,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: transcript },
        ],
      }),
    });

    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      if (upstream.status === 400 || upstream.status === 403 || upstream.status === 404) {
        cachedNluModel = '';
      }
      sendJson(
        res,
        upstream.status === 401 ? 401 : 502,
        { error: data?.error?.message || `Groq NLU returned HTTP ${upstream.status}.` },
        securityHeaders
      );
      return;
    }

    const rawContent = String(data?.choices?.[0]?.message?.content || '{}')
      .replace(/<think>[\s\S]*?<\/think>/gi, '')
      .replace(/^```json\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
    let parsed = {};
    try {
      parsed = JSON.parse(rawContent);
    } catch {
      parsed = { intent: 'UNRECOGNIZED' };
    }

    sendJson(res, 200, { analyzed: parsed, model: nluModel }, securityHeaders);
  } catch (err) {
    sendJson(
      res,
      502,
      { error: err instanceof Error ? err.message : 'Unable to reach Groq NLU API.' },
      securityHeaders
    );
  }
}

export async function handleSpeakRequest(req, res, securityHeaders = {}) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method Not Allowed' }, { ...securityHeaders, Allow: 'POST' });
    return;
  }

  sendJson(
    res,
    410,
    {
      error:
        'Rivaat uses bundled static neural voice packs and W3C Web Speech synthesis with zero private server API keys.',
      publicMode: true,
    },
    securityHeaders
  );
}
