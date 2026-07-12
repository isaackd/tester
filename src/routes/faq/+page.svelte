<script lang="ts">
	import HelpCircleIcon from "~icons/ion/help-circle-outline";
	import CloudUploadIcon from "~icons/ion/cloud-upload-outline";
	import CubeIcon from "~icons/ion/cube-outline";
	import CardIcon from "~icons/ion/card-outline";
	import TruckIcon from "~icons/ion/car-outline";
	import ShieldIcon from "~icons/ion/shield-checkmark-outline";
	import MailIcon from "~icons/ion/mail-outline";
	import Footer from "$lib/Footer.svelte";

	const faqs = [
		{
			icon: CloudUploadIcon,
			question: "What file types do you accept?",
			answer:
				"We support common 3D model formats including STL, OBJ, STEP, STP, and 3MF. For the most accurate quote, STEP, STP, and 3MF files usually preserve model details better.",
		},
		{
			icon: CardIcon,
			question: "Do I need an account to get a quote?",
			answer:
				"No. You can upload a model and preview pricing without creating an account. An account is only needed when you want to save quotes, manage models, or place an order.",
		},
		{
			icon: CubeIcon,
			question: "How is the instant quote calculated?",
			answer:
				"Pricing is based on model volume, material usage, print settings, infill, quantity, and estimated machine time. Tax and shipping are confirmed before checkout.",
		},
		{
			icon: HelpCircleIcon,
			question: "What materials are available?",
			answer:
				"We offer a range of common 3D printing materials including PLA, PETG, ABS, resin, nylon, and specialty options depending on the project and print requirements.",
			link: {
				href: "/materials",
				label: "Browse the materials page",
				suffix: "for the latest options and details.",
			},
		},
		{
			icon: TruckIcon,
			question: "How long does production take?",
			answer:
				"Production time depends on the size, material, and complexity of your order. Many straightforward parts are completed within a few business days, while larger or more detailed jobs can take longer.",
		},
		{
			icon: CubeIcon,
			question: "Can I request special colors or materials?",
			answer:
				"Yes. If you need a specific color, finish, or material that is not listed in the standard options, reach out through the contact page and we can confirm availability for your project.",
		},
		{
			icon: ShieldIcon,
			question: "Are my uploaded files private?",
			answer:
				"Yes. Uploaded files are treated as private and are used only to generate your quote, prepare your print, and complete your order.",
		},
		{
			icon: CubeIcon,
			question: "Do you check if my model is printable?",
			answer:
				"Yes. We run basic printability checks during upload, including issues like thin walls, model size, and geometry problems that could affect the final print.",
		},
	];
</script>

<svelte:head>
	<title>FAQ | Protomass 3D</title>
	<meta
		name="description"
		content="Frequently asked questions about Protomass 3D printing, instant quotes, materials, uploads, privacy, and shipping."
	/>
</svelte:head>

<section class="faq-page full-bleed">
	<div class="faq-hero">
		<div class="icon-badge">
			<HelpCircleIcon />
		</div>

		<p class="eyebrow">FAQ</p>

		<h1>Questions before you print?</h1>

		<p>
			Find quick answers about uploads, instant quotes, materials, privacy, printing, and delivery.
		</p>
	</div>

	<div class="faq-grid">
		{#each faqs as faq}
			<article class="faq-card">
				<div class="faq-icon">
					<svelte:component this={faq.icon} />
				</div>

				<div>
					<h2>{faq.question}</h2>
					<p>
						{faq.answer}
						{#if faq.link}
							<a href={faq.link.href}>{faq.link.label}</a>
							{faq.link.suffix}
						{/if}
					</p>
				</div>
			</article>
		{/each}
	</div>

	<div class="contact-card">
		<div>
			<p class="eyebrow">Still need help?</p>
			<h2>Send us your question</h2>
			<p>
				Have a specific model, material, or order question? Contact us and we’ll help you choose the
				right option.
			</p>
		</div>

		<button>
			<MailIcon />
			Contact Us
		</button>
	</div>
</section>

<style>
	.faq-page {
		width: 100%;
		padding: 5.5rem 1.5rem 6rem;
		background:
			radial-gradient(circle at 50% 0%, rgba(37, 99, 235, 0.11), transparent 34rem),
			linear-gradient(180deg, #ffffff 0%, #f8fafc 100%);
		color: #0f172a;
	}

	.faq-hero {
		max-width: 48rem;
		margin: 0 auto 3.5rem;
		text-align: center;
	}

	.icon-badge {
		width: 3.25rem;
		height: 3.25rem;
		margin: 0 auto 1rem;
		border-radius: 1rem;
		display: grid;
		place-items: center;
		background: #eff6ff;
		color: #2563eb;
		box-shadow: 0 12px 28px rgba(37, 99, 235, 0.12);
	}

	.icon-badge :global(svg) {
		width: 1.45rem;
		height: 1.45rem;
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
		font-size: clamp(2.5rem, 6vw, 4.5rem);
		line-height: 0.98;
		font-weight: 900;
		letter-spacing: -0.07em;
	}

	.faq-hero p {
		max-width: 38rem;
		margin: 1.2rem auto 0;
		color: #475569;
		font-size: clamp(1rem, 2vw, 1.15rem);
		line-height: 1.75;
	}

	.faq-grid {
		max-width: 72rem;
		margin: 0 auto;
		display: grid;
		grid-template-columns: repeat(2, 1fr);
		gap: 1rem;
	}

	.faq-card {
		padding: 1.35rem;
		border: 1px solid #e2e8f0;
		border-radius: 1.25rem;
		background: rgba(255, 255, 255, 0.82);
		box-shadow: 0 16px 42px rgba(15, 23, 42, 0.06);
		display: grid;
		grid-template-columns: auto 1fr;
		gap: 1rem;
	}

	.faq-icon {
		width: 2.75rem;
		height: 2.75rem;
		border-radius: 0.85rem;
		display: grid;
		place-items: center;
		background: #eff6ff;
		color: #2563eb;
		flex: 0 0 auto;
	}

	.faq-icon :global(svg) {
		width: 1.25rem;
		height: 1.25rem;
	}

	.faq-card h2 {
		margin: 0;
		color: #0f172a;
		font-size: 1.05rem;
		line-height: 1.25;
		font-weight: 850;
		letter-spacing: -0.03em;
	}

	.faq-card p {
		margin: 0.65rem 0 0;
		color: #64748b;
		font-size: 0.93rem;
		line-height: 1.65;
	}

	.faq-card a {
		color: #2563eb;
		font-weight: 800;
		text-decoration: none;
	}

	.faq-card a:hover {
		text-decoration: underline;
	}

	.contact-card {
		max-width: 72rem;
		margin: 1.25rem auto 0;
		padding: 2rem;
		border: 1px solid #dbeafe;
		border-radius: 1.5rem;
		background:
			radial-gradient(circle at 15% 20%, rgba(37, 99, 235, 0.08), transparent 28rem), #ffffff;
		box-shadow: 0 20px 54px rgba(15, 23, 42, 0.08);
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 2rem;
	}

	.contact-card h2 {
		margin: 0;
		font-size: clamp(1.5rem, 3vw, 2rem);
		line-height: 1.1;
		font-weight: 900;
		letter-spacing: -0.05em;
	}

	.contact-card p:not(.eyebrow) {
		max-width: 38rem;
		margin: 0.75rem 0 0;
		color: #64748b;
		font-size: 0.98rem;
		line-height: 1.65;
	}

	button {
		height: 3.1rem;
		padding: 0 1.25rem;
		border: 0;
		border-radius: 0.75rem;
		background: #2563eb;
		color: #ffffff;
		font: inherit;
		font-size: 0.9rem;
		font-weight: 850;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.45rem;
		cursor: pointer;
		white-space: nowrap;
		box-shadow: 0 12px 28px rgba(37, 99, 235, 0.28);
	}

	button :global(svg) {
		width: 1rem;
		height: 1rem;
	}

	@media (max-width: 800px) {
		.faq-page {
			padding: 4.5rem 1.25rem;
		}

		.faq-grid {
			grid-template-columns: 1fr;
		}

		.contact-card {
			align-items: stretch;
			flex-direction: column;
			text-align: center;
		}

		button {
			width: 100%;
		}
	}

	@media (max-width: 520px) {
		.faq-card {
			grid-template-columns: 1fr;
		}
	}
</style>
