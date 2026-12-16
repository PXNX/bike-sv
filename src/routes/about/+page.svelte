<script lang="ts">
	import { resolve } from '$app/paths';
	import IconBike from '~icons/fluent/vehicle-bicycle-20-regular';
	import IconOpen from '~icons/fluent/open-24-regular';
	import IconIcons from '~icons/fluent/icons-24-regular';
	import IconMap from '~icons/fluent/map-20-regular';
	import IconWeather from '~icons/fluent/weather-partly-cloudy-day-20-regular';
</script>

<svelte:head>
	<title>About | Bike Trip Weather Analyzer</title>
	<meta name="description" content="What the Bike Trip Weather Analyzer does and how it works." />
</svelte:head>

<div class="mx-auto w-full max-w-3xl px-6 py-12">
	<header class="mb-10 text-center">
		<div class="bg-primary/10 mb-4 inline-flex rounded-2xl p-4">
			<IconBike class="text-primary size-12" />
		</div>
		<h1 class="text-3xl font-bold text-balance">About</h1>
		<p class="mt-2 text-sm text-pretty opacity-70">Weather-aware planning for bike trips</p>
	</header>

	<div class="space-y-6">
		<section class="card bg-base-100 border-base-300 border">
			<div class="card-body">
				<h2 class="card-title">What is this?</h2>
				<p class="opacity-80">
					Bike Trip Weather Analyzer helps you plan a ride around the weather. Upload a GPX route
					from your GPS app or route planner and the app shows the route on a map, the hourly
					weather along it for your planned start time, a sun timeline, and clothing recommendations
					for the conditions.
				</p>
				<p class="opacity-80">
					You can add rest stops (pauses) with their duration, and save or share the finished trip
					for later.
				</p>
			</div>
		</section>

		<section class="card bg-base-100 border-base-300 border">
			<div class="card-body">
				<h2 class="card-title">
					<IconMap class="text-primary" />
					How it works
				</h2>
				<ul class="list-inside list-disc space-y-2 opacity-80">
					<li>
						Your GPX file is parsed directly in your browser, and the route is drawn with
						OpenStreetMap data on the CyclOSM cycling style.
					</li>
					<li>
						Weather is requested from Open-Meteo for the midpoint of your route and the time range
						of your trip.
					</li>
					<li>
						Daylight times are used to flag rides that start before sunrise or end after sunset, and
						to recommend lights and visibility gear.
					</li>
					<li>Saved trips are stored with your account and can be shared with a link.</li>
				</ul>
			</div>
		</section>

		<section class="card bg-base-100 border-base-300 border">
			<div class="card-body">
				<h2 class="card-title">
					<IconIcons class="text-primary" />
					Credits
				</h2>
				<p class="opacity-80">
					This app would not exist without a few open projects. Check them out:
				</p>
				<ul class="space-y-2">
					<li>
						<a
							class="link link-primary inline-flex items-center gap-1"
							href="https://open-meteo.com/"
							target="_blank"
							rel="noopener noreferrer"
						>
							<IconWeather /> Open-Meteo – free weather data
							<IconOpen class="size-4" />
						</a>
					</li>
					<li>
						<a
							class="link link-primary inline-flex items-center gap-1"
							href="https://www.openstreetmap.org/copyright"
							target="_blank"
							rel="noopener noreferrer"
						>
							<IconMap /> OpenStreetMap – map data
							<IconOpen class="size-4" />
						</a>
					</li>
					<li>
						<a
							class="link link-primary inline-flex items-center gap-1"
							href="https://www.cyclosm.org/"
							target="_blank"
							rel="noopener noreferrer"
						>
							<IconMap /> CyclOSM – cycling map style
							<IconOpen class="size-4" />
						</a>
					</li>
					<li>
						<a
							class="link link-primary inline-flex items-center gap-1"
							href="https://icon-sets.iconify.design/"
							target="_blank"
							rel="noopener noreferrer"
						>
							<IconIcons /> Iconify – icons
							<IconOpen class="size-4" />
						</a>
					</li>
				</ul>
			</div>
		</section>

		<section class="card bg-base-100 border-base-300 border">
			<div class="card-body">
				<h2 class="card-title">Your data</h2>
				<p class="opacity-80">
					Routes are only stored when you save a trip. See the
					<a class="link link-primary" href={resolve('/privacy-policy')}>privacy policy</a> for what is
					stored and which third-party services are contacted.
				</p>
			</div>
		</section>
	</div>
</div>
