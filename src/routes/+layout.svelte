<script lang="ts">
	import CookieBanner from '#lib/components/CookieBanner.svelte';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { browser } from '$app/env';
	import { onNavigate } from '$app/navigation';
	import IconBike from '~icons/fluent/vehicle-bicycle-20-regular';
	import IconHome from '~icons/fluent/home-20-regular';
	import IconMap from '~icons/fluent/map-20-regular';
	import IconInfo from '~icons/fluent/info-20-regular';
	import IconSettings from '~icons/fluent/settings-20-regular';
	import IconChevronDown from '~icons/fluent/chevron-down-20-regular';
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
		{ href: '/', path: '/', label: 'Home', icon: IconHome },
		{ href: '/(authorized)/trips', path: '/trips', label: 'Plan a trip', icon: IconMap },
		{ href: '/about', path: '/about', label: 'About', icon: IconInfo }
	] as const;

	function isActive(path: string) {
		return path === '/' ? page.url.pathname === '/' : page.url.pathname.startsWith(path);
	}

	function initials(name: string) {
		return (
			name
				.split(/\s+/)
				.filter(Boolean)
				.slice(0, 2)
				.map((part) => part[0])
				.join('')
				.toUpperCase() || '?'
		);
	}
</script>

<a
	href="#main-content"
	class="focus:bg-primary focus:text-primary-content sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-lg focus:px-4 focus:py-2 focus:font-semibold"
>
	Skip to content
</a>

<div class="flex min-h-dvh flex-col">
	<header
		class="site-header border-base-300 bg-base-200/80 sticky top-0 z-40 border-b backdrop-blur-xl"
	>
		<div
			class="page-container flex flex-wrap items-center gap-x-4 gap-y-2 py-2.5 md:h-16 md:flex-nowrap md:py-0"
		>
			<a
				href={resolve('/')}
				class="group flex min-w-0 items-center gap-2.5"
				aria-label="Bike Trip Weather"
			>
				<span
					class="bg-primary/15 text-primary ring-primary/25 group-hover:bg-primary/20 flex size-9 shrink-0 items-center justify-center rounded-xl ring-1 transition-colors"
				>
					<IconBike class="size-5" aria-hidden="true" />
				</span>
				<span class="flex min-w-0 flex-col leading-none">
					<span class="truncate text-sm font-bold tracking-tight">Bike Trip</span>
					<span class="text-base-content/60 text-xs font-semibold tracking-[0.18em] uppercase">
						Weather
					</span>
				</span>
			</a>

			<nav
				class="order-3 -mx-1 flex w-full items-center gap-1 overflow-x-auto px-1 pb-1 md:order-none md:mx-0 md:ml-4 md:w-auto md:overflow-visible md:pb-0"
				aria-label="Main navigation"
			>
				{#each links as link (link.href)}
					{@const Icon = link.icon}
					<a
						href={resolve(link.href)}
						class="btn btn-sm min-h-10 gap-1.5 rounded-full border-0 px-3"
						class:btn-primary={isActive(link.path)}
						class:btn-ghost={!isActive(link.path)}
						aria-current={isActive(link.path) ? 'page' : undefined}
					>
						<Icon class="size-4" aria-hidden="true" />
						{link.label}
					</a>
				{/each}
				{#if data.user?.isAdmin}
					<a
						href={resolve('/admin')}
						class="btn btn-sm min-h-10 gap-1.5 rounded-full border-0 px-3"
						class:btn-primary={isActive('/admin')}
						class:btn-ghost={!isActive('/admin')}
						aria-current={isActive('/admin') ? 'page' : undefined}
					>
						<IconSettings class="size-4" aria-hidden="true" />
						Admin
					</a>
				{/if}
			</nav>

			<div class="ml-auto flex items-center gap-1.5">
				{#if data.user}
					<details class="dropdown dropdown-end">
						<summary
							class="btn btn-sm btn-ghost min-h-10 max-w-44 gap-2 rounded-full pr-2"
							aria-label={`${initials(data.user.name)} — account menu for ${data.user.name}`}
						>
							<span
								class="bg-primary/15 text-primary flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold"
							>
								{initials(data.user.name)}
							</span>
							<span class="hidden truncate sm:inline">{data.user.name}</span>
							<IconChevronDown class="size-4 opacity-70" aria-hidden="true" />
						</summary>
						<ul
							class="dropdown-content menu bg-base-100 rounded-box shadow-pop border-base-300 z-50 mt-2 w-60 border p-2"
						>
							<li class="menu-title">
								<span class="text-base-content/70 text-xs">{data.user.name}</span>
							</li>
							<li class="menu-title -mt-1">
								<span class="text-base-content/60 truncate text-xs">{data.user.email}</span>
							</li>
							<li class="border-base-300 mt-1 border-t pt-1">
								<a href={resolve('/(authorized)/auth/logout')}>Log out</a>
							</li>
						</ul>
					</details>
				{:else}
					<a href={resolve('/auth/login')} class="btn btn-sm btn-primary rounded-full px-4">
						Sign in
					</a>
				{/if}
			</div>
		</div>
	</header>

	<main id="main-content" tabindex="-1" class="flex-1">
		{@render children()}
	</main>

	<footer class="border-base-300 bg-base-100/50 mt-16 border-t">
		<div class="page-container grid gap-8 py-10 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr]">
			<div class="max-w-sm">
				<div class="flex items-center gap-2.5">
					<span
						class="bg-primary/15 text-primary flex size-8 items-center justify-center rounded-xl"
					>
						<IconBike class="size-4" aria-hidden="true" />
					</span>
					<span class="font-semibold">Bike Trip Weather</span>
				</div>
				<p class="text-base-content/70 mt-3 text-sm leading-relaxed">
					Plan rides around the weather: upload a GPX route, check forecasts along the way, and
					dress for the conditions.
				</p>
			</div>

			<div>
				<h2 class="text-base-content/60 text-xs font-semibold tracking-[0.18em] uppercase">
					Explore
				</h2>
				<ul class="mt-3 space-y-2 text-sm">
					<li>
						<a class="link link-hover text-base-content/80" href={resolve('/(authorized)/trips')}>
							Plan a trip
						</a>
					</li>
					<li>
						<a class="link link-hover text-base-content/80" href={resolve('/about')}> About </a>
					</li>
					{#if !data.user}
						<li>
							<a class="link link-hover text-base-content/80" href={resolve('/auth/login')}>
								Sign in
							</a>
						</li>
					{/if}
				</ul>
			</div>

			<div>
				<h2 class="text-base-content/60 text-xs font-semibold tracking-[0.18em] uppercase">
					Data &amp; privacy
				</h2>
				<ul class="mt-3 space-y-2 text-sm">
					<li>
						<a class="link link-hover text-base-content/80" href={resolve('/privacy-policy')}>
							Privacy policy
						</a>
					</li>
					<li>
						<a
							class="link link-hover text-base-content/80 inline-block py-1"
							href="https://open-meteo.com/"
							target="_blank"
							rel="noopener noreferrer"
						>
							Open-Meteo weather<span class="sr-only"> (opens in a new tab)</span>
						</a>
					</li>
					<li>
						<a
							class="link link-hover text-base-content/80 inline-block py-1"
							href="https://www.openstreetmap.org/copyright"
							target="_blank"
							rel="noopener noreferrer"
						>
							OpenStreetMap maps<span class="sr-only"> (opens in a new tab)</span>
						</a>
					</li>
				</ul>
			</div>
		</div>

		<div class="border-base-300 border-t">
			<div
				class="page-container text-base-content/70 flex flex-col gap-1 py-4 text-xs sm:flex-row sm:items-center sm:justify-between"
			>
				<p>Built for planning rides around the weather.</p>
			</div>
		</div>
	</footer>
</div>

<CookieBanner />
