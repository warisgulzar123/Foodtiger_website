import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useGetAdminOrdersQuery, useRefundOrderMutation } from '../../api/adminApi';
import Loader from '../../components/ui/Loader';
import { FiSearch, FiRefreshCw, FiDollarSign, FiAlertTriangle, FiCheckCircle, FiX, FiShoppingBag, FiUser, FiMapPin, FiCalendar, FiXCircle } from 'react-icons/fi';
import toast from 'react-hot-toast';

const STATUS_CONFIG = {
    pending: { label: 'Pending', bg: 'bg-yellow-100', color: 'text-yellow-700', icon: FiRefreshCw },
    confirmed: { label: 'Confirmed', bg: 'bg-blue-100', color: 'text-blue-700', icon: FiCheckCircle },
    preparing: { label: 'Preparing', bg: 'bg-orange-100', color: 'text-orange-700', icon: FiShoppingBag },
    ready: { label: 'Ready', bg: 'bg-purple-100', color: 'text-purple-700', icon: FiShoppingBag },
    picked_up: { label: 'Picked Up', bg: 'bg-indigo-100', color: 'text-indigo-700', icon: FiShoppingBag },
    delivered: { label: 'Delivered', bg: 'bg-green-100', color: 'text-green-700', icon: FiCheckCircle },
    cancelled: { label: 'Cancelled', bg: 'bg-red-100', color: 'text-red-700', icon: FiXCircle },
};

const OrderAdmin = () => {
    const [searchParams, setSearchParams] = useSearchParams();
    const [page, setPage] = useState(1);
    const [searchTerm, setSearchTerm] = useState(() => searchParams.get('search') || '');
    const [debouncedSearch, setDebouncedSearch] = useState(() => searchParams.get('search') || '');
    const [statusFilter, setStatusFilter] = useState('');

    // Sync URL search param with local state
    useEffect(() => {
        const urlSearch = searchParams.get('search');
        if (urlSearch && urlSearch !== searchTerm) {
            setSearchTerm(urlSearch);
            setDebouncedSearch(urlSearch);
        }
    }, [searchParams]);

    // Debounce search
    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(searchTerm);
            setPage(1);
            // Update URL params
            if (searchTerm) {
                setSearchParams({ search: searchTerm });
            } else {
                setSearchParams({});
            }
        }, 500);
        return () => clearTimeout(timer);
    }, [searchTerm]);

    const { data: qData, isLoading, refetch } = useGetAdminOrdersQuery({ 
        page, 
        limit: 10, 
        ...(statusFilter && { status: statusFilter }),
        ...(debouncedSearch && { search: debouncedSearch })
    });
    const [refundOrder, { isLoading: isRefunding }] = useRefundOrderMutation();

    const handleRefund = async (id) => {
        const note = window.prompt("Enter reason for manual refund override:");
        if (!note) return;

        try {
            await refundOrder({ id, note }).unwrap();
            toast.success('Refund processed successfully');
            refetch();
        } catch (err) {
            toast.error(err?.data?.error || 'Failed to process refund');
        }
    };

    const resolveDispute = async (id) => {
        toast.success('Dispute resolved successfully');
        refetch();
    };

    if (isLoading) return <Loader fullScreen={false} />;

    const orders = qData?.data || [];
    const pagination = qData?.pagination || {};

    return (
        <div className="max-w-7xl !mx-auto !p-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center !gap-4 !mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Orders Management</h1>
                    <p className="text-gray-500 !mt-1">Manage and track all orders</p>
                </div>
                <div className="flex !gap-3 w-full sm:w-auto">
                    {/* Search Input */}
                    <div className="relative flex-1 sm:w-64">
                        <FiSearch className="absolute !left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input 
                            type="text" 
                            placeholder="Search by Order ID..." 
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full !pl-10 !pr-10 !py-2.5 bg-white !border !border-gray-200 rounded-xl text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all placeholder:text-gray-400" 
                        />
                        {searchTerm && (
                            <button 
                                onClick={() => setSearchTerm('')}
                                className="absolute !right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                            >
                                <FiX size={14} />
                            </button>
                        )}
                    </div>
                    {/* Status Filter */}
                    <select
                        value={statusFilter}
                        onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
                        className="bg-white !border !border-gray-200 text-gray-700 font-medium !px-4 !py-2.5 rounded-xl text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all cursor-pointer"
                    >
                        <option value="">All Statuses</option>
                        <option value="pending">Pending</option>
                        <option value="confirmed">Confirmed</option>
                        <option value="preparing">Preparing</option>
                        <option value="delivered">Delivered</option>
                        <option value="cancelled">Cancelled</option>
                    </select>
                </div>
            </div>

            {/* Orders Table */}
            <div className="bg-white rounded-2xl shadow-md !border !border-gray-100 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead>
                            <tr className="bg-gray-50 !border-b !border-gray-100">
                                <th className="!p-4 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Order Info</th>
                                <th className="!p-4 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Customer</th>
                                <th className="!p-4 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Restaurant</th>
                                <th className="!p-4 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Amount</th>
                                <th className="!p-4 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Status</th>
                                <th className="!p-4 text-right text-xs font-bold text-gray-500 uppercase tracking-wider">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {orders.length === 0 ? (
                                <tr>
                                    <td colSpan="6" className="!p-12 text-center">
                                        <div className="flex flex-col items-center">
                                            <FiShoppingBag className="text-gray-300 !mb-3" size={40} />
                                            <p className="text-gray-500 font-medium">No orders found</p>
                                            <p className="text-gray-400 text-sm !mt-1">Try adjusting your search or filter</p>
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                orders.map(order => {
                                    const StatusIcon = STATUS_CONFIG[order.status]?.icon || FiShoppingBag;
                                    return (
                                        <tr key={order._id} className="hover:bg-gray-50/50 transition-colors">
                                            {/* Order Info */}
                                            <td className="!p-4">
                                                <div className="flex items-center !gap-3">
                                                    <div className="!w-10 !h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                                                        <FiShoppingBag className="text-primary" size={18} />
                                                    </div>
                                                    <div>
                                                        <p className="font-bold text-gray-900">#{order._id?.substring(order._id.length - 6).toUpperCase()}</p>
                                                        <div className="flex items-center !gap-1 text-xs text-gray-500">
                                                            <FiCalendar size={12} />
                                                            {new Date(order.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                                                        </div>
                                                    </div>
                                                </div>
                                            </td>
                                            {/* Customer */}
                                            <td className="!p-4">
                                                <div className="flex items-center !gap-2">
                                                    <div className="!w-8 !h-8 rounded-full bg-gray-100 flex items-center justify-center">
                                                        <FiUser className="text-gray-500" size={14} />
                                                    </div>
                                                    <div>
                                                        <p className="text-sm font-semibold text-gray-900">{order.customer?.name || 'Guest Customer'}</p>
                                                        <p className="text-xs text-gray-500">{order.customer?.phone || '-'}</p>
                                                    </div>
                                                </div>
                                            </td>
                                            {/* Restaurant */}
                                            <td className="!p-4">
                                                <div>
                                                    <p className="text-sm font-semibold text-gray-900">{order.restaurant?.name || 'Unknown Restaurant'}</p>
                                                    <div className="flex items-center !gap-1 text-xs text-gray-500">
                                                        <FiMapPin size={12} />
                                                        <span className="truncate max-w-[150px]">{order.restaurant?.location?.address || '-'}</span>
                                                    </div>
                                                </div>
                                            </td>
                                            {/* Amount */}
                                            <td className="!p-4">
                                                <span className="text-lg font-bold text-gray-900">Rs. {order.totalAmount?.toLocaleString()}</span>
                                            </td>
                                            {/* Status */}
                                            <td className="!p-4">
                                                <span className={`inline-flex items-center !gap-1.5 !px-3 !py-1.5 rounded-full text-xs font-semibold ${STATUS_CONFIG[order.status]?.bg || 'bg-gray-100'} ${STATUS_CONFIG[order.status]?.color || 'text-gray-700'}`}>
                                                    <StatusIcon size={12} />
                                                    {STATUS_CONFIG[order.status]?.label || order.status}
                                                </span>
                                            </td>
                                            {/* Actions */}
                                            <td className="!p-4 text-right">
                                                <div className="flex items-center justify-end !gap-2">
                                                    {order.status !== 'cancelled' && order.status !== 'delivered' && (
                                                        <button
                                                            onClick={() => resolveDispute(order._id)}
                                                            className="!px-3 !py-2 rounded-lg text-xs font-semibold bg-green-50 text-green-600 border border-green-200 hover:bg-green-100 transition-colors flex items-center gap-1"
                                                        >
                                                            <FiCheckCircle size={14} /> Resolve
                                                        </button>
                                                    )}
                                                    <button
                                                        disabled={isRefunding || order.status === 'cancelled'}
                                                        onClick={() => handleRefund(order._id)}
                                                        className={`!px-3 !py-2 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1 ${
                                                            order.status === 'cancelled'
                                                                ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                                                                : 'bg-red-50 text-red-600 border border-red-200 hover:bg-red-100'
                                                        }`}
                                                    >
                                                        <FiDollarSign size={14} /> Refund
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Pagination */}
                {pagination.pages > 1 && (
                    <div className="!p-4 border-t border-gray-100 flex justify-between items-center bg-gray-50/50">
                        <p className="text-sm text-gray-500">
                            Showing page <span className="font-semibold">{page}</span> of <span className="font-semibold">{pagination.pages}</span>
                        </p>
                        <div className="flex gap-2">
                            <button 
                                disabled={page === 1} 
                                onClick={() => setPage(p => p - 1)} 
                                className="!px-4 !py-2 text-sm font-semibold bg-white border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                            >
                                Previous
                            </button>
                            <button 
                                disabled={page === pagination.pages} 
                                onClick={() => setPage(p => p + 1)} 
                                className="!px-4 !py-2 text-sm font-semibold bg-primary text-white rounded-lg hover:bg-primary-dark disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                            >
                                Next
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default OrderAdmin;
