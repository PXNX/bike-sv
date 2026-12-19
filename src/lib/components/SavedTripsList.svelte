<!-- src/lib/components/SavedTripsList.svelte -->
<script lang="ts">
	import IconChevronDown from '~icons/fluent/chevron-down-20-regular';
	import IconChevronUp from '~icons/fluent/chevron-up-20-regular';
	import { formatDate } from '#lib/domain/trip';

	interface Trip {
		id: string;
		name: string;
		startTime: Date;
		isPublic: number;
	}

	interface Props {
		trips: Trip[];
		expanded?: boolean;
		onToggle?: () => void;
		onTripClick: (tripId: string) => void;
	}

	let { trips, expanded = false, onToggle, onTripClick }: Props = $props();

	// Without a toggle the list cannot be collapsed, so show it open.
	const open = $derived(!onToggle || expanded);
</script>

{#if trips.length > 0}
	<div class="card bg-base-100 border-base-300 border">
		<div class="card-body p-4">
			{#if onToggle}
				<button
					onclick={onToggle}
					class="flex w-full items-center justify-between text-left"
					aria-expanded={open}
					aria-controls="saved-trips-panel"
				>
					<span class="card-title text-base md:text-lg">Your Trips ({trips.length})</span>
					{#if open}
						<IconChevronUp class="text-xl" />
					{:else}
						<IconChevronDown class="text-xl" />
					{/if}
				</button>
			{:else}
				<h2 class="card-title text-base md:text-lg">Your Trips ({trips.length})</h2>
			{/if}

			{#if open}
				<div id="saved-trips-panel" class="mt-2 space-y-2">
					{#each trips as trip (trip.id)}
						<button
							onclick={() => onTripClick(trip.id)}
							class="btn btn-sm btn-ghost h-auto w-full justify-start py-2 text-left"
						>
							<span class="truncate">{trip.name}</span>
							<span class="ml-auto shrink-0 text-xs font-normal opacity-60">
								{formatDate(new Date(trip.startTime))}
							</span>
							{#if trip.isPublic === 1}
								<span class="badge badge-success badge-xs">Public</span>
							{/if}
						</button>
					{/each}
				</div>
			{/if}
		</div>
	</div>
{/if}
