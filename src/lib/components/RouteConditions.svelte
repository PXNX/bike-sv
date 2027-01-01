<script lang="ts">
	import { formatTime } from '#lib/domain/trip';
	import {
		getWeatherDescription,
		type RouteCondition,
		type WindSummary
	} from '#lib/domain/weather';
	import IconWeather from '~icons/fluent/weather-partly-cloudy-day-20-regular';
	import IconArrowUp from '~icons/fluent/arrow-up-20-regular';

	interface Props {
		conditions: RouteCondition[];
		wind?: WindSummary;
	}

	let { conditions, wind }: Props = $props();

	const windText = $derived.by(() => {
		if (!wind || wind.sampled === 0) return null;
		const kmh = Math.abs(wind.netHeadwindKmh).toFixed(0);
		if (wind.label === 'headwind') return { text: `Headwind ${kmh} km/h`, badge: 'badge-warning' };
		if (wind.label === 'tailwind') return { text: `Tailwind ${kmh} km/h`, badge: 'badge-success' };
		if (wind.label === 'crosswind')
			return { text: `Crosswind ${wind.averageCrosswindKmh.toFixed(0)} km/h`, badge: 'badge-info' };
		if (wind.label === 'mixed') return { text: 'Mixed wind', badge: 'badge-ghost' };
		return { text: 'Calm along the route', badge: 'badge-ghost' };
	});
</script>

<div class="surface surface-body @container">
	<div class="flex flex-wrap items-center gap-2">
		<span class="icon-chip bg-info/10 text-info">
			<IconWeather class="size-5" aria-hidden="true" />
		</span>
		<h2 class="section-title">Conditions Along the Route</h2>
		{#if windText}
			<span class="badge badge-soft badge-sm ml-auto {windText.badge}">{windText.text}</span>
		{/if}
	</div>

	{#if conditions.length === 0}
		<p class="text-base-content/70 mt-3 text-sm">No forecast data for this route.</p>
	{:else}
		<ul class="mt-4 grid grid-cols-2 gap-2 @sm:grid-cols-3 @2xl:grid-cols-4">
			{#each conditions as condition (condition.distanceKm)}
				<li class="border-base-300 bg-base-200/50 rounded-xl border p-3">
					<div class="flex items-baseline justify-between gap-2">
						<span class="text-sm font-semibold tabular-nums">
							{condition.distanceKm.toFixed(1)} km
						</span>
						<span class="text-base-content/60 text-xs tabular-nums">
							{formatTime(condition.arrival)}
						</span>
					</div>

					{#if condition.weather}
						<div class="mt-1.5 flex items-baseline gap-2">
							<span class="text-xl font-bold tabular-nums">
								{condition.weather.temperature.toFixed(0)}°C
							</span>
							<span class="text-base-content/70 truncate text-xs">
								{getWeatherDescription(condition.weather.weatherCode)}
							</span>
						</div>
						{#if condition.weather.precipitation > 0}
							<div class="text-info mt-1 text-xs">
								{condition.weather.precipitation.toFixed(1)} mm rain
							</div>
						{/if}
						{#if condition.wind}
							<div class="text-base-content/70 mt-1.5 flex items-center gap-1 text-xs">
								<IconArrowUp
									class="size-3.5 shrink-0"
									aria-hidden="true"
									style={`transform: rotate(${condition.weather.windDirection + 180 - condition.heading}deg)`}
								/>
								<span class="capitalize">{condition.wind.label}</span>
								<span class="text-base-content/70">
									{Math.abs(condition.wind.headwind).toFixed(0)} km/h
								</span>
							</div>
						{/if}
					{:else}
						<div class="text-base-content/60 mt-2 text-xs">No forecast</div>
					{/if}
				</li>
			{/each}
		</ul>

		<p class="text-base-content/60 mt-3 text-xs">
			The wind arrow shows which way the wind pushes you.
		</p>
	{/if}
</div>
