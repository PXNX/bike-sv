<script lang="ts">
	import { resolve } from '$app/paths';
	import IconBike from '~icons/fluent/vehicle-bicycle-20-regular';
	import IconWeather from '~icons/fluent/weather-partly-cloudy-day-20-regular';
	import IconMap from '~icons/fluent/map-20-regular';
	import IconShare from '~icons/fluent/share-20-regular';
</script>

<svelte:head>
	<title>Bike Trip Weather Analyzer</title>
	<meta
		name="description"
		content="Upload a GPX route and get weather, clothing and daylight analysis for your bike trip."
	/>
</svelte:head>

<div class="@container mx-auto w-full max-w-7xl px-4 py-16 md:px-6">
	<div class="mb-16 text-center">
		<div class="bg-primary/10 mb-6 inline-block rounded-full p-4">
			<IconBike class="text-primary text-6xl" />
		</div>
		<h1 class="mb-4 text-5xl font-bold text-balance">Bike Trip Weather Analyzer</h1>
		<p class="mx-auto max-w-2xl text-xl text-pretty opacity-70">
			Plan your bike trips with confidence. Upload your GPX route and get detailed weather
			forecasts, clothing recommendations, and sun timeline analysis.
		</p>
		<div class="mt-8 flex justify-center gap-4">
			<a href={resolve('/(authorized)/trips')} class="btn btn-primary btn-lg">Get Started</a>
		</div>
	</div>

	<div class="mb-16 grid gap-6 @md:grid-cols-2 @3xl:grid-cols-4">
		<div class="card bg-base-100 border-base-300 border">
			<div class="card-body items-center text-center">
				<IconMap class="text-primary mb-2 text-4xl" />
				<h2 class="card-title text-lg">Route Mapping</h2>
				<p class="text-sm opacity-70">
					Upload GPX files and visualize your route on an interactive cycling map
				</p>
			</div>
		</div>

		<div class="card bg-base-100 border-base-300 border">
			<div class="card-body items-center text-center">
				<IconWeather class="text-primary mb-2 text-4xl" />
				<h2 class="card-title text-lg">Weather Forecast</h2>
				<p class="text-sm opacity-70">
					Get hourly weather predictions along your route including rain, wind, and temperature
				</p>
			</div>
		</div>

		<div class="card bg-base-100 border-base-300 border">
			<div class="card-body items-center text-center">
				<IconBike class="text-primary mb-2 text-4xl" />
				<h2 class="card-title text-lg">Clothing Guide</h2>
				<p class="text-sm opacity-70">
					Intelligent clothing recommendations based on weather, temperature, and light conditions
				</p>
			</div>
		</div>

		<div class="card bg-base-100 border-base-300 border">
			<div class="card-body items-center text-center">
				<IconShare class="text-primary mb-2 text-4xl" />
				<h2 class="card-title text-lg">Share Trips</h2>
				<p class="text-sm opacity-70">
					Save your trips and share them with friends via a simple link
				</p>
			</div>
		</div>
	</div>

	<div class="card bg-base-100 border-base-300 border">
		<div class="card-body">
			<h2 class="card-title mb-4 text-2xl">How It Works</h2>
			<ol class="space-y-4">
				<li class="flex gap-4">
					<span
						class="bg-primary text-primary-content flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full font-bold"
					>
						1
					</span>
					<div>
						<h3 class="mb-1 font-semibold">Upload Your GPX File</h3>
						<p class="text-sm opacity-70">
							Export your planned bike route from any GPS app or route planner as a GPX file
						</p>
					</div>
				</li>

				<li class="flex gap-4">
					<span
						class="bg-primary text-primary-content flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full font-bold"
					>
						2
					</span>
					<div>
						<h3 class="mb-1 font-semibold">Set Your Start Time</h3>
						<p class="text-sm opacity-70">
							Choose when you plan to start your ride to get accurate daylight and weather
							predictions
						</p>
					</div>
				</li>

				<li class="flex gap-4">
					<span
						class="bg-primary text-primary-content flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full font-bold"
					>
						3
					</span>
					<div>
						<h3 class="mb-1 font-semibold">Add Pauses (Optional)</h3>
						<p class="text-sm opacity-70">
							Click on the map to add rest stops and specify how long you'll pause at each location
						</p>
					</div>
				</li>

				<li class="flex gap-4">
					<span
						class="bg-primary text-primary-content flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full font-bold"
					>
						4
					</span>
					<div>
						<h3 class="mb-1 font-semibold">Get Your Analysis</h3>
						<p class="text-sm opacity-70">
							View weather forecasts, sun timeline, clothing recommendations, and save your trip for
							later
						</p>
					</div>
				</li>
			</ol>
		</div>
	</div>

	<div class="mt-16 text-center">
		<a href={resolve('/(authorized)/trips')} class="btn btn-primary btn-lg">
			Start Planning Your Trip
		</a>
	</div>
</div>
