<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import IconBike from '~icons/fluent/vehicle-bicycle-20-regular';
	import LogosGoogleIcon from '~icons/logos/google-icon';
</script>

<svelte:head>
	<title>Sign in | Bike Trip Weather Analyzer</title>
	<meta name="description" content="Sign in to save and share your bike trips" />
</svelte:head>

<div class="mx-auto w-full max-w-md px-6 py-16">
	<header class="mb-10 text-center">
		<div class="bg-primary/10 mb-4 inline-flex rounded-2xl p-4">
			<IconBike class="text-primary size-12" />
		</div>
		<h1 class="text-3xl font-bold">Bike Trip Weather</h1>
		<p class="mt-2 text-lg opacity-70">Sign in to save and share your trips</p>
	</header>

	<div class="card bg-base-100 border-base-300 border">
		<div class="card-body items-center gap-6 p-8">
			<a
				class="btn w-full border-[#e5e5e5] bg-white text-black hover:bg-gray-100"
				href={resolve(
					`/auth/login/google?next=${encodeURIComponent(page.url.searchParams.get('next') || '/')}`
				)}
			>
				<LogosGoogleIcon class="size-5" />
				Continue with Google
			</a>

			<p class="text-center text-xs opacity-60">
				By signing in you agree to our
				<a class="link" href={resolve('/privacy-policy')}>privacy policy</a>.
			</p>
		</div>
	</div>
</div>
