import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { motion } from 'framer-motion';
import { FiClock, FiCheck, FiLogOut, FiRefreshCw, FiCheckCircle } from 'react-icons/fi';
import { useGetRiderStatusQuery } from '../../api/riderApi';
import { useLogoutMutation } from '../../api/authApi';
import Loader from '../../components/ui/Loader';
import toast from 'react-hot-toast';

const WaitingForApproval = () => {
    const navigate = useNavigate();
    const { user } = useSelector(state => state.auth);
    const [timeLeft, setTimeLeft] = useState('');
    
    // Poll every 10 seconds to check if approved
    const { data: statusData, isLoading, refetch } = useGetRiderStatusQuery(undefined, {
        pollingInterval: 10000, // Poll every 10 seconds
        refetchOnMountOrArgChange: true
    });
    
    const [logout, { isLoading: isLoggingOut }] = useLogoutMutation();

    // Auto-redirect when approved
    useEffect(() => {
        if (statusData?.data?.status === 'active') {
            toast.success('🎉 Your account has been approved! Redirecting to dashboard...');
            setTimeout(() => {
                navigate('/rider/dashboard');
            }, 2000);
        }
    }, [statusData, navigate]);

    // Calculate time remaining
    useEffect(() => {
        if (statusData?.data?.submittedAt) {
            const submitted = new Date(statusData.data.submittedAt);
            const now = new Date();
            const hoursPassed = Math.floor((now - submitted) / (1000 * 60 * 60));
            
            if (hoursPassed < 24) {
                setTimeLeft(`${24 - hoursPassed} hours remaining`);
            } else if (hoursPassed < 48) {
                setTimeLeft(`${48 - hoursPassed} hours remaining`);
            } else {
                setTimeLeft('Should be reviewed soon');
            }
        }
    }, [statusData]);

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

    if (isLoading) return <Loader fullScreen={false} />;

    const submittedDate = statusData?.data?.submittedAt 
        ? new Date(statusData.data.submittedAt).toLocaleDateString('en-US', { 
            month: 'long', day: 'numeric', year: 'numeric',
            hour: '2-digit', minute: '2-digit'
        }) 
        : 'Recently';

    return (
        <div className="min-h-screen bg-gradient-to-b from-blue-50 to-white flex items-center justify-center !p-4">
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="max-w-md w-full"
            >
                {/* Card */}
                <div className="bg-white rounded-3xl shadow-xl !border !border-gray-100 overflow-hidden">
                    {/* Header */}
                    <div className="bg-gradient-to-r from-blue-500 to-blue-600 !p-8 text-center">
                        <motion.div
                            initial={{ scale: 0 }}
                            animate={{ scale: 1 }}
                            transition={{ delay: 0.2, type: 'spring' }}
                            className="!w-24 !h-24 bg-white rounded-full flex items-center justify-center !mx-auto !mb-4"
                        >
                            <FiClock size={48} className="text-blue-500" />
                        </motion.div>
                        <h1 className="text-2xl font-bold text-white">Under Review</h1>
                        <p className="text-blue-100 !mt-2">Your application is being processed</p>
                    </div>

                    {/* Content */}
                    <div className="!p-6 !space-y-6">
                        {/* Status Info */}
                        <div className="bg-gray-50 rounded-xl !p-4 !space-y-3">
                            <div className="flex items-center justify-between">
                                <span className="text-gray-500">Submitted</span>
                                <span className="font-medium text-gray-900">{submittedDate}</span>
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="text-gray-500">Status</span>
                                <span className="!px-3 !py-1 bg-yellow-100 text-yellow-700 rounded-full text-sm font-medium">
                                    Pending Verification
                                </span>
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="text-gray-500">Est. Time</span>
                                <span className="font-medium text-gray-900">{timeLeft || '24-48 hours'}</span>
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="text-gray-500">Auto-check</span>
                                <span className="!px-3 !py-1 bg-green-100 text-green-700 rounded-full text-sm font-medium flex items-center !gap-1">
                                    <span className="!w-2 !h-2 bg-green-500 rounded-full animate-pulse"></span>
                                    Every 10s
                                </span>
                            </div>
                        </div>

                        {/* What's Next */}
                        <div className="!space-y-3">
                            <h3 className="font-bold text-gray-900">What happens next?</h3>
                            <div className="!space-y-2">
                                {[
                                    'Our team reviews your documents',
                                    'You\'ll receive SMS notification',
                                    'Once approved, start delivering!'
                                ].map((step, index) => (
                                    <motion.div
                                        key={index}
                                        initial={{ opacity: 0, x: -20 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        transition={{ delay: 0.3 + index * 0.1 }}
                                        className="flex items-center !gap-3"
                                    >
                                        <div className="!w-6 !h-6 bg-blue-100 rounded-full flex items-center justify-center">
                                            <FiCheck size={14} className="text-blue-600" />
                                        </div>
                                        <span className="text-gray-600">{step}</span>
                                    </motion.div>
                                ))}
                            </div>
                        </div>

                        {/* Info Box */}
                        <div className="bg-blue-50 rounded-xl !p-4 text-sm text-blue-700">
                            <p>We'll send you an SMS at <strong>{user?.phone || 'your registered number'}</strong> once your documents are verified. You can then start accepting orders immediately!</p>
                        </div>

                        {/* Actions */}
                        <div className="flex !gap-3">
                            <button
                                onClick={handleRefresh}
                                className="flex-1 !py-3 bg-gray-100 text-gray-700 rounded-xl font-bold flex items-center justify-center !gap-2 hover:bg-gray-200 transition-colors"
                            >
                                <FiRefreshCw size={18} /> Refresh
                            </button>
                            <button
                                onClick={handleLogout}
                                disabled={isLoggingOut}
                                className="flex-1 !py-3 bg-red-50 text-red-600 rounded-xl font-bold flex items-center justify-center !gap-2 hover:bg-red-100 transition-colors"
                            >
                                <FiLogOut size={18} /> Logout
                            </button>
                        </div>
                    </div>
                </div>

                {/* Footer */}
                <p className="text-center text-gray-500 text-sm !mt-6">
                    Questions? Contact <a href="mailto:support@foodtiger.pk" className="text-primary hover:underline">support@foodtiger.pk</a>
                </p>
            </motion.div>
        </div>
    );
};

export default WaitingForApproval;
