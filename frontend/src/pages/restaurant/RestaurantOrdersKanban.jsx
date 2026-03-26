import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
    FiClock, FiDollarSign, FiUser, FiPhone, FiMapPin, 
    FiMessageSquare, FiCheck, FiX, FiAlertCircle, FiChevronRight,
    FiVolume2, FiVolumeX, FiShoppingBag, FiLoader
} from 'react-icons/fi';
import { useGetLiveOrdersQuery, useAcceptOrderMutation, 
         useRejectOrderMutation, useStartPreparingMutation, 
         useMarkReadyMutation, useGetOrderDetailsQuery } from '../../api/restaurantDashboardApi';
import { useSocket } from '../../context/SocketContext';
import toast from 'react-hot-toast';
import Loader from '../../components/ui/Loader';

// Order status configuration - Foodpanda style colors
const STATUS_CONFIG = {
    placed: { 
        label: 'NEW', 
        color: 'bg-blue-600', 
        textColor: 'text-blue-700', 
        bgColor: 'bg-blue-50',
        headerColor: 'bg-gradient-to-r from-blue-600 to-blue-500',
        borderColor: 'border-blue-200'
    },
    confirmed: { 
        label: 'CONFIRMED', 
        color: 'bg-amber-500', 
        textColor: 'text-amber-700', 
        bgColor: 'bg-amber-50',
        headerColor: 'bg-gradient-to-r from-amber-500 to-yellow-500',
        borderColor: 'border-amber-200'
    },
    preparing: { 
        label: 'PREPARING', 
        color: 'bg-orange-500', 
        textColor: 'text-orange-700', 
        bgColor: 'bg-orange-50',
        headerColor: 'bg-gradient-to-r from-orange-500 to-orange-400',
        borderColor: 'border-orange-200'
    },
    ready: { 
        label: 'READY FOR PICKUP', 
        color: 'bg-green-500', 
        textColor: 'text-green-700', 
        bgColor: 'bg-green-50',
        headerColor: 'bg-gradient-to-r from-green-500 to-emerald-500',
        borderColor: 'border-green-200'
    },
    picked_up: { 
        label: 'PICKED UP', 
        color: 'bg-purple-500', 
        textColor: 'text-purple-700', 
        bgColor: 'bg-purple-50',
        headerColor: 'bg-gradient-to-r from-purple-500 to-purple-400',
        borderColor: 'border-purple-200'
    }
};

// Timer constants
const NEW_ORDER_TIMEOUT = 120; // 2 minutes in seconds

const RestaurantOrdersKanban = () => {
    const [selectedOrder, setSelectedOrder] = useState(null);
    const [soundEnabled, setSoundEnabled] = useState(true);
    const [showRejectModal, setShowRejectModal] = useState(false);
    const [rejectReason, setRejectReason] = useState('');
    const [orderToReject, setOrderToReject] = useState(null);
    const [prepTime, setPrepTime] = useState(30);
    const [showPrepTimeModal, setShowPrepTimeModal] = useState(false);
    const [orderToAccept, setOrderToAccept] = useState(null);
    const [orderTimers, setOrderTimers] = useState({}); // Track timers for each order
    
    const audioRef = useRef(null);
    const { socket, isConnected } = useSocket();

    const { data: ordersData, isLoading, refetch } = useGetLiveOrdersQuery(undefined, {
        pollingInterval: 10000, // Poll every 10 seconds as backup
    });
    const [acceptOrder, { isLoading: isAccepting }] = useAcceptOrderMutation();
    const [rejectOrder, { isLoading: isRejecting }] = useRejectOrderMutation();
    const [startPreparing, { isLoading: isPrepping }] = useStartPreparingMutation();
    const [markReady, { isLoading: isMarkingReady }] = useMarkReadyMutation();

    const orders = ordersData?.data?.orders || [];
    const grouped = ordersData?.data?.grouped || {};

    // Initialize audio
    useEffect(() => {
        audioRef.current = new Audio('/sounds/new-order.mp3');
        audioRef.current.volume = 0.7;
    }, []);

    // Calculate time remaining for new orders
    const calculateTimeRemaining = useCallback((createdAt) => {
        const orderTime = new Date(createdAt).getTime();
        const now = Date.now();
        const elapsed = Math.floor((now - orderTime) / 1000);
        return Math.max(0, NEW_ORDER_TIMEOUT - elapsed);
    }, []);

    // Timer countdown for new orders
    useEffect(() => {
        const newOrders = grouped.new || [];
        
        const interval = setInterval(() => {
            setOrderTimers(prev => {
                const updated = { ...prev };
                newOrders.forEach(order => {
                    const timeRemaining = calculateTimeRemaining(order.createdAt);
                    updated[order._id] = timeRemaining;
                    
                    // Auto-reject if time expired
                    if (timeRemaining <= 0 && order.status === 'placed') {
                        handleAutoReject(order._id);
                    }
                });
                return updated;
            });
        }, 1000);

        return () => clearInterval(interval);
    }, [grouped.new, calculateTimeRemaining]);

    // Auto-reject expired orders
    const handleAutoReject = useCallback(async (orderId) => {
        try {
            await rejectOrder({ id: orderId, reason: 'Order expired - no response from restaurant' }).unwrap();
            toast.error(`Order #${orderId.slice(-6).toUpperCase()} auto-rejected (timeout)`);
            refetch();
        } catch (error) {
            console.error('Auto-reject failed:', error);
        }
    }, [rejectOrder, refetch]);

    // Socket listeners for real-time updates
    useEffect(() => {
        if (!socket || !isConnected) return;

        // Join restaurant room for targeted updates
        socket.emit('join_restaurant_room');

        socket.on('new_order', (order) => {
            // Play sound notification
            if (soundEnabled && audioRef.current) {
                audioRef.current.currentTime = 0;
                audioRef.current.play().catch(console.error);
            }

            // Browser notification
            if (Notification.permission === 'granted') {
                new Notification('🔔 New Order!', {
                    body: `Order #${order.orderCode || order._id?.slice(-6)} - Rs.${order.total || order.totalAmount}`,
                    icon: '/logo.png',
                    tag: order._id,
                    requireInteraction: true
                });
            }

            toast.success(`New order received!`, {
                duration: 5000,
                icon: '🔔'
            });

            // Initialize timer for new order
            setOrderTimers(prev => ({
                ...prev,
                [order._id]: NEW_ORDER_TIMEOUT
            }));

            refetch();
        });

        socket.on('order_updated', (data) => {
            refetch();
        });

        socket.on('order_cancelled', (data) => {
            toast(`Order #${data.orderId?.slice(-6)} cancelled`, { icon: '❌' });
            refetch();
        });

        // Request notification permission
        if ('Notification' in window && Notification.permission === 'default') {
            Notification.requestPermission();
        }

        return () => {
            socket.off('new_order');
            socket.off('order_updated');
            socket.off('order_cancelled');
            socket.emit('leave_restaurant_room');
        };
    }, [socket, isConnected, soundEnabled, refetch]);

    const handleAcceptOrder = useCallback((orderId) => {
        if (!orderId) {
            toast.error('Invalid order ID');
            return;
        }
        setOrderToAccept(orderId);
        setShowPrepTimeModal(true);
    }, []);

    const confirmAccept = useCallback(async () => {
        if (!orderToAccept) return;
        
        try {
            await acceptOrder({ id: orderToAccept, estimatedPrepTime: prepTime }).unwrap();
            toast.success('Order accepted!');
            setShowPrepTimeModal(false);
            setOrderToAccept(null);
            setPrepTime(30);
            // Clear timer
            setOrderTimers(prev => {
                const updated = { ...prev };
                delete updated[orderToAccept];
                return updated;
            });
            refetch();
        } catch (error) {
            toast.error(error?.data?.message || 'Failed to accept order');
        }
    }, [orderToAccept, prepTime, acceptOrder, refetch]);

    const handleRejectOrder = useCallback(async () => {
        if (!orderToReject) return;
        if (!rejectReason.trim()) {
            toast.error('Please provide a reason');
            return;
        }

        try {
            await rejectOrder({ id: orderToReject, reason: rejectReason }).unwrap();
            toast.success('Order rejected');
            setShowRejectModal(false);
            setOrderToReject(null);
            setRejectReason('');
            setOrderTimers(prev => {
                const updated = { ...prev };
                delete updated[orderToReject];
                return updated;
            });
            refetch();
        } catch (error) {
            toast.error(error?.data?.message || 'Failed to reject order');
        }
    }, [orderToReject, rejectReason, rejectOrder, refetch]);

    const handleStartPreparing = useCallback(async (orderId) => {
        if (!orderId) {
            toast.error('Invalid order ID');
            return;
        }
        try {
            await startPreparing(orderId).unwrap();
            toast.success('Preparation started');
            refetch();
        } catch (error) {
            toast.error(error?.data?.message || 'Failed to update status');
        }
    }, [startPreparing, refetch]);

    const handleMarkReady = useCallback(async (orderId) => {
        if (!orderId) {
            toast.error('Invalid order ID');
            return;
        }
        try {
            await markReady(orderId).unwrap();
            toast.success('Order marked as ready for pickup!');
            refetch();
        } catch (error) {
            toast.error(error?.data?.message || 'Failed to update status');
        }
    }, [markReady, refetch]);

    const formatTimeAgo = useCallback((date) => {
        if (!date) return 'N/A';
        const now = new Date();
        const then = new Date(date);
        const diff = Math.floor((now - then) / 1000);

        if (diff < 60) return `${diff}s ago`;
        if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
        return `${Math.floor(diff / 3600)}h ago`;
    }, []);

    // Memoize columns to prevent unnecessary re-renders
    const columns = useMemo(() => [
        { 
            key: 'new', 
            title: 'NEW', 
            status: 'placed', 
            orders: grouped.new || [],
            icon: FiShoppingBag,
            headerClass: 'bg-gradient-to-r from-blue-600 to-blue-500'
        },
        { 
            key: 'confirmed', 
            title: 'CONFIRMED', 
            status: 'confirmed', 
            orders: (grouped.preparing || []).filter(o => o.status === 'confirmed'),
            icon: FiCheck,
            headerClass: 'bg-gradient-to-r from-amber-500 to-yellow-500'
        },
        { 
            key: 'preparing', 
            title: 'PREPARING', 
            status: 'preparing', 
            orders: (grouped.preparing || []).filter(o => o.status === 'preparing'),
            icon: FiLoader,
            headerClass: 'bg-gradient-to-r from-orange-500 to-orange-400'
        },
        { 
            key: 'ready', 
            title: 'READY FOR PICKUP', 
            status: 'ready', 
            orders: grouped.ready || [],
            icon: FiCheck,
            headerClass: 'bg-gradient-to-r from-green-500 to-emerald-500'
        }
    ], [grouped]);

    if (isLoading) return <Loader />;

    return (
        <div className="h-[calc(100vh-80px)] flex flex-col bg-gray-50">
            {/* Header */}
            <div className="bg-white !border-b !border-gray-200 !px-6 !py-4 flex items-center justify-between">
                <div>
                    <h1 className="text-xl font-bold text-gray-900">Order Management</h1>
                    <p className="text-sm text-gray-500">Real-time order tracking</p>
                </div>
                <div className="flex items-center gap-4">
                    {/* Sound Toggle */}
                    <button
                        onClick={() => setSoundEnabled(!soundEnabled)}
                        className={`!p-2 rounded-lg transition-colors ${
                            soundEnabled ? 'bg-primary/10 text-primary' : 'bg-gray-100 text-gray-400'
                        }`}
                        title={soundEnabled ? 'Sound On' : 'Sound Off'}
                    >
                        {soundEnabled ? <FiVolume2 size={20} /> : <FiVolumeX size={20} />}
                    </button>
                    
                    {/* Order Count */}
                    <div className="bg-primary/10 !px-4 !py-2 rounded-lg">
                        <span className="text-primary font-bold">{orders.length}</span>
                        <span className="text-gray-500 text-sm !ml-1">active orders</span>
                    </div>
                </div>
            </div>

            {/* Kanban Board - Foodpanda Style */}
            <div className="flex-1 overflow-x-auto !p-4 sm:!p-6">
                <div className="flex !gap-4 h-full min-w-max !pb-4">
                    {columns.map((column) => (
                        <div
                            key={column.key}
                            className="w-72 sm:w-80 flex flex-col bg-white/50 backdrop-blur rounded-2xl shadow-sm !border !border-gray-100"
                        >
                            {/* Column Header - Colored Gradient */}
                            <div className={`${column.headerClass} !p-4 rounded-t-2xl`}>
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <column.icon className="text-white" size={18} />
                                        <h3 className="font-bold text-white tracking-wide">{column.title}</h3>
                                    </div>
                                    <span className="bg-white/20 text-white !px-3 !py-1 rounded-full text-sm font-bold backdrop-blur">
                                        {column.orders.length}
                                    </span>
                                </div>
                            </div>

                            {/* Orders - Horizontally Scrollable */}
                            <div className="flex-1 overflow-y-auto !p-3 !space-y-3">
                                <AnimatePresence mode="popLayout">
                                    {column.orders.map((order) => (
                                        <OrderCard
                                            key={order._id}
                                            order={order}
                                            timer={orderTimers[order._id]}
                                            onClick={() => setSelectedOrder(order)}
                                            onAccept={() => handleAcceptOrder(order._id)}
                                            onReject={() => {
                                                setOrderToReject(order._id);
                                                setShowRejectModal(true);
                                            }}
                                            onStartPreparing={() => handleStartPreparing(order._id)}
                                            onMarkReady={() => handleMarkReady(order._id)}
                                            formatTimeAgo={formatTimeAgo}
                                            column={column.key}
                                            isAccepting={isAccepting && orderToAccept === order._id}
                                        />
                                    ))}
                                </AnimatePresence>
                                {column.orders.length === 0 && (
                                    <div className="text-center text-gray-400 !py-12">
                                        <FiShoppingBag size={32} className="!mx-auto !mb-2 opacity-30" />
                                        <p className="text-sm font-medium">No orders</p>
                                    </div>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Order Details Modal */}
            <AnimatePresence>
                {selectedOrder && (
                    <OrderDetailsModal
                        order={selectedOrder}
                        onClose={() => setSelectedOrder(null)}
                        onAccept={() => {
                            setSelectedOrder(null);
                            handleAcceptOrder(selectedOrder._id);
                        }}
                        onReject={() => {
                            setSelectedOrder(null);
                            setOrderToReject(selectedOrder._id);
                            setShowRejectModal(true);
                        }}
                        formatTimeAgo={formatTimeAgo}
                    />
                )}
            </AnimatePresence>

            {/* Prep Time Modal */}
            <AnimatePresence>
                {showPrepTimeModal && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
                        onClick={() => setShowPrepTimeModal(false)}
                    >
                        <motion.div
                            initial={{ scale: 0.95 }}
                            animate={{ scale: 1 }}
                            exit={{ scale: 0.95 }}
                            className="bg-white rounded-2xl p-6 max-w-sm w-full"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <h3 className="text-lg font-bold text-gray-900 mb-4">Estimated Preparation Time</h3>
                            
                            <div className="mb-6">
                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                    Minutes
                                </label>
                                <div className="flex items-center gap-4">
                                    <input
                                        type="range"
                                        min="10"
                                        max="60"
                                        step="5"
                                        value={prepTime}
                                        onChange={(e) => setPrepTime(parseInt(e.target.value))}
                                        className="flex-1"
                                    />
                                    <span className="!w-16 text-center font-bold text-primary text-xl">
                                        {prepTime}m
                                    </span>
                                </div>
                            </div>

                            <div className="flex gap-3">
                                <button
                                    onClick={() => setShowPrepTimeModal(false)}
                                    className="flex-1 py-3 border border-gray-200 rounded-xl font-medium hover:bg-gray-50"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={confirmAccept}
                                    className="flex-1 py-3 bg-primary text-white rounded-xl font-bold hover:bg-primary-dark"
                                >
                                    Accept Order
                                </button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Reject Modal */}
            <AnimatePresence>
                {showRejectModal && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
                        onClick={() => setShowRejectModal(false)}
                    >
                        <motion.div
                            initial={{ scale: 0.95 }}
                            animate={{ scale: 1 }}
                            exit={{ scale: 0.95 }}
                            className="bg-white rounded-2xl p-6 max-w-sm w-full"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <h3 className="text-lg font-bold text-gray-900 mb-4">Reject Order</h3>
                            
                            <div className="mb-6">
                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                    Reason *
                                </label>
                                <textarea
                                    value={rejectReason}
                                    onChange={(e) => setRejectReason(e.target.value)}
                                    rows={3}
                                    className="!w-full !px-4 !py-3 !border !border-gray-200 rounded-xl resize-none"
                                    placeholder="e.g., Item out of stock, Kitchen closing..."
                                />
                            </div>

                            <div className="flex gap-3">
                                <button
                                    onClick={() => {
                                        setShowRejectModal(false);
                                        setRejectReason('');
                                    }}
                                    className="flex-1 py-3 border border-gray-200 rounded-xl font-medium hover:bg-gray-50"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleRejectOrder}
                                    className="flex-1 !py-3 bg-red-500 text-white rounded-xl font-bold hover:bg-red-600"
                                >
                                    Reject
                                </button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};

// Order Card Component - Foodpanda Style
const OrderCard = ({ order, timer, onClick, onAccept, onReject, onStartPreparing, onMarkReady, formatTimeAgo, column, isAccepting }) => {
    const status = STATUS_CONFIG[order.status] || STATUS_CONFIG.placed;
    const isUrgent = column === 'new' && timer !== undefined && timer <= 30;
    const isExpired = timer !== undefined && timer <= 0;
    
    // Circular timer progress
    const timerProgress = timer !== undefined ? (timer / NEW_ORDER_TIMEOUT) * 100 : 100;
    const circumference = 2 * Math.PI * 18;
    const strokeDashoffset = circumference - (timerProgress / 100) * circumference;
    
    return (
        <motion.div
            layout
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9, x: -50 }}
            className={`bg-white rounded-xl shadow-sm overflow-hidden cursor-pointer hover:shadow-lg transition-all duration-200 ${
                isUrgent ? 'ring-2 ring-red-400 animate-pulse' : 'border border-gray-100'
            }`}
            onClick={onClick}
        >
            {/* Header with Timer */}
            <div className={`!p-3 flex items-center justify-between ${
                isUrgent ? 'bg-red-50' : column === 'new' ? 'bg-blue-50' : 'bg-gray-50'
            }`}>
                <div className="flex items-center !gap-3">
                    {/* Circular Timer for NEW orders */}
                    {column === 'new' && timer !== undefined && (
                        <div className="relative shrink-0">
                            <svg width="40" height="40" className="transform -rotate-90">
                                <circle
                                    cx="20" cy="20" r="18"
                                    stroke="#e5e7eb"
                                    strokeWidth="3"
                                    fill="none"
                                />
                                <circle
                                    cx="20" cy="20" r="18"
                                    stroke={isUrgent ? '#ef4444' : '#3b82f6'}
                                    strokeWidth="3"
                                    fill="none"
                                    strokeDasharray={circumference}
                                    strokeDashoffset={strokeDashoffset}
                                    strokeLinecap="round"
                                    className="transition-all duration-1000"
                                />
                            </svg>
                            <div className="absolute inset-0 flex items-center justify-center">
                                <span className={`text-xs font-black ${isUrgent ? 'text-red-500' : 'text-blue-600'}`}>
                                    {Math.max(0, timer)}
                                </span>
                            </div>
                        </div>
                    )}
                    <div>
                        <span className="font-black text-gray-900">#{order.orderCode || order._id?.slice(-6)?.toUpperCase()}</span>
                        <span className="text-xs text-gray-400 ml-2">{formatTimeAgo(order.createdAt)}</span>
                    </div>
                </div>
                <span className={`!px-2 !py-0.5 rounded-full text-xs font-bold ${status.bgColor} ${status.textColor}`}>
                    {status.label}
                </span>
            </div>

            {/* Urgent Warning */}
            {isUrgent && timer > 0 && (
                <div className="bg-red-100 !px-3 !py-1.5 flex items-center !gap-2 !border-b !border-red-200">
                    <FiAlertCircle className="text-red-500" size={12} />
                    <span className="text-xs text-red-600 font-bold">HURRY! {timer}s remaining</span>
                </div>
            )}

            {/* Body */}
            <div className="!p-3">
                {/* Customer */}
                <div className="flex items-center !gap-2 !mb-2">
                    <div className="!w-7 !h-7 rounded-full bg-gray-100 flex items-center justify-center">
                        <FiUser size={12} className="text-gray-500" />
                    </div>
                    <span className="text-sm font-semibold text-gray-900">{order.customerId?.name || order.customer?.name || 'Customer'}</span>
                </div>

                {/* Items Preview */}
                <div className="bg-gray-50 rounded-lg !p-2 !mb-2">
                    {order.items?.slice(0, 2).map((item, i) => (
                        <div key={i} className="flex justify-between text-xs text-gray-600 !mb-0.5">
                            <span className="font-medium">{item.quantity}x {item.name}</span>
                            <span className="text-gray-400">Rs.{item.itemTotal || item.totalPrice}</span>
                        </div>
                    ))}
                    {order.items?.length > 2 && (
                        <div className="text-xs text-primary font-medium !mt-1">+{order.items.length - 2} more items</div>
                    )}
                </div>

                {/* Special Instructions */}
                {order.specialInstructions && (
                    <div className="bg-yellow-50 !border-l-2 !border-yellow-400 rounded-r-lg !p-2 !mb-2">
                        <p className="text-xs text-yellow-700">
                            <strong>Note:</strong> {order.specialInstructions}
                        </p>
                    </div>
                )}

                {/* Total & Payment */}
                <div className="flex items-center justify-between !pt-2 !border-t !border-gray-100">
                    <span className="font-black text-lg text-gray-900">Rs. {order.total || order.totalAmount}</span>
                    <span className={`text-xs !px-2.5 !py-1 rounded-full font-bold ${
                        order.paymentMethod === 'cod' 
                            ? 'bg-green-100 text-green-700' 
                            : 'bg-blue-100 text-blue-700'
                    }`}>
                        {order.paymentMethod === 'cod' ? '💵 COD' : '✓ Paid'}
                    </span>
                </div>
            </div>

            {/* Actions - NEW Column */}
            {column === 'new' && !isExpired && (
                <div className="!p-2 !border-t !border-gray-100 flex !gap-2 bg-gray-50">
                    <button
                        onClick={(e) => { e.stopPropagation(); onReject(); }}
                        disabled={isAccepting}
                        className="flex-1 !py-2.5 bg-white !border-2 !border-gray-200 text-gray-600 rounded-xl text-sm font-bold hover:bg-gray-100 hover:border-gray-300 transition-all disabled:opacity-50"
                    >
                        <FiX className="inline mr-1" size={14} />
                        Reject
                    </button>
                    <button
                        onClick={(e) => { e.stopPropagation(); onAccept(); }}
                        disabled={isAccepting}
                        className="flex-1 !py-2.5 bg-primary text-white rounded-xl text-sm font-bold hover:bg-primary-dark transition-all shadow-sm disabled:opacity-50 flex items-center justify-center !gap-1"
                    >
                        {isAccepting ? (
                            <>
                                <div className="!w-4 !h-4 !border-2 !border-white !border-t-transparent rounded-full animate-spin" />
                                Accepting...
                            </>
                        ) : (
                            <>
                                <FiCheck size={14} />
                                Accept
                            </>
                        )}
                    </button>
                </div>
            )}

            {/* Actions - CONFIRMED Column */}
            {column === 'confirmed' && (
                <div className="p-2 border-t border-gray-100 bg-gray-50">
                    <button
                        onClick={(e) => { e.stopPropagation(); onStartPreparing(); }}
                        className="!w-full !py-2.5 bg-orange-500 text-white rounded-xl text-sm font-bold hover:bg-orange-600 transition-all shadow-sm flex items-center justify-center !gap-2"
                    >
                        <FiLoader size={14} />
                        Start Preparing
                    </button>
                </div>
            )}

            {/* Actions - PREPARING Column */}
            {column === 'preparing' && (
                <div className="p-2 border-t border-gray-100 bg-gray-50">
                    <button
                        onClick={(e) => { e.stopPropagation(); onMarkReady(); }}
                        className="!w-full !py-2.5 bg-green-500 text-white rounded-xl text-sm font-bold hover:bg-green-600 transition-all shadow-sm flex items-center justify-center !gap-2"
                    >
                        <FiCheck size={14} />
                        Mark Ready for Pickup
                    </button>
                </div>
            )}

            {/* Actions - READY Column */}
            {column === 'ready' && (
                <div className="p-2 border-t border-gray-100 bg-gray-50">
                    {order.riderId || order.rider ? (
                        <div className="flex items-center !gap-2 bg-purple-50 rounded-lg !p-2">
                            <div className="!w-8 !h-8 rounded-full bg-purple-200 flex items-center justify-center">
                                <FiUser size={14} className="text-purple-600" />
                            </div>
                            <div className="flex-1">
                                <p className="text-xs font-bold text-gray-900">{order.riderId?.name || order.rider?.name || 'Rider Assigned'}</p>
                                <p className="text-xs text-gray-500">Waiting for pickup</p>
                            </div>
                        </div>
                    ) : (
                        <div className="flex items-center !gap-2 bg-yellow-50 rounded-lg !p-2">
                            <FiAlertCircle className="text-yellow-500" size={16} />
                            <p className="text-xs text-yellow-700 font-medium">Finding nearby rider...</p>
                        </div>
                    )}
                </div>
            )}
        </motion.div>
    );
};

// Order Details Modal
const OrderDetailsModal = ({ order, onClose, onAccept, onReject, formatTimeAgo }) => {
    const status = STATUS_CONFIG[order.status] || STATUS_CONFIG.placed;

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
            onClick={onClose}
        >
            <motion.div
                initial={{ scale: 0.95 }}
                animate={{ scale: 1 }}
                exit={{ scale: 0.95 }}
                className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div className="p-6 border-b border-gray-100 sticky top-0 bg-white rounded-t-2xl">
                    <div className="flex items-center justify-between">
                        <div>
                            <h2 className="text-xl font-bold text-gray-900">
                                Order #{order.orderCode || order._id.slice(-6)}
                            </h2>
                            <p className="text-sm text-gray-500">{formatTimeAgo(order.createdAt)}</p>
                        </div>
                        <span className={`px-3 py-1 rounded-full text-sm font-bold ${status.bgColor} ${status.textColor}`}>
                            {status.label}
                        </span>
                    </div>
                </div>

                {/* Content */}
                <div className="p-6 space-y-6">
                    {/* Customer Info */}
                    <div>
                        <h3 className="text-sm font-bold text-gray-500 uppercase mb-3">Customer</h3>
                        <div className="space-y-2">
                            <div className="flex items-center gap-2">
                                <FiUser className="text-gray-400" />
                                <span>{order.customerId?.name || 'Customer'}</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <FiPhone className="text-gray-400" />
                                <a href={`tel:${order.customerId?.phone}`} className="text-primary hover:underline">
                                    {order.customerId?.phone || 'N/A'}
                                </a>
                            </div>
                            <div className="flex items-start gap-2">
                                <FiMapPin className="text-gray-400 mt-1" />
                                <span className="text-sm">{order.deliveryAddress?.address || 'Address'}</span>
                            </div>
                        </div>
                    </div>

                    {/* Items */}
                    <div>
                        <h3 className="text-sm font-bold text-gray-500 uppercase mb-3">Order Items</h3>
                        <div className="space-y-3">
                            {order.items?.map((item, i) => (
                                <div key={i} className="flex justify-between items-start bg-gray-50 rounded-lg p-3">
                                    <div>
                                        <p className="font-medium text-gray-900">
                                            {item.quantity}x {item.name}
                                        </p>
                                        {item.customizations && Object.keys(item.customizations).length > 0 && (
                                            <p className="text-xs text-gray-500 mt-1">
                                                {Object.entries(item.customizations).map(([k, v]) => `${k}: ${v}`).join(', ')}
                                            </p>
                                        )}
                                        {item.specialInstructions && (
                                            <p className="text-xs text-yellow-600 mt-1">
                                                Note: {item.specialInstructions}
                                            </p>
                                        )}
                                    </div>
                                    <span className="font-bold text-gray-900">Rs. {item.totalPrice}</span>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Special Instructions */}
                    {order.specialInstructions && (
                        <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4">
                            <h3 className="text-sm font-bold text-yellow-700 mb-1">Special Instructions</h3>
                            <p className="text-sm text-yellow-800">{order.specialInstructions}</p>
                        </div>
                    )}

                    {/* Payment Summary */}
                    <div className="bg-gray-50 rounded-xl p-4">
                        <div className="space-y-2 text-sm">
                            <div className="flex justify-between">
                                <span className="text-gray-500">Subtotal</span>
                                <span>Rs. {order.subtotal}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-gray-500">Delivery Fee</span>
                                <span>Rs. {order.deliveryFee}</span>
                            </div>
                            {order.discount > 0 && (
                                <div className="flex justify-between text-green-600">
                                    <span>Discount</span>
                                    <span>-Rs. {order.discount}</span>
                                </div>
                            )}
                            <div className="flex justify-between font-bold text-lg pt-2 border-t border-gray-200">
                                <span>Total</span>
                                <span className="text-primary">Rs. {order.total}</span>
                            </div>
                        </div>
                        <div className="mt-3 flex items-center justify-between">
                            <span className="text-sm text-gray-500">Payment</span>
                            <span className={`px-2 py-1 rounded text-xs font-bold ${
                                order.paymentMethod === 'cod' 
                                    ? 'bg-green-100 text-green-600' 
                                    : 'bg-blue-100 text-blue-600'
                            }`}>
                                {order.paymentMethod === 'cod' ? 'Cash on Delivery' : 'Paid Online'}
                            </span>
                        </div>
                    </div>

                    {/* Rider Info */}
                    {order.riderId && (
                        <div className="bg-purple-50 rounded-xl p-4">
                            <h3 className="text-sm font-bold text-purple-700 mb-2">Rider</h3>
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <div className="w-10 h-10 bg-purple-200 rounded-full flex items-center justify-center">
                                        <FiUser className="text-purple-600" />
                                    </div>
                                    <div>
                                        <p className="font-medium text-gray-900">{order.riderId.name}</p>
                                        <p className="text-xs text-gray-500">{order.riderId.phone}</p>
                                    </div>
                                </div>
                                <a
                                    href={`tel:${order.riderId.phone}`}
                                    className="p-2 bg-purple-200 rounded-lg hover:bg-purple-300 transition-colors"
                                >
                                    <FiPhone className="text-purple-600" />
                                </a>
                            </div>
                        </div>
                    )}
                </div>

                {/* Actions */}
                {order.status === 'placed' && (
                    <div className="p-6 border-t border-gray-100 sticky bottom-0 bg-white rounded-b-2xl">
                        <div className="flex gap-3">
                            <button
                                onClick={onReject}
                                className="flex-1 py-3 border border-gray-200 rounded-xl font-medium hover:bg-gray-50"
                            >
                                Reject
                            </button>
                            <button
                                onClick={onAccept}
                                className="flex-1 py-3 bg-primary text-white rounded-xl font-bold hover:bg-primary-dark"
                            >
                                Accept Order
                            </button>
                        </div>
                    </div>
                )}
            </motion.div>
        </motion.div>
    );
};

export default RestaurantOrdersKanban;
