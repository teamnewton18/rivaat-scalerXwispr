import { handleCapabilitiesRequest } from '../_lib/voiceProxy.mjs';

export default async function handler(req, res) {
  await handleCapabilitiesRequest(req, res, {
    'X-Content-Type-Options': 'nosniff',
    'Cross-Origin-Resource-Policy': 'same-origin',
  });
}
