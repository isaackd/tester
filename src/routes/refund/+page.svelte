<script lang="ts">
</script>

<svelte:head>
	<title>Refund Policy | Protomass 3D</title>
	<meta
		name="description"
		content="Refund policy for Protomass 3D, including cancellations, production issues, and how we handle problems with orders."
	/>
</svelte:head>

<section class="policy-page full-bleed">
	<div class="policy-container">
		<p class="eyebrow">Refund Policy</p>

		<h1>Fair and simple refunds</h1>

		<p class="intro">
			3D printing is a custom process. Every part is made specifically for your model, so refunds
			depend on the stage of your order and the nature of the issue. We aim to be reasonable and
			work with you if something goes wrong.
		</p>

		<div class="policy-content">
			<h2>1. Before production</h2>
			<p>You can cancel your order for a full refund at any time before printing begins.</p>

			<h2>2. During or after production</h2>
			<p>
				Once printing has started, refunds are not guaranteed because the part is already being
				manufactured. However, we may offer partial refunds or reprints depending on the situation.
			</p>

			<h2>3. If there is a printing issue</h2>
			<p>
				If your part arrives with clear defects caused by printing (such as major structural failure
				or incorrect dimensions due to production error), we will:
			</p>
			<ul>
				<li>Offer a free reprint, or</li>
				<li>Provide a partial or full refund</li>
			</ul>

			<h2>4. Design-related issues</h2>
			<p>We are not responsible for problems caused by the design of your model, including:</p>
			<ul>
				<li>Parts that do not fit as intended</li>
				<li>Thin walls, weak structures, or breakage during use</li>
				<li>Design errors or incorrect dimensions in the original file</li>
			</ul>

			<p>We perform basic printability checks, but final design responsibility remains with you.</p>

			<h2>5. Appearance and finish</h2>
			<p>
				Minor surface marks, layer lines, or small visual differences are a normal part of 3D
				printing and are not considered defects.
			</p>

			<h2>6. Lost or damaged shipments</h2>
			<p>
				If your order is lost or arrives damaged during shipping, please contact us. We will work
				with you to resolve the issue, which may include a replacement or refund.
			</p>

			<h2>7. Requesting a refund</h2>
			<p>To request a refund or report an issue, contact us with:</p>
			<ul>
				<li>Your order details</li>
				<li>A description of the problem</li>
				<li>Photos of the issue, if applicable</li>
			</ul>

			<h2>8. Our approach</h2>
			<p>
				We aim to handle every case fairly. If there’s a problem, we’ll do our best to make it right
				while keeping expectations realistic for custom printed parts.
			</p>

			<h2>9. Contact</h2>
			<p>If you have questions about these terms, please contact us.</p>
		</div>
	</div>
</section>

<style>
	.policy-page {
		width: 100%;
		padding: 5.5rem 1.5rem 6rem;
		background:
			radial-gradient(circle at 50% 0%, rgba(37, 99, 235, 0.1), transparent 34rem),
			linear-gradient(180deg, #ffffff 0%, #f8fafc 100%);
		color: #0f172a;
	}

	.policy-container {
		max-width: 48rem;
		margin: 0 auto;
	}

	.eyebrow {
		margin: 0 0 0.75rem;
		color: #2563eb;
		font-size: 0.75rem;
		font-weight: 850;
		letter-spacing: 0.12em;
		text-transform: uppercase;
	}

	h1 {
		margin: 0;
		color: #08081f;
		font-size: clamp(2.5rem, 6vw, 4rem);
		line-height: 1;
		font-weight: 900;
		letter-spacing: -0.06em;
	}

	.intro {
		margin: 1.25rem 0 2.5rem;
		color: #475569;
		font-size: 1.05rem;
		line-height: 1.7;
	}

	.policy-content h2 {
		margin: 2rem 0 0.5rem;
		font-size: 1.2rem;
		font-weight: 850;
		letter-spacing: -0.02em;
		color: #0f172a;
	}

	.policy-content p {
		margin: 0.5rem 0 0;
		color: #64748b;
		font-size: 0.95rem;
		line-height: 1.7;
	}

	ul {
		margin: 0.75rem 0 0;
		padding-left: 1.2rem;
		color: #64748b;
		font-size: 0.95rem;
		line-height: 1.7;
	}

	li {
		margin-bottom: 0.3rem;
	}

	@media (max-width: 640px) {
		.policy-page {
			padding: 4.5rem 1.25rem;
		}
	}
</style>
