import type { WeatherData } from './weather';

// Ride-facing warnings derived from the hourly forecast along the route:
// contiguous rain windows and severity-ranked alerts.

const HOUR_MS = 3_600_000;

/** Hourly precipitation that counts as rain, shared by windows and alerts. */
const RAIN_THRESHOLD_MM = 0.1;

export interface RainWindow {
	start: Date;
	end: Date;
	/** Hourly forecast entries in the window. */
	hours: number;
	totalPrecipitation: number;
	maxPrecipitation: number;
}

/**
 * Contiguous stretches of hours with precipitation at least `thresholdMm`.
 * Adjacent hourly entries merge into one window; a dry hour splits it.
 */
export function findRainWindows(
	entries: WeatherData[],
	thresholdMm = RAIN_THRESHOLD_MM
): RainWindow[] {
	const wet = entries
		.filter((entry) => entry.precipitation >= thresholdMm)
		.toSorted((a, b) => a.time.getTime() - b.time.getTime());

	const windows: RainWindow[] = [];
	for (const entry of wet) {
		const hourEnd = entry.time.getTime() + HOUR_MS;
		const last = windows[windows.length - 1];

		if (last && entry.time.getTime() <= last.end.getTime()) {
			last.end = new Date(Math.max(last.end.getTime(), hourEnd));
			last.hours += 1;
			last.totalPrecipitation += entry.precipitation;
			last.maxPrecipitation = Math.max(last.maxPrecipitation, entry.precipitation);
		} else {
			windows.push({
				start: entry.time,
				end: new Date(hourEnd),
				hours: 1,
				totalPrecipitation: entry.precipitation,
				maxPrecipitation: entry.precipitation
			});
		}
	}

	return windows;
}

export type AlertSeverity = 'info' | 'warning' | 'danger';
export type AlertKind =
	'thunderstorm' | 'heavy-rain' | 'rain' | 'strong-wind' | 'freezing' | 'heat';

export interface RideAlert {
	severity: AlertSeverity;
	kind: AlertKind;
	title: string;
	detail: string;
	/** First forecast time the condition occurs. */
	at?: Date;
}

export interface RideAlertOptions {
	/** Wind speed that warrants a warning, in km/h. */
	windWarningKmh?: number;
	/** Hourly precipitation that counts as heavy rain, in mm. */
	heavyRainMm?: number;
	/** Temperature that warrants a heat note, in °C. */
	heatWarningC?: number;
	/** Temperature that warrants a freezing warning, in °C. */
	freezingC?: number;
}

const SEVERITY_RANK: Record<AlertSeverity, number> = { danger: 0, warning: 1, info: 2 };

/** Severity-ranked alerts for one ride window, one entry per kind. */
export function rideAlerts(entries: WeatherData[], options: RideAlertOptions = {}): RideAlert[] {
	const windWarningKmh = options.windWarningKmh ?? 40;
	const heavyRainMm = options.heavyRainMm ?? 2;
	const heatWarningC = options.heatWarningC ?? 32;
	const freezingC = options.freezingC ?? 0;

	const alerts: RideAlert[] = [];
	if (entries.length === 0) return alerts;

	const ordered = entries.toSorted((a, b) => a.time.getTime() - b.time.getTime());

	let maxPrecipitation = 0;
	let maxWind = 0;
	let maxTemperature = -Infinity;
	let minTemperature = Infinity;
	let totalPrecipitation = 0;
	let firstRain: Date | undefined;
	let firstHeavyRain: Date | undefined;
	let firstThunder: Date | undefined;

	for (const entry of ordered) {
		if (entry.precipitation > maxPrecipitation) maxPrecipitation = entry.precipitation;
		if (entry.windSpeed > maxWind) maxWind = entry.windSpeed;
		if (entry.temperature > maxTemperature) maxTemperature = entry.temperature;
		if (entry.temperature < minTemperature) minTemperature = entry.temperature;
		totalPrecipitation += entry.precipitation;

		if (entry.precipitation >= RAIN_THRESHOLD_MM) {
			if (!firstRain) firstRain = entry.time;
			if (entry.precipitation >= heavyRainMm && !firstHeavyRain) firstHeavyRain = entry.time;
		}
		if (entry.weatherCode >= 95 && !firstThunder) firstThunder = entry.time;
	}

	if (firstThunder) {
		alerts.push({
			severity: 'danger',
			kind: 'thunderstorm',
			title: 'Thunderstorms on the route',
			detail: 'The forecast includes thunderstorm hours. Consider postponing the ride.',
			at: firstThunder
		});
	}

	if (firstHeavyRain) {
		alerts.push({
			severity: 'warning',
			kind: 'heavy-rain',
			title: 'Heavy rain',
			detail: `Up to ${maxPrecipitation.toFixed(1)} mm in one hour: wet roads and poor visibility.`,
			at: firstHeavyRain
		});
	} else if (firstRain) {
		alerts.push({
			severity: 'info',
			kind: 'rain',
			title: 'Rain likely',
			detail: `${totalPrecipitation.toFixed(1)} mm expected during the ride. Pack a rain jacket.`,
			at: firstRain
		});
	}
	if (maxWind >= windWarningKmh) {
		alerts.push({
			severity: 'warning',
			kind: 'strong-wind',
			title: 'Strong wind',
			detail: `Up to ${maxWind.toFixed(0)} km/h. Expect hard stretches in exposed sections.`
		});
	}

	if (minTemperature <= freezingC) {
		alerts.push({
			severity: 'warning',
			kind: 'freezing',
			title: 'Freezing temperatures',
			detail: `Down to ${minTemperature.toFixed(0)} °C. Watch for ice on shaded roads.`
		});
	}

	if (maxTemperature >= heatWarningC) {
		alerts.push({
			severity: 'info',
			kind: 'heat',
			title: 'Heat',
			detail: `Up to ${maxTemperature.toFixed(0)} °C. Drink early and take breaks.`
		});
	}

	return alerts.toSorted((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity]);
}
