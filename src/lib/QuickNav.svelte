<script lang="ts">
	let { link, text } = $props();
	import ArrowBack from "~icons/ion/ArrowBack";
</script>

<div class="root">
	<button class="back">
		<a href={link}>
			<ArrowBack font-size={20} />
		</a>
	</button>
	<div class="text">{text}</div>
</div>

<style>
	.root {
		position: relative;
		display: flex;
		align-items: center;
		/* justify-content: center; */
		width: 100%;
		margin-top: 1rem;
		margin-bottom: 2rem;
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
