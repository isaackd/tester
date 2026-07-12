<script lang="ts">
	interface Props {
		percent: number;
		height?: string;
		doneColor?: string;
		remainingColor?: string;
	}

	let { percent, height = "10px", doneColor = "orange", remainingColor = "gray" }: Props = $props();

	let doneWidth = $derived(Math.max(0, Math.min(percent, 100)));
</script>

<div class="bar" style="height: {height}">
	<div class="done" style="width: {doneWidth}%; background-color: {doneColor}"></div>
	<div class="remaining" style="background-color: {remainingColor}"></div>
</div>

<style>
	.bar {
		display: flex;
		flex-flow: row nowrap;
		width: 100%;
		border-radius: 100px;
		overflow: hidden;
	}
	.done {
		height: 100%;
		transition: width 500ms cubic-bezier(0.075, 0.82, 0.165, 1);
	}

	.remaining {
		flex: 1;
		height: 100%;
	}
</style>
