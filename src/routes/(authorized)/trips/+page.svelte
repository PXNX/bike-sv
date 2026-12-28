<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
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
	let showPauses = $state(true);
	let showTrips = $state(true);
	let showClothing = $state(true);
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

	// The same grade-adjusted speed model for the local plan, the departure
	// comparison and the analysis, so their ETAs agree.
	function speedFactorFor(parsed: ParsedGPX | null) {
		return parsed ? createSpeedFactor(parsed.points, parsed.cumulativeKm) : undefined;
	}
	let speedFactorAt = $derived(speedFactorFor(gpxData));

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
		if (!file) return;

		errorMessage = '';

		try {
			const parsed = parseGPX(await file.text());
			if (parsed.points.length === 0) throw new Error('No track points found in this GPX file');

			gpxFile = file;
			gpxData = parsed;

			// A new route invalidates the previous analysis and its cached weather.
			weatherCache.clear();
			analyzedKey = '';
			weather = null;
			analysis = null;

			tripName = file.name.replace('.gpx', '');
			const now = new Date();
			// Local date, not UTC: toISOString() would show yesterday east of UTC.
			startDate = now.toLocaleDateString('sv-SE');
			startTime = now.toTimeString().slice(0, 5);
		} catch (err) {
			errorMessage = err instanceof Error ? err.message : 'Could not read the GPX file';
		} finally {
			// Reset the input so choosing the same file again fires `change`.
			target.value = '';
		}
	}

	function resetTrip() {
		gpxFile = null;
		gpxData = null;
		pauses = [];
		weather = null;
		analysis = null;
		analyzedKey = '';
		weatherCache.clear();
		errorMessage = '';
	}

	function addPause(lat: number, lon: number, distanceKm: number) {
		if (!gpxData) return;

		const point = pointAtDistance(gpxData.points, gpxData.cumulativeKm, distanceKm) || {
			lat,
			lon
		};
		pauses = [...pauses, { distanceKm, durationMinutes: 15, point }];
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

	function weatherKey(end: Date): string {
		if (!gpxData || !tripStartDateTime) return '';
		const mid = gpxData.points[Math.floor(gpxData.points.length / 2)];
		return [
			mid.lat.toFixed(2),
			mid.lon.toFixed(2),
			tripStartDateTime.toISOString().slice(0, 10),
			end.toISOString().slice(0, 10)
		].join(':');
	}

	function loadWeather(key: string, start: Date, end: Date): Promise<RouteWeather> {
		const cached = weatherCache.get(key);
		if (cached) return cached;

		const mid = gpxData!.points[Math.floor(gpxData!.points.length / 2)];
		const promise = fetchRouteWeather(mid.lat, mid.lon, start, end);
		weatherCache.set(key, promise);
		// A failed request must not stay cached, or retrying would never refetch.
		promise.catch(() => weatherCache.delete(key));
		return promise;
	}

	async function runAnalysis() {
		if (!gpxData || !tripStartDateTime) return;

		const run = ++latestRun;
		loading = true;
		errorMessage = '';

		try {
			const plan = planTrip(
				gpxData.totalDistanceKm,
				tripStartDateTime,
				pauses,
				averageSpeed,
				gpxData.points.at(-1),
				speedFactorAt ? { speedFactorAt } : undefined
			);

			// Fetch the whole day: the departure comparison needs the hours after
			// this ride, and the cache key then ignores pause/speed edits.
			// A local, non-reactive copy used only to widen the request window.
			// eslint-disable-next-line svelte/prefer-svelte-reactivity
			const forecastEnd = new Date(plan.arrival);
			forecastEnd.setHours(23, 59, 59, 999);
			const fetched = await loadWeather(weatherKey(forecastEnd), tripStartDateTime, forecastEnd);
			if (run !== latestRun) return; // a newer edit superseded this run

			weather = fetched;
			analysis = analyzeTrip({
				gpx: gpxData,
				startTime: tripStartDateTime,
				pauses,
				averageSpeedKmh: averageSpeed,
				weather: fetched.weather,
				sun: fetched.sun
			});
		} catch (err) {
			if (run !== latestRun) return;
			console.error('Error analyzing trip:', err);
			errorMessage = err instanceof Error ? err.message : 'Error analyzing trip';
		} finally {
			if (run === latestRun) loading = false;
		}
	}

	async function saveTrip() {
		if (!gpxData || !tripStartDateTime || !tripName || !gpxFile) return;

		saving = true;
		errorMessage = '';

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
		} finally {
			saving = false;
		}
	}

	// Recompute whenever an input changes; pauses are debounced while editing.
	$effect(() => {
		if (!gpxData || !tripStartDateTime) return;

		const key = `${tripStartDateTime.toISOString()}_${averageSpeed}_${pauses.length}_${pauses.map((p) => `${p.distanceKm}_${p.durationMinutes}`).join('_')}`;
		if (key === analyzedKey) return;
		analyzedKey = key;

		const timeoutId = setTimeout(runAnalysis, 350);
		return () => clearTimeout(timeoutId);
	});
</script>

<svelte:head>
	<title>Plan a trip | Bike Trip Weather Analyzer</title>
</svelte:head>

<div class="mx-auto w-full max-w-7xl px-4 py-6 md:px-6">
	<div class="mb-6 md:mb-8">
		<h1 class="text-2xl font-bold md:text-3xl">Plan a Trip</h1>
		<p class="mt-1 text-sm opacity-70">
			Upload a GPX route, set your start time and check the weather along the way.
		</p>
	</div>

	{#if !gpxData}
		<div class="mx-auto w-full max-w-3xl space-y-4">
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
			/>

			<SavedTripsList
				trips={data.trips}
				expanded={showTrips}
				onToggle={() => (showTrips = !showTrips)}
				onTripClick={(id) => goto(resolve('/(authorized)/trips/[id]', { id }))}
			/>

			{#if data.trips.length === 0}
				<EmptyState />
			{/if}
		</div>
	{:else}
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
			onReset={resetTrip}
		/>

		{#if loading}
			<progress class="progress progress-primary mt-4 w-full" aria-label="Analyzing route"
			></progress>
		{/if}

		<!-- Announce the finished analysis only; a loading text would re-announce on every edit. -->
		<div class="sr-only" role="status" aria-live="polite">
			{#if analysis}
				{formatAnalysisAnnouncement(analysis)}
			{/if}
		</div>

		{#if errorMessage}
			<div class="alert alert-error mt-4" role="alert">
				<span class="text-sm">{errorMessage}</span>
				<button class="btn btn-sm" onclick={runAnalysis}>Retry</button>
			</div>
		{/if}

		<div
			class="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_400px] xl:grid-cols-[minmax(0,1fr)_440px]"
		>
			<!-- Route column -->
			<div class="space-y-4">
				<div class="card bg-base-100 border-base-300 border">
					<div class="card-body p-4">
						<h2 class="card-title mb-2 text-base md:text-lg">Route Map</h2>
						<p class="mb-2 text-xs opacity-70">Tap map to add pauses</p>
						<div class="h-[300px] md:h-[400px]">
							<TripMap
								points={gpxData.points}
								cumulativeKm={gpxData.cumulativeKm}
								bounds={gpxData.bounds}
								{pauses}
								onPauseAdd={addPause}
							/>
						</div>
					</div>
				</div>

				<ElevationProfile
					points={gpxData.points}
					cumulativeKm={gpxData.cumulativeKm}
					elevation={gpxData.elevation}
				/>
			</div>

			<!-- Analysis column -->
			<div class="space-y-4">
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
					<DepartureComparison options={departures} onSelect={selectDeparture} />
				{:else if loading}
					<div class="skeleton h-32 w-full"></div>
					<div class="skeleton h-28 w-full"></div>
				{:else}
					<div class="card bg-base-100 border-base-300 border">
						<div class="card-body p-4">
							<p class="text-sm opacity-70">
								Set a start date and time to see the ride plan and weather.
							</p>
						</div>
					</div>
				{/if}

				{#if analysis}
					<RouteConditions conditions={analysis.conditions} wind={analysis.wind} />
				{:else if loading}
					<div class="skeleton h-28 w-full"></div>
				{/if}

				<PauseList
					{pauses}
					expanded={showPauses}
					onToggle={() => (showPauses = !showPauses)}
					onRemove={removePause}
					onUpdateDuration={updatePauseDuration}
				/>

				{#if weather?.sun && tripEndTime && tripStartDateTime}
					<SunChart sunTimes={weather.sun} tripStart={tripStartDateTime} tripEnd={tripEndTime} />
				{:else if !loading}
					<div class="card bg-base-100 border-base-300 border">
						<div class="card-body p-4">
							<p class="text-sm opacity-70">Sun chart will appear after analysis completes</p>
						</div>
					</div>
				{/if}

				{#if clothingRecs.length > 0}
					<ClothingRecommendations
						recommendations={clothingRecs}
						expanded={showClothing}
						onToggle={() => (showClothing = !showClothing)}
					/>
				{:else if !loading}
					<div class="card bg-base-100 border-base-300 border">
						<div class="card-body p-4">
							<p class="text-sm opacity-70">Clothing recommendations will appear after analysis</p>
						</div>
					</div>
				{/if}

				{#if analysis && tripStartDateTime}
					<TripTimeline
						segments={analysis.plan.segments}
						{pauses}
						tripStart={tripStartDateTime}
						expanded={showTimeline}
						onToggle={() => (showTimeline = !showTimeline)}
					/>
				{/if}

				{#if weather && weather.weather.length > 0}
					<WeatherForecast
						weatherData={weather.weather}
						expanded={showWeather}
						onToggle={() => (showWeather = !showWeather)}
					/>
				{/if}
			</div>
		</div>
	{/if}
</div>
