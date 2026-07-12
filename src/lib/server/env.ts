import { z } from "zod";

const trimmedRequiredString = z.string().trim().min(1, "must not be empty");

const envSchema = z.object({
	BETTER_AUTH_BASE_URL: trimmedRequiredString,
	BETTER_AUTH_SECRET: trimmedRequiredString,
	AUTH_GOOGLE_ID: trimmedRequiredString,
	AUTH_GOOGLE_SECRET: trimmedRequiredString,
	AUTH_WAVE_TOKEN: trimmedRequiredString,
	WAVE_BUSINESS_ID: trimmedRequiredString,
	WAVE_PRODUCT_ID_PRINTING: trimmedRequiredString,
	WAVE_PRODUCT_ID_SHIPPING: trimmedRequiredString,
	WAVE_TAX_AB_GST_ID: trimmedRequiredString,
	WAVE_TAX_BC_GST_ID: trimmedRequiredString,
	WAVE_TAX_MB_GST_ID: trimmedRequiredString,
	WAVE_TAX_NB_HST_ID: trimmedRequiredString,
	WAVE_TAX_NL_HST_ID: trimmedRequiredString,
	WAVE_TAX_NS_HST_ID: trimmedRequiredString,
	WAVE_TAX_NT_GST_ID: trimmedRequiredString,
	WAVE_TAX_NU_GST_ID: trimmedRequiredString,
	WAVE_TAX_ON_HST_ID: trimmedRequiredString,
	WAVE_TAX_PE_HST_ID: trimmedRequiredString,
	WAVE_TAX_QC_GST_ID: trimmedRequiredString,
	WAVE_TAX_SK_GST_ID: trimmedRequiredString,
	WAVE_TAX_YT_GST_ID: trimmedRequiredString,
	SMTP_HOST: trimmedRequiredString,
	SMTP_PORT: z.coerce.number().int().positive(),
	SMTP_USER: trimmedRequiredString,
	SMTP_PASSWORD: trimmedRequiredString,
	SMTP_FROM: trimmedRequiredString,
	SHIPPO_TOKEN: trimmedRequiredString,
});

function formatZodIssues(error: z.ZodError) {
	return error.issues
		.map((issue) => {
			const name = issue.path.join(".") || "environment";
			return `${name}: ${issue.message}`;
		})
		.join("; ");
}

function parseRuntimeEnv() {
	const parsed = envSchema.safeParse(process.env);

	if (!parsed.success) {
		throw new Error(`Invalid server environment configuration: ${formatZodIssues(parsed.error)}`);
	}

	return parsed.data;
}

export const env = parseRuntimeEnv();
