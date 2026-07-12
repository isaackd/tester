<script lang="ts">
	import type { ActionData } from "./$types";

	interface Props {
		form?: ActionData;
	}

	let { form = null }: Props = $props();
</script>

<svelte:head>
	<title>Forgot password | Protomass 3D</title>
	<meta name="description" content="Request a password reset link for your Protomass 3D account." />
</svelte:head>

<main class="forgot-page">
	<section class="forgot-card">
		<h1>Forgot your password?</h1>
		<p class="subtitle">
			Enter the email address associated with your account, and we’ll send you a link to reset your
			password. If you sign in with Google, continue with Google from the login page instead.
		</p>

		{#if form?.error}
			<p class="error-note" aria-live="polite">{form.error}</p>
		{:else if form?.success && form.message}
			<p class="success-note">{form.message}</p>
		{/if}

		{#if !form?.success}
			<form method="POST">
				<div class="input-container">
					<input
						id="email"
						type="email"
						name="email"
						placeholder="Email"
						autocomplete="email"
						aria-label="Email"
						value={form?.values?.email ?? ""}
						required
					/>
				</div>

				<button type="submit" id="send-reset-link">Send Reset Link</button>
			</form>
		{/if}
	</section>
</main>

<style>
	.forgot-page {
		min-height: calc(100vh - 4.5rem);
		padding: 2.5rem 1.25rem 3.5rem;
		display: grid;
		place-items: center;
		background:
			radial-gradient(circle at top left, rgba(37, 99, 235, 0.08), transparent 36%),
			radial-gradient(circle at bottom right, rgba(255, 220, 2, 0.12), transparent 30%),
			linear-gradient(180deg, #ffffff 0%, #f8fafc 100%);
	}

	.forgot-card {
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

	#send-reset-link {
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

	#send-reset-link:hover {
		background: #2b36e8;
	}

	.error-note,
	.success-note {
		margin: 0 0 1rem;
		padding: 0.85rem 1rem;
		border-radius: 0.65rem;
		font-size: 0.9rem;
		line-height: 1.45;
	}

	.error-note {
		border: 1px solid #fecaca;
		background: #fef2f2;
		color: #b91c1c;
	}

	.success-note {
		border: 1px solid #bbf7d0;
		background: #f0fdf4;
		color: #166534;
	}
</style>
