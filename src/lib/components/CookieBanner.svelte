<script lang="ts">
	import { resolve } from '$app/paths';
	import { onMount } from 'svelte';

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
	<div class="fixed inset-x-0 bottom-0 z-50 p-4 sm:p-6" role="dialog" aria-label="Cookie consent">
		<div
			class="alert bg-base-100 border-base-300 mx-auto max-w-3xl shadow-lg transition-all duration-300 starting:translate-y-4 starting:opacity-0"
		>
			<div class="flex-1">
				<h3 class="font-semibold">This website uses cookies</h3>
				<p class="mt-1 text-sm opacity-70">
					By using this site, you agree with our use of cookies.
					<a href={resolve('/privacy-policy')} class="link">Privacy policy</a>
				</p>
			</div>
			<div class="flex gap-2">
				<button class="btn btn-ghost btn-sm" onclick={() => choose('declined')}> Decline </button>
				<button class="btn btn-primary btn-sm" onclick={() => choose('accepted')}> Accept </button>
			</div>
		</div>
	</div>
{/if}
