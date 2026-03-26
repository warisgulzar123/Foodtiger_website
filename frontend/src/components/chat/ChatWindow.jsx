import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { 
    FiSend, FiImage, FiMapPin, FiCheck, FiCheckCircle,
    FiArrowLeft, FiPhone, FiMoreVertical, FiCamera
} from 'react-icons/fi';
import { 
    useGetChatHistoryQuery, 
    useSendMessageMutation,
    useMarkAsReadMutation,
    useSendTypingMutation,
    useGetChatParticipantsQuery
} from '../../api/chatApi';
import { useSocket } from '../../context/SocketContext';
import toast from 'react-hot-toast';
import Loader from '../ui/Loader';

const ChatWindow = ({ orderId, onClose, recipient }) => {
    const [message, setMessage] = useState('');
    const [isTyping, setIsTyping] = useState(false);
    const [typingUser, setTypingUser] = useState(null);
    const [readReceipts, setReadReceipts] = useState({});
    const messagesEndRef = useRef(null);
    const typingTimeoutRef = useRef(null);
    const fileInputRef = useRef(null);

    const { data: messagesData, isLoading } = useGetChatHistoryQuery(orderId);
    const { data: participantsData } = useGetChatParticipantsQuery(orderId);
    const [sendMessage] = useSendMessageMutation();
    const [markAsRead] = useMarkAsReadMutation();
    const [sendTyping] = useSendTypingMutation();
    const { socket, isConnected, joinChatRoom, leaveChatRoom } = useSocket();

    const messages = messagesData?.data || [];
    const participants = participantsData?.data || [];
    const currentUser = JSON.parse(localStorage.getItem('user') || '{}');

    // Socket listeners
    useEffect(() => {
        if (!socket || !isConnected) return;

        joinChatRoom(orderId);

        socket.on('new_message', (newMsg) => {
            // Message will be added via RTK Query cache invalidation
            scrollToBottom();
        });

        socket.on('typing', (data) => {
            if (data.userId !== currentUser._id) {
                setTypingUser(data.isTyping ? data.userName : null);
            }
        });

        socket.on('messages_read', (data) => {
            setReadReceipts(prev => ({
                ...prev,
                [data.orderId]: data.readAt
            }));
        });

        return () => {
            leaveChatRoom(orderId);
            socket.off('new_message');
            socket.off('typing');
            socket.off('messages_read');
        };
    }, [socket, isConnected, orderId, currentUser._id, joinChatRoom, leaveChatRoom]);

    // Mark messages as read on mount and when messages change
    useEffect(() => {
        if (messages.length > 0) {
            markAsRead(orderId);
        }
        scrollToBottom();
    }, [messages, orderId, markAsRead]);

    // Typing indicator
    useEffect(() => {
        if (message && !isTyping) {
            setIsTyping(true);
            sendTyping({ orderId, isTyping: true });
        }

        if (typingTimeoutRef.current) {
            clearTimeout(typingTimeoutRef.current);
        }

        typingTimeoutRef.current = setTimeout(() => {
            if (isTyping) {
                setIsTyping(false);
                sendTyping({ orderId, isTyping: false });
            }
        }, 2000);

        return () => {
            if (typingTimeoutRef.current) {
                clearTimeout(typingTimeoutRef.current);
            }
        };
    }, [message, orderId, isTyping, sendTyping]);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    const handleSend = async () => {
        if (!message.trim()) return;

        try {
            await sendMessage({
                orderId,
                receiverId: recipient?.id,
                message: message.trim(),
                type: 'text'
            }).unwrap();

            setMessage('');
            setIsTyping(false);
            sendTyping({ orderId, isTyping: false });
            scrollToBottom();
        } catch (error) {
            toast.error('Failed to send message');
        }
    };

    const handleKeyPress = (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };

    const handleImageSelect = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const formData = new FormData();
        formData.append('image', file);

        try {
            // Upload image first
            const response = await fetch(`/api/chat/${orderId}/upload-image`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${localStorage.getItem('token')}`
                },
                body: formData
            });

            const data = await response.json();

            if (data.success) {
                await sendMessage({
                    orderId,
                    receiverId: recipient?.id,
                    type: 'image',
                    imageUrl: data.data.url
                }).unwrap();
            }
        } catch (error) {
            toast.error('Failed to send image');
        }

        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    const formatTime = (date) => {
        return new Date(date).toLocaleTimeString('en-US', {
            hour: 'numeric',
            minute: '2-digit',
            hour12: true
        });
    };

    const isMyMessage = (msg) => msg.sender?._id === currentUser._id || 
                                     msg.sender?.id === currentUser._id;

    if (isLoading) return <Loader />;

    return (
        <div className="flex flex-col h-full bg-gray-50">
            {/* Header */}
            <div className="bg-white border-b px-4 py-3 flex items-center gap-3">
                {onClose && (
                    <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg">
                        <FiArrowLeft size={20} />
                    </button>
                )}
                
                <div className="flex-1 flex items-center gap-3">
                    <div className="relative">
                        <img
                            src={recipient?.avatar || '/images/default-avatar.png'}
                            alt={recipient?.name}
                            className="w-10 h-10 rounded-full object-cover"
                        />
                        <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 rounded-full border-2 border-white" />
                    </div>
                    <div>
                        <p className="font-bold text-gray-900">{recipient?.name}</p>
                        <p className="text-xs text-gray-500 capitalize">{recipient?.role}</p>
                    </div>
                </div>

                <a
                    href={`tel:${recipient?.phone}`}
                    className="p-2 hover:bg-gray-100 rounded-lg"
                >
                    <FiPhone size={20} className="text-gray-600" />
                </a>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {messages.map((msg, index) => {
                    const isMine = isMyMessage(msg);
                    const showReadReceipt = isMine && msg.isRead;

                    return (
                        <motion.div
                            key={msg._id || index}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                        >
                            <div className={`max-w-[75%] ${
                                isMine 
                                    ? 'bg-primary text-white rounded-2xl rounded-br-md' 
                                    : 'bg-white rounded-2xl rounded-bl-md shadow-sm'
                            } px-4 py-2`}>
                                {msg.type === 'image' ? (
                                    <img 
                                        src={msg.imageUrl} 
                                        alt="Shared" 
                                        className="max-w-full rounded-lg"
                                    />
                                ) : (
                                    <p className="text-sm whitespace-pre-wrap">{msg.message}</p>
                                )}
                                
                                <div className={`flex items-center justify-end gap-1 mt-1 ${
                                    isMine ? 'text-white/70' : 'text-gray-400'
                                }`}>
                                    <span className="text-[10px]">
                                        {formatTime(msg.createdAt)}
                                    </span>
                                    {showReadReceipt && (
                                        <FiCheckCircle size={12} className="text-blue-300" />
                                    )}
                                    {isMine && !showReadReceipt && (
                                        <FiCheck size={12} />
                                    )}
                                </div>
                            </div>
                        </motion.div>
                    );
                })}

                {/* Typing indicator */}
                <AnimatePresence>
                    {typingUser && (
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="flex items-center gap-2 text-gray-500 text-sm"
                        >
                            <div className="flex gap-1">
                                <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" />
                                <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }} />
                                <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }} />
                            </div>
                            <span>{typingUser} is typing...</span>
                        </motion.div>
                    )}
                </AnimatePresence>

                <div ref={messagesEndRef} />
            </div>

            {/* Input */}
            <div className="bg-white border-t p-3">
                <div className="flex items-end gap-2">
                    <input
                        type="file"
                        accept="image/*"
                        ref={fileInputRef}
                        onChange={handleImageSelect}
                        className="hidden"
                    />
                    
                    <button
                        onClick={() => fileInputRef.current?.click()}
                        className="p-2 hover:bg-gray-100 rounded-lg text-gray-500"
                    >
                        <FiImage size={20} />
                    </button>

                    <div className="flex-1 relative">
                        <textarea
                            value={message}
                            onChange={(e) => setMessage(e.target.value)}
                            onKeyPress={handleKeyPress}
                            placeholder="Type a message..."
                            rows={1}
                            className="w-full px-4 py-2 bg-gray-100 rounded-2xl resize-none focus:outline-none focus:ring-2 focus:ring-primary/50"
                        />
                    </div>

                    <button
                        onClick={handleSend}
                        disabled={!message.trim()}
                        className="p-2 bg-primary text-white rounded-lg disabled:opacity-50"
                    >
                        <FiSend size={20} />
                    </button>
                </div>
            </div>
        </div>
    );
};

export default ChatWindow;
