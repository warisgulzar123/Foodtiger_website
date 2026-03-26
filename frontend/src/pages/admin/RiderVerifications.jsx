import { useState } from 'react';
import { useGetPendingRidersQuery, useApproveRiderMutation, useRejectRiderMutation, useDeleteRiderMutation } from '../../api/adminApi';
import Loader from '../../components/ui/Loader';
import { FiCheckCircle, FiFileText, FiShield, FiXCircle, FiClock, FiAlertCircle, FiUpload, FiX, FiZoomIn, FiDownload, FiEye, FiPhone, FiTruck, FiHash, FiTrash2 } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { motion, AnimatePresence } from 'framer-motion';

const TABS = [
    { key: 'all', label: 'All Pending' },
    { key: 'pending_registration', label: 'Pending Registration' },
    { key: 'pending_verification', label: 'Pending Verification' },
    { key: 'under_review', label: 'Under Review' },
];

const RiderVerifications = () => {
    const [activeTab, setActiveTab] = useState('all');
    const [selectedRider, setSelectedRider] = useState(null);
    const [showRejectModal, setShowRejectModal] = useState(false);
    const [showDeleteModal, setShowDeleteModal] = useState(false);
    const [riderToDelete, setRiderToDelete] = useState(null);
    const [rejectReason, setRejectReason] = useState('');

    // Use getPendingRiders with polling as backup for cache refresh
    const { data, isLoading, refetch } = useGetPendingRidersQuery(undefined, {
        pollingInterval: 10000, // Refresh every 10 seconds as backup
        refetchOnMountOrArgChange: true,
        refetchOnFocus: true
    });
    
    const [approveRider, { isLoading: isVerifying }] = useApproveRiderMutation();
    const [rejectRider, { isLoading: isRejecting }] = useRejectRiderMutation();
    const [deleteRider, { isLoading: isDeleting }] = useDeleteRiderMutation();

    const handleVerify = async (rider) => {
        // Get ID from rider object (handle both id and _id)
        const riderId = rider?.id || rider?._id;
        
        if (!riderId) {
            console.error('❌ Invalid rider object:', rider);
            toast.error('Invalid rider data - missing ID');
            return;
        }
        
        console.log('✅ Approving rider:', riderId, rider?.name);
        
        try {
            await approveRider(riderId).unwrap();
            toast.success('Rider Identity Verified. Set to Active.');
            // Cache invalidation handles refetch automatically
        } catch (err) {
            console.error('❌ Approve error:', err);
            toast.error(err?.data?.error || 'Failed to verify rider');
        }
    };

    const handleReject = async () => {
        if (!selectedRider || !rejectReason.trim()) {
            toast.error('Please provide a rejection reason');
            return;
        }
        
        const riderId = selectedRider?.id || selectedRider?._id;
        
        if (!riderId) {
            console.error('❌ Invalid rider object:', selectedRider);
            toast.error('Invalid rider data - missing ID');
            return;
        }
        
        console.log('❌ Rejecting rider:', riderId, selectedRider?.name);
        
        try {
            await rejectRider({ id: riderId, reason: rejectReason }).unwrap();
            toast.success('Rider application rejected.');
            setShowRejectModal(false);
            setRejectReason('');
            setSelectedRider(null);
            // Cache invalidation handles refetch automatically
        } catch (err) {
            console.error('❌ Reject error:', err);
            toast.error(err?.data?.error || 'Failed to reject rider');
        }
    };

    const handleDelete = async () => {
        if (!riderToDelete) return;
        
        const riderId = riderToDelete?.id || riderToDelete?._id;
        
        try {
            await deleteRider(riderId).unwrap();
            toast.success('Rider deleted successfully');
            setShowDeleteModal(false);
            setRiderToDelete(null);
        } catch (err) {
            toast.error(err?.data?.error || 'Failed to delete rider');
        }
    };

    if (isLoading) return <Loader fullScreen={false} />;

    // Get grouped riders from API response
    const groupedRiders = data?.data || {
        pending_registration: [],
        pending_verification: [],
        under_review: []
    };

    // Get riders based on active tab
    const getRidersForTab = () => {
        if (activeTab === 'all') {
            return [
                ...groupedRiders.pending_registration,
                ...groupedRiders.pending_verification,
                ...groupedRiders.under_review
            ];
        }
        return groupedRiders[activeTab] || [];
    };

    const riders = getRidersForTab();

    return (
        <div className="max-w-7xl !mx-auto !space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Rider KYC Verifications</h1>
                <p className="text-gray-500 mt-1">Validate submitted CNICs and vehicle documentation before deploying riders into the field.</p>
            </div>

            {/* Status Tabs with counts */}
            <div className="flex !gap-2 !border-b !border-gray-200 !pb-2">
                {TABS.map(tab => {
                    const count = tab.key === 'all' 
                        ? (data?.counts?.total || 0)
                        : (data?.counts?.[tab.key] || 0);
                    return (
                        <button
                            key={tab.key}
                            onClick={() => setActiveTab(tab.key)}
                            className={`!px-4 !py-2 rounded-lg font-medium transition-colors flex items-center !gap-2 ${
                                activeTab === tab.key
                                    ? 'bg-primary text-white'
                                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                            }`}
                        >
                            {tab.label}
                            <span className={`text-xs !px-2 !py-0.5 rounded-full ${
                                activeTab === tab.key ? 'bg-white/20' : 'bg-gray-200'
                            }`}>
                                {count}
                            </span>
                        </button>
                    );
                })}
            </div>

            {/* Riders Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 !gap-6">
                {riders.length === 0 ? (
                    <div className="col-span-full bg-white rounded-xl !border !border-dashed !border-gray-300 !p-12 text-center">
                        <FiShield size={48} className="mx-auto text-green-300 mb-4" />
                        <h3 className="text-lg font-bold text-gray-900">All Riders Screened</h3>
                        <p className="text-gray-500 mt-1">No pending rider registrations require attention.</p>
                    </div>
                ) : (
                    riders.map(rider => (
                        <RiderCard 
                            key={rider.id || rider._id} 
                            rider={rider} 
                            onVerify={handleVerify}
                            onReject={() => {
                                setSelectedRider(rider);
                                setShowRejectModal(true);
                            }}
                            onDelete={() => {
                                setRiderToDelete(rider);
                                setShowDeleteModal(true);
                            }}
                            onViewDocs={() => setSelectedRider(rider)}
                            isVerifying={isVerifying}
                            isRejecting={isRejecting}
                            isDeleting={isDeleting}
                        />
                    ))
                )}
            </div>

            {/* Document Viewer Modal */}
            <AnimatePresence>
                {selectedRider && !showRejectModal && (
                    <DocumentViewer 
                        rider={selectedRider} 
                        onClose={() => setSelectedRider(null)} 
                    />
                )}
            </AnimatePresence>

            {/* Reject Modal */}
            <AnimatePresence>
                {showRejectModal && selectedRider && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
                        onClick={() => setShowRejectModal(false)}
                    >
                        <motion.div
                            initial={{ scale: 0.95 }}
                            animate={{ scale: 1 }}
                            exit={{ scale: 0.95 }}
                            className="bg-white rounded-2xl p-6 max-w-md w-full"
                            onClick={e => e.stopPropagation()}
                        >
                            <h3 className="text-xl font-bold text-gray-900 mb-4">Reject Application</h3>
                            <p className="text-gray-500 mb-4">Please provide a reason for rejecting {selectedRider.name}'s application.</p>
                            <textarea
                                value={rejectReason}
                                onChange={e => setRejectReason(e.target.value)}
                                placeholder="Enter rejection reason..."
                                className="w-full p-3 border border-gray-200 rounded-xl resize-none h-32 focus:ring-2 focus:ring-primary focus:border-transparent"
                            />
                            <div className="flex gap-3 mt-4">
                                <button
                                    onClick={() => setShowRejectModal(false)}
                                    className="flex-1 py-3 bg-gray-100 text-gray-700 rounded-xl font-bold"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleReject}
                                    className="flex-1 py-3 bg-red-500 text-white rounded-xl font-bold"
                                >
                                    Reject
                                </button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Delete Confirmation Modal */}
            <AnimatePresence>
                {showDeleteModal && riderToDelete && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
                        onClick={() => setShowDeleteModal(false)}
                    >
                        <motion.div
                            initial={{ scale: 0.95 }}
                            animate={{ scale: 1 }}
                            exit={{ scale: 0.95 }}
                            className="bg-white rounded-2xl p-6 max-w-md w-full"
                            onClick={e => e.stopPropagation()}
                        >
                            <div className="flex items-center gap-3 mb-4">
                                <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center">
                                    <FiTrash2 className="text-red-600" size={24} />
                                </div>
                                <div>
                                    <h3 className="text-xl font-bold text-gray-900">Delete Rider</h3>
                                    <p className="text-sm text-gray-500">This action cannot be undone</p>
                                </div>
                            </div>
                            <p className="text-gray-600 mb-4">
                                Are you sure you want to delete <span className="font-semibold text-gray-900">{riderToDelete.name}</span>? 
                                All their data will be permanently removed.
                            </p>
                            <div className="flex gap-3">
                                <button
                                    onClick={() => setShowDeleteModal(false)}
                                    className="flex-1 py-3 bg-gray-100 text-gray-700 rounded-xl font-bold hover:bg-gray-200 transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleDelete}
                                    disabled={isDeleting}
                                    className="flex-1 py-3 bg-red-500 text-white rounded-xl font-bold hover:bg-red-600 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                                >
                                    {isDeleting ? (
                                        <>
                                            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                            Deleting...
                                        </>
                                    ) : (
                                        'Delete'
                                    )}
                                </button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};

// Rider Card Component
const RiderCard = ({ rider, onVerify, onReject, onDelete, onViewDocs, isVerifying, isRejecting, isDeleting }) => {
    const isPendingDocs = rider.status === 'pending';
    const isPendingVerification = rider.status === 'pending_verification';

    // Check which documents are uploaded
    const hasLicense = rider.documents?.licenseImage || rider.documents?.licenseFront;
    const hasCnicFront = rider.documents?.cnicFront;
    const hasCnicBack = rider.documents?.cnicBack;
    const hasVehicle = rider.documents?.vehicleImage || rider.documents?.vehicleReg;
    const hasAnyDocs = hasLicense || hasCnicFront || hasVehicle;

    return (
        <div className={`bg-white rounded-2xl shadow-md border overflow-hidden flex flex-col hover:shadow-xl transition-all duration-300 ${
            isPendingDocs ? 'border-l-4 border-l-yellow-400 border-gray-200' : 'border-l-4 border-l-blue-400 border-gray-200'
        }`}>
            {/* Header with Avatar */}
            <div className={`!p-4 border-b border-gray-100 flex justify-between items-center ${
                isPendingDocs ? 'bg-gradient-to-r from-yellow-50 to-white' : 'bg-gradient-to-r from-blue-50 to-white'
            }`}>
                <div className="flex items-center gap-3">
                    <div className={`!w-12 !h-12 rounded-full flex items-center justify-center font-bold text-lg shadow-sm ${
                        isPendingDocs 
                            ? 'bg-yellow-100 text-yellow-600' 
                            : 'bg-blue-100 text-blue-600'
                    }`}>
                        {rider.name?.charAt(0) || 'R'}
                    </div>
                    <div>
                        <h3 className="font-bold text-gray-900 text-base">{rider.name}</h3>
                        <p className="text-xs text-gray-400 font-mono">ID: {rider.id ? rider.id.slice(-6).toUpperCase() : 'N/A'}</p>
                    </div>
                </div>
                {/* Status Badge */}
                {isPendingDocs ? (
                    <span className="px-2.5 py-1 bg-yellow-100 text-yellow-700 rounded-full text-xs font-semibold flex items-center gap-1">
                        <FiAlertCircle size={12} /> Pending
                    </span>
                ) : (
                    <span className="px-2.5 py-1 bg-blue-100 text-blue-700 rounded-full text-xs font-semibold flex items-center gap-1">
                        <FiClock size={12} /> Review
                    </span>
                )}
            </div>

            {/* Content */}
            <div className="!p-4 flex-1 space-y-3">
                {/* Contact Info with Icons */}
                <div className="flex items-center gap-2 text-sm">
                    <FiPhone className="text-gray-400 flex-shrink-0" size={14} />
                    <span className="text-gray-600 truncate">{rider.phone || 'N/A'}</span>
                </div>
                
                {/* Vehicle Info with Icons */}
                <div className="bg-gray-50 rounded-xl !p-3 border border-gray-100 space-y-2">
                    <div className="flex items-center gap-2">
                        <FiTruck className="text-primary flex-shrink-0" size={14} />
                        <span className="text-xs text-gray-500">Vehicle:</span>
                        <span className="text-sm font-semibold text-gray-900">{rider.vehicleInfo?.type || 'Motorcycle'}</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <FiHash className="text-primary flex-shrink-0" size={14} />
                        <span className="text-xs text-gray-500">Plate:</span>
                        <span className="text-sm font-bold text-gray-900 font-mono tracking-wide">{rider.vehicleInfo?.registrationNumber || 'N/A'}</span>
                    </div>
                </div>

                {/* Document Status Indicators */}
                <div className="bg-gray-50 rounded-xl !p-3 border border-gray-100">
                    <p className="text-xs font-bold text-gray-500 uppercase tracking-wider !mb-2">Documents</p>
                    <div className="grid grid-cols-2 !gap-2 text-xs">
                        <div className="flex items-center !gap-1.5">
                            <span className={`!w-2 !h-2 rounded-full ${hasLicense ? 'bg-green-500' : 'bg-red-400'}`}></span>
                            <span className={hasLicense ? 'text-gray-700' : 'text-gray-400'}>License</span>
                        </div>
                        <div className="flex items-center !gap-1.5">
                            <span className={`!w-2 !h-2 rounded-full ${hasCnicFront ? 'bg-green-500' : 'bg-red-400'}`}></span>
                            <span className={hasCnicFront ? 'text-gray-700' : 'text-gray-400'}>CNIC Front</span>
                        </div>
                        <div className="flex items-center !gap-1.5">
                            <span className={`!w-2 !h-2 rounded-full ${hasCnicBack ? 'bg-green-500' : 'bg-red-400'}`}></span>
                            <span className={hasCnicBack ? 'text-gray-700' : 'text-gray-400'}>CNIC Back</span>
                        </div>
                        <div className="flex items-center !gap-1.5">
                            <span className={`!w-2 !h-2 rounded-full ${hasVehicle ? 'bg-green-500' : 'bg-red-400'}`}></span>
                            <span className={hasVehicle ? 'text-gray-700' : 'text-gray-400'}>Vehicle</span>
                        </div>
                    </div>
                </div>

                {/* View Documents Button */}
                {hasAnyDocs && (
                    <button 
                        onClick={onViewDocs}
                        className="w-full text-sm font-semibold text-primary hover:text-primary-dark transition-colors text-center flex items-center justify-center !gap-1.5 !py-2 rounded-lg hover:bg-primary/5">
                        <FiEye size={14} /> View Documents
                    </button>
                )}
            </div>

            {/* Action Buttons */}
            <div className="!p-4 !pt-0 grid grid-cols-2 !gap-2">
                <button 
                    onClick={onReject}
                    disabled={isRejecting}
                    className="!py-2.5 font-semibold text-red-600 border border-red-200 bg-red-50 hover:bg-red-100 rounded-xl transition-colors flex justify-center items-center !gap-1 disabled:opacity-50 text-sm">
                    <FiXCircle size={14} /> {isRejecting ? '...' : 'Reject'}
                </button>
                <button
                    onClick={() => onVerify(rider)}
                    disabled={isVerifying || isPendingDocs}
                    className={`!py-2.5 font-semibold text-white rounded-xl transition-colors shadow-sm flex justify-center items-center !gap-1 text-sm ${
                        isPendingDocs 
                            ? 'bg-gray-300 cursor-not-allowed' 
                            : 'bg-primary hover:bg-primary-dark'
                    }`}>
                    <FiCheckCircle size={14} /> {isVerifying ? '...' : 'Verify'}
                </button>
            </div>
        </div>
    );
};

// Document Viewer Component - Uses documents directly from rider object
const DocumentViewer = ({ rider, onClose }) => {
    const [selectedImage, setSelectedImage] = useState(null);

    // Use documents directly from rider object (already fetched with pending riders)
    const documents = rider.documents || {};

    const docList = [
        { key: 'licenseImage', label: "Driver's License" },
        { key: 'licenseFront', label: 'License Front' },
        { key: 'licenseBack', label: 'License Back' },
        { key: 'cnicFront', label: 'CNIC Front' },
        { key: 'cnicBack', label: 'CNIC Back' },
        { key: 'vehicleImage', label: 'Vehicle Photo' },
        { key: 'vehicleReg', label: 'Vehicle Registration' },
        { key: 'profilePhoto', label: 'Profile Photo' },
    ];

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
            onClick={onClose}
        >
            <motion.div
                initial={{ scale: 0.95 }}
                animate={{ scale: 1 }}
                exit={{ scale: 0.95 }}
                className="bg-white rounded-2xl p-6 max-w-4xl w-full max-h-[90vh] overflow-y-auto"
                onClick={e => e.stopPropagation()}
            >
                <div className="flex items-center justify-between mb-6">
                    <div>
                        <h3 className="text-xl font-bold text-gray-900">Documents - {rider.name}</h3>
                        <p className="text-sm text-gray-500">{rider.email} • {rider.phone}</p>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg">
                        <FiX size={20} />
                    </button>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                    {docList.map(doc => (
                        <div key={doc.key} className="border border-gray-200 rounded-xl overflow-hidden hover:shadow-md transition-shadow">
                            <div className="bg-gray-50 px-4 py-2 border-b border-gray-200 flex items-center justify-between">
                                <span className="font-medium text-gray-700 text-sm">{doc.label}</span>
                                {documents[doc.key] && (
                                    <div className="flex gap-2">
                                        <button 
                                            onClick={() => setSelectedImage(documents[doc.key])}
                                            className="text-primary hover:text-primary-dark p-1"
                                            title="Zoom"
                                        >
                                            <FiZoomIn size={16} />
                                        </button>
                                        <a 
                                            href={documents[doc.key]} 
                                            target="_blank" 
                                            rel="noopener noreferrer"
                                            className="text-gray-500 hover:text-gray-700 p-1"
                                            title="Open in new tab"
                                        >
                                            <FiDownload size={16} />
                                        </a>
                                    </div>
                                )}
                            </div>
                            <div className="aspect-video bg-gray-100 flex items-center justify-center cursor-pointer"
                                onClick={() => documents[doc.key] && setSelectedImage(documents[doc.key])}
                            >
                                {documents[doc.key] ? (
                                    <img 
                                        src={documents[doc.key]} 
                                        alt={doc.label}
                                        className="w-full h-full object-cover"
                                    />
                                ) : (
                                    <div className="text-center text-gray-400">
                                        <FiFileText size={24} className="mx-auto mb-1" />
                                        <p className="text-xs">Not uploaded</p>
                                    </div>
                                )}
                            </div>
                        </div>
                    ))}
                </div>

                {/* Vehicle & Bank Info */}
                <div className="mt-6 grid grid-cols-2 gap-4">
                    <div className="bg-gray-50 rounded-xl p-4 border border-gray-200">
                        <h4 className="font-bold text-gray-900 mb-3 flex items-center gap-2">
                            <FiFileText /> Vehicle Details
                        </h4>
                        <div className="space-y-2 text-sm">
                            <p><span className="text-gray-500">Type:</span> <span className="font-medium">{rider.vehicleInfo?.type || 'N/A'}</span></p>
                            <p><span className="text-gray-500">Model:</span> <span className="font-medium">{rider.vehicleInfo?.model || 'N/A'}</span></p>
                            <p><span className="text-gray-500">Registration:</span> <span className="font-medium">{rider.vehicleInfo?.registrationNumber || 'N/A'}</span></p>
                        </div>
                    </div>
                    <div className="bg-gray-50 rounded-xl p-4 border border-gray-200">
                        <h4 className="font-bold text-gray-900 mb-3 flex items-center gap-2">
                            <FiFileText /> Bank Details
                        </h4>
                        <div className="space-y-2 text-sm">
                            <p><span className="text-gray-500">Bank:</span> <span className="font-medium">{rider.profile?.bankDetails?.bankName || 'N/A'}</span></p>
                            <p><span className="text-gray-500">Account Title:</span> <span className="font-medium">{rider.profile?.bankDetails?.accountTitle || 'N/A'}</span></p>
                            <p><span className="text-gray-500">Account #:</span> <span className="font-medium">{rider.profile?.bankDetails?.accountNumber || 'N/A'}</span></p>
                        </div>
                    </div>
                </div>
            </motion.div>

            {/* Full Image Modal */}
            <AnimatePresence>
                {selectedImage && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-black/90 flex items-center justify-center z-[60] p-4"
                        onClick={() => setSelectedImage(null)}
                    >
                        <button 
                            onClick={() => setSelectedImage(null)}
                            className="absolute top-4 right-4 p-2 bg-white/10 hover:bg-white/20 rounded-full text-white"
                        >
                            <FiX size={24} />
                        </button>
                        <img 
                            src={selectedImage} 
                            alt="Document"
                            className="max-w-full max-h-full object-contain"
                        />
                    </motion.div>
                )}
            </AnimatePresence>
        </motion.div>
    );
};

export default RiderVerifications;
