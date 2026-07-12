<script lang="ts">
	import { resolve } from "$app/paths";
	import AlertModal from "$lib/AlertModal.svelte";
	import UploadIcon from "~icons/ion/CloudUploadOutline";
	import UploadIconHover from "~icons/ion/CloudUpload";
	import FileUploadProgress from "./FileUploadProgress.svelte";

	interface Props {
		resetAfterUpload: boolean;
		onUploadFinish({ response, file }: { response: any; file: File }): void;
	}

	let { resetAfterUpload = false, onUploadFinish }: Props = $props();

	const allowedExtensions = [".stl", ".obj", ".step", ".stp", ".3mf"];
	const maxUploadSizeBytes = 50 * 1024 * 1024;

	let form: HTMLFormElement;
	let solidworksDialog: HTMLDialogElement | null = $state(null);

	let inDropZone = $state(false);
	let file: File | null = $state(null);
	let fileInput: HTMLInputElement;
	let uploading = $state(false);
	let showSolidworksHelpModal = $state(false);
	let attemptedSolidworksFileName = $state("");
	let showErrorModal = $state(false);
	let errorModalMessage = $state("");

	let uploadedBytes = $state(0);
	let totalBytes = $state(1);
	let canClickToSelect = true;
	let fileStartUploadTime = 0;
	let dragDepth = 0;

	const solidworksExtensions = [".sldprt", ".sldasm", ".slddrw", ".prtdot", ".asmdot", ".drwdot"];

	function finishUploadReset() {
		uploading = false;
		uploadedBytes = 0;
		totalBytes = 1;
		canClickToSelect = true;
	}

	function getFileExtension(fileName: string) {
		const lastDot = fileName.lastIndexOf(".");
		return lastDot === -1 ? "" : fileName.slice(lastDot).toLowerCase();
	}

	function validateSelectedFile(uploadedFile: File | null) {
		if (!uploadedFile) {
			return { valid: false, error: "No file uploaded." };
		}

		const extension = getFileExtension(uploadedFile.name);
		if (solidworksExtensions.includes(extension)) {
			attemptedSolidworksFileName = uploadedFile.name;
			showSolidworksHelpModal = true;
			return {
				valid: false,
				error: "SolidWorks files need to be converted to STEP before upload.",
			};
		}

		if (!allowedExtensions.includes(extension)) {
			return {
				valid: false,
				error: "Invalid file type. Please upload an STL, OBJ, STEP, STP, or 3MF file.",
			};
		}

		if (uploadedFile.size > maxUploadSizeBytes) {
			return {
				valid: false,
				error: "File is too large. Maximum size is 50 MB.",
			};
		}

		return { valid: true as const };
	}

	function handleSelectedFile(uploadedFile: File | null) {
		const validation = validateSelectedFile(uploadedFile);
		if (!validation.valid) {
			file = null;
			if (!showSolidworksHelpModal) {
				errorModalMessage = validation.error;
				showErrorModal = true;
			}
			return;
		}

		file = uploadedFile;
		form.requestSubmit();
	}

	function closeSolidworksHelpModal() {
		if (solidworksDialog?.open) {
			solidworksDialog.close();
			return;
		}

		showSolidworksHelpModal = false;
	}

	function handleDragEnter(e: DragEvent) {
		e.preventDefault();
		e.stopPropagation();
		dragDepth += 1;
		inDropZone = true;
	}

	function handleDragOver(e: DragEvent) {
		e.preventDefault();
		e.stopPropagation();
		if (e.dataTransfer) {
			e.dataTransfer.dropEffect = "copy";
		}
		inDropZone = true;
	}

	function handleDragLeave(e: DragEvent) {
		e.preventDefault();
		e.stopPropagation();
		dragDepth = Math.max(0, dragDepth - 1);
		if (dragDepth === 0) {
			inDropZone = false;
		}
	}

	function handleDrop(e: DragEvent) {
		e.preventDefault();
		e.stopPropagation();
		canClickToSelect = false;
		dragDepth = 0;

		if (!e.dataTransfer?.items?.length) {
			canClickToSelect = true;
			inDropZone = false;
			return;
		}

		[...e.dataTransfer.items].forEach((item) => {
			if (item.kind === "file") {
				const uploadedFile = item.getAsFile();
				handleSelectedFile(uploadedFile);
			} else {
				canClickToSelect = true;
			}
		});
		inDropZone = false;
	}

	async function uploadFile(file: File | null) {
		return new Promise<{ response: any; file: File }>((res, rej) => {
			if (!file) {
				rej(new Error("No file uploaded."));
				return;
			}

			const xhr = new XMLHttpRequest();
			uploading = true;
			xhr.open("POST", resolve("/api/upload"));

			xhr.upload.onprogress = (e) => {
				if (e.lengthComputable) {
					uploadedBytes = e.loaded;
					if (totalBytes !== e.total) {
						totalBytes = e.total;
					}
				}
			};

			xhr.onload = () => {
				let responseBody: { success?: boolean; error?: string } & Record<string, unknown>;
				try {
					responseBody =
						xhr.responseText.trim().length > 0
							? JSON.parse(xhr.responseText)
							: { success: false, error: `Upload failed with status ${xhr.status}.` };
				} catch {
					responseBody = { success: false, error: `Upload failed with status ${xhr.status}.` };
				}

				if (xhr.status >= 200 && xhr.status < 300) {
					function finish() {
						if (!file) {
							throw new Error("Invalid file on finish");
						}
						res({ response: responseBody, file });
						if (resetAfterUpload) {
							finishUploadReset();
							file = null;
						}
					}

					if (Date.now() - fileStartUploadTime < 1000) {
						setTimeout(finish, 700);
					} else {
						finish();
					}
				} else {
					finishUploadReset();
					rej(new Error(responseBody.error ?? `Upload failed: ${xhr.status}`));
				}
			};

			xhr.onerror = () => {
				finishUploadReset();
				rej(new Error("Upload failed. Please check your connection and try again."));
			};

			const data = new FormData();
			data.append("file", file);

			fileStartUploadTime = Date.now();
			xhr.send(data);
		});
	}

	$effect(() => {
		if (!solidworksDialog) return;

		if (showSolidworksHelpModal) {
			if (!solidworksDialog.open) {
				solidworksDialog.showModal();
			}
		} else if (solidworksDialog.open) {
			solidworksDialog.close();
		}
	});
</script>

<div
	tabindex="0"
	class="root"
	role="button"
	ondragenter={handleDragEnter}
	ondragover={handleDragOver}
	ondragleave={handleDragLeave}
	ondrop={handleDrop}
	onclick={() => {
		if (!inDropZone && canClickToSelect && !uploading) {
			fileInput.click();
		}
	}}
	onkeypress={(e) => {
		if (!inDropZone && canClickToSelect && !uploading && (e.key === " " || e.key === "Enter")) {
			fileInput.click();
		}
	}}
>
	<form
		bind:this={form}
		class:draghover={inDropZone || uploading}
		class:uploading
		onsubmit={async (e) => {
			e.preventDefault();
			try {
				const result = await uploadFile(file);
				onUploadFinish(result);
			} catch (error) {
				errorModalMessage = error instanceof Error ? error.message : "Upload failed.";
				showErrorModal = true;
			}
			return false;
		}}
	>
		<div class="upload-drop">
			<input
				bind:this={fileInput}
				type="file"
				name="modelFile"
				accept={allowedExtensions.join(",")}
				hidden
				onchange={(e) => {
					handleSelectedFile((e.target as HTMLInputElement).files?.[0] ?? null);
				}}
			/>
			<div class="upload-icons">
				<div class="upload-fill">
					<UploadIconHover font-size={36} />
				</div>
				<div class="upload-outline">
					<UploadIcon font-size={36} />
				</div>
			</div>
			<div class="instructions">
				<span class="dndi">Drag and drop your model here</span>
				<div class="notes">
					<span class="file-types">or click to upload STL, OBJ, STEP, STP, or 3MF files</span>
					<span class="max-size">No signup required · Maximum size: 50 MB</span>
				</div>
			</div>
		</div>
		<div class="file-progress">
			<FileUploadProgress fileName={file?.name || "3D File"} {totalBytes} {uploadedBytes} />
		</div>
	</form>
</div>

<AlertModal
	title="Upload issue"
	message={errorModalMessage}
	open={showErrorModal}
	onClose={() => {
		showErrorModal = false;
	}}
/>

<dialog
	bind:this={solidworksDialog}
	class="modal"
	aria-labelledby="solidworks-modal-title"
	onclick={(event) => {
		if (event.target === event.currentTarget) {
			solidworksDialog?.close();
		}
	}}
	onclose={() => {
		showSolidworksHelpModal = false;
	}}
	oncancel={() => {
		showSolidworksHelpModal = false;
	}}
>
	<div class="modal-card">
		<div class="modal-header">
			<h2 id="solidworks-modal-title">Export as STEP before uploading</h2>
			<p>
				SolidWorks files can&apos;t be uploaded directly yet. Export this part as a <code
					>.step</code
				>
				or
				<code>.stp</code> file, then upload the converted file.
			</p>
		</div>

		<div class="modal-file-note">
			<span class="modal-file-label">Selected:</span>
			<strong>{attemptedSolidworksFileName}</strong>
		</div>

		<div class="modal-steps">
			<p class="modal-steps-title">In SolidWorks</p>
			<div class="modal-step-list">
				<div class="modal-step">
					<span class="modal-step-number">1</span>
					<p>Open the part or assembly.</p>
				</div>
				<div class="modal-step">
					<span class="modal-step-number">2</span>
					<p>File &gt; Save As.</p>
				</div>
				<div class="modal-step">
					<span class="modal-step-number">3</span>
					<p>Save as type to <code>STEP AP214</code> or <code>STEP AP203</code>.</p>
				</div>
				<div class="modal-step">
					<span class="modal-step-number">4</span>
					<p>Select keep Output as Solid/Surface geometry.</p>
				</div>
				<div class="modal-step">
					<span class="modal-step-number">5</span>
					<p>Save, then upload the <code>.step</code> or <code>.stp</code> file.</p>
				</div>
			</div>
		</div>

		<div class="modal-actions">
			<button type="button" class="modal-button" onclick={closeSolidworksHelpModal}> Close </button>
		</div>
	</div>
</dialog>

<style>
	.root {
		display: block;
		/* max-width: 500px; */
		width: 100%;
		margin: 3rem auto 0;
		max-width: 46rem;
		padding: 0.75rem;
		border-radius: 1.5rem;
		background: #ffffff;
		border: 1px solid #e2e8f0;
	}

	.modal {
		margin: auto;
		padding: 0;
		border: none;
		background: transparent;
		width: 100%;
		max-width: min(100%, 36.5rem);
	}

	.modal::backdrop {
		background: rgba(15, 23, 42, 0.58);
	}

	.modal-card {
		padding: 1.5rem;
		border-radius: 1.4rem;
		background: #ffffff;
		border: 1px solid rgba(226, 232, 240, 0.9);
		box-shadow:
			0 24px 80px rgba(15, 23, 42, 0.18),
			0 0 0 1px rgba(255, 255, 255, 0.7);
		color: #0f172a;
	}

	.modal-header {
		display: grid;
		gap: 0.6rem;
		justify-items: center;
	}

	.modal-card h2 {
		margin: 0;
		font-size: clamp(1.35rem, 2.8vw, 1.5rem);
		line-height: 1.15;
		letter-spacing: -0.02em;
		font-weight: 750;
	}

	.modal-card p {
		margin: 0;
		color: #475569;
		line-height: 1.65;
	}

	.modal-header p {
		max-width: 28rem;
		text-align: center;
	}

	.modal-card code {
		padding: 0.08rem 0.28rem;
		border-radius: 0.35rem;
		background: #f8fafc;
		color: #0f172a;
		font-family: inherit;
		font-size: 0.92em;
		font-weight: 700;
	}

	.modal-file-note {
		margin-top: 1rem;
		padding: 0.7rem 0.85rem;
		border-top: 1px solid #e2e8f0;
		border-bottom: 1px solid #e2e8f0;
		display: flex;
		align-items: baseline;
		gap: 0.45rem;
		flex-wrap: wrap;
	}

	.modal-file-label {
		color: #64748b;
		font-size: 0.78rem;
		font-weight: 800;
	}

	.modal-file-note strong {
		font-size: 0.92rem;
		line-height: 1.45;
		word-break: break-word;
	}

	.modal-steps {
		margin-top: 1rem;
	}

	.modal-steps-title {
		margin-bottom: 1rem;
		color: #0f172a;
		font-size: 0.85rem;
		font-weight: 800;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		text-align: left;
	}

	.modal-step-list {
		display: grid;
		gap: 0.55rem;
	}

	.modal-step {
		display: grid;
		grid-template-columns: 1.4rem minmax(0, 1fr);
		gap: 0.65rem;
		align-items: start;
	}

	.modal-step-number {
		display: grid;
		place-items: center;
		width: 1.4rem;
		height: 1.4rem;
		border-radius: 999px;
		background: #f1f5f9;
		color: #64748b;
		font-size: 0.72rem;
		font-weight: 700;
		line-height: 1;
	}

	.modal-step p {
		color: #1e293b;
		line-height: 1.5;
		text-align: left;
	}

	.modal-actions {
		margin-top: 1.1rem;
		padding-top: 1rem;
		border-top: 1px solid #e2e8f0;
		display: flex;
		justify-content: flex-end;
	}

	.modal-button {
		height: 2.8rem;
		padding: 0 1rem;
		border: 0;
		border-radius: 0.85rem;
		background: #2563eb;
		color: #ffffff;
		font: inherit;
		font-weight: 700;
		cursor: pointer;
	}

	.modal-button:hover {
		background: #1d4ed8;
	}

	@media (max-width: 640px) {
		.modal {
			max-width: calc(100% - 2rem);
		}

		.modal-card {
			padding: 1.25rem;
			border-radius: 1.15rem;
		}

		.modal-step {
			grid-template-columns: 1.35rem minmax(0, 1fr);
			gap: 0.6rem;
		}

		.modal-step-number {
			width: 1.35rem;
			height: 1.35rem;
			font-size: 0.68rem;
		}

		.modal-actions {
			justify-content: stretch;
		}

		.modal-button {
			width: 100%;
		}
	}

	.upload-icons {
		position: relative;
	}

	.upload-fill {
		position: absolute;
	}

	form {
		position: relative;
		display: flex;

		flex-flow: column nowrap;
		align-items: center;
		justify-content: center;
		padding: 0 1rem;
		border: 1px dashed rgb(175, 175, 175);
		border-radius: 1rem;

		overflow: hidden;

		height: 225px;

		background-color: #fafcfe;

		min-height: 13.5rem;
		border: 1.5px dashed #93c5fd;
		border-radius: 1.1rem;
		display: grid;
		place-items: center;
		align-content: center;
		gap: 0.55rem;
		background:
			radial-gradient(circle at 50% 0%, rgba(37, 99, 235, 0.08), transparent 55%), #f8fafc;
		color: #0f172a;

		transition:
			200ms background,
			border;

		& .upload-fill,
		& .upload-outline {
			transition: 200ms all;
		}

		& .upload-outline {
			opacity: 1;
		}

		& .upload-fill {
			opacity: 0;
		}

		& :global(svg) {
			width: 2.5rem;
			height: 2.5rem;
			color: #2563eb;
		}

		/* & span {
			max-width: 24rem;
			color: #64748b;
			font-size: 0.92rem;
			line-height: 1.5;
		} */
	}

	.upload-drop {
		display: flex;
		flex-flow: column nowrap;
		align-items: center;

		transition:
			400ms transform ease-in-out,
			200ms opacity ease-in-out;
	}

	.dndi {
		font-size: 1rem;
		font-weight: 800;
	}

	.file-progress {
		position: absolute;
		opacity: 0;
		width: 100%;
		transform: translateY(100px);
		transition:
			400ms transform ease-in-out,
			200ms opacity ease-in-out;
	}

	form.uploading {
		& .upload-drop {
			position: absolute;
			opacity: 0;
			transform: translateY(-100px);
			pointer-events: none;
			cursor: normal;
		}

		& .file-progress {
			position: relative;
			opacity: 1;
			transform: translateY(0px);
		}
	}

	form.draghover,
	form:hover,
	.root:focus form {
		background-color: #f1f7fe;
		border-color: rgb(66, 141, 239);
		cursor: pointer;

		& .upload-outline {
			opacity: 0;
		}

		& .upload-fill {
			opacity: 1;
			transform: scale(1.1);
		}
	}
	form > * {
		pointer-events: none;
	}

	.instructions {
		display: flex;
		flex-flow: column nowrap;
		justify-content: center;
		align-items: center;
		gap: 0.25rem;

		margin-top: 0.5rem;
	}

	.notes {
		display: flex;
		flex-flow: column nowrap;
		align-items: center;
		margin-top: 0.25rem;
	}

	.max-size,
	.file-types {
		font-size: 0.875rem;
		opacity: 0.7;
	}

	@media (max-width: 640px) {
		.root {
			margin-top: 2.25rem;
		}

		form {
			min-height: 12rem;
			padding: 2rem 1rem;
		}
	}
</style>
