<!-- src/lib/components/TripUploadForm.svelte -->
<script lang="ts">
	import IconSave from '~icons/fluent/save-20-regular';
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

<div class="card bg-base-100 border-base-300 border">
	<div class="card-body p-4">
		<div class="mb-2 flex items-center justify-between gap-2">
			<h2 class="card-title text-base md:text-lg">Trip Settings</h2>
			{#if gpxData && onReset}
				<button class="btn btn-ghost btn-xs" onclick={onReset}>Start over</button>
			{/if}
		</div>

		<div class="grid grid-cols-1 gap-3">
			<div>
				<label class="label" for="gpx-file">GPX File</label>
				<input
					id="gpx-file"
					type="file"
					accept=".gpx"
					onchange={onFileUpload}
					class="file-input file-input-bordered file-input-sm w-full"
				/>
			</div>

			{#if gpxData}
				<div>
					<label class="label" for="trip-name">Trip Name</label>
					<input
						id="trip-name"
						type="text"
						maxlength="120"
						bind:value={tripName}
						class="input input-bordered input-sm"
						placeholder="My bike trip"
					/>
				</div>

				<div class="grid grid-cols-2 gap-2">
					<div>
						<label class="label" for="trip-start-date">Start Date</label>
						<input
							id="trip-start-date"
							type="date"
							bind:value={startDate}
							class="input input-bordered input-sm"
						/>
					</div>

					<div>
						<label class="label" for="trip-start-time">Start Time</label>
						<input
							id="trip-start-time"
							type="time"
							bind:value={startTime}
							class="input input-bordered input-sm"
						/>
					</div>
				</div>

				<div>
					<label class="label" for="trip-average-speed">
						Average speed
						<span class="font-mono opacity-60">{averageSpeed} km/h</span>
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

				<label class="label cursor-pointer justify-start gap-2 py-2">
					<input type="checkbox" bind:checked={isPublic} class="checkbox checkbox-sm" />
					<span class="label-text text-sm">Make trip public (shareable link)</span>
				</label>

				<button
					onclick={onSave}
					disabled={saving || !tripName || !startDate || !startTime}
					class="btn btn-primary btn-sm w-full"
				>
					<IconSave />
					{saving ? 'Saving...' : 'Save Trip'}
				</button>

				<div class="stats stats-vertical md:stats-horizontal text-sm shadow-sm">
					<div class="stat p-3">
						<div class="stat-title text-xs">Distance</div>
						<div class="stat-value text-lg">{gpxData.totalDistanceKm.toFixed(1)} km</div>
					</div>
					{#if gpxData.elevation.hasElevation}
						<div class="stat p-3">
							<div class="stat-title text-xs">Ascent</div>
							<div class="stat-value text-lg">{Math.round(gpxData.elevation.gain)} m</div>
						</div>
					{/if}
					<div class="stat p-3">
						<div class="stat-title text-xs">Points</div>
						<div class="stat-value text-lg">{gpxData.points.length}</div>
					</div>
				</div>
			{/if}
		</div>
	</div>
</div>
