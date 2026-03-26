import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiClock, FiCheckCircle, FiMail, FiX } from 'react-icons/fi';
import { useGetRestaurantApprovalStatusQuery } from '../../api/restaurantPortalApi';
import Loader from '../../components/ui/Loader';

const WaitingForApproval = () => {
    const navigate = useNavigate();
    const { data, isLoading, error } = useGetRestaurantApprovalStatusQuery(undefined, {
        pollingInterval: 10000 // Check every 10 seconds
    });

    useEffect(() => {
        if (data?.data?.status === 'approved' || data?.data?.status === 'active') {
            navigate('/restaurant/dashboard');
        }
    }, [data, navigate]);

    if (isLoading) return <Loader />;

    const status = data?.data?.status;
    const rejectionReason = data?.data?.rejectionReason;

    // If rejected, show rejection message
    if (status === 'rejected') {
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
                <div className="bg-white rounded-xl shadow-lg max-w-md w-full p-8 text-center">
                    <div className="!w-20 !h-20 bg-red-100 rounded-full flex items-center justify-center !mx-auto !mb-6">
                        <FiX className="text-4xl text-red-600" />
                    </div>
                    
                    <h1 className="text-2xl font-bold text-gray-900 mb-2">
                        Application Rejected
                    </h1>
                    
                    <p className="text-gray-600 mb-6">
                        Unfortunately, your restaurant application was not approved.
                    </p>

                    {rejectionReason && (
                        <div className="bg-red-50 rounded-lg !p-4 !mb-6 text-left">
                            <p className="text-sm font-medium text-red-800">Reason:</p>
                            <p className="text-sm text-red-600 !mt-1">{rejectionReason}</p>
                        </div>
                    )}

                    <p className="text-sm text-gray-500">
                        Please contact support for more information or update your application.
                    </p>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-xl shadow-lg max-w-md w-full p-8 text-center">
                <div className="!w-20 !h-20 bg-blue-100 rounded-full flex items-center justify-center !mx-auto !mb-6">
                    <FiClock className="text-4xl text-blue-600" />
                </div>
                
                <h1 className="text-2xl font-bold text-gray-900 mb-2">
                    Application Under Review
                </h1>
                
                <p className="text-gray-600 mb-6">
                    Thank you for registering your restaurant! Our team is reviewing your application.
                    This usually takes 24-48 hours.
                </p>

                <div className="bg-blue-50 rounded-lg !p-4 !mb-6">
                    <div className="flex items-center justify-center !gap-2 text-blue-700 font-medium">
                        <FiClock className="animate-pulse" />
                        <span>Status: Pending Approval</span>
                    </div>
                </div>

                <div className="!space-y-3 text-left !mb-6">
                    <div className="flex items-start gap-3">
                        <FiCheckCircle className="text-green-500 !mt-1 shrink-0" />
                        <p className="text-sm text-gray-600">Your application has been submitted</p>
                    </div>
                    <div className="flex items-start gap-3">
                        <FiMail className="text-blue-500 !mt-1 shrink-0" />
                        <p className="text-sm text-gray-600">You'll receive an email once approved</p>
                    </div>
                </div>

                <p className="text-xs text-gray-400">
                    This page will automatically redirect when your restaurant is approved.
                </p>
            </div>
        </div>
    );
};

export default WaitingForApproval;
