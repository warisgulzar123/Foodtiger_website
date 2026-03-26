import { useEffect } from 'react';
import { useGetMyOrdersQuery } from '../../api/orderApi';
import { useSocket } from '../../context/SocketContext';
import Loader from '../../components/ui/Loader';
import { FiClock, FiCheckCircle, FiPackage, FiTruck, FiXCircle } from 'react-icons/fi';
import toast from 'react-hot-toast';

const STATUS_CONFIG = {
    pending: { label: 'Pending', icon: FiClock, color: 'text-orange-500', bg: 'bg-orange-50' },
    accepted: { label: 'Accepted', icon: FiCheckCircle, color: 'text-blue-500', bg: 'bg-blue-50' },
    preparing: { label: 'Preparing', icon: FiPackage, color: 'text-indigo-500', bg: 'bg-indigo-50' },
    ready_for_pickup: { label: 'Ready', icon: FiPackage, color: 'text-yellow-500', bg: 'bg-yellow-50' },
    picked_up: { label: 'Picked Up', icon: FiTruck, color: 'text-purple-500', bg: 'bg-purple-50' },
    on_the_way: { label: 'On The Way', icon: FiTruck, color: 'text-blue-500', bg: 'bg-blue-50' },
    delivered: { label: 'Delivered', icon: FiCheckCircle, color: 'text-green-500', bg: 'bg-green-50' },
    cancelled: { label: 'Cancelled', icon: FiXCircle, color: 'text-red-500', bg: 'bg-red-50' }
};

const CustomerDashboard = () => {
    const { data, isLoading, refetch } = useGetMyOrdersQuery(undefined, {
        refetchOnMountOrArgChange: true
    });
    const { socket, isConnected } = useSocket();

    useEffect(() => {
        if (socket && isConnected) {
            const handleStatusUpdate = (update) => {
                const config = STATUS_CONFIG[update.status];
                if (config) {
                    toast.success(`Order #${update.orderId.substring(update.orderId.length - 6).toUpperCase()} is now ${config.label}!`);
                }
                refetch();
            };

            socket.on('status_update', handleStatusUpdate);

            return () => {
                socket.off('status_update', handleStatusUpdate);
            };
        }
    }, [socket, isConnected, refetch]);

    if (isLoading) return <Loader fullScreen />;

    const orders = data?.data || [];
    const activeOrders = orders.filter(o => !['delivered', 'cancelled'].includes(o.status));
    const pastOrders = orders.filter(o => ['delivered', 'cancelled'].includes(o.status));

    return (
        <div className="min-h-screen bg-gray-50 !py-12 !px-4 sm:!px-6 lg:!px-8 !pt-24">
            <div className="max-w-4xl !mx-auto !space-y-8">

                <div className="bg-white !p-8 rounded-2xl shadow-sm !border !border-gray-100 flex justify-between items-center">
                    <div>
                        <h1 className="text-3xl font-bold text-gray-900 !mb-2">My Dashboard</h1>
                        <p className="text-gray-500">Track your active orders and view your history.</p>
                    </div>
                </div>

                {/* Active Orders Section */}
                <div className="space-y-4">
                    <h2 className="text-xl font-bold text-gray-800">Active Orders ({activeOrders.length})</h2>

                    {activeOrders.length === 0 ? (
                        <div className="bg-white !p-8 text-center rounded-2xl !border !border-gray-100 shadow-sm text-gray-500">
                            No active orders right now. Time to fetch some food!
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {activeOrders.map(order => {
                                const StatusIcon = STATUS_CONFIG[order.status]?.icon || FiClock;
                                return (
                                    <div key={order._id} className="bg-white !p-6 rounded-2xl shadow-sm !border !border-gray-100 flex flex-col md:flex-row !gap-6 md:items-center">
                                        <div className="flex-1">
                                            <div className="flex justify-between items-start !mb-2">
                                                <h3 className="font-bold text-lg text-gray-900">{order.restaurant?.name}</h3>
                                                <span className={`!px-3 !py-1 rounded-full text-xs font-bold flex items-center !gap-1.5 ${STATUS_CONFIG[order.status]?.bg} ${STATUS_CONFIG[order.status]?.color}`}>
                                                    <StatusIcon size={14} />
                                                    {STATUS_CONFIG[order.status]?.label}
                                                </span>
                                            </div>
                                            <p className="text-sm font-mono text-gray-500 !mb-3 block">
                                                Order #{order._id.substring(order._id.length - 6).toUpperCase()}
                                            </p>
                                            <div className="text-sm text-gray-600 line-clamp-1">
                                                {order.items.map(i => `${i.quantity}x ${i.name}`).join(', ')}
                                            </div>
                                        </div>

                                        <div className="shrink-0 text-right !border-t md:!border-t-0 md:!border-l !border-gray-100 !pt-4 md:!pt-0 md:!pl-6">
                                            <p className="text-xs text-gray-500 !mb-1">Total Amount</p>
                                            <p className="text-xl font-bold text-primary">Rs. {order.totalAmount}</p>
                                        </div>
                                    </div>
                                )
                            })}
                        </div>
                    )}
                </div>

                {/* Past Orders Section */}
                <div className="!space-y-4 !pt-8 !border-t !border-gray-200">
                    <h2 className="text-xl font-bold text-gray-800">Past Orders</h2>

                    {pastOrders.length === 0 ? (
                        <div className="text-gray-500 italic text-sm">No past orders found.</div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 !gap-4">
                            {pastOrders.slice(0, 10).map(order => (
                                <div key={order._id} className="bg-white !p-4 rounded-xl !border !border-gray-100 opacity-80 hover:opacity-100 transition-opacity">
                                    <div className="flex justify-between !mb-2">
                                        <h4 className="font-bold text-gray-900 truncate !pr-2">{order.restaurant?.name}</h4>
                                        <span className={`text-xs font-bold !px-2 !py-0.5 rounded ${order.status === 'delivered' ? 'bg-green-50 text-green-600' : 'bg-red-50 text-red-600'}`}>
                                            {order.status === 'delivered' ? 'Delivered' : 'Cancelled'}
                                        </span>
                                    </div>
                                    <p className="text-xs text-gray-500 !mb-2">
                                        {new Date(order.createdAt).toLocaleDateString()}
                                    </p>
                                    <p className="font-bold text-gray-800 text-sm">Rs. {order.totalAmount}</p>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

            </div>
        </div>
    );
};

export default CustomerDashboard;
