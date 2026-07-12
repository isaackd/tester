<script lang="ts">
	import { enhance } from "$app/forms";
	import MailIcon from "~icons/ion/mail-outline";
	import CallIcon from "~icons/ion/call-outline";
	import LocationIcon from "~icons/ion/location-outline";
	import TimeIcon from "~icons/ion/time-outline";
	import ArrowForwardIcon from "~icons/ion/arrow-forward-outline";

	type ContactFormResult = {
		success?: boolean;
		error?: string;
		message?: string;
		values?: {
			name?: string;
			email?: string;
			subject?: string;
			message?: string;
		};
	} | null;

	interface Props {
		data: {
			formRenderedAt: number;
		};
		form?: ContactFormResult;
	}

	let { data, form = null }: Props = $props();

	const contactMethods = [
		{
			icon: MailIcon,
			title: "Email",
			value: "burak@protomass3d.com",
			description: "For support, questions, and general inquiries.",
		},
		// {
		// 	icon: CallIcon,
		// 	title: "Phone",
		// 	value: "(000) 000-0000",
		// 	description: "Speak with us about your project.",
		// },
		{
			icon: LocationIcon,
			title: "Location",
			value: "Toronto, ON",
			description: "Local pickup and shipping options available.",
		},
		{
			icon: TimeIcon,
			title: "Response Time",
			value: "Usually within 1 business day",
			description: "Send your model details and we’ll help from there.",
		},
	];
</script>

<svelte:head>
	<title>Contact | Protomass 3D</title>
	<meta
		name="description"
		content="Contact Protomass 3D for custom 3D printing questions, instant quotes, materials, orders, and project support."
	/>
</svelte:head>

<section class="contact-page full-bleed">
	<div class="contact-hero">
		<p class="eyebrow">Contact</p>

		<h1>Let’s talk about your project</h1>

		<p>
			Have a question about a model, material, order, or custom print? Send us the details and we’ll
			help you choose the right next step.
		</p>
	</div>

	<div class="contact-layout">
		<div class="contact-info">
			{#each contactMethods as method}
				<article class="info-card">
					<div class="info-icon">
						<method.icon />
					</div>

					<div>
						<h2>{method.title}</h2>
						<strong>{method.value}</strong>
						<p>{method.description}</p>
					</div>
				</article>
			{/each}
		</div>

		<form method="POST" use:enhance class="contact-form">
			<div class="form-header">
				<MailIcon />
				<div>
					<h2>Send a message</h2>
					<p>Reach out for support, special requests, or general questions.</p>
				</div>
			</div>

			{#if form?.error}
				<p class="form-message error">{form.error}</p>
			{:else if form?.success && form.message}
				<p class="form-message success">{form.message}</p>
			{/if}

			<input type="hidden" name="formRenderedAt" value={data.formRenderedAt} />
			<div class="honeypot" aria-hidden="true">
				<label for="contact-company">Company</label>
				<input id="contact-company" type="text" name="company" tabindex="-1" autocomplete="off" />
			</div>

			<div class="field-grid">
				<label>
					Name
					<input
						type="text"
						name="name"
						autocomplete="name"
						value={form?.values?.name ?? ""}
						required
					/>
				</label>

				<label>
					Email
					<input
						type="email"
						name="email"
						autocomplete="email"
						value={form?.values?.email ?? ""}
						required
					/>
				</label>
			</div>

			<label>
				Subject
				<select name="subject" value={form?.values?.subject ?? "General question"} required>
					<option value="General question"> General question </option>
					<option value="Support">Support</option>
					<option value="Special request"> Special request </option>
					<option value="Order help">Order help</option>
				</select>
			</label>

			<label>
				Message
				<textarea name="message" required>{form?.values?.message ?? ""}</textarea>
			</label>

			<button type="submit">
				Send Message
				<ArrowForwardIcon />
			</button>

			<p class="fine-print">
				For the fastest quote, upload your model directly from the homepage. Order and invoice
				emails are handled separately from this contact form.
			</p>
		</form>
	</div>
</section>

<style>
	.contact-page {
		width: 100%;
		padding: 5.5rem 1.5rem 6rem;
		background:
			radial-gradient(circle at 50% 0%, rgba(37, 99, 235, 0.11), transparent 34rem),
			linear-gradient(180deg, #ffffff 0%, #f8fafc 100%);
		color: #0f172a;
	}

	.contact-hero {
		max-width: 48rem;
		margin: 0 auto 3.5rem;
		text-align: center;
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

	.contact-hero p {
		max-width: 40rem;
		margin: 1.2rem auto 0;
		color: #475569;
		font-size: clamp(1rem, 2vw, 1.15rem);
		line-height: 1.75;
	}

	.contact-layout {
		max-width: 72rem;
		margin: 0 auto;
		display: grid;
		grid-template-columns: minmax(0, 0.8fr) minmax(22rem, 1.2fr);
		gap: 1.25rem;
		align-items: start;
	}

	.contact-info {
		display: grid;
		gap: 1rem;
	}

	.info-card {
		padding: 1.25rem;
		border: 1px solid #e2e8f0;
		border-radius: 1.25rem;
		background: rgba(255, 255, 255, 0.82);
		box-shadow: 0 16px 42px rgba(15, 23, 42, 0.06);
		display: grid;
		grid-template-columns: auto 1fr;
		gap: 1rem;
	}

	.info-icon,
	.form-header > :global(svg) {
		width: 2.75rem;
		height: 2.75rem;
		border-radius: 0.85rem;
		display: grid;
		place-items: center;
		background: #eff6ff;
		color: #2563eb;
	}

	.info-icon :global(svg),
	.form-header > :global(svg) {
		width: 1.25rem;
		height: 1.25rem;
	}

	.info-card h2,
	.form-header h2 {
		margin: 0;
		color: #0f172a;
		font-size: 1.05rem;
		line-height: 1.25;
		font-weight: 850;
		letter-spacing: -0.03em;
	}

	.info-card strong {
		display: block;
		margin-top: 0.35rem;
		color: #2563eb;
		font-size: 0.95rem;
		font-weight: 850;
	}

	.info-card p,
	.form-header p {
		margin: 0.55rem 0 0;
		color: #64748b;
		font-size: 0.92rem;
		line-height: 1.55;
	}

	.contact-form {
		padding: 1.5rem;
		border: 1px solid #dbeafe;
		border-radius: 1.5rem;
		background: #ffffff;
		box-shadow:
			0 24px 60px rgba(15, 23, 42, 0.1),
			0 0 0 8px rgba(37, 99, 235, 0.035);
	}

	.form-message {
		margin: 0 0 1rem;
		padding: 0.9rem 1rem;
		border-radius: 0.9rem;
		font-size: 0.92rem;
		font-weight: 600;
	}

	.form-message.success {
		background: #ecfdf5;
		border: 1px solid #bbf7d0;
		color: #166534;
	}

	.form-message.error {
		background: #fff1f2;
		border: 1px solid #fecdd3;
		color: #be123c;
	}

	.form-header {
		margin-bottom: 1.5rem;
		display: flex;
		align-items: center;
		gap: 1rem;
	}

	.field-grid {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 1rem;
	}

	label {
		margin-top: 1rem;
		display: grid;
		gap: 0.55rem;
		color: #64748b;
		font-size: 0.72rem;
		font-weight: 850;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}

	.field-grid label {
		margin-top: 0;
	}

	input,
	select,
	textarea {
		width: 100%;
		border: 1px solid #e2e8f0;
		border-radius: 0.75rem;
		background: #f8fafc;
		color: #0f172a;
		padding: 0 0.9rem;
		font: inherit;
		font-size: 0.92rem;
		font-weight: 700;
		outline: none;
		text-transform: none;
		letter-spacing: 0;
	}

	input,
	select {
		height: 3rem;
	}

	textarea {
		min-height: 10rem;
		padding-top: 0.9rem;
		resize: vertical;
		line-height: 1.6;
	}

	input:focus,
	select:focus,
	textarea:focus {
		border-color: #2563eb;
		box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12);
	}

	.honeypot {
		position: absolute;
		left: -9999px;
		width: 1px;
		height: 1px;
		overflow: hidden;
	}

	button {
		width: 100%;
		height: 3.1rem;
		margin-top: 1.25rem;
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
		box-shadow: 0 12px 28px rgba(37, 99, 235, 0.28);
	}

	button :global(svg) {
		width: 1rem;
		height: 1rem;
	}

	.fine-print {
		margin: 0.9rem 0 0;
		color: #94a3b8;
		text-align: center;
		font-size: 0.75rem;
		font-weight: 700;
	}

	@media (max-width: 880px) {
		.contact-page {
			padding: 4.5rem 1.25rem;
		}

		.contact-layout {
			grid-template-columns: 1fr;
		}
	}

	@media (max-width: 560px) {
		.field-grid {
			grid-template-columns: 1fr;
		}

		.contact-form {
			padding: 1.15rem;
		}

		.info-card {
			grid-template-columns: 1fr;
		}

		.form-header {
			align-items: flex-start;
			flex-direction: column;
		}
	}
</style>
