<script lang="ts">
	import type { RainWindow, RideAlert } from '#lib/domain/alerts';
	import { formatDate, formatTime } from '#lib/domain/trip';
	import IconWeatherThunderstorm from '~icons/fluent/weather-thunderstorm-20-filled';
	import IconWeatherRain from '~icons/fluent/weather-rain-20-filled';
	import IconWeatherSnow from '~icons/fluent/weather-snow-20-filled';
	import IconWeatherSunny from '~icons/fluent/weather-sunny-20-filled';
	import FluentEmojiDashingAway from '~icons/fluent-emoji/dashing-away';
	import FluentEmojiDroplet from '~icons/fluent-emoji/droplet';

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
		return FluentEmojiDashingAway;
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

<div class="card bg-base-100 border-base-300 border">
	<div class="card-body p-4">
		<h2 class="card-title text-base md:text-lg">Ride Alerts</h2>

		{#if alerts.length === 0 && rainWindows.length === 0}
			<p class="text-sm opacity-70">
				{hasForecast
					? 'No ride alerts: wind, rain and temperature look fine.'
					: 'No forecast data covers this ride.'}
			</p>
		{:else}
			{#if alerts.length > 0}
				<ul class="space-y-2">
					{#each alerts as alert (alert.kind)}
						{@const AlertIcon = alertIcon(alert.kind)}
						<li class="alert {alertClass(alert.severity)} alert-soft items-start text-sm">
							<AlertIcon class="mt-0.5 shrink-0 text-xl" aria-hidden="true" />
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
				<div class="mt-1 flex flex-wrap items-center gap-2">
					<FluentEmojiDroplet class="text-base" aria-hidden="true" />
					<span class="text-xs opacity-70">Rain windows</span>
					{#each rainWindows as window (window.start.getTime())}
						<span class="badge badge-info badge-outline badge-sm">
							{windowLabel(window)} · {window.totalPrecipitation.toFixed(1)} mm
						</span>
					{/each}
				</div>
			{/if}
		{/if}
	</div>
</div>
