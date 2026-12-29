'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import Cookies from 'js-cookie';
import { toast } from 'react-toastify';
import {
  ShoppingBag,
  Package,
  DollarSign,
  RefreshCw,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import api from '@/lib/axios';

export default function CustomerDashboardPage() {
  const [orders, setOrders] = useState<any[]>([]);
  const [totalGears, setTotalGears] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  // ব্যাকএন্ড থেকে আসল অর্ডার এবং মোট গিয়ার ডেটা লোড করা
  const fetchDashboardData = useCallback(async () => {
    try {
      setLoading(true);
      const token = Cookies.get('accessToken');

      if (!token) {
        toast.warning('Please login to view your dashboard');
        setLoading(false);
        return;
      }

      const [ordersRes, gearsRes] = await Promise.allSettled([
        api.get(`/api/orders/my-orders?t=${Date.now()}`, {
          headers: {
            Authorization: `Bearer ${token}`,
            'Cache-Control': 'no-cache, no-store, must-revalidate',
          },
        }),
        api.get(`/api/gear?t=${Date.now()}`),
      ]);

      // Orders extract
      if (ordersRes.status === 'fulfilled') {
        const res = ordersRes.value;
        const raw =
          res.data?.data?.orders ||
          res.data?.data?.rentals ||
          res.data?.data ||
          res.data?.orders ||
          res.data?.rentals ||
          res.data?.result ||
          res.data;

        setOrders(Array.isArray(raw) ? raw : []);
      } else {
        console.error('Orders fetch error:', ordersRes.reason);
        toast.error(ordersRes.reason?.response?.data?.message || 'Failed to load live orders');
      }

      // Total Gears extract
      if (gearsRes.status === 'fulfilled') {
        const gRes = gearsRes.value;
        const rawGears =
          gRes.data?.data?.gears ||
          gRes.data?.data?.items ||
          gRes.data?.data ||
          gRes.data?.gears ||
          gRes.data;

        setTotalGears(Array.isArray(rawGears) ? rawGears.length : 0);
      } else {
        console.error('Gears fetch error:', gearsRes.reason);
      }
    } catch (err: any) {
      console.error('Customer dashboard error:', err);
      toast.error(err.response?.data?.message || 'Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  // ১. Overview Cards Metrics (Real Data Calculation)
  const overviewStats = useMemo(() => {
    let totalSpent = 0;

    orders.forEach((o) => {
      const s = (o.status || 'PLACED').toUpperCase();
      if (s !== 'CANCELLED') {
        totalSpent += Number(o.totalPrice || o.totalCost || o.amount || o.total || 0);
      }
    });

    return {
      totalBookings: orders.length,
      totalGears,
      totalSpent,
    };
  }, [orders, totalGears]);

  // ২. Dynamic Charts Data Generation (মাসিক খরচ ও কাউন্ট)
  const chartData = useMemo(() => {
    const map: Record<string, { month: string; spent: number; orders: number; sortKey: number }> = {};
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    orders.forEach((ord) => {
      const s = (ord.status || 'PLACED').toUpperCase();
      if (s === 'CANCELLED') return;

      const d = new Date(ord.createdAt || ord.startDate || Date.now());
      if (isNaN(d.getTime())) return;

      const m = months[d.getMonth()];
      const year = d.getFullYear();
      const key = `${m} '${String(year).slice(-2)}`;
      const sortKey = year * 100 + d.getMonth();

      if (!map[key]) {
        map[key] = { month: key, spent: 0, orders: 0, sortKey };
      }

      map[key].spent += Number(ord.totalPrice || ord.totalCost || ord.amount || ord.total || 0);
      map[key].orders += 1;
    });

    return Object.values(map).sort((a, b) => a.sortKey - b.sortKey);
  }, [orders]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* 1. Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-200/80 dark:border-gray-700 pb-5">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-zinc-900 dark:text-gray-100 tracking-tight">
            Customer Dashboard
          </h1>
          <p className="text-xs text-zinc-500 dark:text-gray-400 mt-1">
            Real-time rental metrics, expense charts, and booking logs.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <button
            onClick={fetchDashboardData}
            disabled={loading}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white dark:bg-gray-800 border border-zinc-200 dark:border-gray-700 text-xs font-bold text-zinc-700 dark:text-gray-200 hover:bg-zinc-50 dark:hover:bg-gray-700/60 transition cursor-pointer shadow-xs disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Sync Live DB</span>
          </button>

          <Link
            href="/gear"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#2e5328] hover:bg-[#244220] dark:bg-[#3b663b] dark:hover:bg-[#315531] text-white text-xs font-bold transition shadow-xs"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Rent Gear</span>
          </Link>
        </div>
      </div>

      {/* 2. Overview Cards (3 Metrics) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Total Bookings */}
        <div className="bg-white dark:bg-gray-800 border border-zinc-200/80 dark:border-gray-700 p-5 rounded-2xl shadow-xs flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-zinc-500 dark:text-gray-400">Total Bookings</p>
            <h3 className="text-2xl font-black text-zinc-900 dark:text-gray-100">
              {loading ? <span className="inline-block h-6 w-12 bg-zinc-200 dark:bg-gray-700 rounded animate-pulse" /> : overviewStats.totalBookings}
            </h3>
            <span className="text-[10px] text-zinc-400">All-time reservations</span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 flex items-center justify-center">
            <ShoppingBag className="w-6 h-6" />
          </div>
        </div>

        {/* Total Gears */}
        <div className="bg-white dark:bg-gray-800 border border-zinc-200/80 dark:border-gray-700 p-5 rounded-2xl shadow-xs flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-zinc-500 dark:text-gray-400">Total Gears</p>
            <h3 className="text-2xl font-black text-zinc-900 dark:text-gray-100">
              {loading ? <span className="inline-block h-6 w-12 bg-zinc-200 dark:bg-gray-700 rounded animate-pulse" /> : overviewStats.totalGears}
            </h3>
            <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">Available in catalog</span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 flex items-center justify-center">
            <Package className="w-6 h-6" />
          </div>
        </div>

        {/* Total Spent */}
        <div className="bg-white dark:bg-gray-800 border border-zinc-200/80 dark:border-gray-700 p-5 rounded-2xl shadow-xs flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-zinc-500 dark:text-gray-400">Total Spent</p>
            <h3 className="text-2xl font-black text-[#2e5328] dark:text-[#5fa352]">
              {loading ? <span className="inline-block h-6 w-20 bg-zinc-200 dark:bg-gray-700 rounded animate-pulse" /> : `৳ ${overviewStats.totalSpent.toLocaleString()}`}
            </h3>
            <span className="text-[10px] text-zinc-400">Settled invoices</span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-[#2e5328]/10 text-[#2e5328] dark:text-[#5fa352] flex items-center justify-center">
            <DollarSign className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* 3. Recharts Dynamic Visualizations (Area & Bar Charts) */}
      {chartData.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Monthly Expenditure Area Chart */}
          <div className="lg:col-span-7 bg-white dark:bg-gray-800 p-5 rounded-2xl border border-zinc-200/80 dark:border-gray-700 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h4 className="text-sm font-extrabold text-zinc-900 dark:text-gray-100">
                  Rental Expense Velocity
                </h4>
                <p className="text-xs text-zinc-400">Total gear costs per month (৳ BDT)</p>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#2e5328]/10 text-[#2e5328] dark:text-[#5fa352]">
                Dynamic Real Data
              </span>
            </div>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorSpent" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2e5328" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#2e5328" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                  <XAxis dataKey="month" fontSize={11} stroke="#888" tickLine={false} />
                  <YAxis fontSize={11} stroke="#888" tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#1f2937',
                      borderRadius: '0.75rem',
                      border: 'none',
                      color: '#fff',
                      fontSize: '12px',
                    }}
                    formatter={(val: any) => [`৳ ${Number(val).toLocaleString()}`, 'Total Spent']}
                  />
                  <Area type="monotone" dataKey="spent" stroke="#2e5328" strokeWidth={2.5} fill="url(#colorSpent)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Bookings Count Bar Chart */}
          <div className="lg:col-span-5 bg-white dark:bg-gray-800 p-5 rounded-2xl border border-zinc-200/80 dark:border-gray-700 shadow-xs">
            <div className="mb-4">
              <h4 className="text-sm font-extrabold text-zinc-900 dark:text-gray-100">
                Monthly Gear Bookings
              </h4>
              <p className="text-xs text-zinc-400">Number of reservations made</p>
            </div>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                  <XAxis dataKey="month" fontSize={11} stroke="#888" tickLine={false} />
                  <YAxis fontSize={11} stroke="#888" tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#1f2937',
                      borderRadius: '0.75rem',
                      border: 'none',
                      color: '#fff',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="orders" fill="#3b82f6" radius={[4, 4, 0, 0]} name="Orders" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}