<script lang="ts">
	import IconChevronDown from '~icons/fluent/chevron-down-20-regular';
	import IconChevronUp from '~icons/fluent/chevron-up-20-regular';
	import IconWeatherCloudy from '~icons/fluent/weather-cloudy-20-filled';
	import IconWeatherPartlyCloudyDay from '~icons/fluent/weather-partly-cloudy-day-20-filled';
	import IconWeatherRain from '~icons/fluent/weather-rain-20-filled';
	import IconWeatherSnow from '~icons/fluent/weather-snow-20-filled';
	import IconWeatherSunny from '~icons/fluent/weather-sunny-20-filled';
	import IconWeatherThunderstorm from '~icons/fluent/weather-thunderstorm-20-filled';
	import IconTemperature from '~icons/fluent/temperature-20-filled';
	import IconWeatherHaze from '~icons/fluent/weather-haze-20-filled';
	import IconWind from '~icons/fluent/weather-cloudy-20-regular';
	import IconDrop from '~icons/fluent/drop-20-regular';

	import { formatTime } from '#lib/domain/trip';
	import { getWeatherDescription, type WeatherData } from '#lib/domain/weather';

	interface Props {
		weatherData: WeatherData[];
		expanded?: boolean;
		onToggle?: () => void;
	}

	let { weatherData, expanded = false, onToggle }: Props = $props();

	// Without a toggle the section cannot be collapsed, so show it open.
	const open = $derived(!onToggle || expanded);

	function getWeatherIcon(code: number) {
		if (code === 0 || code === 1) return IconWeatherSunny;
		if (code === 2) return IconWeatherPartlyCloudyDay;
		if (code === 3) return IconWeatherCloudy;
		if (code === 45 || code === 48) return IconWeatherHaze;
		if (code >= 51 && code <= 65) return IconWeatherRain;
		if (code >= 71 && code <= 75) return IconWeatherSnow;
		if (code >= 95) return IconWeatherThunderstorm;
		return IconWeatherCloudy;
	}

	function getWeatherTone(code: number): string {
		if (code === 0 || code === 1) return 'bg-sun/15 text-sun';
		if (code === 2) return 'bg-primary/10 text-primary';
		if (code === 45 || code === 48) return 'bg-base-300 text-base-content/70';
		if (code >= 51 && code <= 65) return 'bg-info/15 text-info';
		if (code >= 71 && code <= 75) return 'bg-cold/15 text-cold';
		if (code >= 95) return 'bg-night/15 text-night';
		return 'bg-base-300 text-base-content/70';
	}

	function getTempColor(temp: number): string {
		if (temp < 0) return 'text-cold';
		if (temp < 10) return 'text-cold';
		if (temp < 20) return 'text-mild';
		if (temp < 30) return 'text-hot';
		return 'text-error';
	}
</script>

<div class="surface surface-body">
	{#if onToggle}
		<h2 class="section-title">
			<button
				type="button"
				onclick={onToggle}
				class="flex w-full items-center justify-between gap-2 text-left"
				aria-expanded={open}
				aria-controls="weather-forecast-panel"
			>
				<span class="flex items-center gap-3">
					<span class="icon-chip bg-primary/10 text-primary">
						<IconTemperature class="size-5" aria-hidden="true" />
					</span>
					<span>Weather Forecast</span>
				</span>
				{#if open}
					<IconChevronUp class="text-base-content/60 size-5" aria-hidden="true" />
				{:else}
					<IconChevronDown class="text-base-content/60 size-5" aria-hidden="true" />
				{/if}
			</button>
		</h2>
	{:else}
		<div class="flex items-center gap-3">
			<span class="icon-chip bg-primary/10 text-primary">
				<IconTemperature class="size-5" aria-hidden="true" />
			</span>
			<h2 class="section-title">Weather Forecast</h2>
		</div>
	{/if}

	{#if open}
		<ul id="weather-forecast-panel" class="divide-base-300 mt-3 divide-y">
			{#each weatherData as weather, i (`${weather.time.getTime()}-${i}`)}
				{@const WeatherIcon = getWeatherIcon(weather.weatherCode)}
				<li class="flex items-center gap-3 py-2.5">
					<span class="w-11 shrink-0 font-mono text-xs tabular-nums">
						{formatTime(weather.time)}
					</span>
					<span class="icon-chip size-8 rounded-lg {getWeatherTone(weather.weatherCode)}">
						<WeatherIcon class="size-4" aria-hidden="true" />
					</span>
					<div class="min-w-0 flex-1">
						<div class="flex flex-wrap items-baseline gap-x-2">
							<span class="text-sm font-semibold tabular-nums {getTempColor(weather.temperature)}">
								{weather.temperature.toFixed(1)}°C
							</span>
							<span class="text-base-content/80 truncate text-sm">
								{getWeatherDescription(weather.weatherCode)}
							</span>
						</div>
						<div
							class="text-base-content/60 mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs"
						>
							<span class="flex items-center gap-1">
								<IconWind class="size-3.5" aria-hidden="true" />
								{weather.windSpeed.toFixed(1)} km/h
							</span>
							{#if weather.precipitation > 0}
								<span class="text-info flex items-center gap-1 font-medium">
									<IconDrop class="size-3.5" aria-hidden="true" />
									{weather.precipitation.toFixed(1)} mm
								</span>
							{/if}
						</div>
					</div>
				</li>
			{/each}
		</ul>
	{/if}
</div>
