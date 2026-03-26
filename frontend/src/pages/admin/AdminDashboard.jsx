import { useState } from 'react';
import { useGetDashboardStatsQuery, useGetDashboardChartsQuery, 
         useGetRecentActivityQuery, useGetTopRestaurantsQuery,
         useGetTopRidersQuery, useGetOrderDistributionQuery,
         useGetSystemHealthQuery } from '../../api/adminApi';
import Loader from '../../components/ui/Loader';
import { FiUsers, FiShoppingBag, FiTruck, FiList, FiDollarSign, 
         FiTrendingUp, FiTrendingDown, FiCheckCircle, FiAlertCircle,
         FiClock, FiStar, FiActivity, FiPackage, FiUser, FiPercent } from 'react-icons/fi';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
         PieChart, Pie, Cell, BarChart, Bar } from 'recharts';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';

const StatCard = ({ title, value, subtitle, icon: Icon, trend, color = 'primary', onClick }) => (
    <motion.div
        whileHover={{ y: -2 }}
        onClick={onClick}
        className={`bg-white rounded-2xl !border !border-gray-100 !p-5 shadow-sm hover:shadow-md transition-all ${onClick ? 'cursor-pointer' : ''}`}
    >
        <div className="flex items-start justify-between !mb-3">
            <div className={`!w-10 !h-10 rounded-xl bg-${color}/10 flex items-center justify-center`}>
                <Icon className={`text-${color}`} size={20} />
            </div>
            {trend !== undefined && (
                <div className={`flex items-center !gap-1 text-xs font-bold ${trend >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    {trend >= 0 ? <FiTrendingUp size={12} /> : <FiTrendingDown size={12} />}
                    {Math.abs(trend)}%
                </div>
            )}
        </div>
        <h3 className="text-2xl font-black text-gray-900">{value}</h3>
        {subtitle && <p className="text-xs text-gray-500 mt-1">{subtitle}</p>}
    </motion.div>
);

const AdminDashboard = () => {
    const [period, setPeriod] = useState('week');
    const navigate = useNavigate();

    const { data: statsData, isLoading: isStatsLoading } = useGetDashboardStatsQuery();
    const { data: chartsData, isLoading: isChartsLoading } = useGetDashboardChartsQuery(period);
    const { data: activityData } = useGetRecentActivityQuery({ limit: 10 });
    const { data: topRestaurantsData } = useGetTopRestaurantsQuery({ limit: 5 });
    const { data: topRidersData } = useGetTopRidersQuery({ limit: 5 });
    const { data: orderDistData } = useGetOrderDistributionQuery();
    const { data: healthData } = useGetSystemHealthQuery();

    if (isStatsLoading || isChartsLoading) return <Loader fullScreen={false} />;

    const stats = statsData?.data || {};
    const chartData = chartsData?.data?.orders || [];
    const signupsData = chartsData?.data?.signups || [];
    const activities = activityData?.data || [];
    const topRestaurants = topRestaurantsData?.data || [];
    const topRiders = topRidersData?.data || [];
    const orderDist = orderDistData?.data || [];
    const health = healthData?.data || {};

    const STATUS_COLORS = {
        placed: '#3B82F6',
        confirmed: '#F59E0B',
        preparing: '#F97316',
        ready_for_pickup: '#22C55E',
        picked_up: '#8B5CF6',
        delivered: '#10B981',
        cancelled: '#EF4444'
    };

    const activityIcons = {
        order: FiPackage,
        restaurant: FiShoppingBag,
        rider: FiTruck
    };

    const activityColors = {
        order: 'bg-blue-100 text-blue-600',
        restaurant: 'bg-orange-100 text-orange-600',
        rider: 'bg-purple-100 text-purple-600'
    };

    return (
        <div className="max-w-7xl !mx-auto xl:px-4 !space-y-6 !p-4">
            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center !gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Platform Overview</h1>
                    <p className="text-gray-500 !mt-1">Monitor the pulse of FoodTiger's ecosystem</p>
                </div>
                <div className="flex items-center !gap-3">
                    <div className="flex items-center !gap-2 !px-3 !py-1.5 bg-green-50 text-green-700 rounded-lg text-sm font-medium">
                        <div className="!w-2 !h-2 rounded-full bg-green-500 animate-pulse" />
                        System Healthy
                    </div>
                </div>
            </div>

            {/* Main KPIs */}
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 !gap-4">
                <StatCard
                    title="Total Revenue"
                    value={`Rs. ${(stats.revenue?.total || 0).toLocaleString()}`}
                    icon={FiDollarSign}
                    trend={stats.revenue?.growth}
                    color="green-500"
                />
                <StatCard
                    title="Commission Earned"
                    value={`Rs. ${(stats.commission?.total || 0).toLocaleString()}`}
                    icon={FiPercent}
                    color="primary"
                />
                <StatCard
                    title="Total Orders"
                    value={(stats.orders?.total || 0).toLocaleString()}
                    subtitle={`Today: ${stats.orders?.today || 0}`}
                    icon={FiList}
                    trend={stats.orders?.growth}
                    color="blue-500"
                />
                <StatCard
                    title="Customers"
                    value={(stats.users?.customers || 0).toLocaleString()}
                    icon={FiUsers}
                    color="purple-500"
                />
                <StatCard
                    title="Restaurants"
                    value={(stats.restaurants?.total || 0).toLocaleString()}
                    subtitle={`${stats.restaurants?.pending || 0} pending`}
                    icon={FiShoppingBag}
                    color="orange-500"
                    onClick={() => navigate('/admin/restaurants/approvals')}
                />
                <StatCard
                    title="Riders"
                    value={(stats.riders?.total || 0).toLocaleString()}
                    subtitle={`${stats.riders?.approved || 0} approved, ${stats.riders?.active || 0} online`}
                    icon={FiTruck}
                    color="indigo-500"
                    onClick={() => navigate('/admin/riders/verified')}
                />
            </div>

            {/* Charts Row */}
            <div className="grid grid-cols-1 lg:grid-cols-3 !gap-6">
                {/* Revenue Chart */}
                <div className="lg:col-span-2 bg-white rounded-2xl !border !border-gray-100 !p-6 shadow-sm">
                    <div className="flex justify-between items-center !mb-6">
                        <div>
                            <h2 className="text-lg font-bold text-gray-900">Revenue & Orders</h2>
                            <p className="text-xs text-gray-500">Platform performance over time</p>
                        </div>
                        <div className="flex !gap-1">
                            {['week', 'month', 'year'].map(p => (
                                <button
                                    key={p}
                                    onClick={() => setPeriod(p)}
                                    className={`!px-3 !py-1.5 rounded-lg text-xs font-medium transition-colors ${
                                        period === p
                                            ? 'bg-primary text-white'
                                            : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                    }`}
                                >
                                    {p.charAt(0).toUpperCase() + p.slice(1)}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="h-[300px] w-full">
                        {chartData.length === 0 ? (
                            <div className="h-full flex items-center justify-center border-2 border-dashed border-gray-100 rounded-xl text-gray-400">
                                No data available for this period
                            </div>
                        ) : (
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={chartData}>
                                    <defs>
                                        <linearGradient id="colorRev" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#E21B70" stopOpacity={0.2}/>
                                            <stop offset="95%" stopColor="#E21B70" stopOpacity={0}/>
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                                    <XAxis 
                                        dataKey="date" 
                                        axisLine={false} 
                                        tickLine={false}
                                        tick={{ fontSize: 10, fill: '#9CA3AF' }}
                                        tickFormatter={v => v.slice(-5)}
                                    />
                                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#9CA3AF' }} />
                                    <Tooltip
                                        contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }}
                                    />
                                    <Area type="monotone" dataKey="revenue" stroke="#E21B70" strokeWidth={2} fill="url(#colorRev)" />
                                </AreaChart>
                            </ResponsiveContainer>
                        )}
                    </div>
                </div>

                {/* Order Distribution */}
                <div className="bg-white rounded-2xl !border !border-gray-100 !p-6 shadow-sm">
                    <h2 className="text-lg font-bold text-gray-900 !mb-4">Order Status</h2>
                    <div className="h-[200px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie
                                    data={orderDist}
                                    dataKey="count"
                                    nameKey="status"
                                    cx="50%"
                                    cy="50%"
                                    innerRadius={50}
                                    outerRadius={80}
                                    paddingAngle={2}
                                >
                                    {orderDist.map((entry, index) => (
                                        <Cell key={index} fill={STATUS_COLORS[entry.status] || '#9CA3AF'} />
                                    ))}
                                </Pie>
                                <Tooltip />
                            </PieChart>
                        </ResponsiveContainer>
                    </div>
                    <div className="!mt-4 grid grid-cols-2 !gap-2">
                        {orderDist.slice(0, 6).map((item, i) => (
                            <div key={i} className="flex items-center !gap-2 text-xs">
                                <div className="!w-2 !h-2 rounded-full" style={{ backgroundColor: STATUS_COLORS[item.status] }} />
                                <span className="capitalize text-gray-600">{item.status.replace(/_/g, ' ')}</span>
                                <span className="font-bold text-gray-900">{item.count}</span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Second Row: Activity, Top Performers */}
            <div className="grid grid-cols-1 lg:grid-cols-3 !gap-6">
                {/* Recent Activity */}
                <div className="bg-white rounded-2xl !border !border-gray-100 !p-6 shadow-sm">
                    <h2 className="text-lg font-bold text-gray-900 !mb-4">Recent Activity</h2>
                    <div className="!space-y-3 max-h-[400px] overflow-y-auto">
                        {activities.map((activity, i) => {
                            const Icon = activityIcons[activity.type] || FiActivity;
                            const colorClass = activityColors[activity.type] || 'bg-gray-100 text-gray-600';
                            
                            return (
                                <div key={i} className="flex items-start !gap-3 !p-3 bg-gray-50 rounded-xl">
                                    <div className={`!w-8 !h-8 rounded-lg ${colorClass} flex items-center justify-center shrink-0`}>
                                        <Icon size={14} />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-sm font-medium text-gray-900 truncate">{activity.title}</p>
                                        <p className="text-xs text-gray-500 truncate">{activity.subtitle}</p>
                                        <p className="text-[10px] text-gray-400 mt-1">
                                            {new Date(activity.timestamp).toLocaleTimeString()}
                                        </p>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Top Restaurants */}
                <div className="bg-white rounded-2xl !border !border-gray-100 !p-6 shadow-sm">
                    <h2 className="text-lg font-bold text-gray-900 !mb-4">Top Restaurants</h2>
                    <div className="!space-y-3">
                        {topRestaurants.map((r, i) => (
                            <div key={i} className="flex items-center !gap-3 !p-3 bg-gray-50 rounded-xl">
                                <div className="!w-10 !h-10 rounded-xl bg-primary/10 flex items-center justify-center font-bold text-primary">
                                    {i + 1}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <p className="font-medium text-gray-900 truncate">{r.name}</p>
                                    <div className="flex items-center !gap-2 text-xs text-gray-500">
                                        <span>{r.orders} orders</span>
                                        <span>•</span>
                                        <span>Rs. {Math.round(r.revenue).toLocaleString()}</span>
                                    </div>
                                </div>
                                {r.averageRating > 0 && (
                                    <div className="flex items-center gap-1 text-xs text-yellow-600">
                                        <FiStar size={12} fill="currentColor" />
                                        {r.averageRating.toFixed(1)}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                </div>

                {/* Top Riders */}
                <div className="bg-white rounded-2xl !border !border-gray-100 !p-6 shadow-sm">
                    <h2 className="text-lg font-bold text-gray-900 !mb-4">Top Riders</h2>
                    <div className="!space-y-3">
                        {topRiders.map((r, i) => (
                            <div key={i} className="flex items-center !gap-3 !p-3 bg-gray-50 rounded-xl">
                                <div className="!w-10 !h-10 rounded-xl bg-indigo-100 flex items-center justify-center font-bold text-indigo-600">
                                    {i + 1}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <p className="font-medium text-gray-900 truncate">{r.name}</p>
                                    <div className="flex items-center !gap-2 text-xs text-gray-500">
                                        <span>{r.deliveries} deliveries</span>
                                        <span>•</span>
                                        <span>Rs. {Math.round(r.earnings).toLocaleString()}</span>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* System Health */}
            <div className="bg-white rounded-2xl !border !border-gray-100 !p-6 shadow-sm">
                <h2 className="text-lg font-bold text-gray-900 !mb-4">System Health</h2>
                <div className="grid grid-cols-2 md:grid-cols-4 !gap-4">
                    <div className="bg-gray-50 rounded-xl !p-4">
                        <div className="flex items-center !gap-2 text-gray-500 text-xs !mb-1">
                            <FiClock size={12} />
                            Orders Last Hour
                        </div>
                        <p className="text-2xl font-bold text-gray-900">{health.ordersLastHour || 0}</p>
                    </div>
                    <div className="bg-gray-50 rounded-xl !p-4">
                        <div className="flex items-center !gap-2 text-gray-500 text-xs !mb-1">
                            <FiPackage size={12} />
                            Avg Delivery Time
                        </div>
                        <p className="text-2xl font-bold text-gray-900">{health.avgDeliveryTime || 0} min</p>
                    </div>
                    <div className="bg-gray-50 rounded-xl !p-4">
                        <div className="flex items-center !gap-2 text-gray-500 text-xs !mb-1">
                            <FiAlertCircle size={12} />
                            Cancellation Rate
                        </div>
                        <p className="text-2xl font-bold text-gray-900">{health.cancellationRate || 0}%</p>
                    </div>
                    <div className="bg-gray-50 rounded-xl !p-4">
                        <div className="flex items-center !gap-2 text-gray-500 text-xs !mb-1">
                            <FiCheckCircle size={12} />
                            Rider Acceptance
                        </div>
                        <p className="text-2xl font-bold text-gray-900">{health.riderAcceptanceRate || 100}%</p>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default AdminDashboard;
