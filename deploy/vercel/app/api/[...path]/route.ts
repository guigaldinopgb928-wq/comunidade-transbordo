import { proxyRequest } from '../../../lib/backend-proxy.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;
async function handle(request: Request) {
  return proxyRequest(request);
}
export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const OPTIONS = handle;
