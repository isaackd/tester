<script lang="ts">
	import OrderDetailPage from "$lib/orders/OrderDetailPage.svelte";
	import type { PageProps } from "./$types";

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>Order {data.order.publicId} | Protomass Admin</title>
</svelte:head>

<OrderDetailPage
	order={data.order}
	auditEvents={data.auditEvents}
	packingDetails={data.packingDetails}
	materialConfig={data.materialConfig}
	viewer="admin"
	{form}
/>
