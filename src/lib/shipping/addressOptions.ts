export const supportedCountries = [{ code: "CA", label: "Canada" }] as const;

export const pickupAddress = {
	name: "Protomass 3D",
	address_line_1: "6 Humberline Dr",
	address_line_2: "",
	city_locality: "Etobicoke",
	state_province: "ON",
	postal_code: "M9W 6X8",
	country_code: "CA",
	phone: "437-299-1096",
} as const;

export const regionsByCountry: Record<string, { code: string; label: string }[]> = {
	CA: [
		{ code: "AB", label: "Alberta" },
		{ code: "BC", label: "British Columbia" },
		{ code: "MB", label: "Manitoba" },
		{ code: "NB", label: "New Brunswick" },
		{ code: "NL", label: "Newfoundland and Labrador" },
		{ code: "NS", label: "Nova Scotia" },
		{ code: "NT", label: "Northwest Territories" },
		{ code: "NU", label: "Nunavut" },
		{ code: "ON", label: "Ontario" },
		{ code: "PE", label: "Prince Edward Island" },
		{ code: "QC", label: "Quebec" },
		{ code: "SK", label: "Saskatchewan" },
		{ code: "YT", label: "Yukon" },
	],
};
