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
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	// Leaflet touches `window` at import time, so the map is imported in the
	// browser only and the page stays server-rendered - public trip links need
	// that for their Open Graph preview.
	let TripMap = $state<Component<TripMapProps> | null>(null);
	let mapFailed = $state(false);
	onMount(() => {
		import('#lib/components/TripMap.svelte')
			.then((module) => {
				TripMap = module.default;
			})
			.catch((err) => {
				console.error('Error loading map:', err);
				mapFailed = true;
			});
	});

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
			const nextPauses: Pause[] = data.pauses.map((p) => ({
				distanceKm: p.distanceKm,
				durationMinutes: p.durationMinutes,
				point: { lat: p.lat, lon: p.lon }
			}));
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
		editButton?.focus();
	}

	async function saveEdit() {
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
			actionError = '';
			gpxData = null;
			pauses = [];
			weather = null;
			analysis = null;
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

<div class="mx-auto w-full max-w-7xl px-4 py-6 md:px-6" aria-busy={loading || recomputing}>
	<div class="mb-6 flex flex-wrap items-center gap-2">
		<button
			onclick={() =>
				// Anonymous visitors only reach public trips; the owner goes back to their list.
				goto(data.isOwner ? resolve('/(authorized)/trips') : resolve('/'))}
			class="btn btn-ghost btn-circle"
			aria-label="Go back"
		>
			<IconBack />
		</button>
		<h1 class="min-w-0 flex-1 truncate text-2xl font-bold md:text-3xl">{tripName}</h1>

		<div class="flex w-full flex-wrap items-center gap-2 xl:w-auto">
			{#if tripPublic}
				<button onclick={copyShareLink} class="btn btn-outline btn-sm md:btn-md">
					<IconShare />
					{copied ? 'Link copied' : copyFailed ? 'Copy failed' : 'Share'}
				</button>
			{/if}

			<a
				href={resolve('/(authorized)/trips/[id]/gpx', { id: data.trip.id })}
				download
				class="btn btn-outline btn-sm md:btn-md"
			>
				<IconDownload />
				GPX
			</a>

			{#if data.isOwner}
				<button
					onclick={duplicateTrip}
					disabled={duplicating}
					class="btn btn-outline btn-sm md:btn-md"
				>
					<IconCopy />
					{duplicating ? 'Copying…' : 'Duplicate'}
				</button>

				<button bind:this={editButton} onclick={openEdit} class="btn btn-primary btn-sm md:btn-md">
					<IconEdit />
					Edit
				</button>

				<button
					onclick={deleteTrip}
					disabled={deleting}
					class="btn btn-outline btn-error btn-sm md:btn-md"
				>
					<IconDelete />
					{deleting ? 'Deleting…' : 'Delete'}
				</button>
			{/if}
		</div>
	</div>

	{#if errorMessage}
		<div class="alert alert-error mb-4" role="alert">
			<span class="text-sm">{errorMessage}</span>
			<button class="btn btn-sm" onclick={retryLoad}>Retry</button>
		</div>
	{/if}

	{#if actionError}
		<div class="alert alert-error mb-4" role="alert">
			<span class="text-sm">{actionError}</span>
			<button class="btn btn-ghost btn-sm" onclick={() => (actionError = '')}>Dismiss</button>
		</div>
	{/if}

	{#if recomputing}
		<progress class="progress progress-primary mb-4 w-full" aria-label="Updating analysis"
		></progress>
	{/if}

	<!-- Announced to screen readers when loading starts or the analysis changes. -->
	<div class="sr-only" role="status" aria-live="polite">
		{#if loading}
			Loading trip…
		{:else if recomputing}
			Updating analysis…
		{:else if analysis}
			{formatAnalysisAnnouncement(analysis)}
		{/if}
	</div>

	{#if editing}
		<div class="card bg-base-100 border-base-300 mb-4 max-w-xl border">
			<form
				class="card-body gap-3 p-4"
				onsubmit={(e) => {
					e.preventDefault();
					saveEdit();
				}}
			>
				<h2 class="card-title text-base md:text-lg">Edit Trip</h2>

				{#if editError}
					<div class="alert alert-error text-sm" role="alert">{editError}</div>
				{/if}

				<div>
					<label class="label" for="edit-name">Trip name</label>
					<input
						id="edit-name"
						bind:this={editNameInput}
						type="text"
						maxlength="120"
						bind:value={editName}
						class="input input-bordered input-sm w-full"
					/>
				</div>

				<div class="grid grid-cols-2 gap-2">
					<div>
						<label class="label" for="edit-date">Start date</label>
						<input
							id="edit-date"
							type="date"
							bind:value={editDate}
							class="input input-bordered input-sm"
						/>
					</div>
					<div>
						<label class="label" for="edit-time">Start time</label>
						<input
							id="edit-time"
							type="time"
							bind:value={editTime}
							class="input input-bordered input-sm"
						/>
					</div>
				</div>

				<label class="label cursor-pointer justify-start gap-2 py-1">
					<input type="checkbox" bind:checked={editPublic} class="checkbox checkbox-sm" />
					<span class="label-text text-sm">Make trip public (shareable link)</span>
				</label>

				<div class="flex gap-2">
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
			</form>
		</div>
	{/if}

	{#if loading}
		<div class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_400px] xl:grid-cols-[minmax(0,1fr)_440px]">
			<div class="skeleton h-96 w-full"></div>
			<div class="space-y-4">
				<div class="skeleton h-32 w-full"></div>
				<div class="skeleton h-28 w-full"></div>
				<div class="skeleton h-40 w-full"></div>
			</div>
		</div>
	{:else if gpxData}
		<div
			class="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_400px] xl:grid-cols-[minmax(0,1fr)_440px]"
		>
			<div class="space-y-4">
				<div class="card bg-base-100 border-base-300 border">
					<div class="card-body p-4">
						<h2 class="card-title text-base md:text-lg">Route Map</h2>
						<div class="h-[300px] md:h-[400px]">
							{#if TripMap}
								<TripMap
									points={gpxData.points}
									cumulativeKm={gpxData.cumulativeKm}
									bounds={gpxData.bounds}
									{pauses}
									allowPauseAdd={false}
								/>
							{:else if mapFailed}
								<div class="bg-base-200 flex h-full items-center justify-center rounded-lg">
									<p class="text-sm opacity-70">The map could not be loaded.</p>
								</div>
							{:else}
								<div class="skeleton h-full w-full"></div>
							{/if}
						</div>
					</div>
				</div>

				<ElevationProfile
					points={gpxData.points}
					cumulativeKm={gpxData.cumulativeKm}
					elevation={gpxData.elevation}
				/>
			</div>

			<div class="space-y-4">
				<div class="card bg-base-100 border-base-300 border">
					<div class="card-body p-4">
						<h2 class="card-title text-base md:text-lg">Trip Info</h2>
						<dl class="grid grid-cols-2 gap-2 text-sm">
							<div>
								<dt class="font-semibold">Start</dt>
								<dd>{formatTime(tripStartDateTime)} · {formatDate(tripStartDateTime)}</dd>
							</div>
							{#if analysis}
								<div>
									<dt class="font-semibold">Arrival</dt>
									<dd>{formatTime(analysis.plan.arrival)}</dd>
								</div>
							{/if}
							<div>
								<dt class="font-semibold">Distance</dt>
								<dd>{gpxData.totalDistanceKm.toFixed(1)} km</dd>
							</div>
							<div>
								<dt class="font-semibold">Pauses</dt>
								<dd>{pauses.length}</dd>
							</div>
							<div>
								<dt class="font-semibold">Visibility</dt>
								<dd>{tripPublic ? 'Public' : 'Private'}</dd>
							</div>
						</dl>
					</div>
				</div>

				{#if analysis}
					<RideSummary
						plan={analysis.plan}
						sunTimes={weather?.sun ?? null}
						gradeAdjusted={analysis.gradeAdjusted}
					/>
					<RideAlerts
						alerts={analysis.alerts}
						rainWindows={analysis.rainWindows}
						hasForecast={analysis.windowWeather.length > 0}
					/>
					<RouteConditions conditions={analysis.conditions} wind={analysis.wind} />
					<PauseList {pauses} />
				{/if}

				{#if weather?.sun && analysis}
					<SunChart
						sunTimes={weather.sun}
						tripStart={tripStartDateTime}
						tripEnd={analysis.plan.arrival}
					/>
				{/if}

				{#if clothingRecs.length > 0}
					<ClothingRecommendations recommendations={clothingRecs} />
				{/if}

				{#if analysis}
					<TripTimeline segments={analysis.plan.segments} {pauses} tripStart={tripStartDateTime} />
				{/if}

				{#if weather && weather.weather.length > 0}
					<WeatherForecast weatherData={weather.weather} />
				{/if}
			</div>
		</div>
	{/if}
</div>
