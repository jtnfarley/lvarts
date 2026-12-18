import { getPagesManagedBy } from '@/app/data/pages';
import type { WidgetData } from '@/lib/models/dashboard';

export const loadYourPages = (viewerId: number): Promise<WidgetData['yourPages']> => getPagesManagedBy(viewerId);
