<script lang="ts">
	import { goto, invalidateAll } from "$app/navigation";
	import { authClient } from "$lib/authClient";
	import { onMount } from "svelte";

	let signingOut = false;

	async function handleSignOut() {
		if (signingOut) return;

		signingOut = true;

		await authClient.signOut({
			fetchOptions: {
				onSuccess: async () => {
					await invalidateAll();
					await goto("/login", { replaceState: true });
				},
			},
		});
	}

	onMount(() => {
		void handleSignOut();
	});
</script>

<svelte:head>
	<title>Signing out | Protomass 3D</title>
</svelte:head>

<main class="signout">
	<h1>Signing you out</h1>
	<p>If this does not redirect automatically, use the button below.</p>

	<button type="button" on:click={handleSignOut} disabled={signingOut}>
		{signingOut ? "Signing out..." : "Sign out"}
	</button>
</main>

<style>
	.signout {
		max-width: 32rem;
		margin: 4rem auto;
		padding: 0 1.5rem;
		text-align: center;
	}

	h1 {
		margin: 0 0 0.75rem;
		font-size: 2rem;
		letter-spacing: -0.04em;
	}

	p {
		margin: 0 0 1.5rem;
		color: #475569;
	}

	button {
		border: 0;
		border-radius: 0.75rem;
		padding: 0.85rem 1.25rem;
		background: #3842f5;
		color: #fff;
		font-weight: 750;
		cursor: pointer;
	}

	button:disabled {
		opacity: 0.72;
		cursor: progress;
	}
</style>
