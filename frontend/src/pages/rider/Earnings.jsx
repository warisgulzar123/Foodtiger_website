import { useGetRiderEarningsQuery } from '../../api/riderApi';
import Loader from '../../components/ui/Loader';
import { FiDollarSign, FiClock, FiCheckCircle, FiChevronRight, FiCreditCard } from 'react-icons/fi';
import toast from 'react-hot-toast';

const Earnings = () => {
    const { data: earningsData, isLoading } = useGetRiderEarningsQuery();

    if (isLoading) return <Loader fullScreen={false} />;

    const { totalEarned = 0, todayEarned = 0, history = [] } = earningsData?.data || {};

    const handleWithdraw = () => {
        if (totalEarned > 500) {
            toast.success('Withdrawal request submitted! Transferring to linked account.');
        } else {
            toast.error('Minimum withdrawal amount is Rs. 500');
        }
    };

    return (
        <div className="flex flex-col min-h-full bg-gray-50 !pb-6">
            {/* Wallet Header Card */}
            <div className="bg-primary !px-6 !pb-12 !pt-8 rounded-b-[40px] shadow-lg shadow-primary/20 relative z-10 text-white">
                <div className="flex justify-between items-center !mb-6">
                    <h1 className="text-xl font-bold">Wallet Dashboard</h1>
                    <button className="bg-white/20 !p-2 rounded-xl backdrop-blur-sm"><FiClock size={20} /></button>
                </div>

                <p className="text-primary-light font-medium text-sm !mb-1">Available Balance</p>
                <div className="flex items-end !gap-2 !mb-4">
                    <span className="text-2xl font-bold opacity-80 !pb-1">Rs.</span>
                    <span className="text-5xl font-black tracking-tight">{totalEarned.toLocaleString()}</span>
                </div>

                <div className="flex !gap-4 !mt-6">
                    <button onClick={handleWithdraw} className="flex-1 bg-white text-primary font-bold !py-3 rounded-xl shadow-sm active:scale-95 transition-transform flex justify-center items-center !gap-2">
                        <FiDollarSign size={18} /> Withdraw
                    </button>
                    <button className="bg-black/20 text-white font-bold !px-5 rounded-xl !border !border-white/10 active:scale-95 transition-transform">
                        Details
                    </button>
                </div>
            </div>

            {/* Today's Summary floating overlap */}
            <div className="!mx-4 !-mt-6 bg-white rounded-2xl !p-5 shadow-sm !border !border-gray-100 flex justify-between items-center relative z-20">
                <div className="flex items-center gap-3">
                    <div className="!w-12 !h-12 bg-green-50 text-green-600 rounded-xl flex items-center justify-center !border !border-green-100">
                        <FiCheckCircle size={24} />
                    </div>
                    <div>
                        <p className="text-xs font-bold text-gray-500 uppercase tracking-widest">Today's Earnings</p>
                        <p className="font-bold text-gray-900 text-lg">Rs. {todayEarned}</p>
                    </div>
                </div>
                <FiChevronRight className="text-gray-400" />
            </div>

            {/* Recent Transactions List */}
            <div className="flex-1 !px-4 !mt-8">
                <div className="flex justify-between items-center !mb-4">
                    <h2 className="font-bold text-gray-900 text-lg">Recent Deliveries</h2>
                    <button className="text-primary text-sm font-bold">View All</button>
                </div>

                <div className="!space-y-3">
                    {history.length === 0 ? (
                        <div className="text-center text-gray-500 text-sm !py-8 bg-white rounded-2xl !border !border-dashed !border-gray-200">
                            No completed deliveries yet.
                        </div>
                    ) : (
                        history.map((order) => (
                            <div key={order._id} className="bg-white !p-4 rounded-2xl !border !border-gray-100 flex justify-between items-center shadow-sm">
                                <div className="flex items-center !gap-4">
                                    <div className="!w-10 !h-10 bg-gray-50 rounded-full flex items-center justify-center">
                                        <span className="text-[10px] font-mono font-bold text-gray-500">#{order._id.substring(order._id.length - 4)}</span>
                                    </div>
                                    <div>
                                        <p className="font-bold text-gray-900 line-clamp-1">{order.restaurant?.name || 'Restaurant'}</p>
                                        <p className="text-xs font-medium text-gray-500 !mt-0.5">
                                            {new Date(order.deliveredAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} •
                                            <span className="text-green-600 !ml-1">Delivered</span>
                                        </p>
                                    </div>
                                </div>
                                <div className="text-right">
                                    <p className="font-bold text-green-600 !border !border-green-100 bg-green-50 !px-2.5 !py-1 rounded-lg text-sm">
                                        + Rs. {order.deliveryFee || 0}
                                    </p>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>

            {/* Payment Methods */}
            <div className="!px-4 !mt-8">
                <h2 className="font-bold text-gray-900 text-lg !mb-4">Payment Methods</h2>
                <div className="bg-white !p-4 rounded-2xl !border !border-gray-100 shadow-sm flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="!w-12 !h-8 bg-blue-900 rounded !border !border-blue-950 flex items-center justify-center text-white text-[10px] font-bold italic tracking-wider">
                            VISA
                        </div>
                        <div>
                            <p className="font-bold text-gray-900 text-sm">•••• 4242</p>
                            <p className="text-xs font-medium text-gray-500">Meezan Bank Ltd</p>
                        </div>
                    </div>
                    <button className="text-gray-400 hover:text-primary transition-colors">Edit</button>
                </div>
            </div>
        </div>
    );
};

export default Earnings;
