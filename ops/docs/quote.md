# Quotes

How Protomass3D instant quotes are generated and priced.

## Overview

When a customer uploads a model and selects a unit, material, infill, and quantity, the quote flow tries to build a production estimate automatically.

Protomass:

1. reads the uploaded model geometry
2. applies the customer-selected unit
3. checks whether the part is within the instant-quote size limits
4. sends the model through PrusaSlicer
5. reads the slicer output for material usage and estimated print time
6. converts those production estimates into a customer price

If the slicer returns valid production data, the quote can usually be priced instantly. If it does not, or if other manual-review rules apply, the quote is routed to manual review.

## PrusaSlicer

PrusaSlicer is used to estimate:

- filament or resin consumption
- print duration
- production effort for the selected configuration

## PrusaSlicer And Printer Settings

For FDM-style instant pricing, the quoting flow depends on slicer-generated metrics and printer profile assumptions.

The current printer profile values are stored in:

- ops/printer.ini for the repo default
- /etc/protomass/printer.ini in production via `PRUSA_SLICER_CONFIG_PATH`

That file contains the production assumptions used for slicing estimates, including:

- layer height
- first layer height
- perimeter count
- top and bottom solid layers
- fill density
- fill pattern
- nozzle diameter
- filament diameter
- filament density
- filament cost
- print speeds

These settings affect the slicer's estimate of:

- print time
- filament length
- filament weight

## Pricing

The quote price is built from slicer-derived production data plus database-backed pricing rules.

The main pricing inputs are:

- material used
- estimated machine time
- selected material type
- quantity
- setup and payment fees
- minimum order protection

## Material Pricing Logic

Each supported material has pricing data stored in the `config_materials` table.

At runtime, the app loads that material config through:

- [src/lib/server/materialConfigStore.ts](../../src/lib/server/materialConfigStore.ts)

The material schema and validation rules live in:

- [src/lib/materials.ts](../../src/lib/materials.ts)

The initial seed data lives in:

- [src/lib/materialConfig.json](../../src/lib/materialConfig.json)

Production and local environments should seed those rows with:

- `npm run seed:config`

Admins can later update the saved material config from:

- `/admin/config`

Each material entry defines:

- a material identifier
- a display title
- a price per cubic millimeter
- a density value

The density matters because the slicer returns material usage in grams, while the catalog pricing is stored by volume. The system uses the material density to derive a price-per-gram equivalent, then applies that to the slicer-reported material usage.

## Quote Pricing Settings

The non-material pricing settings also come from the database.

At runtime, the app loads them from the `config_pricing` table through:

- [src/lib/server/quotePricingConfig.ts](../../src/lib/server/quotePricingConfig.ts)

The initial seed data lives in:

- [src/lib/server/quotePricingConfig.json](../../src/lib/server/quotePricingConfig.json)

Those settings include:

- material markup
- setup fee
- minimum order floor
- machine time rate per hour
- payment fee rate
- payment fee fixed amount
- max instant-quote dimension in millimetres

Like materials, these values can be adjusted from `/admin/config` after the initial seed.

The repo also seeds packing configuration into:

- `config_packing`
- `config_packing_boxes`

Those tables are used later in checkout and order packaging logic rather than in the instant quote price itself.

## How The Quote Is Built

Once slicing is complete, the quote is built from the following logic:

1. The slicer reports estimated print time and filament usage in grams.
2. The app loads the selected material from the saved material catalog in `config_materials`.
3. The app converts the material's stored volumetric rate into an effective price per gram using density.
4. The app calculates material cost from slicer grams used.
5. The material cost is marked up using the saved quote pricing config.
6. Machine time cost is added from slicer time and the saved hourly machine-time rate.
7. Quantity scales the material and production subtotals.
8. A setup fee is added.
9. If the result is still below the saved minimum order floor, a minimum-order adjustment is added.
10. Payment processing fees are added to produce the final total.

The core calculation is implemented in:

- [src/lib/quotePricing.ts](../../src/lib/quotePricing.ts)

## Manual Review Triggers

The system does not guarantee an instant quote for every model.

A quote is pushed to manual review when:

- the part exceeds the instant-quote size limit
- the customer includes notes
- the quantity exceeds the instant-quote quantity limit
- the computed total exceeds the instant-quote price limit
- the request was explicitly marked for manual review
- slicing fails
- slicing completes but does not produce usable pricing data
- the automatic pricing flow encounters an error
- the system determines the quote cannot be priced reliably

The current manual-review thresholds in code are:

- more than 5 parts
- a computed total over $200

The size limit comes from `config_pricing.maxInstantQuoteDimensionMm`.

When that happens, the customer is shown a review status instead of a final instant checkout price.

## Operational Notes

The quoting flow assumes the required config rows already exist in the database.

In practice that means:

- run `npm run seed:config` when bootstrapping a new environment
- keep production quote settings in the database, not in source files
- treat the JSON files under `src/lib/*.json` and `src/lib/server/*.json` as seed defaults and not the live source of truth
