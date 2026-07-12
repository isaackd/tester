<script lang="ts">
	import ArrowBack from "~icons/ion/ArrowBack";
	import Close from "~icons/ion/Close";
	import QuoteProgress from "./QuoteProgress.svelte";
	import { resolve } from "$app/paths";

	let { canClose } = $props();
</script>

<div class="root">
	<button class="back">
		<a href={resolve("/")}>
			{#if canClose}
				<Close font-size={24} />
			{:else}
				<ArrowBack font-size={20} />
			{/if}
		</a>
	</button>
	<div class="text">Your instant quote</div>
</div>

<style>
	.root {
		position: relative;
		display: flex;
		align-items: center;
		/* justify-content: center; */
		width: 100%;
		margin-top: 1rem;
	}

	.back {
		position: absolute;
	}

	.text {
		width: 100%;
		text-align: center;
		font-weight: 500;
	}

	.back {
		padding: 0;
		background-color: transparent;
	}
</style>
