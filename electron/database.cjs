const path = require('path')
const Database = require('better-sqlite3')

const COMMISSION_RATE = 0.01 // Marketplace (Haraj) commission: 1%
const DB_FILENAME = 'sales.db'
const SUPPORTED_LANGUAGES = ['ar', 'en']
const SALE_TYPES = ['retail', 'wholesale']
const PRICE_MODES = ['unit', 'total']
const ORDER_STATUSES = ['new', 'pending_payment', 'paid', 'delivered', 'cancelled']
const PAYMENT_STATUSES = ['unpaid', 'paid', 'refunded']
const CAMPAIGN_TYPES = ['haraj_ad', 'post', 'special_offer', 'customer_followup', 'idea', 'other']
const CAMPAIGN_STATUSES = ['idea', 'in_progress', 'completed', 'paused', 'cancelled']

let db = null

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100
const now = () => new Date().toISOString()
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

function fail(code) {
  throw new Error(code)
}

function optText(v) {
  if (v === undefined || v === null) return null
  const s = String(v).trim()
  return s === '' ? null : s
}

function optDate(v, code = 'INVALID_DATE') {
  const s = optText(v)
  if (s === null) return null
  if (!DATE_RE.test(s)) fail(code)
  return s
}

function validId(v, code) {
  const id = Number(v)
  if (!Number.isInteger(id) || id <= 0) fail(code)
  return id
}

function addColumnIfMissing(table, column, definition) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all()
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`)
  }
}

function initDatabase(userDataDir) {
  const dbPath = path.join(userDataDir, DB_FILENAME)
  db = new Database(dbPath)
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')

  db.exec(`
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      default_price REAL NOT NULL DEFAULT 0,
      stock_type TEXT DEFAULT 'unlimited',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sales (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL,
      sale_price REAL NOT NULL,
      commission REAL NOT NULL,
      net_amount REAL NOT NULL,
      sale_date TEXT NOT NULL,
      note TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (product_id) REFERENCES products(id)
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS marketing_campaigns (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      product_id INTEGER,
      campaign_type TEXT NOT NULL,
      start_date TEXT,
      end_date TEXT,
      status TEXT NOT NULL DEFAULT 'idea',
      notes TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
    );
  `)

  // Migrations for databases created by earlier versions (no data is dropped)
  addColumnIfMissing('products', 'stock_type', "TEXT DEFAULT 'unlimited'")
  addColumnIfMissing('sales', 'sale_type', "TEXT NOT NULL DEFAULT 'retail'")
  addColumnIfMissing('sales', 'quantity', 'INTEGER NOT NULL DEFAULT 1')
  addColumnIfMissing('sales', 'unit_price', 'REAL')
  addColumnIfMissing('sales', 'delivery_date', 'TEXT')
  addColumnIfMissing('sales', 'customer_name', 'TEXT')
  addColumnIfMissing('sales', 'customer_phone', 'TEXT')
  addColumnIfMissing('sales', 'haraj_username', 'TEXT')
  addColumnIfMissing('sales', 'haraj_order_number', 'TEXT')
  addColumnIfMissing('sales', 'order_status', "TEXT NOT NULL DEFAULT 'new'")
  addColumnIfMissing('sales', 'payment_status', "TEXT NOT NULL DEFAULT 'unpaid'")
  db.exec("UPDATE products SET stock_type = 'unlimited' WHERE stock_type IS NULL")
  db.exec('UPDATE sales SET unit_price = sale_price / quantity WHERE unit_price IS NULL')

  // No default products: the app starts empty and users add their own products.

  return dbPath
}

/* ---------------- Products ---------------- */

function getProducts() {
  return db
    .prepare(
      `SELECT p.id, p.name, p.default_price, p.stock_type, p.created_at,
              (SELECT COUNT(*) FROM sales s WHERE s.product_id = p.id) AS sales_count
       FROM products p ORDER BY p.id`
    )
    .all()
}

function validateProduct(input, excludeId = 0) {
  const name = optText(input?.name)
  if (!name) fail('PRODUCT_NAME_REQUIRED')
  const priceRaw = input?.default_price
  const price = priceRaw === '' || priceRaw === null || priceRaw === undefined ? 0 : Number(priceRaw)
  if (!Number.isFinite(price) || price < 0) fail('INVALID_DEFAULT_PRICE')
  const dup = db
    .prepare('SELECT id FROM products WHERE lower(name) = lower(?) AND id != ?')
    .get(name, excludeId)
  if (dup) fail('PRODUCT_NAME_EXISTS')
  return { name, price: round2(price) }
}

function addProduct(input) {
  const { name, price } = validateProduct(input)
  const info = db
    .prepare(
      "INSERT INTO products (name, default_price, stock_type, created_at) VALUES (?, ?, 'unlimited', ?)"
    )
    .run(name, price, now())
  return db.prepare('SELECT * FROM products WHERE id = ?').get(info.lastInsertRowid)
}

function updateProduct(id, input) {
  const productId = validId(id, 'INVALID_PRODUCT')
  if (!db.prepare('SELECT id FROM products WHERE id = ?').get(productId)) fail('NOT_FOUND')
  const { name, price } = validateProduct(input, productId)
  db.prepare('UPDATE products SET name = ?, default_price = ? WHERE id = ?').run(name, price, productId)
  return db.prepare('SELECT * FROM products WHERE id = ?').get(productId)
}

function deleteProduct(id) {
  const productId = validId(id, 'INVALID_PRODUCT')
  const { c } = db.prepare('SELECT COUNT(*) AS c FROM sales WHERE product_id = ?').get(productId)
  if (c > 0) fail('PRODUCT_HAS_SALES')
  // Linked campaigns keep existing; their product link is cleared (ON DELETE SET NULL)
  return db.prepare('DELETE FROM products WHERE id = ?').run(productId).changes > 0
}

/* ---------------- Sales ---------------- */

function normalizeSale(input) {
  const productId = validId(input?.product_id, 'INVALID_PRODUCT')
  if (!db.prepare('SELECT id FROM products WHERE id = ?').get(productId)) fail('INVALID_PRODUCT')

  const saleType = input?.sale_type ?? 'retail'
  if (!SALE_TYPES.includes(saleType)) fail('INVALID_SALE_TYPE')

  let quantity = 1
  let total
  let unit
  if (saleType === 'retail') {
    total = Number(input?.sale_price)
    if (!Number.isFinite(total) || total <= 0) fail('INVALID_PRICE')
    total = round2(total)
    unit = total
  } else {
    quantity = Number(input?.quantity)
    if (!Number.isInteger(quantity) || quantity <= 0) fail('INVALID_QUANTITY')
    const mode = input?.price_mode ?? 'total'
    if (!PRICE_MODES.includes(mode)) fail('INVALID_PRICE')
    if (mode === 'unit') {
      unit = Number(input?.unit_price)
      if (!Number.isFinite(unit) || unit <= 0) fail('INVALID_PRICE')
      unit = round2(unit)
      total = round2(unit * quantity)
    } else {
      total = Number(input?.sale_price)
      if (!Number.isFinite(total) || total <= 0) fail('INVALID_PRICE')
      total = round2(total)
      unit = round2(total / quantity)
    }
  }

  const commission = round2(total * COMMISSION_RATE)
  const net = round2(total - commission)

  const saleDate = String(input?.sale_date ?? '').trim()
  if (!DATE_RE.test(saleDate)) fail('INVALID_DATE')

  const orderStatus = input?.order_status || 'new'
  if (!ORDER_STATUSES.includes(orderStatus)) fail('INVALID_STATUS')
  const paymentStatus = input?.payment_status || 'unpaid'
  if (!PAYMENT_STATUSES.includes(paymentStatus)) fail('INVALID_STATUS')

  return {
    product_id: productId,
    sale_type: saleType,
    quantity,
    unit_price: unit,
    sale_price: total,
    commission,
    net_amount: net,
    sale_date: saleDate,
    delivery_date: optDate(input?.delivery_date),
    customer_name: optText(input?.customer_name),
    customer_phone: optText(input?.customer_phone),
    haraj_username: optText(input?.haraj_username),
    haraj_order_number: optText(input?.haraj_order_number),
    order_status: orderStatus,
    payment_status: paymentStatus,
    note: optText(input?.note),
  }
}

const SALE_FIELDS = [
  'product_id',
  'sale_type',
  'quantity',
  'unit_price',
  'sale_price',
  'commission',
  'net_amount',
  'sale_date',
  'delivery_date',
  'customer_name',
  'customer_phone',
  'haraj_username',
  'haraj_order_number',
  'order_status',
  'payment_status',
  'note',
]

const SALE_SELECT = `
  SELECT s.*, p.name AS product_name
  FROM sales s JOIN products p ON p.id = s.product_id`

function getSaleById(id) {
  return db.prepare(`${SALE_SELECT} WHERE s.id = ?`).get(id)
}

function addSale(input) {
  const sale = normalizeSale(input)
  const cols = [...SALE_FIELDS, 'created_at']
  const info = db
    .prepare(`INSERT INTO sales (${cols.join(', ')}) VALUES (${cols.map((c) => '@' + c).join(', ')})`)
    .run({ ...sale, created_at: now() })
  return getSaleById(info.lastInsertRowid)
}

function updateSale(id, input) {
  const saleId = validId(id, 'INVALID_ID')
  if (!db.prepare('SELECT id FROM sales WHERE id = ?').get(saleId)) fail('NOT_FOUND')
  const sale = normalizeSale(input)
  db.prepare(`UPDATE sales SET ${SALE_FIELDS.map((c) => `${c} = @${c}`).join(', ')} WHERE id = @id`).run({
    ...sale,
    id: saleId,
  })
  return getSaleById(saleId)
}

function getSales() {
  return db.prepare(`${SALE_SELECT} ORDER BY s.sale_date DESC, s.id DESC`).all()
}

function deleteSale(id) {
  const saleId = validId(id, 'INVALID_ID')
  return db.prepare('DELETE FROM sales WHERE id = ?').run(saleId).changes > 0
}

/* ---------------- Statistics ---------------- */

function getStats() {
  const row = db
    .prepare(
      `SELECT COUNT(*) AS total_sales,
              COALESCE(SUM(quantity), 0) AS total_units,
              COALESCE(SUM(sale_price), 0) AS total_revenue,
              COALESCE(SUM(commission), 0) AS total_commission,
              COALESCE(SUM(net_amount), 0) AS total_net,
              COALESCE(AVG(sale_price), 0) AS average_price,
              MAX(sale_price) AS max_price,
              MIN(sale_price) AS min_price
       FROM sales`
    )
    .get()
  return {
    ...row,
    total_revenue: round2(row.total_revenue),
    total_commission: round2(row.total_commission),
    total_net: round2(row.total_net),
    average_price: round2(row.average_price),
  }
}

function getProductStats() {
  return db
    .prepare(
      `SELECT p.id AS product_id, p.name AS product_name,
              COUNT(s.id) AS total_sales,
              COALESCE(SUM(s.quantity), 0) AS total_units,
              COALESCE(SUM(s.sale_price), 0) AS total_revenue,
              COALESCE(SUM(s.commission), 0) AS total_commission,
              COALESCE(SUM(s.net_amount), 0) AS total_net,
              COALESCE(AVG(s.sale_price), 0) AS average_price
       FROM products p LEFT JOIN sales s ON s.product_id = p.id
       GROUP BY p.id ORDER BY p.id`
    )
    .all()
    .map((r) => ({
      ...r,
      total_revenue: round2(r.total_revenue),
      total_commission: round2(r.total_commission),
      total_net: round2(r.total_net),
      average_price: round2(r.average_price),
    }))
}

/* ---------------- Marketing ---------------- */

function normalizeCampaign(input) {
  const title = optText(input?.title)
  if (!title) fail('TITLE_REQUIRED')
  let productId = null
  if (input?.product_id !== null && input?.product_id !== undefined && input?.product_id !== '') {
    productId = validId(input.product_id, 'INVALID_PRODUCT')
    if (!db.prepare('SELECT id FROM products WHERE id = ?').get(productId)) fail('INVALID_PRODUCT')
  }
  const type = input?.campaign_type
  if (!CAMPAIGN_TYPES.includes(type)) fail('INVALID_CAMPAIGN_TYPE')
  const status = input?.status || 'idea'
  if (!CAMPAIGN_STATUSES.includes(status)) fail('INVALID_STATUS')
  const start = optDate(input?.start_date)
  const end = optDate(input?.end_date)
  if (start && end && end < start) fail('INVALID_DATE_RANGE')
  return {
    title,
    product_id: productId,
    campaign_type: type,
    start_date: start,
    end_date: end,
    status,
    notes: optText(input?.notes),
  }
}

// Linked sales = sales of the linked product within the campaign date range
const CAMPAIGN_SELECT = `
  SELECT c.*, p.name AS product_name,
    CASE WHEN c.product_id IS NULL THEN NULL ELSE (
      SELECT COUNT(*) FROM sales s
      WHERE s.product_id = c.product_id
        AND (c.start_date IS NULL OR s.sale_date >= c.start_date)
        AND (c.end_date IS NULL OR s.sale_date <= c.end_date)
    ) END AS linked_sales_count
  FROM marketing_campaigns c LEFT JOIN products p ON p.id = c.product_id`

function getCampaigns() {
  return db
    .prepare(`${CAMPAIGN_SELECT} ORDER BY COALESCE(c.start_date, substr(c.created_at, 1, 10)) DESC, c.id DESC`)
    .all()
}

function addCampaign(input) {
  const c = normalizeCampaign(input)
  const info = db
    .prepare(
      `INSERT INTO marketing_campaigns (title, product_id, campaign_type, start_date, end_date, status, notes, created_at)
       VALUES (@title, @product_id, @campaign_type, @start_date, @end_date, @status, @notes, @created_at)`
    )
    .run({ ...c, created_at: now() })
  return db.prepare(`${CAMPAIGN_SELECT} WHERE c.id = ?`).get(info.lastInsertRowid)
}

function updateCampaign(id, input) {
  const campaignId = validId(id, 'INVALID_ID')
  if (!db.prepare('SELECT id FROM marketing_campaigns WHERE id = ?').get(campaignId)) fail('NOT_FOUND')
  const c = normalizeCampaign(input)
  db.prepare(
    `UPDATE marketing_campaigns SET title = @title, product_id = @product_id, campaign_type = @campaign_type,
       start_date = @start_date, end_date = @end_date, status = @status, notes = @notes WHERE id = @id`
  ).run({ ...c, id: campaignId })
  return db.prepare(`${CAMPAIGN_SELECT} WHERE c.id = ?`).get(campaignId)
}

function deleteCampaign(id) {
  const campaignId = validId(id, 'INVALID_ID')
  return db.prepare('DELETE FROM marketing_campaigns WHERE id = ?').run(campaignId).changes > 0
}

/* ---------------- Settings ---------------- */

function getLanguage() {
  const row = db.prepare("SELECT value FROM settings WHERE key = 'language'").get()
  return row && SUPPORTED_LANGUAGES.includes(row.value) ? row.value : 'ar'
}

function setLanguage(lang) {
  if (!SUPPORTED_LANGUAGES.includes(lang)) fail('INVALID_LANGUAGE')
  db.prepare(
    "INSERT INTO settings (key, value) VALUES ('language', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
  ).run(lang)
  return lang
}

function closeDatabase() {
  if (db) db.close()
  db = null
}

module.exports = {
  initDatabase,
  closeDatabase,
  getProducts,
  addProduct,
  updateProduct,
  deleteProduct,
  addSale,
  updateSale,
  getSales,
  deleteSale,
  getStats,
  getProductStats,
  getCampaigns,
  addCampaign,
  updateCampaign,
  deleteCampaign,
  getLanguage,
  setLanguage,
}
