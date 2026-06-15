/**
 * pages/checkout/checkout.js - 买单页面（独立二级页面）
 * 对标美团收银：
 *   - 单菜品操作：删除、赠送、单品打折
 *   - 整单操作：整单折扣
 *   - 支付渠道：现金、微信、支付宝
 */
const api = require('../../utils/api');

Page({
  data: {
    orderId: null,
    tableName: '',
    order: null,
    items: [],
    payments: [],

    // 整单折扣
    discountPercent: 100, // 百分比 0-100
    showDiscountInput: false,
    discountInput: '',

    // 单品折扣弹窗
    showItemDiscountModal: false,
    discountItem: null,
    itemDiscountInput: '',

    // 支付确认弹窗
    showPayModal: false,
    payMethod: '',
    payAmount: 0,

    loading: true
  },

  onLoad(options) {
    this.setData({
      orderId: parseInt(options.orderId),
      tableName: options.tableName || ''
    });
    this.loadOrderDetail();
  },

  async loadOrderDetail() {
    this.setData({ loading: true });
    try {
      const order = await api.getOrderDetail(this.data.orderId);
      this.setData({
        order,
        items: order.items || [],
        payments: order.payments || [],
        discountPercent: Math.round((order.discount || 1) * 100),
        loading: false
      });
    } catch (err) {
      console.error('加载订单失败', err);
      this.setData({ loading: false });
    }
  },

  /** 刷新页面 */
  refresh() {
    this.loadOrderDetail();
  },

  // ========== 单菜品操作 ==========

  /** 删除菜品 */
  onRemoveItem(e) {
    const itemId = e.currentTarget.dataset.itemid;
    wx.showModal({
      title: '确认',
      content: '确定从订单中移除该菜品？',
      success: async (res) => {
        if (res.confirm) {
          wx.showLoading({ title: '处理中...' });
          try {
            await api.deleteOrderItem(this.data.orderId, itemId);
            await this.loadOrderDetail();
            wx.hideLoading();
            wx.showToast({ title: '已移除', icon: 'success' });
          } catch (err) {
            wx.hideLoading();
          }
        }
      }
    });
  },

  /** 赠送菜品 */
  onGiftItem(e) {
    const itemId = e.currentTarget.dataset.itemid;
    wx.showModal({
      title: '赠送菜品',
      content: '确认将此菜品标记为赠送？（不计入总额）',
      success: async (res) => {
        if (res.confirm) {
          wx.showLoading({ title: '处理中...' });
          try {
            await api.updateOrderItem(this.data.orderId, itemId, { is_gift: 1 });
            await this.loadOrderDetail();
            wx.hideLoading();
            wx.showToast({ title: '已设为赠送', icon: 'success' });
          } catch (err) {
            wx.hideLoading();
          }
        }
      }
    });
  },

  /** 单品打折弹窗 */
  onItemDiscount(e) {
    const item = e.currentTarget.dataset.item;
    this.setData({
      showItemDiscountModal: true,
      discountItem: item,
      itemDiscountInput: Math.round((item.item_discount || 1) * 100).toString()
    });
  },

  /** 单品折扣输入 */
  onItemDiscountInput(e) {
    this.setData({ itemDiscountInput: e.detail.value });
  },

  /** 确认单品折扣 */
  async onConfirmItemDiscount() {
    const pct = parseInt(this.data.itemDiscountInput);
    if (!pct || pct < 1 || pct > 100) {
      wx.showToast({ title: '折扣范围 1-100%', icon: 'none' });
      return;
    }

    wx.showLoading({ title: '设置中...' });
    try {
      await api.updateOrderItem(this.data.orderId, this.data.discountItem.id, {
        item_discount: pct / 100
      });
      await this.loadOrderDetail();
      this.setData({ showItemDiscountModal: false });
      wx.hideLoading();
      wx.showToast({ title: '折扣已设置', icon: 'success' });
    } catch (err) {
      wx.hideLoading();
    }
  },

  // ========== 整单折扣 ==========

  /** 显示整单折扣输入 */
  onShowDiscountInput() {
    this.setData({
      showDiscountInput: true,
      discountInput: this.data.discountPercent.toString()
    });
  },

  onDiscountInput(e) {
    this.setData({ discountInput: e.detail.value });
  },

  /** 确认整单折扣 */
  async onConfirmDiscount() {
    const pct = parseInt(this.data.discountInput);
    if (!pct || pct < 1 || pct > 100) {
      wx.showToast({ title: '折扣范围 1-100%', icon: 'none' });
      return;
    }

    wx.showLoading({ title: '设置中...' });
    try {
      await api.setOrderDiscount(this.data.orderId, pct / 100);
      await this.loadOrderDetail();
      this.setData({ showDiscountInput: false });
      wx.hideLoading();
      wx.showToast({ title: '折扣已设置', icon: 'success' });
    } catch (err) {
      wx.hideLoading();
    }
  },

  // ========== 支付 ==========

  /** 选择支付方式 */
  onSelectPayMethod(e) {
    const method = e.currentTarget.dataset.method;
    this.setData({
      showPayModal: true,
      payMethod: method,
      payAmount: this.data.order.final_amount || this.data.order.total_amount || 0
    });
  },

  /** 确认支付 */
  async onConfirmPay() {
    wx.showLoading({ title: '支付中...' });
    try {
      await api.payOrder(this.data.orderId, this.data.payMethod, this.data.payAmount);
      wx.hideLoading();
      this.setData({ showPayModal: false });
      wx.showModal({
        title: '支付成功',
        content: `支付金额: ¥${this.data.payAmount.toFixed(2)}\n支付方式: ${this.getPayMethodName(this.data.payMethod)}`,
        success: () => {
          wx.navigateBack({ delta: 2 });
        }
      });
    } catch (err) {
      wx.hideLoading();
      wx.showToast({ title: err.message || '支付失败', icon: 'none' });
    }
  },

  /** 关闭各类弹窗 */
  onCloseModal() {
    this.setData({ showDiscountInput: false, showItemDiscountModal: false, showPayModal: false });
  },

  closePayModal() {
    this.setData({ showPayModal: false });
  },

  // ========== 辅助 ==========
  getPayMethodName(method) {
    const map = { cash: '现金', wechat: '微信支付', alipay: '支付宝' };
    return map[method] || method;
  },

  /** 取消订单 */
  onCancelOrder() {
    wx.showModal({
      title: '取消订单',
      content: '确定取消整单？已点菜品将清空，桌台将释放。',
      success: async (res) => {
        if (res.confirm) {
          wx.showLoading({ title: '处理中...' });
          try {
            await api.cancelOrder(this.data.orderId);
            wx.hideLoading();
            wx.showToast({ title: '订单已取消', icon: 'success' });
            wx.navigateBack({ delta: 2 });
          } catch (err) {
            wx.hideLoading();
          }
        }
      }
    });
  }
});
