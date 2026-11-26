# Database Layer (`src/lib/db`)

## Overview
PostgreSQL persistence schema, Drizzle ORM connection management, catalog query helpers with local seed fallback, and idempotent database seeding for the eyewear platform.

## Interface
- `[schema.ts:frameShapeEnum]` — Exported `pgEnum("frame_shape", ...)` defining `"rectangular"`, `"square"`, `"round"`, `"oval"`, `"aviator"`, `"cat_eye"`, `"browline"`, and `"geometric"`.
- `[schema.ts:frameMaterialEnum]` — Exported `pgEnum("frame_material", ...)` defining `"acetate"`, `"metal"`, `"titanium"`, and `"mixed"`.
- `[schema.ts:paymentMethodEnum]` — Exported `pgEnum("payment_method", ...)` defining `"cod"`, `"instapay"`, and `"vodafone_cash"`.
- `[schema.ts:orderStatusEnum]` — Exported `pgEnum("order_status", ...)` defining `"pending_payment_review"`, `"confirmed"`, `"packed"`, `"shipped"`, `"delivered"`, `"cancelled"`, and `"returned"`.
- `[schema.ts:proofReviewStatusEnum]` — Exported `pgEnum("proof_review_status", ...)` defining `"pending"`, `"approved"`, and `"rejected"`.
- `[schema.ts:inventoryReasonEnum]` — Exported `pgEnum("inventory_reason", ...)` defining `"restock"`, `"order_reserved"`, `"order_shipped"`, `"order_cancelled_restock"`, and `"damaged"`.
- `[schema.ts:frames]` — Exported `pgTable("frames", ...)` storing frame metadata (`id`, `slug`, `name`, `brand`, `shape`, `material`, `description`, `hasAdjustableNosePads`, `hasSpringHinges`, `recommendedFaceShapes`, `createdAt`, `updatedAt`).
- `[schema.ts:frameVariants]` — Exported `pgTable("frame_variants", ...)` storing SKU variants, EGP pricing, inventory (`stockQty`, `reservedQty`, `binLocation`), optical measurements, try-on overlay ratios, and asset URLs.
- `[schema.ts:fitProfiles]` — Exported `pgTable("fit_profiles", ...)` storing session-keyed optical dimensions, face shape detection fields, PD estimate, and `requiresMultifocal`.
- `[schema.ts:orders]` — Exported `pgTable("orders", ...)` storing customer shipping details, payment method, order status, and EGP totals.
- `[schema.ts:orderItems]` — Exported `pgTable("order_items", ...)` storing order line-item snapshots (`skuSnapshot`, `frameNameSnapshot`, `sizeSnapshot`, `quantity`, `unitPriceEgp`).
- `[schema.ts:paymentProofs]` — Exported `pgTable("payment_proofs", ...)` storing payment verification screenshots/references and review status.
- `[schema.ts:shipments]` — Exported `pgTable("shipments", ...)` storing courier tracking details (`providerCode`, `providerShipmentId`, `trackingNumber`, `labelUrl`, `codAmountEgp`, `currentStatus`, `eventsJson`).
- `[schema.ts:inventoryMovements]` — Exported `pgTable("inventory_movements", ...)` storing stock ledger deltas (`deltaQty`, `reason`, `orderId`, `note`, `createdAt`).
- `[index.ts:getDb]` — Exported `getDb(): PostgresJsDatabase<typeof schema> | null` returning a lazy singleton Drizzle client or `null`.
- `[catalog.ts:CatalogResult]` — Exported interface `{ frames: FrameRecord[]; source: "postgres" | "seed-fallback" }`.
- `[catalog.ts:getAllFrames]` — Exported `getAllFrames(): Promise<CatalogResult>` returning all frames with their variants.
- `[catalog.ts:getFrameBySlug]` — Exported `getFrameBySlug(slug: string): Promise<{ frame: FrameRecord | null; source: "postgres" | "seed-fallback" }>` fetching a single frame by slug.
- `[seed-data.ts:SEED_FRAMES]` — Exported `FrameRecord[]` constant containing 10 seeded frames and 12 variants.

## Invariants
- `[schema.ts:frames]` — `id` is a `uuid` primary key (`defaultRandom()`); `slug` is `notNull` and `unique`; `hasAdjustableNosePads` and `hasSpringHinges` default to `false` (`notNull`); `recommendedFaceShapes` is `jsonb` typed as `FaceShape[]` (`notNull`).
- `[schema.ts:frameVariants]` — `id` is a `uuid` primary key (`defaultRandom()`); `frameId` references `frames.id` with `onDelete: "cascade"` (`notNull`); `sku` is `notNull` and `unique`; `stockQty` and `reservedQty` default to `0` (`notNull`); `binLocation` defaults to `"Unassigned"`; `bridgeAnchorRatioY` defaults to `0.35`; `assetFrameSpanRatio` defaults to `0.9`; `frontOverlayUrl` and `model3dUrl` are nullable.
- `[schema.ts:fitProfiles]` — `sessionToken` is `notNull` and `unique`; `requiresMultifocal` defaults to `false` (`notNull`); measurement and face-shape fields are nullable.
- `[schema.ts:orders]` — `orderNumber` is `notNull` and `unique`; `notes` is nullable; `createdAt` and `updatedAt` default to `now()` (`notNull`).
- `[schema.ts:orderItems]` — `orderId` references `orders.id` with `onDelete: "cascade"` (`notNull`); `variantId` references `frameVariants.id` (`notNull`, no cascade delete).
- `[schema.ts:paymentProofs]` — `orderId` references `orders.id` with `onDelete: "cascade"` (`notNull`); `reviewStatus` defaults to `"pending"` (`notNull`).
- `[schema.ts:shipments]` — `orderId` references `orders.id` with `onDelete: "cascade"` (`notNull`); `providerCode` defaults to `"bosta"`, `codAmountEgp` defaults to `0`, `currentStatus` defaults to `"created"`, and `eventsJson` defaults to `[]` (all `notNull`).
- `[schema.ts:inventoryMovements]` — `variantId` references `frameVariants.id` with `onDelete: "cascade"` (`notNull`); `orderId` is nullable and references `orders.id` with `onDelete: "set null"`.
- `[index.ts:getDb]` — Returns `null` whenever `process.env.DATABASE_URL` is falsy/unset; otherwise lazily creates and reuses one Drizzle `postgres` pool configured with `max: 5`, `idle_timeout: 20`, `connect_timeout: 5`.
- `[catalog.ts:getAllFrames]` — Falls back to `{ frames: SEED_FRAMES, source: "seed-fallback" }` when `getDb()` returns `null`; when connected to PostgreSQL, groups `frameVariants` by `frameId` (defaulting to `[]`) and returns `source: "postgres"`.
- `[catalog.ts:getFrameBySlug]` — Falls back to finding an exact `slug` match in `SEED_FRAMES` (`frame: null` if absent) with `source: "seed-fallback"` when `getDb()` returns `null`; otherwise queries PostgreSQL by `frames.slug` and returns `{ frame: null, source: "postgres" }` if not found.
- `[seed-data.ts:SEED_FRAMES]` — Provides 10 frames with unique UUIDs/slugs and 12 variants with unique UUIDs/SKUs whose `frameId` matches the parent frame `id`.
- `[seed.ts:main]` — Exits with code `1` if `getDb()` is `null`; upserts `frames` on `frames.slug` conflict (updating metadata and `updatedAt`) and upserts `frameVariants` on `frameVariants.sku` conflict (updating color, price, bin location, and optical dimensions while preserving `stockQty`, `reservedQty`, `frameId`, `bridgeAnchorRatioY`, `assetFrameSpanRatio`, `frontOverlayUrl`, and `model3dUrl`).

## Side Effects
- `[index.ts:cachedDb]` — Mutates module-level `cachedDb` singleton on the first `getDb()` call when `process.env.DATABASE_URL` is set.
- `[index.ts:getDb]` — Reads `process.env.DATABASE_URL` and opens a PostgreSQL connection pool via `postgres(url, ...)` wrapped with `drizzle(client, { schema })`.
- `[catalog.ts:getAllFrames]` — Calls `getDb()` (potentially initializing the connection pool) and executes `SELECT` queries on `frames` and `frameVariants`.
- `[catalog.ts:getFrameBySlug]` — Calls `getDb()` (potentially initializing the connection pool) and executes `SELECT` queries on `frames` and `frameVariants`.
- `[seed.ts:main]` — Runs automatically on module load (`main().catch(...)`); reads `process.env.DATABASE_URL` via `getDb()`, writes to `console.log`/`console.error`, executes `INSERT ... ON CONFLICT DO UPDATE` statements against `frames` and `frameVariants`, and terminates the Node/Bun process via `process.exit(0)` or `process.exit(1)`.

## Verification
- Run: `bun test && bun run typecheck`
