export type WidgetResult<D> = { ok: true; data: D } | { ok: false };

// One widget failing to load shows its own error card instead of breaking the home page.
// The error is logged here, and the caller renders the failure state.
export const loadSafely = async <D>(label: string, load: () => Promise<D>): Promise<WidgetResult<D>> => {
	try {
		return { ok: true, data: await load() };
	} catch (error) {
		console.error(`Dashboard widget "${label}" failed to load`, error);
		return { ok: false };
	}
};
