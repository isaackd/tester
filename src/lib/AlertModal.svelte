<script lang="ts">
	interface Props {
		title?: string;
		message: string;
		open: boolean;
		closeLabel?: string;
		onClose?: () => void;
	}

	let {
		title = "Something went wrong",
		message,
		open,
		closeLabel = "Close",
		onClose = () => {},
	}: Props = $props();

	let dialog: HTMLDialogElement | null = $state(null);

	function closeModal() {
		if (dialog?.open) {
			dialog.close();
			return;
		}

		onClose();
	}

	$effect(() => {
		if (!dialog) return;

		if (open) {
			if (!dialog.open) {
				dialog.showModal();
			}
		} else if (dialog.open) {
			dialog.close();
		}
	});
</script>

<dialog
	bind:this={dialog}
	class="modal"
	aria-labelledby="alert-modal-title"
	onclose={() => onClose()}
	onclick={(event) => {
		if (event.target === dialog) {
			closeModal();
		}
	}}
>
	<div class="modal-card">
		<div class="modal-header">
			<h2 id="alert-modal-title">{title}</h2>
		</div>
		<p>{message}</p>
		<div class="modal-actions">
			<button type="button" class="modal-button" onclick={closeModal}>{closeLabel}</button>
		</div>
	</div>
</dialog>

<style>
	.modal {
		border: none;
		padding: 0;
		background: transparent;
		max-width: min(92vw, 28rem);
		width: 100%;
	}

	.modal::backdrop {
		background: rgba(15, 23, 42, 0.45);
	}

	.modal-card {
		border-radius: 1.25rem;
		padding: 1.6rem;
		background: #fff;
		border: 1px solid rgba(148, 163, 184, 0.32);
		box-shadow: 0 28px 80px rgba(15, 23, 42, 0.2);
		display: grid;
		gap: 1rem;
	}

	.modal-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
	}

	.modal-card h2 {
		margin: 0;
		font-size: 1.15rem;
		line-height: 1.3;
		color: #0f172a;
	}

	.modal-card p {
		margin: 0;
		color: #475569;
		line-height: 1.6;
	}

	.modal-actions {
		display: flex;
		justify-content: flex-end;
	}

	.modal-button {
		border: none;
		border-radius: 999px;
		padding: 0.75rem 1.2rem;
		font: inherit;
		font-weight: 700;
		background: #0f172a;
		color: #fff;
		cursor: pointer;
	}

	.modal-button:hover {
		background: #1e293b;
	}

	@media (max-width: 640px) {
		.modal-card {
			padding: 1.25rem;
		}
	}
</style>
