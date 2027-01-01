<script lang="ts">
	import { resolve } from '$app/paths';
	import { goto } from '$app/navigation';
	import IconWarning from '~icons/fluent/warning-24-regular';
	import IconError from '~icons/fluent/error-circle-24-regular';
	import IconLock from '~icons/fluent/lock-closed-24-regular';
	import IconClock from '~icons/fluent/clock-24-regular';
	import IconCompass from '~icons/fluent/compass-northwest-24-regular';
	import IconHome from '~icons/fluent/home-24-regular';
	import IconBack from '~icons/fluent/arrow-left-24-regular';
	import { page } from '$app/state';

	const status = $derived(page.status);
	const errorMessage = $derived(page.error?.message || '');

	const ErrorIcon = $derived.by(() => {
		if (status === 404) return IconCompass;
		if (status === 401 || status === 403) return IconLock;
		if (status === 429) return IconClock;
		if (status >= 500) return IconError;
		return IconWarning;
	});

	const errorTitle = $derived.by(() => {
		if (status === 404) return 'Page Not Found';
		if (status === 400) return 'Bad Request';
		if (status === 401) return 'Sign In Required';
		if (status === 403) return 'Access Denied';
		if (status === 429) return 'Too Many Requests';
		if (status >= 500) return 'Server Error';
		return 'Something Went Wrong';
	});

	const helpMessage = $derived.by(() => {
		if (status === 404)
			return "The page you're looking for doesn't exist. It might have been moved or deleted.";
		if (status === 400)
			return 'There was a problem with your request. Please check your input and try again.';
		if (status === 403) return "You don't have permission to open this page.";
		if (status === 401) return 'Please sign in to continue.';
		if (status === 429) return 'Please wait a moment and try again.';
		if (status >= 500) return 'Something went wrong on our end. Please try again in a moment.';
		return 'An unexpected error occurred. Please try again.';
	});

	function goBack() {
		if (document.referrer) {
			try {
				if (new URL(document.referrer).origin === window.location.origin) {
					window.history.back();
					return;
				}
			} catch {
				// Malformed referrer: fall through to home.
			}
		}
		goto(resolve('/'));
	}
</script>

<svelte:head>
	<title>{errorTitle} | Bike Trip Weather Analyzer</title>
	<meta name="description" content={`Error ${status}: ${errorMessage || errorTitle}`} />
</svelte:head>

<div class="page-container flex min-h-[60vh] items-center justify-center py-10 md:py-16">
	<div class="surface w-full max-w-lg p-6 text-center sm:p-10">
		<div
			class="bg-error/10 text-error mx-auto flex size-16 items-center justify-center rounded-full"
		>
			<ErrorIcon class="size-8" aria-hidden="true" />
		</div>
		<p class="text-base-content/60 mt-5 text-xs font-semibold tracking-[0.18em] uppercase">
			Error {status}
		</p>
		<h1 class="mt-1.5 text-2xl font-bold tracking-tight text-balance sm:text-3xl">
			{errorTitle}
		</h1>
		<p
			class="text-base-content/70 mx-auto mt-3 max-w-md text-sm leading-relaxed text-pretty sm:text-base"
		>
			{helpMessage}
		</p>
		{#if errorMessage && status !== 404}
			<p class="text-base-content/60 mx-auto mt-2 max-w-md text-sm">{errorMessage}</p>
		{/if}

		<div class="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
			<a href={resolve('/')} class="btn btn-primary gap-2">
				<IconHome class="size-5" aria-hidden="true" />
				Go Home
			</a>
			<button type="button" onclick={goBack} class="btn btn-ghost gap-2">
				<IconBack class="size-5" aria-hidden="true" />
				Go Back
			</button>
		</div>
	</div>
</div>
