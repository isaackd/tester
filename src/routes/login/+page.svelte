<script lang="ts">
	import SsoContinueButton from "$lib/SsoContinueButton.svelte";
	import { authClient } from "$lib/authClient";
	import type { PageData } from "./$types";

	interface Props {
		data: PageData;
	}

	let { data }: Props = $props();

	let email = $state("");
	let password = $state("");
	let authError = $state("");
	let isSubmitting = $state(false);

	async function handleSignIn() {
		authError = "";
		isSubmitting = true;

		try {
			await authClient.signIn.email(
				{
					email, // user email address
					password, // user password -> min 8 characters by default
					callbackURL: data.authRedirectTarget,
				},
				{
					onError: (ctx) => {
						password = "";
						authError = ctx.error?.message || "Incorrect email or password.";
					},
				}
			);
		} catch (error) {
			password = "";
			authError = error instanceof Error ? error.message : "Incorrect email or password.";
		} finally {
			isSubmitting = false;
		}
	}
</script>

<svelte:head>
	<title>Sign In | Protomass 3D</title>
</svelte:head>

<main class="login-page">
	<section class="login-card">
		<h1>Sign In</h1>
		<p class="subtitle">
			Don&apos;t have an account yet? <a
				href={`/register?redirect=${encodeURIComponent(data.redirectTarget)}`}>Sign up</a
			>
		</p>

		<div class="social-stack">
			<SsoContinueButton provider="google" callbackURL={data.authRedirectTarget} />
		</div>

		<div class="divider" aria-hidden="true">
			<span></span>
			<em>or</em>
			<span></span>
		</div>

		{#if authError}
			<p class="auth-notice error" aria-live="polite">{authError}</p>
		{/if}

		<form
			action="/login"
			method="POST"
			onsubmit={(e) => {
				e.preventDefault();

				void handleSignIn();
			}}
		>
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
					id="password"
					type="password"
					name="password"
					bind:value={password}
					placeholder="Password"
					autocomplete="current-password"
					required
					aria-label="Password"
				/>
			</div>

			<button type="submit" id="sign-in" disabled={isSubmitting}>
				{isSubmitting ? "Signing In..." : "Sign In"}
			</button>
		</form>

		{#if data.resetNotice}
			<p class="reset-notice">{data.resetNotice}</p>
		{/if}

		<a class="forgot-password" href="/forgot-password">Forgot password?</a>
	</section>
</main>

<style>
	.login-page {
		min-height: calc(100vh - 4.5rem);
		padding: 2.5rem 1.25rem 3.5rem;
		display: grid;
		place-items: center;
		background:
			radial-gradient(circle at top left, rgba(37, 99, 235, 0.08), transparent 36%),
			radial-gradient(circle at bottom right, rgba(255, 220, 2, 0.12), transparent 30%),
			linear-gradient(180deg, #ffffff 0%, #f8fafc 100%);
	}

	.login-card {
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

	#sign-in {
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

	#sign-in:hover {
		background: #2b36e8;
	}

	.forgot-password {
		display: block;
		margin-top: 0.9rem;
		color: #475569;
		font-size: 0.875rem;
		text-align: center;
		text-decoration: none;
	}

	.forgot-password:hover {
		color: #3842f5;
	}

	.reset-notice {
		margin: 1.1rem 0 0.75rem;
		padding: 0.85rem 1rem;
		border-radius: 0.65rem;
		border: 1px solid #bbf7d0;
		background: #f0fdf4;
		color: #166534;
		font-size: 0.9rem;
		line-height: 1.45;
	}

	.auth-notice.error {
		margin: 0 0 1rem;
		padding: 0.85rem 1rem;
		border-radius: 0.65rem;
		border: 1px solid #fecaca;
		background: #fef2f2;
		color: #b91c1c;
		font-size: 0.9rem;
		line-height: 1.45;
	}

	#sign-in:disabled {
		opacity: 0.7;
		cursor: wait;
	}

	@media (max-width: 520px) {
		.login-page {
			padding: 1rem;
			background: #f5f5f5;
		}

		.login-card {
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
