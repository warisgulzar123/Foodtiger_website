import { useState, useEffect, useCallback } from 'react';
import { DragDropContext, Droppable, Draggable } from 'react-beautiful-dnd';
import { useGetRestaurantOrdersQuery, useUpdateOrderStatusMutation } from '../../api/restaurantPortalApi';
import Loader from '../../components/ui/Loader';
import { FiClock, FiUser, FiInfo, FiCheck, FiX, FiCheckCircle, FiTruck, FiPackage, FiPlayCircle } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { motion, AnimatePresence } from 'framer-motion';
import { useSocket } from '../../context/SocketContext';

const COLUMNS = {
    pending: { id: 'pending', title: 'New', color: 'border-orange-500', bg: 'bg-orange-50' },
    accepted: { id: 'accepted', title: 'Confirmed', color: 'border-blue-500', bg: 'bg-blue-50' },
    preparing: { id: 'preparing', title: 'Preparing', color: 'border-indigo-500', bg: 'bg-indigo-50' },
    ready_for_pickup: { id: 'ready_for_pickup', title: 'Ready', color: 'border-green-500', bg: 'bg-green-50' },
    picked_up: { id: 'picked_up', title: 'Picked Up', color: 'border-yellow-500', bg: 'bg-yellow-50' },
    delivered: { id: 'delivered', title: 'Delivered', color: 'border-emerald-500', bg: 'bg-emerald-50' },
};

const OrderTimer = ({ createdAt }) => {
    const [secondsLeft, setSecondsLeft] = useState(30);

    useEffect(() => {
        const diff = Math.floor((Date.now() - new Date(createdAt).getTime()) / 1000);
        const remaining = Math.max(30 - diff, 0);
        setSecondsLeft(remaining);

        if (remaining <= 0) return;

        const interval = setInterval(() => {
            setSecondsLeft((prev) => {
                if (prev <= 1) {
                    clearInterval(interval);
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);

        return () => clearInterval(interval);
    }, [createdAt]);

    return (
        <div className="flex items-center !gap-2">
            <div className={`h-2 flex-1 bg-gray-100 rounded-full overflow-hidden`}>
                <motion.div
                    initial={{ width: '100%' }}
                    animate={{ width: `${(secondsLeft / 30) * 100}%` }}
                    className={`h-full ${secondsLeft > 10 ? 'bg-orange-500' : 'bg-red-500'}`}
                />
            </div>
            <span className={`text-[10px] font-black tabular-nums ${secondsLeft === 0 ? 'text-red-500 animate-pulse' : 'text-gray-400'}`}>
                {secondsLeft}s
            </span>
        </div>
    );
};

// Constants
const ORDER_EXPIRY_MINUTES = 5; // Auto-expire orders older than 5 minutes

const OrderManagement = () => {
    const { data, isLoading, refetch } = useGetRestaurantOrdersQuery({ status: 'active', limit: 100 }, { pollingInterval: 30000 });
    const [updateStatus] = useUpdateOrderStatusMutation();
    const { socket, isConnected } = useSocket();

    const [columnsData, setColumnsData] = useState({
        pending: [],
        accepted: [],
        preparing: [],
        ready_for_pickup: [],
        picked_up: [],
        delivered: []
    });

    const [selectedOrder, setSelectedOrder] = useState(null);

    const playNotification = useCallback(() => {
        const audio = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');
        audio.play().catch(() => { }); // catch if browser blocks autoplay
    }, []);

    // Check if order is expired (older than 5 minutes for pending orders)
    const isOrderExpired = useCallback((order) => {
        if (order.status !== 'pending' && order.status !== 'placed') return false;
        const orderAge = Date.now() - new Date(order.createdAt).getTime();
        const maxAge = ORDER_EXPIRY_MINUTES * 60 * 1000;
        return orderAge > maxAge;
    }, []);

    useEffect(() => {
        if (data?.data) {
            const newCols = {
                pending: [],
                accepted: [],
                preparing: [],
                ready_for_pickup: [],
                picked_up: [],
                delivered: []
            };

            data.data.forEach(order => {
                // Skip expired pending orders - they should not appear in active columns
                if (isOrderExpired(order)) {
                    console.warn(`Order ${order._id} is expired (older than ${ORDER_EXPIRY_MINUTES} minutes), filtering out`);
                    return;
                }
                
                // Map 'placed' status to 'pending' column for display
                const displayStatus = order.status === 'placed' ? 'pending' : order.status;
                if (newCols[displayStatus]) {
                    newCols[displayStatus].push(order);
                }
            });

            setColumnsData(newCols);
        }
    }, [data, isOrderExpired]);

    useEffect(() => {
        if (!socket || !isConnected) return;

        const handleNewOrder = (order) => {
            playNotification();
            toast.success(`New order received! #${order._id.substring(order._id.length - 6).toUpperCase()}`, {
                icon: '🛒',
                duration: 6000,
            });
            refetch();
        };

        const handleStatusUpdate = (update) => {
            if (update.status === 'cancelled') {
                toast('Order was cancelled by customer', { icon: '⚠️' });
                refetch();
            }
        };

        socket.on('new_order', handleNewOrder);
        socket.on('order_status_update', handleStatusUpdate);

        return () => {
            socket.off('new_order', handleNewOrder);
            socket.off('order_status_update', handleStatusUpdate);
        };
    }, [socket, isConnected, refetch, playNotification]);

    const onDragEnd = async (result) => {
        const { destination, source, draggableId } = result;
        if (!destination) return;
        if (destination.droppableId === source.droppableId && destination.index === source.index) return;

        const sourceStatus = source.droppableId;
        const destStatus = destination.droppableId;

        const validFlows = {
            pending: ['confirmed', 'cancelled', 'rejected'],
            accepted: ['preparing', 'cancelled'],
            preparing: ['ready_for_pickup', 'cancelled'],
            ready_for_pickup: [], // Rider takes over from here
            picked_up: [],
            delivered: []
        };

        if (!validFlows[sourceStatus]?.includes(destStatus)) {
            toast.error(`Invalid status flow`);
            return;
        }

        const startCol = Array.from(columnsData[sourceStatus] || []);
        const finishCol = Array.from(columnsData[destStatus] || []);
        const [movedOrder] = startCol.splice(source.index, 1);

        if (!movedOrder) return;

        const updatedOrder = { ...movedOrder, status: destStatus };
        finishCol.splice(destination.index, 0, updatedOrder);

        setColumnsData({ ...columnsData, [sourceStatus]: startCol, [destStatus]: finishCol });

        try {
            await updateStatus({ id: draggableId, status: destStatus }).unwrap();
            toast.success(`Order moved to ${COLUMNS[destStatus]?.title}`);
            refetch();
        } catch (err) {
            toast.error('Sync failed');
            refetch();
        }
    };

    const quickStatusUpdate = async (orderId, targetStatus) => {
        // Validate orderId before making API call
        if (!orderId) {
            console.error('quickStatusUpdate called with undefined orderId');
            toast.error('Cannot update order: Order ID is missing');
            return;
        }
        
        try {
            console.log(`Updating order ${orderId} to status: ${targetStatus}`);
            await updateStatus({ id: orderId, status: targetStatus }).unwrap();
            toast.success(`Order ${targetStatus === 'cancelled' ? 'cancelled' : 'updated'}`);
            refetch();
        } catch (err) {
            console.error('Order status update failed:', err);
            toast.error(err?.data?.error || 'Update failed');
        }
    };

    if (isLoading) return <Loader />;

    return (
        <div className="h-[calc(100vh-140px)] flex flex-col !p-4">
            <div className="flex justify-between items-center !mb-6 !px-2">
                <div>
                    <h1 className="text-3xl font-black text-gray-900 tracking-tight">Active Orders</h1>
                    <p className="text-sm font-bold text-gray-400 uppercase tracking-widest !mt-1">Live from your kitchen</p>
                </div>
                <div className="flex gap-4">
                    <div className="bg-primary/5 !px-4 !py-2 rounded-xl flex items-center !gap-3 !border !border-primary/10">
                        <div className="!w-2 !h-2 rounded-full bg-primary animate-ping" />
                        <span className="text-xs font-black text-primary uppercase">System Live</span>
                    </div>
                </div>
            </div>

            <DragDropContext onDragEnd={onDragEnd}>
                <div className="flex !gap-6 overflow-x-auto !pb-6 flex-1 items-stretch no-scrollbar">
                    {Object.values(COLUMNS).map((column) => (
                        <div key={column.id} className="min-w-[340px] !w-[340px] flex flex-col bg-gray-50 rounded-[2.5rem] !border !border-gray-100 overflow-hidden">
                            <div className="!p-6 !border-b-4 bg-white ${column.color} flex justify-between items-center z-10 sticky !top-0 shadow-sm shadow-black/5`>
                                <div className="flex items-center !gap-3">
                                    <div className="!w-2 !h-6 rounded-full ${column.color.replace('border-', 'bg-')}` />
                                    <h3 className="font-black text-gray-900 uppercase tracking-wider text-sm">{column.title}</h3>
                                </div>
                                <span className="bg-gray-100 text-gray-900 text-[10px] font-black !px-2.5 !py-1 rounded-lg">
                                    {columnsData[column.id]?.length || 0}
                                </span>
                            </div>

                            <Droppable 
                                droppableId={column.id}
                                isDropDisabled={false}
                                isCombineEnabled={false}
                            >
                                {(provided, snapshot) => (
                                    <div
                                        {...provided.droppableProps}
                                        ref={provided.innerRef}
                                        className="flex-1 !p-5 overflow-y-auto !space-y-5 no-scrollbar transition-colors ${snapshot.isDraggingOver ? 'bg-white/50' : ''}`
                                    >
                                        {(columnsData[column.id] || []).map((order, index) => (
                                            <Draggable key={order._id} draggableId={order._id} index={index}>
                                                {(provided, snapshot) => (
                                                    <div
                                                        ref={provided.innerRef}
                                                        {...provided.draggableProps}
                                                        {...provided.dragHandleProps}
                                                        onClick={(e) => {
                                                            if (e.target.tagName !== 'BUTTON' && !e.target.closest('button')) {
                                                                setSelectedOrder(order);
                                                            }
                                                        }}
                                                        className="bg-white rounded-[1.8rem] !border !border-gray-100 shadow-sm !p-6 transition-all ring-primary/20 hover:border-primary/30 group ${snapshot.isDragging ? 'shadow-2xl scale-105 rotate-2 z-50' : 'hover:shadow-lg'}`
                                                    >
                                                        {column.id === 'pending' && <OrderTimer createdAt={order.createdAt} />}

                                                        <div className="flex justify-between items-center !mb-4 !mt-2">
                                                            <span className="text-[10px] font-black bg-gray-50 !px-3 !py-1.5 rounded-xl text-gray-400 uppercase tracking-widest">
                                                                #{order._id?.substring(order._id.length - 6).toUpperCase()}
                                                            </span>
                                                            <div className="flex items-center !gap-2 text-[10px] font-black text-gray-400">
                                                                <FiClock className="text-primary" />
                                                                {new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                            </div>
                                                        </div>

                                                        <div className="!mb-5 !space-y-2">
                                                            {(order.items || []).slice(0, 3).map((item, i) => (
                                                                <div key={i} className="text-[13px] text-gray-900 font-bold flex items-center justify-between">
                                                                    <div className="flex !gap-3">
                                                                        <span className="text-primary">{item.quantity}x</span>
                                                                        <span className="line-clamp-1">{item.name}</span>
                                                                    </div>
                                                                    {item.customizations?.length > 0 && <FiCheckCircle size={14} className="text-gray-200" />}
                                                                </div>
                                                            ))}
                                                        </div>

                                                        <div className="flex items-center !gap-3 !py-3 !border-t !border-gray-50 !mt-4">
                                                            <div className="!w-8 !h-8 rounded-full bg-gray-100 flex items-center justify-center text-[10px] font-black text-gray-900">
                                                                {order.customer?.name?.[0] || 'G'}
                                                            </div>
                                                            <div className="flex-1 min-w-0">
                                                                <p className="text-[11px] font-black text-gray-900 truncate uppercase tracking-tighter">{order.customer?.name || 'Guest'}</p>
                                                                <p className="text-[10px] text-gray-400 font-bold">{order.paymentMethod === 'cod' ? 'Cash on Delivery' : 'Paid Online'}</p>
                                                            </div>
                                                        </div>

                                                        <div className="flex flex-col !gap-3 !mt-4">
                                                            {column.id === 'pending' && (
                                                                <div className="flex !gap-2">
                                                                    <button onClick={() => quickStatusUpdate(order._id, 'cancelled')} className="flex-1 !py-3 rounded-xl !border !border-gray-100 text-gray-400 hover:text-red-500 hover:bg-red-50 transition-all font-black text-[10px] uppercase tracking-widest">Reject</button>
                                                                    <button onClick={() => quickStatusUpdate(order._id, 'confirmed')} className="flex-[2] !py-3 rounded-xl bg-primary text-white font-black text-[10px] uppercase tracking-widest shadow-lg shadow-primary/20 hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center !gap-2"><FiCheck /> Accept</button>
                                                                </div>
                                                            )}
                                                            {column.id === 'accepted' && (
                                                                <button onClick={() => quickStatusUpdate(order._id, 'preparing')} className="!w-full !py-3 rounded-xl bg-indigo-600 text-white font-black text-[10px] uppercase tracking-widest shadow-lg shadow-indigo-200 hover:bg-indigo-700 transition-all flex items-center justify-center !gap-2"><FiPackage /> Start Kitchen</button>
                                                            )}
                                                            {column.id === 'preparing' && (
                                                                <button onClick={() => quickStatusUpdate(order._id, 'ready_for_pickup')} className="!w-full !py-3 rounded-xl bg-green-500 text-white font-black text-[10px] uppercase tracking-widest shadow-lg shadow-green-200 hover:bg-green-600 transition-all flex items-center justify-center !gap-2"><FiCheckCircle /> Mark Ready</button>
                                                            )}
                                                            {column.id === 'ready_for_pickup' && (
                                                                <div className="text-center !py-2 text-xs text-gray-500 font-medium">
                                                                    Waiting for rider pickup
                                                                </div>
                                                            )}
                                                            {column.id === 'picked_up' && (
                                                                <div className="text-center !py-2 text-xs text-gray-500 font-medium">
                                                                    Order in transit
                                                                </div>
                                                            )}
                                                        </div>
                                                    </div>
                                                )}
                                            </Draggable>
                                        ))}
                                        {provided.placeholder}
                                    </div>
                                )}
                            </Droppable>
                        </div>
                    ))}
                </div>
            </DragDropContext>

            {/* Modal - keeping it similar but updating styles slightly for consistency */}
            <AnimatePresence>
                {selectedOrder && (
                    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 !p-4 backdrop-blur-md">
                        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="bg-white rounded-[3rem] shadow-2xl !w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col !border !border-gray-100">
                            <div className="flex justify-between items-center !p-8 !border-b !border-gray-100 bg-gray-50/50">
                                <div>
                                    <span className="text-[10px] font-black text-primary uppercase tracking-[0.2em]">Order Detail</span>
                                    <h2 className="text-2xl font-black text-gray-900 !mt-1 uppercase tracking-tight">#{selectedOrder._id?.substring(0, 8)}</h2>
                                </div>
                                <button onClick={() => setSelectedOrder(null)} className="!p-3 bg-white hover:bg-gray-100 rounded-full transition-all shadow-sm"><FiX size={20} /></button>
                            </div>

                            <div className="!p-8 overflow-y-auto flex-1 !space-y-8 no-scrollbar bg-white">
                                <div className="grid grid-cols-2 !gap-8">
                                    <div className="!space-y-4">
                                        <div className="flex flex-col">
                                            <span className="text-[10px] font-black text-gray-300 uppercase tracking-widest">Customer</span>
                                            <span className="text-sm font-bold text-gray-900">{selectedOrder.customer?.name}</span>
                                        </div>
                                        <div className="flex flex-col">
                                            <span className="text-[10px] font-black text-gray-300 uppercase tracking-widest">Phone</span>
                                            <span className="text-sm font-bold text-gray-900">{selectedOrder.customer?.email}</span>
                                        </div>
                                    </div>
                                    <div className="!space-y-4 text-right">
                                        <div className="flex flex-col">
                                            <span className="text-[10px] font-black text-gray-300 uppercase tracking-widest">Address</span>
                                            <span className="text-sm font-bold text-gray-900">{selectedOrder.deliveryAddress?.street}, {selectedOrder.city}</span>
                                        </div>
                                        <div className="flex flex-col">
                                            <span className="text-[10px] font-black text-gray-300 uppercase tracking-widest">Payment</span>
                                            <span className="text-sm font-bold text-primary uppercase">{selectedOrder.paymentMethod}</span>
                                        </div>
                                    </div>
                                </div>

                                <div className="!p-8 bg-gray-50 rounded-[2rem] !border !border-gray-100">
                                    <div className="flex justify-between !mb-8">
                                        <h3 className="text-xs font-black text-gray-900 uppercase tracking-[0.2em]">Items Breakdown</h3>
                                        <span className="text-xs font-black text-gray-400">{selectedOrder.items?.length} Items</span>
                                    </div>
                                    <div className="!space-y-6">
                                        {selectedOrder.items?.map((item, idx) => (
                                            <div key={idx} className="flex justify-between items-start !gap-4 !pb-6 !border-b !border-gray-200 last:border-0 last:pb-0">
                                                <div className="flex gap-4">
                                                    <div className="!w-8 !h-8 rounded-xl bg-white !border !border-gray-100 flex items-center justify-center text-xs font-black text-primary shadow-sm">{item.quantity}x</div>
                                                    <div>
                                                        <p className="text-sm font-bold text-gray-900">{item.name}</p>
                                                        {item.customizations?.map((c, i) => (
                                                            <p key={i} className="text-[10px] text-gray-400 font-bold !mt-1 uppercase tracking-tight">{c.title}: {(c.options || []).map(o => o.name).join(', ')}</p>
                                                        ))}
                                                    </div>
                                                </div>
                                                <span className="text-sm font-black text-gray-900">Rs. {item.price * item.quantity}</span>
                                            </div>
                                        ))}
                                    </div>

                                    <div className="!mt-8 !pt-8 !border-t !border-gray-200 flex justify-between items-center">
                                        <span className="text-xs font-black text-gray-400 uppercase tracking-[0.2em]">Total Payout</span>
                                        <span className="text-2xl font-black text-gray-900">Rs. {selectedOrder.totalAmount}</span>
                                    </div>
                                </div>
                            </div>

                            <div className="!p-8 !border-t !border-gray-100 text-right shrink-0 bg-gray-50/50">
                                <button onClick={() => setSelectedOrder(null)} className="!px-10 !py-4 bg-gray-900 text-white rounded-[1.5rem] font-black text-xs uppercase tracking-widest shadow-xl shadow-black/10 hover:scale-[1.02] active:scale-[0.98] transition-all">Close</button>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    );
};

export default OrderManagement;
