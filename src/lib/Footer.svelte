<script lang="ts">
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";

	const footerLinks = {
		account: [
			{ label: "Dashboard", href: "/dashboard" },
			// { label: "Your Orders", href: "/orders" },
			// { label: "Your Models", href: "/models" },
		],
		resources: [
			{ label: "Preparing Your Model", href: "/resources/model-prep" },
			{ label: "Material Guide", href: "/materials" },
		],
		about: [
			{ label: "Services", href: "/services" },
			{ label: "Portfolio", href: "/portfolio" },
			{ label: "Contact", href: "/contact" },
			{ label: "FAQ", href: "/faq" },
		],
		other: [
			{ label: "Privacy Policy", href: "/privacy" },
			{ label: "Terms of Service", href: "/terms" },
			{ label: "Refund Policy", href: "/refund" },
		],
	};

	function handleInstantQuoteClick(e: MouseEvent) {
		e.preventDefault();

		if (window.location.pathname === "/") {
			document.getElementById("file-upload")?.scrollIntoView({
				behavior: "smooth",
				block: "center",
			});
		} else {
			goto("/#file-upload");
		}
	}
</script>

<footer class="footer">
	<div class="footer-content">
		<div class="footer-brand">
			<a class="logo" href="/" aria-label="Protomass 3D home">
				<!-- <div class="brand-mark" aria-hidden="true">
					<span></span>
				</div>
				<span class="brand-name">Protomass 3D</span> -->
				<img src="/protomass3d_logo.svg" alt="Protomass 3D" height="28" />
			</a>
			<p class="tagline">
				We help creators, engineers, and businesses bring their ideas to life through precise,
				affordable 3D printing.
			</p>
			<div class="cta-buttons">
				<button class="btn-primary" type="button" onclick={handleInstantQuoteClick}>
					Get a Quote
				</button>
				<button class="btn-secondary" onclick={() => goto(resolve("/contact"))}>Contact Us</button>
			</div>
		</div>

		<div class="footer-links">
			<div class="link-column">
				<h3>Account</h3>
				<ul>
					{#each footerLinks.account as link}
						<li><a href={link.href}>{link.label}</a></li>
					{/each}
				</ul>
			</div>

			<div class="link-column">
				<h3>Resources</h3>
				<ul>
					{#each footerLinks.resources as link}
						<li><a href={link.href}>{link.label}</a></li>
					{/each}
				</ul>
			</div>

			<div class="link-column">
				<h3>About</h3>
				<ul>
					{#each footerLinks.about as link}
						<li><a href={link.href}>{link.label}</a></li>
					{/each}
				</ul>
			</div>

			<div class="link-column">
				<h3>Other</h3>
				<ul>
					{#each footerLinks.other as link}
						<li><a href={link.href}>{link.label}</a></li>
					{/each}
				</ul>
			</div>
		</div>
	</div>
</footer>

<style>
	.footer {
		background: linear-gradient(to bottom, #f8fafc 0%, #ffffff 100%);
		border-top: 1px solid #e2e8f0;
		padding: 4rem 2rem 2rem;
		margin-top: 0rem;
	}

	.footer-content {
		max-width: 1200px;
		margin: 0 auto;
		display: grid;
		grid-template-columns: 1.2fr 2fr;
		gap: 4rem;
	}

	@media (max-width: 968px) {
		.footer-content {
			grid-template-columns: 1fr;
			gap: 3rem;
		}
	}

	/* Brand Section */
	.footer-brand {
		display: flex;
		flex-direction: column;
		gap: 1.5rem;
	}

	.logo {
		display: inline-flex;
		align-items: center;
		gap: 0.65rem;
		color: #2563eb;
		text-decoration: none;
		width: fit-content;
	}

	.tagline {
		color: #475569;
		font-size: 0.9375rem;
		line-height: 1.6;
		margin: 0;
		max-width: 320px;
	}

	.cta-buttons {
		display: flex;
		gap: 0.75rem;
		margin-top: 0.5rem;
	}

	.btn-primary {
		padding: 0.75rem 1.5rem;
		background: #4f46e5;
		color: white;
		border: none;
		border-radius: 6px;
		font-weight: 600;
		font-size: 0.9375rem;
		cursor: pointer;
		transition: all 0.2s;
	}

	.btn-primary:hover {
		background: #4338ca;
		transform: translateY(-1px);
		box-shadow: 0 4px 12px rgba(79, 70, 229, 0.3);
	}

	.btn-secondary {
		padding: 0.75rem 1.5rem;
		background: white;
		color: #475569;
		border: 1px solid #cbd5e1;
		border-radius: 6px;
		font-weight: 600;
		font-size: 0.9375rem;
		cursor: pointer;
		transition: all 0.2s;
	}

	.btn-secondary:hover {
		background: #f8fafc;
		border-color: #94a3b8;
		transform: translateY(-1px);
	}

	/* Links Section */
	.footer-links {
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 2rem;
	}

	@media (max-width: 768px) {
		.footer-links {
			grid-template-columns: repeat(2, 1fr);
		}
	}

	@media (max-width: 480px) {
		.footer-links {
			grid-template-columns: 1fr;
		}
	}

	.link-column h3 {
		font-size: 0.875rem;
		font-weight: 700;
		color: #0f172a;
		margin: 0 0 1rem 0;
		text-transform: uppercase;
		letter-spacing: 0.05em;
	}

	.link-column ul {
		list-style: none;
		padding: 0;
		margin: 0;
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
	}

	.link-column li {
		margin: 0;
	}

	.link-column a {
		color: #64748b;
		text-decoration: none;
		font-size: 0.9375rem;
		transition: color 0.2s;
		display: inline-block;
	}

	.link-column a:hover {
		color: #4f46e5;
	}
</style>
