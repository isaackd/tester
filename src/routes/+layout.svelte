<script lang="ts">
	import "$lib/assets/global.css";
	import Footer from "$lib/Footer.svelte";
	import Header from "$lib/Header.svelte";

	let { data, children } = $props();
</script>

<svelte:head>
	<link rel="icon" href="/icon.svg" />
</svelte:head>

<Header {data} />

{@render children?.()}

<Footer />
