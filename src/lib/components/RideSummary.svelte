<script lang="ts">
	import { formatDuration, formatTime, type TripPlan } from '#lib/domain/trip';
	import type { SunTimes } from '#lib/domain/weather';
	import IconClock from '~icons/fluent/clock-20-regular';

	interface Props {
		plan: TripPlan;
		sunTimes: SunTimes | null;
		tripStart?: Date | null;
	}

	let { plan, sunTimes, tripStart }: Props = $props();

	const afterSunset = $derived(sunTimes ? plan.arrival > sunTimes.sunset : false);
	const beforeSunrise = $derived(sunTimes && tripStart ? tripStart < sunTimes.sunrise : false);
</script>

<div class="surface surface-body">
	<div class="flex flex-wrap items-center gap-2">
		<span class="icon-chip bg-primary/10 text-primary">
			<IconClock class="size-5" aria-hidden="true" />
		</span>
		<h2 class="section-title">Ride plan</h2>
	</div>

	<dl class="mt-4 grid grid-cols-3 gap-2">
		<div class="stat-tile">
			<dt class="text-base-content/60 text-xs font-medium tracking-wide uppercase">Arrival</dt>
			<dd class="mt-1 text-lg font-semibold tabular-nums">{formatTime(plan.arrival)}</dd>
		</div>
		<div class="stat-tile">
			<dt class="text-base-content/60 text-xs font-medium tracking-wide uppercase">Moving</dt>
			<dd class="mt-1 text-lg font-semibold tabular-nums">{formatDuration(plan.movingMinutes)}</dd>
		</div>
		<div class="stat-tile">
			<dt class="text-base-content/60 text-xs font-medium tracking-wide uppercase">Paused</dt>
			<dd class="mt-1 text-lg font-semibold tabular-nums">{formatDuration(plan.pausedMinutes)}</dd>
		</div>
	</dl>

	{#if afterSunset}
		<div class="alert alert-warning alert-soft mt-4 text-sm" role="status">
			You will arrive after sunset{sunTimes ? ` (${formatTime(sunTimes.sunset)})` : ''}. Pack lights
			and reflective gear.
		</div>
	{:else if beforeSunrise}
		<div class="alert alert-warning alert-soft mt-4 text-sm" role="status">
			You start before sunrise{sunTimes ? ` (${formatTime(sunTimes.sunrise)})` : ''}. Pack lights
			and reflective gear.
		</div>
	{/if}
</div>
