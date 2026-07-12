<script lang="ts">
	import { enhance } from "$app/forms";
	import { resolve } from "$app/paths";
	import { formatOrderDate } from "$lib/orders/orderDisplay";
	import { displayMm3ToCm3 } from "$lib/units";
	import type { PageProps } from "./$types";

	type Quote = NonNullable<PageProps["data"]["quotes"][number]>;

	interface Props {
		quote: Quote;
	}

	let { quote }: Props = $props();

	let deleteDialog: HTMLDialogElement | null = null;
	let deleteForm: HTMLFormElement | null = null;

	function openDeleteDialog() {
		deleteDialog?.showModal();
	}

	function closeDeleteDialog() {
		deleteDialog?.close();
	}

	function confirmDelete() {
		deleteDialog?.close();
		deleteForm?.requestSubmit();
	}
</script>

<dialog
	bind:this={deleteDialog}
	class="delete-modal"
	aria-labelledby="delete-quote-title"
	onclick={(event) => {
		if (event.target === event.currentTarget) {
			closeDeleteDialog();
		}
	}}
>
	<div class="delete-modal-card">
		<h3 id="delete-quote-title">Delete quote?</h3>
		<p>
			This will remove quote <strong>{quote.publicId}</strong> from your dashboard.
		</p>
		<div class="delete-modal-actions">
			<button type="button" class="modal-button secondary-button" onclick={closeDeleteDialog}>
				Keep Quote
			</button>
			<button type="button" class="modal-button destructive-button" onclick={confirmDelete}>
				Delete Quote
			</button>
		</div>
	</div>
</dialog>

<div class="quote-card">
	<div class="card-body">
		<div class="model-preview">
			<div class="thumb-wrap">
				<img
					alt="Model thumbnail"
					src={resolve("/api/thumbnails/[modelId]", { modelId: quote.model.id })}
				/>
			</div>
			<div class="model-details">
				<p class="section-kicker">Quote {quote.publicId}</p>
				<h3>{quote.model.originalFileName}</h3>
				<p class="stats">
					<span>{displayMm3ToCm3(quote.model.volumeMm3)}</span>
					<span class="dot">·</span>
					<span>{quote.quantity} part{quote.quantity === 1 ? "" : "s"}</span>
					<span class="dot">·</span>
					<span class="material">{quote.material.toUpperCase()}</span>
				</p>
			</div>
		</div>

		<p class="meta-copy">Created {formatOrderDate(quote.createdAt)}</p>
	</div>

	<div class="card-actions">
		<a href={resolve("/quotes/[quoteId]", { quoteId: quote.publicId })} class="action-link">
			Open Quote
		</a>
		<form bind:this={deleteForm} method="POST" action="?/hideQuote" use:enhance class="action-form">
			<input type="hidden" name="quotePublicId" value={quote.publicId} />
			<button type="button" class="action-button delete-button" onclick={openDeleteDialog}>
				Delete
			</button>
		</form>
	</div>
</div>

<style>
	.delete-modal {
		margin: auto;
		padding: 0;
		border: none;
		background: transparent;
	}

	.delete-modal::backdrop {
		background: rgba(15, 23, 42, 0.55);
		backdrop-filter: blur(4px);
	}

	.delete-modal-card {
		width: min(30rem, calc(100vw - 2rem));
		padding: 1.5rem;
		border-radius: 1.25rem;
		border: 1px solid #e2e8f0;
		background: #ffffff;
		box-shadow: 0 24px 60px rgba(15, 23, 42, 0.22);
	}

	.delete-modal-card h3 {
		margin: 0;
		font-size: 1.2rem;
		font-weight: 850;
		letter-spacing: -0.03em;
		color: #0f172a;
	}

	.delete-modal-card p {
		margin: 0.75rem 0 0;
		font-size: 0.95rem;
		line-height: 1.55;
		color: #475569;
	}

	.delete-modal-actions {
		display: flex;
		justify-content: flex-end;
		gap: 0.75rem;
		margin-top: 1.5rem;
	}

	.modal-button {
		height: 2.8rem;
		padding: 0 1rem;
		border-radius: 0.8rem;
		border: 1px solid #cbd5e1;
		font-size: 0.88rem;
		font-weight: 850;
		cursor: pointer;
		transition: all 0.2s ease;
	}

	.secondary-button {
		background: #ffffff;
		color: #0f172a;
	}

	.secondary-button:hover {
		background: #f8fafc;
	}

	.destructive-button {
		border-color: #fecaca;
		background: #b91c1c;
		color: #ffffff;
	}

	.destructive-button:hover {
		background: #991b1b;
	}

	.quote-card {
		background: #ffffff;
		border: 1px solid #e2e8f0;
		border-radius: 1.5rem;
		overflow: hidden;
		box-shadow: 0 10px 24px rgba(15, 23, 42, 0.04);
	}

	.card-body {
		padding: 1.5rem;
		display: grid;
		gap: 0.85rem;
	}

	.model-preview {
		display: flex;
		gap: 1.25rem;
		align-items: center;
	}

	.thumb-wrap {
		width: 4.5rem;
		height: 4.5rem;
		background: #f8fafc;
		border: 1px solid #f1f5f9;
		border-radius: 1rem;
		overflow: hidden;
		flex-shrink: 0;
	}

	.thumb-wrap img {
		width: 100%;
		height: 100%;
		object-fit: contain;
	}

	.model-details {
		flex: 1;
		min-width: 0;
	}

	.section-kicker {
		margin: 0 0 0.15rem;
		color: #0f766e;
		font-size: 0.7rem;
		font-weight: 850;
		letter-spacing: 0.1em;
		text-transform: uppercase;
	}

	h3 {
		margin: 0 0 0.25rem;
		font-size: 1.1rem;
		font-weight: 850;
		letter-spacing: -0.03em;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.stats {
		margin: 0;
		font-size: 0.85rem;
		color: #64748b;
		font-weight: 650;
		display: flex;
		align-items: center;
		gap: 0.4rem;
		flex-wrap: wrap;
	}

	.material {
		color: #0f172a;
		font-weight: 750;
	}

	.dot {
		color: #cbd5e1;
	}

	.meta-copy {
		margin: 0;
		font-size: 0.82rem;
		color: #475569;
		font-weight: 600;
	}

	.card-actions {
		display: grid;
		grid-template-columns: 1fr 1fr;
		background: #e2e8f0;
		border-top: 1px solid #e2e8f0;
	}

	.action-link,
	.action-button {
		background: #ffffff;
		height: 3.1rem;
		display: flex;
		align-items: center;
		justify-content: center;
		text-decoration: none;
		color: #475569;
		border: 0;
		font-size: 0.85rem;
		font-weight: 850;
		transition: all 0.2s ease;
		width: 100%;
		cursor: pointer;
	}

	.action-link:hover,
	.action-button:hover {
		background: #f8fafc;
		color: #0f766e;
	}

	.action-form {
		margin: 0;
	}

	.delete-button {
		color: #b91c1c;
	}

	.delete-button:hover {
		color: #991b1b;
	}

	@media (max-width: 480px) {
		.delete-modal-actions {
			flex-direction: column-reverse;
		}

		.modal-button {
			width: 100%;
		}

		.card-actions {
			grid-template-columns: 1fr;
		}
	}
</style>
