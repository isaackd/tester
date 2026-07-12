<script lang="ts">
	import { resolve } from "$app/paths";
	import * as OV from "online-3d-viewer";
	import { onMount } from "svelte";
	import { cacheModelFile, getCachedModelFile } from "$lib/idb";
	import Spinner from "./Spinner.svelte";
	import { fade } from "svelte/transition";
	import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
	interface Props {
		model: string | File | null;
		fullWidth?: boolean;
	}

	let { model, fullWidth = false }: Props = $props();

	let container: HTMLDivElement | null = null;
	let viewer: OV.EmbeddedViewer | null = null;
	let viewerResizeObserver: ResizeObserver | null = null;
	let zoomLimits: { minDistance: number; maxDistance: number } | null = null;
	let activeMaterialType = "pla";
	let modelLoading = $state(true);

	let loadTimer: ReturnType<typeof setTimeout> | undefined;

	function setModelLoading(value: boolean) {
		clearTimeout(loadTimer);
		loadTimer = setTimeout(
			() => {
				modelLoading = value;
			},
			value ? 0 : 0
		);
	}

	function isDirectModelUrl(value: string) {
		return value.startsWith("/") || value.startsWith("http://") || value.startsWith("https://");
	}

	async function fetchAsFile(url: string, modelId: string) {
		const response = await fetch(url);

		if (!response.ok) {
			throw new Error(`Failed to fetch file: ${response.status} ${response.statusText}`);
		}

		const blob = await response.blob();
		const contentHash = response.headers.get("X-Model-Content-Hash");
		const originalFileName = response.headers.get("X-Model-Original-File-Name") ?? modelId;
		const file = new File([blob], originalFileName, { type: blob.type });

		return {
			file,
			contentHash,
			originalFileName,
		};
	}

	function resizeViewer() {
		const host = container;
		if (!viewer || !host) {
			return;
		}

		const underViewer = viewer.GetViewer();
		const width = host.clientWidth || 455;
		const height = fullWidth ? host.clientHeight || 400 : 400;
		underViewer.Resize(width, height);
	}

	function clampZoomDistance(navigation: OV.Navigation) {
		if (!zoomLimits) {
			return;
		}

		const direction = OV.SubCoord3D(navigation.camera.center, navigation.camera.eye);
		const distance = direction.Length();

		if (distance >= zoomLimits.minDistance && distance <= zoomLimits.maxDistance) {
			return;
		}

		const clampedDistance = Math.min(
			Math.max(distance, zoomLimits.minDistance),
			zoomLimits.maxDistance
		);
		const clampedCamera = navigation.camera.Clone();
		const centerEyeDirection = OV.SubCoord3D(clampedCamera.eye, clampedCamera.center).Normalize();
		clampedCamera.eye = clampedCamera.center.Clone().Offset(centerEyeDirection, clampedDistance);
		navigation.SetCamera(clampedCamera);
	}

	type PrintingMaterialPreset = {
		color: number;
		metalness?: number;
		roughness?: number;
		clearcoat?: number;
		clearcoatRoughness?: number;
		transparent?: boolean;
		opacity?: number;
		transmission?: number;
		thickness?: number;
		ior?: number;
		emissive?: number;
		emissiveIntensity?: number;
		bumpScale?: number;
		surface?: "fdm" | "carbon_fiber" | "smooth";
	};

	function installZoomClamp() {
		const navigation = viewer?.GetViewer().navigation;
		if (
			!navigation ||
			(navigation as OV.Navigation & { __zoomClampInstalled?: boolean }).__zoomClampInstalled
		) {
			return;
		}

		const originalZoom = navigation.Zoom.bind(navigation);
		navigation.Zoom = (ratio: number) => {
			if (!zoomLimits) {
				originalZoom(ratio);
				return;
			}

			const direction = OV.SubCoord3D(navigation.camera.center, navigation.camera.eye);
			const currentDistance = direction.Length();
			const nextDistance = currentDistance * (1 - ratio);
			const clampedDistance = Math.min(
				Math.max(nextDistance, zoomLimits.minDistance),
				zoomLimits.maxDistance
			);
			const adjustedRatio = 1 - clampedDistance / currentDistance;

			originalZoom(adjustedRatio);
			clampZoomDistance(navigation);
		};

		(navigation as OV.Navigation & { __zoomClampInstalled?: boolean }).__zoomClampInstalled = true;
	}

	onMount(() => {
		const host = container;
		if (!host) {
			return;
		}

		viewer = new OV.EmbeddedViewer(host, {
			onModelLoaded: () => {
				const underViewer = viewer?.GetViewer();
				const camera = underViewer?.GetCamera();
				if (!underViewer || !camera) {
					setModelLoading(false);
					return;
				}

				applyPrintingMaterial(activeMaterialType);

				let direction = OV.SubCoord3D(camera.center, camera.eye);
				let distance = direction.Length();
				let move = distance * -0.4;
				const newCam = camera.Clone();
				newCam.eye.Offset(direction, move);

				const modelSphere = underViewer?.GetBoundingSphere(() => true);
				const fittedDistance = OV.CoordDistance3D(newCam.eye, newCam.center);
				const modelRadius = modelSphere?.radius ?? fittedDistance;

				zoomLimits = {
					minDistance: Math.max(modelRadius * 0.75, fittedDistance * 0.35, 0.01),
					maxDistance: Math.max(modelRadius * 8, fittedDistance * 3.5),
				};

				underViewer?.navigation.MoveCamera(newCam, 70);
				setModelLoading(false);
			},
			backgroundColor: new OV.RGBAColor(200, 200, 200, 255),
		});

		installZoomClamp();

		viewerResizeObserver = new ResizeObserver(() => {
			resizeViewer();
		});

		viewerResizeObserver.observe(host);

		requestAnimationFrame(() => {
			resizeViewer();
		});

		return () => {
			viewerResizeObserver?.disconnect();
			viewerResizeObserver = null;
		};
	});

	$effect(() => {
		if (!viewer || !model) {
			return;
		}

		if (typeof model === "string") {
			const normalizedModel = model.trim();
			if (!normalizedModel) {
				viewer?.GetViewer().Clear();
				setModelLoading(false);
				return;
			}

			setModelLoading(true);
			(async () => {
				const directUrl = isDirectModelUrl(normalizedModel);
				const cacheKey = normalizedModel;

				if (!directUrl) {
					const cached = await getCachedModelFile(cacheKey);

					if (cached) {
						viewer?.LoadModelFromFileList([cached.file]);
						return;
					}
				}

				const fetched = await fetchAsFile(
					directUrl
						? normalizedModel
						: resolve("/api/files/[filename]", { filename: normalizedModel }),
					normalizedModel
				);
				if (fetched.contentHash) {
					await cacheModelFile({
						modelId: cacheKey,
						contentHash: fetched.contentHash,
						file: fetched.file,
						originalFileName: fetched.originalFileName,
					});
				}

				viewer?.LoadModelFromFileList([fetched.file]);
			})().catch((error) => {
				console.error("Unable to load model file", error);
				setModelLoading(false);
			});
		} else if (model instanceof File) {
			setModelLoading(true);
			viewer.LoadModelFromFileList([model]);
		} else if (viewer.GetModel()) {
			viewer?.GetViewer().Clear();
		}
	});

	const neutralPreviewMaterial: PrintingMaterialPreset = {
		color: 0xe5e7eb,
		metalness: 0,
		roughness: 0.72,
		clearcoat: 0,
		bumpScale: 0,
		surface: "smooth",
	};

	let setuphdr = true;

	// Function to apply material preset
	export function applyPrintingMaterial(materialType: string) {
		activeMaterialType = materialType;
		const preset = neutralPreviewMaterial;

		const embeddedViewer = viewer;
		if (!embeddedViewer) {
			return;
		}

		const threeScene = embeddedViewer.viewer.scene;
		const renderer = embeddedViewer.viewer.renderer as OV.THREE.WebGLRenderer;

		renderer.outputColorSpace = OV.THREE.SRGBColorSpace;
		renderer.toneMapping = OV.THREE.ACESFilmicToneMapping;
		renderer.toneMappingExposure = 1;
		// renderer.physicallyCorrectLights = true;

		// renderer.shadowMap.enabled = true;
		// renderer.shadowMap.type = OV.THREE.PCFSoftShadowMap;

		if (!setuphdr) {
			setuphdr = true;
			const pmremGenerator = new OV.THREE.PMREMGenerator(renderer);
			pmremGenerator.compileEquirectangularShader();

			new HDRLoader().load("/hdr/studio_small_09_1k.hdr", (hdrTexture) => {
				const envMap = pmremGenerator.fromEquirectangular(hdrTexture).texture;

				threeScene.environment = envMap;
				// threeScene.environmentIntensity = 1.5;

				// Optional. Use this only if you want the HDR visible as the background.
				// threeScene.background = envMap;

				hdrTexture.dispose();
				pmremGenerator.dispose();

				embeddedViewer.viewer.Render();
			});
		}

		threeScene.traverse((child: OV.THREE.Object3D) => {
			const object = child as OV.THREE.Object3D & {
				isLight?: boolean;
				isMesh?: boolean;
				material?: OV.THREE.Material | OV.THREE.Material[];
				castShadow?: boolean;
				receiveShadow?: boolean;
			};

			// if (object.isLight) {
			// 	(object as OV.THREE.Light).intensity = 0;
			// }
			if (!object.isMesh || !object.material) {
				return;
			}

			object.castShadow = true;
			object.receiveShadow = true;

			const oldMaterials = Array.isArray(object.material) ? object.material : [object.material];

			const newMaterials = oldMaterials.map(() => {
				const mat = new OV.THREE.MeshPhysicalMaterial({
					color: preset.color,

					metalness: preset.metalness ?? 0,
					roughness: preset.roughness ?? 0.5,

					clearcoat: preset.clearcoat ?? 0,
					clearcoatRoughness: preset.clearcoatRoughness ?? 0.2,

					transparent: preset.transparent ?? false,
					opacity: preset.opacity ?? 1,

					transmission: preset.transmission ?? 0,
					thickness: preset.thickness ?? 0,

					emissive: preset.emissive ?? 0x000000,
					emissiveIntensity: preset.emissiveIntensity ?? 0,
				});

				if (preset.surface === "fdm") {
					mat.bumpMap = layerLineTexture;
					mat.bumpScale = preset.bumpScale ?? 0.01;
				}

				if (preset.surface === "carbon_fiber") {
					mat.bumpMap = carbonFiberTexture;
					mat.bumpScale = preset.bumpScale ?? 0.02;
				}

				// 		mat.onBeforeCompile = (shader) => {
				// 			shader.fragmentShader = shader.fragmentShader.replace(
				// 				"#include <normal_fragment_maps>",
				// 				`
				// float lines = sin(vViewPosition.y * 200.0);
				// float layer = smoothstep(0.0, 0.1, lines);
				// normal = normalize(normal + vec3(0.0, layer * 0.1, 0.0));
				// `
				// 			);
				// 		};

				// Optional: preserve texture maps from the loaded model
				// mat.map = oldMaterial.map ?? null;
				// mat.normalMap = oldMaterial.normalMap ?? null;
				// mat.roughnessMap = oldMaterial.roughnessMap ?? null;
				// mat.metalnessMap = oldMaterial.metalnessMap ?? null;

				return mat;
			});

			object.material = Array.isArray(object.material) ? newMaterials : newMaterials[0];
		});

		embeddedViewer.viewer.Render();
	}

	function createLayerLineTexture() {
		const size = 256;
		const canvas = document.createElement("canvas");
		canvas.width = size;
		canvas.height = size;

		const ctx = canvas.getContext("2d")!;

		ctx.fillStyle = "rgb(128,128,128)";
		ctx.fillRect(0, 0, size, size);

		for (let y = 0; y < size; y += 12) {
			ctx.fillStyle = "rgb(145,145,145)";
			ctx.fillRect(0, y, size, 1);

			ctx.fillStyle = "rgb(112,112,112)";
			ctx.fillRect(0, y + 1, size, 1);
		}

		const texture = new OV.THREE.CanvasTexture(canvas);
		texture.wrapS = OV.THREE.RepeatWrapping;
		texture.wrapT = OV.THREE.RepeatWrapping;
		texture.repeat.set(1, 12);

		texture.needsUpdate = true;

		return texture;
	}

	function createNoiseTexture() {
		const size = 256;
		const canvas = document.createElement("canvas");
		canvas.width = size;
		canvas.height = size;

		const ctx = canvas.getContext("2d")!;
		const imageData = ctx.createImageData(size, size);

		for (let i = 0; i < imageData.data.length; i += 4) {
			const value = 90 + Math.random() * 60;

			imageData.data[i] = value;
			imageData.data[i + 1] = value;
			imageData.data[i + 2] = value;
			imageData.data[i + 3] = 255;
		}

		ctx.putImageData(imageData, 0, 0);

		const texture = new OV.THREE.CanvasTexture(canvas);
		texture.wrapS = OV.THREE.RepeatWrapping;
		texture.wrapT = OV.THREE.RepeatWrapping;
		texture.repeat.set(4, 4);

		return texture;
	}

	let layerLineTexture: OV.THREE.CanvasTexture | null = null;
	let carbonFiberTexture: OV.THREE.CanvasTexture | null = null;

	$effect(() => {
		layerLineTexture = createLayerLineTexture();
		carbonFiberTexture = createNoiseTexture();
	});

	// // Usage examples:
	// applyPrintingMaterial("PLA");
	// applyPrintingMaterial("PETG");
	// applyPrintingMaterial("PAHT-CF");
	// applyPrintingMaterial("Clear Resin");
</script>

<div class:fullWidth class="root">
	{#if modelLoading}
		<div class="spinner">
			<Spinner size={32} fill="#9f9f9f" />
		</div>
	{/if}
	<div class:modelHidden={modelLoading} class="viewer-host" bind:this={container}></div>
</div>

<style>
	.modelHidden {
		display: none;
	}

	.root {
		position: relative;
		display: flex;
		justify-content: center;
		align-items: center;
		border-radius: 1rem;
		overflow: hidden;
		width: min(455px, 100%);
		min-width: 0;
		height: 400px;
		background-color: rgb(242, 242, 242);
	}

	.root.fullWidth {
		width: 100%;
		height: 100%;
		justify-content: stretch;
		align-items: stretch;
	}

	.viewer-host {
		width: 100%;
		height: 100%;
	}

	.spinner {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		pointer-events: none;
	}
</style>
