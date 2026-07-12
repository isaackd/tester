<script lang="ts">
	import Cube from "~icons/ion/Cube";
	import ProgressBar from "./ProgressBar.svelte";
	import Spinner from "$lib/Spinner.svelte";

	interface Props {
		fileName: string;
		uploadedBytes: number;
		totalBytes: number;
	}
	let { fileName, uploadedBytes = 0, totalBytes = 1 }: Props = $props();

	const percent = $derived(Math.floor((uploadedBytes / totalBytes) * 100));

	function formatFileSize(bytes: number, decimals: number = 1): string {
		if (bytes === 0) return "0 B";

		const k = 1000; // SI units use base 1000
		const sizes = ["B", "kB", "MB", "GB", "TB", "PB"];
		const i = Math.floor(Math.log(bytes) / Math.log(k));

		const size = bytes / Math.pow(k, i);
		const formattedSize = size % 1 === 0 ? size.toString() : size.toFixed(decimals);

		return `${formattedSize} ${sizes[i]}`;
	}
</script>

<div class="root">
	<div class="content">
		<div class="left">
			<div class="icon">
				<Cube font-size={24} />
			</div>
			<div class="meta">
				<span class="file-name">{fileName}</span>
				<span class="progress-text"
					>{formatFileSize(uploadedBytes)} / {formatFileSize(totalBytes)}</span
				>
			</div>
		</div>
		<span class="percent">{percent}%</span>
	</div>
	<ProgressBar {percent} height="6px" remainingColor="#e1e8ee" doneColor="#414ff4" />
</div>

<style>
	.root {
		display: flex;
		flex-flow: column nowrap;

		align-items: center;

		/* width: 100%; */
		max-width: 400px;
		margin: 0 auto;

		gap: 0.5rem;
	}

	.content {
		display: flex;
		gap: 4rem;
		align-items: center;
		justify-content: space-between;

		width: 100%;
	}

	.icon {
		padding: 0.5rem;
		background-color: #e1e8ee;
		border-radius: 0.5rem;
		line-height: 0;
	}

	.file-name {
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.left {
		display: flex;
		align-items: center;

		gap: 0.5rem;
	}

	.meta > span {
		display: block;
	}

	.progress-text {
		font-size: 0.875rem;
	}

	.percent {
		font-size: 0.875rem;
	}
</style>
