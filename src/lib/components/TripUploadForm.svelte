<script lang="ts">
	import IconSave from '~icons/fluent/save-20-regular';
	import IconMap from '~icons/fluent/map-20-regular';
	import IconUpload from '~icons/fluent/arrow-upload-20-regular';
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
		onReset
	}: Props = $props();
</script>

<div class="surface surface-body">
	<div class="flex items-start justify-between gap-2">
		<div class="flex items-center gap-3">
			<span class="icon-chip bg-primary/10 text-primary">
				<IconMap class="size-5" aria-hidden="true" />
			</span>
			<div>
				<h2 class="section-title">{gpxData ? 'Trip settings' : 'Upload a route'}</h2>
				<p class="text-base-content/65 mt-0.5 text-xs">
					{gpxData
						? 'Adjust when and how you ride'
						: 'Start with a GPX file from your route planner'}
				</p>
			</div>
		</div>
		{#if gpxData && onReset}
			<button type="button" class="btn btn-ghost btn-xs" onclick={onReset}>Start over</button>
		{/if}
	</div>

	<div class="mt-4 grid gap-4">
		{#if !gpxData}
			<div
				class="border-base-300 bg-base-200/40 hover:border-primary/50 rounded-xl border border-dashed p-5 text-center transition-colors"
			>
				<span
					class="bg-primary/10 text-primary mx-auto flex size-12 items-center justify-center rounded-2xl"
				>
					<IconUpload class="size-6" aria-hidden="true" />
				</span>
				<p class="mt-3 text-sm font-semibold">Drop in your GPX route</p>
				<p class="text-base-content/65 mx-auto mt-1 max-w-xs text-xs leading-relaxed">
					Parsed in your browser. Nothing leaves your device until you save the trip.
				</p>
				<div class="mt-4">
					<label class="label justify-center text-xs font-medium" for="gpx-file">GPX File</label>
					<input
						id="gpx-file"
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
				>
					<span
						class="text-success bg-success/15 flex size-5 items-center justify-center rounded-full text-xs font-bold"
						aria-hidden="true"
					>
						✓
					</span>
					Route loaded
				</div>
				<label class="label text-xs font-medium" for="gpx-file">Replace GPX route</label>
				<input
					id="gpx-file"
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
					class="range range-primary range-sm"
				/>
			</div>

			<label class="label cursor-pointer justify-start gap-2 py-1">
				<input type="checkbox" bind:checked={isPublic} class="checkbox checkbox-sm" />
				<span class="label-text text-sm">Make trip public (shareable link)</span>
			</label>

			<button
				type="button"
				onclick={onSave}
				disabled={saving || !tripName || !startDate || !startTime}
				class="btn btn-primary btn-sm w-full gap-2"
			>
				<IconSave class="size-4" aria-hidden="true" />
				{saving ? 'Saving…' : 'Save Trip'}
			</button>

			<dl class="grid grid-cols-3 gap-2 text-center">
				<div class="stat-tile">
					<dt class="text-base-content/60 text-[0.65rem] font-medium tracking-wide uppercase">
						Distance
					</dt>
					<dd class="mt-1 text-sm font-semibold tabular-nums">
						{gpxData.totalDistanceKm.toFixed(1)} km
					</dd>
				</div>
				{#if gpxData.elevation.hasElevation}
					<div class="stat-tile">
						<dt class="text-base-content/60 text-[0.65rem] font-medium tracking-wide uppercase">
							Ascent
						</dt>
						<dd class="mt-1 text-sm font-semibold tabular-nums">
							{Math.round(gpxData.elevation.gain)} m
						</dd>
					</div>
				{/if}
				<div class="stat-tile">
					<dt class="text-base-content/60 text-[0.65rem] font-medium tracking-wide uppercase">
						Points
					</dt>
					<dd class="mt-1 text-sm font-semibold tabular-nums">{gpxData.points.length}</dd>
				</div>
			</dl>
		{/if}
	</div>
</div>
