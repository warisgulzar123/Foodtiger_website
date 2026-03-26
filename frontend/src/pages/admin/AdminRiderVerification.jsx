import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
    FiCheck, FiX, FiEye, FiDownload, FiZoomIn, FiUser, 
    FiTruck, FiFileText, FiDollarSign, FiAlertCircle, FiClock,
    FiChevronLeft, FiSearch, FiFilter
} from 'react-icons/fi';
import { 
    useGetPendingRidersQuery, 
    useGetRiderDocumentsQuery, 
    useApproveRiderMutation, 
    useRejectRiderMutation,
    useGetRidersQuery 
} from '../../api/adminApi';
import toast from 'react-hot-toast';
import Loader from '../../components/ui/Loader';

const AdminRiderVerification = () => {
    const [selectedRider, setSelectedRider] = useState(null);
    const [showRejectModal, setShowRejectModal] = useState(false);
    const [rejectReason, setRejectReason] = useState('');
    const [zoomImage, setZoomImage] = useState(null);
    const [statusFilter, setStatusFilter] = useState('pending_verification');

    const { data: ridersData, isLoading, refetch } = useGetRidersQuery({ status: statusFilter });
    const { data: pendingData } = useGetPendingRidersQuery();
    const { data: documentsData, isLoading: isLoadingDocs } = useGetRiderDocumentsQuery(selectedRider?._id, {
        skip: !selectedRider
    });
    const [approveRider] = useApproveRiderMutation();
    const [rejectRider] = useRejectRiderMutation();

    const riders = ridersData?.data || [];
    const pendingCount = pendingData?.count || 0;
    const documents = documentsData?.data;

    const handleApprove = async (riderId) => {
        try {
            await approveRider(riderId).unwrap();
            toast.success('Rider approved successfully!');
            setSelectedRider(null);
            refetch();
        } catch (error) {
            toast.error(error?.data?.message || 'Failed to approve rider');
        }
    };

    const handleReject = async () => {
        if (!rejectReason.trim()) {
            toast.error('Please provide a rejection reason');
            return;
        }

        try {
            await rejectRider({ id: selectedRider._id, reason: rejectReason }).unwrap();
            toast.success('Rider rejected');
            setShowRejectModal(false);
            setRejectReason('');
            setSelectedRider(null);
            refetch();
        } catch (error) {
            toast.error(error?.data?.message || 'Failed to reject rider');
        }
    };

    const REJECTION_REASONS = [
        'Invalid or unclear documents',
        'CNIC does not match provided information',
        'Invalid driving license',
        'Vehicle registration mismatch',
        'Incomplete application',
        'Failed background verification',
        'Other (specify below)'
    ];

    if (isLoading) return <Loader />;

    return (
        <div className="!p-6 max-w-7xl !mx-auto">
            {/* Header */}
            <div className="!mb-6">
                <h1 className="text-2xl font-bold text-gray-900">Rider Verification</h1>
                <p className="text-gray-500">Review and approve rider applications</p>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 !gap-4 !mb-6">
                <div 
                    onClick={() => setStatusFilter('pending_verification')}
                    className={`bg-white rounded-xl p-4 border-2 cursor-pointer transition-all ${
                        statusFilter === 'pending_verification' ? 'border-yellow-500 bg-yellow-50' : 'border-gray-100'
                    }`}
                >
                    <div className="flex items-center gap-3">
                        <div className="!w-10 !h-10 rounded-full bg-yellow-100 flex items-center justify-center">
                            <FiClock className="text-yellow-600" size={20} />
                        </div>
                        <div>
                            <p className="text-2xl font-bold text-gray-900">{pendingCount}</p>
                            <p className="text-xs text-gray-500">Pending Review</p>
                        </div>
                    </div>
                </div>

                <div 
                    onClick={() => setStatusFilter('active')}
                    className={`bg-white rounded-xl p-4 border-2 cursor-pointer transition-all ${
                        statusFilter === 'active' ? 'border-green-500 bg-green-50' : 'border-gray-100'
                    }`}
                >
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center">
                            <FiCheck className="text-green-600" size={20} />
                        </div>
                        <div>
                            <p className="text-2xl font-bold text-gray-900">
                                {ridersData?.pagination?.total || 0}
                            </p>
                            <p className="text-xs text-gray-500">Approved</p>
                        </div>
                    </div>
                </div>

                <div 
                    onClick={() => setStatusFilter('rejected')}
                    className={`bg-white rounded-xl p-4 border-2 cursor-pointer transition-all ${
                        statusFilter === 'rejected' ? 'border-red-500 bg-red-50' : 'border-gray-100'
                    }`}
                >
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center">
                            <FiX className="text-red-600" size={20} />
                        </div>
                        <div>
                            <p className="text-2xl font-bold text-gray-900">-</p>
                            <p className="text-xs text-gray-500">Rejected</p>
                        </div>
                    </div>
                </div>

                <div 
                    onClick={() => setStatusFilter('suspended')}
                    className={`bg-white rounded-xl p-4 border-2 cursor-pointer transition-all ${
                        statusFilter === 'suspended' ? 'border-orange-500 bg-orange-50' : 'border-gray-100'
                    }`}
                >
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-orange-100 flex items-center justify-center">
                            <FiAlertCircle className="text-orange-600" size={20} />
                        </div>
                        <div>
                            <p className="text-2xl font-bold text-gray-900">-</p>
                            <p className="text-xs text-gray-500">Suspended</p>
                        </div>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 !gap-6">
                {/* Riders List */}
                <div className="lg:col-span-1 bg-white rounded-2xl shadow-sm overflow-hidden">
                    <div className="!p-4 !border-b bg-gray-50">
                        <h3 className="font-bold text-gray-900">Applicants</h3>
                    </div>
                    <div className="divide-y max-h-[600px] overflow-y-auto">
                        {riders.length === 0 ? (
                            <div className="p-8 text-center text-gray-500">
                                <FiUser size={40} className="mx-auto mb-2 opacity-30" />
                                <p>No riders found</p>
                            </div>
                        ) : (
                            riders.map((rider) => (
                                <motion.div
                                    key={rider._id}
                                    whileHover={{ backgroundColor: '#f9fafb' }}
                                    onClick={() => setSelectedRider(rider)}
                                    className={`p-4 cursor-pointer ${
                                        selectedRider?._id === rider._id ? 'bg-primary/5 border-l-4 border-primary' : ''
                                    }`}
                                >
                                    <div className="flex items-center gap-3">
                                        <img
                                            src={rider.avatar?.url || `https://ui-avatars.com/api/?name=${rider.name}&background=E21B70&color=fff`}
                                            alt={rider.name}
                                            className="w-10 h-10 rounded-full"
                                        />
                                        <div className="flex-1 min-w-0">
                                            <p className="font-medium text-gray-900 truncate">{rider.name}</p>
                                            <p className="text-xs text-gray-500">{rider.phone}</p>
                                        </div>
                                        <span className={`px-2 py-1 text-xs rounded-full ${
                                            rider.status === 'pending_verification' ? 'bg-yellow-100 text-yellow-700' :
                                            rider.status === 'active' ? 'bg-green-100 text-green-700' :
                                            rider.status === 'rejected' ? 'bg-red-100 text-red-700' :
                                            'bg-gray-100 text-gray-700'
                                        }`}>
                                            {rider.status === 'pending_verification' ? 'Pending' : 
                                             rider.status === 'active' ? 'Active' :
                                             rider.status === 'rejected' ? 'Rejected' : 'Suspended'}
                                        </span>
                                    </div>
                                    {rider.profile?.documents?.submittedAt && (
                                        <p className="text-xs text-gray-400 mt-2">
                                            Submitted: {new Date(rider.profile.documents.submittedAt).toLocaleDateString()}
                                        </p>
                                    )}
                                </motion.div>
                            ))
                        )}
                    </div>
                </div>

                {/* Document Viewer */}
                <div className="lg:col-span-2 bg-white rounded-2xl shadow-sm">
                    {selectedRider ? (
                        isLoadingDocs ? <Loader /> : (
                            <div>
                                {/* Rider Header */}
                                <div className="p-4 border-b bg-gray-50 flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <img
                                            src={selectedRider.avatar?.url || `https://ui-avatars.com/api/?name=${selectedRider.name}&background=E21B70&color=fff`}
                                            alt={selectedRider.name}
                                            className="w-12 h-12 rounded-full"
                                        />
                                        <div>
                                            <h3 className="font-bold text-gray-900">{documents?.user?.name}</h3>
                                            <p className="text-sm text-gray-500">{documents?.user?.email} • {documents?.user?.phone}</p>
                                        </div>
                                    </div>
                                    <div className="flex gap-2">
                                        {selectedRider.status === 'pending_verification' && (
                                            <>
                                                <button
                                                    onClick={() => setShowRejectModal(true)}
                                                    className="px-4 py-2 bg-red-100 text-red-600 rounded-lg font-medium hover:bg-red-200 flex items-center gap-2"
                                                >
                                                    <FiX size={16} /> Reject
                                                </button>
                                                <button
                                                    onClick={() => handleApprove(selectedRider._id)}
                                                    className="px-4 py-2 bg-green-500 text-white rounded-lg font-medium hover:bg-green-600 flex items-center gap-2"
                                                >
                                                    <FiCheck size={16} /> Approve
                                                </button>
                                            </>
                                        )}
                                    </div>
                                </div>

                                {/* Document Sections */}
                                <div className="!p-4 !space-y-6 max-h-[550px] overflow-y-auto">
                                    {/* Personal Info */}
                                    <div>
                                        <h4 className="font-bold text-gray-900 mb-3 flex items-center gap-2">
                                            <FiUser size={16} /> Personal Information
                                        </h4>
                                        <div className="grid grid-cols-2 gap-3 text-sm">
                                            <div className="bg-gray-50 p-3 rounded-lg">
                                                <p className="text-gray-500">Full Name</p>
                                                <p className="font-medium">{documents?.personalInfo?.fullName}</p>
                                            </div>
                                            <div className="bg-gray-50 p-3 rounded-lg">
                                                <p className="text-gray-500">CNIC</p>
                                                <p className="font-medium">{documents?.personalInfo?.cnic}</p>
                                            </div>
                                            <div className="bg-gray-50 p-3 rounded-lg">
                                                <p className="text-gray-500">Date of Birth</p>
                                                <p className="font-medium">
                                                    {documents?.personalInfo?.dateOfBirth ? 
                                                        new Date(documents.personalInfo.dateOfBirth).toLocaleDateString() : '-'}
                                                </p>
                                            </div>
                                            <div className="bg-gray-50 p-3 rounded-lg">
                                                <p className="text-gray-500">Emergency Contact</p>
                                                <p className="font-medium">{documents?.personalInfo?.emergencyContact?.phone || '-'}</p>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Vehicle Info */}
                                    <div>
                                        <h4 className="font-bold text-gray-900 mb-3 flex items-center gap-2">
                                            <FiTruck size={16} /> Vehicle Information
                                        </h4>
                                        <div className="grid grid-cols-3 gap-3 text-sm">
                                            <div className="bg-gray-50 p-3 rounded-lg">
                                                <p className="text-gray-500">Type</p>
                                                <p className="font-medium capitalize">{documents?.vehicleInfo?.type}</p>
                                            </div>
                                            <div className="bg-gray-50 p-3 rounded-lg">
                                                <p className="text-gray-500">Model</p>
                                                <p className="font-medium">{documents?.vehicleInfo?.model || '-'}</p>
                                            </div>
                                            <div className="bg-gray-50 p-3 rounded-lg">
                                                <p className="text-gray-500">Registration</p>
                                                <p className="font-medium">{documents?.vehicleInfo?.registrationNumber}</p>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Documents */}
                                    <div>
                                        <h4 className="font-bold text-gray-900 mb-3 flex items-center gap-2">
                                            <FiFileText size={16} /> Uploaded Documents
                                        </h4>
                                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                            {documents?.documents?.licenseImage?.url && (
                                                <DocumentCard
                                                    title="Driving License"
                                                    url={documents.documents.licenseImage.url}
                                                    onZoom={() => setZoomImage(documents.documents.licenseImage.url)}
                                                />
                                            )}
                                            {documents?.documents?.cnicFront?.url && (
                                                <DocumentCard
                                                    title="CNIC Front"
                                                    url={documents.documents.cnicFront.url}
                                                    onZoom={() => setZoomImage(documents.documents.cnicFront.url)}
                                                />
                                            )}
                                            {documents?.documents?.cnicBack?.url && (
                                                <DocumentCard
                                                    title="CNIC Back"
                                                    url={documents.documents.cnicBack.url}
                                                    onZoom={() => setZoomImage(documents.documents.cnicBack.url)}
                                                />
                                            )}
                                            {documents?.documents?.vehicleImage?.url && (
                                                <DocumentCard
                                                    title="Vehicle Photo"
                                                    url={documents.documents.vehicleImage.url}
                                                    onZoom={() => setZoomImage(documents.documents.vehicleImage.url)}
                                                />
                                            )}
                                        </div>
                                        <p className="text-xs text-gray-400 mt-2">
                                            License No: {documents?.documents?.licenseNumber}
                                        </p>
                                    </div>

                                    {/* Bank Details */}
                                    <div>
                                        <h4 className="font-bold text-gray-900 mb-3 flex items-center gap-2">
                                            <FiDollarSign size={16} /> Payment Details
                                        </h4>
                                        <div className="bg-gray-50 p-4 rounded-lg text-sm">
                                            <p className="text-gray-500 mb-1">Preferred Method</p>
                                            <p className="font-medium capitalize">{documents?.bankDetails?.preferredMethod}</p>
                                            {documents?.bankDetails?.preferredMethod === 'bank' && (
                                                <div className="mt-2 grid grid-cols-2 gap-2">
                                                    <p><span className="text-gray-500">Bank:</span> {documents?.bankDetails?.bankName}</p>
                                                    <p><span className="text-gray-500">Account:</span> {documents?.bankDetails?.accountNumber}</p>
                                                </div>
                                            )}
                                            {documents?.bankDetails?.preferredMethod === 'jazzcash' && (
                                                <p className="mt-2"><span className="text-gray-500">Number:</span> {documents?.bankDetails?.jazzCashNumber}</p>
                                            )}
                                            {documents?.bankDetails?.preferredMethod === 'easypaisa' && (
                                                <p className="mt-2"><span className="text-gray-500">Number:</span> {documents?.bankDetails?.easyPaisaNumber}</p>
                                            )}
                                        </div>
                                    </div>

                                    {/* Review History */}
                                    {documents?.review?.reviewedAt && (
                                        <div className="bg-gray-50 p-4 rounded-lg">
                                            <h4 className="font-bold text-gray-900 mb-2">Review History</h4>
                                            <p className="text-sm text-gray-500">
                                                Reviewed on {new Date(documents.review.reviewedAt).toLocaleDateString()}
                                            </p>
                                            {documents.review.notes && (
                                                <p className="text-sm mt-1">{documents.review.notes}</p>
                                            )}
                                            {documents.review.rejectionReason && (
                                                <p className="text-sm text-red-600 mt-1">
                                                    Rejection Reason: {documents.review.rejectionReason}
                                                </p>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>
                        )
                    ) : (
                        <div className="h-full flex items-center justify-center p-8">
                            <div className="text-center text-gray-500">
                                <FiEye size={48} className="mx-auto mb-4 opacity-30" />
                                <p className="text-lg">Select a rider to view documents</p>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Image Zoom Modal */}
            <AnimatePresence>
                {zoomImage && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-4"
                        onClick={() => setZoomImage(null)}
                    >
                        <button
                            className="absolute top-4 right-4 text-white p-2 hover:bg-white/10 rounded-lg"
                            onClick={() => setZoomImage(null)}
                        >
                            <FiX size={24} />
                        </button>
                        <img
                            src={zoomImage}
                            alt="Document"
                            className="max-w-full max-h-[90vh] object-contain"
                        />
                        <a
                            href={zoomImage}
                            download
                            className="absolute bottom-4 right-4 bg-white text-gray-900 px-4 py-2 rounded-lg flex items-center gap-2"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <FiDownload size={16} /> Download
                        </a>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Reject Modal */}
            <AnimatePresence>
                {showRejectModal && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
                        onClick={() => setShowRejectModal(false)}
                    >
                        <motion.div
                            initial={{ scale: 0.95, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.95, opacity: 0 }}
                            className="bg-white rounded-2xl w-full max-w-md p-6"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <h3 className="text-lg font-bold text-gray-900 mb-4">Reject Application</h3>
                            
                            <div className="space-y-3 mb-4">
                                {REJECTION_REASONS.map((reason) => (
                                    <button
                                        key={reason}
                                        onClick={() => setRejectReason(reason)}
                                        className={`w-full text-left p-3 rounded-lg border transition-all ${
                                            rejectReason === reason 
                                                ? 'border-red-500 bg-red-50' 
                                                : 'border-gray-200 hover:border-gray-300'
                                        }`}
                                    >
                                        {reason}
                                    </button>
                                ))}
                            </div>

                            <textarea
                                value={rejectReason.includes('Other') ? rejectReason : ''}
                                onChange={(e) => setRejectReason(`Other: ${e.target.value}`)}
                                placeholder="Additional notes..."
                                className="w-full p-3 border border-gray-200 rounded-lg mb-4 resize-none"
                                rows={3}
                            />

                            <div className="flex gap-3">
                                <button
                                    onClick={() => setShowRejectModal(false)}
                                    className="flex-1 py-3 bg-gray-100 rounded-xl font-medium text-gray-700"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleReject}
                                    className="flex-1 py-3 bg-red-500 text-white rounded-xl font-medium"
                                >
                                    Reject Application
                                </button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};

// Document Card Component
const DocumentCard = ({ title, url, onZoom }) => (
    <div className="relative group">
        <div className="aspect-video bg-gray-100 rounded-lg overflow-hidden border border-gray-200">
            <img
                src={url}
                alt={title}
                className="w-full h-full object-cover"
            />
        </div>
        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg flex items-center justify-center gap-2">
            <button
                onClick={onZoom}
                className="p-2 bg-white rounded-lg text-gray-900"
            >
                <FiZoomIn size={18} />
            </button>
            <a
                href={url}
                download
                className="p-2 bg-white rounded-lg text-gray-900"
            >
                <FiDownload size={18} />
            </a>
        </div>
        <p className="text-xs text-gray-500 mt-1 text-center">{title}</p>
    </div>
);

export default AdminRiderVerification;
