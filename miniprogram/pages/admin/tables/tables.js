/**
 * pages/admin/tables/tables.js - 桌台后台管理
 * 新增/删除/修改桌台名称、容量
 */
const api = require('../../../utils/api');

Page({
  data: {
    tables: [],
    loading: true,

    showModal: false,
    editMode: false,
    editId: null,
    formName: '',
    formCapacity: 4
  },

  onShow() {
    this.loadTables();
  },

  async loadTables() {
    this.setData({ loading: true });
    try {
      const tables = await api.getTables();
      this.setData({ tables, loading: false });
    } catch (err) {
      this.setData({ loading: false });
    }
  },

  // 打开新增弹窗
  onAdd() {
    this.setData({
      showModal: true,
      editMode: false,
      editId: null,
      formName: '',
      formCapacity: 4
    });
  },

  // 打开编辑弹窗
  onEdit(e) {
    const table = e.currentTarget.dataset.table;
    this.setData({
      showModal: true,
      editMode: true,
      editId: table.id,
      formName: table.name,
      formCapacity: table.capacity
    });
  },

  // 表单输入
  onNameInput(e) { this.setData({ formName: e.detail.value }); },
  onCapacityInput(e) { this.setData({ formCapacity: parseInt(e.detail.value) || 4 }); },

  // 保存
  async onSave() {
    if (!this.data.formName) {
      wx.showToast({ title: '请输入桌台名称', icon: 'none' });
      return;
    }
    wx.showLoading({ title: '保存中...' });
    try {
      if (this.data.editMode) {
        await api.updateTable(this.data.editId, {
          name: this.data.formName,
          capacity: this.data.formCapacity
        });
      } else {
        await api.addTable(this.data.formName, this.data.formCapacity);
      }
      wx.hideLoading();
      this.setData({ showModal: false });
      await this.loadTables();
      wx.showToast({ title: '保存成功', icon: 'success' });
    } catch (err) {
      wx.hideLoading();
    }
  },

  // 删除
  onDelete(e) {
    const id = e.currentTarget.dataset.id;
    wx.showModal({
      title: '确认删除',
      content: '删除后不可恢复，确定删除此桌台？',
      success: async (res) => {
        if (res.confirm) {
          wx.showLoading({ title: '删除中...' });
          try {
            await api.deleteTable(id);
            wx.hideLoading();
            await this.loadTables();
            wx.showToast({ title: '已删除', icon: 'success' });
          } catch (err) {
            wx.hideLoading();
          }
        }
      }
    });
  },

  closeModal() {
    this.setData({ showModal: false });
  }
});
