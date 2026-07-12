<script lang="ts">
	import { page } from "$app/state";

	const status = $derived(page.status);
	const error = $derived(page.error);
	const isNotFound = $derived(status === 404);
	const isServerError = $derived(status >= 500);
	const isSignedIn = $derived(Boolean(page.data?.session?.user?.id));
	const primaryHref = $derived(isSignedIn ? "/dashboard" : "/");
	const primaryLabel = $derived(isSignedIn ? "Back to Dashboard" : "Back Home");
	const title = $derived(
		isNotFound ? "Page not found" : isServerError ? "Server error" : "Unable to load page"
	);
	const description = $derived(
		isNotFound
			? "The page you requested could not be found."
			: isServerError
				? "An unexpected server error occurred while loading this page. Please try again shortly or return to another section of the site."
				: error?.message || "An unexpected error occurred while loading this page."
	);
</script>

<svelte:head>
	<title>{status === 404 ? "404 | Protomass 3D" : `${status} | Protomass 3D`}</title>
</svelte:head>

<main class="error-shell">
	<section class="hero">
		<div class="copy">
			<div class="status-number">{status}</div>
			<h1>{title}</h1>
			<p>{description}</p>

			<div class="actions">
				<a class="action primary" href={primaryHref}>{primaryLabel}</a>
				<a class="action secondary" href="/#file-upload">Start a Quote</a>
			</div>

			<div class="links">
				<a href="/materials">Explore materials</a>
				<a href="/services">See services</a>
				<a href="/contact">Contact us</a>
			</div>
		</div>
	</section>
</main>

<style>
	.error-shell {
		position: relative;
		overflow: hidden;
		/* background:
			radial-gradient(circle at top left, rgba(56, 66, 245, 0.08), transparent 32rem),
			radial-gradient(circle at right 12%, rgba(37, 99, 235, 0.08), transparent 26rem),
			linear-gradient(180deg, #f8fbff 0%, #eef5ff 100%); */
	}

	.hero {
		width: min(54rem, calc(100% - 2rem));
		margin: 0 auto;
		padding: clamp(2rem, 4vw, 4rem) 0 clamp(4rem, 8vw, 6rem);
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.85rem;
		text-align: center;
	}

	.copy {
		position: relative;
		z-index: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
	}

	.status-number {
		font-size: clamp(5rem, 16vw, 8.5rem);
		line-height: 0.9;
		letter-spacing: -0.08em;
		font-weight: 900;
		color: #111827;
	}

	h1 {
		margin: 0.15rem 0 0.85rem;
		font-size: clamp(2.8rem, 6vw, 5.6rem);
		line-height: 0.95;
		letter-spacing: -0.06em;
		color: #0f172a;
		max-width: 10ch;
	}

	p {
		margin: 0;
		max-width: 36rem;
		font-size: 1.05rem;
		line-height: 1.7;
		color: rgba(15, 23, 42, 0.78);
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.85rem;
		margin-top: 1.75rem;
	}

	.action {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-height: 3rem;
		padding: 0.9rem 1.2rem;
		border-radius: 0.9rem;
		font-weight: 800;
		text-decoration: none;
		transition:
			transform 140ms ease,
			box-shadow 140ms ease,
			background-color 140ms ease,
			color 140ms ease;
	}

	.action:hover {
		transform: translateY(-1px);
	}

	.action.primary {
		background: linear-gradient(135deg, #3842f5, #2755ea);
		color: #fff;
		box-shadow: 0 18px 34px rgba(56, 66, 245, 0.24);
	}

	.action.secondary {
		background: rgba(255, 255, 255, 0.72);
		color: #0f172a;
		border: 1px solid rgba(159, 182, 255, 0.45);
	}

	.links {
		display: flex;
		flex-wrap: wrap;
		gap: 0.9rem 1.3rem;
		margin-top: 1.5rem;
	}

	.links a {
		color: #3152df;
		font-size: 0.95rem;
		font-weight: 700;
		text-decoration: none;
	}

	.links a:hover {
		text-decoration: underline;
	}

	@media (max-width: 640px) {
		h1 {
			max-width: none;
		}
	}

	@media (max-width: 640px) {
		.hero {
			width: min(100% - 1.25rem, 76rem);
			padding-top: 1.5rem;
		}

		p {
			font-size: 1rem;
		}

		.action {
			width: 100%;
		}
	}
</style>
