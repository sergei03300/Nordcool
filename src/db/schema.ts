import {
  pgTable,
  pgEnum,
  serial,
  integer,
  text,
  varchar,
  boolean,
  timestamp,
  numeric,
  jsonb,
  primaryKey,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

// ---------- Enums ----------

export const productStatus = pgEnum("product_status", ["draft", "active", "archived"]);
export const relationKind = pgEnum("relation_kind", ["analog", "accessory", "kit", "replaces"]);
export const aliasKind = pgEnum("alias_kind", ["oem", "interchange", "competitor"]);
export const attributeKind = pgEnum("attribute_kind", ["number", "text"]);
export const mailStatus = pgEnum("mail_status", ["pending", "sent", "failed"]);
export const orderStatus = pgEnum("order_status", [
  "pending",
  "paid",
  "shipped",
  "delivered",
  "cancelled",
  "refunded",
]);

// Locales: ru, pl first; cs, sk, en, de, lt added later without schema changes.
export const LOCALES = ["ru", "pl", "cs", "sk", "en", "de", "lt"] as const;

// ---------- Catalog ----------

export const brands = pgTable("brands", {
  id: serial("id").primaryKey(),
  slug: varchar("slug", { length: 120 }).notNull().unique(),
  name: varchar("name", { length: 200 }).notNull(),
  logoUrl: text("logo_url"),
});

export const categories = pgTable(
  "categories",
  {
    id: serial("id").primaryKey(),
    parentId: integer("parent_id"),
    slug: varchar("slug", { length: 120 }).notNull().unique(),
    sortOrder: integer("sort_order").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
  },
  (t) => [index("categories_parent_idx").on(t.parentId)],
);

export const categoryTranslations = pgTable(
  "category_translations",
  {
    categoryId: integer("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "cascade" }),
    locale: varchar("locale", { length: 5 }).notNull(),
    name: varchar("name", { length: 200 }).notNull(),
    description: text("description"),
  },
  (t) => [primaryKey({ columns: [t.categoryId, t.locale] })],
);

// Assembly groups ("nodes") of a refrigeration unit: compressor, engine -> filters / belts / gaskets, electrics...
// Last level of the catalog tree (make -> unit type -> series -> model -> node). Two levels: parent_id points to the
// parent node; a parent's page also lists the parts of its children.
export const assemblies = pgTable(
  "assemblies",
  {
    id: serial("id").primaryKey(),
    parentId: integer("parent_id"),
    slug: varchar("slug", { length: 120 }).notNull().unique(),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [index("assemblies_parent_idx").on(t.parentId)],
);

export const assemblyTranslations = pgTable(
  "assembly_translations",
  {
    assemblyId: integer("assembly_id")
      .notNull()
      .references(() => assemblies.id, { onDelete: "cascade" }),
    locale: varchar("locale", { length: 5 }).notNull(),
    name: varchar("name", { length: 200 }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.assemblyId, t.locale] })],
);

export const products = pgTable(
  "products",
  {
    id: serial("id").primaryKey(),
    sku: varchar("sku", { length: 64 }).notNull().unique(),
    brandId: integer("brand_id").references(() => brands.id),
    categoryId: integer("category_id").references(() => categories.id),
    assemblyId: integer("assembly_id").references(() => assemblies.id, { onDelete: "set null" }),
    status: productStatus("status").notNull().default("draft"),

    // Prices are stored in PLN, gross (incl. VAT).
    priceGrossPln: numeric("price_gross_pln", { precision: 12, scale: 2 }).notNull(),
    vatRate: numeric("vat_rate", { precision: 5, scale: 2 }).notNull().default("23"),

    // Competitor tracking for the "3% below competitor" rule.
    competitorName: varchar("competitor_name", { length: 200 }),
    competitorPricePln: numeric("competitor_price_pln", { precision: 12, scale: 2 }),
    competitorCheckedAt: timestamp("competitor_checked_at", { withTimezone: true }),

    // Landed cost per unit, net PLN (purchase + freight + duty + broker). The price never goes below it.
    landedCostPln: numeric("landed_cost_pln", { precision: 12, scale: 2 }),

    stockQty: integer("stock_qty").notNull().default(0),
    weightG: integer("weight_g"),
    lengthMm: integer("length_mm"),
    widthMm: integer("width_mm"),
    heightMm: integer("height_mm"),
    imageUrls: jsonb("image_urls").$type<string[]>().notNull().default([]),

    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("products_category_idx").on(t.categoryId),
    index("products_assembly_idx").on(t.assemblyId),
    index("products_status_idx").on(t.status),
    // Matches the normalised number search in src/lib/shop/catalog.ts (spaces, dashes, dots, slashes removed).
    index("products_sku_norm_idx").using("btree", sql`regexp_replace(upper(${t.sku}), '[\\s\\-./]', '', 'g')`),
  ],
);

export const productTranslations = pgTable(
  "product_translations",
  {
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    locale: varchar("locale", { length: 5 }).notNull(),
    slug: varchar("slug", { length: 200 }).notNull(),
    name: varchar("name", { length: 300 }).notNull(),
    shortDescription: text("short_description"),
    description: text("description"),
    specs: jsonb("specs").$type<Record<string, string>>().notNull().default({}),
    seoTitle: varchar("seo_title", { length: 70 }),
    seoDescription: varchar("seo_description", { length: 170 }),
  },
  (t) => [
    primaryKey({ columns: [t.productId, t.locale] }),
    uniqueIndex("product_translations_locale_slug_idx").on(t.locale, t.slug),
  ],
);

// Product characteristics: a shared dictionary (voltage, diameter, refrigerant, ...) managed in the
// admin, and one value per product. Values are language-neutral (12, R404A, M8); names are translated.
export const attributes = pgTable("attributes", {
  id: serial("id").primaryKey(),
  code: varchar("code", { length: 60 }).notNull().unique(),
  kind: attributeKind("kind").notNull().default("text"),
  unit: varchar("unit", { length: 20 }),
  filterable: boolean("filterable").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const attributeTranslations = pgTable(
  "attribute_translations",
  {
    attributeId: integer("attribute_id")
      .notNull()
      .references(() => attributes.id, { onDelete: "cascade" }),
    locale: varchar("locale", { length: 5 }).notNull(),
    name: varchar("name", { length: 120 }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.attributeId, t.locale] })],
);

export const productAttributes = pgTable(
  "product_attributes",
  {
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    attributeId: integer("attribute_id")
      .notNull()
      .references(() => attributes.id, { onDelete: "cascade" }),
    value: varchar("value", { length: 200 }).notNull(),
    // Filled for number attributes, for numeric sorting of filter values.
    valueNum: numeric("value_num", { precision: 14, scale: 4 }),
  },
  (t) => [
    primaryKey({ columns: [t.productId, t.attributeId] }),
    index("product_attributes_value_idx").on(t.attributeId, t.value),
  ],
);

// OEM numbers, interchange numbers and competitor article numbers.
// Lets search find a part by any number a customer knows.
export const productAliases = pgTable(
  "product_aliases",
  {
    id: serial("id").primaryKey(),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    number: varchar("number", { length: 120 }).notNull(),
    kind: aliasKind("kind").notNull(),
  },
  (t) => [
    index("product_aliases_number_idx").on(t.number),
    index("product_aliases_number_norm_idx").using("btree", sql`regexp_replace(upper(${t.number}), '[\\s\\-./]', '', 'g')`),
  ],
);

// ---------- Catalog tree: make -> unit type -> series -> model ----------

// Unit makes: the top level of the catalog (Thermo King, Carrier Transicold).
export const unitMakes = pgTable("unit_makes", {
  id: serial("id").primaryKey(),
  slug: varchar("slug", { length: 120 }).notNull().unique(), // URL segment: /pl/thermo-king
  name: varchar("name", { length: 100 }).notNull().unique(), // as in equipment_models.make and the catalog CSV
  sortOrder: integer("sort_order").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
});

// Unit types: truck, trailer, container, APU and bus.
export const unitTypes = pgTable("unit_types", {
  id: serial("id").primaryKey(),
  slug: varchar("slug", { length: 120 }).notNull().unique(),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const unitTypeTranslations = pgTable(
  "unit_type_translations",
  {
    typeId: integer("type_id")
      .notNull()
      .references(() => unitTypes.id, { onDelete: "cascade" }),
    locale: varchar("locale", { length: 5 }).notNull(),
    name: varchar("name", { length: 200 }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.typeId, t.locale] })],
);

// Series of one make and unit type (SLXi, T-Series, Vector, Supra...). Slug is unique within the make.
export const unitSeries = pgTable(
  "unit_series",
  {
    id: serial("id").primaryKey(),
    makeId: integer("make_id")
      .notNull()
      .references(() => unitMakes.id, { onDelete: "cascade" }),
    typeId: integer("type_id")
      .notNull()
      .references(() => unitTypes.id),
    slug: varchar("slug", { length: 120 }).notNull(),
    name: varchar("name", { length: 120 }).notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
  },
  (t) => [uniqueIndex("unit_series_make_slug_idx").on(t.makeId, t.slug), index("unit_series_type_idx").on(t.typeId)],
);

// Unit models (SLXi-300, Vector 1950...). One part fits many models through product_compatibility.
// make stays as text (the catalog CSV names models "Make|Model"); series_id places the model in the tree.
export const equipmentModels = pgTable(
  "equipment_models",
  {
    id: serial("id").primaryKey(),
    make: varchar("make", { length: 100 }).notNull(), // "Thermo King", "Carrier Transicold"
    series: varchar("series", { length: 120 }), // legacy free-text series, superseded by series_id
    seriesId: integer("series_id").references(() => unitSeries.id, { onDelete: "set null" }),
    slug: varchar("slug", { length: 120 }), // URL segment within the series: /pl/thermo-king/trailer/slxi/slxi-300
    modelName: varchar("model_name", { length: 200 }).notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    yearFrom: integer("year_from"),
    yearTo: integer("year_to"),
  },
  (t) => [
    uniqueIndex("equipment_models_unique_idx").on(t.make, t.modelName),
    uniqueIndex("equipment_models_series_slug_idx").on(t.seriesId, t.slug),
  ],
);

export const productCompatibility = pgTable(
  "product_compatibility",
  {
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    equipmentModelId: integer("equipment_model_id")
      .notNull()
      .references(() => equipmentModels.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.productId, t.equipmentModelId] })],
);

// Links between products: analogs, accessories, kits, replacements.
export const productRelations = pgTable(
  "product_relations",
  {
    fromProductId: integer("from_product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    toProductId: integer("to_product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    kind: relationKind("kind").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.fromProductId, t.toProductId, t.kind] })],
);

// ---------- Content ----------

export const articles = pgTable("articles", {
  id: serial("id").primaryKey(),
  status: productStatus("status").notNull().default("draft"),
  coverUrl: text("cover_url"),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const articleTranslations = pgTable(
  "article_translations",
  {
    articleId: integer("article_id")
      .notNull()
      .references(() => articles.id, { onDelete: "cascade" }),
    locale: varchar("locale", { length: 5 }).notNull(),
    slug: varchar("slug", { length: 200 }).notNull(),
    title: varchar("title", { length: 300 }).notNull(),
    excerpt: text("excerpt"),
    bodyMd: text("body_md").notNull().default(""),
    seoTitle: varchar("seo_title", { length: 70 }),
    seoDescription: varchar("seo_description", { length: 170 }),
  },
  (t) => [
    primaryKey({ columns: [t.articleId, t.locale] }),
    uniqueIndex("article_translations_locale_slug_idx").on(t.locale, t.slug),
  ],
);

// Products mentioned in an article: shown under the article and as "Articles" on the product page.
export const articleProducts = pgTable(
  "article_products",
  {
    articleId: integer("article_id")
      .notNull()
      .references(() => articles.id, { onDelete: "cascade" }),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.articleId, t.productId] }), index("article_products_product_idx").on(t.productId)],
);

// ---------- Orders ----------

// ---------- Customers ----------

// Customer accounts. Guest checkout stays available; an order placed while signed in gets customer_id.
export const customers = pgTable("customers", {
  id: serial("id").primaryKey(),
  email: varchar("email", { length: 254 }).notNull().unique(), // stored lower-case
  passwordHash: varchar("password_hash", { length: 200 }).notNull(),
  fullName: varchar("full_name", { length: 200 }).notNull(),
  phone: varchar("phone", { length: 32 }),
  companyName: varchar("company_name", { length: 200 }),
  nip: varchar("nip", { length: 20 }),
  // Default delivery address for checkout: { street, postcode, city, lockerId }.
  address: jsonb("address").$type<Record<string, string>>().notNull().default({}),
  locale: varchar("locale", { length: 5 }).notNull().default("pl"),
  failedLogins: integer("failed_logins").notNull().default(0),
  lockedUntil: timestamp("locked_until", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// Sign-in sessions. Only the SHA-256 of the cookie token is stored.
export const customerSessions = pgTable(
  "customer_sessions",
  {
    tokenHash: varchar("token_hash", { length: 64 }).primaryKey(),
    customerId: integer("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("customer_sessions_customer_idx").on(t.customerId)],
);

export const orders = pgTable(
  "orders",
  {
    id: serial("id").primaryKey(),
    number: varchar("number", { length: 32 }).notNull().unique(),
    status: orderStatus("status").notNull().default("pending"),
    locale: varchar("locale", { length: 5 }).notNull(),
    email: varchar("email", { length: 254 }).notNull(),
    phone: varchar("phone", { length: 32 }),
    fullName: varchar("full_name", { length: 200 }).notNull(),
    companyName: varchar("company_name", { length: 200 }),
    nip: varchar("nip", { length: 20 }), // Polish VAT ID for B2B invoices
    customerId: integer("customer_id").references(() => customers.id, { onDelete: "set null" }),

    deliveryMethod: varchar("delivery_method", { length: 64 }).notNull(), // e.g. "inpost_locker"
    deliveryAddress: jsonb("delivery_address").$type<Record<string, string>>(),
    deliveryCostPln: numeric("delivery_cost_pln", { precision: 12, scale: 2 }).notNull().default("0"),

    subtotalPln: numeric("subtotal_pln", { precision: 12, scale: 2 }).notNull(),
    totalPln: numeric("total_pln", { precision: 12, scale: 2 }).notNull(),

    paymentProvider: varchar("payment_provider", { length: 32 }).notNull().default("przelewy24"),
    paymentSessionId: varchar("payment_session_id", { length: 120 }),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    // Parcel number from the carrier (InPost), shown to the customer and in the "shipped" e-mail.
    trackingNumber: varchar("tracking_number", { length: 64 }),

    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("orders_status_idx").on(t.status), index("orders_customer_idx").on(t.customerId)],
);

// Order history: status changes and manager notes (internal, never shown to the customer).
export const orderEvents = pgTable(
  "order_events",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
    kind: varchar("kind", { length: 16 }).notNull(), // "status" | "note"
    fromStatus: orderStatus("from_status"),
    toStatus: orderStatus("to_status"),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("order_events_order_idx").on(t.orderId)],
);

export const orderItems = pgTable("order_items", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  // Snapshot of the product at purchase time, so later edits don't change old orders.
  productId: integer("product_id").references(() => products.id, { onDelete: "set null" }),
  sku: varchar("sku", { length: 64 }).notNull(),
  name: varchar("name", { length: 300 }).notNull(),
  unitPricePln: numeric("unit_price_pln", { precision: 12, scale: 2 }).notNull(),
  quantity: integer("quantity").notNull(),
  // How many pieces this line took from stock (the rest is "on order"); returned to stock when the order is cancelled.
  stockTaken: integer("stock_taken").notNull().default(0),
});

// ---------- E-mail outbox ----------

// Every e-mail is stored first and then sent (outbox pattern): nothing is lost while no mail service
// is configured or when it is down. Pending e-mails are sent once SMTP_URL is set (see src/lib/mail).
export const mailOutbox = pgTable(
  "mail_outbox",
  {
    id: serial("id").primaryKey(),
    kind: varchar("kind", { length: 40 }).notNull(), // order_confirmation, order_new, order_status, welcome, password_reset
    toAddress: varchar("to_address", { length: 254 }).notNull(),
    replyTo: varchar("reply_to", { length: 254 }),
    subject: varchar("subject", { length: 300 }).notNull(),
    text: text("text").notNull(),
    html: text("html").notNull(),
    orderId: integer("order_id").references(() => orders.id, { onDelete: "set null" }),
    status: mailStatus("status").notNull().default("pending"),
    attempts: integer("attempts").notNull().default(0),
    lastError: text("last_error"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    sentAt: timestamp("sent_at", { withTimezone: true }),
  },
  (t) => [index("mail_outbox_status_idx").on(t.status)],
);

// Messages from the contact form. Staff get an e-mail (reply goes to the customer) and handle them in /admin/messages.
export const contactMessages = pgTable(
  "contact_messages",
  {
    id: serial("id").primaryKey(),
    locale: varchar("locale", { length: 5 }).notNull(),
    name: varchar("name", { length: 200 }).notNull(),
    email: varchar("email", { length: 254 }).notNull(),
    phone: varchar("phone", { length: 32 }),
    orderNumber: varchar("order_number", { length: 32 }),
    message: text("message").notNull(),
    handledAt: timestamp("handled_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("contact_messages_email_idx").on(t.email), index("contact_messages_created_idx").on(t.createdAt)],
);

// Shop settings edited in the admin (/admin/settings), one JSON value per key.
export const shopSettings = pgTable("shop_settings", {
  key: varchar("key", { length: 64 }).primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// One-time password reset links. Only the SHA-256 of the token is stored.
export const passwordResets = pgTable("password_resets", {
  tokenHash: varchar("token_hash", { length: 64 }).primaryKey(),
  customerId: integer("customer_id")
    .notNull()
    .references(() => customers.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
