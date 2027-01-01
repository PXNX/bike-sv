<script lang="ts">
	import IconChevronDown from '~icons/fluent/chevron-down-20-regular';
	import IconChevronUp from '~icons/fluent/chevron-up-20-regular';
	import IconStart from '~icons/fluent/checkmark-circle-20-regular';
	import IconPause from '~icons/fluent/food-20-regular';
	import IconFinish from '~icons/fluent/flag-20-regular';
	import IconNavigation from '~icons/fluent/navigation-20-regular';
	import { formatDuration, formatTime } from '#lib/domain/trip';
	import type { TripSegment, Pause } from '#lib/domain/trip';

	interface Props {
		segments: TripSegment[];
		pauses: Pause[];
		tripStart: Date;
		expanded?: boolean;
		onToggle?: () => void;
	}

	let { segments, pauses, tripStart, expanded = false, onToggle }: Props = $props();
	const uid = $props.id();
	const panelId = `trip-timeline-${uid}`;

	// Without a toggle the section cannot be collapsed, so show it open.
	const open = $derived(!onToggle || expanded);

	// planTrip sorts pauses by distance, so the timeline must pair segments
	// with the same order rather than the creation order.
	const sortedPauses = $derived(pauses.toSorted((a, b) => a.distanceKm - b.distanceKm));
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
					<span class="icon-chip bg-primary/10 text-primary">
						<IconNavigation class="size-5" aria-hidden="true" />
					</span>
					<span>Trip Timeline</span>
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
			<span class="icon-chip bg-primary/10 text-primary">
				<IconNavigation class="size-5" aria-hidden="true" />
			</span>
			<h2 class="section-title">Trip Timeline</h2>
		</div>
	{/if}

	<div id={panelId} hidden={!open} class="relative mt-4 pl-8">
		<div
			class="from-start via-route to-finish absolute top-3 bottom-3 left-[11px] w-0.5 bg-gradient-to-b"
			aria-hidden="true"
		></div>
		<ol class="space-y-2.5">
			<li class="relative">
				<span
					aria-hidden="true"
					class="bg-start text-base-200 ring-base-100 absolute -left-8 flex size-6 items-center justify-center rounded-full ring-4"
				>
					<IconStart class="size-4" aria-hidden="true" />
				</span>
				<div class="border-start/30 bg-start/10 rounded-xl border p-3">
					<div class="flex items-center justify-between gap-2">
						<div>
							<div class="text-sm font-semibold">Start</div>
							<div class="text-base-content/70 text-xs tabular-nums">0.0 km</div>
						</div>
						<div class="font-mono text-sm font-bold tabular-nums">{formatTime(tripStart)}</div>
					</div>
				</div>
			</li>

			{#each segments as segment, i (i)}
				<li class="relative">
					{#if i < sortedPauses.length}
						<span
							aria-hidden="true"
							class="bg-pause text-base-200 ring-base-100 absolute -left-8 flex size-6 items-center justify-center rounded-full ring-4"
						>
							<IconPause class="size-4" aria-hidden="true" />
						</span>
						<div class="border-pause/30 bg-pause/10 rounded-xl border p-3">
							<div class="flex items-center justify-between gap-2">
								<div>
									<div class="text-sm font-semibold">Pause {i + 1}</div>
									<div class="text-base-content/70 text-xs tabular-nums">
										{segment.distanceKm.toFixed(1)} km
									</div>
								</div>
								<div class="text-right">
									<div class="font-mono text-sm font-bold tabular-nums">
										{formatTime(segment.endTime)}
									</div>
									<div class="badge badge-warning badge-soft badge-sm mt-1">
										{sortedPauses[i].durationMinutes}m break
									</div>
								</div>
							</div>
						</div>
					{:else}
						<span
							aria-hidden="true"
							class="bg-finish text-base-200 ring-base-100 absolute -left-8 flex size-6 items-center justify-center rounded-full ring-4"
						>
							<IconFinish class="size-4" aria-hidden="true" />
						</span>
						<div class="border-finish/30 bg-finish/10 rounded-xl border p-3">
							<div class="flex items-center justify-between gap-2">
								<div>
									<div class="text-sm font-semibold">Finish</div>
									<div class="text-base-content/70 text-xs tabular-nums">
										{segment.distanceKm.toFixed(1)} km
									</div>
								</div>
								<div class="text-right">
									<div class="font-mono text-sm font-bold tabular-nums">
										{formatTime(segment.endTime)}
									</div>
									<div class="badge badge-ghost badge-sm mt-1 tabular-nums">
										{formatDuration((segment.endTime.getTime() - tripStart.getTime()) / 60000)} total
									</div>
								</div>
							</div>
						</div>
					{/if}
				</li>
			{/each}
		</ol>
	</div>
</div>
