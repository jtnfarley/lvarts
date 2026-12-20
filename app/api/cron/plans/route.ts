import { NextResponse } from 'next/server';
import { isCronRequest } from '@/lib/auth/isCronRequest';
import { runCompReminders, runGraceChecks } from '@/lib/plans/graceExpiry';

export const dynamic = 'force-dynamic';

// Daily: reminds members whose payment failed and downgrades them when grace runs out, and
// reminds members whose free months end in a week.
export async function GET(request: Request) {
	if (!isCronRequest(request)) {
		return new NextResponse('Unauthorized', { status: 401 });
	}

	return NextResponse.json({ ...(await runGraceChecks()), ...(await runCompReminders()) });
}
