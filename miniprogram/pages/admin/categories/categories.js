/**
 * pages/admin/categories/categories.js - 菜品分类管理
 */
const api = require('../../../utils/api');

Page({
  data: {
    categories: [],
    loading: true,

    showModal: false,
    editMode: false,
    editId: null,
    formName: ''
  },

  onShow() { this.loadCategories(); },

  async loadCategories() {
    this.setData({ loading: true });
    try {
      const cats = await api.getCategories();
      this.setData({ categories: cats, loading: false });
    } catch (err) {
      this.setData({ loading: false });
    }
  },

  onAdd() {
    this.setData({ showModal: true, editMode: false, editId: null, formName: '' });
  },
  onEdit(e) {
    const cat = e.currentTarget.dataset.cat;
    this.setData({ showModal: true, editMode: true, editId: cat.id, formName: cat.name });
  },

  onNameInput(e) { this.setData({ formName: e.detail.value }); },

  async onSave() {
    if (!this.data.formName) { wx.showToast({ title: '请输入分类名称', icon: 'none' }); return; }
    wx.showLoading({ title: '保存中...' });
    try {
      if (this.data.editMode) {
        await api.updateCategory(this.data.editId, { name: this.data.formName });
      } else {
        await api.addCategory(this.data.formName);
      }
      wx.hideLoading();
      this.setData({ showModal: false });
      await this.loadCategories();
      wx.showToast({ title: '保存成功', icon: 'success' });
    } catch (err) { wx.hideLoading(); }
  },

  onDelete(e) {
    const id = e.currentTarget.dataset.id;
    wx.showModal({
      title: '确认删除',
      content: '删除后该分类下的菜品也将被删除，确定？',
      success: async (res) => {
        if (res.confirm) {
          wx.showLoading({ title: '删除中...' });
          try {
            await api.deleteCategory(id);
            wx.hideLoading();
            await this.loadCategories();
            wx.showToast({ title: '已删除', icon: 'success' });
          } catch (err) { wx.hideLoading(); }
        }
      }
    });
  },

  closeModal() { this.setData({ showModal: false }); }
});
