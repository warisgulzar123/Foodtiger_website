import { useState } from 'react';
import { motion } from 'framer-motion';
import { 
    FiDollarSign, FiTrendingUp, FiCalendar, FiDownload, 
    FiFileText, FiCreditCard, FiArrowUpRight, FiArrowDownRight,
    FiFilter, FiChevronRight
} from 'react-icons/fi';
import { 
    useGetFinancialOverviewQuery, 
    useGetEarningsHistoryQuery,
    useGetTransactionsQuery,
    useGetPayoutsQuery,
    useRequestPayoutMutation,
    useDownloadInvoiceMutation
} from '../../api/restaurantFinanceApi';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import toast from 'react-hot-toast';
import Loader from '../../components/ui/Loader';

const StatCard = ({ title, value, subtitle, icon: Icon, trend, color = 'primary' }) => (
    <motion.div
        whileHover={{ y: -2 }}
        className="bg-white !p-6 rounded-2xl !border !border-gray-100 shadow-sm"
    >
        <div className="flex items-start justify-between">
            <div>
                <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">{title}</p>
                <h3 className="text-2xl font-black text-gray-900 !mt-2">{value}</h3>
                {subtitle && <p className="text-sm text-gray-500 !mt-1">{subtitle}</p>}
            </div>
            <div className={`!w-12 !h-12 rounded-xl bg-${color}/10 flex items-center justify-center`}>
                <Icon className={`text-${color}`} size={24} />
            </div>
        </div>
        {trend !== undefined && (
            <div className={`flex items-center !gap-1 !mt-3 text-sm ${trend >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                {trend >= 0 ? <FiArrowUpRight size={14} /> : <FiArrowDownRight size={14} />}
                <span className="font-bold">{Math.abs(trend)}%</span>
                <span className="text-gray-400">vs last month</span>
            </div>
        )}
    </motion.div>
);

const RestaurantFinance = () => {
    const [period, setPeriod] = useState('week');
    const [activeTab, setActiveTab] = useState('overview');
    
    const { data: overview, isLoading: loadingOverview } = useGetFinancialOverviewQuery();
    const { data: earnings, isLoading: loadingEarnings } = useGetEarningsHistoryQuery({ period });
    const { data: transactions, isLoading: loadingTransactions } = useGetTransactionsQuery({ limit: 10 });
    const { data: payouts, isLoading: loadingPayouts } = useGetPayoutsQuery();
    
    const [requestPayout] = useRequestPayoutMutation();

    if (loadingOverview) return <Loader />;

    const handleRequestPayout = async () => {
        try {
            const result = await requestPayout().unwrap();
            toast.success(`Payout of Rs. ${result.data.amount} requested successfully!`);
        } catch (error) {
            toast.error(error?.data?.message || 'Failed to request payout');
        }
    };

    const handleExport = () => {
        const startDate = new Date();
        startDate.setMonth(startDate.getMonth() - 1);
        const endDate = new Date();
        
        window.open(
            `/api/restaurant/finance/export?startDate=${startDate.toISOString()}&endDate=${endDate.toISOString()}`,
            '_blank'
        );
    };

    const tabs = [
        { id: 'overview', label: 'Overview' },
        { id: 'transactions', label: 'Transactions' },
        { id: 'payouts', label: 'Payouts' }
    ];

    return (
        <div className="!p-6 max-w-7xl !mx-auto">
            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center !gap-4 !mb-8">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Financial Dashboard</h1>
                    <p className="text-gray-500">Track your earnings and payouts</p>
                </div>
                <div className="flex !gap-3">
                    <button
                        onClick={handleExport}
                        className="flex items-center !gap-2 !px-4 !py-2 !border !border-gray-200 rounded-lg hover:bg-gray-50"
                    >
                        <FiDownload size={16} />
                        Export
                    </button>
                    <button
                        onClick={handleRequestPayout}
                        disabled={(overview?.data?.pendingPayout || 0) < 1000}
                        className="flex items-center !gap-2 !px-4 !py-2 bg-primary text-white rounded-lg font-medium hover:bg-primary-dark disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        <FiCreditCard size={16} />
                        Request Payout
                    </button>
                </div>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 !gap-6 !mb-8">
                <StatCard
                    title="Today's Earnings"
                    value={`Rs. ${overview?.data?.today?.net?.toLocaleString() || 0}`}
                    subtitle={`${overview?.data?.today?.orders || 0} orders`}
                    icon={FiDollarSign}
                    color="primary"
                />
                <StatCard
                    title="This Month"
                    value={`Rs. ${overview?.data?.thisMonth?.net?.toLocaleString() || 0}`}
                    subtitle={`${overview?.data?.thisMonth?.orders || 0} orders`}
                    icon={FiTrendingUp}
                    trend={overview?.data?.thisMonth?.growth}
                    color="green-500"
                />
                <StatCard
                    title="Pending Payout"
                    value={`Rs. ${overview?.data?.pendingPayout?.toLocaleString() || 0}`}
                    subtitle="Available for withdrawal"
                    icon={FiCreditCard}
                    color="yellow-500"
                />
                <StatCard
                    title="All Time"
                    value={`Rs. ${overview?.data?.allTime?.net?.toLocaleString() || 0}`}
                    subtitle={`${overview?.data?.allTime?.orders || 0} total orders`}
                    icon={FiCalendar}
                    color="indigo-500"
                />
            </div>

            {/* Commission Info */}
            <div className="bg-gradient-to-r from-primary/10 to-primary/5 rounded-2xl !p-6 !mb-8">
                <div className="flex items-center justify-between">
                    <div>
                        <p className="text-sm text-gray-600">Your Commission Rate</p>
                        <p className="text-3xl font-black text-primary">{overview?.data?.commission}%</p>
                    </div>
                    <div className="text-right">
                        <p className="text-sm text-gray-600">This month's commission paid</p>
                        <p className="text-xl font-bold text-gray-900">
                            Rs. {Math.round((overview?.data?.thisMonth?.gross || 0) * (overview?.data?.commission / 100)).toLocaleString()}
                        </p>
                    </div>
                </div>
            </div>

            {/* Tabs */}
            <div className="flex !gap-2 !mb-6 !border-b !border-gray-100">
                {tabs.map(tab => (
                    <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        className={`!px-4 !py-3 font-medium text-sm !border-b-2 transition-colors ${
                            activeTab === tab.id
                                ? 'border-primary text-primary'
                                : 'border-transparent text-gray-500 hover:text-gray-700'
                        }`}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* Tab Content */}
            {activeTab === 'overview' && (
                <div className="grid lg:grid-cols-3 !gap-6">
                    {/* Chart */}
                    <div className="lg:col-span-2 bg-white rounded-2xl !border !border-gray-100 !p-6">
                        <div className="flex items-center justify-between !mb-6">
                            <h3 className="font-bold text-gray-900">Earnings Trend</h3>
                            <div className="flex !gap-2">
                                {['week', 'month', 'year'].map(p => (
                                    <button
                                        key={p}
                                        onClick={() => setPeriod(p)}
                                        className={`!px-3 !py-1 rounded-lg text-sm font-medium ${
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
                        
                        {loadingEarnings ? (
                            <div className="!h-64 flex items-center justify-center">
                                <Loader />
                            </div>
                        ) : (
                            <div className="!h-64">
                                <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
                                    <AreaChart data={earnings?.data || []}>
                                        <defs>
                                            <linearGradient id="colorNet" x1="0" y1="0" x2="0" y2="1">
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
                                        />
                                        <YAxis 
                                            axisLine={false} 
                                            tickLine={false}
                                            tick={{ fontSize: 10, fill: '#9CA3AF' }}
                                            tickFormatter={v => `Rs.${v}`}
                                        />
                                        <Tooltip
                                            contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }}
                                            formatter={v => [`Rs. ${v}`, '']}
                                        />
                                        <Area 
                                            type="monotone" 
                                            dataKey="net" 
                                            stroke="#E21B70" 
                                            strokeWidth={2}
                                            fillOpacity={1} 
                                            fill="url(#colorNet)" 
                                        />
                                    </AreaChart>
                                </ResponsiveContainer>
                            </div>
                        )}
                    </div>

                    {/* Recent Transactions */}
                    <div className="bg-white rounded-2xl !border !border-gray-100 !p-6">
                        <h3 className="font-bold text-gray-900 !mb-4">Recent Transactions</h3>
                        <div className="!space-y-3">
                            {transactions?.data?.slice(0, 5).map((tx, i) => (
                                <div key={i} className="flex items-center justify-between !py-2 !border-b !border-gray-50 last:border-0">
                                    <div>
                                        <p className="font-medium text-gray-900 text-sm">#{tx.orderCode}</p>
                                        <p className="text-xs text-gray-400">{new Date(tx.date).toLocaleDateString()}</p>
                                    </div>
                                    <span className="font-bold text-green-600">+Rs. {tx.net}</span>
                                </div>
                            ))}
                            {transactions?.data?.length === 0 && (
                                <p className="text-gray-400 text-center !py-4">No transactions yet</p>
                            )}
                        </div>
                        <button
                            onClick={() => setActiveTab('transactions')}
                            className="!w-full !mt-4 !py-2 text-primary text-sm font-medium hover:bg-primary/5 rounded-lg transition-colors"
                        >
                            View All Transactions
                        </button>
                    </div>
                </div>
            )}

            {activeTab === 'transactions' && (
                <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="!w-full">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th className="px-6 py-4 text-left text-xs font-bold text-gray-500 uppercase">Order</th>
                                    <th className="px-6 py-4 text-left text-xs font-bold text-gray-500 uppercase">Date</th>
                                    <th className="px-6 py-4 text-left text-xs font-bold text-gray-500 uppercase">Customer</th>
                                    <th className="px-6 py-4 text-right text-xs font-bold text-gray-500 uppercase">Gross</th>
                                    <th className="px-6 py-4 text-right text-xs font-bold text-gray-500 uppercase">Commission</th>
                                    <th className="px-6 py-4 text-right text-xs font-bold text-gray-500 uppercase">Net</th>
                                    <th className="!px-6 !py-4 text-center text-xs font-bold text-gray-500 uppercase">Status</th>
                                    <th className="px-6 py-4"></th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {transactions?.data?.map((tx) => (
                                    <tr key={tx.id} className="hover:bg-gray-50">
                                        <td className="px-6 py-4">
                                            <span className="font-medium text-gray-900">#{tx.orderCode}</span>
                                        </td>
                                        <td className="px-6 py-4 text-sm text-gray-500">
                                            {new Date(tx.date).toLocaleDateString()}
                                        </td>
                                        <td className="px-6 py-4 text-sm text-gray-500">{tx.customer}</td>
                                        <td className="!px-6 !py-4 text-right font-medium">Rs. {tx.gross}</td>
                                        <td className="!px-6 !py-4 text-right text-red-500">-Rs. {tx.commission}</td>
                                        <td className="!px-6 !py-4 text-right font-bold text-green-600">Rs. {tx.net}</td>
                                        <td className="!px-6 !py-4 text-center">
                                            <span className={`!px-2 !py-1 rounded-full text-xs font-medium ${
                                                tx.payoutStatus === 'paid'
                                                    ? 'bg-green-100 text-green-700'
                                                    : 'bg-yellow-100 text-yellow-700'
                                            }`}>
                                                {tx.payoutStatus === 'paid' ? 'Paid' : 'Pending'}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4">
                                            <button
                                                onClick={() => window.open(`/api/restaurant/finance/invoice/${tx.id}`, '_blank')}
                                                className="!p-2 hover:bg-gray-100 rounded-lg text-gray-500"
                                            >
                                                <FiFileText size={16} />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {activeTab === 'payouts' && (
                <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
                    <div className="!p-6 !border-b !border-gray-100">
                        <div className="flex items-center justify-between">
                            <div>
                                <h3 className="font-bold text-gray-900">Payout History</h3>
                                <p className="text-sm text-gray-500">Weekly payouts to your bank account</p>
                            </div>
                            <button
                                onClick={handleRequestPayout}
                                disabled={(overview?.data?.pendingPayout || 0) < 1000}
                                className="!px-4 !py-2 bg-primary text-white rounded-lg font-medium hover:bg-primary-dark disabled:opacity-50"
                            >
                                Request Payout
                            </button>
                        </div>
                    </div>

                    {loadingPayouts ? (
                        <div className="!p-8 flex justify-center">
                            <Loader />
                        </div>
                    ) : payouts?.data?.length > 0 ? (
                        <div className="divide-y divide-gray-100">
                            {payouts.data.map((payout, i) => (
                                <div key={i} className="!p-6 flex items-center justify-between">
                                    <div>
                                        <p className="font-medium text-gray-900">
                                            Week of {new Date(payout.weekStart).toLocaleDateString()}
                                        </p>
                                        <p className="text-sm text-gray-500">{payout.orders} orders</p>
                                    </div>
                                    <div className="text-right">
                                        <p className="font-bold text-gray-900">Rs. {Math.round(payout.amount).toLocaleString()}</p>
                                        <span className={`text-xs !px-2 !py-0.5 rounded-full ${
                                            payout.status === 'completed'
                                                ? 'bg-green-100 text-green-700'
                                                : 'bg-yellow-100 text-yellow-700'
                                        }`}>
                                            {payout.status}
                                        </span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="!p-8 text-center text-gray-400">
                            <FiCreditCard size={32} className="!mx-auto !mb-2 opacity-50" />
                            <p>No payouts yet</p>
                            <p className="text-sm !mt-1">Complete orders to start earning</p>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default RestaurantFinance;
