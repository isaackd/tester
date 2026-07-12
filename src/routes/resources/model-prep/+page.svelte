<script lang="ts">
</script>

<svelte:head>
	<title>Preparing Your Model | Protomass 3D</title>
	<meta
		name="description"
		content="Simple guide to preparing your 3D model for printing. Learn about scale, wall thickness, supports, and common mistakes."
	/>
</svelte:head>

<section class="blog-page full-bleed">
	<div class="container">
		<p class="eyebrow">Resource</p>

		<h1>Preparing your model for 3D printing</h1>

		<p class="intro">
			Before you upload your model, it’s worth doing a few quick checks. Most print issues come from
			small problems that are easy to fix early.
		</p>

		<h2>1. Check your scale</h2>
		<p>
			Make sure your model is the correct size. Different programs use different units, so something
			designed in millimeters might import much larger or smaller than expected.
		</p>
		<p>A good habit is to double-check key dimensions before exporting your file.</p>

		<h2>2. Make sure walls are thick enough</h2>
		<p>
			Thin walls are one of the most common issues. If a part is too thin, it may not print at all
			or will be very fragile.
		</p>
		<p>
			As a general rule, aim for at least 1–1.2mm thickness for basic parts, and thicker for
			anything functional.
		</p>

		<h2>3. Avoid problematic overhangs</h2>
		<p>3D printers build layer by layer. Large overhangs without support can sag or fail.</p>
		<p>
			Try to design parts so they sit flat, or avoid steep angles when possible. Splitting a model
			into multiple pieces can also help.
		</p>

		<h2>4. Check your model for errors</h2>
		<p>
			Your model should be a closed, solid shape. Problems like holes, missing faces, or overlapping
			geometry can cause issues when printing.
		</p>
		<p>If your software has a “repair” or “solidify” tool, it’s worth running before export.</p>

		<h2>5. Choose the right material</h2>
		<p>Different materials behave differently:</p>
		<ul>
			<li>PLA is good for simple prints and display parts</li>
			<li>PETG is stronger and better for functional pieces</li>
			<li>ABS is more durable and impact-resistant</li>
		</ul>
		<p>If you're unsure, starting with PLA is usually a safe choice.</p>

		<h2>6. Plan for how the part will be used</h2>
		<p>
			A printed part is not always identical to a machined or molded one. Think about how it will be
			used:
		</p>
		<ul>
			<li>Will it need strength?</li>
			<li>Does it need to fit with other parts?</li>
			<li>Will it be under stress or heat?</li>
		</ul>

		<h2>Common mistakes</h2>
		<ul>
			<li>Wrong scale or units</li>
			<li>Walls that are too thin</li>
			<li>Ignoring overhangs</li>
			<li>Uploading broken geometry</li>
		</ul>

		<p class="closing">
			Once your model looks good, upload it and check the quote. If there are any issues, you’ll
			usually catch them right away.
		</p>
	</div>
</section>

<style>
	.blog-page {
		width: 100%;
		padding: 5rem 1.5rem 6rem;
		background:
			radial-gradient(circle at 50% 0%, rgba(37, 99, 235, 0.08), transparent 32rem), #ffffff;
		color: #0f172a;
	}

	.container {
		max-width: 42rem;
		margin: 0 auto;
	}

	.eyebrow {
		margin-bottom: 0.5rem;
		color: #2563eb;
		font-size: 0.75rem;
		font-weight: 700;
		letter-spacing: 0.1em;
		text-transform: uppercase;
	}

	h1 {
		margin: 0;
		font-size: clamp(2.2rem, 5vw, 3.2rem);
		font-weight: 800;
		line-height: 1.1;
	}

	.intro {
		margin-top: 1rem;
		color: #475569;
		line-height: 1.7;
	}

	h2 {
		margin-top: 2rem;
		font-size: 1.25rem;
		font-weight: 700;
	}

	p {
		margin-top: 0.5rem;
		color: #475569;
		line-height: 1.7;
	}

	ul {
		margin-top: 0.5rem;
		padding-left: 1.2rem;
		color: #475569;
		line-height: 1.7;
	}

	.closing {
		margin-top: 2rem;
		font-weight: 600;
		color: #0f172a;
	}

	@media (max-width: 640px) {
		.blog-page {
			padding: 4rem 1.25rem;
		}
	}
</style>
