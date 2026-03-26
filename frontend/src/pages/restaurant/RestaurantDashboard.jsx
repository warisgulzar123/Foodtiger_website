import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useGetDashboardStatsQuery, useGetAnalyticsQuery, useGetRestaurantOrdersQuery, useToggleRestaurantStatusMutation, useUpdateOrderStatusMutation } from '../../api/restaurantPortalApi';
import Loader from '../../components/ui/Loader';
import { FiShoppingBag, FiDollarSign, FiPercent, FiActivity, FiArrowUpRight, FiClock, FiCheckCircle, FiX, FiPlay, FiCheck, FiEye, FiAlertCircle } from 'react-icons/fi';
import { motion, AnimatePresence } from 'framer-motion';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, Cell, Legend } from 'recharts';
import toast from 'react-hot-toast';

const StatCard = ({ title, value, icon: Icon, color, trend }) => (
    <motion.div
        whileHover={{ y: -5 }}
        className="bg-white !p-6 rounded-[2.5rem] !border !border-gray-100 shadow-sm flex items-center !gap-5 transition-all hover:shadow-xl hover:border-primary/10"
    >
        <div className={`!w-14 !h-14 rounded-2xl ${color} flex items-center justify-center text-white shadow-lg`}>
            <Icon size={24} strokeWidth={2.5} />
        </div>
        <div className="flex-1">
            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest leading-none !mb-1.5">{title}</p>
            <div className="flex items-baseline !gap-2">
                <h3 className="text-2xl font-black text-gray-900 leading-none">{value}</h3>
                {trend && (
                    <span className="text-[10px] font-black text-emerald-500 bg-emerald-50 !px-1.5 !py-0.5 rounded flex items-center">
                        <FiArrowUpRight size={10} className="!mr-0.5" /> {trend}
                    </span>
                )}
            </div>
        </div>
    </motion.div>
);

const RestaurantDashboard = () => {
    const navigate = useNavigate();
    const { data: stats, isLoading: isStatsLoading, error: statsError, refetch: refetchStats } = useGetDashboardStatsQuery();
    const { data: analytics, isLoading: isAnalyticsLoading, error: analyticsError } = useGetAnalyticsQuery();
    const { data: orders, isLoading: isOrdersLoading, error: ordersError, refetch: refetchOrders } = useGetRestaurantOrdersQuery({ limit: 5 });
    const [toggleStatus, { isLoading: isToggling }] = useToggleRestaurantStatusMutation();
    const [updateOrderStatus, { isLoading: isUpdatingStatus }] = useUpdateOrderStatusMutation();
    
    const [selectedOrder, setSelectedOrder] = useState(null);
    const [actionLoading, setActionLoading] = useState(null);

    // Loading state
    if (isStatsLoading || isAnalyticsLoading || isOrdersLoading) return <Loader />;
    
    // Error state with retry option
    if (statsError || analyticsError || ordersError) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[60vh] p-8">
                <div className="bg-red-50 border border-red-100 rounded-3xl p-8 text-center max-w-md">
                    <FiAlertCircle size={48} className="text-red-400 mx-auto mb-4" />
                    <h3 className="text-lg font-black text-gray-900 mb-2">Failed to Load Dashboard</h3>
                    <p className="text-sm text-gray-500 mb-6">Something went wrong while fetching your data. Please try again.</p>
                    <button
                        onClick={() => {
                            refetchStats();
                            refetchOrders();
                        }}
                        className="px-6 py-3 bg-primary text-white rounded-xl text-xs font-black uppercase tracking-wider hover:bg-primary/90 transition-all"
                    >
                        Retry
                    </button>
                </div>
            </div>
        );
    }

    const dashboardStats = stats?.data || {};
    const salesTrend = analytics?.data?.salesTrend || [];
    const hourlyData = analytics?.data?.hourlyData || [];
    const topItems = analytics?.data?.topItems || [];

    const handleToggleStatus = async () => {
        try {
            const newStatus = !dashboardStats.isOpen;
            const result = await toggleStatus(newStatus).unwrap();
            toast.success(result.message || `Restaurant is now ${newStatus ? 'Open' : 'Closed'}`);
        } catch (err) {
            console.error('Toggle status error:', err);
            toast.error(err.data?.error || 'Failed to change status');
        }
    };

    return (
        <div className="!space-y-8 !pb-12 !p-4">
            {/* Header & Status */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center !gap-6">
                <div>
                    <h1 className="text-4xl font-black text-gray-900 tracking-tight">Enterprise Overview</h1>
                    <p className="text-sm font-bold text-gray-400 uppercase tracking-widest !mt-1">FoodTiger Restaurant Partner Portal</p>
                </div>
                <div className="flex items-center !gap-4 bg-white !p-2 rounded-[1.5rem] !border !border-gray-100 shadow-sm">
                    <div className="!px-4">
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest !mb-0.5 text-right">Service Status</p>
                        <p className={`text-xs font-black uppercase text-right ${dashboardStats.isOpen ? 'text-emerald-500' : 'text-red-500'}`}>
                            {dashboardStats.isOpen ? 'Accepting Orders' : 'Store Closed'}
                        </p>
                    </div>
                    <button
                        onClick={handleToggleStatus}
                        disabled={isToggling}
                        className={`!w-16 !h-8 rounded-full relative transition-all duration-500 ${dashboardStats.isOpen ? 'bg-emerald-500' : 'bg-gray-200'} ${isToggling ? 'opacity-50 cursor-not-allowed' : ''}`}
                    >
                        <div className={`absolute !top-1 bg-white !w-6 !h-6 rounded-full shadow-lg transition-transform duration-500 ${dashboardStats.isOpen ? 'translate-x-9' : 'translate-x-1'}`} />
                    </button>
                </div>
            </div>

            {/* Quick Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 !gap-6">
                <StatCard
                    title="Active Orders"
                    value={dashboardStats.activeOrders || 0}
                    icon={FiShoppingBag}
                    color="bg-orange-500"
                    trend="+12%"
                />
                <StatCard
                    title="Today's Revenue"
                    value={`Rs. ${dashboardStats.revenue?.toLocaleString() || 0}`}
                    icon={FiDollarSign}
                    color="bg-primary"
                    trend="+5%"
                />
                <StatCard
                    title="Net After Comm."
                    value={`Rs. ${Math.round(dashboardStats.netRevenue)?.toLocaleString() || 0}`}
                    icon={FiPercent}
                    color="bg-indigo-600"
                />
                <StatCard
                    title="Avg. Prep Time"
                    value={`${Math.round(analytics?.data?.avgPrepTime || 15)}m`}
                    icon={FiClock}
                    color="bg-emerald-500"
                    trend="-2m"
                />
            </div>

            {/* Charts Section */}
            <div className="grid grid-cols-1 xl:grid-cols-3 !gap-8">
                {/* Sales Chart */}
                <div className="xl:col-span-2 bg-white !p-8 rounded-[2.5rem] !border !border-gray-100 shadow-sm group hover:shadow-xl transition-all h-[450px] flex flex-col">
                    <div className="flex justify-between items-center !mb-8 shrink-0">
                        <div>
                            <h3 className="text-sm font-black text-gray-900 uppercase tracking-widest">Revenue Forecast</h3>
                            <p className="text-xs text-gray-400 font-bold">Daily income breakdown (7 Days)</p>
                        </div>
                        <div className="flex gap-2">
                            <span className="!w-3 !h-3 rounded-full bg-primary" />
                            <span className="text-[10px] font-black text-gray-400 uppercase">Gross Sales</span>
                        </div>
                    </div>
                    <div className="flex-1 !w-full !mt-4">
                        <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
                            <AreaChart data={salesTrend}>
                                <defs>
                                    <linearGradient id="colorRev" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#E21B70" stopOpacity={0.2} />
                                        <stop offset="95%" stopColor="#E21B70" stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F3F4F6" />
                                <XAxis
                                    dataKey="_id"
                                    axisLine={false}
                                    tickLine={false}
                                    tick={{ fontSize: 10, fontWeight: 900, fill: '#9CA3AF' }}
                                    tickFormatter={(str) => {
                                        const date = new Date(str);
                                        return date.toLocaleDateString('en-US', { weekday: 'short' });
                                    }}
                                />
                                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 900, fill: '#9CA3AF' }} />
                                <Tooltip
                                    contentStyle={{ borderRadius: '20px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)', padding: '15px' }}
                                    itemStyle={{ fontSize: '12px', fontWeight: 900, color: '#E21B70' }}
                                />
                                <Area type="monotone" dataKey="revenue" stroke="#E21B70" strokeWidth={4} fillOpacity={1} fill="url(#colorRev)" />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Performance / Top Items Card */}
                <div className="bg-white !p-8 rounded-[2.5rem] !border !border-gray-100 shadow-sm flex flex-col h-[450px]">
                    <h3 className="text-sm font-black text-gray-900 uppercase tracking-widest !mb-1.5">Top Selling Items</h3>
                    <p className="text-xs text-gray-400 font-bold !mb-8">Best performing products this week</p>

                    <div className="!space-y-6 flex-1 overflow-y-auto no-scrollbar">
                        {topItems.length > 0 ? topItems.map((item, idx) => (
                            <div key={idx} className="flex items-center !gap-4 group">
                                <div className="!w-12 !h-12 rounded-2xl bg-gray-50 flex items-center justify-center text-sm font-black text-gray-400 group-hover:bg-primary/5 group-hover:text-primary transition-all">
                                    0{idx + 1}
                                </div>
                                <div className="flex-1">
                                    <p className="text-sm font-black text-gray-900 line-clamp-1">{item._id}</p>
                                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wide">{item.quantitySold} Sold</p>
                                </div>
                                <div className="text-right">
                                    <p className="text-sm font-black text-primary">Rs. {item.revenue?.toLocaleString()}</p>
                                    <div className="!w-full bg-gray-100 !h-1.5 !mt-1 rounded-full overflow-hidden">
                                        <div className="!bg-primary !h-full rounded-full" style={{ width: `${(item.revenue / (topItems[0]?.revenue || 1)) * 100}%` }} />
                                    </div>
                                </div>
                            </div>
                        )) : (
                            <div className="!h-full flex flex-col items-center justify-center text-gray-300">
                                <FiShoppingBag size={48} className="!mb-4 opacity-20" />
                                <p className="text-xs font-black uppercase">No Sales Data Yet</p>
                            </div>
                        )}
                    </div>

                    <button 
                        onClick={() => navigate('/restaurant/inventory')}
                        className="!mt-8 !w-full !py-4 bg-gray-900 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-black transition-all shadow-lg active:scale-95 flex items-center justify-center !gap-2"
                    >
                        <FiShoppingBag size={14} />
                        View Inventory Report
                    </button>
                </div>
            </div>

            {/* Bottom Row - Activity & Hours */}
            <div className="grid grid-cols-1 lg:grid-cols-3 !gap-8 !pb-8">
                <div className="lg:col-span-2 bg-white rounded-[2.5rem] !border !border-gray-100 shadow-sm overflow-hidden">
                    <div className="!p-8 !border-b !border-gray-50 flex justify-between items-center">
                        <div>
                            <h3 className="text-sm font-black text-gray-900 uppercase tracking-widest">Live Operations</h3>
                            <p className="text-xs text-gray-400 font-bold">Recent activity & status updates</p>
                        </div>
                        <span className="text-[10px] font-black bg-emerald-50 text-emerald-600 !px-3 !py-1.5 rounded-full uppercase flex items-center !gap-2">
                            <div className="!w-1.5 !h-1.5 rounded-full bg-emerald-500 animate-pulse" /> Live Now
                        </span>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead className="bg-gray-50/50">
                                <tr>
                                    <th className="!px-8 !py-4 text-[10px] font-black text-gray-400 uppercase tracking-widest">Order ID</th>
                                    <th className="!px-8 !py-4 text-[10px] font-black text-gray-400 uppercase tracking-widest">Customer</th>
                                    <th className="!px-8 !py-4 text-[10px] font-black text-gray-400 uppercase tracking-widest">Status</th>
                                    <th className="!px-8 !py-4 text-[10px] font-black text-gray-400 uppercase tracking-widest">Amount</th>
                                    <th className="!px-8 !py-4 text-[10px] font-black text-gray-400 uppercase tracking-widest">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {orders?.data?.map((order) => {
                                    // Map status to display status
                                    const getDisplayStatus = (status) => {
                                        const statusMap = {
                                            'placed': 'pending',
                                            'confirmed': 'confirmed',
                                            'preparing': 'preparing',
                                            'ready': 'ready_for_pickup',
                                            'ready_for_pickup': 'ready_for_pickup',
                                            'picked_up': 'picked_up',
                                            'delivered': 'delivered',
                                            'cancelled': 'cancelled',
                                            'rejected': 'rejected'
                                        };
                                        return statusMap[status] || status;
                                    };
                                    
                                    const displayStatus = getDisplayStatus(order.status);
                                    
                                    // Status badge colors
                                    const getStatusColor = (status) => {
                                        const colors = {
                                            'pending': 'bg-orange-100 text-orange-600 border-orange-200',
                                            'confirmed': 'bg-blue-100 text-blue-600 border-blue-200',
                                            'preparing': 'bg-indigo-100 text-indigo-600 border-indigo-200',
                                            'ready_for_pickup': 'bg-emerald-100 text-emerald-600 border-emerald-200',
                                            'picked_up': 'bg-yellow-100 text-yellow-600 border-yellow-200',
                                            'delivered': 'bg-green-100 text-green-600 border-green-200',
                                            'cancelled': 'bg-red-100 text-red-600 border-red-200',
                                            'rejected': 'bg-red-100 text-red-600 border-red-200'
                                        };
                                        return colors[status] || 'bg-gray-100 text-gray-600 border-gray-200';
                                    };
                                    
                                    // Get available actions based on status
                                    const getActions = (status) => {
                                        const actions = {
                                            'pending': [
                                                { label: 'Accept', icon: FiCheck, action: 'confirmed', color: 'bg-emerald-500 hover:bg-emerald-600' },
                                                { label: 'Reject', icon: FiX, action: 'rejected', color: 'bg-red-500 hover:bg-red-600' }
                                            ],
                                            'confirmed': [
                                                { label: 'Start', icon: FiPlay, action: 'preparing', color: 'bg-indigo-500 hover:bg-indigo-600' }
                                            ],
                                            'preparing': [
                                                { label: 'Ready', icon: FiCheckCircle, action: 'ready', color: 'bg-emerald-500 hover:bg-emerald-600' }
                                            ],
                                            'ready_for_pickup': [
                                                { label: 'View', icon: FiEye, action: 'view', color: 'bg-gray-500 hover:bg-gray-600' }
                                            ]
                                        };
                                        return actions[status] || [];
                                    };
                                    
                                    const handleOrderAction = async (orderId, action) => {
                                        if (!orderId) {
                                            console.error('Order action called with undefined orderId');
                                            toast.error('Cannot perform action: Order ID is missing');
                                            return;
                                        }
                                        
                                        if (action === 'view') {
                                            setSelectedOrder(order);
                                            return;
                                        }
                                        
                                        setActionLoading(orderId + action);
                                        try {
                                            await updateOrderStatus({ id: orderId, status: action }).unwrap();
                                            toast.success(`Order ${action === 'confirmed' ? 'accepted' : action}`);
                                            refetchOrders();
                                            refetchStats();
                                        } catch (err) {
                                            console.error('Order action failed:', err);
                                            toast.error(err?.data?.error || 'Action failed');
                                        } finally {
                                            setActionLoading(null);
                                        }
                                    };
                                    
                                    return (
                                        <tr key={order._id} className="hover:bg-gray-50/50 transition-all">
                                            <td className="px-8 py-4">
                                                <span className="text-xs font-black text-gray-900 uppercase">#{order._id?.substring(order._id.length - 6)}</span>
                                            </td>
                                            <td className="!px-8 !py-4 text-xs font-bold text-gray-600 truncate max-w-[150px]">{order.customer?.name || 'Guest'}</td>
                                            <td className="px-8 py-4">
                                                <span className={`text-[10px] font-black !px-3 !py-1.5 rounded-full uppercase tracking-wider !border ${getStatusColor(displayStatus)}`}>
                                                    {displayStatus.replace(/_/g, ' ')}
                                                </span>
                                            </td>
                                            <td className="!px-8 !py-4 text-xs font-black text-gray-900">Rs. {order.totalAmount?.toLocaleString()}</td>
                                            <td className="px-8 py-4">
                                                <div className="flex gap-2">
                                                    {getActions(displayStatus).map((btn, idx) => (
                                                        <button
                                                            key={idx}
                                                            onClick={() => handleOrderAction(order._id, btn.action)}
                                                            disabled={actionLoading === order._id + btn.action}
                                                            className={`${btn.color} text-white !px-3 !py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider flex items-center !gap-1 transition-all disabled:opacity-50 disabled:cursor-not-allowed`}
                                                        >
                                                            <btn.icon size={10} />
                                                            {btn.label}
                                                        </button>
                                                    ))}
                                                    <button
                                                        onClick={() => setSelectedOrder(order)}
                                                        className="text-gray-400 hover:text-primary transition-colors !p-1.5 hover:bg-gray-100 rounded-lg"
                                                        title="View details"
                                                    >
                                                        <FiEye size={14} />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>

                <div className="bg-white !p-8 rounded-[2.5rem] !border !border-gray-100 shadow-sm flex flex-col h-full">
                    <h3 className="text-sm font-black text-gray-900 uppercase tracking-widest mb-1.5">Orders by hour</h3>
                    <p className="text-xs text-gray-400 font-bold mb-8">Demand peak distribution (Today)</p>
                    <div className="flex-1 !w-full min-h-[250px]">
                        <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
                            <BarChart data={hourlyData}>
                                <Tooltip cursor={{ fill: 'transparent' }} contentStyle={{ borderRadius: '15px' }} />
                                <Bar dataKey="count" radius={[10, 10, 0, 0]}>
                                    {hourlyData.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={entry.count > 5 ? '#E21B70' : '#F3F4F6'} />
                                    ))}
                                </Bar>
                                <XAxis dataKey="_id" axisLine={false} tickLine={false} tick={{ fontSize: 9, fontWeight: 900 }} />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                    <div className="!mt-8 !p-6 bg-primary/5 rounded-[2rem] !border !border-primary/10">
                        <div className="flex items-center !gap-4">
                            <div className="!w-10 !h-10 rounded-xl bg-primary flex items-center justify-center text-white"><FiActivity size={18} /></div>
                            <div>
                                <p className="text-[10px] font-black text-gray-400 uppercase">System Intelligence</p>
                                <p className="text-xs font-bold text-gray-900 !mt-1 leading-tight">Demand is expected to peak at 8:00 PM tonight.</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            
            {/* Order Details Modal */}
            <AnimatePresence>
                {selectedOrder && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm !p-4"
                        onClick={() => setSelectedOrder(null)}
                    >
                        <motion.div
                            initial={{ scale: 0.95, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.95, opacity: 0 }}
                            className="bg-white rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="!p-6 !border-b !border-gray-100 flex justify-between items-center">
                                <div>
                                    <p className="text-[10px] font-black text-primary uppercase tracking-widest">Order Details</p>
                                    <h3 className="text-xl font-black text-gray-900 !mt-1">#{selectedOrder._id?.substring(selectedOrder._id.length - 6).toUpperCase()}</h3>
                                </div>
                                <button
                                    onClick={() => setSelectedOrder(null)}
                                    className="!p-2 hover:bg-gray-100 rounded-full transition-colors"
                                >
                                    <FiX size={20} />
                                </button>
                            </div>
                            
                            <div className="!p-6 !space-y-4">
                                <div className="grid grid-cols-2 !gap-4">
                                    <div>
                                        <p className="text-[10px] font-black text-gray-400 uppercase">Customer</p>
                                        <p className="text-sm font-bold text-gray-900">{selectedOrder.customer?.name || 'Guest'}</p>
                                    </div>
                                    <div>
                                        <p className="text-[10px] font-black text-gray-400 uppercase">Status</p>
                                        <p className="text-sm font-bold text-gray-900 capitalize">{selectedOrder.status?.replace(/_/g, ' ')}</p>
                                    </div>
                                    <div>
                                        <p className="text-[10px] font-black text-gray-400 uppercase">Total</p>
                                        <p className="text-sm font-bold text-primary">Rs. {selectedOrder.totalAmount?.toLocaleString()}</p>
                                    </div>
                                    <div>
                                        <p className="text-[10px] font-black text-gray-400 uppercase">Payment</p>
                                        <p className="text-sm font-bold text-gray-900 uppercase">{selectedOrder.paymentMethod}</p>
                                    </div>
                                </div>
                                
                                <div className="!border-t !border-gray-100 !pt-4">
                                    <p className="text-[10px] font-black text-gray-400 uppercase mb-2">Items</p>
                                    <div className="!space-y-2">
                                        {selectedOrder.items?.map((item, idx) => (
                                            <div key={idx} className="flex justify-between text-sm">
                                                <span className="font-medium text-gray-700">{item.quantity}x {item.name}</span>
                                                <span className="font-bold text-gray-900">Rs. {item.itemTotal?.toLocaleString()}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                            
                            <div className="!p-6 !border-t !border-gray-100 bg-gray-50 flex justify-end !gap-3">
                                <button
                                    onClick={() => setSelectedOrder(null)}
                                    className="!px-6 !py-3 bg-gray-200 text-gray-700 rounded-xl text-xs font-black uppercase tracking-wider hover:bg-gray-300 transition-all"
                                >
                                    Close
                                </button>
                                <button
                                    onClick={() => {
                                        setSelectedOrder(null);
                                        navigate('/restaurant/orders');
                                    }}
                                    className="px-6 py-3 bg-primary text-white rounded-xl text-xs font-black uppercase tracking-wider hover:bg-primary/90 transition-all"
                                >
                                    View in Orders
                                </button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};

export default RestaurantDashboard;
