import { handleSpeakRequest } from '../_lib/voiceProxy.mjs';

export default async function handler(req, res) {
  await handleSpeakRequest(req, res, {
    'X-Content-Type-Options': 'nosniff',
    'Cross-Origin-Resource-Policy': 'same-origin',
  });
}
