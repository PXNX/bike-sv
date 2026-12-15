<script lang="ts">
	import type { ElevationSummary, TrackPoint } from '$lib/domain/gpx';

	interface Props {
		points: TrackPoint[];
		cumulativeKm: number[];
		elevation: ElevationSummary;
	}

	let { points, cumulativeKm, elevation }: Props = $props();

	const WIDTH = 600;
	const HEIGHT = 120;
	const PADDING = 8;

	const totalKm = $derived(cumulativeKm.length > 0 ? cumulativeKm[cumulativeKm.length - 1] : 0);

	const profile = $derived.by(() => {
		if (!elevation.hasElevation || totalKm === 0) return null;

		const range = Math.max(elevation.max - elevation.min, 1);
		const coords: [number, number][] = [];

		for (let i = 0; i < points.length; i++) {
			const ele = points[i].ele;
			if (ele === undefined || Number.isNaN(ele)) continue;

			const x = PADDING + (cumulativeKm[i] / totalKm) * (WIDTH - PADDING * 2);
			const y = HEIGHT - PADDING - ((ele - elevation.min) / range) * (HEIGHT - PADDING * 2);
			coords.push([x, y]);
		}

		return coords.length >= 2 ? coords : null;
	});

	const linePath = $derived(
		profile
			? profile
					.map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`)
					.join(' ')
			: ''
	);

	const areaPath = $derived.by(() => {
		if (!profile || !linePath) return '';
		const first = profile[0];
		const last = profile[profile.length - 1];
		const base = HEIGHT - PADDING;
		return `${linePath} L ${last[0].toFixed(1)} ${base} L ${first[0].toFixed(1)} ${base} Z`;
	});
</script>

<div class="card bg-base-100 border-base-300 border">
	<div class="card-body p-4">
		<div class="flex flex-wrap items-center justify-between gap-2">
			<h2 class="card-title text-base md:text-lg">Elevation</h2>
			{#if elevation.hasElevation}
				<div class="text-xs opacity-70">
					{Math.round(elevation.gain)} m up · {Math.round(elevation.loss)} m down
				</div>
			{/if}
		</div>

		{#if profile}
			<svg
				viewBox="0 0 {WIDTH} {HEIGHT}"
				class="text-primary mt-2 h-28 w-full"
				preserveAspectRatio="none"
				role="img"
				aria-label={`Elevation profile, ${Math.round(elevation.min)} to ${Math.round(elevation.max)} metres over ${totalKm.toFixed(1)} kilometres`}
			>
				<path d={areaPath} fill="currentColor" opacity="0.2" />
				<path d={linePath} fill="none" stroke="currentColor" stroke-width="2" />
			</svg>

			<div class="mt-1 flex justify-between text-xs opacity-60">
				<span>0 km</span>
				<span>{Math.round(elevation.min)}–{Math.round(elevation.max)} m</span>
				<span>{totalKm.toFixed(1)} km</span>
			</div>
		{:else}
			<p class="text-sm opacity-70">No elevation data in this GPX file.</p>
		{/if}
	</div>
</div>
