<script lang="ts">
	let { title, description, onclick, tags, selected = false } = $props();

	import Checkmark from "~icons/ion/CheckmarkCircle";
</script>

<button type="button" class="root" class:selected {onclick}>
	<div class="header">
		<span class="material-title">{title}</span>
		{#if selected}
			<Checkmark font-size={18} />
		{/if}
	</div>
	<p class="description">
		{description}
	</p>

	<div class="tag-row">
		{#each tags as tag}
			<span class="tag">{tag}</span>
		{/each}
	</div>
</button>

<style>
	.root {
		width: 100%;
		padding: 1rem;
		border: 1px solid #e2e8f0;
		border-radius: 1rem;
		background: #ffffff;
		color: #0f172a;
		box-shadow: 0 10px 24px rgba(15, 23, 42, 0.04);
		text-align: left;
		font: inherit;
		cursor: pointer;
		transition:
			160ms background-color,
			160ms border-color,
			160ms box-shadow;
	}

	.root.selected {
		border-color: #2563eb;
		background: #eff6ff;
	}

	.header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		margin-bottom: 0.45rem;
	}

	.material-title {
		font-size: 1rem;
		font-weight: 850;
	}

	.description {
		margin: 0;
		color: #475569;
		font-size: 0.92rem;
		line-height: 1.5;
		display: -webkit-box;
		line-clamp: 2;
		-webkit-line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}

	.tag-row {
		margin-top: 0.75rem;
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem;
	}

	.tag {
		font-size: 0.75rem;
		background: #eff6ff;
		color: #1d4ed8;
		padding: 0.28rem 0.55rem;
		border-radius: 1rem;
		font-weight: 700;
	}
</style>
