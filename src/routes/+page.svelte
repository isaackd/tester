<script lang="ts">
	import type { PageProps } from "./$types";
	import Steps from "./Steps.svelte";
	import Pricing from "./Pricing.svelte";
	import UseCases from "./UseCases.svelte";
	import Featured from "./Featured.svelte";
	import LastCTA from "./LastCTA.svelte";
	import AboveFold from "./AboveFold.svelte";
	import Customization from "./Customization.svelte";
	import Field from "./Field.svelte";

	let { data }: PageProps = $props();

	$effect(() => {
		window.addEventListener("dragover", (e) => {
			e.preventDefault();
		});
		window.addEventListener("drop", (e) => {
			e.preventDefault();
		});
	});
</script>

<svelte:head>
	<title>Instant Quote | Protomass 3D</title>
</svelte:head>

<main class="wrapper">
	<AboveFold />
	<Field />
	<Pricing />
	<Customization materialConfig={data.materialConfig} />
	<Steps />
	<UseCases />
	<Featured />
	<LastCTA />
</main>
