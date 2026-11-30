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

export function getVoiceServerConfig() {
  return {
    publicMode: true,
    requiresSecretKeys: false,
    sttEngine: 'open-whisper-browser',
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

  sendJson(
    res,
    200,
    {
      publicMode: true,
      requiresSecretKeys: false,
      whisperAvailable: false,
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

  sendJson(
    res,
    410,
    {
      error:
        'Rivaat runs 100% public client-side Open-Source Whisper (ONNX) and Browser Speech with zero private server API keys.',
      publicMode: true,
    },
    securityHeaders
  );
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
