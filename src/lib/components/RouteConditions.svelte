<script lang="ts">
	import { formatTime } from '#lib/domain/trip';
	import {
		getWeatherDescription,
		type RouteCondition,
		type WindSummary
	} from '#lib/domain/weather';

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

<div class="card bg-base-100 border-base-300 border">
	<div class="card-body p-4">
		<div class="flex flex-wrap items-center justify-between gap-2">
			<h2 class="card-title text-base md:text-lg">Conditions Along the Route</h2>
			{#if windText}
				<span class="badge badge-sm {windText.badge}">{windText.text}</span>
			{/if}
		</div>

		{#if conditions.length === 0}
			<p class="text-sm opacity-70">Conditions will appear after analysis completes.</p>
		{:else}
			<div class="flex gap-3 overflow-x-auto pb-2">
				{#each conditions as condition (condition.distanceKm)}
					<div class="bg-base-200 min-w-36 rounded-lg p-3">
						<div class="flex items-baseline justify-between gap-2">
							<span class="text-sm font-semibold">{condition.distanceKm.toFixed(1)} km</span>
							<span class="text-xs opacity-60">{formatTime(condition.arrival)}</span>
						</div>

						{#if condition.weather}
							<div class="mt-1 text-2xl font-bold">
								{condition.weather.temperature.toFixed(0)}°C
							</div>
							<div class="text-xs opacity-70">
								{getWeatherDescription(condition.weather.weatherCode)}
							</div>
							{#if condition.weather.precipitation > 0}
								<div class="text-info text-xs">
									{condition.weather.precipitation.toFixed(1)} mm rain
								</div>
							{/if}
							{#if condition.wind}
								<div class="mt-1 flex items-center gap-1 text-xs">
									<span
										aria-hidden="true"
										style={`display:inline-block; transform: rotate(${condition.weather.windDirection + 180 - condition.heading}deg)`}
									>
										↑
									</span>
									<span class="capitalize opacity-70">{condition.wind.label}</span>
									<span class="opacity-50">
										{Math.abs(condition.wind.headwind).toFixed(0)} km/h
									</span>
								</div>
							{/if}
						{:else}
							<div class="mt-1 text-xs opacity-60">No forecast</div>
						{/if}
					</div>
				{/each}
			</div>

			<p class="text-xs opacity-50">The wind arrow shows which way the wind pushes you.</p>
		{/if}
	</div>
</div>
