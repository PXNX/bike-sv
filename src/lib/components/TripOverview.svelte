<script lang="ts">
	import { formatTime } from '#lib/domain/trip';
	import IconRuler from '~icons/fluent/ruler-20-regular';
	import IconClock from '~icons/fluent/clock-20-regular';
	import IconMountain from '~icons/fluent/mountain-trail-20-regular';
	import IconWarning from '~icons/fluent/warning-20-regular';
	import IconCheck from '~icons/fluent/checkmark-circle-20-regular';

	interface Props {
		distanceKm: number;
		ascentM?: number;
		hasElevation?: boolean;
		arrival: Date;
		alertsCount: number;
	}

	let { distanceKm, ascentM = 0, hasElevation = false, arrival, alertsCount }: Props = $props();
</script>

<div class="surface px-4 py-3 text-sm">
	<dl class="flex flex-wrap items-center gap-x-5 gap-y-2">
		<div class="flex items-center gap-1.5">
			<IconRuler class="text-primary size-4" aria-hidden="true" />
			<dt class="text-base-content/60">Distance</dt>
			<dd class="font-semibold tabular-nums">{distanceKm.toFixed(1)} km</dd>
		</div>
		{#if hasElevation}
			<div class="flex items-center gap-1.5">
				<IconMountain class="text-accent size-4" aria-hidden="true" />
				<dt class="text-base-content/60">Climb</dt>
				<dd class="font-semibold tabular-nums">{Math.round(ascentM)} m</dd>
			</div>
		{/if}
		<div class="flex items-center gap-1.5">
			<IconClock class="text-primary size-4" aria-hidden="true" />
			<dt class="text-base-content/60">Arrive</dt>
			<dd class="font-semibold tabular-nums">{formatTime(arrival)}</dd>
		</div>
		<div class="ml-auto flex flex-wrap items-center gap-2">
			{#if alertsCount === 0}
				<span class="badge badge-success badge-soft badge-sm gap-1">
					<IconCheck class="size-3.5" aria-hidden="true" />
					No alerts
				</span>
			{:else}
				<span class="badge badge-warning badge-soft badge-sm gap-1">
					<IconWarning class="size-3.5" aria-hidden="true" />
					{alertsCount}
					{alertsCount === 1 ? 'alert' : 'alerts'}
				</span>
			{/if}
		</div>
	</dl>
</div>
