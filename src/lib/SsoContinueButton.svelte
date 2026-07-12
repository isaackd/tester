<script lang="ts">
	import AlertModal from "$lib/AlertModal.svelte";
	import { authClient } from "$lib/authClient";

	interface Props {
		callbackURL?: string;
		provider: keyof typeof providers;
		requestSignUp?: boolean;
	}

	const providers = {
		google: {
			title: "Google",
			icon: "/google_icon.png",
		},
	};

	let { callbackURL = "/", provider, requestSignUp = false }: Props = $props();
	let isLoading = $state(false);
	let showErrorModal = $state(false);
	let errorMessage = $state("");

	let selectedProvider = $derived(providers[provider]);

	async function continueWithProvider() {
		isLoading = true;

		await authClient.signIn.social(
			{
				callbackURL,
				provider,
				requestSignUp,
			},
			{
				onError: (ctx) => {
					isLoading = false;
					errorMessage = ctx.error.message;
					showErrorModal = true;
				},
			}
		);
	}
</script>

<button type="button" onclick={continueWithProvider} disabled={isLoading}>
	<img width="20" height="20" src={selectedProvider.icon} alt="" />
	{isLoading ? "Redirecting..." : `Continue with ${selectedProvider.title}`}
</button>

<AlertModal
	title="Sign-in issue"
	message={errorMessage}
	open={showErrorModal}
	onClose={() => {
		showErrorModal = false;
	}}
/>

<style>
	button {
		display: flex;
		align-items: center;
		justify-content: center;
		font-weight: 500;
		font-size: 0.95rem;

		width: 100%;
		height: 3rem;
		min-height: 3rem;

		gap: 0.5rem;

		border: 1px solid rgba(8, 5, 34, 0.3);
		background-color: #ffffff;
		border-radius: 0.5rem;
		cursor: pointer;
	}

	button:disabled {
		cursor: wait;
		opacity: 0.72;
	}
</style>
