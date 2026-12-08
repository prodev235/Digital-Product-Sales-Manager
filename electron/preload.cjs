const { contextBridge, ipcRenderer } = require('electron')

async function invoke(channel, ...args) {
  const res = await ipcRenderer.invoke(channel, ...args)
  if (!res.ok) throw new Error(res.error)
  return res.data
}

contextBridge.exposeInMainWorld('api', {
  getProducts: () => invoke('products:get'),
  addProduct: (product) => invoke('products:add', product),
  updateProduct: (id, product) => invoke('products:update', id, product),
  deleteProduct: (id) => invoke('products:delete', id),

  addSale: (sale) => invoke('sales:add', sale),
  updateSale: (id, sale) => invoke('sales:update', id, sale),
  getSales: () => invoke('sales:get'),
  deleteSale: (id) => invoke('sales:delete', id),

  getStats: () => invoke('stats:get'),
  getProductStats: () => invoke('stats:products'),

  getCampaigns: () => invoke('campaigns:get'),
  addCampaign: (campaign) => invoke('campaigns:add', campaign),
  updateCampaign: (id, campaign) => invoke('campaigns:update', id, campaign),
  deleteCampaign: (id) => invoke('campaigns:delete', id),

  getLanguage: () => invoke('settings:getLanguage'),
  setLanguage: (lang) => invoke('settings:setLanguage', lang),
})
