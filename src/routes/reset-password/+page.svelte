<script lang="ts">
	type ResetPasswordForm = {
		success?: boolean;
		error?: string;
		values?: {
			token?: string;
			newPassword?: string;
			confirmPassword?: string;
		};
	} | null;

	interface Props {
		data: {
			token: string;
			error: string;
		};
		form?: ResetPasswordForm;
	}

	let { data, form = null }: Props = $props();

	const token = $derived(form?.values?.token ?? data.token);
	const hasValidToken = $derived(Boolean(token) && data.error !== "INVALID_TOKEN");
</script>

<svelte:head>
	<title>Reset password | Protomass 3D</title>
	<meta name="description" content="Set a new password for your Protomass 3D account." />
</svelte:head>

<main class="auth-page">
	<section class="auth-card">
		<h1>Create a new password</h1>
		<p class="subtitle">Enter your new password</p>

		{#if data.error === "INVALID_TOKEN"}
			<p class="notice error">That reset link is invalid or expired. Please request a new one.</p>
		{:else if form?.error}
			<p class="notice error">{form.error}</p>
		{/if}

		{#if hasValidToken}
			<form method="POST">
				<input type="hidden" name="token" value={token} />

				<div class="input-container">
					<input
						id="newPassword"
						type="password"
						name="newPassword"
						minlength="8"
						autocomplete="new-password"
						placeholder="New password"
						aria-label="New password"
						value={form?.values?.newPassword ?? ""}
						required
					/>
				</div>

				<div class="input-container">
					<input
						id="confirmPassword"
						type="password"
						name="confirmPassword"
						minlength="8"
						autocomplete="new-password"
						placeholder="Confirm password"
						aria-label="Confirm password"
						value={form?.values?.confirmPassword ?? ""}
						required
					/>
				</div>

				<button type="submit">Change password</button>
			</form>
		{/if}
	</section>
</main>

<style>
	.auth-page {
		min-height: calc(100vh - 4.5rem);
		padding: 2rem 1rem 3rem;
		display: grid;
		place-items: start center;
		background:
			radial-gradient(circle at top left, rgba(56, 66, 245, 0.08), transparent 36%),
			radial-gradient(circle at bottom right, rgba(255, 214, 10, 0.12), transparent 30%),
			linear-gradient(180deg, #ffffff 0%, #f8fafc 100%);
	}

	.auth-card {
		width: min(100%, 24rem);
		padding: 1.25rem 1.1rem 1.15rem;
		border: 1px solid #e2e8f0;
		border-radius: 0.75rem;
		background: rgba(255, 255, 255, 0.98);
		box-shadow: 0 18px 48px rgba(15, 23, 42, 0.08);
	}

	.brand-row {
		display: flex;
		align-items: center;
		gap: 0.55rem;
		padding-bottom: 0.9rem;
		border-bottom: 1px solid #edf2f7;
		margin: -0.15rem -0.15rem 1.1rem;
		padding-left: 0.15rem;
		padding-right: 0.15rem;
	}

	.brand-mark {
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 0.22rem;
		border: 2px solid #3842f5;
		display: grid;
		place-items: center;
		transform: rotate(45deg);
		flex: 0 0 auto;
	}

	.brand-mark span {
		width: 0.26rem;
		height: 0.26rem;
		border-radius: 999px;
		background: #3842f5;
	}

	.brand-name {
		color: #3842f5;
		font-size: 0.95rem;
		font-weight: 850;
	}

	h1 {
		margin: 0.5rem 0 0.25rem;
		font-size: 1.3rem;
		font-weight: 850;
		letter-spacing: -0.04em;
		color: #0f172a;
	}

	.subtitle {
		margin: 0 0 1.1rem;
		color: #475569;
		font-size: 0.82rem;
		line-height: 1.5;
	}

	form {
		display: grid;
		gap: 0.7rem;
	}

	.input-container {
		display: flex;
		flex-flow: column nowrap;
	}

	input {
		width: 100%;
		height: 2.45rem;
		padding: 0 0.85rem;
		border: 1px solid #e2e8f0;
		border-radius: 0.3rem;
		background: #ffffff;
		font-size: 0.82rem;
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

	button {
		width: 100%;
		height: 2.6rem;
		margin-top: 0.35rem;
		border: 0;
		border-radius: 0.6rem;
		background: #3842f5;
		color: #ffffff;
		font-size: 0.82rem;
		font-weight: 850;
		box-shadow: 0 12px 24px rgba(56, 66, 245, 0.24);
		cursor: pointer;
	}

	button:hover {
		background: #2b36e8;
	}

	.notice {
		margin: 0 0 1rem;
		padding: 0.7rem 0.85rem;
		border-radius: 0.6rem;
		font-size: 0.8rem;
		line-height: 1.45;
	}

	.notice.error {
		border: 1px solid #fecaca;
		background: #fef2f2;
		color: #b91c1c;
	}
</style>
