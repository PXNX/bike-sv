<script lang="ts">
	import { resolve } from '$app/paths';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const metrics = $derived(data.metrics);
	const totals = $derived(data.totals);

	const errorRate = $derived(
		metrics.requests.total > 0 ? metrics.requests.errors / metrics.requests.total : 0
	);
	const hitRate = $derived(Math.round(metrics.weather.hitRate * 100));
	const maxTripsPerDay = $derived(
		Math.max(1, ...data.tripsPerDay.map((entry) => Number(entry.value)))
	);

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

<div class="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 md:px-6">
	<div class="flex flex-wrap items-end justify-between gap-2">
		<div>
			<h1 class="text-2xl font-bold md:text-3xl">Admin</h1>
			<p class="mt-1 text-sm opacity-70">
				Telemetry from this server instance and the current database state.
			</p>
		</div>
		<span class="badge badge-ghost badge-sm">uptime {formatUptime(metrics.uptimeMs)}</span>
	</div>

	<!-- Requests -->
	<div class="stats bg-base-100 border-base-300 w-full border shadow-sm">
		<div class="stat">
			<div class="stat-title">Requests</div>
			<div class="stat-value text-2xl">{metrics.requests.total}</div>
			<div class="stat-desc">{metrics.requests.perMinute.toFixed(1)} per minute</div>
		</div>
		<div class="stat">
			<div class="stat-title">Errors</div>
			<div class="stat-value text-2xl" class:text-error={errorRate > 0.05}>
				{metrics.requests.errors}
			</div>
			<div class="stat-desc">{(errorRate * 100).toFixed(1)}% of requests</div>
		</div>
		<div class="stat">
			<div class="stat-title">Rate limited</div>
			<div class="stat-value text-2xl">{metrics.requests.rateLimited}</div>
			<div class="stat-desc">rejected by the token bucket</div>
		</div>
		<div class="stat">
			<div class="stat-title">Weather cache</div>
			<div class="stat-value text-2xl">{hitRate}%</div>
			<div class="stat-desc">
				{metrics.weather.cacheHits} hits · {metrics.weather.cacheMisses} misses
			</div>
		</div>
		<div class="stat">
			<div class="stat-title">Open-Meteo</div>
			<div class="stat-value text-2xl">{formatMs(metrics.weather.upstreamAvgMs)}</div>
			<div class="stat-desc">
				{metrics.weather.upstreamFailures} failed upstream request(s)
			</div>
		</div>
	</div>

	<div class="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
		<div class="space-y-6">
			<!-- Route latency -->
			<div class="card bg-base-100 border-base-300 border">
				<div class="card-body p-4">
					<h2 class="card-title text-base md:text-lg">Routes by request count</h2>
					{#if metrics.routes.length === 0}
						<p class="text-sm opacity-70">No requests recorded on this instance yet.</p>
					{:else}
						<div class="overflow-x-auto">
							<table class="table-sm table">
								<thead>
									<tr>
										<th>Route</th>
										<th class="text-right">Requests</th>
										<th class="text-right">Errors</th>
										<th class="text-right">Avg</th>
										<th class="text-right">p50</th>
										<th class="text-right">p95</th>
										<th class="text-right">Max</th>
									</tr>
								</thead>
								<tbody>
									{#each metrics.routes as route (route.route)}
										<tr>
											<td class="font-mono text-xs">{route.route}</td>
											<td class="text-right">{route.count}</td>
											<td class="text-right" class:text-error={route.errors > 0}>{route.errors}</td>
											<td class="text-right">{formatMs(route.avgMs)}</td>
											<td class="text-right">{formatMs(route.p50Ms)}</td>
											<td class="text-right">{formatMs(route.p95Ms)}</td>
											<td class="text-right">{formatMs(route.maxMs)}</td>
										</tr>
									{/each}
								</tbody>
							</table>
						</div>
					{/if}
				</div>
			</div>

			<!-- Recent errors -->
			<div class="card bg-base-100 border-base-300 border">
				<div class="card-body p-4">
					<h2 class="card-title text-base md:text-lg">Recent errors</h2>
					{#if metrics.recentErrors.length === 0}
						<p class="text-sm opacity-70">No errors recorded on this instance.</p>
					{:else}
						<ul class="divide-base-300 divide-y">
							{#each metrics.recentErrors as entry (entry.at + entry.route)}
								<li class="flex flex-wrap items-center gap-2 py-2 text-sm">
									<span class="badge badge-error badge-sm">{entry.status}</span>
									<span class="font-mono text-xs">{entry.method} {entry.route}</span>
									<span class="ml-auto text-xs opacity-60">
										{formatMs(entry.ms)} · {formatTime(entry.at)}
									</span>
								</li>
							{/each}
						</ul>
					{/if}
				</div>
			</div>
		</div>

		<div class="space-y-6">
			<!-- Database -->
			<div class="card bg-base-100 border-base-300 border">
				<div class="card-body p-4">
					<h2 class="card-title text-base md:text-lg">Database</h2>
					<dl class="grid grid-cols-2 gap-3 text-sm">
						<div class="bg-base-200 rounded-box p-3">
							<dt class="opacity-60">Users</dt>
							<dd class="text-xl font-bold">{totals.users}</dd>
						</div>
						<div class="bg-base-200 rounded-box p-3">
							<dt class="opacity-60">Sessions</dt>
							<dd class="text-xl font-bold">{totals.sessions}</dd>
						</div>
						<div class="bg-base-200 rounded-box p-3">
							<dt class="opacity-60">Trips</dt>
							<dd class="text-xl font-bold">{totals.trips}</dd>
						</div>
						<div class="bg-base-200 rounded-box p-3">
							<dt class="opacity-60">Public trips</dt>
							<dd class="text-xl font-bold">{totals.publicTrips}</dd>
						</div>
						<div class="bg-base-200 rounded-box col-span-2 p-3">
							<dt class="opacity-60">Pauses</dt>
							<dd class="text-xl font-bold">{totals.pauses}</dd>
						</div>
					</dl>
				</div>
			</div>

			<!-- Trips per day -->
			<div class="card bg-base-100 border-base-300 border">
				<div class="card-body p-4">
					<h2 class="card-title text-base md:text-lg">Trips saved · last 7 days</h2>
					{#if data.tripsPerDay.length === 0}
						<p class="text-sm opacity-70">No trips saved this week.</p>
					{:else}
						<ul class="space-y-2">
							{#each data.tripsPerDay as entry (entry.day)}
								<li class="flex items-center gap-3 text-sm">
									<span class="w-20 shrink-0 font-mono text-xs opacity-70">
										{entry.day.slice(5)}
									</span>
									<div class="bg-base-200 h-3 flex-1 overflow-hidden rounded-full">
										<div
											class="bg-primary h-full rounded-full"
											style="width: {(Number(entry.value) / maxTripsPerDay) * 100}%"
										></div>
									</div>
									<span class="w-6 text-right font-semibold">{Number(entry.value)}</span>
								</li>
							{/each}
						</ul>
					{/if}
				</div>
			</div>

			<!-- Recent trips -->
			<div class="card bg-base-100 border-base-300 border">
				<div class="card-body p-4">
					<h2 class="card-title text-base md:text-lg">Latest trips</h2>
					{#if data.recentTrips.length === 0}
						<p class="text-sm opacity-70">No trips yet.</p>
					{:else}
						<ul class="divide-base-300 divide-y text-sm">
							{#each data.recentTrips as trip (trip.id)}
								<li class="flex items-center gap-2 py-2">
									<a
										class="link link-hover truncate"
										href={resolve('/(authorized)/trips/[id]', { id: trip.id })}
									>
										{trip.name}
									</a>
									{#if trip.isPublic}
										<span class="badge badge-ghost badge-xs">public</span>
									{/if}
									<span class="ml-auto shrink-0 text-xs opacity-60">
										{new Date(trip.createdAt).toLocaleDateString('en-GB')}
									</span>
								</li>
							{/each}
						</ul>
					{/if}
				</div>
			</div>
		</div>
	</div>
</div>
