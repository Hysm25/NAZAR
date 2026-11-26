import {
  boolean,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  real,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import type { FaceShape } from "@/lib/optical/types";

export const frameShapeEnum = pgEnum("frame_shape", [
  "rectangular",
  "square",
  "round",
  "oval",
  "aviator",
  "cat_eye",
  "browline",
  "geometric",
]);

export const frameMaterialEnum = pgEnum("frame_material", [
  "acetate",
  "metal",
  "titanium",
  "mixed",
]);

export const paymentMethodEnum = pgEnum("payment_method", [
  "cod",
  "instapay",
  "vodafone_cash",
]);

export const orderStatusEnum = pgEnum("order_status", [
  "pending_payment_review",
  "confirmed",
  "packed",
  "shipped",
  "delivered",
  "cancelled",
  "returned",
]);

export const proofReviewStatusEnum = pgEnum("proof_review_status", [
  "pending",
  "approved",
  "rejected",
]);

export const inventoryReasonEnum = pgEnum("inventory_reason", [
  "restock",
  "order_reserved",
  "order_shipped",
  "order_cancelled_restock",
  "damaged",
]);

export const frames = pgTable("frames", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  brand: text("brand").notNull(),
  shape: frameShapeEnum("shape").notNull(),
  material: frameMaterialEnum("material").notNull(),
  description: text("description").notNull(),
  hasAdjustableNosePads: boolean("has_adjustable_nose_pads")
    .default(false)
    .notNull(),
  hasSpringHinges: boolean("has_spring_hinges").default(false).notNull(),
  recommendedFaceShapes: jsonb("recommended_face_shapes")
    .$type<FaceShape[]>()
    .notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const frameVariants = pgTable("frame_variants", {
  id: uuid("id").defaultRandom().primaryKey(),
  frameId: uuid("frame_id")
    .references(() => frames.id, { onDelete: "cascade" })
    .notNull(),
  sku: text("sku").notNull().unique(),
  colorName: text("color_name").notNull(),
  colorHex: text("color_hex").notNull(),
  priceEgp: integer("price_egp").notNull(),
  stockQty: integer("stock_qty").default(0).notNull(),
  reservedQty: integer("reserved_qty").default(0).notNull(),
  binLocation: text("bin_location").default("Unassigned").notNull(),
  lensWidthMm: integer("lens_width_mm").notNull(),
  bridgeWidthMm: integer("bridge_width_mm").notNull(),
  templeLengthMm: integer("temple_length_mm").notNull(),
  lensHeightMm: integer("lens_height_mm").notNull(),
  totalWidthMm: integer("total_width_mm").notNull(),
  bridgeAnchorRatioY: real("bridge_anchor_ratio_y").default(0.35).notNull(),
  assetFrameSpanRatio: real("asset_frame_span_ratio").default(0.9).notNull(),
  frontOverlayUrl: text("front_overlay_url"),
  model3dUrl: text("model_3d_url"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const fitProfiles = pgTable("fit_profiles", {
  id: uuid("id").defaultRandom().primaryKey(),
  sessionToken: text("session_token").notNull().unique(),
  lensWidthMm: integer("lens_width_mm"),
  bridgeWidthMm: integer("bridge_width_mm"),
  templeLengthMm: integer("temple_length_mm"),
  totalWidthMm: integer("total_width_mm"),
  detectedFaceShape: text("detected_face_shape"),
  faceShapeConfidence: real("face_shape_confidence"),
  estimatedPdMm: real("estimated_pd_mm"),
  requiresMultifocal: boolean("requires_multifocal").default(false).notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const orders = pgTable("orders", {
  id: uuid("id").defaultRandom().primaryKey(),
  orderNumber: text("order_number").notNull().unique(),
  customerName: text("customer_name").notNull(),
  customerPhone: text("customer_phone").notNull(),
  governorate: text("governorate").notNull(),
  city: text("city").notNull(),
  addressLine: text("address_line").notNull(),
  notes: text("notes"),
  paymentMethod: paymentMethodEnum("payment_method").notNull(),
  status: orderStatusEnum("status").notNull(),
  subtotalEgp: integer("subtotal_egp").notNull(),
  shippingFeeEgp: integer("shipping_fee_egp").notNull(),
  totalEgp: integer("total_egp").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const orderItems = pgTable("order_items", {
  id: uuid("id").defaultRandom().primaryKey(),
  orderId: uuid("order_id")
    .references(() => orders.id, { onDelete: "cascade" })
    .notNull(),
  variantId: uuid("variant_id")
    .references(() => frameVariants.id)
    .notNull(),
  skuSnapshot: text("sku_snapshot").notNull(),
  frameNameSnapshot: text("frame_name_snapshot").notNull(),
  sizeSnapshot: text("size_snapshot").notNull(),
  quantity: integer("quantity").notNull(),
  unitPriceEgp: integer("unit_price_egp").notNull(),
});

export const paymentProofs = pgTable("payment_proofs", {
  id: uuid("id").defaultRandom().primaryKey(),
  orderId: uuid("order_id")
    .references(() => orders.id, { onDelete: "cascade" })
    .notNull(),
  method: paymentMethodEnum("method").notNull(),
  screenshotKey: text("screenshot_key"),
  referenceNumber: text("reference_number"),
  senderIdentifier: text("sender_identifier"),
  reviewStatus: proofReviewStatusEnum("review_status")
    .default("pending")
    .notNull(),
  rejectionReason: text("rejection_reason"),
  reviewedAt: timestamp("reviewed_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const shipments = pgTable("shipments", {
  id: uuid("id").defaultRandom().primaryKey(),
  orderId: uuid("order_id")
    .references(() => orders.id, { onDelete: "cascade" })
    .notNull(),
  providerCode: text("provider_code").default("bosta").notNull(),
  providerShipmentId: text("provider_shipment_id"),
  trackingNumber: text("tracking_number"),
  labelUrl: text("label_url"),
  codAmountEgp: integer("cod_amount_egp").default(0).notNull(),
  currentStatus: text("current_status").default("created").notNull(),
  eventsJson: jsonb("events_json")
    .$type<Array<{ status: string; timestamp: string; note?: string }>>()
    .default([])
    .notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const inventoryMovements = pgTable("inventory_movements", {
  id: uuid("id").defaultRandom().primaryKey(),
  variantId: uuid("variant_id")
    .references(() => frameVariants.id, { onDelete: "cascade" })
    .notNull(),
  deltaQty: integer("delta_qty").notNull(),
  reason: inventoryReasonEnum("reason").notNull(),
  orderId: uuid("order_id").references(() => orders.id, {
    onDelete: "set null",
  }),
  note: text("note"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
