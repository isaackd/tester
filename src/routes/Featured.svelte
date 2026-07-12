<script lang="ts">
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
</script>

<section class="projects-section full-bleed">
	<div class="projects-header">
		<!-- <p class="eyebrow">Visual proof</p> -->
		<h2>Featured Projects</h2>
		<p>
			A snapshot of the kind of precise, functional parts customers can move from CAD file to
			finished print.
		</p>
	</div>

	<div class="projects-grid">
		{#each projects as project}
			<article class="project-card">
				<div class="project-image">
					<img src={project.image} alt={project.title} />
				</div>

				<div class="project-content">
					<div>
						<p class="project-category">{project.category}</p>
						<h3>{project.title}</h3>
					</div>

					<p class="project-description">{project.description}</p>

					<p class="project-material">{project.material}</p>
				</div>
			</article>
		{/each}
	</div>
</section>

<style>
	.projects-section {
		width: 100%;
		padding: 6rem 1.5rem;
		background: #f8fafc;
		color: #0f172a;
	}

	.projects-header {
		max-width: 42rem;
		margin: 0 auto 3.5rem;
		text-align: center;
	}

	.projects-header h2 {
		margin: 0;
		font-size: clamp(2rem, 4vw, 3rem);
		line-height: 1.05;
		font-weight: 850;
		letter-spacing: -0.05em;
	}

	.projects-header p {
		margin: 1rem 0 0;
		color: #64748b;
		font-size: 1rem;
		line-height: 1.7;
	}

	.projects-grid {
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

	.project-image {
		height: 16rem;
		overflow: hidden;
		background: #e2e8f0;
	}

	.project-image img {
		width: 100%;
		height: 100%;
		display: block;
		object-fit: cover;
	}

	.project-content {
		padding: 1.35rem;
	}

	.project-category {
		margin: 0 0 0.45rem;
		color: #2563eb;
		font-size: 0.72rem;
		font-weight: 850;
		letter-spacing: 0.1em;
		text-transform: uppercase;
	}

	.project-card h3 {
		margin: 0;
		font-size: 1.15rem;
		line-height: 1.25;
		font-weight: 850;
		letter-spacing: -0.04em;
	}

	.project-description {
		margin: 0.75rem 0 0;
		color: #64748b;
		font-size: 0.92rem;
		line-height: 1.6;
	}

	.project-material {
		margin: 1rem 0 0;
		color: #64748b;
		font-size: 0.9rem;
		font-weight: 700;
	}

	:global(main.wrapper) {
		padding-bottom: 2rem;
	}

	@media (max-width: 900px) {
		.projects-grid {
			grid-template-columns: 1fr;
			max-width: 32rem;
		}
	}

	@media (max-width: 560px) {
		.projects-section {
			padding: 4.5rem 1.25rem;
		}

		.project-image {
			height: 13rem;
		}
	}
</style>
