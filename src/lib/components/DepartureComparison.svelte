<script lang="ts">
	import { formatTime } from '#lib/domain/trip';
	import type { DepartureOption } from '#lib/domain/analysis';
	import IconCalendar from '~icons/fluent/calendar-20-regular';

	interface Props {
		options: DepartureOption[];
		selected?: Date;
		onSelect?: (departure: Date) => void;
	}

	let { options, selected, onSelect }: Props = $props();

	function isSelected(departure: Date): boolean {
		if (!selected) return false;
		return Math.abs(selected.getTime() - departure.getTime()) < 60_000;
	}
</script>

<div class="surface surface-body @container">
	<div class="flex items-center gap-3">
		<span class="icon-chip bg-primary/10 text-primary">
			<IconCalendar class="size-5" aria-hidden="true" />
		</span>
		<h2 class="section-title">Best Time to Leave</h2>
		{#if options.length > 0}
			<span class="text-base-content/60 ml-auto text-xs">
				{options.length === 1 ? '1 option' : `${options.length} options`}
			</span>
		{/if}
	</div>

	{#if options.length === 0}
		<p class="text-base-content/70 mt-3 text-sm">No forecast data for this departure window.</p>
	{:else}
		<div class="mt-4 grid grid-cols-2 gap-2 @sm:grid-cols-3">
			{#each options as option (option.departure.getTime())}
				{@const active = isSelected(option.departure)}
				<button
					type="button"
					aria-pressed={active}
					class="flex flex-col items-start gap-1 rounded-xl border px-3 py-2.5 text-left transition-colors {option.recommended
						? 'border-success/50 bg-success/10 hover:bg-success/15'
						: 'border-base-300 bg-base-200/40 hover:border-primary/40 hover:bg-base-200'} {active
						? 'ring-primary ring-2'
						: ''}"
					onclick={() => onSelect?.(option.departure)}
				>
					<span class="flex w-full items-center justify-between gap-2">
						<span class="text-sm font-semibold tabular-nums">
							{formatTime(option.departure)}
						</span>
						{#if option.recommended}
							<span class="badge badge-success badge-soft badge-xs">best</span>
						{/if}
					</span>
					<span class="text-base-content/70 flex flex-wrap gap-x-1 text-xs">
						{#if option.avgTemperature !== null}
							<span>{option.avgTemperature.toFixed(0)}°C</span>
						{/if}
						{#if option.maxPrecipitation > 0}
							<span>· {option.maxPrecipitation.toFixed(1)} mm</span>
						{/if}
						{#if option.arrivesAfterSunset}
							<span>· dark</span>
						{/if}
					</span>
					<span class="text-base-content/60 text-xs tabular-nums">
						arrive {formatTime(option.arrival)}
					</span>
				</button>
			{/each}
		</div>
		<p class="text-base-content/60 mt-3 text-xs">Select a time to plan with it.</p>
	{/if}
</div>
