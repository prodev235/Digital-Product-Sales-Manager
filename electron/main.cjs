const { app, BrowserWindow, ipcMain } = require('electron')
const path = require('path')
const db = require('./database.cjs')

const DEV_URL = 'http://localhost:5173'

// Native date pickers follow the Chromium locale; use dd/mm/yyyy with Western digits
// so dates look the same in both UI languages (the UI language itself is handled in React).
app.commandLine.appendSwitch('lang', 'en-GB')

function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    title: 'Digital Product Sales Manager',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })

  // Keep the fixed window title instead of the HTML <title>
  win.on('page-title-updated', (e) => e.preventDefault())

  if (app.isPackaged) {
    win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
  } else {
    win.loadURL(DEV_URL)
  }
}

// Wrap handlers so errors reach the renderer as a clean { ok, error } object
function handle(channel, fn) {
  ipcMain.handle(channel, async (_event, ...args) => {
    try {
      return { ok: true, data: await fn(...args) }
    } catch (err) {
      // Validation codes (e.g. PRODUCT_NAME_EXISTS) are expected; log full stack only for real errors
      if (/^[A-Z_]+$/.test(err.message)) console.warn(`[ipc:${channel}] ${err.message}`)
      else console.error(`[ipc:${channel}]`, err)
      return { ok: false, error: err.message || 'UNKNOWN_ERROR' }
    }
  })
}

function registerIpc() {
  handle('products:get', () => db.getProducts())
  handle('products:add', (product) => db.addProduct(product))
  handle('products:update', (id, product) => db.updateProduct(id, product))
  handle('products:delete', (id) => db.deleteProduct(id))
  handle('sales:add', (sale) => db.addSale(sale))
  handle('sales:update', (id, sale) => db.updateSale(id, sale))
  handle('sales:get', () => db.getSales())
  handle('sales:delete', (id) => db.deleteSale(id))
  handle('stats:get', () => db.getStats())
  handle('stats:products', () => db.getProductStats())
  handle('campaigns:get', () => db.getCampaigns())
  handle('campaigns:add', (campaign) => db.addCampaign(campaign))
  handle('campaigns:update', (id, campaign) => db.updateCampaign(id, campaign))
  handle('campaigns:delete', (id) => db.deleteCampaign(id))
  handle('settings:getLanguage', () => db.getLanguage())
  handle('settings:setLanguage', (lang) => db.setLanguage(lang))
}

app.whenReady().then(() => {
  const dbPath = db.initDatabase(app.getPath('userData'))
  console.log('SQLite database:', dbPath)
  registerIpc()
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('will-quit', () => db.closeDatabase())
