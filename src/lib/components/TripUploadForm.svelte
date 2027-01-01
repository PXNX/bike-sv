<script lang="ts">
	import { tick } from 'svelte';
	import IconSave from '~icons/fluent/save-20-regular';
	import IconMap from '~icons/fluent/map-20-regular';
	import IconUpload from '~icons/fluent/arrow-upload-20-regular';
	import IconCheck from '~icons/fluent/checkmark-circle-20-regular';
	import type { ParsedGPX } from '#lib/domain/gpx';

	interface Props {
		gpxData: ParsedGPX | null;
		tripName: string;
		startDate: string;
		startTime: string;
		averageSpeed: number;
		isPublic: boolean;
		saving: boolean;
		onSave: () => void;
		onFileUpload: (e: Event) => void;
		onFileDrop?: (file: File) => void;
		onReset?: () => void;
	}

	let {
		gpxData,
		tripName = $bindable(),
		startDate = $bindable(),
		startTime = $bindable(),
		averageSpeed = $bindable(20),
		isPublic = $bindable(),
		saving,
		onSave,
		onFileUpload,
		onFileDrop,
		onReset
	}: Props = $props();

	let dragging = $state(false);
	let fileInput = $state<HTMLInputElement | null>(null);
	let nameInput = $state<HTMLInputElement | null>(null);
	let wasLoaded = false;

	// Move focus into the next step instead of dropping it when the branch swaps.
	$effect(() => {
		const loaded = Boolean(gpxData);
		if (loaded === wasLoaded) return;
		wasLoaded = loaded;
		tick().then(() => (loaded ? nameInput : fileInput)?.focus());
	});

	const canSave = $derived(Boolean(tripName.trim() && startDate && startTime));
</script>

<form
	class="surface surface-body min-w-0"
	onsubmit={(e) => {
		e.preventDefault();
		if (canSave && !saving) onSave();
	}}
>
	<div class="flex items-start justify-between gap-2">
		<div class="flex items-center gap-3">
			<span class="icon-chip bg-primary/10 text-primary">
				<IconMap class="size-5" aria-hidden="true" />
			</span>
			<div>
				<h2 class="section-title">{gpxData ? 'Trip settings' : 'Upload a route'}</h2>
				<p class="text-base-content/70 mt-0.5 text-xs">
					{gpxData
						? 'Adjust when and how you ride'
						: 'Start with a GPX file from your route planner'}
				</p>
			</div>
		</div>
		{#if gpxData && onReset}
			<button type="button" class="btn btn-ghost btn-sm" onclick={onReset}>Start over</button>
		{/if}
	</div>

	<div class="mt-4 grid gap-4">
		{#if !gpxData}
			<div
				role="group"
				aria-label="GPX file upload"
				class="hover:border-primary/50 rounded-xl border border-dashed p-5 text-center transition-colors {dragging
					? 'border-primary bg-primary/10'
					: 'border-base-300 bg-base-200/40'}"
				ondragover={(e) => {
					if (!onFileDrop) return;
					e.preventDefault();
					dragging = true;
				}}
				ondragleave={() => (dragging = false)}
				ondrop={(e) => {
					if (!onFileDrop) return;
					e.preventDefault();
					dragging = false;
					const file = e.dataTransfer?.files?.[0];
					if (file) onFileDrop(file);
				}}
			>
				<span
					class="bg-primary/10 text-primary mx-auto flex size-12 items-center justify-center rounded-2xl"
				>
					<IconUpload class="size-6" aria-hidden="true" />
				</span>
				<p class="mt-3 text-sm font-semibold">
					{dragging ? 'Drop the GPX file to load it' : 'Drop your GPX route here'}
				</p>
				<p class="text-base-content/70 mx-auto mt-1 max-w-xs text-xs leading-relaxed">
					Parsed in your browser. Nothing leaves your device until you save the trip.
				</p>
				<div class="mt-4">
					<label class="label justify-center text-xs font-medium" for="gpx-file">GPX file</label>
					<input
						id="gpx-file"
						bind:this={fileInput}
						type="file"
						accept=".gpx"
						onchange={onFileUpload}
						class="file-input file-input-sm w-full"
					/>
				</div>
			</div>
		{:else}
			<div class="space-y-2">
				<div
					class="border-success/30 bg-success/10 flex items-center gap-2 rounded-xl border px-3 py-2 text-sm"
					role="status"
				>
					<IconCheck class="text-success size-4 shrink-0" aria-hidden="true" />
					<span>
						Route loaded
						<span class="text-base-content/70">
							· {gpxData.points.length.toLocaleString()} points
						</span>
					</span>
				</div>
				<label class="label text-xs font-medium" for="gpx-file">Replace GPX route</label>
				<input
					id="gpx-file"
					bind:this={fileInput}
					type="file"
					accept=".gpx"
					onchange={onFileUpload}
					class="file-input file-input-sm w-full"
				/>
			</div>

			<div>
				<label class="label text-xs font-medium" for="trip-name">Trip name</label>
				<input
					id="trip-name"
					bind:this={nameInput}
					type="text"
					maxlength="120"
					bind:value={tripName}
					class="input input-sm w-full"
					placeholder="My bike trip"
				/>
			</div>

			<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
				<div>
					<label class="label text-xs font-medium" for="trip-start-date">Start date</label>
					<input
						id="trip-start-date"
						type="date"
						bind:value={startDate}
						class="input input-sm w-full"
					/>
				</div>
				<div>
					<label class="label text-xs font-medium" for="trip-start-time">Start time</label>
					<input
						id="trip-start-time"
						type="time"
						bind:value={startTime}
						class="input input-sm w-full"
					/>
				</div>
			</div>

			<div>
				<label class="label text-xs font-medium" for="trip-average-speed">
					Average speed
					<span class="badge badge-ghost badge-sm font-mono">{averageSpeed} km/h</span>
				</label>
				<input
					id="trip-average-speed"
					type="range"
					min="8"
					max="35"
					step="1"
					bind:value={averageSpeed}
					aria-valuetext={`${averageSpeed} km/h`}
					class="range range-primary range-sm"
				/>
			</div>

			<label class="label cursor-pointer justify-start gap-2 py-1">
				<input type="checkbox" bind:checked={isPublic} class="checkbox checkbox-sm" />
				<span class="label-text text-sm">Make trip public (shareable link)</span>
			</label>

			{#if !canSave && !saving}
				<p class="text-base-content/70 text-xs">Enter a trip name, start date and time to save.</p>
			{/if}

			<button
				type="submit"
				disabled={saving || !canSave}
				class="btn btn-primary btn-sm min-h-10 w-full gap-2"
			>
				<IconSave class="size-4" aria-hidden="true" />
				{saving ? 'Saving…' : 'Save trip'}
			</button>
		{/if}
	</div>
</form>
