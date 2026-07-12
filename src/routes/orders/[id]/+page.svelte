<script lang="ts">
	import OrderDetailPage from "$lib/orders/OrderDetailPage.svelte";
	import type { PageProps } from "./$types";

	let { data, form }: PageProps = $props();
	const showAdminLink = $derived(data.session?.user?.isAdmin ?? false);
</script>

<svelte:head>
	<title>Order {data.order.publicId} | Protomass</title>
</svelte:head>

<OrderDetailPage
	order={data.order}
	materialConfig={data.materialConfig}
	viewer="customer"
	{showAdminLink}
	{form}
/>
