import { NextResponse } from 'next/server';
import { isCronRequest } from '@/lib/auth/isCronRequest';
import { runGraceChecks } from '@/lib/plans/graceExpiry';

export const dynamic = 'force-dynamic';

// Daily: reminds members whose payment failed and downgrades them when grace runs out.
export async function GET(request: Request) {
	if (!isCronRequest(request)) {
		return new NextResponse('Unauthorized', { status: 401 });
	}

	return NextResponse.json(await runGraceChecks());
}
