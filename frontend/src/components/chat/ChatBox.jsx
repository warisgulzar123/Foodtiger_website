import { useState, useEffect, useRef } from 'react';
import { useSelector } from 'react-redux';
import { motion, AnimatePresence } from 'framer-motion';
import { FiSend, FiImage, FiX, FiCheck, FiCheckCircle } from 'react-icons/fi';
import { useSocket } from '../../context/SocketContext';
import { useGetChatHistoryQuery, useMarkAsReadMutation } from '../../api/chatApi';
import toast from 'react-hot-toast';

const ChatBox = ({ orderId, receiverId, onClose }) => {
    const { user } = useSelector(state => state.auth);
    const { socket, isConnected, joinChatRoom, leaveChatRoom, sendMessage: sendSocketMessage, sendTyping } = useSocket();
    const [message, setMessage] = useState('');
    const [messages, setMessages] = useState([]);
    const [isTyping, setIsTyping] = useState(false);
    const chatEndRef = useRef(null);
    const typingTimeoutRef = useRef(null);

    const { data: historyData, isLoading } = useGetChatHistoryQuery(orderId);
    const [markAsRead] = useMarkAsReadMutation();

    useEffect(() => {
        if (historyData?.data) {
            setMessages(historyData.data);
        }
    }, [historyData]);

    useEffect(() => {
        if (socket && isConnected) {
            joinChatRoom(orderId);

            socket.on('new_message', (msg) => {
                console.log('📩 New message received:', msg);
                if (msg && msg._id) {
                    setMessages(prev => [...prev, msg]);
                    const senderId = msg.sender?._id || msg.sender;
                    if (senderId !== user._id) {
                        // Mark as read if chat is open
                        markAsRead(orderId);
                    }
                }
            });

            socket.on('display_typing', (data) => {
                if (data.userId !== user._id) {
                    setIsTyping(data.isTyping);
                }
            });

            return () => {
                socket.off('new_message');
                socket.off('display_typing');
                leaveChatRoom(orderId);
            };
        }
    }, [socket, isConnected, orderId, user._id, markAsRead, joinChatRoom, leaveChatRoom]);

    useEffect(() => {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages, isTyping]);

    const handleSendMessage = (e) => {
        e.preventDefault();
        if (!message.trim() || !socket) return;

        const data = {
            orderId,
            senderId: user._id,
            receiverId,
            message: message.trim(),
            type: 'text'
        };

        socket.emit('send_message', data);
        setMessage('');

        // Stop typing indicator
        socket.emit('typing', { orderId, userId: user._id, isTyping: false });
    };

    const handleTyping = (e) => {
        setMessage(e.target.value);

        if (socket) {
            socket.emit('typing', { orderId, userId: user._id, isTyping: true });

            if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);

            typingTimeoutRef.current = setTimeout(() => {
                socket.emit('typing', { orderId, userId: user._id, isTyping: false });
            }, 2000);
        }
    };

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="fixed !bottom-4 !right-4 !w-80 sm:!w-96 bg-white rounded-2xl shadow-2xl !border !border-gray-100 flex flex-col z-[100] max-h-[500px]"
        >
            {/* Header */}
            <div className="!p-4 !border-b !border-gray-100 flex justify-between items-center bg-primary rounded-t-2xl text-white">
                <div className="flex items-center !gap-3">
                    <div className="!w-8 !h-8 rounded-full bg-white/20 flex items-center justify-center font-bold">
                        {/* Target name usually passed or inferred */}
                        Chat
                    </div>
                </div>
                <button onClick={onClose} className="!p-1 hover:bg-white/10 rounded-full transition-colors">
                    <FiX size={20} />
                </button>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto !p-4 !space-y-4 min-h-[300px] no-scrollbar">
                {isLoading ? (
                    <div className="flex justify-center items-center h-full">
                        <div className="!w-6 !h-6 !border-2 !border-primary !border-t-transparent rounded-full animate-spin" />
                    </div>
                ) : (
                    <>
                        {messages.map((msg, i) => {
                            const senderId = msg.sender?._id || msg.sender;
                            const isCurrentUser = senderId === user._id;
                            
                            return (
                                <div key={msg._id || i} className={`flex ${isCurrentUser ? 'justify-end' : 'justify-start'}`}>
                                    <div className={`max-w-[80%] !p-3 rounded-2xl text-sm ${isCurrentUser
                                            ? 'bg-primary text-white rounded-br-none'
                                            : 'bg-gray-100 text-gray-800 rounded-bl-none'
                                        }`}>
                                        {msg.type === 'text' ? (
                                            <p>{msg.message}</p>
                                        ) : msg.type === 'image' && msg.imageUrl ? (
                                            <img src={msg.imageUrl} alt="shared" className="rounded-lg max-w-full" />
                                        ) : (
                                            <p className="text-gray-400 italic">Unsupported message type</p>
                                        )}
                                        <div className={`text-[10px] !mt-1 flex items-center justify-end !gap-1 ${isCurrentUser ? 'text-white/70' : 'text-gray-400'
                                            }`}>
                                            {msg.createdAt ? new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                                            {isCurrentUser && (
                                                msg.isRead ? <FiCheckCircle size={10} /> : <FiCheck size={10} />
                                            )}
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                        {isTyping && (
                            <div className="flex justify-start">
                                <div className="bg-gray-100 !p-3 rounded-2xl rounded-bl-none">
                                    <div className="flex !gap-1">
                                        <span className="!w-1.5 !h-1.5 bg-gray-400 rounded-full animate-bounce" />
                                        <span className="!w-1.5 !h-1.5 bg-gray-400 rounded-full animate-bounce [animation-delay:0.2s]" />
                                        <span className="!w-1.5 !h-1.5 bg-gray-400 rounded-full animate-bounce [animation-delay:0.4s]" />
                                    </div>
                                </div>
                            </div>
                        )}
                        <div ref={chatEndRef} />
                    </>
                )}
            </div>

            {/* Input */}
            <form onSubmit={handleSendMessage} className="!p-4 !border-t !border-gray-100 flex !gap-2">
                <button type="button" className="!p-2 text-gray-400 hover:text-primary transition-colors">
                    <FiImage size={20} />
                </button>
                <input
                    type="text"
                    value={message}
                    onChange={handleTyping}
                    placeholder="Type a message..."
                    className="flex-1 bg-gray-50 border-none rounded-full !px-4 !py-2 text-sm focus:ring-2 focus:ring-primary/20 outline-none"
                />
                <button
                    type="submit"
                    disabled={!message.trim()}
                    className="!p-2 bg-primary text-white rounded-full hover:bg-primary-dark transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    <FiSend size={18} />
                </button>
            </form>
        </motion.div>
    );
};

export default ChatBox;
