import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
    FiDollarSign, FiTrendingUp, FiCreditCard, FiSmartphone,
    FiPlus, FiCheck, FiClock, FiArrowUpRight, FiCalendar,
    FiDownload, FiChevronRight, FiAlertCircle
} from 'react-icons/fi';
import { 
    useGetRiderEarningsOverviewQuery,
    useGetRiderEarningsHistoryQuery,
    useGetWithdrawalMethodsQuery,
    useAddWithdrawalMethodMutation,
    useRequestWithdrawalMutation,
    useGetWithdrawalHistoryQuery,
    useGetRecentDeliveriesQuery
} from '../../api/riderEarningsApi';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import toast from 'react-hot-toast';
import Loader from '../../components/ui/Loader';

const StatCard = ({ title, value, subtitle, icon: Icon, color = 'primary' }) => (
    <motion.div
        whileHover={{ y: -2 }}
        className="bg-white !p-5 rounded-2xl !border !border-gray-100 shadow-sm"
    >
        <div className="flex items-start justify-between">
            <div>
                <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">{title}</p>
                <h3 className="text-2xl font-black text-gray-900 !mt-2">{value}</h3>
                {subtitle && <p className="text-sm text-gray-500 !mt-1">{subtitle}</p>}
            </div>
            <div className={`!w-10 !h-10 rounded-xl bg-${color}/10 flex items-center justify-center`}>
                <Icon className={`text-${color}`} size={20} />
            </div>
        </div>
    </motion.div>
);

const RiderEarnings = () => {
    const [period, setPeriod] = useState('week');
    const [showWithdrawModal, setShowWithdrawModal] = useState(false);
    const [showAddMethodModal, setShowAddMethodModal] = useState(false);
    const [selectedMethod, setSelectedMethod] = useState(null);
    const [withdrawAmount, setWithdrawAmount] = useState('');
    const [newMethod, setNewMethod] = useState({
        type: 'bank',
        accountTitle: '',
        accountNumber: '',
        bankName: '',
        iban: '',
        mobileNumber: ''
    });

    const { data: overview, isLoading: loadingOverview } = useGetRiderEarningsOverviewQuery();
    const { data: history, isLoading: loadingHistory } = useGetRiderEarningsHistoryQuery({ period });
    const { data: methods, isLoading: loadingMethods } = useGetWithdrawalMethodsQuery();
    const { data: withdrawals, isLoading: loadingWithdrawals } = useGetWithdrawalHistoryQuery();
    const { data: deliveries, isLoading: loadingDeliveries } = useGetRecentDeliveriesQuery({ limit: 10 });

    const [addMethod] = useAddWithdrawalMethodMutation();
    const [requestWithdraw] = useRequestWithdrawalMutation();

    if (loadingOverview) return <Loader />;

    const handleAddMethod = async () => {
        try {
            await addMethod(newMethod).unwrap();
            toast.success('Withdrawal method added');
            setShowAddMethodModal(false);
            setNewMethod({
                type: 'bank',
                accountTitle: '',
                accountNumber: '',
                bankName: '',
                iban: '',
                mobileNumber: ''
            });
        } catch (error) {
            toast.error(error?.data?.message || 'Failed to add method');
        }
    };

    const handleWithdraw = async () => {
        const amount = parseInt(withdrawAmount);
        if (!amount || amount < 500) {
            toast.error('Minimum withdrawal is Rs. 500');
            return;
        }
        if (!selectedMethod) {
            toast.error('Please select a withdrawal method');
            return;
        }

        try {
            const result = await requestWithdraw({
                amount,
                method: selectedMethod.type
            }).unwrap();
            
            toast.success(result.data.message);
            setShowWithdrawModal(false);
            setWithdrawAmount('');
            setSelectedMethod(null);
        } catch (error) {
            toast.error(error?.data?.message || 'Withdrawal failed');
        }
    };

    const availableBalance = overview?.data?.availableBalance || 0;

    return (
        <div className="!p-4 !pb-20 max-w-2xl !mx-auto">
            {/* Header */}
            <div className="!mb-6">
                <h1 className="text-2xl font-bold text-gray-900">Earnings</h1>
                <p className="text-sm text-gray-500">Track your earnings and withdrawals</p>
            </div>

            {/* Available Balance Card */}
            <div className="bg-gradient-to-br from-primary to-primary-dark rounded-2xl !p-6 text-white !mb-6">
                <p className="text-sm opacity-80">Available Balance</p>
                <h2 className="text-4xl font-black !mt-1">Rs. {availableBalance.toLocaleString()}</h2>
                <div className="flex items-center !gap-2 !mt-4">
                    <button
                        onClick={() => setShowWithdrawModal(true)}
                        disabled={availableBalance < 500}
                        className="flex-1 !py-3 bg-white text-primary rounded-xl font-bold hover:bg-gray-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        Withdraw
                    </button>
                    <button
                        onClick={() => setShowAddMethodModal(true)}
                        className="!py-3 !px-4 bg-white/20 rounded-xl hover:bg-white/30 transition-colors"
                    >
                        <FiPlus size={20} />
                    </button>
                </div>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-2 !gap-4 !mb-6">
                <StatCard
                    title="Today"
                    value={`Rs. ${overview?.data?.todayEarnings?.toLocaleString() || 0}`}
                    subtitle={`${overview?.data?.todayDeliveries || 0} deliveries`}
                    icon={FiDollarSign}
                    color="green-500"
                />
                <StatCard
                    title="This Week"
                    value={`Rs. ${overview?.data?.weekEarnings?.toLocaleString() || 0}`}
                    subtitle={`${overview?.data?.weekDeliveries || 0} deliveries`}
                    icon={FiTrendingUp}
                    color="primary"
                />
            </div>

            {/* Quick Stats */}
            <div className="bg-white rounded-2xl !border !border-gray-100 !p-4 !mb-6">
                <div className="grid grid-cols-3 !gap-4 text-center">
                    <div>
                        <p className="text-2xl font-bold text-gray-900">{overview?.data?.totalDeliveries || 0}</p>
                        <p className="text-xs text-gray-500">Total Deliveries</p>
                    </div>
                    <div>
                        <p className="text-2xl font-bold text-yellow-500">{overview?.data?.averageRating || '0.0'}</p>
                        <p className="text-xs text-gray-500">Rating</p>
                    </div>
                    <div>
                        <p className="text-2xl font-bold text-green-500">{overview?.data?.completionRate || 100}%</p>
                        <p className="text-xs text-gray-500">Completion</p>
                    </div>
                </div>
            </div>

            {/* Earnings Chart */}
            <div className="bg-white rounded-2xl !border !border-gray-100 !p-4 !mb-6">
                <div className="flex items-center justify-between !mb-4">
                    <h3 className="font-bold text-gray-900">Earnings Trend</h3>
                    <div className="flex !gap-1">
                        {['week', 'month'].map(p => (
                            <button
                                key={p}
                                onClick={() => setPeriod(p)}
                                className={`!px-3 !py-1 rounded-lg text-xs font-medium ${
                                    period === p
                                        ? 'bg-primary text-white'
                                        : 'bg-gray-100 text-gray-600'
                                }`}
                            >
                                {p === 'week' ? '7D' : '30D'}
                            </button>
                        ))}
                    </div>
                </div>
                
                {loadingHistory ? (
                    <div className="h-40 flex items-center justify-center">
                        <Loader />
                    </div>
                ) : (
                    <div className="h-40">
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={history?.data || []}>
                                <defs>
                                    <linearGradient id="colorEarnings" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#E21B70" stopOpacity={0.2}/>
                                        <stop offset="95%" stopColor="#E21B70" stopOpacity={0}/>
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                                <XAxis 
                                    dataKey="date" 
                                    axisLine={false} 
                                    tickLine={false}
                                    tick={{ fontSize: 9, fill: '#9CA3AF' }}
                                    tickFormatter={v => v.slice(-5)}
                                />
                                <YAxis hide />
                                <Tooltip
                                    contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}
                                    formatter={v => [`Rs. ${v}`, '']}
                                />
                                <Area 
                                    type="monotone" 
                                    dataKey="total" 
                                    stroke="#E21B70" 
                                    strokeWidth={2}
                                    fillOpacity={1} 
                                    fill="url(#colorEarnings)" 
                                />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                )}
            </div>

            {/* Withdrawal Methods */}
            <div className="bg-white rounded-2xl !border !border-gray-100 !p-4 !mb-6">
                <h3 className="font-bold text-gray-900 !mb-4">Withdrawal Methods</h3>
                
                {methods?.data?.length > 0 ? (
                    <div className="!space-y-3">
                        {methods.data.map((method, i) => (
                            <div key={i} className="flex items-center justify-between !p-3 bg-gray-50 rounded-xl">
                                <div className="flex items-center gap-3">
                                    {method.type === 'bank' ? (
                                        <FiCreditCard className="text-primary" size={20} />
                                    ) : (
                                        <FiSmartphone className="text-primary" size={20} />
                                    )}
                                    <div>
                                        <p className="font-medium text-gray-900">{method.name}</p>
                                        <p className="text-xs text-gray-500">{method.details}</p>
                                    </div>
                                </div>
                                <FiCheck className="text-green-500" size={18} />
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="text-center !py-6">
                        <FiAlertCircle className="text-gray-300 !mx-auto !mb-2" size={32} />
                        <p className="text-gray-400 text-sm">No withdrawal methods added</p>
                        <button
                            onClick={() => setShowAddMethodModal(true)}
                            className="!mt-3 text-primary font-medium text-sm"
                        >
                            Add a method
                        </button>
                    </div>
                )}
            </div>

            {/* Recent Deliveries */}
            <div className="bg-white rounded-2xl !border !border-gray-100 !p-4 !mb-6">
                <h3 className="font-bold text-gray-900 !mb-4">Recent Deliveries</h3>
                
                {deliveries?.data?.length > 0 ? (
                    <div className="!space-y-3">
                        {deliveries.data.map((delivery, i) => (
                            <div key={i} className="flex items-center justify-between !py-2 border-b border-gray-50 last:border-0">
                                <div>
                                    <p className="font-medium text-gray-900 text-sm">#{delivery.orderCode}</p>
                                    <p className="text-xs text-gray-500">{delivery.restaurant}</p>
                                </div>
                                <div className="text-right">
                                    <p className="font-bold text-green-600">+Rs. {delivery.total}</p>
                                    {delivery.tip > 0 && (
                                        <p className="text-xs text-gray-400">incl. Rs. {delivery.tip} tip</p>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <p className="text-gray-400 text-center !py-4 text-sm">No deliveries yet</p>
                )}
            </div>

            {/* Withdrawal History */}
            {withdrawals?.data?.length > 0 && (
                <div className="bg-white rounded-2xl border border-gray-100 !p-4">
                    <h3 className="font-bold text-gray-900 !mb-4">Withdrawal History</h3>
                    <div className="!space-y-3">
                        {withdrawals.data.slice(0, 5).map((w, i) => (
                            <div key={i} className="flex items-center justify-between !py-2 border-b border-gray-50 last:border-0">
                                <div>
                                    <p className="font-medium text-gray-900 text-sm">Rs. {w.amount}</p>
                                    <p className="text-xs text-gray-500">
                                        {new Date(w.requestedAt).toLocaleDateString()}
                                    </p>
                                </div>
                                <span className={`!px-2 !py-1 rounded-full text-xs font-medium ${
                                    w.status === 'completed' ? 'bg-green-100 text-green-700' :
                                    w.status === 'processing' ? 'bg-blue-100 text-blue-700' :
                                    'bg-yellow-100 text-yellow-700'
                                }`}>
                                    {w.status}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Withdraw Modal */}
            <AnimatePresence>
                {showWithdrawModal && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-black/50 flex items-end justify-center z-50"
                        onClick={() => setShowWithdrawModal(false)}
                    >
                        <motion.div
                            initial={{ y: '100%' }}
                            animate={{ y: 0 }}
                            exit={{ y: '100%' }}
                            className="bg-white rounded-t-3xl w-full max-w-lg !p-6"
                            onClick={e => e.stopPropagation()}
                        >
                            <h3 className="text-lg font-bold text-gray-900 !mb-4">Withdraw Funds</h3>

                            <div className="!mb-4">
                                <label className="block text-sm font-medium text-gray-700 !mb-1">Amount</label>
                                <div className="relative">
                                    <span className="absolute !left-4 top-1/2 -translate-y-1/2 text-gray-500">Rs.</span>
                                    <input
                                        type="number"
                                        value={withdrawAmount}
                                        onChange={e => setWithdrawAmount(e.target.value)}
                                        className="w-full !pl-12 !pr-4 !py-3 !border !border-gray-200 rounded-xl text-lg font-bold"
                                        placeholder="0"
                                        min="500"
                                        max={availableBalance}
                                    />
                                </div>
                                <p className="text-xs text-gray-400 !mt-1">Available: Rs. {availableBalance.toLocaleString()}</p>
                            </div>

                            <div className="!mb-6">
                                <label className="block text-sm font-medium text-gray-700 !mb-2">Withdrawal Method</label>
                                <div className="!space-y-2">
                                    {methods?.data?.map((method) => (
                                        <button
                                            key={method.type}
                                            onClick={() => setSelectedMethod(method)}
                                            className={`w-full !p-3 rounded-xl !border-2 text-left transition-colors ${
                                                selectedMethod?.type === method.type
                                                    ? 'border-primary bg-primary/5'
                                                    : 'border-gray-100 hover:border-gray-200'
                                            }`}
                                        >
                                            <div className="flex items-center gap-3">
                                                {method.type === 'bank' ? <FiCreditCard /> : <FiSmartphone />}
                                                <div>
                                                    <p className="font-medium">{method.name}</p>
                                                    <p className="text-xs text-gray-500">{method.details}</p>
                                                </div>
                                            </div>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="flex !gap-3">
                                <button
                                    onClick={() => setShowWithdrawModal(false)}
                                    className="flex-1 !py-3 !border !border-gray-200 rounded-xl font-medium"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleWithdraw}
                                    className="flex-1 !py-3 bg-primary text-white rounded-xl font-bold"
                                >
                                    Withdraw
                                </button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Add Method Modal */}
            <AnimatePresence>
                {showAddMethodModal && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-black/50 flex items-end justify-center z-50"
                        onClick={() => setShowAddMethodModal(false)}
                    >
                        <motion.div
                            initial={{ y: '100%' }}
                            animate={{ y: 0 }}
                            exit={{ y: '100%' }}
                            className="bg-white rounded-t-3xl w-full max-w-lg !p-6 max-h-[80vh] overflow-y-auto"
                            onClick={e => e.stopPropagation()}
                        >
                            <h3 className="text-lg font-bold text-gray-900 !mb-4">Add Withdrawal Method</h3>

                            {/* Method Type Selection */}
                            <div className="flex !gap-2 !mb-6">
                                {[
                                    { type: 'bank', label: 'Bank', icon: FiCreditCard },
                                    { type: 'jazzcash', label: 'JazzCash', icon: FiSmartphone },
                                    { type: 'easypaisa', label: 'EasyPaisa', icon: FiSmartphone }
                                ].map(m => (
                                    <button
                                        key={m.type}
                                        onClick={() => setNewMethod(prev => ({ ...prev, type: m.type }))}
                                        className={`flex-1 !py-3 rounded-xl font-medium text-sm flex items-center justify-center !gap-2 ${
                                            newMethod.type === m.type
                                                ? 'bg-primary text-white'
                                                : 'bg-gray-100 text-gray-600'
                                        }`}
                                    >
                                        <m.icon size={16} />
                                        {m.label}
                                    </button>
                                ))}
                            </div>

                            {/* Form Fields */}
                            {newMethod.type === 'bank' ? (
                                <>
                                    <input
                                        type="text"
                                        placeholder="Account Title"
                                        value={newMethod.accountTitle}
                                        onChange={e => setNewMethod(prev => ({ ...prev, accountTitle: e.target.value }))}
                                        className="w-full px-4 py-3 border border-gray-200 rounded-xl mb-3"
                                    />
                                    <input
                                        type="text"
                                        placeholder="Account Number"
                                        value={newMethod.accountNumber}
                                        onChange={e => setNewMethod(prev => ({ ...prev, accountNumber: e.target.value }))}
                                        className="w-full px-4 py-3 border border-gray-200 rounded-xl mb-3"
                                    />
                                    <input
                                        type="text"
                                        placeholder="Bank Name"
                                        value={newMethod.bankName}
                                        onChange={e => setNewMethod(prev => ({ ...prev, bankName: e.target.value }))}
                                        className="w-full px-4 py-3 border border-gray-200 rounded-xl mb-3"
                                    />
                                    <input
                                        type="text"
                                        placeholder="IBAN (Optional)"
                                        value={newMethod.iban}
                                        onChange={e => setNewMethod(prev => ({ ...prev, iban: e.target.value }))}
                                        className="w-full px-4 py-3 border border-gray-200 rounded-xl mb-3"
                                    />
                                </>
                            ) : (
                                <input
                                    type="tel"
                                    placeholder="Mobile Number (03XX-XXXXXXX)"
                                    value={newMethod.mobileNumber}
                                    onChange={e => setNewMethod(prev => ({ ...prev, mobileNumber: e.target.value }))}
                                    className="w-full px-4 py-3 border border-gray-200 rounded-xl mb-3"
                                />
                            )}

                            <div className="flex !gap-3 !mt-4">
                                <button
                                    onClick={() => setShowAddMethodModal(false)}
                                    className="flex-1 py-3 border border-gray-200 rounded-xl font-medium"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleAddMethod}
                                    className="flex-1 py-3 bg-primary text-white rounded-xl font-bold"
                                >
                                    Save
                                </button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};

export default RiderEarnings;
