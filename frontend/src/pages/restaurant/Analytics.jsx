import { useState } from 'react';
import { useGetAnalyticsQuery } from '../../api/restaurantPortalApi';
import Loader from '../../components/ui/Loader';
import {
    LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
    BarChart, Bar, Legend, Cell
} from 'recharts';
import { FiTrendingUp, FiShoppingBag, FiDollarSign } from 'react-icons/fi';

const COLORS = ['#FF2B85', '#4F46E5', '#10B981', '#F59E0B', '#6366F1'];

const Analytics = () => {
    const [days, setDays] = useState(7);
    const { data: analyticsResp, isLoading } = useGetAnalyticsQuery(days);

    if (isLoading) return <Loader />;

    const salesTrend = analyticsResp?.data?.salesTrend || [];
    const topItems = analyticsResp?.data?.topItems || [];

    // Calculate totals
    const totalRevenue = salesTrend.reduce((acc, curr) => acc + curr.revenue, 0);
    const totalOrders = salesTrend.reduce((acc, curr) => acc + curr.orders, 0);

    const CustomTooltip = ({ active, payload, label }) => {
        if (active && payload && payload.length) {
            return (
                <div className="bg-white p-4 rounded-xl shadow-lg border border-gray-100">
                    <p className="font-bold text-gray-900 mb-2">{label}</p>
                    {payload.map((entry, index) => (
                        <p key={index} className="text-sm font-medium" style={{ color: entry.color }}>
                            {entry.name}: {entry.name === 'Revenue' ? 'Rs. ' : ''}{entry.value}
                        </p>
                    ))}
                </div>
            );
        }
        return null;
    };

    return (
        <div className="!space-y-6">
            {/* Header & Controls */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center !gap-4 !mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 leading-tight">Analytics & Reports</h1>
                    <p className="text-sm text-gray-500 font-medium">Analyze your performance and sales trends</p>
                </div>
                <select
                    value={days}
                    onChange={(e) => setDays(Number(e.target.value))}
                    className="bg-white !border !border-gray-200 text-gray-700 font-medium rounded-lg !px-4 !py-2 focus:outline-none focus:ring-2 focus:ring-primary/20 shadow-sm"
                >
                    <option value={7}>Last 7 Days</option>
                    <option value={14}>Last 14 Days</option>
                    <option value={30}>Last 30 Days</option>
                </select>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 !gap-6">
                <div className="bg-gradient-to-br from-primary to-primary-dark rounded-2xl !p-6 text-white shadow-lg shadow-primary/20 flex items-center !gap-6">
                    <div className="!w-16 !h-16 bg-white/20 rounded-2xl flex items-center justify-center shrink-0">
                        <FiDollarSign className="text-3xl" />
                    </div>
                    <div>
                        <p className="text-white/80 font-medium !mb-1">Total Revenue ({days} Days)</p>
                        <h3 className="text-3xl font-bold">Rs. {totalRevenue.toLocaleString()}</h3>
                    </div>
                </div>
                <div className="bg-white rounded-2xl !p-6 !border !border-gray-100 shadow-sm flex items-center !gap-6">
                    <div className="!w-16 !h-16 bg-blue-50 rounded-2xl flex items-center justify-center shrink-0">
                        <FiShoppingBag className="text-3xl text-blue-500" />
                    </div>
                    <div>
                        <p className="text-gray-500 font-medium !mb-1">Total Orders ({days} Days)</p>
                        <h3 className="text-3xl font-bold text-gray-900">{totalOrders.toLocaleString()}</h3>
                    </div>
                </div>
            </div>

            {/* Charts Grid */}
            <div className="grid grid-cols-1 xl:grid-cols-3 !gap-6">
                {/* Sales Trend Line Chart */}
                <div className="xl:col-span-2 bg-white !p-6 rounded-2xl !border !border-gray-100 shadow-sm">
                    <div className="flex items-center !gap-2 !mb-6">
                        <div className="!w-8 !h-8 rounded-lg bg-indigo-50 flex items-center justify-center text-indigo-500">
                            <FiTrendingUp />
                        </div>
                        <h2 className="text-lg font-bold text-gray-900">Revenue Trend</h2>
                    </div>

                    <div className="h-[300px] w-full">
                        {salesTrend.length === 0 ? (
                            <div className="w-full h-full flex items-center justify-center text-gray-400 font-medium">No sales data for this period</div>
                        ) : (
                            <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
                                <LineChart data={salesTrend} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                                    <XAxis
                                        dataKey="_id"
                                        axisLine={false}
                                        tickLine={false}
                                        tickMargin={10}
                                        tick={{ fill: '#6b7280', fontSize: 12 }}
                                        tickFormatter={(val) => {
                                            const date = new Date(val);
                                            return `${date.getDate()} ${date.toLocaleString('default', { month: 'short' })}`;
                                        }}
                                    />
                                    <YAxis
                                        yAxisId="left"
                                        axisLine={false}
                                        tickLine={false}
                                        tickFormatter={(val) => `Rs. ${val}`}
                                        tick={{ fill: '#6b7280', fontSize: 12 }}
                                    />
                                    <Tooltip content={<CustomTooltip />} />
                                    <Line type="monotone" yAxisId="left" dataKey="revenue" name="Revenue" stroke="#FF2B85" strokeWidth={3} dot={{ r: 4, strokeWidth: 2 }} activeDot={{ r: 6 }} />
                                </LineChart>
                            </ResponsiveContainer>
                        )}
                    </div>
                </div>

                {/* Top Items Bar Chart */}
                <div className="bg-white !p-6 rounded-2xl !border !border-gray-100 shadow-sm">
                    <h2 className="text-lg font-bold text-gray-900 !mb-6">Top Selling Items</h2>
                    <div className="h-[300px] w-full">
                        {topItems.length === 0 ? (
                            <div className="w-full h-full flex items-center justify-center text-gray-400 font-medium">No items sold</div>
                        ) : (
                            <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
                                <BarChart data={topItems} margin={{ top: 5, right: 0, bottom: 5, left: -20 }}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                                    <XAxis
                                        dataKey="_id"
                                        axisLine={false}
                                        tickLine={false}
                                        tickMargin={10}
                                        tick={{ fill: '#6b7280', fontSize: 11 }}
                                        tickFormatter={(val) => val.length > 10 ? val.substring(0, 10) + '...' : val}
                                    />
                                    <YAxis
                                        axisLine={false}
                                        tickLine={false}
                                        tick={{ fill: '#6b7280', fontSize: 12 }}
                                    />
                                    <Tooltip
                                        cursor={{ fill: '#f9fafb' }}
                                        contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                                    />
                                    <Bar dataKey="quantitySold" name="Qty Sold" radius={[4, 4, 0, 0]}>
                                        {topItems.map((entry, index) => (
                                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                        ))}
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>
                        )}
                    </div>

                    {/* Top Items List */}
                    <div className="!mt-4 !space-y-3">
                        {topItems.map((item, idx) => (
                            <div key={idx} className="flex justify-between items-center text-sm">
                                <div className="flex items-center !gap-2 truncate !pr-4">
                                    <span className="!w-2 !h-2 rounded-full shrink-0" style={{ backgroundColor: COLORS[idx % COLORS.length] }}></span>
                                    <span className="font-medium text-gray-700 truncate">{item._id}</span>
                                </div>
                                <span className="font-bold text-gray-900 shrink-0">{item.quantitySold}</span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Analytics;
