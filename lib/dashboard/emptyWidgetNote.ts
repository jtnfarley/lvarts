import type { LoadedWidget } from '@/lib/models/dashboard';
import { hasSuggestions } from './widgets/whoToFollow/pick';

// Widgets that render nothing when they have nothing to show. The editor shows this note in
// their place, so a placed widget doesn't seem to vanish.
export const emptyWidgetNote = (widget: LoadedWidget): string | null => {
	if (widget.key === 'whoToFollow' && !hasSuggestions(widget.data)) {
		return 'Hidden on your page while there is no one new to suggest.';
	}
	return null;
};
