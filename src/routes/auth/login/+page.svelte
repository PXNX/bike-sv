<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import IconBike from '~icons/fluent/vehicle-bicycle-20-regular';
	import IconMap from '~icons/fluent/map-20-regular';
	import IconWeather from '~icons/fluent/weather-partly-cloudy-day-20-regular';
	import IconShare from '~icons/fluent/share-20-regular';
	import IconShield from '~icons/fluent/shield-checkmark-20-regular';
	import LogosGoogleIcon from '~icons/logos/google-icon';

	const next = $derived(page.url.searchParams.get('next') || '/');
	const benefits = [
		{ icon: IconMap, text: 'Check any GPX route on a cycling map' },
		{ icon: IconWeather, text: 'Hourly weather along your route for your start time and pace' },
		{ icon: IconBike, text: 'Sun timeline, alerts and clothing advice' },
		{ icon: IconShare, text: 'Save trips and share them with a link' }
	] as const;
</script>

<svelte:head>
	<title>Sign in | Bike Trip Weather Analyzer</title>
	<meta name="description" content="Sign in to save and share your bike trips" />
</svelte:head>

<div class="page-container flex flex-col justify-center py-10 md:py-16">
	<div class="surface mx-auto grid w-full max-w-4xl overflow-hidden md:grid-cols-[1.05fr_0.95fr]">
		<section
			class="order-first flex flex-col justify-center p-6 sm:p-8 md:order-none md:col-start-2 md:row-start-1"
		>
			<p class="eyebrow">Welcome back</p>
			<p class="mt-1 text-xl font-bold tracking-tight">Sign in</p>
			<p class="text-base-content/70 mt-1.5 text-sm">
				Use your Google account. It only takes a moment.
			</p>

			<a
				class="btn mt-6 w-full gap-2 border-[#dadce0] bg-white text-black shadow-sm hover:bg-gray-100"
				href={resolve(`/auth/login/google?next=${encodeURIComponent(next)}`)}
			>
				<LogosGoogleIcon class="size-5" aria-hidden="true" />
				Continue with Google
			</a>

			<div class="border-base-300 mt-6 flex items-start gap-2 border-t pt-4 text-xs">
				<IconShield class="text-success mt-0.5 size-4 shrink-0" aria-hidden="true" />
				<p class="text-base-content/70 leading-relaxed">
					By signing in you agree to our
					<a class="link link-primary" href={resolve('/privacy-policy')}>privacy policy</a>.
				</p>
			</div>
		</section>
		<section
			class="from-primary/15 via-base-100 to-accent/10 border-base-300 relative flex flex-col justify-between gap-8 border-b bg-gradient-to-br p-6 sm:p-8 md:col-start-1 md:row-start-1 md:border-r md:border-b-0"
		>
			<div>
				<span
					class="bg-primary/15 text-primary flex size-11 items-center justify-center rounded-2xl"
				>
					<IconBike class="size-6" aria-hidden="true" />
				</span>
				<h1 class="mt-5 text-2xl font-bold tracking-tight md:text-3xl">Bike Trip Weather</h1>
				<p class="text-base-content/70 mt-2 text-sm leading-relaxed">
					Sign in to save your routes and share trip plans with friends.
				</p>
			</div>
			<ul class="space-y-3">
				{#each benefits as benefit (benefit.text)}
					{@const Icon = benefit.icon}
					<li class="flex items-start gap-3 text-sm">
						<span
							class="bg-primary/10 text-primary mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-lg"
						>
							<Icon class="size-4" aria-hidden="true" />
						</span>
						<span class="text-base-content/80">{benefit.text}</span>
					</li>
				{/each}
			</ul>
		</section>
	</div>
</div>
