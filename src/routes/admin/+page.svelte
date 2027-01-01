<script lang="ts">
	import { resolve } from '$app/paths';
	import IconClock from '~icons/fluent/clock-20-regular';
	import IconWarning from '~icons/fluent/warning-20-regular';
	import IconGlobe from '~icons/fluent/globe-20-regular';
	import IconDatabase from '~icons/fluent/database-20-regular';
	import IconServer from '~icons/fluent/server-20-regular';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const metrics = $derived(data.metrics);
	const totals = $derived(data.totals);

	const errorRate = $derived(
		metrics.requests.total > 0 ? metrics.requests.errors / metrics.requests.total : 0
	);
	const hitRate = $derived(Math.round(metrics.weather.hitRate * 100));
	const weekTrips = $derived.by(() => {
		const counts = new Map(data.tripsPerDay.map((entry) => [entry.day, Number(entry.value)]));
		const now = new Date();
		return Array.from({ length: 7 }, (_, i) => {
			const day = new Date(
				Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - (6 - i))
			)
				.toISOString()
				.slice(0, 10);
			return { day, value: counts.get(day) ?? 0 };
		});
	});
	const hasWeekTrips = $derived(weekTrips.some((entry) => entry.value > 0));
	const maxTripsPerDay = $derived(Math.max(1, ...weekTrips.map((entry) => entry.value)));

	const summaryCards = $derived([
		{
			label: 'Requests',
			value: String(metrics.requests.total),
			detail: `${metrics.requests.perMinute.toFixed(1)} per minute`,
			icon: IconServer,
			tone: 'text-primary bg-primary/10'
		},
		{
			label: 'Errors',
			value: String(metrics.requests.errors),
			detail: `${(errorRate * 100).toFixed(1)}% of requests`,
			icon: IconWarning,
			tone: errorRate > 0.05 ? 'text-error bg-error/10' : 'text-base-content/70 bg-base-200'
		},
		{
			label: 'Rate limited',
			value: String(metrics.requests.rateLimited),
			detail: 'rejected by the token bucket',
			icon: IconClock,
			tone: 'text-warning bg-warning/10'
		},
		{
			label: 'Weather cache',
			value: `${hitRate}%`,
			detail: `${metrics.weather.cacheHits} hits · ${metrics.weather.cacheMisses} misses`,
			icon: IconGlobe,
			tone: 'text-info bg-info/10'
		},
		{
			label: 'Open-Meteo',
			value: formatMs(metrics.weather.upstreamAvgMs),
			detail: `${metrics.weather.upstreamFailures} failed upstream request(s)`,
			icon: IconGlobe,
			tone: 'text-accent bg-accent/10'
		}
	]);

	function formatMs(ms: number): string {
		return ms >= 10 ? `${ms.toFixed(0)} ms` : `${ms.toFixed(1)} ms`;
	}

	function formatUptime(ms: number): string {
		const minutes = Math.floor(ms / 60_000);
		const hours = Math.floor(minutes / 60);
		const days = Math.floor(hours / 24);
		if (days > 0) return `${days}d ${hours % 24}h`;
		if (hours > 0) return `${hours}h ${minutes % 60}m`;
		return `${minutes}m`;
	}

	function formatTime(date: Date | number): string {
		return new Date(date).toLocaleTimeString('en-GB', {
			hour: '2-digit',
			minute: '2-digit',
			second: '2-digit'
		});
	}
</script>

<svelte:head>
	<title>Admin | Bike Trip Weather Analyzer</title>
</svelte:head>

<div class="page-container space-y-6 py-6 md:py-8">
	<header class="flex flex-wrap items-end justify-between gap-3">
		<div>
			<p class="eyebrow">Operations</p>
			<h1 class="mt-1 text-2xl font-bold tracking-tight md:text-3xl">Admin</h1>
			<p class="text-base-content/70 mt-1.5 max-w-2xl text-sm">
				Telemetry from this server instance and the current database state.
			</p>
		</div>
		<span class="badge badge-ghost badge-lg gap-1.5 font-normal">
			<IconClock class="size-4" aria-hidden="true" />
			uptime {formatUptime(metrics.uptimeMs)}
		</span>
	</header>

	<dl class="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-5">
		{#each summaryCards as card (card.label)}
			{@const Icon = card.icon}
			<div class="surface p-4">
				<dt class="text-base-content/70 flex items-center gap-2 text-xs font-medium">
					<span class="icon-chip size-7 rounded-lg {card.tone}">
						<Icon class="size-4" aria-hidden="true" />
					</span>
					{card.label}
				</dt>
				<dd class="mt-3">
					<span class="block text-2xl font-semibold tracking-tight tabular-nums">
						{card.value}
					</span>
					<span class="text-base-content/60 mt-1 block text-xs">{card.detail}</span>
				</dd>
			</div>
		{/each}
	</dl>

	<div class="grid gap-4 xl:grid-cols-[minmax(0,1fr)_22rem] xl:gap-6">
		<div class="min-w-0 space-y-4 xl:space-y-6">
			<section class="surface surface-body min-w-0" aria-labelledby="routes-title">
				<h2 id="routes-title" class="section-title">Routes by request count</h2>
				{#if metrics.routes.length === 0}
					<p class="text-base-content/70 mt-3 text-sm">
						No requests recorded on this instance yet.
					</p>
				{:else}
					<div class="border-base-300 mt-3 overflow-x-auto rounded-xl border">
						<table class="table-sm table">
							<caption class="sr-only">Request counts and latency by route</caption>
							<thead>
								<tr>
									<th scope="col">Route</th>
									<th scope="col" class="text-right">Requests</th>
									<th scope="col" class="text-right">Errors</th>
									<th scope="col" class="text-right">Avg</th>
									<th scope="col" class="text-right">p50</th>
									<th scope="col" class="text-right">p95</th>
									<th scope="col" class="text-right">Max</th>
								</tr>
							</thead>
							<tbody>
								{#each metrics.routes as route (route.route)}
									<tr>
										<td class="font-mono text-xs">{route.route}</td>
										<td class="text-right tabular-nums">{route.count}</td>
										<td class="text-right tabular-nums" class:text-error={route.errors > 0}>
											{route.errors}
										</td>
										<td class="text-right tabular-nums">{formatMs(route.avgMs)}</td>
										<td class="text-right tabular-nums">{formatMs(route.p50Ms)}</td>
										<td class="text-right tabular-nums">{formatMs(route.p95Ms)}</td>
										<td class="text-right tabular-nums">{formatMs(route.maxMs)}</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				{/if}
			</section>

			<section class="surface surface-body" aria-labelledby="errors-title">
				<h2 id="errors-title" class="section-title">Recent errors</h2>
				{#if metrics.recentErrors.length === 0}
					<p class="text-base-content/70 mt-3 text-sm">No errors recorded on this instance.</p>
				{:else}
					<ul class="divide-base-300 mt-3 divide-y">
						{#each metrics.recentErrors as entry, index (`${entry.at}-${entry.route}-${index}`)}
							<li class="flex flex-wrap items-center gap-2 py-2.5 text-sm">
								<span class="badge badge-error badge-soft badge-sm tabular-nums">
									{entry.status}
								</span>
								<span class="font-mono text-xs">{entry.method} {entry.route}</span>
								<span class="text-base-content/60 ml-auto text-xs tabular-nums">
									{formatMs(entry.ms)} · {formatTime(entry.at)}
								</span>
							</li>
						{/each}
					</ul>
				{/if}
			</section>
		</div>

		<aside class="min-w-0 space-y-4 xl:space-y-6" aria-label="Database and recent trips">
			<section class="surface surface-body" aria-labelledby="database-title">
				<h2 id="database-title" class="section-title">
					<IconDatabase class="text-primary size-5" aria-hidden="true" />
					Database
				</h2>
				<dl class="mt-3 grid grid-cols-2 gap-2.5 text-sm">
					<div class="stat-tile">
						<dt class="text-base-content/70 text-xs">Users</dt>
						<dd class="mt-1 text-xl font-semibold tabular-nums">{totals.users}</dd>
					</div>
					<div class="stat-tile">
						<dt class="text-base-content/70 text-xs">Sessions</dt>
						<dd class="mt-1 text-xl font-semibold tabular-nums">{totals.sessions}</dd>
					</div>
					<div class="stat-tile">
						<dt class="text-base-content/70 text-xs">Trips</dt>
						<dd class="mt-1 text-xl font-semibold tabular-nums">{totals.trips}</dd>
					</div>
					<div class="stat-tile">
						<dt class="text-base-content/70 text-xs">Public trips</dt>
						<dd class="mt-1 text-xl font-semibold tabular-nums">{totals.publicTrips}</dd>
					</div>
					<div class="stat-tile col-span-2">
						<dt class="text-base-content/70 text-xs">Pauses</dt>
						<dd class="mt-1 text-xl font-semibold tabular-nums">{totals.pauses}</dd>
					</div>
				</dl>
			</section>

			<section class="surface surface-body" aria-labelledby="saved-title">
				<h2 id="saved-title" class="section-title">Trips saved · last 7 days</h2>
				{#if !hasWeekTrips}
					<p class="text-base-content/70 mt-3 text-sm">No trips saved this week.</p>
				{:else}
					<ul class="mt-3 space-y-2.5">
						{#each weekTrips as entry (entry.day)}
							<li class="flex items-center gap-3 text-sm">
								<time
									class="text-base-content/70 w-12 shrink-0 font-mono text-xs"
									datetime={entry.day}
								>
									{entry.day.slice(5)}
								</time>
								<div
									class="bg-base-200 h-2.5 flex-1 overflow-hidden rounded-full"
									aria-hidden="true"
								>
									<div
										class="bg-primary h-full rounded-full"
										style="width: {(entry.value / maxTripsPerDay) * 100}%"
									></div>
								</div>
								<span class="w-6 text-right font-semibold tabular-nums">
									{Number(entry.value)}
								</span>
							</li>
						{/each}
					</ul>
				{/if}
			</section>

			<section class="surface surface-body" aria-labelledby="latest-title">
				<h2 id="latest-title" class="section-title">Latest trips</h2>
				{#if data.recentTrips.length === 0}
					<p class="text-base-content/70 mt-3 text-sm">No trips yet.</p>
				{:else}
					<ul class="divide-base-300 mt-3 divide-y text-sm">
						{#each data.recentTrips as trip (trip.id)}
							<li class="flex items-center gap-2 py-2.5">
								{#if trip.isPublic}
									<a
										class="link link-hover truncate"
										href={resolve('/(authorized)/trips/[id]', { id: trip.id })}
									>
										{trip.name}
									</a>
									<span class="badge badge-success badge-soft badge-xs">Public</span>
								{:else}
									<span class="truncate">{trip.name}</span>
									<span class="badge badge-ghost badge-xs">Private</span>
								{/if}
								<span class="text-base-content/60 ml-auto shrink-0 text-xs">
									{new Date(trip.createdAt).toLocaleDateString('en-GB')}
								</span>
							</li>
						{/each}
					</ul>
				{/if}
			</section>
		</aside>
	</div>
</div>
