/**
 * pages/index/index.js - 首页桌台总览
 * 对标美团收银：网格展示桌台，颜色区分空闲/占用，点击开台
 */
const api = require('../../utils/api');

Page({
  data: {
    tables: [],       // 桌台列表
    loading: true,
    
    // 开台弹窗
    showSeatModal: false,
    seatTable: null,
    peopleCount: 1,
    
    // 桌台详情弹窗
    showDetailModal: false,
    detailOrder: null,
    detailTable: null,
    
    // 统计
    stats: { free: 0, occupied: 0, total: 0 }
  },

  onShow() {
    this.loadTables();
  },

  /** 加载桌台列表 */
  async loadTables() {
    this.setData({ loading: true });
    try {
      const tables = await api.getTables();
      this.calculateStats(tables);
      this.setData({ tables, loading: false });
    } catch (err) {
      console.error('加载桌台失败', err);
      this.setData({ loading: false });
    }
  },

  /** 计算桌台统计 */
  calculateStats(tables) {
    const stats = { free: 0, occupied: 0, total: tables.length };
    tables.forEach(t => {
      if (t.status === 'free') stats.free++;
      else if (t.status === 'occupied') stats.occupied++;
    });
    this.setData({ stats });
  },

  /** 点击空闲桌台 -> 开台弹窗 */
  onTableTap(e) {
    const table = e.currentTarget.dataset.table;
    if (!table) return;

    if (table.status === 'free') {
      // 空闲桌台：弹窗填人数 -> 开台 -> 跳转点菜
      this.setData({
        showSeatModal: true,
        seatTable: table,
        peopleCount: 1
      });
    } else if (table.status === 'occupied') {
      // 占用桌台：查看详情
      this.viewOrderDetail(table);
    }
  },

  /** 查看占用桌台的订单详情 */
  async viewOrderDetail(table) {
    wx.showLoading({ title: '加载中...' });
    try {
      const order = await api.getOrderDetail(table.current_order_id);
      wx.hideLoading();
      
      // 存储到全局
      const app = getApp();
      app.globalData.currentTable = { id: table.id, name: table.name };
      app.globalData.currentOrder = order;

      // 跳转到点菜页面（传入订单ID）
      wx.navigateTo({
        url: `/pages/order/order?orderId=${order.id}&tableId=${table.id}&tableName=${table.name}`
      });
    } catch (err) {
      wx.hideLoading();
      wx.showToast({ title: '加载订单失败', icon: 'none' });
    }
  },

  // ========== 开台弹窗操作 ==========

  /** 修改人数 */
  onPeopleChange(e) {
    this.setData({ peopleCount: e.detail.value || 1 });
  },

  /** 人数增减 */
  onPeopleSubtract() {
    if (this.data.peopleCount > 1) {
      this.setData({ peopleCount: this.data.peopleCount - 1 });
    }
  },
  onPeopleAdd() {
    if (this.data.peopleCount < 20) {
      this.setData({ peopleCount: this.data.peopleCount + 1 });
    }
  },

  /** 确认开台 */
  async onConfirmSeat() {
    const table = this.data.seatTable;
    if (!table) return;

    wx.showLoading({ title: '开台中...' });
    try {
      const result = await api.createOrder(table.id, this.data.peopleCount || 1);
      wx.hideLoading();

      this.setData({ showSeatModal: false });

      // 跳转点菜页面
      wx.navigateTo({
        url: `/pages/order/order?orderId=${result.id}&tableId=${table.id}&tableName=${table.name}&peopleCount=${this.data.peopleCount}`
      });
    } catch (err) {
      wx.hideLoading();
      wx.showToast({ title: err.message || '开台失败', icon: 'none' });
    }
  },

  /** 关闭弹窗 */
  onCloseModal() {
    this.setData({ showSeatModal: false, showDetailModal: false });
  },

  /** 下拉刷新 */
  onPullDownRefresh() {
    this.loadTables().then(() => {
      wx.stopPullDownRefresh();
    });
  }
});
