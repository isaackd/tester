<script lang="ts">
	import { resolve } from "$app/paths";
	import type { PageProps } from "./$types";

	let { data }: PageProps = $props();
	let expandedBlobs = $state(new Set<string>());

	const diskUsedPercent = $derived(Math.round(data.disk.usedPercent * 1000) / 10);

	function formatBytes(bytes: number) {
		if (bytes === 0) {
			return "0 B";
		}

		const units = ["B", "KB", "MB", "GB", "TB"];
		const exponent = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
		const value = bytes / 1024 ** exponent;
		const fractionDigits = exponent === 0 ? 0 : value >= 100 ? 0 : value >= 10 ? 1 : 2;
		return `${value.toFixed(fractionDigits)} ${units[exponent]}`;
	}

	function formatDate(date: Date) {
		return date.toLocaleDateString("en-US", {
			month: "short",
			day: "numeric",
			year: "numeric",
		});
	}

	function formatDateTime(date: Date) {
		return date.toLocaleString("en-US", {
			month: "short",
			day: "numeric",
			year: "numeric",
			hour: "numeric",
			minute: "2-digit",
		});
	}

	function formatAge(days: number) {
		if (days === 0) {
			return "Today";
		}

		if (days === 1) {
			return "1 day";
		}

		return `${days.toLocaleString()} days`;
	}

	function usageStatus(blob: (typeof data.blobs)[number]) {
		if (blob.hasOrders) {
			return {
				label: "Attached to order",
				tone: "order",
			};
		}

		if (blob.hasQuotesOnly) {
			return {
				label: "Quote only",
				tone: "quote",
			};
		}

		if (blob.isUnreferenced) {
			return {
				label: "Unreferenced",
				tone: "unreferenced",
			};
		}

		return {
			label: "Model record only",
			tone: "model",
		};
	}

	function isBlobExpanded(hash: string) {
		return expandedBlobs.has(hash);
	}

	function toggleBlob(hash: string) {
		const next = new Set(expandedBlobs);
		if (next.has(hash)) {
			next.delete(hash);
		} else {
			next.add(hash);
		}
		expandedBlobs = next;
	}
</script>

<svelte:head>
	<title>Storage Monitor | Protomass Admin</title>
</svelte:head>

<section class="page full-bleed">
	<div class="shell">
		<div class="topbar">
			<div>
				<p class="section-kicker">Admin Dashboard</p>
				<h1>Storage Monitor</h1>
				<p class="status-summary">
					Inspecting <code>{data.disk.inspectedPath}</code>
				</p>
			</div>

			<div class="nav-actions">
				<a href="/admin" class="secondary-link">Back to Queue</a>
			</div>
		</div>

		<div class="metrics-grid">
			<div class="metric-card primary">
				<span>Disk Available</span>
				<strong>{formatBytes(data.disk.availableBytes)}</strong>
				<small>{diskUsedPercent}% used on host volume</small>
			</div>
			<div class="metric-card">
				<span>Disk Total</span>
				<strong>{formatBytes(data.disk.totalBytes)}</strong>
				<small>{formatBytes(data.disk.usedBytes)} in use</small>
			</div>
			<div class="metric-card">
				<span>Model Storage</span>
				<strong>{formatBytes(data.storageTotals.modelBytes)}</strong>
				<small
					>{data.storageTotals.modelFileCount.toLocaleString()} files in <code>.tmp</code></small
				>
			</div>
			<div class="metric-card">
				<span>Thumbnail Storage</span>
				<strong>{formatBytes(data.storageTotals.thumbnailBytes)}</strong>
				<small
					>{data.storageTotals.thumbnailFileCount.toLocaleString()} files in
					<code>.thumbnails</code></small
				>
			</div>
			<div class="metric-card">
				<span>Protomass Total</span>
				<strong>{formatBytes(data.storageTotals.combinedBytes)}</strong>
				<small>{data.storageTotals.blobCount.toLocaleString()} unique blobs</small>
			</div>
			<div class="metric-card">
				<span>Logical Models</span>
				<strong>{data.storageTotals.logicalModelCount.toLocaleString()}</strong>
				<small>{data.storageTotals.blobCount.toLocaleString()} deduped physical blobs</small>
			</div>
		</div>

		<div class="alerts-grid">
			<div class:warning={data.storageTotals.missingModelFileCount > 0} class="alert-card">
				<span>Missing Model Files</span>
				<strong>{data.storageTotals.missingModelFileCount.toLocaleString()}</strong>
			</div>
			<div class:warning={data.storageTotals.missingThumbnailCount > 0} class="alert-card">
				<span>Missing Thumbnails</span>
				<strong>{data.storageTotals.missingThumbnailCount.toLocaleString()}</strong>
			</div>
		</div>

		<div class="table-shell">
			<div class="table-header">
				<div>
					<h2>Stored Blobs</h2>
					<p>Sorted by total footprint, largest first.</p>
				</div>
				<span class="blob-count">{data.blobs.length.toLocaleString()} rows</span>
			</div>

			{#if data.blobs.length > 0}
				<div class="blob-table-wrap">
					<table class="blob-table">
						<thead>
							<tr>
								<th scope="col" class="thumb-column">Preview</th>
								<th scope="col">Blob</th>
								<th scope="col">Status</th>
								<th scope="col">Footprint</th>
								<th scope="col">Model</th>
								<th scope="col">Created</th>
								<th scope="col">Counts</th>
								<th scope="col">Activity</th>
								<th scope="col" class="expand-column"></th>
							</tr>
						</thead>
						<tbody>
							{#each data.blobs as blob}
								{@const status = usageStatus(blob)}
								<tr class:expanded={isBlobExpanded(blob.hash)}>
									<td class="thumb-column">
										{#if blob.models[0] && blob.thumbnailExists}
											<img
												class="blob-thumb"
												alt={`Thumbnail for ${blob.models[0].originalFileName}`}
												src={resolve("/api/thumbnails/[modelId]", { modelId: blob.models[0].id })}
											/>
										{:else}
											<div class="blob-thumb blob-thumb-placeholder">No preview</div>
										{/if}
									</td>
									<td>
										<div class="row-primary blob-hash">
											{blob.hash.slice(0, 12)}...{blob.hash.slice(-8)}
										</div>
										<div class="row-secondary">{blob.extension} · {formatAge(blob.ageDays)}</div>
									</td>
									<td><div class="status-pill {status.tone}">{status.label}</div></td>
									<td>
										<div class="row-primary">{formatBytes(blob.totalFootprintBytes)}</div>
										<div class="row-secondary">
											{formatBytes(blob.sizeBytes)} + {formatBytes(blob.thumbnailSizeBytes)}
										</div>
									</td>
									<td>
										{#if blob.models[0]}
											<div class="row-primary">{blob.models[0].originalFileName}</div>
											<div class="row-secondary">
												{blob.models.length > 1
													? `+${blob.models.length - 1} more model${blob.models.length === 2 ? "" : "s"}`
													: blob.models[0].id}
											</div>
										{:else}
											<div class="row-secondary">No logical model</div>
										{/if}
									</td>
									<td>
										<div class="row-primary" title={formatDateTime(blob.createdAt)}>
											{formatDate(blob.createdAt)}
										</div>
										<div class="row-secondary">{formatAge(blob.ageDays)}</div>
									</td>
									<td>
										<div class="row-primary">
											M {blob.models.length} · Q {blob.quotes.length} · O {blob.orders.length +
												blob.revisionOrders.length}
										</div>
										<div class="row-secondary">
											{blob.modelFileExists ? "model ok" : "model missing"} · {blob.thumbnailExists
												? "thumb ok"
												: "thumb missing"}
										</div>
									</td>
									<td>
										{#if blob.orders[0]}
											<div class="row-primary">
												<a href={resolve("/admin/orders/[id]", { id: blob.orders[0].publicId })}>
													Order {blob.orders[0].publicId}
												</a>
											</div>
											<div class="row-secondary">{blob.orders[0].status ?? "unknown"}</div>
										{:else if blob.revisionOrders[0]}
											<div class="row-primary">
												<a
													href={resolve("/admin/orders/[id]", {
														id: blob.revisionOrders[0].publicId,
													})}
												>
													Order {blob.revisionOrders[0].publicId}
												</a>
											</div>
											<div class="row-secondary">
												Revision #{blob.revisionOrders[0].revisionId} · {blob.revisionOrders[0]
													.status ?? "unknown"}
											</div>
										{:else if blob.quotes[0]}
											<div class="row-primary">Quote {blob.quotes[0].publicId}</div>
											<div class="row-secondary">No orders yet</div>
										{:else}
											<div class="row-secondary">No activity yet</div>
										{/if}
									</td>
									<td class="expand-column">
										<button
											type="button"
											class="expand-button"
											aria-expanded={isBlobExpanded(blob.hash)}
											aria-label={isBlobExpanded(blob.hash)
												? `Collapse details for ${blob.hash}`
												: `Expand details for ${blob.hash}`}
											onclick={() => toggleBlob(blob.hash)}
										>
											<span class:open={isBlobExpanded(blob.hash)} class="chevron">⌄</span>
										</button>
									</td>
								</tr>
								{#if isBlobExpanded(blob.hash)}
									<tr class="blob-detail-row">
										<td colspan="9">
											<div class="blob-details">
												<div class="detail-strip">
													<div>
														<span class="summary-label">Quotes</span>
														{#if blob.quotes.length > 0}
															<ul class="pill-list">
																{#each blob.quotes.slice(0, 10) as quote}
																	<li title={formatDateTime(quote.createdAt)}>{quote.publicId}</li>
																{/each}
																{#if blob.quotes.length > 10}
																	<li>+{blob.quotes.length - 10} more</li>
																{/if}
															</ul>
														{:else}
															<p class="empty-copy">No quotes attached.</p>
														{/if}
													</div>

													<div>
														<span class="summary-label">Files</span>
														<div class="file-status-row">
															<span
																class:file-ok={blob.modelFileExists}
																class:file-missing={!blob.modelFileExists}
															>
																Model {blob.modelFileExists
																	? formatBytes(blob.sizeBytes)
																	: "missing"}
															</span>
															<span
																class:file-ok={blob.thumbnailExists}
																class:file-missing={!blob.thumbnailExists}
															>
																Thumb {blob.thumbnailExists
																	? formatBytes(blob.thumbnailSizeBytes)
																	: "missing"}
															</span>
														</div>
													</div>
												</div>

												<div class="details-grid">
													<section class="details-section">
														<h4>Files</h4>
														<ul class="detail-list">
															<li>
																<span>Model file</span>
																<strong class:model-missing={!blob.modelFileExists}>
																	{blob.modelFileExists ? formatBytes(blob.sizeBytes) : "Missing"}
																</strong>
															</li>
															<li class="mono-wrap">
																<span>Path</span>
																<code>{blob.modelFilePath}</code>
															</li>
															<li>
																<span>Thumbnail</span>
																<strong class:model-missing={!blob.thumbnailExists}>
																	{blob.thumbnailExists
																		? formatBytes(blob.thumbnailSizeBytes)
																		: "Missing"}
																</strong>
															</li>
															<li class="mono-wrap">
																<span>Path</span>
																<code>{blob.thumbnailPath}</code>
															</li>
														</ul>
													</section>

													<section class="details-section">
														<h4>Logical Models</h4>
														{#if blob.models.length > 0}
															<ul class="relation-list">
																{#each blob.models as model}
																	<li>
																		<div>
																			<strong>{model.originalFileName}</strong>
																			<p>{model.id}</p>
																		</div>
																		<span>{formatDate(model.createdAt)}</span>
																	</li>
																{/each}
															</ul>
														{:else}
															<p class="empty-copy">No logical models point to this blob.</p>
														{/if}
													</section>

													<section class="details-section">
														<h4>Orders From Quotes</h4>
														{#if blob.orders.length > 0}
															<ul class="relation-list compact">
																{#each blob.orders as order}
																	<li>
																		<div>
																			<a
																				href={resolve("/admin/orders/[id]", {
																					id: order.publicId,
																				})}
																			>
																				Order {order.publicId}
																			</a>
																			<p>{order.status ?? "unknown"}</p>
																		</div>
																		<span>{formatDate(order.createdAt)}</span>
																	</li>
																{/each}
															</ul>
														{:else}
															<p class="empty-copy">No quote-created orders attached.</p>
														{/if}
													</section>

													<section class="details-section">
														<h4>Orders From Revisions</h4>
														{#if blob.revisionOrders.length > 0}
															<ul class="relation-list compact">
																{#each blob.revisionOrders as order}
																	<li>
																		<div>
																			<a
																				href={resolve("/admin/orders/[id]", {
																					id: order.publicId,
																				})}
																			>
																				Order {order.publicId}
																			</a>
																			<p>
																				Revision #{order.revisionId} · {order.status ?? "unknown"}
																			</p>
																		</div>
																		<span>{formatDate(order.createdAt)}</span>
																	</li>
																{/each}
															</ul>
														{:else}
															<p class="empty-copy">No revision-linked orders attached.</p>
														{/if}
													</section>
												</div>
											</div>
										</td>
									</tr>
								{/if}
							{/each}
						</tbody>
					</table>
				</div>
			{:else}
				<div class="empty-state">
					<p>No stored blobs were found.</p>
				</div>
			{/if}
		</div>
	</div>
</section>

<style>
	.page {
		width: 100%;
		padding: 4rem 1.5rem 6rem;
		background:
			radial-gradient(circle at top left, rgba(37, 99, 235, 0.08), transparent 40rem),
			radial-gradient(circle at 85% 10%, rgba(14, 165, 233, 0.05), transparent 25rem),
			linear-gradient(180deg, #ffffff 0%, #f8fafc 100%);
		min-height: 100vh;
		color: #0f172a;
	}

	.shell {
		max-width: 88rem;
		margin: 0 auto;
	}

	.topbar {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		gap: 1.5rem;
		flex-wrap: wrap;
		margin-bottom: 2.5rem;
	}

	h1,
	h2,
	h4 {
		margin: 0;
	}

	h1 {
		font-size: 2.5rem;
		font-weight: 900;
		letter-spacing: -0.05em;
	}

	h2 {
		font-size: 1.35rem;
		font-weight: 850;
		letter-spacing: -0.03em;
	}

	h4 {
		font-size: 0.95rem;
		font-weight: 850;
		margin-bottom: 0.85rem;
	}

	.section-kicker {
		margin: 0 0 0.5rem;
		color: #2563eb;
		font-size: 0.75rem;
		font-weight: 850;
		letter-spacing: 0.12em;
		text-transform: uppercase;
	}

	.status-summary {
		margin: 0.75rem 0 0;
		color: #64748b;
		font-weight: 600;
	}

	.nav-actions {
		display: flex;
		align-items: center;
		gap: 0.75rem;
	}

	.secondary-link {
		display: inline-flex;
		align-items: center;
		height: 2.6rem;
		padding: 0 1rem;
		border-radius: 0.75rem;
		border: 1px solid #cbd5e1;
		background: #ffffff;
		color: #0f172a;
		font-weight: 800;
		text-decoration: none;
	}

	.metrics-grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr));
		gap: 1rem;
		margin-bottom: 1rem;
	}

	.metric-card,
	.alert-card,
	.table-shell {
		background: #ffffff;
		border: 1px solid #e2e8f0;
		box-shadow: 0 10px 24px rgba(15, 23, 42, 0.04);
	}

	.metric-card,
	.alert-card {
		border-radius: 1.25rem;
		padding: 1.4rem;
	}

	.metric-card.primary {
		background: #eff6ff;
		border-color: #bfdbfe;
	}

	.metric-card span,
	.alert-card span,
	.summary-label {
		display: block;
		font-size: 0.75rem;
		font-weight: 850;
		text-transform: uppercase;
		color: #64748b;
		letter-spacing: 0.05em;
		margin-bottom: 0.45rem;
	}

	.metric-card strong,
	.alert-card strong {
		display: block;
		font-size: 1.6rem;
		font-weight: 900;
		letter-spacing: -0.04em;
		color: #0f172a;
	}

	.metric-card small {
		display: block;
		margin-top: 0.55rem;
		color: #64748b;
		font-weight: 600;
	}

	.alerts-grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr));
		gap: 1rem;
		margin-bottom: 2rem;
	}

	.alert-card.warning {
		background: #fff7ed;
		border-color: #fdba74;
	}

	.table-shell {
		border-radius: 1.5rem;
		padding: 1.5rem;
	}

	.table-header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 1rem;
		flex-wrap: wrap;
		margin-bottom: 1.5rem;
	}

	.table-header p,
	.empty-copy {
		margin: 0.4rem 0 0;
		color: #64748b;
		font-weight: 600;
	}

	.blob-count {
		display: inline-flex;
		align-items: center;
		border-radius: 999px;
		background: #eff6ff;
		color: #2563eb;
		font-size: 0.8rem;
		font-weight: 850;
		padding: 0.35rem 0.75rem;
	}

	.blob-table-wrap {
		overflow-x: auto;
	}

	.blob-table {
		width: 100%;
		min-width: 72rem;
		border-collapse: collapse;
	}

	.blob-table th {
		padding: 0 0.5rem 0.8rem;
		border-bottom: 1px solid #e2e8f0;
		text-align: left;
		font-size: 0.72rem;
		font-weight: 800;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		color: #64748b;
	}

	.blob-table td {
		padding: 0.95rem 0.5rem;
		vertical-align: middle;
		border-bottom: 1px solid #e2e8f0;
	}

	.blob-table tbody tr.expanded > td {
		border-bottom-color: transparent;
	}

	.blob-detail-row td {
		padding-top: 0;
		padding-bottom: 1rem;
	}

	.thumb-column {
		width: 4.5rem;
	}

	.expand-column {
		width: 3rem;
		text-align: right;
	}

	.blob-thumb {
		width: 3.5rem;
		height: 3.5rem;
		border-radius: 0.8rem;
		border: 1px solid #dbe4ee;
		object-fit: cover;
		background: #f8fafc;
	}

	.blob-thumb-placeholder {
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 0.4rem;
		font-size: 0.68rem;
		font-weight: 700;
		line-height: 1.2;
		text-align: center;
		color: #94a3b8;
	}

	.row-primary,
	.row-primary a {
		font-size: 0.94rem;
		font-weight: 600;
		line-height: 1.35;
		color: #0f172a;
		text-decoration: none;
		word-break: break-word;
	}

	.row-primary a:hover {
		color: #2563eb;
	}

	.row-secondary {
		margin-top: 0.2rem;
		font-size: 0.82rem;
		line-height: 1.4;
		color: #64748b;
		word-break: break-word;
	}

	.blob-hash {
		font-family:
			ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New",
			monospace;
	}

	.expand-button {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 2rem;
		height: 2rem;
		border: 0;
		border-radius: 999px;
		background: transparent;
		cursor: pointer;
	}

	.expand-button:hover {
		background: #f8fafc;
	}

	.chevron {
		display: inline-block;
		font-size: 1rem;
		line-height: 1;
		color: #94a3b8;
		transition:
			transform 140ms ease,
			color 140ms ease;
	}

	.chevron.open {
		transform: rotate(180deg);
		color: #334155;
	}

	.status-pill.order {
		background: #dcfce7;
		color: #166534;
	}

	.status-pill.quote {
		background: #fef3c7;
		color: #92400e;
	}

	.status-pill.unreferenced {
		background: #fee2e2;
		color: #991b1b;
	}

	.status-pill.model {
		background: #e2e8f0;
		color: #334155;
	}

	.status-pill {
		display: inline-flex;
		align-items: center;
		width: fit-content;
		padding: 0.26rem 0.55rem;
		border-radius: 999px;
		font-size: 0.68rem;
		font-weight: 800;
		text-transform: uppercase;
		letter-spacing: 0.04em;
	}

	.detail-strip,
	.details-grid {
		display: grid;
		gap: 1rem;
	}

	.file-status-row {
		display: flex;
		flex-wrap: wrap;
		gap: 0.6rem;
		margin-top: 0.25rem;
	}

	.file-status-row span {
		display: inline-flex;
		align-items: center;
		padding: 0.35rem 0.7rem;
		border-radius: 999px;
		font-size: 0.84rem;
		font-weight: 800;
	}

	.file-ok {
		background: #ecfdf5;
		color: #166534;
	}

	.file-missing {
		background: #fef2f2;
		color: #b91c1c;
	}

	.blob-details {
		padding: 1rem 0.25rem 0;
		border-top: 1px solid #e2e8f0;
		background: #fbfdff;
		border-radius: 0.85rem;
	}

	.detail-strip {
		grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr);
		padding: 0.2rem 0 1rem;
	}

	.details-grid {
		grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr));
		padding-top: 1rem;
		border-top: 1px solid #e2e8f0;
	}

	.details-section h4 {
		margin-bottom: 0.85rem;
	}

	.detail-list,
	.relation-list,
	.pill-list {
		list-style: none;
		padding: 0;
		margin: 0;
	}

	.detail-list {
		display: grid;
		gap: 0.75rem;
	}

	.detail-list li,
	.relation-list li {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		gap: 0.75rem;
	}

	.detail-list span,
	.relation-list p {
		color: #64748b;
		font-size: 0.88rem;
		margin: 0;
	}

	.relation-list {
		display: grid;
		gap: 0.85rem;
	}

	.relation-list.compact {
		gap: 0.7rem;
	}

	.relation-list strong,
	.relation-list a {
		font-weight: 800;
		color: #0f172a;
		text-decoration: none;
	}

	.relation-list a:hover {
		color: #2563eb;
	}

	.pill-list {
		display: flex;
		flex-wrap: wrap;
		gap: 0.6rem;
	}

	.pill-list li {
		padding: 0.4rem 0.7rem;
		border-radius: 999px;
		background: #f8fafc;
		border: 1px solid #e2e8f0;
		font-size: 0.85rem;
		font-weight: 800;
		color: #334155;
	}

	.model-missing {
		color: #b91c1c;
	}

	.mono-wrap code,
	.status-summary code {
		word-break: break-all;
		font-size: 0.8rem;
	}

	.empty-state {
		padding: 3rem;
		text-align: center;
		border-radius: 1rem;
		background: rgba(248, 250, 252, 0.7);
		color: #64748b;
		font-weight: 600;
	}

	@media (max-width: 720px) {
		.detail-strip {
			grid-template-columns: 1fr;
		}

		.detail-list li,
		.relation-list li {
			flex-direction: column;
		}
	}
</style>
