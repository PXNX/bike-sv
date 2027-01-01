<script lang="ts">
	import IconMap from '~icons/fluent/map-20-regular';
	import type { ElevationSummary, TrackPoint } from '#lib/domain/gpx';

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
		const innerWidth = WIDTH - PADDING * 2;
		const bucketWidth = innerWidth / WIDTH;

		// One pixel column per bucket, keeping at most the lowest and highest
		// elevation in it. That preserves peaks and valleys while turning 20k
		// points into at most ~1200 path points.
		const lowY = new Float64Array(WIDTH).fill(Infinity);
		const highY = new Float64Array(WIDTH).fill(-Infinity);
		const lowIndex = new Int32Array(WIDTH).fill(-1);
		const highIndex = new Int32Array(WIDTH).fill(-1);

		for (let i = 0; i < points.length; i++) {
			const ele = points[i].ele;
			if (ele === undefined || Number.isNaN(ele)) continue;

			const x = PADDING + (cumulativeKm[i] / totalKm) * innerWidth;
			const y = HEIGHT - PADDING - ((ele - elevation.min) / range) * (HEIGHT - PADDING * 2);
			const bucket = Math.min(WIDTH - 1, Math.max(0, Math.floor((x - PADDING) / bucketWidth)));

			if (y < lowY[bucket]) {
				lowY[bucket] = y;
				lowIndex[bucket] = i;
			}
			if (y > highY[bucket]) {
				highY[bucket] = y;
				highIndex[bucket] = i;
			}
		}

		const xAt = (index: number) => PADDING + (cumulativeKm[index] / totalKm) * innerWidth;
		const coords: [number, number][] = [];

		for (let bucket = 0; bucket < WIDTH; bucket++) {
			const low = lowIndex[bucket];
			const high = highIndex[bucket];
			if (low === -1) continue;

			// Emit in original x order so the path stays monotonic in x.
			if (low === high) {
				coords.push([xAt(low), lowY[bucket]]);
			} else if (low < high) {
				coords.push([xAt(low), lowY[bucket]], [xAt(high), highY[bucket]]);
			} else {
				coords.push([xAt(high), highY[bucket]], [xAt(low), lowY[bucket]]);
			}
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

<div class="surface surface-body">
	<div class="flex flex-wrap items-center gap-2">
		<span class="icon-chip bg-primary/10 text-primary">
			<IconMap class="size-5" aria-hidden="true" />
		</span>
		<h2 class="section-title">Elevation</h2>
		{#if elevation.hasElevation}
			<div class="text-base-content/70 ml-auto text-xs tabular-nums">
				{Math.round(elevation.gain)} m up · {Math.round(elevation.loss)} m down
			</div>
		{/if}
	</div>

	{#if profile}
		<svg
			viewBox="0 0 {WIDTH} {HEIGHT}"
			class="text-primary mt-3 h-28 w-full"
			preserveAspectRatio="none"
			role="img"
			aria-label={`Elevation profile, ${Math.round(elevation.min)} to ${Math.round(elevation.max)} metres over ${totalKm.toFixed(1)} kilometres`}
		>
			<defs>
				<linearGradient id="elevation-fill" x1="0" x2="0" y1="0" y2="1">
					<stop offset="0%" stop-color="currentColor" stop-opacity="0.35" />
					<stop offset="100%" stop-color="currentColor" stop-opacity="0.02" />
				</linearGradient>
			</defs>
			<path d={areaPath} fill="url(#elevation-fill)" />
			<path
				d={linePath}
				fill="none"
				stroke="currentColor"
				stroke-width="2"
				vector-effect="non-scaling-stroke"
			/>
		</svg>

		<div class="text-base-content/60 mt-2 flex justify-between text-xs tabular-nums">
			<span>0 km</span>
			<span>{Math.round(elevation.min)}–{Math.round(elevation.max)} m</span>
			<span>{totalKm.toFixed(1)} km</span>
		</div>
	{:else}
		<p class="text-base-content/70 mt-3 text-sm">No elevation data in this GPX file.</p>
	{/if}
</div>
