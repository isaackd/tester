<script>
	let { step = 1 } = $props();
</script>

<div class="root">
	<div class="step" class:active={step >= 1}>
		<div class="bar"></div>
		<span>1. Unit</span>
	</div>
	<div class="step" class:active={step >= 2}>
		<div class="bar"></div>
		<span>2. Material</span>
	</div>
	<div class="step" class:active={step >= 3}>
		<div class="bar"></div>
		<span>3. Quote</span>
	</div>
</div>

<style>
	.root {
		display: flex;
		width: 100%;
		gap: 0.5rem;
	}

	.step {
		width: 100%;

		font-weight: 500;
		font-size: 0.875rem;
	}
	.bar {
		width: 100%;
		height: 0.75rem;
		border-radius: 1rem;
		background-color: #f4f4f4;
		margin-bottom: 0.5rem;
	}

	.step.active {
		.bar {
			background-color: #080522;
		}
	}
</style>
