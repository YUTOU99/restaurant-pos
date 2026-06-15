/**
 * pages/admin/inventory/inventory.js - 食材出入库管理
 */
const api = require('../../../utils/api');

Page({
  data: {
    ingredients: [],
    loading: true,

    activeTab: 'ingredients', // ingredients | in | out

    // 食材弹窗
    showIngredientModal: false,
    ingForm: { name: '', unit: '斤', stock_quantity: '', unit_price: '' },
    ingEditMode: false,
    ingEditId: null,

    // 入库弹窗
    showInModal: false,
    inForm: { ingredient_id: '', quantity: '', unit_price: '', supplier: '', operator: '', remark: '' },

    // 入库/出库记录
    inRecords: [],
    outRecords: [],
    inPage: 1,
    outPage: 1
  },

  onShow() { this.loadIngredients(); },

  async loadIngredients() {
    this.setData({ loading: true });
    try {
      const ingredients = await api.getIngredients();
      this.setData({ ingredients, loading: false });
    } catch (err) {
      this.setData({ loading: false });
    }
  },

  onTabChange(e) {
    const tab = e.currentTarget.dataset.tab;
    this.setData({ activeTab: tab });
    if (tab === 'in') this.loadInRecords();
    if (tab === 'out') this.loadOutRecords();
  },

  // ========== 食材 CRUD ==========
  onAddIngredient() {
    this.setData({
      showIngredientModal: true, ingEditMode: false, ingEditId: null,
      ingForm: { name: '', unit: '斤', stock_quantity: '', unit_price: '' }
    });
  },
  onEditIngredient(e) {
    const ing = e.currentTarget.dataset.item;
    this.setData({
      showIngredientModal: true, ingEditMode: true, ingEditId: ing.id,
      ingForm: {
        name: ing.name, unit: ing.unit,
        stock_quantity: ing.stock_quantity.toString(),
        unit_price: ing.unit_price.toString()
      }
    });
  },
  onIngFormInput(e) {
    const f = e.currentTarget.dataset.field;
    const form = { ...this.data.ingForm, [f]: e.detail.value };
    this.setData({ ingForm: form });
  },
  async onSaveIngredient() {
    const f = this.data.ingForm;
    if (!f.name) { wx.showToast({ title: '请填写名称', icon: 'none' }); return; }
    wx.showLoading({ title: '保存中...' });
    try {
      const data = {
        name: f.name, unit: f.unit,
        stock_quantity: parseFloat(f.stock_quantity || 0),
        unit_price: parseFloat(f.unit_price || 0)
      };
      if (this.data.ingEditMode) {
        await api.updateIngredient(this.data.ingEditId, data);
      } else {
        await api.addIngredient(data);
      }
      wx.hideLoading();
      this.setData({ showIngredientModal: false });
      await this.loadIngredients();
      wx.showToast({ title: '保存成功', icon: 'success' });
    } catch (err) { wx.hideLoading(); }
  },
  onDeleteIngredient(e) {
    wx.showModal({
      title: '确认删除',
      content: '确定删除此食材？',
      success: async (res) => {
        if (res.confirm) {
          wx.showLoading({ title: '删除中...' });
          try {
            await api.deleteIngredient(e.currentTarget.dataset.id);
            wx.hideLoading();
            await this.loadIngredients();
            wx.showToast({ title: '已删除', icon: 'success' });
          } catch (err) { wx.hideLoading(); }
        }
      }
    });
  },
  closeIngredientModal() { this.setData({ showIngredientModal: false }); },

  // ========== 入库 ==========
  onShowInModal() {
    this.setData({
      showInModal: true,
      inForm: {
        ingredient_id: this.data.ingredients[0]?.id || '',
        quantity: '', unit_price: '', supplier: '', operator: '', remark: ''
      }
    });
  },
  onInFormInput(e) {
    const f = e.currentTarget.dataset.field;
    const form = { ...this.data.inForm, [f]: e.detail.value };
    this.setData({ inForm: form });
  },
  onInIngredientChange(e) {
    const form = { ...this.data.inForm, ingredient_id: e.detail.value };
    this.setData({ inForm: form });
  },
  async onConfirmIn() {
    const f = this.data.inForm;
    if (!f.ingredient_id || !f.quantity) {
      wx.showToast({ title: '请填写完整信息', icon: 'none' }); return;
    }
    wx.showLoading({ title: '入库中...' });
    try {
      await api.inventoryIn({
        ingredient_id: parseInt(f.ingredient_id),
        quantity: parseFloat(f.quantity),
        unit_price: parseFloat(f.unit_price || 0),
        supplier: f.supplier || undefined,
        operator: f.operator || undefined,
        remark: f.remark || undefined
      });
      wx.hideLoading();
      this.setData({ showInModal: false });
      await this.loadIngredients();
      wx.showToast({ title: '入库成功', icon: 'success' });
    } catch (err) { wx.hideLoading(); }
  },
  closeInModal() { this.setData({ showInModal: false }); },

  async loadInRecords() {
    try {
      const data = await api.getInventoryIn({ page: this.data.inPage });
      this.setData({ inRecords: data.list || [] });
    } catch (err) {}
  },
  async loadOutRecords() {
    try {
      const data = await api.getInventoryOut({ page: this.data.outPage });
      this.setData({ outRecords: data.list || [] });
    } catch (err) {}
  }
});
