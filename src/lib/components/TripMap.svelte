<!-- src/lib/components/TripMap.svelte -->
<script module lang="ts">
	import type { Bounds } from '#lib/domain/geo';
	import type { TrackPoint } from '#lib/domain/gpx';
	import type { Pause } from '#lib/domain/trip';

	export interface TripMapProps {
		points: TrackPoint[];
		cumulativeKm: number[];
		pauses: Pause[];
		bounds?: Bounds;
		onPauseAdd?: (lat: number, lon: number, distanceKm: number) => void;
		/** Whether clicking the map adds a pause. Panning and zooming always work. */
		allowPauseAdd?: boolean;
	}
</script>

<script lang="ts">
	// sveaflet's map instance and events are not typed; `any` is confined to this boundary.
	/* eslint-disable @typescript-eslint/no-explicit-any */
	import { Map, TileLayer, Marker, Polyline, DivIcon } from 'sveaflet';
	import { calculateBounds } from '#lib/domain/geo';
	import { simplifyTrack } from '#lib/domain/gpx';

	let {
		points,
		cumulativeKm,
		pauses,
		bounds: providedBounds,
		onPauseAdd,
		allowPauseAdd = true
	}: TripMapProps = $props();

	let mapElement = $state<any>(null);
	const prefersReducedMotion =
		typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
	let mapInstance = $state<any>(null);

	// Use the bounds that came with the parsed GPX when available, and only
	// calculate them from the points as a fallback.
	const routeBounds = $derived(
		providedBounds ?? (points && points.length > 0 ? calculateBounds(points) : null)
	);

	const boundsLatLng = $derived(
		routeBounds
			? ([
					[routeBounds.minLat, routeBounds.minLon],
					[routeBounds.maxLat, routeBounds.maxLon]
				] as [[number, number], [number, number]])
			: null
	);

	const mapCenter = $derived(
		routeBounds
			? ([
					(routeBounds.minLat + routeBounds.maxLat) / 2,
					(routeBounds.minLon + routeBounds.maxLon) / 2
				] as [number, number])
			: ([51.505, -0.09] as [number, number])
	);

	// Route coordinates for the polyline. Simplified, because the map cannot
	// show sub-pixel detail and a 20k-point polyline is slow to render.
	const routeCoordinates = $derived(
		simplifyTrack(points).map((p) => [p.lat, p.lon] as [number, number])
	);

	// Handle map instance when it's ready
	function handleMapReady(e: any) {
		// sveaflet forwards Leaflet events: the map is the event target, and is
		// also exposed as the component's bindable `instance`.
		mapInstance = e?.target ?? mapElement?.instance ?? e?.detail?.map ?? null;
		fitMapBounds();
	}

	// Fit bounds to show entire route
	function fitMapBounds() {
		if (!mapInstance || !routeBounds) return;

		// Leaflet/MapLibre expects [west, south] / [east, north] = [lon, lat].
		const lngLatBounds = [
			[routeBounds.minLon, routeBounds.minLat],
			[routeBounds.maxLon, routeBounds.maxLat]
		];

		try {
			if (typeof mapInstance.fitBounds === 'function') {
				mapInstance.fitBounds(lngLatBounds, { padding: [50, 50] });
			} else if (mapInstance._map && typeof mapInstance._map.fitBounds === 'function') {
				mapInstance._map.fitBounds(lngLatBounds, { padding: [50, 50] });
			}
		} catch (err) {
			console.warn('Error fitting bounds:', err);
		}
	}

	// Refit bounds when points change
	$effect(() => {
		if (boundsLatLng && mapInstance) {
			const timeoutId = setTimeout(fitMapBounds, 100);
			return () => clearTimeout(timeoutId);
		}
	});

	interface MapClickEvent {
		latlng?: { lat: number; lng: number };
		detail?: { latlng?: { lat: number; lng: number } } | { lat: number; lng: number };
	}

	function handleMapClick(e: MapClickEvent) {
		if (!onPauseAdd || !allowPauseAdd || points.length === 0) return;

		// Leaflet passes the event directly; other wrappers nest it in `detail`.
		const detail = e.detail;
		const latlng =
			e.latlng ??
			(detail && 'latlng' in detail
				? detail.latlng
				: (detail as { lat: number; lng: number } | undefined));
		if (!latlng) return;

		const { lat, lng } = latlng;

		// Find the closest recorded point and use its distance along the route.
		let minDist = Infinity;
		let closestIndex = 0;

		for (let i = 0; i < points.length; i++) {
			const dLat = lat - points[i].lat;
			const dLon = lng - points[i].lon;
			const dist = dLat * dLat + dLon * dLon;

			if (dist < minDist) {
				minDist = dist;
				closestIndex = i;
			}
		}

		onPauseAdd(lat, lng, cumulativeKm[closestIndex] ?? 0);
	}
</script>

{#if points && points.length > 0}
	<!-- `isolate` keeps Leaflet's z-indexed panes below the sticky header. -->
	<div
		class="isolate h-full w-full overflow-hidden rounded-lg"
		role="region"
		aria-label="Route map"
	>
		<Map
			bind:this={mapElement}
			options={{
				center: mapCenter,
				zoom: 13,
				zoomAnimation: !prefersReducedMotion,
				fadeAnimation: !prefersReducedMotion
			}}
			onclick={handleMapClick}
			onLoad={handleMapReady}
		>
			<!-- Cycle map tile layer -->
			<TileLayer
				url={'https://{s}.tile-cyclosm.openstreetmap.fr/cyclosm/{z}/{x}/{y}.png'}
				options={{
					attribution:
						'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> | <a href="https://www.cyclosm.org">CyclOSM</a>',
					subdomains: ['a', 'b', 'c'],
					maxZoom: 20
				}}
			/>

			<!-- Route polyline -->
			<Polyline
				latLngs={routeCoordinates}
				options={{
					color: '#5aa9f9',
					weight: 4,
					opacity: 0.8
				}}
			/>

			<!-- Start marker -->
			<Marker latLng={[points[0].lat, points[0].lon]}>
				<DivIcon options={{ className: '', iconSize: [24, 24], iconAnchor: [12, 12] }}>
					<div class="marker-simple marker-start">
						<div class="marker-dot"></div>
						<div class="marker-label">Start</div>
					</div>
				</DivIcon>
			</Marker>

			<!-- End marker -->
			<Marker latLng={[points[points.length - 1].lat, points[points.length - 1].lon]}>
				<DivIcon options={{ className: '', iconSize: [24, 24], iconAnchor: [12, 12] }}>
					<div class="marker-simple marker-end">
						<div class="marker-dot"></div>
						<div class="marker-label">Finish</div>
					</div>
				</DivIcon>
			</Marker>

			<!-- Pause markers -->
			{#each pauses as pause, i (i)}
				<Marker latLng={[pause.point.lat, pause.point.lon]}>
					<DivIcon options={{ className: '', iconSize: [22, 22], iconAnchor: [11, 11] }}>
						<div class="marker-simple marker-pause">
							<div class="marker-dot">{i + 1}</div>
							<div class="marker-label">Pause {i + 1}</div>
						</div>
					</DivIcon>
				</Marker>
			{/each}
		</Map>
	</div>
{:else}
	<div class="bg-base-200 flex h-full min-h-[200px] items-center justify-center rounded-lg">
		<p class="text-base-content/70 text-sm">No route data available</p>
	</div>
{/if}

<style>
	/* Simple marker styling */
	.marker-simple {
		position: relative;
		cursor: pointer;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 4px;
		transition: transform 0.2s;
	}

	.marker-simple:hover {
		transform: scale(1.1);
	}

	.marker-dot {
		width: 24px;
		height: 24px;
		border-radius: 50%;
		border: 3px solid white;
		box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
		display: flex;
		align-items: center;
		justify-content: center;
		font-size: 12px;
		font-weight: bold;
		color: white;
	}

	.marker-label {
		font-size: 10px;
		font-weight: 600;
		background: rgba(14, 20, 28, 0.92);
		color: #f8fafc;
		padding: 2px 6px;
		border-radius: 999px;
		box-shadow: 0 2px 6px rgba(0, 0, 0, 0.35);
		white-space: nowrap;
		display: block;
	}

	.marker-start .marker-dot {
		background: var(--color-start, #10b981);
	}

	.marker-end .marker-dot {
		background: var(--color-finish, #ef4444);
	}

	.marker-pause .marker-dot {
		background: var(--color-pause, #f59e0b);
		color: #141a22;
		width: 22px;
		height: 22px;
		font-size: 11px;
	}
</style>
