<script lang="ts">
	import { resolve } from '$app/paths';
	import FluentEmojiCrossMark from '~icons/fluent-emoji/cross-mark';
	import FluentEmojiFaceWithRaisedEyebrow from '~icons/fluent-emoji/face-with-raised-eyebrow';
	import FluentEmojiWarning from '~icons/fluent-emoji/warning';
	import FluentEmojiSos from '~icons/fluent-emoji/sos-button';
	import FluentArrowLeft24Regular from '~icons/fluent/arrow-left-24-regular';
	import { page } from '$app/state';

	const status = $derived(page.status);
	const errorMessage = $derived(page.error?.message || 'An unexpected error occurred');

	function goBack() {
		window.history.back();
	}

	const ErrorIcon = $derived.by(() => {
		if (status === 404) return FluentEmojiFaceWithRaisedEyebrow;
		if (status === 400) return FluentEmojiWarning;
		if (status >= 500) return FluentEmojiSos;
		return FluentEmojiCrossMark;
	});

	const errorTitle = $derived.by(() => {
		if (status === 404) return 'Page Not Found';
		if (status === 400) return 'Bad Request';
		if (status >= 500) return 'Server Error';
		return 'Error';
	});

	const helpMessage = $derived.by(() => {
		if (status === 404)
			return "The page you're looking for doesn't exist. It might have been moved or deleted.";
		if (status === 400)
			return 'There was a problem with your request. Please check your input and try again.';
		if (status >= 500)
			return 'Something went wrong on our end. Please try again later or contact support if the problem persists.';
		return 'An unexpected error occurred. Please try again.';
	});
</script>

<svelte:head>
	<title>{errorTitle} · Error {status}</title>
	<meta name="description" content={`Error ${status}: ${errorMessage}`} />
</svelte:head>

<div class="mx-auto flex min-h-[60vh] w-full max-w-2xl items-center px-4 py-12">
	<div class="card bg-base-100 border-base-300 w-full border">
		<div class="card-body items-center gap-4 p-8 text-center md:p-12">
			<div class="bg-error/10 rounded-full p-6">
				<ErrorIcon class="size-20" />
			</div>

			<p class="text-6xl font-bold opacity-90">{status}</p>
			<h1 class="text-3xl font-bold text-balance">{errorTitle}</h1>
			<p class="text-lg opacity-80">{errorMessage}</p>
			<p class="text-sm opacity-60">{helpMessage}</p>

			<div class="mt-4 flex flex-col gap-3 sm:flex-row">
				<button onclick={goBack} class="btn btn-ghost">
					<FluentArrowLeft24Regular class="size-5" />
					Go Back
				</button>
				<a href={resolve('/')} class="btn btn-primary">Go Home</a>
			</div>
		</div>
	</div>
</div>
