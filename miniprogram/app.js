// app.js - 小程序入口
App({
  globalData: {
    // API 基础地址（部署时修改）
    baseUrl: 'http://127.0.0.1:3000/api',
    
    // 当前选中的桌台信息
    currentTable: null,
    
    // 当前订单
    currentOrder: null,
    
    // 已选菜品缓存（用于点菜页）
    selectedItems: []
  },

  onLaunch() {
    console.log('餐饮收银系统启动');
    wx.setNavigationBarColor({
      frontColor: '#ffffff',
      backgroundColor: '#1a1a2e'
    });
  },

  /**
   * 请求封装 - 统一网络请求
   */
  request(url, method = 'GET', data = {}) {
    return new Promise((resolve, reject) => {
      wx.request({
        url: this.globalData.baseUrl + url,
        method,
        data,
        header: { 'Content-Type': 'application/json' },
        success(res) {
          if (res.data.code === 0) {
            resolve(res.data.data);
          } else {
            wx.showToast({ title: res.data.message || '请求失败', icon: 'none' });
            reject(res.data);
          }
        },
        fail(err) {
          wx.showToast({ title: '网络请求失败', icon: 'none' });
          reject(err);
        }
      });
    });
  },

  /**
   * 格式化金额
   */
  formatPrice(price) {
    return parseFloat(price || 0).toFixed(2);
  }
});
