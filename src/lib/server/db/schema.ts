import type { MaterialId } from "$lib/materials";
import { relations, sql } from "drizzle-orm";
import { real, sqliteTable, text, integer, index } from "drizzle-orm/sqlite-core";
import type { Unit } from ".";
import { user } from "$lib/server/db/authSchema";

// TODO: store volume as number
// we will never need 0.x of a mm3 accuracy
export const modelBlobs = sqliteTable("model_blobs", {
	hash: text("hash").primaryKey(),
	extension: text("extension").notNull(),
	sizeBytes: integer("size_bytes").notNull(),
	volumeMm3: real("volume_mm3").notNull(),
	analysisJson: text("analysis_json"),
	createdAt: integer("created_at", { mode: "timestamp" })
		.notNull()
		.default(sql`(unixepoch())`),
});

export const models = sqliteTable("models", {
	id: text("id").primaryKey(),
	originalFileName: text("original_file_name").notNull(),
	blobHash: text("blob_hash")
		.notNull()
		.references(() => modelBlobs.hash),

	uploadedByGuestId: text("uploaded_by_guest_id"),
	uploadedByUserId: text("uploaded_by_user_id").references(() => user.id),

	createdAt: integer("created_at", { mode: "timestamp" })
		.notNull()
		.default(sql`(unixepoch())`),
});

export const modelBlobsRelations = relations(modelBlobs, ({ many }) => ({
	models: many(models),
}));

export const modelsRelations = relations(models, ({ one }) => ({
	user: one(user, { fields: [models.uploadedByUserId], references: [user.id] }),
	blob: one(modelBlobs, { fields: [models.blobHash], references: [modelBlobs.hash] }),
}));

export const quotes = sqliteTable("quotes", {
	id: integer("id").primaryKey({ autoIncrement: true }),
	publicId: text("public_id").notNull().unique(),
	modelId: text("model_id")
		.notNull()
		.references(() => models.id),
	userId: text("user_id").references(() => user.id),
	sessionTokenHash: text("session_token_hash"),
	status: text("status", {
		enum: ["uploaded", "slicing", "quoted", "needs_review", "failed"],
	})
		.notNull()
		.default("uploaded"),
	statusMessage: text("status_message"),

	unit: text("unit").$type<Unit>().notNull(),
	material: text("material").$type<MaterialId>().notNull(),
	finish: text("finish"),
	notes: text("notes"),
	infill: integer("infill").notNull().default(100),
	quantity: integer("quantity").notNull().default(1),
	checkoutStateJson: text("checkout_state_json"),
	hiddenFromDashboard: integer("hidden_from_dashboard", { mode: "boolean" })
		.notNull()
		.default(false),

	createdAt: integer("created_at", { mode: "timestamp" })
		.notNull()
		.default(sql`(unixepoch())`),
});

export const quotesRelations = relations(quotes, ({ one }) => ({
	model: one(models, { fields: [quotes.modelId], references: [models.id] }),
	user: one(user, { fields: [quotes.userId], references: [user.id] }),
}));

export const sliceJobs = sqliteTable(
	"slice_job",
	{
		id: integer("id").primaryKey({ autoIncrement: true }),
		quoteId: integer("quote_id").references(() => quotes.id),
		orderId: integer("order_id").references(() => orders.id),
		modelId: text("model_id")
			.notNull()
			.references(() => models.id),
		uploadedByUserId: text("uploaded_by_user_id").references(() => user.id),
		revisionMessage: text("revision_message"),
		unit: text("unit").$type<Unit>().notNull(),
		material: text("material").$type<MaterialId>().notNull(),
		infill: integer("infill").notNull().default(100),
		status: text("status", {
			enum: ["pending", "slicing", "completed", "failed"],
		})
			.notNull()
			.default("pending"),
		manualReviewRequested: integer("manual_review_requested", { mode: "boolean" })
			.notNull()
			.default(false),
		attempts: integer("attempts").notNull().default(0),
		lastError: text("last_error"),
		claimedAt: integer("claimed_at", { mode: "timestamp" }).default(sql`(NULL)`),
		completedAt: integer("completed_at", { mode: "timestamp" }).default(sql`(NULL)`),
		createdAt: integer("created_at", { mode: "timestamp" })
			.notNull()
			.default(sql`(unixepoch())`),
		updatedAt: integer("updated_at", { mode: "timestamp" })
			.notNull()
			.default(sql`(unixepoch())`),
	},
	(table) => [
		index("slice_jobs_quote_id_idx").on(table.quoteId),
		index("slice_jobs_model_config_idx").on(
			table.modelId,
			table.unit,
			table.material,
			table.infill
		),
		index("slice_jobs_status_created_at_idx").on(table.status, table.createdAt),
	]
);

export const sliceResults = sqliteTable(
	"slice_result",
	{
		id: integer("id").primaryKey({ autoIncrement: true }),
		quoteId: integer("quote_id").references(() => quotes.id),
		jobId: integer("job_id")
			.notNull()
			.references(() => sliceJobs.id),
		estimatedPrintTimeSeconds: integer("estimated_print_time_seconds"),
		estimatedPrintTimeLabel: text("estimated_print_time_label"),
		filamentUsedMm: real("filament_used_mm"),
		filamentUsedGrams: real("filament_used_grams"),
		filamentCost: real("filament_cost"),
		metadataJson: text("metadata_json").notNull(),
		createdAt: integer("created_at", { mode: "timestamp" })
			.notNull()
			.default(sql`(unixepoch())`),
	},
	(table) => [
		index("slice_results_quote_id_idx").on(table.quoteId),
		index("slice_results_job_id_idx").on(table.jobId),
	]
);

export const orders = sqliteTable("orders", {
	id: integer("id").primaryKey({ autoIncrement: true }),
	publicId: text("public_id").notNull().unique(),
	quoteId: integer("quote_id").notNull(),
	userId: text("user_id").references(() => user.id),
	currentRevisionId: integer("current_revision_id"),
	approvedRevisionId: integer("approved_revision_id"),

	adminStatusMessage: text("admin_status_message"),
	waveEstimateId: text("wave_estimate_id"),
	waveEstimateViewUrl: text("wave_estimate_view_url"),
	waveInvoiceId: text("wave_invoice_id"),
	waveInvoiceViewUrl: text("wave_invoice_view_url"),
	invoiceStatus: text("invoice_status"),
	paymentRequestStartedAt: integer("payment_request_started_at", { mode: "timestamp" }).default(
		sql`(NULL)`
	),
	fulfillmentMethod: text("fulfillment_method", {
		enum: ["delivery", "pickup"],
	}).default("delivery"),
	shippingName: text("shipping_name"),
	shippingPhone: text("shipping_phone"),
	shippingEmail: text("shipping_email"),
	shippingAddressLine1: text("shipping_address_line_1"),
	shippingAddressLine2: text("shipping_address_line_2"),
	shippingCityLocality: text("shipping_city_locality"),
	shippingStateProvince: text("shipping_state_province"),
	shippingPostalCode: text("shipping_postal_code"),
	shippingCountryCode: text("shipping_country_code"),
	shippingCarrier: text("shipping_carrier"),
	shippingServiceLevel: text("shipping_service_level"),
	shippingRateToken: text("shipping_rate_token"),
	shippingSubtotalCents: integer("shipping_subtotal_cents"),
	shippingCurrency: text("shipping_currency"),
	shippingEstimatedDays: integer("shipping_estimated_days"),
	shippingArrivesBy: text("shipping_arrives_by"),
	shippingSelectedAt: integer("shipping_selected_at", { mode: "timestamp" }).default(sql`(NULL)`),
	subtotalAmount: integer("subtotal_amount"),
	shippingAmount: integer("shipping_amount"),
	taxAmount: integer("tax_amount"),
	taxRate: real("tax_rate"),
	totalAmount: integer("total_amount"),
	taxProvince: text("tax_province"),
	pricingMode: text("pricing_mode"),
	materialSubtotalCents: integer("material_subtotal_cents"),
	productionSubtotalCents: integer("production_subtotal_cents"),
	feesSubtotalCents: integer("fees_subtotal_cents"),
	totalCents: integer("total_cents"),
	pricedAt: integer("priced_at", { mode: "timestamp" }).default(sql`(NULL)`),
	pricedByUserId: text("priced_by_user_id").references(() => user.id),

	paidAt: integer("paid_at", { mode: "timestamp" }).default(sql`(NULL)`),
	status: text("status").default("pending"),
	completionPhotoPath: text("completion_photo_path"),
	completionPhotoOriginalName: text("completion_photo_original_name"),
	completionPhotoContentType: text("completion_photo_content_type"),
	completionPhotoUploadedAt: integer("completion_photo_uploaded_at", { mode: "timestamp" }).default(
		sql`(NULL)`
	),
	completionPhotoUploadedByUserId: text("completion_photo_uploaded_by_user_id").references(
		() => user.id
	),

	createdAt: integer("created_at", { mode: "timestamp" })
		.notNull()
		.default(sql`(unixepoch())`),
});

export const orderRevisions = sqliteTable("order_revisions", {
	id: integer("id").primaryKey({ autoIncrement: true }),
	orderId: integer("order_id")
		.notNull()
		.references(() => orders.id),
	uploadedByUserId: text("uploaded_by_user_id").references(() => user.id),
	message: text("message"),
	fileId: text("file_id")
		.notNull()
		.references(() => models.id),
	createdAt: integer("created_at", { mode: "timestamp" })
		.notNull()
		.default(sql`(unixepoch())`),
});

export const contactSubmissions = sqliteTable("contact_submissions", {
	id: integer("id").primaryKey({ autoIncrement: true }),
	name: text("name").notNull(),
	email: text("email").notNull(),
	subject: text("subject").notNull(),
	message: text("message").notNull(),
	status: text("status").notNull().default("new"),
	createdAt: integer("created_at", { mode: "timestamp" })
		.notNull()
		.default(sql`(unixepoch())`),
});

export const configPricing = sqliteTable("config_pricing", {
	key: text("key").primaryKey(),
	materialMarkup: real("material_markup").notNull(),
	setupFee: real("setup_fee").notNull(),
	minimumOrder: real("minimum_order").notNull(),
	machineTimeRatePerHour: real("machine_time_rate_per_hour").notNull(),
	paymentFeeRate: real("payment_fee_rate").notNull(),
	paymentFeeFixed: real("payment_fee_fixed").notNull(),
	maxInstantQuoteDimensionMm: real("max_instant_quote_dimension_mm").notNull().default(600),
	updatedAt: integer("updated_at", { mode: "timestamp" })
		.notNull()
		.default(sql`(unixepoch())`),
});

export const configPacking = sqliteTable("config_packing", {
	key: text("key").primaryKey(),
	itemPaddingMm: real("item_padding_mm").notNull(),
	betweenItemsMm: real("between_items_mm").notNull(),
	wallClearanceMm: real("wall_clearance_mm").notNull(),
	topBottomClearanceMm: real("top_bottom_clearance_mm").notNull(),
	baseWeightGrams: real("base_weight_grams").notNull(),
	minimumWeightGrams: real("minimum_weight_grams").notNull(),
	voidFillDensityGramsPerLiter: real("void_fill_density_grams_per_liter").notNull(),
	updatedAt: integer("updated_at", { mode: "timestamp" })
		.notNull()
		.default(sql`(unixepoch())`),
});

export const configPackingBoxes = sqliteTable(
	"config_packing_boxes",
	{
		id: integer("id").primaryKey({ autoIncrement: true }),
		configKey: text("config_key")
			.notNull()
			.references(() => configPacking.key),
		sortOrder: integer("sort_order").notNull(),
		boxId: text("box_id").notNull(),
		name: text("name"),
		widthMm: real("width_mm").notNull(),
		heightMm: real("height_mm").notNull(),
		depthMm: real("depth_mm").notNull(),
		maxWeightGrams: real("max_weight_grams"),
	},
	(table) => [index("config_packing_boxes_config_key_idx").on(table.configKey, table.sortOrder)]
);

export const configMaterials = sqliteTable(
	"config_materials",
	{
		id: integer("id").primaryKey({ autoIncrement: true }),
		configKey: text("config_key").notNull(),
		sortOrder: integer("sort_order").notNull(),
		materialId: text("material_id").notNull(),
		title: text("title").notNull(),
		shortTitle: text("short_title").notNull(),
		description: text("description").notNull(),
		bestFor: text("best_for").notNull(),
		pricePerMm3: real("price_per_mm3").notNull(),
		densityGramsPerCm3: real("density_grams_per_cm3").notNull(),
		extraJson: text("extra_json").notNull(),
	},
	(table) => [
		index("config_materials_config_key_idx").on(table.configKey, table.sortOrder),
		index("config_materials_material_id_idx").on(table.materialId),
	]
);

export const auditEvents = sqliteTable(
	"audit_events",
	{
		id: integer("id").primaryKey({ autoIncrement: true }),
		createdAt: integer("created_at", { mode: "timestamp" })
			.notNull()
			.default(sql`(unixepoch())`),
		eventName: text("event_name").notNull(),
		actorType: text("actor_type", { enum: ["user", "admin", "system"] }).notNull(),
		actorUserId: text("actor_user_id").references(() => user.id),
		targetUserId: text("target_user_id").references(() => user.id),
		quoteId: integer("quote_id").references(() => quotes.id),
		orderId: integer("order_id").references(() => orders.id),
		modelId: text("model_id").references(() => models.id),
		invoiceId: text("invoice_id"),
		severity: text("severity", { enum: ["info", "warning", "error"] }).notNull(),
		message: text("message").notNull(),
		metadataJson: text("metadata_json"),
		requestId: text("request_id"),
	},
	(table) => [
		index("audit_events_created_at_idx").on(table.createdAt),
		index("audit_events_event_name_idx").on(table.eventName),
		index("audit_events_quote_id_idx").on(table.quoteId),
		index("audit_events_order_id_idx").on(table.orderId),
		index("audit_events_model_id_idx").on(table.modelId),
		index("audit_events_actor_user_id_idx").on(table.actorUserId),
		index("audit_events_request_id_idx").on(table.requestId),
	]
);

export const ordersRelation = relations(orders, ({ one, many }) => ({
	quote: one(quotes, { fields: [orders.quoteId], references: [quotes.id] }),
	user: one(user, { fields: [orders.userId], references: [user.id] }),
	revisions: many(orderRevisions, {
		relationName: "order_revision_history",
	}),
	currentRevision: one(orderRevisions, {
		fields: [orders.currentRevisionId],
		references: [orderRevisions.id],
		relationName: "order_current_revision",
	}),
	approvedRevision: one(orderRevisions, {
		fields: [orders.approvedRevisionId],
		references: [orderRevisions.id],
		relationName: "order_approved_revision",
	}),
}));

export const sliceJobsRelations = relations(sliceJobs, ({ one, many }) => ({
	quote: one(quotes, { fields: [sliceJobs.quoteId], references: [quotes.id] }),
	model: one(models, { fields: [sliceJobs.modelId], references: [models.id] }),
	results: many(sliceResults),
}));

export const sliceResultsRelations = relations(sliceResults, ({ one }) => ({
	quote: one(quotes, { fields: [sliceResults.quoteId], references: [quotes.id] }),
	job: one(sliceJobs, { fields: [sliceResults.jobId], references: [sliceJobs.id] }),
}));

export const orderRevisionsRelations = relations(orderRevisions, ({ one }) => ({
	order: one(orders, {
		fields: [orderRevisions.orderId],
		references: [orders.id],
		relationName: "order_revision_history",
	}),
	file: one(models, { fields: [orderRevisions.fileId], references: [models.id] }),
	uploadedBy: one(user, { fields: [orderRevisions.uploadedByUserId], references: [user.id] }),
	currentForOrder: one(orders, {
		fields: [orderRevisions.id],
		references: [orders.currentRevisionId],
		relationName: "order_current_revision",
	}),
	approvedForOrder: one(orders, {
		fields: [orderRevisions.id],
		references: [orders.approvedRevisionId],
		relationName: "order_approved_revision",
	}),
}));

export const auditEventsRelations = relations(auditEvents, ({ one }) => ({
	actorUser: one(user, {
		fields: [auditEvents.actorUserId],
		references: [user.id],
		relationName: "audit_event_actor_user",
	}),
	targetUser: one(user, {
		fields: [auditEvents.targetUserId],
		references: [user.id],
		relationName: "audit_event_target_user",
	}),
	quote: one(quotes, {
		fields: [auditEvents.quoteId],
		references: [quotes.id],
	}),
	order: one(orders, {
		fields: [auditEvents.orderId],
		references: [orders.id],
	}),
	model: one(models, {
		fields: [auditEvents.modelId],
		references: [models.id],
	}),
}));

export * from "$lib/server/db/authSchema";
