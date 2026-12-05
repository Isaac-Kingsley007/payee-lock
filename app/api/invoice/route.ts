import { demoStatus, processInvoice } from '../../../lib/settlement';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    return Response.json(await demoStatus());
  } catch {
    return Response.json({ error: 'Start the chain and run the demo setup first.' }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (typeof body?.text !== 'string' || !body.text.trim() || body.text.length > 12_000) {
    return Response.json({ decision: 'Review', reason: 'Paste an invoice of up to 12,000 characters.' }, { status: 400 });
  }
  try {
    return Response.json(await processInvoice(body.text));
  } catch {
    return Response.json({ error: 'The chain could not be reached. Refresh to check the current settlement.' }, { status: 503 });
  }
}
