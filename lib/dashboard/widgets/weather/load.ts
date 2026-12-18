import { getCurrentWeather } from '@/app/data/weather';
import type { WidgetData } from '@/lib/models/dashboard';

export const loadWeather = async (): Promise<WidgetData['weather']> => getCurrentWeather();
