<script lang="ts">
	/* eslint-disable svelte/no-navigation-without-resolve */
	import { resolve } from '$app/paths';
	import IconBike from '~icons/fluent/vehicle-bicycle-20-regular';
	import IconOpen from '~icons/fluent/open-20-regular';
	import IconIcons from '~icons/fluent/shapes-20-regular';
	import IconMap from '~icons/fluent/map-20-regular';
	import IconWeather from '~icons/fluent/weather-partly-cloudy-day-20-regular';
	import IconLock from '~icons/fluent/lock-closed-20-regular';

	const credits = [
		{
			name: 'Open-Meteo',
			description: 'Free weather forecast and sun times data',
			href: 'https://open-meteo.com/',
			icon: IconWeather
		},
		{
			name: 'OpenStreetMap',
			description: 'The map data behind every route view',
			href: 'https://www.openstreetmap.org/copyright',
			icon: IconMap
		},
		{
			name: 'CyclOSM',
			description: 'Cycling-focused OpenStreetMap map style',
			href: 'https://www.cyclosm.org/',
			icon: IconBike
		},
		{
			name: 'Iconify',
			description: 'Open source icon sets used across the app',
			href: 'https://icon-sets.iconify.design/',
			icon: IconIcons
		}
	] as const;

	const steps = [
		'Your GPX file is parsed directly in the browser, and the route is drawn with OpenStreetMap data on the CyclOSM cycling style.',
		'Weather is requested from Open-Meteo for the midpoint of your route and the time range of your trip.',
		'Daylight times are used to flag rides that start before sunrise or end after sunset, and to recommend lights and visibility gear.',
		'Saved trips are stored with your account and can be shared with a link.'
	] as const;
</script>

<svelte:head>
	<title>About | Bike Trip Weather Analyzer</title>
	<meta name="description" content="What the Bike Trip Weather Analyzer does and how it works." />
</svelte:head>

<div class="page-container-narrow py-8 md:py-12">
	<header class="mb-8">
		<p class="eyebrow">Bike Trip Weather Analyzer</p>
		<h1 class="mt-1 text-3xl font-bold tracking-tight md:text-4xl">About</h1>
		<p class="text-base-content/70 mt-2 max-w-2xl text-base leading-relaxed">
			Weather-aware planning for bike trips: route, forecast, daylight and gear in one place.
		</p>
	</header>

	<div class="grid gap-4 md:grid-cols-2">
		<section class="surface surface-body">
			<span class="icon-chip bg-primary/10 text-primary">
				<IconBike class="size-5" aria-hidden="true" />
			</span>
			<h2 class="section-title mt-4">What is this?</h2>
			<div class="text-base-content/80 mt-3 space-y-3 text-sm leading-relaxed">
				<p>
					Bike Trip Weather Analyzer helps you plan a ride around the weather. Upload a GPX route
					from your GPS app or route planner and the app shows the route on a map, the hourly
					weather along it for your planned start time, a sun timeline, and clothing recommendations
					for the conditions.
				</p>
				<p>
					You can add rest stops (pauses) with their duration, and save or share the finished trip
					for later.
				</p>
			</div>
		</section>

		<section class="surface surface-body">
			<span class="icon-chip bg-accent/15 text-accent">
				<IconMap class="size-5" aria-hidden="true" />
			</span>
			<h2 class="section-title mt-4">How it works</h2>
			<ol class="text-base-content/80 mt-3 space-y-3 text-sm leading-relaxed">
				{#each steps as step, index (step)}
					<li class="flex gap-3">
						<span
							class="bg-base-200 text-primary mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold"
						>
							{index + 1}
						</span>
						<span>{step}</span>
					</li>
				{/each}
			</ol>
		</section>
	</div>

	<section class="surface surface-body mt-4">
		<div class="flex items-center gap-3">
			<span class="icon-chip bg-primary/10 text-primary">
				<IconIcons class="size-5" aria-hidden="true" />
			</span>
			<div>
				<h2 class="section-title">Credits</h2>
				<p class="text-base-content/70 mt-0.5 text-sm">This app is built on open projects.</p>
			</div>
		</div>
		<ul class="mt-4 grid gap-3 sm:grid-cols-2">
			{#each credits as credit (credit.name)}
				{@const Icon = credit.icon}
				<li>
					<a
						class="border-base-300 bg-base-200/50 hover:border-primary/40 hover:bg-base-200 flex items-center gap-3 rounded-xl border p-3 transition-colors"
						href={credit.href}
						target="_blank"
						rel="noopener noreferrer"
					>
						<span class="icon-chip bg-primary/10 text-primary">
							<Icon class="size-4" aria-hidden="true" />
						</span>
						<span class="min-w-0 flex-1">
							<span class="block text-sm font-semibold">{credit.name}</span>
							<span class="text-base-content/70 block text-xs">{credit.description}</span>
						</span>
						<IconOpen class="text-base-content/60 size-4 shrink-0" aria-hidden="true" />
						<span class="sr-only"> (opens in a new tab)</span>
					</a>
				</li>
			{/each}
		</ul>
	</section>

	<section
		class="border-primary/25 bg-primary/10 rounded-box mt-4 flex flex-wrap items-center gap-3 border p-4"
	>
		<span class="icon-chip bg-primary/15 text-primary">
			<IconLock class="size-5" aria-hidden="true" />
		</span>
		<p class="text-base-content/80 min-w-0 flex-1 text-sm leading-relaxed">
			Routes are only stored when you save a trip. See the
			<a class="link link-primary" href={resolve('/privacy-policy')}>privacy policy</a> for what is stored
			and which third-party services are contacted.
		</p>
	</section>
</div>
