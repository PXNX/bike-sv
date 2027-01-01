<script lang="ts">
	import IconShirt from '~icons/fluent/shirt-20-regular';
	import IconSunny from '~icons/fluent/weather-sunny-20-regular';
	import IconWarning from '~icons/fluent/warning-20-regular';
	import IconChevronDown from '~icons/fluent/chevron-down-20-regular';
	import IconChevronUp from '~icons/fluent/chevron-up-20-regular';
	import type { ClothingRecommendation } from '#lib/utils/clothing';

	interface Props {
		recommendations: ClothingRecommendation[];
		expanded?: boolean;
		onToggle?: () => void;
	}

	let { recommendations, expanded = true, onToggle }: Props = $props();
	const open = $derived(!onToggle || expanded);
	const uid = $props.id();
	const panelId = `clothing-${uid}`;

	function getCategoryIcon(category: string) {
		if (category.includes('Sun')) return IconSunny;
		if (category.includes('Safety') || category.includes('Warning')) return IconWarning;
		return IconShirt;
	}

	function getCategoryTone(category: string): string {
		if (category.includes('Safety') || category.includes('Warning'))
			return 'bg-error/10 text-error';
		if (category.includes('Base')) return 'bg-info/10 text-info';
		if (category.includes('Outer')) return 'bg-primary/10 text-primary';
		if (category.includes('Accessories')) return 'bg-secondary/10 text-secondary';
		if (category.includes('Sun')) return 'bg-sun/15 text-sun';
		return 'bg-base-200 text-base-content/70';
	}
</script>

<div class="surface surface-body">
	{#if onToggle}
		<h2 class="section-title">
			<button
				type="button"
				onclick={onToggle}
				class="flex w-full items-center justify-between gap-2 text-left"
				aria-expanded={open}
				aria-controls={panelId}
			>
				<span class="flex items-center gap-3">
					<span class="icon-chip bg-primary/10 text-primary">
						<IconShirt class="size-5" aria-hidden="true" />
					</span>
					<span>Clothing</span>
				</span>
				{#if open}
					<IconChevronUp class="text-base-content/60 size-5" aria-hidden="true" />
				{:else}
					<IconChevronDown class="text-base-content/60 size-5" aria-hidden="true" />
				{/if}
			</button>
		</h2>
	{:else}
		<div class="flex items-center gap-3">
			<span class="icon-chip bg-primary/10 text-primary">
				<IconShirt class="size-5" aria-hidden="true" />
			</span>
			<h2 class="section-title">Clothing Recommendations</h2>
		</div>
	{/if}

	<div id={panelId} hidden={!open} class="mt-4 space-y-2.5">
		{#each recommendations as rec, i (i)}
			{@const CategoryIcon = getCategoryIcon(rec.category)}
			<div class="border-base-300 bg-base-200/40 rounded-xl border p-3.5">
				<div class="flex items-center gap-2.5">
					<span class="icon-chip size-8 rounded-lg {getCategoryTone(rec.category)}">
						<CategoryIcon class="size-4" aria-hidden="true" />
					</span>
					<h3 class="text-sm font-semibold">{rec.category}</h3>
				</div>

				<p class="text-base-content/70 mt-2 text-sm leading-relaxed">{rec.reason}</p>

				<div class="mt-2.5 flex flex-wrap gap-1.5">
					{#each rec.items as item, j (j)}
						<span class="badge badge-ghost badge-sm font-normal">{item}</span>
					{/each}
				</div>
			</div>
		{/each}
	</div>
</div>
