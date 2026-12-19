<script lang="ts">
	import { formatDuration, formatTime, type TripPlan } from '#lib/domain/trip';
	import type { SunTimes } from '#lib/domain/weather';

	interface Props {
		plan: TripPlan;
		sunTimes: SunTimes | null;
	}

	let { plan, sunTimes }: Props = $props();

	const afterSunset = $derived(sunTimes ? plan.arrival > sunTimes.sunset : false);
	const beforeSunrise = $derived(sunTimes ? plan.arrival < sunTimes.sunrise : false);
</script>

<div class="card bg-base-100 border-base-300 border">
	<div class="card-body p-4">
		<h2 class="card-title text-base md:text-lg">Ride Plan</h2>

		<div class="stats stats-vertical sm:stats-horizontal text-sm shadow-sm">
			<div class="stat p-3">
				<div class="stat-title text-xs">Estimated arrival</div>
				<div class="stat-value text-lg">{formatTime(plan.arrival)}</div>
			</div>
			<div class="stat p-3">
				<div class="stat-title text-xs">Moving</div>
				<div class="stat-value text-lg">{formatDuration(plan.movingMinutes)}</div>
			</div>
			<div class="stat p-3">
				<div class="stat-title text-xs">Paused</div>
				<div class="stat-value text-lg">{formatDuration(plan.pausedMinutes)}</div>
			</div>
		</div>

		{#if afterSunset}
			<div class="alert alert-warning mt-3 text-sm">
				You will arrive after sunset{sunTimes ? ` (${formatTime(sunTimes.sunset)})` : ''}. Pack
				lights and reflective gear.
			</div>
		{:else if beforeSunrise}
			<div class="alert alert-warning mt-3 text-sm">
				You will arrive before sunrise. Pack lights.
			</div>
		{/if}
	</div>
</div>
