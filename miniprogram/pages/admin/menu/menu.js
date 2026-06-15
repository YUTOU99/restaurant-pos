/**
 * pages/admin/menu/menu.js - 菜品管理
 * 新增/下架/删除/修改菜品，上传图片
 */
const api = require('../../../utils/api');

Page({
  data: {
    menuItems: [],
    categories: [],
    loading: true,

    activeTab: 'all',

    showModal: false,
    editMode: false,
    editId: null,
    form: {
      name: '',
      price: '',
      category_id: '',
      image: ''
    }
  },

  onShow() { this.loadData(); },

  async loadData() {
    this.setData({ loading: true });
    try {
      const [menuItems, categories] = await Promise.all([
        api.getMenuItems(),
        api.getCategories()
      ]);
      this.setData({ menuItems, categories, loading: false });
    } catch (err) {
      this.setData({ loading: false });
    }
  },

  // 筛选
  onTabChange(e) {
    const tab = e.currentTarget.dataset.tab;
    this.setData({ activeTab: tab });
  },

  get filteredItems() {
    const { menuItems, activeTab } = this.data;
    if (activeTab === 'all') return menuItems;
    return menuItems.filter(m => m.status === activeTab);
  },

  onAdd() {
    this.setData({
      showModal: true, editMode: false, editId: null,
      form: { name: '', price: '', category_id: '', image: '' }
    });
  },

  onEdit(e) {
    const item = e.currentTarget.dataset.item;
    this.setData({
      showModal: true, editMode: true, editId: item.id,
      form: {
        name: item.name, price: item.price.toString(),
        category_id: item.category_id, image: item.image || ''
      }
    });
  },

  onFormInput(e) {
    const field = e.currentTarget.dataset.field;
    const form = { ...this.data.form, [field]: e.detail.value };
    this.setData({ form });
  },

  // 上传图片
  async onUploadImage() {
    wx.chooseImage({
      count: 1,
      success: async (res) => {
        wx.showLoading({ title: '上传中...' });
        try {
          const result = await api.uploadMenuImage(res.tempFilePaths[0]);
          const form = { ...this.data.form, image: result.url };
          this.setData({ form });
          wx.hideLoading();
          wx.showToast({ title: '图片上传成功', icon: 'success' });
        } catch (err) {
          wx.hideLoading();
          wx.showToast({ title: '上传失败', icon: 'none' });
        }
      }
    });
  },

  async onSave() {
    const { form, editMode, editId } = this.data;
    if (!form.name || !form.price || !form.category_id) {
      wx.showToast({ title: '请填写完整信息', icon: 'none' });
      return;
    }
    wx.showLoading({ title: '保存中...' });
    try {
      const data = {
        name: form.name,
        price: parseFloat(form.price),
        category_id: parseInt(form.category_id),
        image: form.image || undefined
      };
      if (editMode) {
        await api.updateMenuItem(editId, data);
      } else {
        await api.addMenuItem(data);
      }
      wx.hideLoading();
      this.setData({ showModal: false });
      await this.loadData();
      wx.showToast({ title: '保存成功', icon: 'success' });
    } catch (err) { wx.hideLoading(); }
  },

  // 上架/下架切换
  async onToggleStatus(e) {
    const item = e.currentTarget.dataset.item;
    const newStatus = item.status === 'on' ? 'off' : 'on';
    wx.showLoading({ title: '更新中...' });
    try {
      await api.updateMenuItem(item.id, { status: newStatus });
      wx.hideLoading();
      await this.loadData();
    } catch (err) { wx.hideLoading(); }
  },

  onDelete(e) {
    const id = e.currentTarget.dataset.id;
    wx.showModal({
      title: '确认删除',
      content: '菜品删除后不可恢复，确定？',
      success: async (res) => {
        if (res.confirm) {
          wx.showLoading({ title: '删除中...' });
          try {
            await api.deleteMenuItem(id);
            wx.hideLoading();
            await this.loadData();
            wx.showToast({ title: '已删除', icon: 'success' });
          } catch (err) { wx.hideLoading(); }
        }
      }
    });
  },

  closeModal() { this.setData({ showModal: false }); }
});
