/**
 * pages/order/order.js - 点菜页面
 * 对标美团收银交互：
 *   - 左侧分类栏，右侧菜品网格
 *   - 点击菜品弹窗增减份数
 *   - 底部常驻已选菜品栏
 *   - 下单后永久保存
 */
const api = require('../../utils/api');

Page({
  data: {
    orderId: null,
    tableId: null,
    tableName: '',
    peopleCount: 1,

    // 分类
    categories: [],
    activeCategory: 0,
    activeCategoryId: null,

    // 菜品列表
    menuItems: [],
    allMenuItems: [],

    // 已选菜品（order_items）
    selectedItems: [],
    selectedCount: 0,
    selectedTotal: 0.00,

    // 菜品弹窗
    showItemModal: false,
    modalItem: null,
    modalQuantity: 1,

    // 订单信息
    orderInfo: null,

    loading: true
  },

  onLoad(options) {
    const { orderId, tableId, tableName, peopleCount } = options;
    this.setData({
      orderId: parseInt(orderId),
      tableId: parseInt(tableId),
      tableName: tableName || '',
      peopleCount: parseInt(peopleCount) || 1
    });

    this.loadData();
  },

  async loadData() {
    this.setData({ loading: true });
    try {
      // 并行加载分类、菜品、订单详情
      const [categories, menuItems, orderDetail] = await Promise.all([
        api.getCategories(),
        api.getMenuItems({ status: 'on' }),
        this.data.orderId ? api.getOrderDetail(this.data.orderId) : Promise.resolve(null)
      ]);

      this.setData({
        categories,
        allMenuItems: menuItems,
        loading: false
      });

      // 默认选中第一个分类
      if (categories.length > 0) {
        this.selectCategory(0);
      }

      // 如果已有订单，加载已选菜品
      if (orderDetail) {
        this.setData({
          orderInfo: orderDetail,
          selectedItems: orderDetail.items || [],
          peopleCount: orderDetail.people_count || 1
        });
        this.calcSelectedTotal();
      }
    } catch (err) {
      console.error('加载数据失败', err);
      this.setData({ loading: false });
    }
  },

  /** 切换分类 */
  selectCategory(index) {
    const category = this.data.categories[index];
    if (!category) return;

    this.setData({ activeCategory: index, activeCategoryId: category.id });

    // 筛选该分类下架菜品
    const filtered = this.data.allMenuItems.filter(m => m.category_id === category.id);
    this.setData({ menuItems: filtered });
  },

  /** 点击菜品 -> 弹出数量选择弹窗 */
  onMenuItemTap(e) {
    const item = e.currentTarget.dataset.item;
    if (!item || item.status === 'off') return;

    // 查一下该菜品在已选中的数量
    const exist = this.data.selectedItems.find(s => s.menu_item_id === item.id);

    this.setData({
      showItemModal: true,
      modalItem: item,
      modalQuantity: exist ? exist.quantity : 1
    });
  },

  /** 弹窗内数量调整 */
  onModalQuantityChange(e) {
    this.setData({ modalQuantity: parseInt(e.detail.value) || 1 });
  },
  onModalQtySubtract() {
    if (this.data.modalQuantity > 1) {
      this.setData({ modalQuantity: this.data.modalQuantity - 1 });
    }
  },
  onModalQtyAdd() {
    this.setData({ modalQuantity: this.data.modalQuantity + 1 });
  },

  /** 确认选择菜品 */
  async onConfirmItem() {
    const item = this.data.modalItem;
    const qty = this.data.modalQuantity;
    if (qty <= 0) return;

    wx.showLoading({ title: '添加中...' });
    try {
      // 提交到服务端
      await api.addOrderItems(this.data.orderId, [
        { menu_item_id: item.id, quantity: qty }
      ]);

      // 重新加载订单详情
      const orderDetail = await api.getOrderDetail(this.data.orderId);
      this.setData({
        orderInfo: orderDetail,
        selectedItems: orderDetail.items || [],
        showItemModal: false
      });
      this.calcSelectedTotal();

      wx.hideLoading();
    } catch (err) {
      wx.hideLoading();
      wx.showToast({ title: err.message || '添加失败', icon: 'none' });
    }
  },

  /** 关闭弹窗 */
  onCloseModal() {
    this.setData({ showItemModal: false });
  },

  /** 修改已选菜品数量 */
  onChangeItemQty(e) {
    const { itemid, delta } = e.currentTarget.dataset;
    const item = this.data.selectedItems.find(s => s.id === itemid);
    if (!item) return;

    const newQty = item.quantity + parseInt(delta);
    this.updateItemQuantity(itemid, newQty);
  },

  /** 更新菜品数量 */
  async updateItemQuantity(itemId, qty) {
    wx.showLoading({ title: '修改中...' });
    try {
      await api.updateOrderItem(this.data.orderId, itemId, { quantity: qty <= 0 ? 0 : qty });

      const orderDetail = await api.getOrderDetail(this.data.orderId);
      this.setData({
        orderInfo: orderDetail,
        selectedItems: orderDetail.items || []
      });
      this.calcSelectedTotal();
      wx.hideLoading();
    } catch (err) {
      wx.hideLoading();
    }
  },

  /** 删除已选菜品 */
  onRemoveItem(e) {
    const itemId = e.currentTarget.dataset.itemid;
    wx.showModal({
      title: '确认',
      content: '确定移除该菜品？',
      success: async (res) => {
        if (res.confirm) {
          wx.showLoading({ title: '移除中...' });
          try {
            await api.deleteOrderItem(this.data.orderId, itemId);
            const orderDetail = await api.getOrderDetail(this.data.orderId);
            this.setData({
              orderInfo: orderDetail,
              selectedItems: orderDetail.items || []
            });
            this.calcSelectedTotal();
            wx.hideLoading();
          } catch (err) {
            wx.hideLoading();
          }
        }
      }
    });
  },

  /** 获取单个菜品已选数量（用于WXML模板） */
  selectedCountByItem(menuItemId) {
    const item = this.data.selectedItems.find(s => s.menu_item_id === menuItemId);
    return item ? item.quantity : 0;
  },

  /** 计算已选总额 */
  calcSelectedTotal() {
    let count = 0;
    let total = 0;
    this.data.selectedItems.forEach(item => {
      if (!item.is_gift) {
        count += item.quantity;
        total += parseFloat(item.subtotal || 0);
      }
    });
    this.setData({
      selectedCount: count,
      selectedTotal: parseFloat(total.toFixed(2))
    });
  },

  /** 确认下单 */
  onPlaceOrder() {
    wx.showToast({ title: '菜品已保存', icon: 'success' });
  },

  /** 跳转到买单页面 */
  onGoCheckout() {
    wx.navigateTo({
      url: `/pages/checkout/checkout?orderId=${this.data.orderId}&tableName=${this.data.tableName}`
    });
  },

  /** 返回首页 */
  onBackHome() {
    wx.switchTab({ url: '/pages/index/index' });
  }
});
