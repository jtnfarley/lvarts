import { getCurrentWeather } from "@/app/data/weather";
import WeatherView from "@/components/Dashboard/widgets/WeatherView";

export default async function CurrentWeather() {
	return <WeatherView data={await getCurrentWeather()} />;
}
