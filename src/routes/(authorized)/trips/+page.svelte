<script lang="ts">
	import { parseGPX, type ParsedGPX } from '#lib/domain/gpx';
	import { pointAtDistance } from '#lib/domain/geo';
	import { createSpeedFactor } from '#lib/domain/pacing';
	import {
		DEFAULT_AVERAGE_SPEED_KMH,
		dateInputValue,
		planTrip,
		timeInputValue,
		type Pause
	} from '#lib/domain/trip';
	import {
		analyzeTrip,
		compareDepartures,
		formatAnalysisAnnouncement,
		type TripAnalysis
	} from '#lib/domain/analysis';
	import { fetchRouteWeather, type RouteWeather } from '#lib/domain/weather';
	import { getClothingRecommendations } from '#lib/utils/clothing';
	import { followActionRedirect } from '#lib/utils/actions';

	import TripUploadForm from '#lib/components/TripUploadForm.svelte';
	import TripMap from '#lib/components/TripMap.svelte';
	import TripOverview from '#lib/components/TripOverview.svelte';
	import IconMap from '~icons/fluent/map-20-regular';
	import IconUpload from '~icons/fluent/arrow-upload-20-regular';
	import IconShare from '~icons/fluent/share-20-regular';
	import ElevationProfile from '#lib/components/ElevationProfile.svelte';
	import RideSummary from '#lib/components/RideSummary.svelte';
	import RideAlerts from '#lib/components/RideAlerts.svelte';
	import DepartureComparison from '#lib/components/DepartureComparison.svelte';
	import RouteConditions from '#lib/components/RouteConditions.svelte';
	import SunChart from '#lib/components/SunChart.svelte';
	import PauseList from '#lib/components/PauseList.svelte';
	import ClothingRecommendations from '#lib/components/ClothingRecommendations.svelte';
	import TripTimeline from '#lib/components/TripTimeline.svelte';
	import WeatherForecast from '#lib/components/WeatherForecast.svelte';
	import SavedTripsList from '#lib/components/SavedTripsList.svelte';
	import EmptyState from '#lib/components/EmptyState.svelte';

	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	// Ride settings
	let gpxFile: File | null = $state(null);
	let tripName = $state('');
	let startTime = $state('');
	let startDate = $state('');
	let averageSpeed = $state(DEFAULT_AVERAGE_SPEED_KMH);
	let isPublic = $state(false);

	// Analysis data. Replaced as a whole and sometimes large, so raw state
	// avoids proxying every point, segment and hourly forecast.
	let gpxData: ParsedGPX | null = $state.raw(null);
	let pauses: Pause[] = $state.raw([]);
	let weather: RouteWeather | null = $state.raw(null);
	let analysis: TripAnalysis | null = $state.raw(null);

	// UI state
	let loading = $state(false);
	let saving = $state(false);
	let errorMessage = $state('');
	let errorSource = $state<'upload' | 'analysis' | 'save' | null>(null);
	let newPauseKm = $state(0);
	let showPauses = $state(true);
	let showTrips = $state(false);
	let showClothing = $state(false);
	let showTimeline = $state(false);
	let showWeather = $state(false);

	// Weather is cached per route point and forecast window: editing pauses or
	// speed recomputes the plan locally without another network request.
	// Plain Map on purpose: it is a cache, nothing in the UI reacts to it.
	// eslint-disable-next-line svelte/prefer-svelte-reactivity
	const weatherCache = new Map<string, Promise<RouteWeather>>();
	let analyzedKey = '';
	let latestRun = 0;

	let tripStartDateTime = $derived(
		startDate && startTime ? new Date(`${startDate}T${startTime}`) : null
	);

	let tripEndTime = $derived.by(() => (analysis ? analysis.plan.arrival : null));

	let departures = $derived.by(() => {
		if (!gpxData || !tripStartDateTime || !weather) return [];
		return compareDepartures({
			gpx: gpxData,
			pauses,
			averageSpeedKmh: averageSpeed,
			weather: weather.weather,
			sun: weather.sun,
			from: tripStartDateTime,
			stepMinutes: 30,
			count: 8
		});
	});

	let clothingRecs = $derived.by(() => {
		if (!analysis || !weather || !tripStartDateTime) return [];
		if (analysis.windowWeather.length === 0) return [];
		return getClothingRecommendations(
			analysis.windowWeather,
			weather.sun,
			tripStartDateTime,
			analysis.plan.arrival
		);
	});

	async function handleFileUpload(e: Event) {
		const target = e.target as HTMLInputElement;
		const file = target.files?.[0];
		if (file) await loadFile(file);
		// Reset the input so choosing the same file again fires `change`.
		target.value = '';
	}

	async function loadFile(file: File) {
		errorMessage = '';
		errorSource = null;
		loading = false;
		const run = ++latestRun;

		try {
			const replacing = Boolean(gpxData);
			const parsed = parseGPX(await file.text());
			if (run !== latestRun) return;
			if (parsed.points.length === 0) throw new Error('No track points found in this GPX file');

			gpxFile = file;
			gpxData = parsed;
			pauses = [];
			isPublic = false;
			newPauseKm = Math.round((parsed.totalDistanceKm / 2) * 10) / 10;

			// A new route invalidates the previous analysis and its cached weather.
			weatherCache.clear();
			analyzedKey = '';
			weather = null;
			analysis = null;

			if (!replacing) {
				tripName = file.name.replace(/\.gpx$/i, '');
				const now = new Date();
				// Local date, not UTC: toISOString() would show yesterday east of UTC.
				startDate = now.toLocaleDateString('sv-SE');
				startTime = now.toTimeString().slice(0, 5);
			}
		} catch (err) {
			errorMessage = err instanceof Error ? err.message : 'Could not read the GPX file';
			errorSource = 'upload';
		}
	}

	function resetTrip() {
		latestRun++;
		loading = false;
		gpxFile = null;
		gpxData = null;
		pauses = [];
		weather = null;
		analysis = null;
		analyzedKey = '';
		weatherCache.clear();
		errorMessage = '';
		errorSource = null;
		tripName = '';
		startDate = '';
		startTime = '';
		averageSpeed = DEFAULT_AVERAGE_SPEED_KMH;
		isPublic = false;
		newPauseKm = 0;
	}

	function addPause(lat: number, lon: number, distanceKm: number) {
		if (!gpxData) return;

		const point = pointAtDistance(gpxData.points, gpxData.cumulativeKm, distanceKm) || {
			lat,
			lon
		};
		pauses = [...pauses, { distanceKm, durationMinutes: 15, point }].toSorted(
			(a, b) => a.distanceKm - b.distanceKm
		);
	}

	function addPauseAtDistance(distanceKm: number) {
		if (!gpxData) return;
		const clamped = Math.min(Math.max(distanceKm, 0), gpxData.totalDistanceKm);
		const point = pointAtDistance(gpxData.points, gpxData.cumulativeKm, clamped);
		if (!point) return;
		addPause(point.lat, point.lon, clamped);
	}

	function removePause(index: number) {
		pauses = pauses.filter((_, i) => i !== index);
	}

	function updatePauseDuration(index: number, minutes: number) {
		pauses = pauses.map((p, i) => (i === index ? { ...p, durationMinutes: minutes } : p));
	}

	function selectDeparture(departure: Date) {
		startDate = dateInputValue(departure);
		startTime = timeInputValue(departure);
	}

	function weatherKey(gpx: ParsedGPX, start: Date, end: Date): string {
		const mid = gpx.points[Math.floor(gpx.points.length / 2)];
		return [
			mid.lat.toFixed(2),
			mid.lon.toFixed(2),
			start.toISOString().slice(0, 13),
			end.toISOString().slice(0, 10)
		].join(':');
	}

	function loadWeather(
		key: string,
		lat: number,
		lon: number,
		start: Date,
		end: Date
	): Promise<RouteWeather> {
		const cached = weatherCache.get(key);
		if (cached) return cached;

		const promise = fetchRouteWeather(lat, lon, start, end);
		weatherCache.set(key, promise);
		// A failed request must not stay cached, or retrying would never refetch.
		promise.catch(() => weatherCache.delete(key));
		return promise;
	}

	async function runAnalysis() {
		if (!gpxData || !tripStartDateTime) return;

		const gpx = gpxData;
		const start = tripStartDateTime;
		const currentPauses = pauses.slice();
		const speed = averageSpeed;
		const run = ++latestRun;
		loading = true;
		errorMessage = '';
		errorSource = null;

		try {
			const factor = createSpeedFactor(gpx.points, gpx.cumulativeKm);
			const plan = planTrip(
				gpx.totalDistanceKm,
				start,
				currentPauses,
				speed,
				gpx.points.at(-1),
				factor ? { speedFactorAt: factor } : undefined
			);

			// Fetch the whole day: the departure comparison needs the hours after
			// this ride, and the cache key then ignores pause/speed edits.
			// A local, non-reactive copy used only to widen the request window.
			// eslint-disable-next-line svelte/prefer-svelte-reactivity
			const forecastEnd = new Date(plan.arrival);
			forecastEnd.setHours(23, 59, 59, 999);
			const mid = gpx.points[Math.floor(gpx.points.length / 2)];
			const fetched = await loadWeather(
				weatherKey(gpx, start, forecastEnd),
				mid.lat,
				mid.lon,
				start,
				forecastEnd
			);
			if (run !== latestRun) return; // a newer edit superseded this run

			weather = fetched;
			analysis = analyzeTrip({
				gpx,
				startTime: start,
				pauses: currentPauses,
				averageSpeedKmh: speed,
				weather: fetched.weather,
				sun: fetched.sun
			});
		} catch (err) {
			if (run !== latestRun) return;
			console.error('Error analyzing trip:', err);
			weather = null;
			analysis = null;
			errorMessage = err instanceof Error ? err.message : 'Error analyzing trip';
			errorSource = 'analysis';
		} finally {
			if (run === latestRun) loading = false;
		}
	}

	async function saveTrip() {
		if (!gpxData || !tripStartDateTime || !tripName || !gpxFile) return;

		saving = true;
		errorMessage = '';
		errorSource = null;

		try {
			const formData = new FormData();
			formData.append('name', tripName);
			formData.append('gpxData', await gpxFile.text());
			formData.append('startTime', tripStartDateTime.toISOString());
			formData.append(
				'pauses',
				JSON.stringify(
					pauses.map((p) => ({
						lat: p.point.lat,
						lon: p.point.lon,
						durationMinutes: p.durationMinutes,
						distanceKm: p.distanceKm
					}))
				)
			);
			formData.append('isPublic', isPublic.toString());

			const response = await fetch('?/saveTrip', { method: 'POST', body: formData });

			if (!response.ok) {
				const body = await response.json().catch(() => null);
				throw new Error(body?.data?.error ?? `Save failed (${response.status})`);
			}

			// The action redirects to the saved trip; follow it client-side
			// instead of reloading the whole app.
			await followActionRedirect(response);
		} catch (err) {
			errorMessage = err instanceof Error ? err.message : 'Could not save the trip';
			errorSource = 'save';
		} finally {
			saving = false;
		}
	}

	// Recompute whenever an input changes; pauses are debounced while editing.
	$effect(() => {
		if (!gpxData) return;

		if (!tripStartDateTime) {
			latestRun++;
			loading = false;
			analyzedKey = '';
			analysis = null;
			weather = null;
			return;
		}

		const key = `${tripStartDateTime.toISOString()}_${averageSpeed}_${pauses.length}_${pauses.map((p) => `${p.distanceKm}_${p.durationMinutes}`).join('_')}`;
		if (key === analyzedKey) return;
		analyzedKey = key;

		// Invalidate any in-flight request immediately, before the debounce fires.
		latestRun++;
		loading = true;
		errorMessage = '';
		errorSource = null;

		const timeoutId = setTimeout(runAnalysis, 350);
		return () => clearTimeout(timeoutId);
	});
</script>

<svelte:head>
	<title>Plan a trip | Bike Trip Weather Analyzer</title>
</svelte:head>

<!-- Announce the finished analysis only; a loading text would re-announce on every edit. -->
<div class="sr-only" role="status" aria-live="polite">
	{#if analysis}
		{formatAnalysisAnnouncement(analysis)}
	{/if}
</div>

<div class="page-container space-y-5 py-6 md:py-8" aria-busy={loading || saving}>
	<header>
		<p class="eyebrow">Planner</p>
		<h1 class="mt-1 text-2xl font-bold tracking-tight md:text-3xl">Plan a trip</h1>
		<p class="text-base-content/70 mt-1.5 max-w-2xl text-sm">
			Upload a GPX route, set your start time and check the weather along the way.
		</p>
	</header>

	{#if errorMessage}
		<div class="alert alert-error alert-soft text-sm" role="alert">
			<span class="min-w-0 flex-1">{errorMessage}</span>
			{#if errorSource === 'analysis' && gpxData}
				<button type="button" class="btn btn-sm btn-ghost" onclick={runAnalysis}>Retry</button>
			{:else if errorSource === 'save' && gpxData}
				<button type="button" class="btn btn-sm btn-ghost" onclick={saveTrip}>Retry save</button>
			{/if}
		</div>
	{/if}

	{#if !gpxData}
		<div class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
			<div class="space-y-4">
				<TripUploadForm
					{gpxData}
					bind:tripName
					bind:startDate
					bind:startTime
					bind:averageSpeed
					bind:isPublic
					{saving}
					onSave={saveTrip}
					onFileUpload={handleFileUpload}
					onFileDrop={loadFile}
				/>

				<section class="surface surface-body" aria-labelledby="quick-tips-title">
					<p class="eyebrow">Quick tips</p>
					<h2 id="quick-tips-title" class="section-title mt-1">Before you upload</h2>
					<ul class="text-base-content/70 mt-3 grid gap-3 text-sm sm:grid-cols-3">
						<li class="flex items-start gap-2.5">
							<span class="icon-chip bg-primary/10 text-primary size-7 rounded-lg">
								<IconUpload class="size-4" aria-hidden="true" />
							</span>
							<span>Use a GPX route from any GPS app or route planner.</span>
						</li>
						<li class="flex items-start gap-2.5">
							<span class="icon-chip bg-primary/10 text-primary size-7 rounded-lg">
								<IconMap class="size-4" aria-hidden="true" />
							</span>
							<span>Select the map or enter a distance to add rest stops.</span>
						</li>
						<li class="flex items-start gap-2.5">
							<span class="icon-chip bg-primary/10 text-primary size-7 rounded-lg">
								<IconShare class="size-4" aria-hidden="true" />
							</span>
							<span>Save your plan to revisit it or share a link.</span>
						</li>
					</ul>
				</section>
			</div>

			<aside class="space-y-4" aria-label="Saved trips">
				{#if data.trips.length > 0}
					<SavedTripsList
						trips={data.trips}
						expanded={showTrips}
						onToggle={() => (showTrips = !showTrips)}
					/>
				{:else}
					<EmptyState />
				{/if}
			</aside>
		</div>
	{:else}
		{#if analysis}
			<TripOverview
				distanceKm={gpxData.totalDistanceKm}
				ascentM={gpxData.elevation.gain}
				hasElevation={gpxData.elevation.hasElevation}
				arrival={analysis.plan.arrival}
				alertsCount={analysis.alerts.length}
			/>
		{/if}

		{#if loading}
			<progress class="progress progress-primary w-full" aria-label="Analyzing route"></progress>
		{/if}

		<!-- Map stays pinned on wide screens; all cards below share one DOM/visual order. -->
		<div
			class="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_400px] xl:grid-cols-[minmax(0,1fr)_440px]"
		>
			<section class="surface surface-body lg:sticky lg:top-20">
				<div class="flex flex-wrap items-center gap-3">
					<span class="icon-chip bg-primary/10 text-primary">
						<IconMap class="size-5" aria-hidden="true" />
					</span>
					<h2 class="section-title">Route map</h2>
					<span class="text-base-content/60 ml-auto text-xs">
						Select the map or enter a distance
					</span>
				</div>
				<div class="border-base-300 mt-4 h-[300px] overflow-hidden rounded-xl border md:h-[420px]">
					<TripMap
						points={gpxData.points}
						cumulativeKm={gpxData.cumulativeKm}
						bounds={gpxData.bounds}
						{pauses}
						onPauseAdd={addPause}
					/>
				</div>
				<form
					class="border-base-300 mt-3 flex flex-wrap items-end gap-2 border-t pt-3"
					onsubmit={(e) => {
						e.preventDefault();
						addPauseAtDistance(newPauseKm);
					}}
				>
					<label class="min-w-0 flex-1 text-xs font-medium" for="pause-distance">
						Add pause at distance (km)
						<input
							id="pause-distance"
							type="number"
							min="0"
							max={gpxData.totalDistanceKm}
							step="0.1"
							bind:value={newPauseKm}
							class="input input-sm mt-1 w-full"
						/>
					</label>
					<button type="submit" class="btn btn-outline btn-sm">Add pause</button>
				</form>
			</section>

			<div class="min-w-0 space-y-4">
				<TripUploadForm
					{gpxData}
					bind:tripName
					bind:startDate
					bind:startTime
					bind:averageSpeed
					bind:isPublic
					{saving}
					onSave={saveTrip}
					onFileUpload={handleFileUpload}
					onFileDrop={loadFile}
					onReset={resetTrip}
				/>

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
				{:else if loading}
					<div class="surface surface-body space-y-3" aria-hidden="true">
						<div class="skeleton h-28 w-full"></div>
						<div class="skeleton h-24 w-full"></div>
					</div>
				{:else}
					<div class="surface surface-body">
						<p class="text-base-content/70 text-sm">
							{#if errorSource === 'analysis'}
								The ride plan could not be updated. Use Retry above or adjust the settings.
							{:else if !tripStartDateTime}
								Set a start date and time to see the ride plan and weather.
							{:else}
								The ride plan will appear here once the analysis finishes.
							{/if}
						</p>
					</div>
				{/if}

				<PauseList
					{pauses}
					expanded={showPauses}
					onToggle={() => (showPauses = !showPauses)}
					onRemove={removePause}
					onUpdateDuration={updatePauseDuration}
				/>

				<ElevationProfile
					points={gpxData.points}
					cumulativeKm={gpxData.cumulativeKm}
					elevation={gpxData.elevation}
				/>

				{#if analysis}
					<RouteConditions conditions={analysis.conditions} wind={analysis.wind} />
				{:else if loading}
					<div class="surface surface-body" aria-hidden="true">
						<div class="skeleton h-28 w-full"></div>
					</div>
				{/if}

				{#if weather && weather.weather.length > 0}
					<WeatherForecast
						weatherData={weather.weather}
						expanded={showWeather}
						onToggle={() => (showWeather = !showWeather)}
					/>
				{:else if loading}
					<div class="surface surface-body" aria-hidden="true">
						<div class="skeleton h-24 w-full"></div>
					</div>
				{/if}

				{#if analysis}
					<DepartureComparison
						options={departures}
						selected={tripStartDateTime ?? undefined}
						onSelect={selectDeparture}
					/>
					{#if weather?.sun && tripEndTime && tripStartDateTime}
						<SunChart sunTimes={weather.sun} tripStart={tripStartDateTime} tripEnd={tripEndTime} />
					{/if}
					{#if clothingRecs.length > 0}
						<ClothingRecommendations
							recommendations={clothingRecs}
							expanded={showClothing}
							onToggle={() => (showClothing = !showClothing)}
						/>
					{/if}
					{#if tripStartDateTime}
						<TripTimeline
							segments={analysis.plan.segments}
							{pauses}
							tripStart={tripStartDateTime}
							expanded={showTimeline}
							onToggle={() => (showTimeline = !showTimeline)}
						/>
					{/if}
				{/if}

				{#if data.trips.length > 0}
					<SavedTripsList
						trips={data.trips}
						expanded={showTrips}
						onToggle={() => (showTrips = !showTrips)}
					/>
				{/if}
			</div>
		</div>
	{/if}
</div>
