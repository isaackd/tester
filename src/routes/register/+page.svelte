<script lang="ts">
	import SsoContinueButton from "$lib/SsoContinueButton.svelte";
	import type { ActionData, PageData } from "./$types";

	interface Props {
		data: PageData;
		form?: ActionData;
	}

	let { data, form = null }: Props = $props();

	let email = $state("");
	let password = $state("");
	let redirectTarget = $derived(data.redirectTarget);
	let authRedirectTarget = $derived(data.authRedirectTarget);
	let isCheckoutRedirect = $derived(data.isCheckoutRedirect);
	let verificationSent = $derived(Boolean(form?.success));
	let verificationEmail = $derived(form?.verificationEmail ?? "");
	let authError = $derived(form?.error ?? "");

	$effect(() => {
		if (form?.values) {
			email = form.values.email ?? "";
		}
	});
</script>

<svelte:head>
	<title>Create Account | Protomass 3D</title>
</svelte:head>

<main class="register-page">
	<section class="register-card">
		<!-- <div class="brand-row">
			<div class="brand-mark" aria-hidden="true">
				<span></span>
			</div>
			<span class="brand-name">Protomass 3D</span>
		</div> -->

		<h1>Create an Account</h1>
		<p class="subtitle">
			Already have an account? <a href={`/login?redirect=${encodeURIComponent(redirectTarget)}`}
				>Log in</a
			>
		</p>
		{#if verificationSent}
			<p class="verification-note">
				A verification link was sent to {verificationEmail}.
			</p>
		{:else if authError}
			<p class="error-note" aria-live="polite">{authError}</p>
		{/if}
		{#if isCheckoutRedirect && !verificationSent}
			<p class="checkout-note">Sign up to submit your order and continue to checkout.</p>
		{/if}

		{#if !verificationSent}
			<div class="social-stack">
				<SsoContinueButton provider="google" requestSignUp callbackURL={authRedirectTarget} />
			</div>

			<div class="divider" aria-hidden="true">
				<span></span>
				<em>or</em>
				<span></span>
			</div>

			<form method="POST">
				<div class="input-container">
					<input
						id="email"
						type="email"
						name="email"
						bind:value={email}
						placeholder="Email"
						autocomplete="email"
						required
						aria-label="Email"
					/>
				</div>

				<div class="input-container">
					<input
						id="new-password"
						type="password"
						name="password"
						minlength="8"
						autocomplete="new-password"
						bind:value={password}
						placeholder="Password"
						required
						aria-label="Password"
					/>
				</div>

				<button type="submit" id="create-account">Sign Up</button>
			</form>
		{/if}
	</section>
</main>

<style>
	.register-page {
		min-height: calc(100vh - 4.5rem);
		padding: 2.5rem 1.25rem 3.5rem;
		display: grid;
		place-items: center;
		background:
			radial-gradient(circle at top left, rgba(37, 99, 235, 0.08), transparent 36%),
			radial-gradient(circle at bottom right, rgba(255, 220, 2, 0.12), transparent 30%),
			linear-gradient(180deg, #ffffff 0%, #f8fafc 100%);
	}

	.register-card {
		width: min(100%, 32rem);
		padding: 2rem;
		border: 1px solid #e2e8f0;
		border-radius: 1rem;
		background: rgba(255, 255, 255, 0.98);
		box-shadow: 0 22px 60px rgba(15, 23, 42, 0.09);
	}

	h1 {
		margin: 0.25rem 0 0.35rem;
		font-size: clamp(2rem, 3vw, 2.35rem);
		font-weight: 900;
		letter-spacing: -0.06em;
		color: #0f172a;
	}

	.subtitle {
		margin: 0 0 1.5rem;
		color: #475569;
		font-size: 0.95rem;
		line-height: 1.65;
	}

	.subtitle a {
		color: #3842f5;
		font-weight: 850;
		text-decoration: none;
	}

	.checkout-note {
		margin: 0 0 1rem;
		padding: 0.85rem 1rem;
		border: 1px solid #bfdbfe;
		border-radius: 0.65rem;
		background: #eff6ff;
		color: #1d4ed8;
		font-size: 0.9rem;
		line-height: 1.45;
	}

	.verification-note {
		margin: 0 0 1rem;
		padding: 0.85rem 1rem;
		border: 1px solid #fde68a;
		border-radius: 0.65rem;
		background: #fffbeb;
		color: #92400e;
		font-size: 0.9rem;
		line-height: 1.45;
	}

	.error-note {
		margin: 0 0 1rem;
		padding: 0.85rem 1rem;
		border: 1px solid #fecaca;
		border-radius: 0.65rem;
		background: #fef2f2;
		color: #b91c1c;
		font-size: 0.9rem;
		line-height: 1.45;
	}

	.social-stack {
		display: grid;
		gap: 0.75rem;
		margin-bottom: 1rem;
	}

	.divider {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		margin: 1rem 0 1.15rem;
		color: #a1a1aa;
		font-size: 0.74rem;
		text-transform: lowercase;
	}

	.divider span {
		flex: 1;
		height: 1px;
		background: #d4d4d8;
	}

	.divider em {
		font-style: normal;
	}

	form {
		display: grid;
		gap: 0.95rem;
		text-align: initial;
	}

	.input-container {
		display: flex;
		flex-flow: column nowrap;
	}

	input {
		width: 100%;
		height: 3rem;
		padding: 0 1rem;
		border: 1px solid #e2e8f0;
		border-radius: 0.5rem;
		background: #ffffff;
		font-size: 0.95rem;
		color: #0f172a;
		transition:
			border-color 140ms ease,
			box-shadow 140ms ease;
	}

	input::placeholder {
		color: #a1a1aa;
	}

	input:focus {
		outline: none;
		border-color: #3842f5;
		box-shadow: 0 0 0 3px rgba(56, 66, 245, 0.12);
	}

	#create-account {
		width: 100%;
		height: 3rem;
		margin-top: 0.15rem;
		border: 0;
		border-radius: 0.65rem;
		background: #3842f5;
		color: #ffffff;
		font-size: 0.95rem;
		font-weight: 850;
		box-shadow: 0 12px 24px rgba(56, 66, 245, 0.24);
	}

	#create-account:hover {
		background: #2b36e8;
	}

	@media (max-width: 520px) {
		.register-page {
			padding: 1rem;
			background: #f5f5f5;
		}

		.register-card {
			width: min(100%, 24rem);
			padding: 1.25rem;
			border-radius: 0.8rem;
		}

		h1 {
			font-size: 1.75rem;
		}

		.subtitle {
			font-size: 0.9rem;
		}
	}
</style>
