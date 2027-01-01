<script lang="ts">
	import IconShield from '~icons/fluent/shield-checkmark-20-regular';

	const sections = [
		{ id: 'coverage', label: 'What this policy covers' },
		{ id: 'data', label: 'Data we process' },
		{ id: 'why', label: 'Why we process it' },
		{ id: 'third-parties', label: 'Third-party services' },
		{ id: 'cookies', label: 'Cookies and local storage' },
		{ id: 'retention', label: 'Retention' },
		{ id: 'rights', label: 'Your rights' },
		{ id: 'security', label: 'Security' },
		{ id: 'complaints', label: 'Complaints' }
	] as const;
</script>

<svelte:head>
	<title>Privacy Policy | Bike Trip Weather Analyzer</title>
	<meta name="description" content="How the Bike Trip Weather Analyzer handles your data." />
</svelte:head>

<div class="page-container py-8 md:py-12">
	<div class="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[220px_minmax(0,1fr)] lg:items-start">
		<aside class="hidden lg:sticky lg:top-24 lg:block" aria-label="Privacy policy sidebar">
			<p class="eyebrow">Legal</p>
			<nav aria-label="Privacy policy sections" class="mt-3 hidden space-y-1 text-sm lg:block">
				{#each sections as section (section.id)}
					<a
						class="text-base-content/70 hover:bg-base-300/60 hover:text-base-content block rounded-lg px-3 py-2 transition-colors"
						href={`#${section.id}`}
					>
						{section.label}
					</a>
				{/each}
			</nav>
			<div
				class="border-base-300 bg-base-200/50 mt-4 hidden items-center gap-2 rounded-xl border p-3 text-xs lg:flex"
			>
				<IconShield class="text-success size-4 shrink-0" aria-hidden="true" />
				<span class="text-base-content/70">
					Your routes stay in your browser until you save a trip.
				</span>
			</div>
		</aside>

		<article class="surface surface-body min-w-0">
			<details class="surface surface-body mb-4 lg:hidden">
				<summary class="cursor-pointer text-sm font-semibold">On this page</summary>
				<nav aria-label="Privacy policy sections" class="mt-3 grid gap-1 text-sm">
					{#each sections as section (section.id)}
						<a
							class="text-base-content/70 hover:bg-base-300/60 hover:text-base-content block rounded-lg px-2 py-2 transition-colors"
							href={`#${section.id}`}
						>
							{section.label}
						</a>
					{/each}
				</nav>
			</details>
			<div
				class="prose prose-invert prose-sm sm:prose-base prose-headings:tracking-tight max-w-[68ch]"
			>
				<h1>Privacy Policy</h1>
				<p class="text-base-content/70 text-sm">
					<strong>Effective date:</strong> 15 December 2026
				</p>

				<h2 id="coverage">1. What this policy covers</h2>
				<p>
					This policy explains which data the Bike Trip Weather Analyzer processes, why, and which
					third-party services are involved. It applies to this website only.
				</p>

				<h2 id="data">2. Data we process</h2>
				<ul>
					<li>
						<strong>Account data.</strong> When you sign in with Google we receive your name, email address
						and profile picture. A session cookie keeps you signed in.
					</li>
					<li>
						<strong>Trip data.</strong> If you save a trip we store the trip name, start time, GPX route,
						pauses and whether the trip is public. Public trips can be opened by anyone with the link.
					</li>
					<li>
						<strong>Local preferences.</strong> Your cookie-consent choice is kept in your browser's local
						storage. It is not sent to us.
					</li>
				</ul>
				<p>
					Uploaded GPX files are parsed in your browser. Nothing is stored on the server unless you
					press “Save Trip”.
				</p>

				<h2 id="why">3. Why we process it</h2>
				<ul>
					<li>To provide the service: showing your trip, weather and recommendations.</li>
					<li>To keep you signed in (session cookie).</li>
					<li>To store and share trips you choose to save.</li>
				</ul>
				<p>
					The legal basis is the performance of the service you requested (Article 6(1)(b) GDPR),
					and your consent where a cookie banner asks for it (Article 6(1)(a) GDPR).
				</p>

				<h2 id="third-parties">4. Third-party services</h2>
				<p>Depending on what you do, the following services may receive data:</p>
				<ul>
					<li>
						<strong>Google</strong> – sign-in (OAuth). Google processes your account data under
						<a
							class="link"
							href="https://policies.google.com/privacy"
							target="_blank"
							rel="noopener noreferrer"
						>
							Google's privacy policy<span class="sr-only"> (opens in a new tab)</span>
						</a>.
					</li>
					<li>
						<strong>Open-Meteo</strong> – weather data. The coordinates and dates of the midpoint of
						your route are sent to
						<a
							class="link"
							href="https://open-meteo.com/en/terms"
							target="_blank"
							rel="noopener noreferrer"
						>
							Open-Meteo<span class="sr-only"> (opens in a new tab)</span>
						</a>.
					</li>
					<li>
						<strong>OpenStreetMap / CyclOSM</strong> – map tiles. Loading the map sends your IP address
						and the map area you are viewing to their tile servers.
					</li>
					<li>
						<strong>Hosting provider</strong> – serves this website and stores the database that contains
						your account and saved trips.
					</li>
				</ul>

				<h2 id="cookies">5. Cookies and local storage</h2>
				<p>
					We use one strictly necessary cookie for your login session, and local storage for your
					cookie-consent choice. No advertising or analytics cookies are set by this app.
				</p>

				<h2 id="retention">6. Retention</h2>
				<p>
					Saved trips are kept until you delete them or your account is removed. Session data
					expires after 30 days of inactivity.
				</p>

				<h2 id="rights">7. Your rights</h2>
				<p>
					Under the GDPR you have the right to access, rectify, erase or restrict the processing of
					your data, to data portability, to object, and to withdraw consent at any time. To
					exercise them, contact the operator of this website.
				</p>

				<h2 id="security">8. Security</h2>
				<p>
					We use appropriate technical measures to protect your data, including signed session
					tokens and encrypted transport (HTTPS). No system is perfectly secure, though.
				</p>

				<h2 id="complaints">9. Complaints</h2>
				<p>
					If you believe your data protection rights have been violated, you can lodge a complaint
					with your local data protection authority.
				</p>
			</div>
		</article>
	</div>
</div>
