import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { motion } from 'framer-motion';
import { FiX, FiAlertCircle, FiRefreshCw, FiLogOut } from 'react-icons/fi';
import { useGetRiderStatusQuery } from '../../api/riderApi';
import { useLogoutMutation } from '../../api/authApi';
import Loader from '../../components/ui/Loader';
import toast from 'react-hot-toast';

const RiderStatusPage = ({ type }) => {
    const navigate = useNavigate();
    const { user } = useSelector(state => state.auth);
    const { data: statusData, isLoading, refetch } = useGetRiderStatusQuery();
    const [logout, { isLoading: isLoggingOut }] = useLogoutMutation();

    useEffect(() => {
        refetch();
    }, [refetch]);

    // Redirect based on status
    useEffect(() => {
        if (statusData?.data) {
            const status = statusData.data.status;
            if (status === 'active') {
                navigate('/rider/dashboard');
            } else if (status === 'pending') {
                navigate('/rider/complete-profile');
            } else if (status === 'pending_verification') {
                navigate('/rider/waiting-for-approval');
            }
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

    const handleReSubmit = () => {
        navigate('/rider/complete-profile');
    };

    if (isLoading) return <Loader fullScreen={false} />;

    const statusReason = statusData?.data?.statusReason;

    const config = {
        rejected: {
            icon: FiX,
            iconColor: 'text-red-600',
            iconBg: 'bg-red-100',
            title: 'Application Not Approved',
            subtitle: 'Unfortunately, your application could not be approved',
            reasonTitle: 'Reason',
            reasonBg: 'bg-red-50',
            actions: [
                { label: 'Re-submit Documents', onClick: handleReSubmit, variant: 'primary' },
                { label: 'Contact Support', onClick: () => window.open('mailto:support@foodtiger.pk', '_blank'), variant: 'secondary' }
            ]
        },
        suspended: {
            icon: FiAlertCircle,
            iconColor: 'text-orange-600',
            iconBg: 'bg-orange-100',
            title: 'Account Suspended',
            subtitle: 'Your account has been temporarily suspended',
            reasonTitle: 'Reason',
            reasonBg: 'bg-orange-50',
            actions: [
                { label: 'Contact Support', onClick: () => window.open('mailto:support@foodtiger.pk', '_blank'), variant: 'primary' }
            ]
        }
    };

    const pageConfig = config[type] || config.rejected;
    const IconComponent = pageConfig.icon;

    return (
        <div className="min-h-screen bg-gradient-to-b from-gray-50 to-white flex items-center justify-center !p-4">
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="max-w-md !w-full"
            >
                {/* Card */}
                <div className="bg-white rounded-3xl shadow-xl !border !border-gray-100 overflow-hidden">
                    {/* Header */}
                    <div className={`bg-gradient-to-r ${
                        type === 'rejected' ? 'from-red-500 to-red-600' : 'from-orange-500 to-orange-600'
                    } !p-8 text-center`}>
                        <motion.div
                            initial={{ scale: 0 }}
                            animate={{ scale: 1 }}
                            transition={{ delay: 0.2, type: 'spring' }}
                            className={`!w-24 !h-24 ${pageConfig.iconBg} rounded-full flex items-center justify-center !mx-auto !mb-4`}
                        >
                            <IconComponent size={48} className={pageConfig.iconColor} />
                        </motion.div>
                        <h1 className="text-2xl font-bold text-white">{pageConfig.title}</h1>
                        <p className="text-white/80 !mt-2">{pageConfig.subtitle}</p>
                    </div>

                    {/* Content */}
                    <div className="!p-6 !space-y-6">
                        {/* Reason */}
                        <div className="bg-white rounded-xl !border !border-gray-200 !p-4">
                            <h3 className="font-bold text-gray-900 !mb-3">{pageConfig.reasonTitle}</h3>
                            <p className={`text-gray-600 ${pageConfig.reasonBg} !p-4 rounded-xl`}>
                                {statusReason || 'Please contact support for more information.'}
                            </p>
                        </div>

                        {/* Info Box */}
                        <div className={`rounded-xl !p-4 text-sm ${
                            type === 'rejected' 
                                ? 'bg-red-50 text-red-700' 
                                : 'bg-orange-50 text-orange-700'
                        }`}>
                            {type === 'rejected' ? (
                                <p>You can re-submit your documents after fixing the issues mentioned above. Our team will review them again.</p>
                            ) : (
                                <p>Your account has been temporarily suspended. Please contact support to resolve this issue.</p>
                            )}
                        </div>

                        {/* Actions */}
                        <div className="!space-y-3">
                            {pageConfig.actions.map((action, index) => (
                                <button
                                    key={index}
                                    onClick={action.onClick}
                                    className={`w-full !py-4 rounded-xl font-bold flex items-center justify-center !gap-2 ${
                                        action.variant === 'primary'
                                            ? 'bg-primary text-white hover:bg-primary-dark'
                                            : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                                    } transition-colors`}
                                >
                                    {action.label}
                                </button>
                            ))}
                        </div>

                        {/* Secondary Actions */}
                        <div className="flex !gap-3 !pt-2">
                            <button
                                onClick={handleRefresh}
                                className="flex-1 !py-3 bg-gray-100 text-gray-700 rounded-xl font-medium flex items-center justify-center !gap-2 hover:bg-gray-200 transition-colors"
                            >
                                <FiRefreshCw size={18} /> Refresh
                            </button>
                            <button
                                onClick={handleLogout}
                                disabled={isLoggingOut}
                                className="flex-1 !py-3 bg-gray-100 text-gray-700 rounded-xl font-medium flex items-center justify-center !gap-2 hover:bg-gray-200 transition-colors"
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

// Export individual components
export const RejectedPage = () => <RiderStatusPage type="rejected" />;
export const SuspendedPage = () => <RiderStatusPage type="suspended" />;

export default RiderStatusPage;
