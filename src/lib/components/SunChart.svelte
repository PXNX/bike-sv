<!-- src/lib/components/SunChart.svelte -->
<script lang="ts">
	import type { SunTimes } from '#lib/domain/weather';
	import { formatTime } from '#lib/domain/trip';
	import { SvelteDate } from 'svelte/reactivity';
	import IconSun from '~icons/fluent/weather-sunny-20-regular';

	interface Props {
		sunTimes: SunTimes;
		tripStart: Date;
		tripEnd: Date;
	}

	let { sunTimes, tripStart, tripEnd }: Props = $props();

	// Calculate derived times
	const dawn = $derived(new Date(sunTimes.sunrise.getTime() - 30 * 60 * 1000));
	const dusk = $derived(new Date(sunTimes.sunset.getTime() + 30 * 60 * 1000));
	const solarNoon = $derived(
		new Date((sunTimes.sunrise.getTime() + sunTimes.sunset.getTime()) / 2)
	);

	// SVG dimensions
	const SVG_WIDTH = 400;
	const SVG_HEIGHT = 120;
	const X_MIN = 20;
	const X_MAX = SVG_WIDTH - 20;
	const DAY_Y = 90;
	const PEAK_Y = 20;

	// Calculate day boundaries
	const dayStart = $derived.by(() => {
		const d = new SvelteDate(tripStart);
		d.setHours(0, 0, 0, 0);
		return d;
	});

	const dayDuration = 24 * 60 * 60 * 1000;

	// One shared 24h scale for sun markers, day band and trip bar, so they
	// always line up with each other.
	function xFor(time: Date): number {
		return X_MIN + ((time.getTime() - dayStart.getTime()) / dayDuration) * (X_MAX - X_MIN);
	}

	// Rides that cross midnight extend past the day; clamp them to the chart.
	function xForClamped(time: Date): number {
		const t = Math.min(
			Math.max(time.getTime(), dayStart.getTime()),
			dayStart.getTime() + dayDuration
		);
		return X_MIN + ((t - dayStart.getTime()) / dayDuration) * (X_MAX - X_MIN);
	}

	const sunriseX = $derived(xFor(sunTimes.sunrise));
	const sunsetX = $derived(xFor(sunTimes.sunset));

	// Sun arc path
	const sunPath = $derived.by(() => {
		const midX = (sunriseX + sunsetX) / 2;
		return `M ${sunriseX} ${DAY_Y} Q ${midX} ${PEAK_Y} ${sunsetX} ${DAY_Y}`;
	});

	// Trip bar coordinates
	const tripBar = $derived.by(() => {
		const startX = xForClamped(tripStart);
		const endX = Math.max(xForClamped(tripEnd), startX + 2);

		return { startX, endX, width: endX - startX };
	});

	// Determine trip phase for styling
	const tripPhase = $derived.by(() => {
		const start = tripStart.getTime();
		const end = tripEnd.getTime();
		const sunrise = sunTimes.sunrise.getTime();
		const sunset = sunTimes.sunset.getTime();
		const dawnTime = dawn.getTime();
		const duskTime = dusk.getTime();

		if (end < dawnTime) return 'night';
		if (start > duskTime) return 'night';
		if (start < sunrise && end < sunset) return 'morning';
		if (start > sunrise && end < sunset) return 'day';
		if (start < sunset && end > sunset) return 'evening';
		return 'mixed';
	});

	// Phase badge
	const phaseBadge = $derived.by(() => {
		const phases: Record<string, { text: string; color: string }> = {
			night: { text: 'Night ride', color: 'badge-info' },
			morning: { text: 'Morning ride', color: 'badge-warning' },
			day: { text: 'Day ride', color: 'badge-success' },
			evening: { text: 'Evening ride', color: 'badge-warning' },
			mixed: { text: 'Mixed daylight', color: 'badge-ghost' }
		};
		return phases[tripPhase] || phases.mixed;
	});
</script>

<div class="surface surface-body">
	<div class="flex flex-wrap items-center gap-2">
		<span class="icon-chip bg-sun/15 text-sun">
			<IconSun class="size-5" aria-hidden="true" />
		</span>
		<h2 class="section-title">Sun Timeline</h2>
		<div class="badge {phaseBadge.color} badge-soft badge-sm ml-auto">{phaseBadge.text}</div>
	</div>

	<div class="mt-4 flex items-start justify-between">
		<div>
			<div class="text-base-content/60 text-xs font-medium tracking-wide uppercase">Sunrise</div>
			<div class="mt-0.5 text-2xl font-semibold tabular-nums">{formatTime(sunTimes.sunrise)}</div>
		</div>
		<div class="text-right">
			<div class="text-base-content/60 text-xs font-medium tracking-wide uppercase">Sunset</div>
			<div class="mt-0.5 text-2xl font-semibold tabular-nums">{formatTime(sunTimes.sunset)}</div>
		</div>
	</div>

	<div class="relative mt-4 h-28">
		<svg
			viewBox="0 0 {SVG_WIDTH} {SVG_HEIGHT}"
			class="h-full w-full"
			preserveAspectRatio="xMidYMid meet"
			role="img"
			aria-label={`Sun timeline: sunrise ${formatTime(sunTimes.sunrise)}, sunset ${formatTime(sunTimes.sunset)}, ride from ${formatTime(tripStart)} to ${formatTime(tripEnd)}`}
		>
			<rect
				x="0"
				y="0"
				width={sunriseX}
				height={SVG_HEIGHT}
				fill="var(--color-night)"
				opacity="0.16"
			/>

			<rect
				x={sunsetX}
				y="0"
				width={SVG_WIDTH - sunsetX}
				height={SVG_HEIGHT}
				fill="var(--color-night)"
				opacity="0.16"
			/>

			<rect
				x={sunriseX}
				y="0"
				width={sunsetX - sunriseX}
				height={SVG_HEIGHT}
				fill="var(--color-primary)"
				opacity="0.1"
			/>

			<line
				x1={sunriseX}
				y1="10"
				x2={sunriseX}
				y2="110"
				stroke="var(--color-base-content)"
				opacity="0.2"
				stroke-width="1"
			/>

			<line
				x1={sunsetX}
				y1="10"
				x2={sunsetX}
				y2="110"
				stroke="var(--color-base-content)"
				opacity="0.2"
				stroke-width="1"
			/>

			<path d={sunPath} stroke="var(--color-sun)" stroke-width="3" fill="none" />

			<circle cx={sunriseX} cy={DAY_Y} r="6" fill="var(--color-sun)" />
			<line
				x1={sunriseX}
				y1={DAY_Y + 5}
				x2={sunriseX}
				y2="110"
				stroke="var(--color-base-content)"
				opacity="0.3"
				stroke-width="1"
			/>

			<circle cx={sunsetX} cy={DAY_Y} r="6" fill="var(--color-accent)" />
			<line
				x1={sunsetX}
				y1={DAY_Y + 5}
				x2={sunsetX}
				y2="110"
				stroke="var(--color-base-content)"
				opacity="0.3"
				stroke-width="1"
			/>

			<circle
				cx={(sunriseX + sunsetX) / 2}
				cy={PEAK_Y}
				r="12"
				fill="var(--color-sun)"
				opacity="0.8"
			/>
			<circle
				cx={(sunriseX + sunsetX) / 2}
				cy={PEAK_Y}
				r="16"
				fill="var(--color-sun)"
				opacity="0.3"
			/>

			<rect
				x={tripBar.startX}
				y="92"
				width={tripBar.width}
				height="8"
				fill="var(--color-route)"
				opacity="0.85"
				rx="4"
			/>
			<circle cx={tripBar.startX} cy="96" r="5" fill="var(--color-start)" />
			<circle cx={tripBar.endX} cy="96" r="5" fill="var(--color-finish)" />
		</svg>
	</div>

	<div class="text-base-content/70 mt-2 flex items-center justify-between text-sm">
		<div class="text-center">
			<div class="text-base-content/60 text-xs">Dawn</div>
			<div class="font-semibold tabular-nums">{formatTime(dawn)}</div>
		</div>
		<div class="text-center">
			<div class="text-base-content/60 text-xs">Solar noon</div>
			<div class="font-semibold tabular-nums">{formatTime(solarNoon)}</div>
		</div>
		<div class="text-center">
			<div class="text-base-content/60 text-xs">Dusk</div>
			<div class="font-semibold tabular-nums">{formatTime(dusk)}</div>
		</div>
	</div>
</div>
