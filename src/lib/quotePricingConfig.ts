export type QuotePricingConfig = {
	materialMarkup: number;
	setupFee: number;
	minimumOrder: number;
	machineTimeRatePerHour: number;
	paymentFeeRate: number;
	paymentFeeFixed: number;
	maxInstantQuoteDimensionMm: number;
};

export const defaultQuotePricingConfig: QuotePricingConfig = {
	materialMarkup: 1.2,
	setupFee: 5,
	minimumOrder: 6,
	machineTimeRatePerHour: 3.5,
	paymentFeeRate: 0.029,
	paymentFeeFixed: 0.3,
	maxInstantQuoteDimensionMm: 600,
};
