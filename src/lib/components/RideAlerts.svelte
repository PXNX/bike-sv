<script lang="ts">
	import type { RainWindow, RideAlert } from '#lib/domain/alerts';
	import { formatDate, formatTime } from '#lib/domain/trip';
	import IconWarning from '~icons/fluent/warning-20-regular';
	import IconWeatherThunderstorm from '~icons/fluent/weather-thunderstorm-20-filled';
	import IconWeatherRain from '~icons/fluent/weather-rain-20-filled';
	import IconWeatherSnow from '~icons/fluent/weather-snow-20-filled';
	import IconWeatherSunny from '~icons/fluent/weather-sunny-20-filled';
	import IconWind from '~icons/fluent/weather-cloudy-20-regular';
	import IconDrop from '~icons/fluent/drop-20-regular';

	interface Props {
		alerts: RideAlert[];
		rainWindows?: RainWindow[];
		/** False when no forecast hour overlaps the ride; avoids a false "all fine". */
		hasForecast?: boolean;
	}

	let { alerts, rainWindows = [], hasForecast = true }: Props = $props();

	function alertClass(severity: RideAlert['severity']): string {
		if (severity === 'danger') return 'alert-error';
		if (severity === 'warning') return 'alert-warning';
		return 'alert-info';
	}

	function alertIcon(kind: RideAlert['kind']) {
		if (kind === 'thunderstorm') return IconWeatherThunderstorm;
		if (kind === 'heavy-rain' || kind === 'rain') return IconWeatherRain;
		if (kind === 'freezing') return IconWeatherSnow;
		if (kind === 'heat') return IconWeatherSunny;
		return IconWind;
	}

	/** A window across midnight needs the date of its end. */
	function windowLabel(window: RainWindow): string {
		const end =
			window.start.toDateString() === window.end.toDateString()
				? formatTime(window.end)
				: `${formatDate(window.end)} ${formatTime(window.end)}`;
		return `${formatTime(window.start)}–${end}`;
	}
</script>

<div class="surface surface-body">
	<div class="flex items-center gap-3">
		<span class="icon-chip bg-warning/15 text-warning">
			<IconWarning class="size-5" aria-hidden="true" />
		</span>
		<h2 class="section-title">Ride Alerts</h2>
		{#if alerts.length > 0}
			<span class="badge badge-warning badge-soft badge-sm ml-auto">{alerts.length}</span>
		{/if}
	</div>

	{#if alerts.length === 0 && rainWindows.length === 0}
		<p class="text-base-content/70 mt-3 text-sm">
			{hasForecast
				? 'No ride alerts: wind, rain and temperature look fine.'
				: 'No forecast data covers this ride.'}
		</p>
	{:else}
		{#if alerts.length > 0}
			<ul class="mt-3 space-y-2">
				{#each alerts as alert (alert.kind)}
					{@const AlertIcon = alertIcon(alert.kind)}
					<li class="alert {alertClass(alert.severity)} alert-soft items-start text-sm">
						<AlertIcon class="mt-0.5 size-5 shrink-0" aria-hidden="true" />
						<div>
							<div class="font-semibold">
								{alert.title}
								{#if alert.at}
									<span class="font-normal opacity-70">· {formatTime(alert.at)}</span>
								{/if}
							</div>
							<div class="opacity-80">{alert.detail}</div>
						</div>
					</li>
				{/each}
			</ul>
		{/if}

		{#if rainWindows.length > 0}
			<div class="mt-3 flex flex-wrap items-center gap-2">
				<IconDrop class="text-info size-4" aria-hidden="true" />
				<span class="text-base-content/65 text-xs">Rain windows</span>
				{#each rainWindows as window (window.start.getTime())}
					<span class="badge badge-info badge-soft badge-sm">
						{windowLabel(window)} · {window.totalPrecipitation.toFixed(1)} mm
					</span>
				{/each}
			</div>
		{/if}
	{/if}
</div>
