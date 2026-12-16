<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { parseGPX, type ParsedGPX } from '$lib/domain/gpx';
	import {
		DEFAULT_AVERAGE_SPEED_KMH,
		formatDate,
		formatTime,
		planTrip,
		type Pause
	} from '$lib/domain/trip';
	import { analyzeTrip, type TripAnalysis } from '$lib/domain/analysis';
	import { fetchRouteWeather, type RouteWeather } from '$lib/domain/weather';
	import { getClothingRecommendations } from '$lib/utils/clothing';
	import TripMap from '$lib/components/TripMap.svelte';
	import ElevationProfile from '$lib/components/ElevationProfile.svelte';
	import RideSummary from '$lib/components/RideSummary.svelte';
	import RouteConditions from '$lib/components/RouteConditions.svelte';
	import SunChart from '$lib/components/SunChart.svelte';
	import TripTimeline from '$lib/components/TripTimeline.svelte';
	import ClothingRecommendations from '$lib/components/ClothingRecommendations.svelte';
	import WeatherForecast from '$lib/components/WeatherForecast.svelte';
	import IconShare from '~icons/fluent/share-20-regular';
	import IconDelete from '~icons/fluent/delete-20-regular';
	import IconBack from '~icons/fluent/arrow-left-20-regular';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	let gpxData: ParsedGPX | null = $state.raw(null);
	let pauses: Pause[] = $state.raw([]);
	let weather: RouteWeather | null = $state.raw(null);
	let analysis: TripAnalysis | null = $state.raw(null);
	let loading = $state(false);
	let copied = $state(false);

	let tripStartDateTime = $derived(new Date(data.trip.startTime));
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

	async function loadTripData() {
		loading = true;

		try {
			const parsed = parseGPX(data.trip.gpxData);
			gpxData = parsed;

			pauses = data.pauses.map((p) => ({
				distanceKm: p.distanceKm,
				durationMinutes: p.durationMinutes,
				point: { lat: p.lat, lon: p.lon }
			}));

			const midpoint = parsed.points[Math.floor(parsed.points.length / 2)];
			const plan = planTrip(
				parsed.totalDistanceKm,
				tripStartDateTime,
				pauses,
				DEFAULT_AVERAGE_SPEED_KMH,
				parsed.points.at(-1)
			);

			weather = await fetchRouteWeather(
				midpoint.lat,
				midpoint.lon,
				tripStartDateTime,
				plan.arrival
			);

			analysis = analyzeTrip({
				gpx: parsed,
				startTime: tripStartDateTime,
				pauses,
				averageSpeedKmh: DEFAULT_AVERAGE_SPEED_KMH,
				weather: weather.weather,
				sun: weather.sun
			});
		} catch (err) {
			console.error('Error loading trip:', err);
		} finally {
			loading = false;
		}
	}

	async function deleteTrip() {
		if (!confirm('Are you sure you want to delete this trip?')) return;

		const formData = new FormData();
		formData.append('tripId', data.trip.id);

		await fetch('/trips?/deleteTrip', { method: 'POST', body: formData });

		goto(resolve('/(authorized)/trips'));
	}

	function copyShareLink() {
		navigator.clipboard.writeText(shareUrl);
		copied = true;
		setTimeout(() => (copied = false), 2000);
	}

	onMount(() => {
		loadTripData();
	});
</script>

<svelte:head>
	<title>{data.trip.name} - Bike Trip</title>
</svelte:head>

<div class="mx-auto w-full max-w-7xl px-4 py-6 md:px-6">
	<div class="mb-6 flex items-center gap-3">
		<button
			onclick={() => goto(resolve('/(authorized)/trips'))}
			class="btn btn-ghost btn-circle"
			aria-label="Back to trips"
		>
			<IconBack />
		</button>
		<h1 class="flex-1 truncate text-2xl font-bold md:text-3xl">{data.trip.name}</h1>

		{#if data.trip.isPublic === 1}
			<button onclick={copyShareLink} class="btn btn-outline btn-sm md:btn-md">
				<IconShare />
				{copied ? 'Link copied' : 'Share'}
			</button>
		{/if}

		{#if data.isOwner}
			<button onclick={deleteTrip} class="btn btn-outline btn-error btn-sm md:btn-md">
				<IconDelete />
				Delete
			</button>
		{/if}
	</div>

	{#if loading}
		<div class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_400px]">
			<div class="skeleton h-96 w-full"></div>
			<div class="space-y-4">
				<div class="skeleton h-32 w-full"></div>
				<div class="skeleton h-28 w-full"></div>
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
							<TripMap
								points={gpxData.points}
								cumulativeKm={gpxData.cumulativeKm}
								{pauses}
								interactive={false}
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
								<dd>{data.trip.isPublic === 1 ? 'Public' : 'Private'}</dd>
							</div>
						</dl>
					</div>
				</div>

				{#if analysis}
					<RideSummary plan={analysis.plan} sunTimes={weather?.sun ?? null} />
					<RouteConditions conditions={analysis.conditions} />
				{/if}

				{#if weather?.sun && analysis}
					<div class="card bg-base-100 border-base-300 border">
						<div class="card-body p-4">
							<SunChart
								sunTimes={weather.sun}
								tripStart={tripStartDateTime}
								tripEnd={analysis.plan.arrival}
							/>
						</div>
					</div>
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
