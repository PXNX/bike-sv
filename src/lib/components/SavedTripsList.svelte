<script lang="ts">
	import { resolve } from '$app/paths';
	import IconChevronDown from '~icons/fluent/chevron-down-20-regular';
	import IconChevronUp from '~icons/fluent/chevron-up-20-regular';
	import IconCalendar from '~icons/fluent/calendar-20-regular';
	import IconSearch from '~icons/fluent/search-20-regular';
	import { formatDate } from '#lib/domain/trip';

	interface Trip {
		id: string;
		name: string;
		startTime: Date;
		isPublic: number;
		createdAt: Date;
	}

	interface Props {
		trips: Trip[];
		expanded?: boolean;
		onToggle?: () => void;
	}

	let { trips, expanded = false, onToggle }: Props = $props();

	// Without a toggle the list cannot be collapsed, so show it open.
	const open = $derived(!onToggle || expanded);
	const uid = $props.id();
	const panelId = `saved-trips-${uid}`;
	const searchId = `trip-search-${uid}`;

	let query = $state('');
	let sort = $state<'newest' | 'oldest' | 'name'>('newest');

	const visibleTrips = $derived.by(() => {
		const needle = query.trim().toLowerCase();
		const filtered = needle
			? trips.filter((trip) => trip.name.toLowerCase().includes(needle))
			: trips;

		return filtered.toSorted((a, b) => {
			if (sort === 'name') return a.name.localeCompare(b.name);
			const delta = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
			return sort === 'oldest' ? delta : -delta;
		});
	});

	$effect(() => {
		if (trips.length <= 1 && query) query = '';
	});
</script>

{#if trips.length > 0}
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
							<IconCalendar class="size-5" aria-hidden="true" />
						</span>
						<span>
							Your trips <span class="text-base-content/60 font-normal">({trips.length})</span>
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
				<span class="icon-chip bg-primary/10 text-primary">
					<IconCalendar class="size-5" aria-hidden="true" />
				</span>
				<h2 class="section-title">
					Your trips <span class="text-base-content/60 font-normal">({trips.length})</span>
				</h2>
			</div>
		{/if}

		<div id={panelId} hidden={!open} class="mt-4 space-y-3">
			{#if trips.length > 1}
				<div class="flex flex-wrap items-center gap-2">
					<label class="input input-sm flex-1 gap-2" for={searchId}>
						<IconSearch class="text-base-content/60 size-4 shrink-0" aria-hidden="true" />
						<span class="sr-only">Search trips</span>
						<input id={searchId} type="search" placeholder="Search trips" bind:value={query} />
					</label>
					<select class="select select-sm w-auto" bind:value={sort} aria-label="Sort trips">
						<option value="newest">Newest first</option>
						<option value="oldest">Oldest first</option>
						<option value="name">Name</option>
					</select>
				</div>
			{/if}

			{#if query.trim()}
				<p class="text-base-content/60 text-xs" role="status" aria-live="polite">
					{#if visibleTrips.length === 0}
						No trips match “{query.trim()}”.
					{:else}
						{visibleTrips.length} of {trips.length} trips match “{query.trim()}”.
					{/if}
				</p>
			{/if}

			<ul class="space-y-1.5">
				{#each visibleTrips as trip (trip.id)}
					<li>
						<a
							href={resolve('/(authorized)/trips/[id]', { id: trip.id })}
							class="border-base-300 bg-base-200/40 hover:border-primary/40 hover:bg-base-200 flex w-full items-center gap-2 rounded-xl border px-3 py-2.5 text-left transition-colors"
						>
							<span class="min-w-0 flex-1">
								<span class="block truncate text-sm font-medium">{trip.name}</span>
								<span class="text-base-content/60 mt-0.5 block text-xs">
									{formatDate(new Date(trip.startTime))}
								</span>
							</span>
							{#if trip.isPublic === 1}
								<span class="badge badge-success badge-soft badge-xs">Public</span>
							{/if}
						</a>
					</li>
				{/each}
			</ul>
		</div>
	</div>
{/if}
