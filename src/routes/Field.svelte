<script lang="ts">
	import { onMount } from "svelte";
	import * as THREE from "three";
	import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";

	let container: HTMLDivElement;
	let isReady = false;

	onMount(() => {
		const scene = new THREE.Scene();

		const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
		camera.position.set(-0.5, -0.5, 10);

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
			isReady = true;
		});

		container.appendChild(renderer.domElement);

		const group = new THREE.Group();
		scene.add(group);

		const material = new THREE.MeshStandardMaterial({
			color: 0xefefef,
			roughness: 0.62,
			metalness: 0.05,
		});

		const geometries = [
			new THREE.BoxGeometry(0.55, 0.55, 0.55),
			new THREE.SphereGeometry(0.34, 32, 32),
			new THREE.ConeGeometry(0.36, 0.72, 32),
			new THREE.TorusGeometry(0.28, 0.09, 20, 48),
		];

		const shapes: THREE.Mesh[] = [];
		const columns = 9;
		const rows = 5;
		const spacing = 1.35;

		for (let y = 0; y < rows; y++) {
			for (let x = 0; x < columns; x++) {
				const geometry = geometries[(x + y) % geometries.length];
				const mesh = new THREE.Mesh(geometry, material);

				mesh.position.set(
					(x - (columns - 1) / 2) * spacing,
					(y - (rows - 1) / 2) * spacing * 0.72,
					Math.sin(x * 0.9 + y * 0.7) * 0.45
				);

				mesh.rotation.set(
					Math.random() * Math.PI,
					Math.random() * Math.PI,
					Math.random() * Math.PI
				);

				const baseScale = 0.75 + Math.random() * 0.35;
				mesh.scale.setScalar(baseScale);

				mesh.userData = {
					baseY: mesh.position.y,
					baseZ: mesh.position.z,
					baseScale,
					phase: Math.random() * Math.PI * 2,
					speed: 0.25 + Math.random() * 0.25,
				};

				shapes.push(mesh);
				group.add(mesh);
			}
		}

		scene.add(new THREE.AmbientLight(0xffffff, 2.2));

		const light = new THREE.DirectionalLight(0xffffff, 2.4);
		light.position.set(4, 6, 7);
		scene.add(light);

		let targetScale = 1.5;
		let currentScale = targetScale;

		function resize() {
			const width = container.clientWidth;
			const height = container.clientHeight;

			camera.aspect = width / height;
			camera.updateProjectionMatrix();
			renderer.setSize(width, height);
		}

		function getScrollScale() {
			const rect = container?.getBoundingClientRect();
			if (!rect) return;
			const progress = 1 - rect.top / window.innerHeight;

			return THREE.MathUtils.clamp(0.82 + progress * 0.45, 0.82, 1.45);
		}

		function animate(time: number) {
			requestAnimationFrame(animate);

			const t = time * 0.001;
			targetScale = 0.7 + (getScrollScale() || 0);
			currentScale = THREE.MathUtils.lerp(currentScale, targetScale, 0.06);
			group.scale.setScalar(currentScale);

			group.rotation.y = Math.sin(t * 0.18) * 0.18;
			group.rotation.x = Math.sin(t * 0.14) * 0.08;

			for (const shape of shapes) {
				const { baseY, baseZ, baseScale, phase, speed } = shape.userData;

				shape.position.y = baseY + Math.sin(t * speed + phase) * 0.12;
				shape.position.z = baseZ + Math.cos(t * speed + phase) * 0.18;

				const pulse = 1 + Math.sin(t * 0.8 + phase) * 0.06;
				shape.scale.setScalar(baseScale * pulse);

				shape.rotation.x += 0.003 * speed;
				shape.rotation.y += 0.004 * speed;
			}

			renderer.render(scene, camera);
		}

		resize();
		requestAnimationFrame(animate);

		window.addEventListener("resize", resize);

		return () => {
			window.removeEventListener("resize", resize);

			for (const geometry of geometries) {
				geometry.dispose();
			}

			material.dispose();
			renderer.dispose();
			renderer.domElement.remove();
		};
	});
</script>

<section class:ready={isReady} class="shape-field full-bleed">
	<div bind:this={container} class="scene"></div>
</section>

<style>
	.shape-field {
		height: 100svh;
		min-height: 34rem;
		overflow: hidden;
		background:
			radial-gradient(circle at 50% 40%, rgba(0, 0, 0, 0.045), transparent 30rem),
			linear-gradient(180deg, #ffffff 0%, #f8fafc 100%);
		position: absolute;
		top: 0;
		opacity: 0;
		filter: blur(8px);
		transform: scale(0.985);
		transition:
			opacity 520ms ease,
			filter 520ms ease,
			transform 700ms cubic-bezier(0.22, 1, 0.36, 1);
		z-index: -1;
	}

	.shape-field.ready {
		opacity: 0.7;
		filter: blur(1px);
		transform: scale(1);
	}

	.scene {
		position: absolute;
		inset: 0;
	}

	:global(canvas) {
		display: block;
	}

	@media (max-width: 640px) {
		.shape-field {
			height: calc((100svh - var(--header-height, 64px)) * 0.9);
			min-height: 28rem;
		}
	}
</style>
