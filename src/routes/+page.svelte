<script lang="ts">
	import { resolve } from '$app/paths';
	import IconBike from '~icons/fluent/vehicle-bicycle-20-regular';
	import IconWeather from '~icons/fluent/weather-partly-cloudy-day-20-regular';
	import IconMap from '~icons/fluent/map-20-regular';
	import IconShare from '~icons/fluent/share-20-regular';
	import IconArrowRight from '~icons/fluent/arrow-right-20-regular';
	import IconClock from '~icons/fluent/clock-20-regular';
	import IconUpload from '~icons/fluent/arrow-upload-20-regular';
	import IconSun from '~icons/fluent/weather-sunny-20-regular';
	import IconNavigation from '~icons/fluent/navigation-20-regular';
	import IconLock from '~icons/fluent/lock-closed-20-regular';

	const features = [
		{
			icon: IconMap,
			title: 'Route mapping',
			body: 'Upload a GPX route and see it on a cycling map with elevation, climbs and pause points.',
			tag: 'GPX · CyclOSM'
		},
		{
			icon: IconWeather,
			title: 'Weather along the way',
			body: 'Hourly temperature, rain and wind sampled at your estimated arrival time for each stretch.',
			tag: 'Open-Meteo'
		},
		{
			icon: IconBike,
			title: 'Ride-ready advice',
			body: 'Grade-adjusted arrival, sun timeline, ride alerts and clothing suggestions for the conditions.',
			tag: 'Pacing · Gear'
		},
		{
			icon: IconShare,
			title: 'Save and share',
			body: 'Keep trips in your account, export the original GPX or send a public link to a riding buddy.',
			tag: 'Trips · Links'
		}
	] as const;

	const steps = [
		{
			title: 'Upload your GPX',
			body: 'Export a route from your GPS app or route planner and drop it in. Everything is parsed in your browser.'
		},
		{
			title: 'Pick a start time',
			body: 'Set when you want to leave and how fast you ride. Arrival times follow the climbs and descents.'
		},
		{
			title: 'Add pauses',
			body: 'Select the map or enter a distance to add coffee stops and rest breaks, with the duration of each pause.'
		},
		{
			title: 'Read the plan',
			body: 'Check alerts, the best departure window, sun timeline, gear and the hourly forecast.'
		}
	] as const;
</script>

<svelte:head>
	<title>Bike Trip Weather Analyzer</title>
	<meta
		name="description"
		content="Upload a GPX route and get weather, clothing and daylight analysis for your bike trip."
	/>
</svelte:head>

<div class="page-container py-8 md:py-14">
	<section
		class="border-base-300 bg-base-100/80 relative overflow-hidden rounded-[1.75rem] border p-6 shadow-sm sm:p-10 lg:p-12"
	>
		<div
			class="bg-primary/15 pointer-events-none absolute -top-32 -right-24 size-96 rounded-full blur-3xl"
			aria-hidden="true"
		></div>
		<div
			class="bg-accent/10 pointer-events-none absolute -bottom-40 -left-20 size-80 rounded-full blur-3xl"
			aria-hidden="true"
		></div>

		<div class="relative grid gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
			<div>
				<span
					class="badge badge-primary badge-soft gap-1.5 border-none px-3 py-3 text-xs font-semibold"
				>
					<IconBike class="size-4" aria-hidden="true" />
					GPX route planner · Weather on the way
				</span>
				<h1 class="mt-5 text-4xl font-bold tracking-tight text-balance sm:text-5xl lg:text-6xl">
					Bike Trip Weather Analyzer
				</h1>
				<p class="text-base-content/70 mt-5 max-w-xl text-lg leading-relaxed text-pretty">
					Plan your bike trips with confidence. Upload a GPX route and see the weather along the
					way, daylight hours, ride alerts and clothing advice before you leave.
				</p>
				<div class="mt-8 flex flex-wrap items-center gap-3">
					<a
						href={resolve('/(authorized)/trips')}
						class="btn btn-primary btn-lg gap-2 rounded-full px-6"
					>
						Plan a trip
						<IconArrowRight class="size-5" aria-hidden="true" />
					</a>
					<a href={resolve('/about')} class="btn btn-ghost btn-lg rounded-full"> How it works </a>
				</div>
				<p class="text-base-content/70 mt-4 flex items-center gap-1.5 text-xs">
					<IconLock class="size-3.5 shrink-0" aria-hidden="true" />
					Routes stay in your browser until you save. Free with Google sign-in.
				</p>
				<dl class="border-base-300 mt-10 grid max-w-lg grid-cols-3 gap-4 border-t pt-6">
					<div>
						<dt class="text-base-content/60 text-xs font-semibold tracking-wide uppercase">
							Route
						</dt>
						<dd class="mt-1 text-sm font-semibold">GPX in browser</dd>
					</div>
					<div>
						<dt class="text-base-content/60 text-xs font-semibold tracking-wide uppercase">
							Forecast
						</dt>
						<dd class="mt-1 text-sm font-semibold">Hourly along the way</dd>
					</div>
					<div>
						<dt class="text-base-content/60 text-xs font-semibold tracking-wide uppercase">
							Daylight
						</dt>
						<dd class="mt-1 text-sm font-semibold">Sun &amp; alerts</dd>
					</div>
				</dl>
			</div>

			<div class="relative">
				<div
					class="surface shadow-pop relative z-10 mx-auto max-w-md rotate-[0.6deg] p-5 transition-transform duration-300 hover:rotate-0"
				>
					<div class="flex items-start justify-between gap-3">
						<div>
							<p class="eyebrow">Sample ride</p>
							<p class="mt-1 text-lg font-bold tracking-tight">Sunday loop</p>
						</div>
						<span class="badge badge-success badge-soft gap-1 text-xs">
							<IconClock class="size-3.5" aria-hidden="true" />
							09:30 best
						</span>
					</div>

					<div class="bg-base-200/70 border-base-300 mt-4 rounded-xl border p-3">
						<div class="flex items-end justify-between text-sm">
							<div>
								<p class="text-base-content/60 text-xs">Distance</p>
								<p class="mt-0.5 font-semibold tabular-nums">42.5 km</p>
							</div>
							<div>
								<p class="text-base-content/60 text-xs">Climb</p>
								<p class="mt-0.5 font-semibold tabular-nums">620 m</p>
							</div>
							<div>
								<p class="text-base-content/60 text-xs">Arrive</p>
								<p class="mt-0.5 font-semibold tabular-nums">12:35</p>
							</div>
						</div>
						<svg
							viewBox="0 0 320 72"
							class="mt-3 h-16 w-full"
							role="img"
							aria-label="Sample elevation profile"
						>
							<defs>
								<linearGradient id="hero-elev" x1="0" x2="0" y1="0" y2="1">
									<stop offset="0%" stop-color="var(--color-primary)" stop-opacity="0.45" />
									<stop offset="100%" stop-color="var(--color-primary)" stop-opacity="0" />
								</linearGradient>
							</defs>
							<path
								d="M0 58 L24 50 L48 53 L72 36 L96 42 L120 24 L144 30 L168 12 L192 22 L216 38 L240 32 L264 49 L288 44 L320 54 L320 72 L0 72 Z"
								fill="url(#hero-elev)"
							/>
							<path
								d="M0 58 L24 50 L48 53 L72 36 L96 42 L120 24 L144 30 L168 12 L192 22 L216 38 L240 32 L264 49 L288 44 L320 54"
								fill="none"
								stroke="var(--color-primary)"
								stroke-width="2"
								stroke-linecap="round"
								stroke-linejoin="round"
							/>
						</svg>
					</div>

					<div class="mt-4 space-y-2">
						<div
							class="border-sun/25 bg-sun/10 flex items-center justify-between rounded-lg border px-3 py-2 text-sm"
						>
							<span class="flex items-center gap-2">
								<IconSun class="text-sun size-4" aria-hidden="true" />
								09:30 · Clear
							</span>
							<span class="font-semibold tabular-nums">14°C</span>
						</div>
						<div
							class="border-base-300 bg-base-200/60 flex items-center justify-between rounded-lg border px-3 py-2 text-sm"
						>
							<span class="flex items-center gap-2">
								<IconWeather class="text-primary size-4" aria-hidden="true" />
								11:00 · Partly cloudy
							</span>
							<span class="font-semibold tabular-nums">17°C</span>
						</div>
						<div
							class="border-base-300 bg-base-200/60 flex items-center justify-between rounded-lg border px-3 py-2 text-sm"
						>
							<span class="flex items-center gap-2">
								<IconNavigation class="text-success size-4" aria-hidden="true" />
								Tailwind along the climb
							</span>
							<span class="font-semibold tabular-nums">8 km/h</span>
						</div>
					</div>
				</div>
			</div>
		</div>
	</section>

	<section class="mt-12" aria-labelledby="features-title">
		<div class="mb-5 flex flex-wrap items-end justify-between gap-2">
			<div>
				<p class="eyebrow">Everything for the ride</p>
				<h2 id="features-title" class="mt-1 text-2xl font-bold tracking-tight">
					From route to ready
				</h2>
			</div>
		</div>
		<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
			{#each features as feature (feature.title)}
				{@const Icon = feature.icon}
				<article class="surface surface-body flex flex-col">
					<span class="icon-chip bg-primary/10 text-primary">
						<Icon class="size-5" aria-hidden="true" />
					</span>
					<h3 class="mt-4 font-semibold">{feature.title}</h3>
					<p class="text-base-content/70 mt-1.5 flex-1 text-sm leading-relaxed">{feature.body}</p>
					<p class="text-primary mt-4 text-xs font-semibold tracking-wide uppercase">
						{feature.tag}
					</p>
				</article>
			{/each}
		</div>
	</section>

	<section class="surface surface-body mt-12 sm:p-8" aria-labelledby="how-title">
		<div class="flex flex-wrap items-end justify-between gap-2">
			<div>
				<p class="eyebrow">Workflow</p>
				<h2 id="how-title" class="mt-1 text-2xl font-bold tracking-tight">How it works</h2>
			</div>
			<p class="text-base-content/70 max-w-sm text-sm">
				Four small steps between a GPX file and a confident departure time.
			</p>
		</div>
		<ol class="mt-7 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
			{#each steps as step, index (step.title)}
				<li class="border-base-300 bg-base-200/40 rounded-xl border p-4">
					<span
						class="bg-primary text-primary-content flex size-8 items-center justify-center rounded-full text-sm font-bold"
					>
						{index + 1}
					</span>
					<h3 class="mt-3 font-semibold">{step.title}</h3>
					<p class="text-base-content/70 mt-1.5 text-sm leading-relaxed">{step.body}</p>
				</li>
			{/each}
		</ol>
	</section>

	<section
		class="border-primary/25 bg-primary/10 mt-12 flex flex-col items-center gap-4 rounded-[1.5rem] border px-6 py-10 text-center"
	>
		<span class="icon-chip bg-primary/15 text-primary">
			<IconUpload class="size-5" aria-hidden="true" />
		</span>
		<h2 class="max-w-xl text-2xl font-bold tracking-tight text-balance">
			Ready to plan your next ride around the weather?
		</h2>
		<p class="text-base-content/70 max-w-lg text-sm leading-relaxed">
			Upload a GPX route and get a complete weather-aware trip plan in seconds.
		</p>
		<a href={resolve('/(authorized)/trips')} class="btn btn-primary mt-1 gap-2 rounded-full px-6">
			Start planning your trip
			<IconArrowRight class="size-5" aria-hidden="true" />
		</a>
	</section>
</div>
