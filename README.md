# Digital Product Sales Manager

An offline desktop app for tracking one-time sales of digital products: PDFs, templates, courses, Notion workspaces, digital tools, or anything else you sell once and deliver digitally.

Everything runs on your machine. Your products, sales, and customer details live in a local SQLite database. There are no accounts, no cloud sync, and no network calls.

The interface is bilingual. It supports Arabic (right-to-left, the default) and English (left-to-right), and remembers the language you choose.

---

## Features

- **Products management.** Add, edit, search, and delete your own products, each with an optional default price. Digital products have unlimited stock, so there is no quantity to track.
- **Retail and wholesale sales.** Record single sales, or bulk sales with a quantity, entering either a unit price or a total price.
- **Automatic commission and net.** Commission and net amount are calculated as you type and recalculated on every save.
- **Sales management.** View details, edit, or delete any sale. Deleting asks for confirmation.
- **Customer and order tracking.** Each sale can store the customer name, phone, marketplace username, order number, order status, payment status, delivery date, and admin notes.
- **Filtering and search.** Filter sales by product, sale type, order status, payment status, and date range. Search by customer name, phone, or order number.
- **Statistics.** See totals, averages, highest and lowest sale, units sold, and per-product breakdowns.
- **Charts.** Six live charts built from your real data (details below).
- **Marketing planner.** Track campaign ideas and campaigns, linked to products, with status and date filters.
- **Bilingual UI.** Arabic and English, switchable at any time and saved in the database.

## Tech stack

| Layer | Technology |
|---|---|
| UI | React 19 + Vite |
| Desktop shell | Electron |
| Database | SQLite via [better-sqlite3](https://github.com/WiseLibs/better-sqlite3) |
| Charts | [Recharts](https://recharts.org) |
| Styling | Plain CSS (`src/index.css`), no UI framework |
| i18n | A small built-in translation dictionary and React context |

## Requirements

- **Node.js** 20 or newer (developed with Node.js 24)
- **npm** 10 or newer
- Windows, macOS, or Linux

You don't need C++ build tools. `better-sqlite3` ships prebuilt binaries that work with Electron.

## Installation

```bash
git clone https://github.com/<your-username>/digital-product-sales-manager.git
cd digital-product-sales-manager
npm install
```

## Running the app

The app uses two processes: the Vite dev server for the UI, and Electron for the window.

**Option A: one command**

```bash
npm start
```

**Option B: two terminals**

```bash
# Terminal 1 — start the UI dev server
npm run dev

# Terminal 2 — once http://localhost:5173 is up, open the desktop window
npm run electron
```

Other scripts:

```bash
npm run build   # production build of the UI into dist/
npm run lint    # ESLint
```

## Project structure

```
├── electron/
│   ├── main.cjs          # Electron main process: window + IPC handlers
│   ├── preload.cjs       # Exposes a minimal, safe API (window.api) to the UI
│   └── database.cjs      # SQLite schema, migrations, validation and queries
├── src/
│   ├── App.jsx           # App shell and tab navigation
│   ├── components/
│   │   ├── AddSaleForm.jsx          # Add / edit sale (retail & wholesale)
│   │   ├── SalesList.jsx            # Sales table, filters, details, edit, delete
│   │   ├── StatsPanel.jsx           # Overall statistics
│   │   ├── ProductStats.jsx         # Per-product statistics
│   │   ├── ChartsPanel.jsx          # Charts
│   │   ├── ProductsManagement.jsx   # Products list, search, edit, delete
│   │   ├── ProductForm.jsx          # Add / edit product
│   │   ├── MarketingManagement.jsx  # Campaign list and filters
│   │   ├── MarketingForm.jsx        # Add / edit campaign
│   │   ├── LanguageSwitcher.jsx     # Arabic / English toggle
│   │   └── Modal.jsx                # Modal and confirmation dialog
│   ├── i18n/
│   │   ├── translations.js          # All UI strings (ar / en)
│   │   └── LanguageContext.jsx      # Language state, RTL/LTR, formatting
│   ├── index.css
│   └── main.jsx
├── index.html
├── vite.config.js
└── package.json
```

## Database

The database is a single SQLite file, `sales.db`, created on first launch in the operating system's per-user app data folder. It is **not** created inside the project folder.

| OS | Location |
|---|---|
| Windows | `%APPDATA%\Digital Product Sales Manager\sales.db` |
| macOS | `~/Library/Application Support/Digital Product Sales Manager/sales.db` |
| Linux | `~/.config/Digital Product Sales Manager/sales.db` |

To back up your data, copy this file while the app is closed.

### Tables

**`products`**: `id`, `name` (unique), `default_price`, `stock_type` (always `unlimited`), `created_at`

**`sales`**: `id`, `product_id`, `sale_type` (`retail` | `wholesale`), `quantity`, `unit_price`, `sale_price` (total), `commission`, `net_amount`, `sale_date`, `delivery_date`, `customer_name`, `customer_phone`, `haraj_username`, `haraj_order_number`, `order_status`, `payment_status`, `note`, `created_at`

**`marketing_campaigns`**: `id`, `title`, `product_id` (optional), `campaign_type`, `start_date`, `end_date`, `status`, `notes`, `created_at`

**`settings`**: key/value pairs, such as the selected UI language.

Schema changes are applied on startup with non-destructive migrations: missing columns are added with `ALTER TABLE`, and existing data is never dropped.

## Security and privacy

- **Local only.** The app makes no network requests and has no telemetry, accounts, or cloud sync.
- **Isolated renderer.** The UI runs with `contextIsolation: true`, `nodeIntegration: false`, and `sandbox: true`. It can't reach Node.js or the file system directly. It can only call the small set of functions exposed in `electron/preload.cjs`.
- **Validation in the main process.** Every write is re-validated in `electron/database.cjs`: IDs, prices, quantities, dates, and allowed status values. Commission and net amounts are always recalculated by the main process and never trusted from the UI.
- **Parameterized SQL.** All queries use prepared statements with bound parameters.
- **Your data stays out of git.** `.gitignore` excludes all SQLite files (`*.db`, `*.sqlite*`, journals and WAL files), `.env` files, logs, and build output. The database is stored outside the project folder anyway.
- **No secrets required.** The app needs no API keys. `.env.example` exists only as a template; never commit a real `.env`.

## Adding products

The app starts with an **empty** product list.

1. Open the **Products Management** tab.
2. Enter a product name, which must be unique. A default price is optional and can be `0`.
3. Click **Add Product**.

You can edit a product's name or default price at any time. You can delete a product only if it has **no recorded sales**; otherwise the app explains why and keeps it, so your sales history is never orphaned. Campaigns linked to a deleted product are kept and simply unlinked.

When you pick a product in the sale form, its default price is filled in automatically.

## Retail and wholesale sales

The commission rate is **1% of the total sale price** (`COMMISSION_RATE` in `electron/database.cjs`). Net amount = total − commission. No VAT or payment-processing fees are applied.

**Retail**: one unit. Enter the total price of the sale.

| Total | Commission | Net |
|---|---|---|
| 1,000.00 | 10.00 | 990.00 |

**Wholesale**: enter a quantity (a whole number greater than 0), then either:

- a **unit price**, and the total is calculated, or
- a **total price**, and the unit price is calculated.

| Quantity | Unit price | Total | Commission | Net |
|---|---|---|---|---|
| 3 | 500.00 (entered) | 1,500.00 | 15.00 | 1,485.00 |
| 3 | 466.67 (calculated) | 1,400.00 (entered) | 14.00 | 1,386.00 |

Sales can be edited later. Commission and net are always recalculated and can't be entered by hand.

## Charts

The **Charts** tab is computed from the sales stored in SQLite and refreshes as soon as a sale is added, edited, or deleted:

1. Number of sales per product
2. Revenue per product
3. Revenue share between products
4. Number of sales over time
5. Revenue over time (days without sales are shown as zero)
6. Retail vs. wholesale (count and revenue)

## Marketing

The **Marketing** tab is a lightweight planner for ideas and campaigns. Each entry has:

- a title
- an optional linked product
- a type: marketplace ad, post, special offer, customer follow-up, idea, or other
- start and end dates
- a status: idea, in progress, completed, paused, or cancelled
- notes

For campaigns linked to a product, the app shows **linked sales**: the number of sales of that product within the campaign's date range. You can filter campaigns by product, status, and date range.

## Contributing

Contributions are welcome.

1. Fork the repository and create a feature branch.
2. Run `npm install`, then `npm start`.
3. Keep the renderer free of Node.js access. Add new database operations to `electron/database.cjs`, then expose them through an IPC handler in `main.cjs` and `preload.cjs`.
4. Add every new UI string in **both** languages in `src/i18n/translations.js`.
5. Run `npm run lint` before opening a pull request.
6. **Never commit real data.** Don't commit database files, `.env` files, or screenshots that contain customer information.

Bug reports and feature ideas can be filed as GitHub issues.

## License

[MIT](LICENSE)
