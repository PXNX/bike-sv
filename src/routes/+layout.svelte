<script lang="ts">
	import CookieBanner from '$lib/components/CookieBanner.svelte';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { browser } from '$app/environment';
	import { onNavigate } from '$app/navigation';
	import IconBike from '~icons/fluent/vehicle-bicycle-20-regular';
	import '../app.css';

	let { children } = $props();

	// Cross-fade client-side navigations with the View Transitions API where supported.
	if (browser) {
		onNavigate((navigation) => {
			if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches)
				return;

			return new Promise<void>((resolveNavigation) => {
				document.startViewTransition(async () => {
					resolveNavigation();
					await navigation.complete;
				});
			});
		});
	}

	const links = [
		{ href: '/', path: '/', label: 'Home' },
		{ href: '/(authorized)/trips', path: '/trips', label: 'Plan a trip' },
		{ href: '/about', path: '/about', label: 'About' }
	] as const;

	function isActive(path: string) {
		return path === '/' ? page.url.pathname === '/' : page.url.pathname.startsWith(path);
	}
</script>

<div class="bg-base-200 flex min-h-dvh flex-col">
	<header
		class="site-header border-base-300 bg-base-100/95 sticky top-0 z-40 border-b backdrop-blur"
	>
		<div class="mx-auto flex h-14 w-full max-w-7xl items-center gap-2 px-4">
			<a href={resolve('/')} class="flex items-center gap-2 font-semibold">
				<IconBike class="text-primary size-6" />
				<span>Bike Trip Weather</span>
			</a>

			<nav class="ml-auto flex items-center gap-1" aria-label="Main navigation">
				{#each links as link (link.href)}
					<a
						href={resolve(link.href)}
						class="btn btn-sm btn-ghost"
						class:btn-active={isActive(link.path)}
						aria-current={isActive(link.path) ? 'page' : undefined}
					>
						{link.label}
					</a>
				{/each}
			</nav>
		</div>
	</header>

	<main class="flex-1">
		{@render children()}
	</main>

	<footer class="border-base-300 text-base-content/60 border-t py-6 text-center text-xs">
		<p>Weather by Open-Meteo · Maps by OpenStreetMap</p>
		<a class="link mt-1 inline-block" href={resolve('/privacy-policy')}>Privacy policy</a>
	</footer>
</div>

<CookieBanner />
