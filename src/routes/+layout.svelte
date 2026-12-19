<script lang="ts">
	import CookieBanner from '#lib/components/CookieBanner.svelte';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { browser } from '$app/env';
	import { onNavigate } from '$app/navigation';
	import IconBike from '~icons/fluent/vehicle-bicycle-20-regular';
	import '../app.css';

	let { data, children } = $props();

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

<a
	href="#main-content"
	class="bg-base-100 sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:p-3"
>
	Skip to content
</a>

<div class="bg-base-200 flex min-h-dvh flex-col">
	<header
		class="site-header border-base-300 bg-base-100/95 sticky top-0 z-40 border-b backdrop-blur"
	>
		<div class="mx-auto flex h-14 w-full max-w-7xl items-center gap-2 px-3 sm:px-4">
			<a href={resolve('/')} class="flex min-w-0 items-center gap-2 font-semibold">
				<IconBike class="text-primary size-6 shrink-0" />
				<span class="hidden truncate sm:inline">Bike Trip Weather</span>
			</a>

			<nav class="ml-auto flex items-center gap-0.5 sm:gap-1" aria-label="Main navigation">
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
				{#if data.user?.isAdmin}
					<a
						href={resolve('/admin')}
						class="btn btn-sm btn-ghost"
						class:btn-active={isActive('/admin')}
						aria-current={isActive('/admin') ? 'page' : undefined}
					>
						Admin
					</a>
				{/if}
				{#if data.user}
					<details class="dropdown dropdown-end">
						<summary class="btn btn-sm btn-ghost max-w-32">
							<span class="truncate">{data.user.name}</span>
						</summary>
						<ul class="dropdown-content menu bg-base-100 rounded-box z-50 mt-2 w-56 p-2 shadow">
							<li class="menu-title truncate">{data.user.email}</li>
							<li><a href={resolve('/(authorized)/auth/logout')}>Log out</a></li>
						</ul>
					</details>
				{:else}
					<a href={resolve('/auth/login')} class="btn btn-sm btn-primary">Sign in</a>
				{/if}
			</nav>
		</div>
	</header>

	<main id="main-content" class="flex-1">
		{@render children()}
	</main>

	<footer class="border-base-300 text-base-content/60 border-t py-6 text-center text-xs">
		<p>Weather by Open-Meteo · Maps by OpenStreetMap</p>
		<a class="link mt-1 inline-block" href={resolve('/privacy-policy')}>Privacy policy</a>
	</footer>
</div>

<CookieBanner />
