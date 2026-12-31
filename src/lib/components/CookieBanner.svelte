<script lang="ts">
	import { resolve } from '$app/paths';
	import { onMount } from 'svelte';
	import IconShield from '~icons/fluent/shield-checkmark-20-regular';

	const STORAGE_KEY = 'cookie-consent';

	let visible = $state(false);

	onMount(() => {
		visible = localStorage.getItem(STORAGE_KEY) === null;
	});

	function choose(value: 'accepted' | 'declined') {
		localStorage.setItem(STORAGE_KEY, value);
		visible = false;
	}
</script>

{#if visible}
	<div class="fixed inset-x-0 bottom-0 z-50 p-3 sm:p-5" role="dialog" aria-label="Cookie consent">
		<div
			class="surface shadow-pop mx-auto flex max-w-3xl flex-col gap-3 p-4 transition-all duration-300 sm:flex-row sm:items-center sm:gap-4 sm:p-5 starting:translate-y-4 starting:opacity-0"
		>
			<span
				class="bg-primary/10 text-primary flex size-10 shrink-0 items-center justify-center rounded-xl"
			>
				<IconShield class="size-5" aria-hidden="true" />
			</span>
			<div class="min-w-0 flex-1">
				<h2 class="text-sm font-semibold">This website uses cookies</h2>
				<p class="text-base-content/70 mt-1 text-sm leading-relaxed">
					We use a necessary session cookie to keep you signed in, and local storage to remember
					this choice. Details in the
					<a href={resolve('/privacy-policy')} class="link link-primary">privacy policy</a>.
				</p>
			</div>
			<div class="flex shrink-0 gap-2">
				<button type="button" class="btn btn-ghost btn-sm" onclick={() => choose('declined')}>
					Decline
				</button>
				<button type="button" class="btn btn-primary btn-sm" onclick={() => choose('accepted')}>
					Accept
				</button>
			</div>
		</div>
	</div>
{/if}
