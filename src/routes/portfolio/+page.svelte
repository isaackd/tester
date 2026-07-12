<script lang="ts">
	import ArrowForwardIcon from "~icons/ion/arrow-forward-outline";
	import SparklesIcon from "~icons/ion/Sparkles";

	const projects = [
		{
			title: "Toy Boat",
			category: "Hobby Project",
			material: "Resin",
			image: "/portfolio/project_boat.png",
			description: "A display boat with smooth curves and fine detail in a small-format model.",
		},

		{
			title: "Functional Gear Set",
			category: "Mechanical",
			material: "Nylon",
			image: "/portfolio/project_gears.png",
			description: "A printed gear set made for fitment and motion testing.",
		},

		{
			title: "Product Enclosure",
			category: "Functional",
			material: "Matte PLA",
			image: "/portfolio/project_pi.png",
			description: "A custom Raspberry Pi enclosure designed to protect the board.",
		},
	];

	const featuredProject = {
		image: "/portfolio/project_mount.png",
		alt: "Featured Protomass 3D printed project",
	};
</script>

<svelte:head>
	<title>Portfolio | Protomass 3D</title>
	<meta
		name="description"
		content="Explore example 3D printing projects from Protomass 3D, including hobby prints, prototypes, accessories, repair parts, and creative builds."
	/>
</svelte:head>

<section class="portfolio-page full-bleed">
	<div class="portfolio-hero">
		<!-- <div class="icon-badge">
			<SparklesIcon />
		</div> -->

		<p class="eyebrow">Portfolio</p>

		<h1>Real prints, real ideas</h1>

		<p>
			A collection of example projects showing what you can make with simple uploads, practical
			materials, and clean 3D printing.
		</p>
	</div>

	<div class="featured-project">
		<div class="featured-visual">
			<img src={featuredProject.image} alt={featuredProject.alt} />
		</div>

		<!-- {
			title: "Camera Mount Bracket",
			category: "Functional",
			material: "Resin",
			image: "/portfolio/project_mount.png",
			description:
				"A compact camera mount designed to hold position securely while keeping the overall part lightweight and cleanly finished.",
		}, -->

		<div class="featured-copy">
			<p class="eyebrow">Featured project</p>
			<h2>Camera Mount Bracket</h2>
			<p>
				A compact camera mount designed to hold position securely while keeping the overall part
				lightweight.
			</p>

			<div class="stats">
				<div>
					<strong>Carbon Fibre</strong>
					<span>Material</span>
				</div>
				<div>
					<strong>3 days</strong>
					<span>Turnaround</span>
				</div>
			</div>
		</div>
	</div>

	<div class="section-header">
		<p class="eyebrow">Project examples</p>
		<h2>Made for hobbyists, makers, and small projects</h2>
	</div>

	<div class="portfolio-grid">
		{#each projects as project}
			<article class="project-card">
				<div class="project-visual">
					<img src={project.image} alt={project.title} />
				</div>

				<div class="project-content">
					<p class="project-category">{project.category}</p>
					<h3>{project.title}</h3>
					<p>{project.description}</p>

					<div class="project-footer">
						<span>{project.material}</span>
						<!-- <button>
							View details
							<ArrowForwardIcon />
						</button> -->
					</div>
				</div>
			</article>
		{/each}
	</div>
</section>

<style>
	.portfolio-page {
		width: 100%;
		padding: 5.5rem 1.5rem 6rem;
		background:
			radial-gradient(circle at 50% 0%, rgba(37, 99, 235, 0.11), transparent 34rem),
			linear-gradient(180deg, #ffffff 0%, #f8fafc 100%);
		color: #0f172a;
	}

	.portfolio-hero,
	.section-header {
		max-width: 48rem;
		margin: 0 auto 3.5rem;
		text-align: center;
	}

	.eyebrow,
	.project-category {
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
		letter-spacing: -0.04em;
	}

	.portfolio-hero p:not(.eyebrow),
	.section-header p:not(.eyebrow) {
		max-width: 40rem;
		margin: 1.2rem auto 0;
		color: #475569;
		font-size: clamp(1rem, 2vw, 1.15rem);
		line-height: 1.75;
	}

	.featured-project {
		max-width: 72rem;
		margin: 0 auto 5rem;
		padding: 1rem;
		border: 1px solid #e2e8f0;
		border-radius: 1.75rem;
		background: #ffffff;
		box-shadow: 0 24px 60px rgba(15, 23, 42, 0.08);
		display: grid;
		grid-template-columns: minmax(0, 1.15fr) minmax(20rem, 0.85fr);
		gap: 1.5rem;
		align-items: center;
	}

	.featured-visual {
		min-height: 24rem;
		border-radius: 1.25rem;
		overflow: hidden;
		background: #e2e8f0;
	}

	.featured-visual img,
	.project-visual img {
		width: 100%;
		height: 100%;
		display: block;
		object-fit: cover;
	}

	.featured-copy {
		padding: 1rem 1rem 1rem 0;
	}

	.featured-copy h2,
	.section-header h2 {
		margin: 0;
		color: #08081f;
		font-size: clamp(2rem, 4vw, 3rem);
		line-height: 1.05;
		font-weight: 900;
		letter-spacing: -0.055em;
	}

	.featured-copy p:not(.eyebrow) {
		margin: 1rem 0 0;
		color: #64748b;
		font-size: 1rem;
		line-height: 1.7;
	}

	.stats {
		margin-top: 1.5rem;
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 0.75rem;
	}

	.stats div {
		padding: 1rem;
		border: 1px solid #e2e8f0;
		border-radius: 1rem;
		background: #f8fafc;
	}

	.stats strong,
	.stats span {
		display: block;
	}

	.stats strong {
		color: #0f172a;
		font-size: 1rem;
		font-weight: 900;
	}

	.stats span {
		margin-top: 0.3rem;
		color: #64748b;
		font-size: 0.78rem;
		font-weight: 700;
	}

	.portfolio-grid {
		max-width: 72rem;
		margin: 0 auto;
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 1.25rem;
	}

	.project-card {
		overflow: hidden;
		border: 1px solid #e2e8f0;
		border-radius: 1.5rem;
		background: #ffffff;
		box-shadow: 0 18px 44px rgba(15, 23, 42, 0.07);
	}

	.project-visual {
		height: 14rem;
		overflow: hidden;
		background: #e2e8f0;
	}

	.project-content {
		padding: 1.35rem;
	}

	.project-content h3 {
		margin: 0;
		color: #0f172a;
		font-size: 1.15rem;
		line-height: 1.25;
		font-weight: 850;
		letter-spacing: -0.04em;
	}

	.project-content p:not(.project-category) {
		margin: 0.75rem 0 0;
		color: #64748b;
		font-size: 0.92rem;
		line-height: 1.6;
	}

	.project-footer {
		margin-top: 1.25rem;
		padding-top: 1rem;
		border-top: 1px solid #e2e8f0;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
	}

	.project-footer span {
		color: #2563eb;
		font-size: 0.85rem;
		font-weight: 850;
	}

	@media (max-width: 950px) {
		.featured-project,
		.portfolio-grid {
			grid-template-columns: 1fr;
		}

		.featured-copy {
			padding: 0.5rem;
		}
	}

	@media (max-width: 560px) {
		.portfolio-page {
			padding: 4.5rem 1.25rem;
		}

		.featured-visual {
			min-height: 18rem;
		}

		.stats {
			grid-template-columns: 1fr;
		}
	}
</style>
