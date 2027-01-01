<script lang="ts">
	import { onMount, tick, untrack } from 'svelte';
	import type { Component } from 'svelte';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { parseGPX, type ParsedGPX } from '#lib/domain/gpx';
	import { createSpeedFactor } from '#lib/domain/pacing';
	import {
		DEFAULT_AVERAGE_SPEED_KMH,
		dateInputValue,
		formatDate,
		formatTime,
		planTrip,
		timeInputValue,
		type Pause
	} from '#lib/domain/trip';
	import { analyzeTrip, formatAnalysisAnnouncement, type TripAnalysis } from '#lib/domain/analysis';
	import { fetchRouteWeather, type RouteWeather } from '#lib/domain/weather';
	import { getClothingRecommendations } from '#lib/utils/clothing';
	import { followActionRedirect } from '#lib/utils/actions';
	import type { TripMapProps } from '#lib/components/TripMap.svelte';
	import TripOverview from '#lib/components/TripOverview.svelte';
	import ElevationProfile from '#lib/components/ElevationProfile.svelte';
	import RideSummary from '#lib/components/RideSummary.svelte';
	import RideAlerts from '#lib/components/RideAlerts.svelte';
	import RouteConditions from '#lib/components/RouteConditions.svelte';
	import SunChart from '#lib/components/SunChart.svelte';
	import TripTimeline from '#lib/components/TripTimeline.svelte';
	import PauseList from '#lib/components/PauseList.svelte';
	import ClothingRecommendations from '#lib/components/ClothingRecommendations.svelte';
	import WeatherForecast from '#lib/components/WeatherForecast.svelte';
	import IconShare from '~icons/fluent/share-20-regular';
	import IconDelete from '~icons/fluent/delete-20-regular';
	import IconBack from '~icons/fluent/arrow-left-20-regular';
	import IconEdit from '~icons/fluent/edit-20-regular';
	import IconDownload from '~icons/fluent/arrow-download-20-regular';
	import IconCopy from '~icons/fluent/copy-20-regular';
	import IconMap from '~icons/fluent/map-20-regular';
	import IconCalendar from '~icons/fluent/calendar-20-regular';
	import IconClock from '~icons/fluent/clock-20-regular';
	import IconRuler from '~icons/fluent/ruler-20-regular';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	// Leaflet touches `window` at import time, so the map is imported in the
	// browser only and the page stays server-rendered - public trip links need
	// that for their Open Graph preview.
	let TripMap = $state<Component<TripMapProps> | null>(null);
	let mapFailed = $state(false);

	function loadMap() {
		mapFailed = false;
		import('#lib/components/TripMap.svelte')
			.then((module) => {
				TripMap = module.default;
			})
			.catch((err) => {
				console.error('Error loading map:', err);
				mapFailed = true;
			});
	}

	onMount(loadMap);

	// Local copy of the editable trip fields. The server data stays untouched
	// until the next load, so edits show up immediately without a reload.
	let tripName = $state(untrack(() => data.trip.name));
	let tripPublic = $state(untrack(() => data.trip.isPublic === 1));
	let tripStart = $state(untrack(() => new Date(data.trip.startTime)));

	let gpxData: ParsedGPX | null = $state.raw(null);
	let pauses: Pause[] = $state.raw([]);
	let weather: RouteWeather | null = $state.raw(null);
	let analysis: TripAnalysis | null = $state.raw(null);
	// Starts loading: the trip is parsed client-side after mount.
	let loading = $state(true);
	let recomputing = $state(false);
	let deleting = $state(false);
	let duplicating = $state(false);
	let copied = $state(false);
	let copyFailed = $state(false);
	let errorMessage = $state('');
	let actionError = $state('');
	let editButton = $state<HTMLButtonElement | null>(null);
	let editNameInput = $state<HTMLInputElement | null>(null);
	let latestLoad = 0;

	// Edit form
	let editing = $state(false);
	let savingEdit = $state(false);
	let editError = $state('');
	let editName = $state('');
	let editDate = $state('');
	let editTime = $state('');
	let editPublic = $state(false);

	// Collapsible sections, matching the planner defaults.
	let showPauses = $state(true);
	let showClothing = $state(false);
	let showTimeline = $state(false);
	let showWeather = $state(false);

	let tripStartDateTime = $derived(tripStart);
	let shareUrl = $derived(`${page.url.origin}/trips/${data.trip.id}`);

	let clothingRecs = $derived.by(() => {
		if (!analysis || !weather || analysis.windowWeather.length === 0) return [];
		return getClothingRecommendations(
			analysis.windowWeather,
			weather.sun,
			tripStartDateTime,
			analysis.plan.arrival
		);
	});

	async function fetchWeatherFor(
		gpx: ParsedGPX,
		tripPauses: Pause[],
		start: Date
	): Promise<RouteWeather> {
		const midpoint = gpx.points[Math.floor(gpx.points.length / 2)];
		const factor = createSpeedFactor(gpx.points, gpx.cumulativeKm);
		const plan = planTrip(
			gpx.totalDistanceKm,
			start,
			tripPauses,
			DEFAULT_AVERAGE_SPEED_KMH,
			gpx.points.at(-1),
			factor ? { speedFactorAt: factor } : undefined
		);

		return fetchRouteWeather(midpoint.lat, midpoint.lon, start, plan.arrival);
	}

	async function loadTripData() {
		const run = ++latestLoad;
		loading = true;
		recomputing = false;
		errorMessage = '';

		try {
			const parsed = parseGPX(data.trip.gpxData);
			const nextPauses: Pause[] = data.pauses
				.map((p) => ({
					distanceKm: p.distanceKm,
					durationMinutes: p.durationMinutes,
					point: { lat: p.lat, lon: p.lon }
				}))
				.toSorted((a, b) => a.distanceKm - b.distanceKm);
			// Keep the route visible when only the weather request fails.
			gpxData = parsed;
			pauses = nextPauses;

			const fetched = await fetchWeatherFor(parsed, nextPauses, tripStartDateTime);
			if (run !== latestLoad) return; // a newer load superseded this one

			weather = fetched;
			analysis = analyzeTrip({
				gpx: parsed,
				startTime: tripStartDateTime,
				pauses: nextPauses,
				averageSpeedKmh: DEFAULT_AVERAGE_SPEED_KMH,
				weather: fetched.weather,
				sun: fetched.sun
			});
		} catch (err) {
			if (run !== latestLoad) return;
			console.error('Error loading trip:', err);
			if (!gpxData) pauses = [];
			weather = null;
			analysis = null;
			errorMessage = err instanceof Error ? err.message : 'Could not load this trip';
		} finally {
			if (run === latestLoad) loading = false;
		}
	}

	/** Re-runs only the analysis after a start-time edit, keeping the map mounted. */
	async function recomputeAnalysis(start: Date) {
		if (!gpxData) return loadTripData();

		const run = ++latestLoad;
		recomputing = true;
		errorMessage = '';

		try {
			const currentGpx = gpxData;
			const currentPauses = pauses;
			const fetched = await fetchWeatherFor(currentGpx, currentPauses, start);
			if (run !== latestLoad) return;

			weather = fetched;
			analysis = analyzeTrip({
				gpx: currentGpx,
				startTime: start,
				pauses: currentPauses,
				averageSpeedKmh: DEFAULT_AVERAGE_SPEED_KMH,
				weather: fetched.weather,
				sun: fetched.sun
			});
		} catch (err) {
			if (run !== latestLoad) return;
			console.error('Error updating trip analysis:', err);
			weather = null;
			analysis = null;
			errorMessage = err instanceof Error ? err.message : 'Could not update the analysis';
		} finally {
			if (run === latestLoad) recomputing = false;
		}
	}

	function retryLoad() {
		if (gpxData) return recomputeAnalysis(tripStartDateTime);
		return loadTripData();
	}

	async function deleteTrip() {
		if (!confirm('Are you sure you want to delete this trip?')) return;

		deleting = true;
		actionError = '';

		const formData = new FormData();
		formData.append('tripId', data.trip.id);

		try {
			const response = await fetch('/trips?/deleteTrip', { method: 'POST', body: formData });
			if (!response.ok) throw new Error(`Delete failed (${response.status})`);
			goto(resolve('/(authorized)/trips'));
		} catch (err) {
			actionError = err instanceof Error ? err.message : 'Could not delete the trip';
		} finally {
			deleting = false;
		}
	}

	async function duplicateTrip() {
		duplicating = true;
		actionError = '';

		const formData = new FormData();
		formData.append('tripId', data.trip.id);

		try {
			const response = await fetch('/trips?/duplicateTrip', { method: 'POST', body: formData });
			if (!response.ok) {
				const body = await response.json().catch(() => null);
				throw new Error(body?.data?.error ?? `Duplicate failed (${response.status})`);
			}
			// The action redirects to the copy; follow it client-side.
			await followActionRedirect(response);
		} catch (err) {
			actionError = err instanceof Error ? err.message : 'Could not duplicate the trip';
		} finally {
			duplicating = false;
		}
	}

	function openEdit() {
		if (editing) return;
		editName = tripName;
		editDate = dateInputValue(tripStart);
		editTime = timeInputValue(tripStart);
		editPublic = tripPublic;
		editError = '';
		editing = true;
		tick().then(() => editNameInput?.focus());
	}

	function closeEdit() {
		editing = false;
		tick().then(() => editButton?.focus());
	}

	async function saveEdit() {
		if (savingEdit) return;
		const start = new Date(`${editDate}T${editTime}`);
		if (Number.isNaN(start.getTime())) {
			editError = 'Set a valid start date and time';
			return;
		}
		const name = editName.trim();
		if (!name) {
			editError = 'Enter a trip name';
			return;
		}

		const tripId = data.trip.id;
		const startChanged = start.getTime() !== tripStart.getTime();
		savingEdit = true;
		editError = '';

		try {
			const formData = new FormData();
			formData.append('tripId', tripId);
			formData.append('name', name);
			formData.append('startTime', start.toISOString());
			// Pauses are not sent: the action leaves them untouched without them.
			formData.append('isPublic', String(editPublic));

			const response = await fetch('/trips?/updateTrip', { method: 'POST', body: formData });
			const body = await response.json().catch(() => null);
			if (body?.type === 'redirect') {
				await followActionRedirect(response, body);
				return;
			}
			if (!response.ok || body?.type === 'failure') {
				throw new Error(body?.data?.error ?? `Save failed (${response.status})`);
			}
			// The page may have been navigated to another trip while saving.
			if (data.trip.id !== tripId) return;

			tripName = name;
			tripStart = start;
			tripPublic = editPublic;
			closeEdit();

			// Only the start time changes the plan; the map stays mounted.
			if (startChanged) await recomputeAnalysis(start);
		} catch (err) {
			editError = err instanceof Error ? err.message : 'Could not save the trip';
		} finally {
			savingEdit = false;
		}
	}

	async function copyShareLink() {
		try {
			// Prefer the native share sheet (mobile), fall back to the clipboard.
			if (navigator.share && (!navigator.canShare || navigator.canShare({ url: shareUrl }))) {
				await navigator.share({ title: tripName, url: shareUrl });
				return;
			}
			await navigator.clipboard.writeText(shareUrl);
			copied = true;
			setTimeout(() => (copied = false), 2000);
		} catch (err) {
			// Closing the share sheet is not an error.
			if (err instanceof DOMException && err.name === 'AbortError') return;
			copyFailed = true;
			setTimeout(() => (copyFailed = false), 2000);
		}
	}

	// The same route renders every trip, so SvelteKit reuses this component
	// when navigating from one trip to another: resync on the trip id.
	let loadedTripId = '';
	$effect(() => {
		const tripId = data.trip.id;
		if (tripId === loadedTripId) return;

		untrack(() => {
			loadedTripId = tripId;
			tripName = data.trip.name;
			tripPublic = data.trip.isPublic === 1;
			tripStart = new Date(data.trip.startTime);
			editing = false;
			recomputing = false;
			deleting = false;
			duplicating = false;
			copied = false;
			copyFailed = false;
			mapFailed = false;
			editError = '';
			errorMessage = '';
			actionError = '';
			gpxData = null;
			pauses = [];
			weather = null;
			analysis = null;
			if (!TripMap) loadMap();
			loadTripData();
		});
	});
</script>

<svelte:head>
	<title>{tripName} | Bike Trip Weather Analyzer</title>
	<meta
		name="description"
		content="Bike trip plan with weather along the route, sun timeline and clothing advice."
	/>
	{#if tripPublic}
		<meta property="og:title" content={tripName} />
		<meta
			property="og:description"
			content="Route, weather, daylight and clothing for this bike trip."
		/>
		<meta property="og:type" content="article" />
		<meta property="og:url" content={`${page.url.origin}${page.url.pathname}`} />
		<meta property="og:image" content={`${page.url.origin}/icon-512.png`} />
		<meta property="og:image:alt" content="Bike Trip Weather Analyzer" />
		<meta name="twitter:card" content="summary" />
	{/if}
</svelte:head>

<svelte:window
	onkeydown={(e) => {
		if (editing && !savingEdit && e.key === 'Escape') {
			e.preventDefault();
			closeEdit();
		}
	}}
/>

<div class="sr-only" role="status" aria-live="polite">
	{#if loading}
		Loading trip…
	{:else if recomputing}
		Updating analysis…
	{:else if analysis}
		{formatAnalysisAnnouncement(analysis)}
	{/if}
</div>
<div class="sr-only" role="status" aria-live="polite">
	{#if copied}
		Share link copied.
	{:else if copyFailed}
		Could not copy the share link.
	{/if}
</div>

<div
	class="page-container space-y-5 py-6 md:py-8"
	aria-busy={loading || recomputing || deleting || duplicating}
>
	<header class="space-y-4">
		<div class="flex flex-wrap items-start gap-3">
			<button
				type="button"
				onclick={() =>
					// Anonymous visitors only reach public trips; the owner goes back to their list.
					goto(data.isOwner ? resolve('/(authorized)/trips') : resolve('/'))}
				class="btn btn-ghost btn-circle shrink-0"
				aria-label="Go back"
			>
				<IconBack aria-hidden="true" />
			</button>

			<div class="min-w-0 flex-1">
				<div class="flex flex-wrap items-center gap-2">
					<p class="eyebrow">Saved trip</p>
					<span class="badge badge-soft badge-sm {tripPublic ? 'badge-success' : 'badge-ghost'}">
						{tripPublic ? 'Public' : 'Private'}
					</span>
				</div>
				<h1 class="mt-1 text-2xl font-bold tracking-tight break-words md:text-3xl">
					{tripName}
				</h1>
			</div>

			<div class="flex w-full flex-wrap items-center gap-2 sm:w-auto">
				{#if tripPublic}
					<button
						type="button"
						onclick={copyShareLink}
						class="btn btn-outline btn-sm md:btn-md gap-1.5"
					>
						<IconShare class="size-4" aria-hidden="true" />
						{copied ? 'Link copied' : copyFailed ? 'Copy failed' : 'Share'}
					</button>
				{/if}

				<a
					href={resolve('/(authorized)/trips/[id]/gpx', { id: data.trip.id })}
					download
					class="btn btn-outline btn-sm md:btn-md gap-1.5"
				>
					<IconDownload class="size-4" aria-hidden="true" />
					Download GPX
				</a>

				{#if data.isOwner}
					<button
						type="button"
						onclick={duplicateTrip}
						disabled={duplicating}
						class="btn btn-outline btn-sm md:btn-md gap-1.5"
					>
						<IconCopy class="size-4" aria-hidden="true" />
						{duplicating ? 'Copying…' : 'Duplicate'}
					</button>

					<button
						type="button"
						bind:this={editButton}
						onclick={openEdit}
						disabled={editing}
						aria-expanded={editing}
						aria-controls="edit-trip-form"
						class="btn btn-primary btn-sm md:btn-md gap-1.5"
					>
						<IconEdit class="size-4" aria-hidden="true" />
						Edit
					</button>

					<button
						type="button"
						onclick={deleteTrip}
						disabled={deleting}
						class="btn btn-outline btn-error btn-sm md:btn-md gap-1.5"
					>
						<IconDelete class="size-4" aria-hidden="true" />
						{deleting ? 'Deleting…' : 'Delete'}
					</button>
				{/if}
			</div>
		</div>

		<div class="text-base-content/70 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm">
			<span class="flex items-center gap-1.5">
				<IconCalendar class="text-primary size-4" aria-hidden="true" />
				{formatDate(tripStartDateTime)}
			</span>
			<span class="flex items-center gap-1.5">
				<IconClock class="text-primary size-4" aria-hidden="true" />
				{formatTime(tripStartDateTime)}
			</span>
			{#if gpxData}
				<span class="flex items-center gap-1.5">
					<IconRuler class="text-primary size-4" aria-hidden="true" />
					{gpxData.totalDistanceKm.toFixed(1)} km
				</span>
			{/if}
			{#if !loading}
				<span>{pauses.length} {pauses.length === 1 ? 'pause' : 'pauses'}</span>
			{/if}
		</div>
	</header>

	{#if errorMessage}
		<div class="alert alert-error alert-soft text-sm" role="alert">
			<span class="min-w-0 flex-1">{errorMessage}</span>
			<button type="button" class="btn btn-ghost btn-sm" onclick={retryLoad}>Retry</button>
		</div>
	{/if}

	{#if actionError}
		<div class="alert alert-error alert-soft text-sm" role="alert">
			<span class="min-w-0 flex-1">{actionError}</span>
			<button type="button" class="btn btn-ghost btn-sm" onclick={() => (actionError = '')}>
				Dismiss
			</button>
		</div>
	{/if}

	{#if recomputing}
		<progress class="progress progress-primary w-full" aria-label="Updating analysis"></progress>
	{/if}

	{#if editing}
		<div class="surface max-w-2xl p-4 sm:p-5">
			<form
				id="edit-trip-form"
				class="grid gap-4"
				onsubmit={(e) => {
					e.preventDefault();
					saveEdit();
				}}
			>
				<fieldset class="grid gap-4" disabled={savingEdit}>
					<div class="flex items-center gap-3">
						<span class="icon-chip bg-primary/10 text-primary">
							<IconEdit class="size-5" aria-hidden="true" />
						</span>
						<h2 class="section-title">Edit trip</h2>
					</div>

					{#if editError}
						<div class="alert alert-error alert-soft text-sm" role="alert">{editError}</div>
					{/if}

					<div>
						<label class="label text-xs font-medium" for="edit-name">Trip name</label>
						<input
							id="edit-name"
							bind:this={editNameInput}
							type="text"
							maxlength="120"
							bind:value={editName}
							class="input input-sm w-full"
						/>
					</div>

					<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
						<div>
							<label class="label text-xs font-medium" for="edit-date">Start date</label>
							<input
								id="edit-date"
								type="date"
								bind:value={editDate}
								class="input input-sm w-full"
							/>
						</div>
						<div>
							<label class="label text-xs font-medium" for="edit-time">Start time</label>
							<input
								id="edit-time"
								type="time"
								bind:value={editTime}
								class="input input-sm w-full"
							/>
						</div>
					</div>

					<label class="label cursor-pointer justify-start gap-2 py-1">
						<input type="checkbox" bind:checked={editPublic} class="checkbox checkbox-sm" />
						<span class="label-text text-sm">Make trip public (shareable link)</span>
					</label>

					<div class="flex flex-wrap gap-2">
						<button
							type="submit"
							class="btn btn-primary btn-sm"
							disabled={savingEdit || !editName.trim() || !editDate || !editTime}
						>
							{savingEdit ? 'Saving…' : 'Save changes'}
						</button>
						<button
							type="button"
							class="btn btn-ghost btn-sm"
							disabled={savingEdit}
							onclick={closeEdit}
						>
							Cancel
						</button>
					</div>
				</fieldset>
			</form>
		</div>
	{/if}

	{#if loading}
		<div
			class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_400px] xl:grid-cols-[minmax(0,1fr)_440px]"
			aria-hidden="true"
		>
			<div class="space-y-4">
				<div class="skeleton h-[420px] w-full"></div>
				<div class="skeleton h-28 w-full"></div>
			</div>
			<div class="space-y-4">
				<div class="skeleton h-32 w-full"></div>
				<div class="skeleton h-28 w-full"></div>
				<div class="skeleton h-40 w-full"></div>
			</div>
		</div>
	{:else if gpxData}
		{#if analysis}
			<TripOverview
				distanceKm={gpxData.totalDistanceKm}
				ascentM={gpxData.elevation.gain}
				hasElevation={gpxData.elevation.hasElevation}
				arrival={analysis.plan.arrival}
				alertsCount={analysis.alerts.length}
			/>
		{/if}

		<!-- Map stays pinned on wide screens; all cards share one DOM and visual order. -->
		<div
			class="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_400px] xl:grid-cols-[minmax(0,1fr)_440px]"
		>
			<section class="surface surface-body lg:sticky lg:top-20">
				<div class="flex items-center gap-3">
					<span class="icon-chip bg-primary/10 text-primary">
						<IconMap class="size-5" aria-hidden="true" />
					</span>
					<h2 class="section-title">Route map</h2>
				</div>
				<div class="border-base-300 mt-4 h-[300px] overflow-hidden rounded-xl border md:h-[420px]">
					{#if TripMap}
						<TripMap
							points={gpxData.points}
							cumulativeKm={gpxData.cumulativeKm}
							bounds={gpxData.bounds}
							{pauses}
							allowPauseAdd={false}
						/>
					{:else if mapFailed}
						<div
							class="bg-base-200 flex h-full flex-col items-center justify-center gap-3 rounded-lg"
						>
							<p class="text-base-content/70 text-sm">The map could not be loaded.</p>
							<button type="button" class="btn btn-outline btn-sm" onclick={loadMap}>
								Retry map
							</button>
						</div>
					{:else}
						<div class="skeleton h-full w-full" aria-hidden="true"></div>
					{/if}
				</div>
			</section>

			<div class="min-w-0 space-y-4">
				{#if analysis}
					<RideSummary
						plan={analysis.plan}
						sunTimes={weather?.sun ?? null}
						tripStart={tripStartDateTime}
					/>
					<RideAlerts
						alerts={analysis.alerts}
						rainWindows={analysis.rainWindows}
						hasForecast={analysis.windowWeather.length > 0}
					/>
				{/if}

				<PauseList {pauses} expanded={showPauses} onToggle={() => (showPauses = !showPauses)} />

				<ElevationProfile
					points={gpxData.points}
					cumulativeKm={gpxData.cumulativeKm}
					elevation={gpxData.elevation}
				/>

				{#if analysis}
					<RouteConditions conditions={analysis.conditions} wind={analysis.wind} />
				{/if}

				{#if weather && weather.weather.length > 0}
					<WeatherForecast
						weatherData={weather.weather}
						expanded={showWeather}
						onToggle={() => (showWeather = !showWeather)}
					/>
				{/if}

				{#if weather?.sun && analysis}
					<SunChart
						sunTimes={weather.sun}
						tripStart={tripStartDateTime}
						tripEnd={analysis.plan.arrival}
					/>
				{/if}

				{#if clothingRecs.length > 0}
					<ClothingRecommendations
						recommendations={clothingRecs}
						expanded={showClothing}
						onToggle={() => (showClothing = !showClothing)}
					/>
				{/if}

				{#if analysis}
					<TripTimeline
						segments={analysis.plan.segments}
						{pauses}
						tripStart={tripStartDateTime}
						expanded={showTimeline}
						onToggle={() => (showTimeline = !showTimeline)}
					/>
				{/if}
			</div>
		</div>
	{:else}
		<div class="surface surface-body text-center">
			<p class="text-base-content/70 text-sm">This trip has no route data to display.</p>
			<a
				href={data.isOwner ? resolve('/(authorized)/trips') : resolve('/')}
				class="btn btn-primary btn-sm mt-3"
			>
				{data.isOwner ? 'Back to planner' : 'Go home'}
			</a>
		</div>
	{/if}
</div>
