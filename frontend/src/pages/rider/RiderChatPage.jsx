import { useState, useEffect, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { motion } from 'framer-motion';
import { 
    FiArrowLeft, FiSend, FiImage, FiMapPin, FiCheck, 
    FiCheckCircle, FiPhone, FiUser 
} from 'react-icons/fi';
import { useSocket } from '../../context/SocketContext';
import { 
    useGetChatHistoryQuery, 
    useMarkAsReadMutation 
} from '../../api/chatApi';
import { useUploadImageMutation } from '../../api/restaurantApi';
import toast from 'react-hot-toast';
import Loader from '../../components/ui/Loader';

const RiderChatPage = () => {
    const { orderId } = useParams();
    const { user } = useSelector(state => state.auth);
    const { socket, isConnected, joinChatRoom, leaveChatRoom, sendMessage: sendSocketMessage } = useSocket();
    
    const [message, setMessage] = useState('');
    const [messages, setMessages] = useState([]);
    const [isTyping, setIsTyping] = useState(false);
    const chatEndRef = useRef(null);
    const typingTimeoutRef = useRef(null);
    const fileInputRef = useRef(null);

    const { data: historyData, isLoading } = useGetChatHistoryQuery(orderId);
    const [markAsRead] = useMarkAsReadMutation();
    const [uploadImage] = useUploadImageMutation();

    // Get customer info from messages
    const customer = messages.find(m => m.sender._id !== user._id)?.sender;

    useEffect(() => {
        if (historyData?.data) {
            setMessages(historyData.data);
        }
    }, [historyData]);

    useEffect(() => {
        if (socket && isConnected && orderId) {
            joinChatRoom(orderId);

            socket.on('new_message', (msg) => {
                setMessages(prev => {
                    const exists = prev.some(m => m._id === msg._id);
                    if (exists) return prev;
                    return [...prev, msg];
                });
                
                if (msg.sender._id !== user._id) {
                    markAsRead(orderId);
                    // Vibrate for notification
                    if (navigator.vibrate) navigator.vibrate(100);
                }
            });

            socket.on('display_typing', (data) => {
                if (data.userId !== user._id) {
                    setIsTyping(data.isTyping);
                }
            });

            markAsRead(orderId);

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
        if (!message.trim()) return;

        // Find receiver (customer or restaurant)
        const receiver = messages.find(m => m.sender._id !== user._id)?.sender || 
                        messages.find(m => m.receiver._id !== user._id)?.receiver;

        if (!receiver) return;

        if (socket) {
            socket.emit('send_message', {
                orderId,
                senderId: user._id,
                receiverId: receiver._id || receiver.id,
                message: message.trim(),
                type: 'text'
            });
        }
        setMessage('');
        socket?.emit('typing', { orderId, userId: user._id, isTyping: false });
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

    const handleImageUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        try {
            const formData = new FormData();
            formData.append('image', file);
            const result = await uploadImage(formData).unwrap();

            const receiver = messages.find(m => m.sender._id !== user._id)?.sender;
            if (socket && receiver) {
                socket.emit('send_message', {
                    orderId,
                    senderId: user._id,
                    receiverId: receiver._id || receiver.id,
                    type: 'image',
                    imageUrl: result.url
                });
            }
        } catch (error) {
            toast.error('Failed to upload image');
        }
    };

    const handleShareLocation = () => {
        if (!navigator.geolocation) {
            toast.error('Location not available');
            return;
        }

        navigator.geolocation.getCurrentPosition(
            (position) => {
                const receiver = messages.find(m => m.sender._id !== user._id)?.sender;
                if (socket && receiver) {
                    socket.emit('send_message', {
                        orderId,
                        senderId: user._id,
                        receiverId: receiver._id || receiver.id,
                        type: 'location',
                        location: {
                            lat: position.coords.latitude,
                            lng: position.coords.longitude
                        }
                    });
                }
                toast.success('Location shared!');
            },
            () => toast.error('Could not get your location')
        );
    };

    if (isLoading) return <Loader />;

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col">
            {/* Header */}
            <header className="bg-primary text-white !px-4 !py-3 sticky top-0 z-50">
                <div className="flex items-center !gap-4">
                    <Link to="/rider/active-delivery" className="p-2 hover:bg-white/10 rounded-full">
                        <FiArrowLeft size={20} />
                    </Link>
                    <div className="flex-1 flex items-center !gap-3">
                        <div className="!w-10 !h-10 bg-white/20 rounded-full flex items-center justify-center">
                            <FiUser size={20} />
                        </div>
                        <div>
                            <h1 className="font-bold">{customer?.name || 'Customer'}</h1>
                            <p className="text-xs text-white/70">
                                {isTyping ? 'Typing...' : 'Order Chat'}
                            </p>
                        </div>
                    </div>
                    {customer?.phone && (
                        <a href={`tel:${customer.phone}`} className="p-2 hover:bg-white/10 rounded-full">
                            <FiPhone size={20} />
                        </a>
                    )}
                </div>
            </header>

            {/* Messages */}
            <main className="flex-1 !p-4 overflow-y-auto">
                <div className="!space-y-3">
                    {messages.map((msg, i) => (
                        <motion.div
                            key={msg._id || i}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            className={`flex ${msg.sender._id === user._id ? 'justify-end' : 'justify-start'}`}
                        >
                            <div className={`max-w-[75%] ${
                                msg.sender._id === user._id 
                                    ? 'bg-primary text-white rounded-2xl rounded-br-md' 
                                    : 'bg-white text-gray-800 rounded-2xl rounded-bl-md shadow-sm'
                            }`}>
                                {msg.type === 'text' && (
                                    <p className="!px-4 !py-3 text-sm">{msg.message}</p>
                                )}
                                {msg.type === 'image' && (
                                    <img src={msg.imageUrl} alt="" className="rounded-2xl max-w-full" />
                                )}
                                {msg.type === 'location' && msg.location && (
                                    <div className="!p-3">
                                        <a 
                                            href={`https://www.google.com/maps?q=${msg.location.lat},${msg.location.lng}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="flex items-center !gap-2 text-sm underline"
                                        >
                                            <FiMapPin />
                                            <span>View Location</span>
                                        </a>
                                    </div>
                                )}
                                <div className={`!px-4 !pb-2 flex items-center justify-end !gap-1 text-[10px] ${
                                    msg.sender._id === user._id ? 'text-white/60' : 'text-gray-400'
                                }`}>
                                    {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                    {msg.sender._id === user._id && (
                                        msg.isRead ? <FiCheckCircle size={12} /> : <FiCheck size={12} />
                                    )}
                                </div>
                            </div>
                        </motion.div>
                    ))}
                    
                    {isTyping && (
                        <div className="flex justify-start">
                            <div className="bg-white rounded-2xl rounded-bl-md shadow-sm !px-4 !py-3">
                                <div className="flex !gap-1">
                                    <span className="!w-2 !h-2 bg-gray-400 rounded-full animate-bounce" />
                                    <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce [animation-delay:0.2s]" />
                                    <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce [animation-delay:0.4s]" />
                                </div>
                            </div>
                        </div>
                    )}
                    <div ref={chatEndRef} />
                </div>
            </main>

            {/* Input */}
            <footer className="bg-white !border-t !border-gray-200 !p-4 sticky bottom-0">
                <form onSubmit={handleSendMessage} className="flex items-center !gap-2">
                    <input type="file" ref={fileInputRef} onChange={handleImageUpload} accept="image/*" className="hidden" />
                    <button type="button" onClick={() => fileInputRef.current?.click()} className="p-3 text-gray-400 hover:text-primary">
                        <FiImage size={20} />
                    </button>
                    <button type="button" onClick={handleShareLocation} className="p-3 text-gray-400 hover:text-primary">
                        <FiMapPin size={20} />
                    </button>
                    <input
                        type="text"
                        value={message}
                        onChange={handleTyping}
                        placeholder="Type a message..."
                        className="flex-1 bg-gray-100 rounded-full !px-4 !py-3 text-sm focus:ring-2 focus:ring-primary/20 outline-none"
                    />
                    <button type="submit" disabled={!message.trim()} className="!p-3 bg-primary text-white rounded-full disabled:opacity-50">
                        <FiSend size={18} />
                    </button>
                </form>
            </footer>
        </div>
    );
};

export default RiderChatPage;
