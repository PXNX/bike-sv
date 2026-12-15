<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { parseGPX, type ParsedGPX } from '$lib/domain/gpx';
	import { pointAtDistance } from '$lib/domain/geo';
	import {
		DEFAULT_AVERAGE_SPEED_KMH,
		planTrip,
		type Pause,
		type TripPlan,
		type TripSegment
	} from '$lib/domain/trip';
	import {
		buildRouteConditions,
		fetchRouteWeather,
		type RouteCondition,
		type SunTimes,
		type WeatherData
	} from '$lib/domain/weather';
	import { getClothingRecommendations, type ClothingRecommendation } from '$lib/utils/clothing';

	import TripUploadForm from '$lib/components/TripUploadForm.svelte';
	import TripMap from '$lib/components/TripMap.svelte';
	import ElevationProfile from '$lib/components/ElevationProfile.svelte';
	import RideSummary from '$lib/components/RideSummary.svelte';
	import RouteConditions from '$lib/components/RouteConditions.svelte';
	import SunChart from '$lib/components/SunChart.svelte';
	import PauseList from '$lib/components/PauseList.svelte';
	import ClothingRecommendations from '$lib/components/ClothingRecommendations.svelte';
	import TripTimeline from '$lib/components/TripTimeline.svelte';
	import WeatherForecast from '$lib/components/WeatherForecast.svelte';
	import SavedTripsList from '$lib/components/SavedTripsList.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';

	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	// Form state
	let gpxFile: File | null = $state(null);
	let tripName = $state('');
	let startTime = $state('');
	let startDate = $state('');
	let isPublic = $state(false);

	// Trip data
	let gpxData: ParsedGPX | null = $state(null);
	let pauses: Pause[] = $state([]);
	let tripPlan: TripPlan | null = $state(null);
	let segments: TripSegment[] = $state([]);
	let weatherData: WeatherData[] = $state([]);
	let sunTimes: SunTimes | null = $state(null);
	let routeConditions: RouteCondition[] = $state([]);
	let clothingRecs: ClothingRecommendation[] = $state([]);

	// UI state
	let loading = $state(false);
	let saving = $state(false);
	let showPauses = $state(true);
	let showTrips = $state(false);
	let showClothing = $state(true);
	let showTimeline = $state(false);
	let showWeather = $state(false);
	let errorMessage = $state('');

	// Track when we last analyzed to prevent duplicate calls
	let lastAnalyzedKey = $state<string | null>(null);

	// Derived state
	let tripStartDateTime = $derived(
		startDate && startTime ? new Date(`${startDate}T${startTime}`) : null
	);

	async function handleFileUpload(e: Event) {
		const target = e.target as HTMLInputElement;
		const file = target.files?.[0];
		if (!file) return;

		gpxFile = file;
		const text = await file.text();
		gpxData = parseGPX(text);

		tripName = file.name.replace('.gpx', '');
		const now = new Date();
		startDate = now.toISOString().split('T')[0];
		startTime = now.toTimeString().slice(0, 5);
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

	async function analyzeTrip() {
		if (!gpxData || !tripStartDateTime) return;

		loading = true;
		errorMessage = '';

		try {
			const plan = planTrip(
				gpxData.totalDistanceKm,
				tripStartDateTime,
				pauses,
				DEFAULT_AVERAGE_SPEED_KMH,
				gpxData.points[gpxData.points.length - 1]
			);

			tripPlan = plan;
			segments = plan.segments;

			const midPoint = gpxData.points[Math.floor(gpxData.points.length / 2)];
			const { weather, sun } = await fetchRouteWeather(
				midPoint.lat,
				midPoint.lon,
				tripStartDateTime,
				plan.arrival
			);

			weatherData = weather;
			sunTimes = sun;
			routeConditions = buildRouteConditions({
				points: gpxData.points,
				cumulativeKm: gpxData.cumulativeKm,
				startTime: tripStartDateTime,
				pauses,
				weather,
				averageSpeedKmh: DEFAULT_AVERAGE_SPEED_KMH
			});

			clothingRecs =
				sun && weather.length > 0
					? getClothingRecommendations(weather, sun, tripStartDateTime, plan.arrival)
					: [];
		} catch (err) {
			console.error('Error analyzing trip:', err);
			errorMessage = err instanceof Error ? err.message : 'Error analyzing trip';
		} finally {
			loading = false;
		}
	}

	async function saveTrip() {
		if (!gpxData || !tripStartDateTime || !tripName) return;

		saving = true;

		const formData = new FormData();
		formData.append('name', tripName);
		formData.append('gpxData', await gpxFile!.text());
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

		const response = await fetch('?/saveTrip', {
			method: 'POST',
			body: formData
		});

		if (response.redirected) {
			window.location.href = response.url;
		}

		saving = false;
	}

	// Trigger analysis whenever the inputs change (debounced while editing pauses).
	$effect(() => {
		if (!gpxData || !tripStartDateTime || loading) return;

		const analysisKey = `${tripStartDateTime.toISOString()}_${pauses.length}_${pauses.map((p) => `${p.distanceKm}_${p.durationMinutes}`).join('_')}`;

		if (analysisKey === lastAnalyzedKey) return;
		lastAnalyzedKey = analysisKey;

		if (pauses.length > 0 && segments.length > 0) {
			const timeoutId = setTimeout(analyzeTrip, 500);
			return () => clearTimeout(timeoutId);
		}

		analyzeTrip();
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

	<div class="space-y-4">
		<TripUploadForm
			{gpxData}
			{tripName}
			{startDate}
			{startTime}
			{isPublic}
			{saving}
			onNameChange={(name) => (tripName = name)}
			onDateChange={(date) => (startDate = date)}
			onTimeChange={(time) => (startTime = time)}
			onPublicChange={(pub) => (isPublic = pub)}
			onSave={saveTrip}
			onFileUpload={handleFileUpload}
		/>

		{#if !gpxData}
			<SavedTripsList
				trips={data.trips}
				expanded={showTrips}
				onToggle={() => (showTrips = !showTrips)}
				onTripClick={(id) => goto(resolve('/(authorized)/trips/[id]', { id }))}
			/>

			{#if data.trips.length === 0}
				<EmptyState />
			{/if}
		{:else}
			<!-- Map Card -->
			<div class="card bg-base-100 border-base-300 border">
				<div class="card-body p-4">
					<h2 class="card-title mb-2 text-base md:text-lg">Route Map</h2>
					<p class="mb-2 text-xs opacity-70">Tap map to add pauses</p>
					<div class="h-[300px] md:h-[400px]">
						<TripMap
							points={gpxData.points}
							cumulativeKm={gpxData.cumulativeKm}
							{pauses}
							onPauseAdd={addPause}
						/>
					</div>
				</div>
			</div>

			{#if loading}
				<div class="card bg-base-100 border-base-300 border">
					<div class="card-body p-8 text-center">
						<div class="loading loading-spinner loading-lg mx-auto"></div>
						<p class="mt-4 text-sm opacity-70">Analyzing trip and fetching weather data...</p>
					</div>
				</div>
			{/if}

			{#if errorMessage}
				<div class="alert alert-error">
					<span>{errorMessage}</span>
				</div>
			{/if}

			<ElevationProfile
				points={gpxData.points}
				cumulativeKm={gpxData.cumulativeKm}
				elevation={gpxData.elevation}
			/>

			{#if tripPlan}
				<RideSummary plan={tripPlan} {sunTimes} />
			{/if}

			<RouteConditions conditions={routeConditions} />

			<PauseList
				{pauses}
				expanded={showPauses}
				onToggle={() => (showPauses = !showPauses)}
				onRemove={removePause}
				onUpdateDuration={updatePauseDuration}
			/>

			{#if sunTimes && tripStartDateTime && tripPlan}
				<div class="card bg-base-100 border-base-300 border">
					<div class="card-body p-4">
						<SunChart {sunTimes} tripStart={tripStartDateTime} tripEnd={tripPlan.arrival} />
					</div>
				</div>
			{:else}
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
			{:else}
				<div class="card bg-base-100 border-base-300 border">
					<div class="card-body p-4">
						<p class="text-sm opacity-70">Clothing recommendations will appear after analysis</p>
					</div>
				</div>
			{/if}

			{#if segments.length > 0}
				<TripTimeline
					{segments}
					{pauses}
					tripStart={tripStartDateTime!}
					expanded={showTimeline}
					onToggle={() => (showTimeline = !showTimeline)}
				/>
			{:else}
				<div class="card bg-base-100 border-base-300 border">
					<div class="card-body p-4">
						<p class="text-sm opacity-70">Timeline will appear after analysis completes</p>
					</div>
				</div>
			{/if}

			{#if weatherData.length > 0}
				<WeatherForecast
					{weatherData}
					expanded={showWeather}
					onToggle={() => (showWeather = !showWeather)}
				/>
			{:else}
				<div class="card bg-base-100 border-base-300 border">
					<div class="card-body p-4">
						<p class="text-sm opacity-70">Weather forecast will appear after analysis</p>
					</div>
				</div>
			{/if}
		{/if}
	</div>
</div>
