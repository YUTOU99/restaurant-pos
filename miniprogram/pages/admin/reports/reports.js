/**
 * pages/admin/reports/reports.js - 数据报表
 * 每日/每月营收、利润、菜品销量排行榜
 */
const api = require('../../../utils/api');

Page({
  data: {
    activeTab: 'dashboard', // dashboard | daily | monthly | sales
    loading: true,

    dashboard: null,
    dailyReports: [],
    monthlyReports: [],
    salesData: [],
    dailyTotals: null,

    dateRange: {
      start: '',
      end: ''
    },
    year: new Date().getFullYear()
  },

  onShow() {
    this.loadDashboard();
  },

  onTabChange(e) {
    const tab = e.currentTarget.dataset.tab;
    this.setData({ activeTab: tab });
    if (tab === 'daily') this.loadDaily();
    if (tab === 'monthly') this.loadMonthly();
    if (tab === 'sales') this.loadSales();
    if (tab === 'dashboard') this.loadDashboard();
  },

  async loadDashboard() {
    this.setData({ loading: true });
    try {
      const dashboard = await api.getDashboard();
      this.setData({ dashboard, loading: false });
    } catch (err) { this.setData({ loading: false }); }
  },

  async loadDaily() {
    this.setData({ loading: true });
    try {
      const { start, end } = this.data.dateRange;
      const data = await api.getDailyReport({ start_date: start || undefined, end_date: end || undefined });
      this.setData({
        dailyReports: data.list || [],
        dailyTotals: data.totals || null,
        loading: false
      });
    } catch (err) { this.setData({ loading: false }); }
  },

  async loadMonthly() {
    this.setData({ loading: true });
    try {
      const data = await api.getMonthlyReport(this.data.year);
      this.setData({ monthlyReports: data || [], loading: false });
    } catch (err) { this.setData({ loading: false }); }
  },

  async loadSales() {
    this.setData({ loading: true });
    try {
      const data = await api.getSalesRank({ limit: 30 });
      this.setData({ salesData: data || [], loading: false });
    } catch (err) { this.setData({ loading: false }); }
  },

  onDateChange(e) {
    const field = e.currentTarget.dataset.field;
    const range = { ...this.data.dateRange, [field]: e.detail.value };
    this.setData({ dateRange: range });
  },

  onYearChange(e) {
    this.setData({ year: parseInt(e.detail.value) }, () => this.loadMonthly());
  },

  formatDate(dateStr) {
    if (!dateStr) return '';
    return dateStr.substring(0, 10);
  }
});
