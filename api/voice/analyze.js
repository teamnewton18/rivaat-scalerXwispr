import { handleAnalyzeRequest } from '../_lib/voiceProxy.mjs';

export const config = {
  api: {
    bodyParser: false,
  },
};

export default async function handler(req, res) {
  await handleAnalyzeRequest(req, res, {
    'X-Content-Type-Options': 'nosniff',
    'Cross-Origin-Resource-Policy': 'same-origin',
  });
}
