import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { io } from 'socket.io-client';
import { useSelector } from 'react-redux';

const SocketContext = createContext();

export const useSocket = () => {
    return useContext(SocketContext) || { socket: null, isConnected: false };
};

export const SocketProvider = ({ children }) => {
    const [socket, setSocket] = useState(null);
    const [isConnected, setIsConnected] = useState(false);
    const { user, isAuthenticated, token } = useSelector((state) => state.auth);

    useEffect(() => {
        // We only want to establish the connection once we have a user
        if (isAuthenticated && user && token) {
            const socketUrl = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';
            const newSocket = io(socketUrl, {
                transports: ['websocket', 'polling'],
                autoConnect: true,
                auth: { token }
            });

            setSocket(newSocket);

            newSocket.on('connect', () => {
                console.log(`Socket connected with ID: ${newSocket.id}`);
                setIsConnected(true);

                // Join personal user room for all roles to receive private events (like chat notifications)
                newSocket.emit('join_user_room', user._id);

                if (user.role === 'restaurant') {
                    newSocket.emit('join_restaurant_room', user.restaurantId || user._id);
                }
            });

            newSocket.on('disconnect', () => {
                console.log('Socket disconnected');
                setIsConnected(false);
            });

            newSocket.on('connect_error', (error) => {
                console.error('Socket connection error:', error.message);
            });

            return () => newSocket.close();
        } else if (socket) {
            socket.close();
            setSocket(null);
            setIsConnected(false);
        }
    }, [isAuthenticated, user, token]);

    // Helper functions for common socket operations
    const joinOrderRoom = useCallback((orderId) => {
        if (socket && isConnected) {
            socket.emit('join_order_room', orderId);
        }
    }, [socket, isConnected]);

    const leaveOrderRoom = useCallback((orderId) => {
        if (socket && isConnected) {
            socket.emit('leave_order_room', orderId);
        }
    }, [socket, isConnected]);

    const joinChatRoom = useCallback((orderId) => {
        if (socket && isConnected) {
            socket.emit('join_chat_room', orderId);
        }
    }, [socket, isConnected]);

    const leaveChatRoom = useCallback((orderId) => {
        if (socket && isConnected) {
            socket.emit('leave_chat_room', orderId);
        }
    }, [socket, isConnected]);

    const sendMessage = useCallback((orderId, message, type = 'text', mediaUrl = null) => {
        if (socket && isConnected) {
            socket.emit('send_message', { orderId, message, type, mediaUrl });
        }
    }, [socket, isConnected]);

    const sendTyping = useCallback((orderId, isTyping) => {
        if (socket && isConnected) {
            socket.emit('typing', { orderId, isTyping });
        }
    }, [socket, isConnected]);

    const updateRiderLocation = useCallback((orderId, lat, lng, heading = 0, speed = 0) => {
        if (socket && isConnected) {
            socket.emit('rider_location', { orderId, lat, lng, heading, speed });
        }
    }, [socket, isConnected]);

    const getRiderLocation = useCallback((orderId) => {
        if (socket && isConnected) {
            socket.emit('get_rider_location', { orderId });
        }
    }, [socket, isConnected]);

    const getChatHistory = useCallback((orderId) => {
        if (socket && isConnected) {
            socket.emit('get_chat_history', { orderId });
        }
    }, [socket, isConnected]);

    // Menu real-time updates
    const onMenuItemUpdate = useCallback((callback) => {
        if (socket) {
            socket.on('menu_item_updated', callback);
            return () => socket.off('menu_item_updated', callback);
        }
    }, [socket]);

    const onMenuCategoryUpdate = useCallback((callback) => {
        if (socket) {
            socket.on('menu_category_updated', callback);
            return () => socket.off('menu_category_updated', callback);
        }
    }, [socket]);

    // Restaurant-specific helpers
    const joinRestaurantRoom = useCallback((restaurantId) => {
        if (socket && isConnected) {
            socket.emit('join_restaurant_room', restaurantId);
        }
    }, [socket, isConnected]);

    const leaveRestaurantRoom = useCallback((restaurantId) => {
        if (socket && isConnected) {
            socket.emit('leave_restaurant_room', restaurantId);
        }
    }, [socket, isConnected]);

    const onNewOrder = useCallback((callback) => {
        if (socket) {
            socket.on('new_order', callback);
            return () => socket.off('new_order', callback);
        }
    }, [socket]);

    const onOrderUpdated = useCallback((callback) => {
        if (socket) {
            socket.on('order_updated', callback);
            return () => socket.off('order_updated', callback);
        }
    }, [socket]);

    const onOrderCancelled = useCallback((callback) => {
        if (socket) {
            socket.on('order_cancelled', callback);
            return () => socket.off('order_cancelled', callback);
        }
    }, [socket]);

    const onRiderAssigned = useCallback((callback) => {
        if (socket) {
            socket.on('rider_assigned', callback);
            return () => socket.off('rider_assigned', callback);
        }
    }, [socket]);

    const value = {
        socket,
        isConnected,
        joinOrderRoom,
        leaveOrderRoom,
        joinChatRoom,
        leaveChatRoom,
        sendMessage,
        sendTyping,
        updateRiderLocation,
        getRiderLocation,
        getChatHistory,
        onMenuItemUpdate,
        onMenuCategoryUpdate,
        // Restaurant helpers
        joinRestaurantRoom,
        leaveRestaurantRoom,
        onNewOrder,
        onOrderUpdated,
        onOrderCancelled,
        onRiderAssigned
    };

    return (
        <SocketContext.Provider value={value}>
            {children}
        </SocketContext.Provider>
    );
};
