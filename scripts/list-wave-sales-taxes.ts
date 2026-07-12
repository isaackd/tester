import "dotenv/config";

type WaveSalesTaxNode = {
	id: string;
	name: string;
	abbreviation: string;
	rate: string;
	isCompound: boolean;
	isRecoverable: boolean;
	isArchived: boolean;
};

type WaveProductNode = {
	id: string;
	name: string;
	description: string | null;
	unitPrice: string | null;
};

type WaveBusinessNode = {
	id: string;
	name: string;
	isPersonal: boolean;
};

type WaveSalesTaxesResponse = {
	business?: {
		salesTaxes?: {
			pageInfo?: { currentPage: number; totalPages: number };
			edges?: Array<{ node: WaveSalesTaxNode | null }>;
		};
	};
};

type WaveProductsResponse = {
	business?: {
		products?: {
			edges?: Array<{ node: WaveProductNode | null }>;
		};
	};
};

async function waveRequest<T>(
	apiToken: string,
	query: string,
	variables?: Record<string, unknown>
) {
	const response = await fetch("https://gql.waveapps.com/graphql/public", {
		method: "POST",
		headers: {
			Authorization: `Bearer ${apiToken}`,
			"Content-Type": "application/json",
		},
		body: JSON.stringify({
			query,
			variables,
		}),
	});

	const json = (await response.json()) as { data?: T; errors?: unknown };

	if (json.errors) {
		throw new Error(`Wave query failed: ${JSON.stringify(json.errors)}`);
	}

	return json.data;
}

async function main() {
	const apiToken = process.env.AUTH_WAVE_TOKEN;
	const configuredBusinessId = process.env.WAVE_BUSINESS_ID;

	if (!apiToken) {
		throw new Error("AUTH_WAVE_TOKEN is required.");
	}

	const businessesQuery = `
		query {
			businesses {
				edges {
					node {
						id
						name
						isPersonal
					}
				}
			}
		}
	`;
	const salesTaxesQuery = `
		query ($businessId: ID!, $page: Int!, $pageSize: Int!) {
			business(id: $businessId) {
				salesTaxes(page: $page, pageSize: $pageSize) {
					pageInfo {
						currentPage
						totalPages
					}
					edges {
						node {
							id
							name
							abbreviation
							rate
							isCompound
							isRecoverable
							isArchived
						}
					}
				}
			}
		}
	`;
	const productsQuery = `
		query ($businessId: ID!) {
			business(id: $businessId) {
				products {
					edges {
						node {
							id
							name
							description
							unitPrice
						}
					}
				}
			}
		}
	`;

	const businessesData = await waveRequest<{
		businesses?: {
			edges?: Array<{ node: WaveBusinessNode | null }>;
		};
	}>(apiToken, businessesQuery);

	const businesses = (businessesData?.businesses?.edges ?? [])
		.map((edge) => edge.node)
		.filter((business): business is WaveBusinessNode => Boolean(business));

	if (businesses.length === 0) {
		throw new Error("No Wave businesses found for the connected token.");
	}

	const selectedBusiness =
		(configuredBusinessId
			? businesses.find((business) => business.id === configuredBusinessId)
			: undefined) ?? businesses[0];

	if (configuredBusinessId && selectedBusiness.id !== configuredBusinessId) {
		throw new Error(
			`Configured WAVE_BUSINESS_ID was not found in Wave businesses: ${configuredBusinessId}`
		);
	}

	const businessId = selectedBusiness.id;
	const allTaxes: WaveSalesTaxNode[] = [];
	const allProducts: WaveProductNode[] = [];
	let page = 1;
	let totalPages = 1;

	while (page <= totalPages) {
		const data = await waveRequest<WaveSalesTaxesResponse>(apiToken, salesTaxesQuery, {
			businessId,
			page,
			pageSize: 100,
		});

		const salesTaxes = data?.business?.salesTaxes;
		if (!salesTaxes) {
			break;
		}

		for (const edge of salesTaxes.edges ?? []) {
			if (edge.node) {
				allTaxes.push(edge.node);
			}
		}

		totalPages = salesTaxes.pageInfo?.totalPages ?? page;
		page += 1;
	}

	const productsData = await waveRequest<WaveProductsResponse>(apiToken, productsQuery, {
		businessId,
	});

	for (const edge of productsData?.business?.products?.edges ?? []) {
		if (edge.node) {
			allProducts.push(edge.node);
		}
	}

	console.log("Wave businesses:");
	console.table(
		businesses.map((business) => ({
			id: business.id,
			name: business.name,
			personal: business.isPersonal,
			selected: business.id === businessId,
		}))
	);
	console.log(`Selected Wave business ID: ${businessId}`);
	if (!configuredBusinessId) {
		console.log("WAVE_BUSINESS_ID is not set; using the first available business.");
	}

	if (allTaxes.length === 0) {
		console.log("No Wave sales taxes found for the selected business.");
	} else {
		allTaxes.sort((a, b) => a.name.localeCompare(b.name));
		console.log("Sales taxes:");
		console.table(
			allTaxes.map((tax) => ({
				id: tax.id,
				name: tax.name,
				abbreviation: tax.abbreviation,
				rate: tax.rate,
				compound: tax.isCompound,
				recoverable: tax.isRecoverable,
				archived: tax.isArchived,
			}))
		);
	}

	if (allProducts.length === 0) {
		console.log("No Wave products found for the selected business.");
		return;
	}

	allProducts.sort((a, b) => a.name.localeCompare(b.name));
	console.log("Products:");
	console.table(
		allProducts.map((product) => ({
			id: product.id,
			name: product.name,
			description: product.description,
			unitPrice: product.unitPrice,
		}))
	);
}

main().catch((error) => {
	console.error(error);
	process.exit(1);
});
