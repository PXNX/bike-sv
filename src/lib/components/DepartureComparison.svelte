<script lang="ts">
	import { formatTime } from '#lib/domain/trip';
	import type { DepartureOption } from '#lib/domain/analysis';

	interface Props {
		options: DepartureOption[];
		onSelect?: (departure: Date) => void;
	}

	let { options, onSelect }: Props = $props();
</script>

<div class="card bg-base-100 border-base-300 border">
	<div class="card-body p-4">
		<div class="flex items-center justify-between gap-2">
			<h2 class="card-title text-base md:text-lg">Best Time to Leave</h2>
			{#if options.length > 0}
				<span class="text-xs opacity-60">
					{options.length === 1 ? '1 option' : `${options.length} options`}
				</span>
			{/if}
		</div>

		{#if options.length === 0}
			<p class="text-sm opacity-70">Departure options appear after the forecast is loaded.</p>
		{:else}
			<div class="flex gap-2 overflow-x-auto pb-1">
				{#each options as option (option.departure.getTime())}
					<button
						type="button"
						class="btn btn-sm h-auto flex-col items-start gap-0.5 px-3 py-2 font-normal {option.recommended
							? 'btn-success'
							: 'btn-ghost border-base-300 border'}"
						onclick={() => onSelect?.(option.departure)}
						title={`Leave at ${formatTime(option.departure)}, arrive around ${formatTime(option.arrival)}`}
					>
						<span class="font-semibold">{formatTime(option.departure)}</span>
						<span class="flex items-center gap-1 text-xs opacity-80">
							{#if option.avgTemperature !== null}
								{option.avgTemperature.toFixed(0)}°C
							{/if}
							{#if option.maxPrecipitation > 0}
								· {option.maxPrecipitation.toFixed(1)} mm
							{/if}
							{#if option.arrivesAfterSunset}
								· dark
							{/if}
						</span>
						<span class="text-xs opacity-60">arrive {formatTime(option.arrival)}</span>
						{#if option.recommended}
							<span class="badge badge-xs badge-neutral">best</span>
						{/if}
					</button>
				{/each}
			</div>
			<p class="text-xs opacity-50">Tap a time to plan with it.</p>
		{/if}
	</div>
</div>
