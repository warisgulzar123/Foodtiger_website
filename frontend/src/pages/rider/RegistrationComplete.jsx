import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FiCheckCircle, FiClock, FiMail, FiPhone, FiLogOut } from 'react-icons/fi';
import { useGetRiderStatusQuery } from '../../api/riderApi';
import { useLogoutMutation } from '../../api/authApi';
import toast from 'react-hot-toast';

const RegistrationComplete = () => {
    const navigate = useNavigate();
    const { data: statusData, refetch } = useGetRiderStatusQuery();
    const [logout, { isLoading: isLoggingOut }] = useLogoutMutation();

    useEffect(() => {
        refetch();
    }, [refetch]);

    // Redirect if status changes to active
    useEffect(() => {
        if (statusData?.data?.status === 'active') {
            navigate('/rider/dashboard');
        }
    }, [statusData, navigate]);

    const handleLogout = async () => {
        try {
            await logout().unwrap();
            navigate('/rider/login');
        } catch (error) {
            toast.error('Failed to logout');
        }
    };

    const handleRefresh = () => {
        refetch();
        toast.success('Status refreshed');
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-green-500 via-green-600 to-green-700 flex items-center justify-center !p-4">
            <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="max-w-md w-full"
            >
                {/* Success Card */}
                <div className="bg-white rounded-3xl shadow-2xl overflow-hidden">
                    {/* Header */}
                    <div className="bg-gradient-to-r from-green-500 to-green-600 !p-8 text-center">
                        <motion.div
                            initial={{ scale: 0 }}
                            animate={{ scale: 1 }}
                            transition={{ delay: 0.2, type: 'spring' }}
                            className="!w-24 !h-24 bg-white rounded-full flex items-center justify-center !mx-auto !mb-4"
                        >
                            <FiCheckCircle className="text-green-500" size={48} />
                        </motion.div>
                        <h1 className="text-2xl font-bold text-white">Application Submitted!</h1>
                        <p className="text-white/80 !mt-2">Your application is now under review</p>
                    </div>

                    {/* Content */}
                    <div className="!p-6 !space-y-6">
                        {/* Timeline */}
                        <div className="bg-green-50 rounded-xl !p-4">
                            <h3 className="font-bold text-gray-900 !mb-3 flex items-center !gap-2">
                                <FiClock className="text-green-600" /> What happens next?
                            </h3>
                            <div className="!space-y-3">
                                <div className="flex gap-3">
                                    <div className="w-6 h-6 bg-green-500 rounded-full flex items-center justify-center flex-shrink-0">
                                        <span className="text-white text-xs font-bold">1</span>
                                    </div>
                                    <p className="text-gray-600 text-sm">Our team will review your documents and details</p>
                                </div>
                                <div className="flex gap-3">
                                    <div className="w-6 h-6 bg-green-500 rounded-full flex items-center justify-center flex-shrink-0">
                                        <span className="text-white text-xs font-bold">2</span>
                                    </div>
                                    <p className="text-gray-600 text-sm">Verification typically takes 24-48 hours</p>
                                </div>
                                <div className="flex gap-3">
                                    <div className="w-6 h-6 bg-green-500 rounded-full flex items-center justify-center flex-shrink-0">
                                        <span className="text-white text-xs font-bold">3</span>
                                    </div>
                                    <p className="text-gray-600 text-sm">You'll receive an SMS once approved</p>
                                </div>
                            </div>
                        </div>

                        {/* Status */}
                        <div className="bg-yellow-50 !border !border-yellow-200 rounded-xl !p-4">
                            <p className="text-yellow-800 font-medium text-sm">
                                Your current status: <span className="font-bold">Pending Verification</span>
                            </p>
                            <p className="text-yellow-600 text-xs !mt-1">
                                Submitted on: {statusData?.data?.submittedAt 
                                    ? new Date(statusData.data.submittedAt).toLocaleDateString('en-PK', {
                                        day: 'numeric',
                                        month: 'long',
                                        year: 'numeric',
                                        hour: '2-digit',
                                        minute: '2-digit'
                                    })
                                    : 'Just now'
                                }
                            </p>
                        </div>

                        {/* Contact Support */}
                        <div className="!border !border-gray-200 rounded-xl !p-4">
                            <h3 className="font-bold text-gray-900 !mb-2">Need Help?</h3>
                            <div className="!space-y-2">
                                <a
                                    href="mailto:support@foodtiger.pk"
                                    className="flex items-center gap-2 text-primary hover:text-primary-dark text-sm"
                                >
                                    <FiMail size={16} /> support@foodtiger.pk
                                </a>
                                <a
                                    href="tel:+923001234567"
                                    className="flex items-center gap-2 text-primary hover:text-primary-dark text-sm"
                                >
                                    <FiPhone size={16} /> +92 300 1234567
                                </a>
                            </div>
                        </div>

                        {/* Actions */}
                        <div className="flex gap-3">
                            <button
                                onClick={handleRefresh}
                                className="flex-1 !py-3 bg-gray-100 text-gray-700 rounded-xl font-medium hover:bg-gray-200 transition-colors"
                            >
                                Refresh Status
                            </button>
                            <button
                                onClick={handleLogout}
                                disabled={isLoggingOut}
                                className="flex-1 !py-3 bg-gray-100 text-gray-700 rounded-xl font-medium hover:bg-gray-200 transition-colors flex items-center justify-center !gap-2"
                            >
                                <FiLogOut size={16} /> Logout
                            </button>
                        </div>
                    </div>
                </div>

                {/* Footer */}
                <p className="text-center text-white/70 text-sm !mt-6">
                    FoodTiger Delivery Partner Program
                </p>
            </motion.div>
        </div>
    );
};

export default RegistrationComplete;
