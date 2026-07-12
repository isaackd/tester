<script lang="ts">
	import { onMount } from "svelte";
	import * as THREE from "three";
	import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

	type PackingPlacement = {
		itemId: string;
		quantityIndex: number;
		position: readonly [number, number, number];
		dimension: readonly [number, number, number];
	};

	type PackingBox = {
		widthMm: number;
		heightMm: number;
		depthMm: number;
	};

	type PackingDimensions = {
		width: number;
		height: number;
		depth: number;
	};

	interface Props {
		box: PackingBox;
		usableBox: PackingDimensions;
		placements: PackingPlacement[];
	}

	let { box, usableBox, placements }: Props = $props();

	let container: HTMLDivElement | null = null;

	const itemColors = [
		0xe76f51, 0x2a9d8f, 0xe9c46a, 0x577590, 0xf4a261, 0x7b6d8d, 0x4d908e, 0xbc4749,
	];

	onMount(() => {
		if (!container) {
			return;
		}

		const scene = new THREE.Scene();
		scene.background = new THREE.Color(0xf7f4ee);

		const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 10000);
		const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
		renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
		container.appendChild(renderer.domElement);

		const controls = new OrbitControls(camera, renderer.domElement);
		controls.enableDamping = true;
		controls.minDistance = 40;
		controls.maxDistance = 4000;

		scene.add(new THREE.AmbientLight(0xffffff, 1.3));

		const keyLight = new THREE.DirectionalLight(0xffffff, 1.7);
		keyLight.position.set(box.widthMm, box.heightMm * 1.5, box.depthMm * 1.2);
		scene.add(keyLight);

		const fillLight = new THREE.DirectionalLight(0xfff1d6, 0.7);
		fillLight.position.set(-box.widthMm * 0.8, box.heightMm * 0.4, -box.depthMm);
		scene.add(fillLight);

		const root = new THREE.Group();
		scene.add(root);

		const wallClearance = Math.max(0, (box.widthMm - usableBox.width) / 2);
		const topBottomClearance = Math.max(0, (box.heightMm - usableBox.height) / 2);
		const frontBackClearance = Math.max(0, (box.depthMm - usableBox.depth) / 2);

		const boxGeometry = new THREE.BoxGeometry(box.widthMm, box.heightMm, box.depthMm);
		root.add(
			new THREE.Mesh(
				boxGeometry,
				new THREE.MeshStandardMaterial({
					color: 0xf8f1e3,
					transparent: true,
					opacity: 0.08,
					roughness: 0.95,
					metalness: 0,
					side: THREE.BackSide,
					depthWrite: false,
					polygonOffset: true,
					polygonOffsetFactor: 1,
					polygonOffsetUnits: 1,
				})
			)
		);
		root.add(
			new THREE.LineSegments(
				new THREE.EdgesGeometry(boxGeometry),
				new THREE.LineBasicMaterial({
					color: 0x6f6251,
					transparent: true,
					opacity: 0.9,
					depthTest: false,
				})
			)
		);

		const usableBoxGeometry = new THREE.BoxGeometry(
			usableBox.width,
			usableBox.height,
			usableBox.depth
		);
		root.add(
			new THREE.LineSegments(
				new THREE.EdgesGeometry(usableBoxGeometry),
				new THREE.LineBasicMaterial({
					color: 0x8f98a6,
					transparent: true,
					opacity: 0.85,
					depthTest: false,
				})
			)
		);

		for (const placement of placements) {
			const [itemWidth, itemHeight, itemDepth] = placement.dimension;
			const [x, y, z] = placement.position;
			const color = itemColors[placement.quantityIndex % itemColors.length] ?? itemColors[0];
			const itemGeometry = new THREE.BoxGeometry(itemWidth, itemHeight, itemDepth);

			const itemMesh = new THREE.Mesh(
				itemGeometry,
				new THREE.MeshStandardMaterial({
					color,
					transparent: true,
					opacity: 0.72,
					roughness: 0.42,
					metalness: 0.08,
					depthWrite: false,
					polygonOffset: true,
					polygonOffsetFactor: 1,
					polygonOffsetUnits: 1,
				})
			);
			itemMesh.position.set(
				x + itemWidth / 2 - box.widthMm / 2 + wallClearance,
				y + itemHeight / 2 - box.heightMm / 2 + topBottomClearance,
				z + itemDepth / 2 - box.depthMm / 2 + frontBackClearance
			);
			root.add(itemMesh);

			const itemEdges = new THREE.LineSegments(
				new THREE.EdgesGeometry(itemGeometry),
				new THREE.LineBasicMaterial({
					color: 0x2d2418,
					transparent: true,
					opacity: 0.45,
					depthTest: false,
				})
			);
			itemEdges.position.copy(itemMesh.position);
			root.add(itemEdges);
		}

		root.rotation.y = Math.PI / 5;
		root.rotation.x = -Math.PI / 10;

		const maxDimension = Math.max(box.widthMm, box.heightMm, box.depthMm);
		camera.position.set(maxDimension * 1.35, maxDimension * 0.95, maxDimension * 1.4);
		camera.lookAt(0, 0, 0);
		controls.target.set(0, 0, 0);
		controls.update();

		const resize = () => {
			if (!container) {
				return;
			}

			const width = container.clientWidth || 320;
			const height = container.clientHeight || 320;
			camera.aspect = width / height;
			camera.updateProjectionMatrix();
			renderer.setSize(width, height);
		};

		const resizeObserver = new ResizeObserver(resize);
		resizeObserver.observe(container);
		resize();

		let frameId = 0;
		const render = () => {
			controls.update();
			renderer.render(scene, camera);
			frameId = window.requestAnimationFrame(render);
		};
		render();

		return () => {
			window.cancelAnimationFrame(frameId);
			resizeObserver.disconnect();
			controls.dispose();
			renderer.dispose();
			container?.removeChild(renderer.domElement);
		};
	});
</script>

<div class="packing-visualization" bind:this={container}></div>

<style>
	.packing-visualization {
		width: 100%;
		min-height: 320px;
		border: 1px solid rgba(111, 98, 81, 0.14);
		border-radius: 1rem;
		background:
			radial-gradient(circle at top, rgba(255, 255, 255, 0.96), rgba(247, 244, 238, 0.92) 55%),
			linear-gradient(180deg, rgba(233, 222, 205, 0.42), rgba(247, 244, 238, 0.92));
		overflow: hidden;
	}

	.packing-visualization :global(canvas) {
		display: block;
		width: 100%;
		height: 100%;
	}

	@media (max-width: 640px) {
		.packing-visualization {
			min-height: 260px;
		}
	}
</style>
