<script lang="ts">
</script>

<svelte:head>
	<title>Terms of Service | Protomass 3D</title>
	<meta
		name="description"
		content="Terms of service for Protomass 3D, including use of the platform, orders, payments, file uploads, and responsibilities."
	/>
</svelte:head>

<section class="policy-page full-bleed">
	<div class="policy-container">
		<p class="eyebrow">Terms of Service</p>

		<h1>Using Protomass 3D</h1>

		<p class="intro">
			These terms explain how you can use Protomass 3D and what to expect when uploading models,
			getting quotes, and placing orders.
		</p>

		<div class="policy-content">
			<h2>1. Use of the service</h2>
			<p>
				Protomass 3D provides tools for uploading 3D models, generating quotes, and producing
				printed parts. By using this service, you agree to use it only for lawful purposes.
			</p>

			<h2>2. Accounts</h2>
			<p>
				You may use parts of the service without an account. Creating an account allows you to save
				models, quotes, and orders. You are responsible for maintaining the security of your
				account. You may create or access your Protomass 3D account using Google Sign-In or other
				authentication methods we make available. By choosing Google Sign-In, you authorize
				Protomass 3D to receive the basic account information described in our Privacy Policy for
				the purpose of authenticating your account and providing our services. Your use of Google
				Sign-In is also subject to Google's applicable terms and privacy policies. You are
				responsible for maintaining the security of your account and for all activity that occurs
				under your account.
			</p>

			<h2>3. Uploaded files and responsibility</h2>
			<p>When you upload a 3D model file, you confirm that:</p>
			<ul>
				<li>You own the file or have permission to use it</li>
				<li>The file does not violate any laws or third-party rights</li>
				<li>The file does not contain harmful or malicious content</li>
			</ul>

			<p>
				You are responsible for the accuracy and suitability of your model. While we perform basic
				printability checks, we cannot guarantee that every design will print perfectly or function
				as intended.
			</p>

			<h2>4. Quotes and pricing</h2>
			<p>
				Quotes are generated automatically based on your model, selected material, and settings.
				Final pricing is confirmed at checkout and may include taxes and shipping.
			</p>

			<h2>5. Orders and production</h2>
			<p>
				Once an order is placed, production begins based on the selected settings. Small variations
				in appearance, finish, or dimensions may occur due to the nature of 3D printing.
			</p>

			<h2>6. Cancellations and refunds</h2>
			<p>
				Orders may be cancelled before production begins. Once printing has started, cancellations
				may not be possible. If there is an issue with your order, please contact us and we will
				work with you to resolve it.
			</p>

			<h2>7. Intellectual property</h2>
			<p>
				You retain ownership of your uploaded files. Protomass 3D does not claim ownership of your
				designs. Uploaded files are used only to provide quotes and complete your order.
			</p>

			<h2>8. Limitation of liability</h2>
			<p>
				Protomass 3D is not responsible for damages resulting from the use of printed parts,
				including improper use or design flaws in uploaded models. Use printed parts at your own
				discretion.
			</p>

			<h2>9. Service availability</h2>
			<p>
				We aim to keep the service available at all times, but we do not guarantee uninterrupted
				access. Features may change or be updated without notice.
			</p>

			<h2>10. Changes to these terms</h2>
			<p>
				These terms may be updated occasionally. Continued use of the service means you accept any
				updated terms.
			</p>

			<h2>11. Contact</h2>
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
