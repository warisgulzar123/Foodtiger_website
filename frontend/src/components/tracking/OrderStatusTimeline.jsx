import { motion } from 'framer-motion';
import { FiCheck, FiClock, FiPackage, FiTruck, FiMapPin, FiHome } from 'react-icons/fi';

const statusSteps = [
    { key: 'pending', label: 'Order Placed', icon: FiPackage, color: 'bg-gray-500' },
    { key: 'confirmed', label: 'Confirmed', icon: FiCheck, color: 'bg-blue-500' },
    { key: 'preparing', label: 'Preparing', icon: FiClock, color: 'bg-orange-500' },
    { key: 'ready_for_pickup', label: 'Ready', icon: FiPackage, color: 'bg-yellow-500' },
    { key: 'rider_assigned', label: 'Rider Assigned', icon: FiTruck, color: 'bg-purple-500' },
    { key: 'picked_up', label: 'Picked Up', icon: FiTruck, color: 'bg-indigo-500' },
    { key: 'on_the_way', label: 'On the Way', icon: FiTruck, color: 'bg-green-500' },
    { key: 'delivered', label: 'Delivered', icon: FiHome, color: 'bg-primary' }
];

const getStepIndex = (status) => {
    return statusSteps.findIndex(step => step.key === status);
};

const OrderStatusTimeline = ({ currentStatus, className = '' }) => {
    const currentIndex = getStepIndex(currentStatus);
    
    return (
        <div className={`bg-white rounded-xl p-4 shadow-sm ${className}`}>
            <h3 className="font-bold text-gray-900 mb-4">Order Status</h3>
            
            <div className="space-y-3">
                {statusSteps.map((step, index) => {
                    const isCompleted = index <= currentIndex;
                    const isCurrent = index === currentIndex;
                    const Icon = step.icon;
                    
                    return (
                        <motion.div
                            key={step.key}
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: index * 0.1 }}
                            className="flex items-center gap-3"
                        >
                            {/* Icon Circle */}
                            <div className={`
                                w-8 h-8 rounded-full flex items-center justify-center shrink-0
                                ${isCompleted ? step.color : 'bg-gray-200'}
                                ${isCurrent ? 'ring-4 ring-primary/20' : ''}
                                transition-all duration-300
                            `}>
                                <Icon 
                                    size={16} 
                                    className={isCompleted ? 'text-white' : 'text-gray-400'} 
                                />
                            </div>
                            
                            {/* Label */}
                            <div className="flex-1">
                                <p className={`font-medium text-sm ${isCompleted ? 'text-gray-900' : 'text-gray-400'}`}>
                                    {step.label}
                                </p>
                            </div>
                            
                            {/* Checkmark for completed */}
                            {isCompleted && !isCurrent && (
                                <FiCheck className="text-green-500" size={16} />
                            )}
                            
                            {/* Pulse for current */}
                            {isCurrent && (
                                <span className="flex h-3 w-3">
                                    <span className="animate-ping absolute inline-flex h-3 w-3 rounded-full bg-primary opacity-75"></span>
                                    <span className="relative inline-flex rounded-full h-3 w-3 bg-primary"></span>
                                </span>
                            )}
                        </motion.div>
                    );
                })}
            </div>
        </div>
    );
};

export default OrderStatusTimeline;
