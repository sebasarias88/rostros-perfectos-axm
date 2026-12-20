/**
 * Rostros Perfectos AXM — database schema (Cloudflare D1 / SQLite).
 *
 * Conventions:
 * - Money is stored as whole Colombian pesos (integer COP), never floats.
 * - Dates are integer timestamps in milliseconds (UTC). Business-day logic
 *   converts to America/Bogota in code.
 * - `needsReview` marks default/demo values the owner still has to confirm.
 */
import { sql } from 'drizzle-orm'
import {
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core'

const id = () =>
  text('id')
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID())

const createdAt = () =>
  integer('created_at', { mode: 'timestamp_ms' })
    .notNull()
    .default(sql`(unixepoch() * 1000)`)

const bool = (name: string) => integer(name, { mode: 'boolean' })

/* ───────────────────────── Business settings ───────────────────────── */

/** Key/value settings: business info, booking rules, deposit policy, etc. */
export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value', { mode: 'json' }).notNull(),
  updatedAt: createdAt(),
})

/** Opening hours per weekday (0 = Sunday). Minutes from midnight. */
export const businessHours = sqliteTable('business_hours', {
  weekday: integer('weekday').primaryKey(),
  opensAt: integer('opens_at').notNull(),
  closesAt: integer('closes_at').notNull(),
  isClosed: bool('is_closed').notNull().default(false),
})

/* ───────────────────────────── Team ───────────────────────────── */

export const staff = sqliteTable('staff', {
  id: id(),
  name: text('name').notNull(),
  role: text('role', { enum: ['owner', 'reception', 'professional'] })
    .notNull()
    .default('professional'),
  phone: text('phone'),
  color: text('color').notNull().default('#D91F3A'),
  /** Default commission on services they perform (0–100). */
  commissionPct: integer('commission_pct').notNull().default(0),
  isActive: bool('is_active').notNull().default(true),
  /** Links to the auth user once they get a login. */
  userId: text('user_id'),
  createdAt: createdAt(),
})

/** Rooms, beds and machines that cannot be double-booked. */
export const resources = sqliteTable('resources', {
  id: id(),
  name: text('name').notNull(),
  kind: text('kind', {
    enum: ['bed', 'tanning_booth', 'laser', 'room'],
  }).notNull(),
  isActive: bool('is_active').notNull().default(true),
})

/** Blocked time: vacations, breaks, machine maintenance. */
export const timeOff = sqliteTable(
  'time_off',
  {
    id: id(),
    staffId: text('staff_id').references(() => staff.id),
    resourceId: text('resource_id').references(() => resources.id),
    startsAt: integer('starts_at', { mode: 'timestamp_ms' }).notNull(),
    endsAt: integer('ends_at', { mode: 'timestamp_ms' }).notNull(),
    reason: text('reason'),
  },
  (t) => [index('time_off_range_idx').on(t.startsAt, t.endsAt)],
)

/* ─────────────────────────── Catalog ─────────────────────────── */

export const serviceCategories = sqliteTable('service_categories', {
  id: id(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  description: text('description'),
  sortOrder: integer('sort_order').notNull().default(0),
})

export const services = sqliteTable(
  'services',
  {
    id: id(),
    categoryId: text('category_id')
      .notNull()
      .references(() => serviceCategories.id),
    slug: text('slug').notNull().unique(),
    name: text('name').notNull(),
    shortDescription: text('short_description').notNull(),
    description: text('description'),
    durationMin: integer('duration_min').notNull(),
    /** Cleaning/prep time blocked after the service. */
    bufferMin: integer('buffer_min').notNull().default(10),
    /** Null = price not defined yet ("Consultar"). */
    priceCop: integer('price_cop'),
    /** Shows "desde" before the price. */
    isPriceFrom: bool('is_price_from').notNull().default(false),
    depositCop: integer('deposit_cop').notNull().default(0),
    /** Private services are bookable from the panel but never shown on the web. */
    isPublic: bool('is_public').notNull().default(true),
    isActive: bool('is_active').notNull().default(true),
    isNew: bool('is_new').notNull().default(false),
    /** Machine/room kind this service occupies, if any. */
    resourceKind: text('resource_kind', {
      enum: ['bed', 'tanning_booth', 'laser', 'room'],
    }),
    /** Days after which the client should come back (touch-up reminder). */
    touchUpDays: integer('touch_up_days'),
    /** Requires a signed consent before starting. */
    requiresConsent: bool('requires_consent').notNull().default(false),
    imageKey: text('image_key'),
    faq: text('faq', { mode: 'json' }).$type<{ q: string; a: string }[]>(),
    sortOrder: integer('sort_order').notNull().default(0),
    needsReview: bool('needs_review').notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [index('services_category_idx').on(t.categoryId, t.sortOrder)],
)

/** Which professionals can perform which services. */
export const serviceStaff = sqliteTable(
  'service_staff',
  {
    serviceId: text('service_id')
      .notNull()
      .references(() => services.id, { onDelete: 'cascade' }),
    staffId: text('staff_id')
      .notNull()
      .references(() => staff.id, { onDelete: 'cascade' }),
  },
  (t) => [primaryKey({ columns: [t.serviceId, t.staffId] })],
)

/** Session packs (laser, tanning) sold as a bundle. */
export const packages = sqliteTable('packages', {
  id: id(),
  serviceId: text('service_id')
    .notNull()
    .references(() => services.id),
  name: text('name').notNull(),
  sessions: integer('sessions').notNull(),
  priceCop: integer('price_cop').notNull(),
  validDays: integer('valid_days').notNull().default(365),
  isPublic: bool('is_public').notNull().default(true),
  isActive: bool('is_active').notNull().default(true),
})

export const promotions = sqliteTable('promotions', {
  id: id(),
  title: text('title').notNull(),
  description: text('description'),
  serviceId: text('service_id').references(() => services.id),
  promoPriceCop: integer('promo_price_cop'),
  discountPct: integer('discount_pct'),
  startsOn: integer('starts_on', { mode: 'timestamp_ms' }).notNull(),
  endsOn: integer('ends_on', { mode: 'timestamp_ms' }).notNull(),
  isPublic: bool('is_public').notNull().default(true),
  imageKey: text('image_key'),
})

/* ─────────────────────────── Clients ─────────────────────────── */

export const clients = sqliteTable(
  'clients',
  {
    id: id(),
    fullName: text('full_name').notNull(),
    /** E.164 without "+", e.g. 573142860940. */
    phone: text('phone').notNull(),
    email: text('email'),
    documentType: text('document_type', { enum: ['CC', 'CE', 'TI', 'PP', 'NIT'] }),
    documentNumber: text('document_number'),
    birthday: text('birthday'), // YYYY-MM-DD
    city: text('city'),
    /** How they found the business: instagram, referral, walk-in… */
    source: text('source'),
    notes: text('notes'),
    /** Clinical notes (allergies, contraindications). Panel only. */
    clinicalNotes: text('clinical_notes'),
    acceptsMarketing: bool('accepts_marketing').notNull().default(true),
    lastVisitAt: integer('last_visit_at', { mode: 'timestamp_ms' }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('clients_phone_idx').on(t.phone),
    index('clients_name_idx').on(t.fullName),
  ],
)

/* ───────────────────────── Appointments ───────────────────────── */

export const appointments = sqliteTable(
  'appointments',
  {
    id: id(),
    /** Short human code shown to the client, e.g. RP-4K7Q. */
    code: text('code').notNull().unique(),
    clientId: text('client_id')
      .notNull()
      .references(() => clients.id),
    serviceId: text('service_id')
      .notNull()
      .references(() => services.id),
    staffId: text('staff_id').references(() => staff.id),
    resourceId: text('resource_id').references(() => resources.id),
    startsAt: integer('starts_at', { mode: 'timestamp_ms' }).notNull(),
    endsAt: integer('ends_at', { mode: 'timestamp_ms' }).notNull(),
    status: text('status', {
      enum: ['pending', 'confirmed', 'in_progress', 'completed', 'cancelled', 'no_show'],
    })
      .notNull()
      .default('pending'),
    priceCop: integer('price_cop'),
    depositCop: integer('deposit_cop').notNull().default(0),
    depositStatus: text('deposit_status', {
      enum: ['none', 'awaiting_proof', 'to_verify', 'verified', 'refunded'],
    })
      .notNull()
      .default('none'),
    depositProofKey: text('deposit_proof_key'),
    channel: text('channel', { enum: ['web', 'panel', 'whatsapp', 'walk_in'] })
      .notNull()
      .default('web'),
    clientNote: text('client_note'),
    internalNote: text('internal_note'),
    /** Secret for the client's "reschedule / cancel" link. */
    manageToken: text('manage_token')
      .notNull()
      .$defaultFn(() => crypto.randomUUID().replaceAll('-', '')),
    cancelledReason: text('cancelled_reason'),
    createdAt: createdAt(),
  },
  (t) => [
    index('appointments_starts_idx').on(t.startsAt),
    index('appointments_staff_idx').on(t.staffId, t.startsAt),
    index('appointments_resource_idx').on(t.resourceId, t.startsAt),
    index('appointments_client_idx').on(t.clientId, t.startsAt),
  ],
)

/** Before/after photos per visit. Stored in R2 under `private/`. */
export const clientPhotos = sqliteTable(
  'client_photos',
  {
    id: id(),
    clientId: text('client_id')
      .notNull()
      .references(() => clients.id, { onDelete: 'cascade' }),
    appointmentId: text('appointment_id').references(() => appointments.id),
    kind: text('kind', { enum: ['before', 'after', 'progress'] }).notNull(),
    objectKey: text('object_key').notNull(),
    /** Client allowed using it on the public results gallery. */
    publicConsent: bool('public_consent').notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [index('client_photos_client_idx').on(t.clientId)],
)

export const consentTemplates = sqliteTable('consent_templates', {
  id: id(),
  name: text('name').notNull(),
  body: text('body').notNull(),
  categoryId: text('category_id').references(() => serviceCategories.id),
  isActive: bool('is_active').notNull().default(true),
})

/** Signed consent (signature image in R2 `private/`). */
export const consents = sqliteTable('consents', {
  id: id(),
  clientId: text('client_id')
    .notNull()
    .references(() => clients.id),
  appointmentId: text('appointment_id').references(() => appointments.id),
  templateId: text('template_id')
    .notNull()
    .references(() => consentTemplates.id),
  bodySnapshot: text('body_snapshot').notNull(),
  signatureKey: text('signature_key').notNull(),
  /** She authorized showing her result photos on the website (never her name). */
  allowsPublicPhotos: bool('allows_public_photos').notNull().default(false),
  signedAt: createdAt(),
})

/** Session packs bought by a client. */
export const clientPackages = sqliteTable('client_packages', {
  id: id(),
  clientId: text('client_id')
    .notNull()
    .references(() => clients.id),
  packageId: text('package_id')
    .notNull()
    .references(() => packages.id),
  sessionsUsed: integer('sessions_used').notNull().default(0),
  purchasedAt: createdAt(),
  expiresAt: integer('expires_at', { mode: 'timestamp_ms' }),
})

export const giftCards = sqliteTable('gift_cards', {
  id: id(),
  code: text('code').notNull().unique(),
  amountCop: integer('amount_cop').notNull(),
  balanceCop: integer('balance_cop').notNull(),
  buyerName: text('buyer_name'),
  recipientName: text('recipient_name'),
  expiresAt: integer('expires_at', { mode: 'timestamp_ms' }),
  createdAt: createdAt(),
})

export const reviews = sqliteTable('reviews', {
  id: id(),
  clientName: text('client_name').notNull(),
  rating: integer('rating').notNull(),
  body: text('body').notNull(),
  serviceId: text('service_id').references(() => services.id),
  isPublic: bool('is_public').notNull().default(false),
  createdAt: createdAt(),
})

/* ─────────────────────── Money: income & expenses ─────────────────────── */

/** Daily cash register session (opening and closing count). */
export const cashSessions = sqliteTable('cash_sessions', {
  id: id(),
  openedAt: createdAt(),
  closedAt: integer('closed_at', { mode: 'timestamp_ms' }),
  openingCashCop: integer('opening_cash_cop').notNull().default(0),
  countedCashCop: integer('counted_cash_cop'),
  expectedCashCop: integer('expected_cash_cop'),
  notes: text('notes'),
})

export const paymentMethods = ['cash', 'nequi', 'daviplata', 'transfer', 'card', 'gift_card', 'other'] as const

export const payments = sqliteTable(
  'payments',
  {
    id: id(),
    kind: text('kind', {
      enum: ['service', 'deposit', 'package', 'course', 'gift_card', 'product', 'other'],
    }).notNull(),
    amountCop: integer('amount_cop').notNull(),
    method: text('method', { enum: paymentMethods }).notNull(),
    appointmentId: text('appointment_id').references(() => appointments.id),
    clientId: text('client_id').references(() => clients.id),
    enrollmentId: text('enrollment_id'),
    clientPackageId: text('client_package_id').references(() => clientPackages.id),
    cashSessionId: text('cash_session_id').references(() => cashSessions.id),
    reference: text('reference'),
    notes: text('notes'),
    paidAt: integer('paid_at', { mode: 'timestamp_ms' }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [index('payments_paid_idx').on(t.paidAt)],
)

export const expenseCategories = sqliteTable('expense_categories', {
  id: id(),
  name: text('name').notNull(),
  /** fixed = rent, utilities… / variable = supplies, commissions… */
  kind: text('kind', { enum: ['fixed', 'variable'] }).notNull().default('variable'),
})

export const expenses = sqliteTable(
  'expenses',
  {
    id: id(),
    categoryId: text('category_id')
      .notNull()
      .references(() => expenseCategories.id),
    amountCop: integer('amount_cop').notNull(),
    method: text('method', { enum: paymentMethods }).notNull(),
    description: text('description').notNull(),
    supplier: text('supplier'),
    receiptKey: text('receipt_key'),
    cashSessionId: text('cash_session_id').references(() => cashSessions.id),
    paidAt: integer('paid_at', { mode: 'timestamp_ms' }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [index('expenses_paid_idx').on(t.paidAt)],
)

/** Commission payouts to the team. */
export const payouts = sqliteTable('payouts', {
  id: id(),
  staffId: text('staff_id')
    .notNull()
    .references(() => staff.id),
  periodStart: integer('period_start', { mode: 'timestamp_ms' }).notNull(),
  periodEnd: integer('period_end', { mode: 'timestamp_ms' }).notNull(),
  amountCop: integer('amount_cop').notNull(),
  paidAt: integer('paid_at', { mode: 'timestamp_ms' }),
  notes: text('notes'),
})

/* ─────────────────────────── Inventory ─────────────────────────── */

export const products = sqliteTable('products', {
  id: id(),
  name: text('name').notNull(),
  sku: text('sku'),
  /** Unit used when consuming: ml, unit, box, g… */
  unit: text('unit').notNull().default('unidad'),
  stockQty: integer('stock_qty').notNull().default(0),
  minQty: integer('min_qty').notNull().default(0),
  /** Cost per unit, used to compute the real cost of each service. */
  unitCostCop: integer('unit_cost_cop').notNull().default(0),
  supplier: text('supplier'),
  tracksLots: bool('tracks_lots').notNull().default(false),
  isActive: bool('is_active').notNull().default(true),
  needsReview: bool('needs_review').notNull().default(false),
})

export const productLots = sqliteTable('product_lots', {
  id: id(),
  productId: text('product_id')
    .notNull()
    .references(() => products.id, { onDelete: 'cascade' }),
  lotCode: text('lot_code').notNull(),
  expiresOn: text('expires_on'), // YYYY-MM-DD
  qty: integer('qty').notNull(),
  createdAt: createdAt(),
})

export const stockMovements = sqliteTable(
  'stock_movements',
  {
    id: id(),
    productId: text('product_id')
      .notNull()
      .references(() => products.id),
    lotId: text('lot_id').references(() => productLots.id),
    qtyDelta: integer('qty_delta').notNull(),
    reason: text('reason', {
      enum: ['purchase', 'usage', 'adjustment', 'sale', 'expired'],
    }).notNull(),
    appointmentId: text('appointment_id').references(() => appointments.id),
    notes: text('notes'),
    createdAt: createdAt(),
  },
  (t) => [index('stock_movements_product_idx').on(t.productId, t.createdAt)],
)

/** Supplies consumed by each service → real cost and auto stock discount. */
export const serviceSupplies = sqliteTable(
  'service_supplies',
  {
    serviceId: text('service_id')
      .notNull()
      .references(() => services.id, { onDelete: 'cascade' }),
    productId: text('product_id')
      .notNull()
      .references(() => products.id),
    qty: integer('qty').notNull(),
  },
  (t) => [primaryKey({ columns: [t.serviceId, t.productId] })],
)

/* ─────────────────────────── Academy ─────────────────────────── */

export const courses = sqliteTable('courses', {
  id: id(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  shortDescription: text('short_description').notNull(),
  description: text('description'),
  durationDays: integer('duration_days').notNull(),
  priceCop: integer('price_cop'),
  includesKit: bool('includes_kit').notNull().default(false),
  isPublic: bool('is_public').notNull().default(true),
  imageKey: text('image_key'),
  needsReview: bool('needs_review').notNull().default(false),
})

export const courseEditions = sqliteTable('course_editions', {
  id: id(),
  courseId: text('course_id')
    .notNull()
    .references(() => courses.id),
  startsOn: text('starts_on').notNull(), // YYYY-MM-DD
  seats: integer('seats').notNull().default(4),
  isOpen: bool('is_open').notNull().default(true),
})

export const enrollments = sqliteTable('enrollments', {
  id: id(),
  editionId: text('edition_id')
    .notNull()
    .references(() => courseEditions.id),
  clientId: text('client_id')
    .notNull()
    .references(() => clients.id),
  totalCop: integer('total_cop').notNull(),
  status: text('status', {
    enum: ['interested', 'reserved', 'paid', 'completed', 'cancelled'],
  })
    .notNull()
    .default('interested'),
  certificateIssuedAt: integer('certificate_issued_at', { mode: 'timestamp_ms' }),
  createdAt: createdAt(),
})

/* ─────────────────────────── Reminders ─────────────────────────── */

export const reminders = sqliteTable(
  'reminders',
  {
    id: id(),
    kind: text('kind', {
      enum: ['confirmation', 'day_before', 'touch_up', 'birthday', 'win_back', 'deposit'],
    }).notNull(),
    clientId: text('client_id')
      .notNull()
      .references(() => clients.id),
    appointmentId: text('appointment_id').references(() => appointments.id),
    dueAt: integer('due_at', { mode: 'timestamp_ms' }).notNull(),
    message: text('message').notNull(),
    status: text('status', { enum: ['pending', 'sent', 'skipped'] })
      .notNull()
      .default('pending'),
    sentAt: integer('sent_at', { mode: 'timestamp_ms' }),
    createdAt: createdAt(),
  },
  (t) => [index('reminders_due_idx').on(t.status, t.dueAt)],
)

/* ───────────── Electronic invoicing (DIAN) — ready, not active ───────────── */

export const invoices = sqliteTable('invoices', {
  id: id(),
  prefix: text('prefix').notNull(),
  number: integer('number').notNull(),
  clientId: text('client_id').references(() => clients.id),
  subtotalCop: integer('subtotal_cop').notNull(),
  taxCop: integer('tax_cop').notNull().default(0),
  totalCop: integer('total_cop').notNull(),
  status: text('status', { enum: ['draft', 'issued', 'void'] })
    .notNull()
    .default('draft'),
  /** Unique code DIAN returns when the invoice is accepted. */
  cufe: text('cufe'),
  providerRef: text('provider_ref'),
  issuedAt: integer('issued_at', { mode: 'timestamp_ms' }),
  createdAt: createdAt(),
})

export const invoiceItems = sqliteTable('invoice_items', {
  id: id(),
  invoiceId: text('invoice_id')
    .notNull()
    .references(() => invoices.id, { onDelete: 'cascade' }),
  description: text('description').notNull(),
  qty: integer('qty').notNull().default(1),
  unitPriceCop: integer('unit_price_cop').notNull(),
  taxPct: integer('tax_pct').notNull().default(0),
  paymentId: text('payment_id').references(() => payments.id),
})

/* ─────────────────────────── Analytics ─────────────────────────── */

/** Privacy-friendly page views (no cookies, no IP stored). */
export const pageViews = sqliteTable(
  'page_views',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    path: text('path').notNull(),
    referrer: text('referrer'),
    city: text('city'),
    country: text('country'),
    device: text('device', { enum: ['mobile', 'tablet', 'desktop'] }),
    createdAt: createdAt(),
  },
  (t) => [index('page_views_created_idx').on(t.createdAt)],
)
export * from './auth-schema'
