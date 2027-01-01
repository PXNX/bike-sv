<script lang="ts">
	import IconChevronDown from '~icons/fluent/chevron-down-20-regular';
	import IconChevronUp from '~icons/fluent/chevron-up-20-regular';
	import IconDelete from '~icons/fluent/delete-20-regular';
	import IconFood from '~icons/fluent/food-20-regular';
	import type { Pause } from '#lib/domain/trip';

	interface Props {
		pauses: Pause[];
		expanded?: boolean;
		onToggle?: () => void;
		onRemove?: (index: number) => void;
		onUpdateDuration?: (index: number, minutes: number) => void;
	}

	let { pauses, expanded = true, onToggle, onRemove, onUpdateDuration }: Props = $props();
	const editable = $derived(Boolean(onRemove || onUpdateDuration));
	const open = $derived(!onToggle || expanded);
	const uid = $props.id();
	const panelId = `pause-list-${uid}`;

	// planTrip sorts pauses by distance, so display them in the same order.
	const sortedPauses = $derived(pauses.toSorted((a, b) => a.distanceKm - b.distanceKm));

	function indexOfPause(pause: Pause): number {
		return pauses.indexOf(pause);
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
				aria-controls={panelId}
			>
				<span class="flex items-center gap-3">
					<span class="icon-chip bg-pause/15 text-pause">
						<IconFood class="size-5" aria-hidden="true" />
					</span>
					<span>
						Pauses <span class="text-base-content/60 font-normal">({pauses.length})</span>
					</span>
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
			<span class="icon-chip bg-pause/15 text-pause">
				<IconFood class="size-5" aria-hidden="true" />
			</span>
			<h2 class="section-title">
				Pauses <span class="text-base-content/60 font-normal">({pauses.length})</span>
			</h2>
		</div>
	{/if}

	<div id={panelId} hidden={!open} class="mt-4 space-y-2.5">
		{#if sortedPauses.length === 0}
			<p class="text-base-content/70 py-3 text-center text-sm">
				{editable
					? 'No pauses yet. Select the map or enter a distance to add a rest stop.'
					: 'No pauses planned for this trip.'}
			</p>
		{:else}
			{#each sortedPauses as pause, i (pause)}
				{@const index = indexOfPause(pause)}
				<div class="border-pause/30 bg-pause/10 rounded-xl border p-3">
					<div class="flex items-center justify-between gap-3">
						<div class="min-w-0 flex-1">
							<div class="text-sm font-semibold">Pause {i + 1}</div>
							<div class="text-base-content/70 mt-0.5 text-xs tabular-nums">
								{pause.distanceKm.toFixed(1)} km
							</div>
						</div>

						<div class="flex items-center gap-2">
							{#if onUpdateDuration}
								<label class="input input-sm w-20 gap-1">
									<span class="sr-only">Pause {i + 1} duration in minutes</span>
									<input
										type="number"
										min="1"
										max="120"
										value={pause.durationMinutes}
										onchange={(e) => {
											const val = parseInt(e.currentTarget.value);
											const clamped = isNaN(val)
												? pause.durationMinutes
												: Math.min(120, Math.max(1, val));
											e.currentTarget.value = String(clamped);
											onUpdateDuration(index, clamped);
										}}
										class="w-full text-center text-sm"
									/>
									<span class="text-base-content/60 text-xs">min</span>
								</label>
							{:else}
								<span class="badge badge-warning badge-soft badge-sm">
									{pause.durationMinutes} min
								</span>
							{/if}

							{#if onRemove}
								<button
									type="button"
									onclick={() => onRemove(index)}
									class="btn btn-ghost btn-sm btn-square"
									aria-label={`Remove pause ${i + 1}`}
								>
									<IconDelete class="text-base-content/70 size-4" aria-hidden="true" />
								</button>
							{/if}
						</div>
					</div>
				</div>
			{/each}
		{/if}
	</div>
</div>
