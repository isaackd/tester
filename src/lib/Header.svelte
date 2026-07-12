<script lang="ts">
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { onMount, tick } from "svelte";
	import Menu from "~icons/ion/Menu";
	import Close from "~icons/ion/Close";

	const mobileHeaderBreakpoint = 960;

	const navItems = [
		{ label: "Materials", href: "/materials" },
		{ label: "Services", href: "/services" },
		{ label: "Portfolio", href: "/portfolio" },
		{ label: "Contact", href: "/contact" },
	];

	let { data } = $props();
	const isSignedIn = $derived(Boolean(data?.session?.user?.id));

	let menuOpen = $state(false);
	let menuButton = $state<HTMLButtonElement | null>(null);
	let firstMenuLink = $state<HTMLAnchorElement | null>(null);

	function closeMenu() {
		if (!menuOpen) return;
		menuOpen = false;
		queueMicrotask(() => menuButton?.focus());
	}

	function toggleMenu() {
		menuOpen = !menuOpen;
	}

	function handleInstantQuoteClick(e: MouseEvent) {
		e.preventDefault();

		closeMenu();

		if (window.location.pathname === "/") {
			document.getElementById("file-upload")?.scrollIntoView({
				behavior: "smooth",
				block: "center",
			});
		} else {
			goto(resolve("/#file-upload"));
		}
	}

	onMount(() => {
		const handleKeydown = (event: KeyboardEvent) => {
			if (event.key === "Escape") {
				closeMenu();
			}
		};

		const handleResize = () => {
			if (window.innerWidth > mobileHeaderBreakpoint) {
				menuOpen = false;
			}
		};

		window.addEventListener("keydown", handleKeydown);
		window.addEventListener("resize", handleResize);

		return () => {
			window.removeEventListener("keydown", handleKeydown);
			window.removeEventListener("resize", handleResize);
		};
	});

	$effect(() => {
		if (!menuOpen) return;

		void tick().then(() => firstMenuLink?.focus());
	});
</script>

<header class="site-header">
	<div class="header-inner">
		<a class="brand" href="/" aria-label="Protomass 3D home">
			<img class="brand-logo brand-logo-full" src="/protomass3d_logo.svg" alt="Protomass 3D" />
			<img class="brand-logo brand-logo-icon" src="/icon.svg" alt="Protomass 3D" />
		</a>

		<nav class="desktop-nav" aria-label="Main navigation">
			{#each navItems as item}
				<a href={item.href}>{item.label}</a>
			{/each}
		</nav>

		<div class="header-actions">
			{#if isSignedIn}
				<a class="secondary-link dashboard-link" href="/dashboard">Dashboard</a>
				<a class="secondary-link signout-link" href="/signout">Sign out</a>
			{:else}
				<a class="secondary-link auth-link" href="/login">Sign in</a>
			{/if}

			<a class="quote-button" href="/#file-upload" onclick={handleInstantQuoteClick}>
				<span class="quote-label quote-label-full">Instant Quote</span>
				<span class="quote-label quote-label-short">Quote</span>
			</a>

			<button
				class="menu-toggle"
				type="button"
				aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
				aria-expanded={menuOpen}
				aria-controls="mobile-menu"
				onclick={toggleMenu}
				bind:this={menuButton}
			>
				{#if menuOpen}
					<Close font-size={20} />
				{:else}
					<Menu font-size={20} />
				{/if}
			</button>
		</div>
	</div>

	{#if menuOpen}
		<button
			class="menu-backdrop"
			type="button"
			aria-label="Close navigation menu"
			onclick={closeMenu}
		></button>

		<div class="mobile-menu" id="mobile-menu">
			<nav class="mobile-menu-links">
				{#each navItems as item, index}
					{#if index === 0}
						<a href={item.href} onclick={closeMenu} bind:this={firstMenuLink}>{item.label}</a>
					{:else}
						<a href={item.href} onclick={closeMenu}>{item.label}</a>
					{/if}
				{/each}
			</nav>

			<div class="mobile-menu-footer">
				{#if isSignedIn}
					<a href="/dashboard" onclick={closeMenu}>Dashboard</a>
					<a href="/signout" onclick={closeMenu}>Sign out</a>
				{:else}
					<a href="/login" onclick={closeMenu}>Sign in</a>
				{/if}
			</div>
		</div>
	{/if}
</header>

<style>
	.site-header {
		position: sticky;
		top: 0;
		z-index: 50;
		border-bottom: 1px solid rgba(226, 232, 240, 0.9);
		background: rgba(255, 255, 255, 0.86);
		backdrop-filter: blur(18px);
	}

	.header-inner {
		max-width: 82rem;
		height: 4.5rem;
		margin: 0 auto;
		padding: 0 1.5rem;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 2rem;
	}

	.brand {
		display: inline-flex;
		align-items: center;
		gap: 0.65rem;
		color: #2563eb;
		font-size: 1.15rem;
		font-weight: 900;
		letter-spacing: -0.035em;
		text-decoration: none;
		white-space: nowrap;
		min-width: 0;
	}

	.brand-logo {
		display: block;
		width: auto;
		flex: none;
	}

	.brand-logo-full {
		height: 1.75rem;
	}

	.brand-logo-icon {
		display: none;
		height: 2rem;
	}

	.desktop-nav {
		display: flex;
		align-items: center;
		gap: 1.6rem;
		margin-right: auto;
	}

	.desktop-nav a,
	.secondary-link {
		color: #0f172a;
		font-size: 0.95rem;
		font-weight: 650;
		text-decoration: none;
		transition: color 140ms ease;
	}

	.desktop-nav a:hover,
	.secondary-link:hover {
		color: #2563eb;
	}

	.header-actions {
		display: flex;
		align-items: center;
		gap: 1rem;
		flex: none;
	}

	.quote-button {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		height: 2.65rem;
		padding: 0 1.15rem;
		border-radius: 0.65rem;
		background: #3842f5;
		color: #ffffff;
		font-size: 0.9rem;
		font-weight: 850;
		text-decoration: none;
		box-shadow: 0 12px 26px rgba(37, 99, 235, 0.22);
		transition:
			transform 140ms ease,
			box-shadow 140ms ease,
			background 140ms ease;
		white-space: nowrap;
		flex: none;
	}

	.quote-label-short {
		display: none;
	}

	.quote-button:hover {
		transform: translateY(-1px);
		background: #2632e8;
		box-shadow: 0 16px 32px rgba(37, 99, 235, 0.28);
	}

	.menu-toggle {
		display: none;
		align-items: center;
		justify-content: center;
		width: 2.5rem;
		height: 2.5rem;
		padding: 0;
		border: 1px solid rgba(148, 163, 184, 0.35);
		border-radius: 0.7rem;
		background: rgba(255, 255, 255, 0.92);
		color: #0f172a;
		box-shadow: 0 8px 20px rgba(15, 23, 42, 0.06);
		flex: none;
	}

	.menu-toggle :global(svg) {
		width: 1.2rem;
		height: 1.2rem;
	}

	.menu-backdrop {
		position: fixed;
		inset: 0;
		z-index: 45;
		border: 0;
		/* background: rgba(15, 23, 42, 0.4); */
		background: transparent;
	}

	.mobile-menu {
		position: fixed;
		left: 1rem;
		right: 1rem;
		top: calc(4.5rem + 0.5rem);
		z-index: 60;
		display: grid;
		gap: 0.35rem;
		padding: 0.85rem;
		border: 1px solid rgba(226, 232, 240, 0.95);
		border-radius: 1rem;
		background: rgba(255, 255, 255, 0.98);
		box-shadow: 0 24px 48px rgba(15, 23, 42, 0.14);
	}

	.mobile-menu-links,
	.mobile-menu-footer {
		display: grid;
	}

	.mobile-menu-links {
		gap: 0.15rem;
	}

	.mobile-menu-footer {
		margin-top: 0.35rem;
		padding-top: 0.35rem;
		border-top: 1px solid rgba(226, 232, 240, 1);
		gap: 0.15rem;
	}

	.mobile-menu a {
		padding: 0.78rem 0.85rem;
		border-radius: 0.75rem;
		color: #0f172a;
		font-size: 0.98rem;
		font-weight: 650;
		text-decoration: none;
	}

	.mobile-menu a:hover,
	.mobile-menu a:focus-visible {
		background: #eff6ff;
		color: #2563eb;
	}

	@media (max-width: 960px) {
		.desktop-nav,
		.secondary-link {
			display: none;
		}

		.menu-toggle {
			display: inline-flex;
		}

		.header-inner {
			gap: 0.75rem;
		}
	}

	@media (max-width: 520px) {
		.header-inner {
			height: 4rem;
			padding: 0 1rem;
			gap: 0.6rem;
		}

		.mobile-menu {
			top: calc(4rem + 0.5rem);
			left: 0.75rem;
			right: 0.75rem;
		}

		.brand {
			font-size: 1rem;
			gap: 0.55rem;
		}

		.brand-logo-full {
			display: none;
		}

		.brand-logo-icon {
			display: block;
		}

		.quote-button {
			height: 2.45rem;
			padding: 0 0.95rem;
			font-size: 0.82rem;
		}
	}

	@media (max-width: 380px) {
		.quote-label-full {
			display: none;
		}

		.quote-label-short {
			display: inline;
		}

		.header-inner {
			gap: 0.5rem;
		}

		.header-actions {
			gap: 0.5rem;
		}

		.quote-button {
			padding: 0 0.75rem;
		}

		.menu-toggle {
			width: 2.35rem;
			height: 2.35rem;
		}
	}
</style>
