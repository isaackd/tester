<script lang="ts">
	import { onMount } from "svelte";
	import * as THREE from "three";
	import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";

	let container: HTMLDivElement;

	onMount(() => {
		const scene = new THREE.Scene();

		const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
		camera.position.set(0, 0, 8);

		const renderer = new THREE.WebGLRenderer({
			antialias: true,
			alpha: true,
		});

		renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

		renderer.outputColorSpace = THREE.SRGBColorSpace;
		renderer.toneMapping = THREE.ACESFilmicToneMapping;
		renderer.toneMappingExposure = 1.2;

		renderer.shadowMap.enabled = true;
		renderer.shadowMap.type = THREE.PCFSoftShadowMap;

		const pmremGenerator = new THREE.PMREMGenerator(renderer);
		pmremGenerator.compileEquirectangularShader();

		new HDRLoader().load("/hdr/studio_small_09_1k.hdr", (hdrTexture) => {
			const envMap = pmremGenerator.fromEquirectangular(hdrTexture).texture;

			scene.environment = envMap;
			// threeScene.environmentIntensity = 1.5;

			// Optional. Use this only if you want the HDR visible as the background.
			// threeScene.background = envMap;

			hdrTexture.dispose();
			pmremGenerator.dispose();

			renderer.render(scene, camera);
		});

		container.appendChild(renderer.domElement);

		const group = new THREE.Group();
		scene.add(group);

		const material = new THREE.MeshPhysicalMaterial({
			color: 0xefefef,
			roughness: 0.55,
			metalness: 0.05,
		});

		const shapes = [
			new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.05, 1.05), material),
			// new THREE.Mesh(new THREE.SphereGeometry(0.62, 48, 48), material),
			// new THREE.Mesh(new THREE.ConeGeometry(0.68, 1.25, 48), material),
			new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.16, 32, 96), material),
		];

		shapes[0].position.set(-2.55, 0.45, 2);
		// shapes[1].position.set(1, -0.8, 5);
		shapes[1].position.set(2.5, 1, 2);
		// shapes[2].position.set(2.5, 1, 2);
		// shapes[3].position.set(2.35, -0.35, 0.05);

		shapes.forEach((shape) => group.add(shape));

		scene.add(new THREE.AmbientLight(0xffffff, 1.8));

		// const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
		// keyLight.position.set(4, 5, 6);
		// scene.add(keyLight);

		let targetScale = 1;
		let currentScale = 1;

		function resize() {
			const width = container.clientWidth;
			const height = container.clientHeight;

			camera.aspect = width / height;
			camera.updateProjectionMatrix();
			renderer.setSize(width, height);
		}

		function updateScale() {
			if (!container) return;
			const rect = container.getBoundingClientRect();
			const progress = 1 - rect.top / window.innerHeight;

			targetScale = THREE.MathUtils.clamp(0.75 + progress * 0.55, 0.75, 1.55);
		}

		function animate() {
			requestAnimationFrame(animate);

			updateScale();

			currentScale = THREE.MathUtils.lerp(currentScale, targetScale, 0.06);
			group.scale.setScalar(currentScale);

			// group.rotation.y += 0.0025;

			shapes[0].rotation.x += 0.003;
			shapes[0].rotation.y += 0.004;

			shapes[1].rotation.y += 0.002;

			// shapes[2].rotation.x += 0.003;
			// shapes[2].rotation.z += 0.002;

			// shapes[3].rotation.x += 0.004;
			// shapes[3].rotation.y += 0.003;

			renderer.render(scene, camera);
		}

		resize();
		animate();

		window.addEventListener("resize", resize);

		return () => {
			window.removeEventListener("resize", resize);
			renderer.dispose();
			renderer.domElement.remove();
		};
	});
</script>

<section class="shape-hero full-bleed">
	<div bind:this={container} class="scene"></div>
</section>

<style>
	.shape-hero {
		height: calc((100svh - var(--header-height, 72px)) * 0.9);
		min-height: 34rem;
		position: relative;
		overflow: hidden;
		background:
			radial-gradient(circle at 50% 42%, rgba(0, 0, 0, 0.045), transparent 28rem),
			linear-gradient(180deg, #ffffff 0%, #f8fafc 100%);
		position: absolute;
	}

	.scene {
		position: absolute;
		inset: 0;
	}

	:global(canvas) {
		display: block;
	}

	@media (max-width: 640px) {
		.shape-hero {
			height: calc((100svh - var(--header-height, 64px)) * 0.9);
			min-height: 28rem;
		}
	}
</style>
