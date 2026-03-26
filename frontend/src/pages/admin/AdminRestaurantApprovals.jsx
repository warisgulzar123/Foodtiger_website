import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
    FiClock, FiCheckCircle, FiXCircle, FiFileText, FiMapPin, 
    FiPhone, FiMail, FiDollarSign, FiEye, FiChevronRight,
    FiAlertCircle, FiMessageSquare, FiDownload
} from 'react-icons/fi';
import { useGetPendingApplicationsQuery, useGetApplicationDetailsQuery,
         useStartReviewMutation, useApproveApplicationMutation,
         useRejectApplicationMutation, useRequestDocumentClarificationMutation } from '../../api/restaurantOnboardingApi';
import Loader from '../../components/ui/Loader';
import toast from 'react-hot-toast';

const statusColors = {
    submitted: { bg: 'bg-blue-100', text: 'text-blue-700', label: 'Submitted' },
    under_review: { bg: 'bg-yellow-100', text: 'text-yellow-700', label: 'Under Review' },
    approved: { bg: 'bg-green-100', text: 'text-green-700', label: 'Approved' },
    rejected: { bg: 'bg-red-100', text: 'text-red-700', label: 'Rejected' }
};

const AdminRestaurantApprovals = () => {
    const [selectedApp, setSelectedApp] = useState(null);
    const [statusFilter, setStatusFilter] = useState('submitted');
    const [showApproveModal, setShowApproveModal] = useState(false);
    const [showRejectModal, setShowRejectModal] = useState(false);
    const [showDocumentViewer, setShowDocumentViewer] = useState(null);

    const { data: applications, isLoading, refetch } = useGetPendingApplicationsQuery({ 
        status: statusFilter 
    });
    
    const { data: appDetails, isLoading: loadingDetails } = useGetApplicationDetailsQuery(selectedApp, {
        skip: !selectedApp
    });

    const [startReview] = useStartReviewMutation();
    const [approveApp] = useApproveApplicationMutation();
    const [rejectApp] = useRejectApplicationMutation();
    const [requestDoc] = useRequestDocumentClarificationMutation();

    const handleStartReview = async (id) => {
        try {
            await startReview(id).unwrap();
            toast.success('Review started');
            refetch();
        } catch (error) {
            toast.error('Failed to start review');
        }
    };

    const handleApprove = async (id, notes, commissionOverride) => {
        try {
            await approveApp({ id, notes, commissionOverride }).unwrap();
            toast.success('Application approved!');
            setShowApproveModal(false);
            setSelectedApp(null);
            refetch();
        } catch (error) {
            toast.error(error?.data?.message || 'Failed to approve');
        }
    };

    const handleReject = async (id, reason, documentFeedback) => {
        try {
            await rejectApp({ id, reason, documentFeedback }).unwrap();
            toast.success('Application rejected');
            setShowRejectModal(false);
            setSelectedApp(null);
            refetch();
        } catch (error) {
            toast.error('Failed to reject');
        }
    };

    if (isLoading) return <Loader />;

    return (
        <div className="!p-6">
            <div className="!mb-6">
                <h1 className="text-2xl font-black text-gray-900">Restaurant Applications</h1>
                <p className="text-gray-500">Review and approve restaurant partner applications</p>
            </div>

            {/* Status Tabs */}
            <div className="flex !gap-2 !mb-6">
                {['submitted', 'under_review', 'approved', 'rejected'].map((status) => (
                    <button
                        key={status}
                        onClick={() => setStatusFilter(status)}
                        className={`!px-4 !py-2 rounded-lg font-medium transition-all ${
                            statusFilter === status
                                ? `${statusColors[status].bg} ${statusColors[status].text}`
                                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                        }`}
                    >
                        {statusColors[status].label}
                    </button>
                ))}
            </div>

            {/* Applications List */}
            <div className="grid lg:grid-cols-3 !gap-6">
                {/* List Panel */}
                <div className="lg:col-span-1 bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                    <div className="!p-4 !border-b !border-gray-100">
                        <h3 className="font-bold text-gray-900">
                            {applications?.data?.length || 0} Applications
                        </h3>
                    </div>
                    <div className="divide-y divide-gray-100 max-h-[calc(100vh-300px)] overflow-y-auto">
                        {applications?.data?.map((app) => (
                            <button
                                key={app._id}
                                onClick={() => setSelectedApp(app._id)}
                                className={`w-full p-4 text-left hover:bg-gray-50 transition-colors ${
                                    selectedApp === app._id ? 'bg-primary/5 border-l-4 border-l-primary' : ''
                                }`}
                            >
                                <div className="flex items-start justify-between">
                                    <div>
                                        <h4 className="font-bold text-gray-900">{app.basicInfo?.restaurantName}</h4>
                                        <p className="text-sm text-gray-500">{app.basicInfo?.email}</p>
                                    </div>
                                    <span className={`!px-2 !py-1 rounded-full text-xs font-medium ${statusColors[app.status]?.bg} ${statusColors[app.status]?.text}`}>
                                        {statusColors[app.status]?.label}
                                    </span>
                                </div>
                                <div className="flex items-center gap-2 mt-2 text-xs text-gray-400">
                                    <FiClock size={12} />
                                    <span>
                                        {app.submittedAt 
                                            ? new Date(app.submittedAt).toLocaleDateString()
                                            : 'Not submitted'
                                        }
                                    </span>
                                </div>
                            </button>
                        ))}
                        {applications?.data?.length === 0 && (
                            <div className="p-8 text-center text-gray-500">
                                No applications found
                            </div>
                        )}
                    </div>
                </div>

                {/* Details Panel */}
                <div className="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-gray-100">
                    {loadingDetails ? (
                        <div className="flex items-center justify-center h-64">
                            <Loader />
                        </div>
                    ) : appDetails?.data ? (
                        <ApplicationDetails
                            application={appDetails.data}
                            onStartReview={handleStartReview}
                            onApprove={() => setShowApproveModal(true)}
                            onReject={() => setShowRejectModal(true)}
                            onViewDocument={(doc) => setShowDocumentViewer(doc)}
                        />
                    ) : (
                        <div className="flex flex-col items-center justify-center h-64 text-gray-400">
                            <FiFileText size={48} className="mb-4" />
                            <p>Select an application to view details</p>
                        </div>
                    )}
                </div>
            </div>

            {/* Approve Modal */}
            <AnimatePresence>
                {showApproveModal && appDetails?.data && (
                    <ApproveModal
                        application={appDetails.data}
                        onConfirm={handleApprove}
                        onClose={() => setShowApproveModal(false)}
                    />
                )}
            </AnimatePresence>

            {/* Reject Modal */}
            <AnimatePresence>
                {showRejectModal && appDetails?.data && (
                    <RejectModal
                        application={appDetails.data}
                        onConfirm={handleReject}
                        onClose={() => setShowRejectModal(false)}
                    />
                )}
            </AnimatePresence>

            {/* Document Viewer */}
            <AnimatePresence>
                {showDocumentViewer && (
                    <DocumentViewer
                        document={showDocumentViewer}
                        onClose={() => setShowDocumentViewer(null)}
                    />
                )}
            </AnimatePresence>
        </div>
    );
};

// Application Details Component
const ApplicationDetails = ({ application, onStartReview, onApprove, onReject, onViewDocument }) => {
    const app = application;

    return (
        <div className="divide-y divide-gray-100">
            {/* Header */}
            <div className="p-6">
                <div className="flex items-start justify-between">
                    <div>
                        <h2 className="text-xl font-black text-gray-900">{app.basicInfo?.restaurantName}</h2>
                        <p className="text-gray-500">Applied {new Date(app.submittedAt).toLocaleDateString()}</p>
                    </div>
                    <span className={`px-3 py-1.5 rounded-full text-sm font-medium ${statusColors[app.status]?.bg} ${statusColors[app.status]?.text}`}>
                        {statusColors[app.status]?.label}
                    </span>
                </div>

                {/* Action Buttons */}
                {app.status === 'submitted' && (
                    <button
                        onClick={() => onStartReview(app._id)}
                        className="mt-4 w-full py-3 bg-yellow-500 text-white rounded-xl font-bold hover:bg-yellow-600 transition-colors"
                    >
                        Start Review
                    </button>
                )}
                {app.status === 'under_review' && (
                    <div className="mt-4 flex gap-3">
                        <button
                            onClick={onApprove}
                            className="flex-1 py-3 bg-green-500 text-white rounded-xl font-bold hover:bg-green-600 transition-colors"
                        >
                            Approve
                        </button>
                        <button
                            onClick={onReject}
                            className="flex-1 py-3 bg-red-500 text-white rounded-xl font-bold hover:bg-red-600 transition-colors"
                        >
                            Reject
                        </button>
                    </div>
                )}
            </div>

            {/* Basic Info */}
            <div className="p-6">
                <h3 className="font-bold text-gray-900 mb-4">Basic Information</h3>
                <div className="grid md:grid-cols-2 gap-4">
                    <InfoItem icon={FiMail} label="Email" value={app.basicInfo?.email} />
                    <InfoItem icon={FiPhone} label="Phone" value={app.basicInfo?.phone} />
                    <InfoItem icon={FiMapPin} label="Address" value={app.basicInfo?.businessAddress?.street} />
                    <InfoItem icon={FiMapPin} label="Area" value={app.basicInfo?.businessAddress?.area} />
                    <div className="md:col-span-2">
                        <label className="text-xs text-gray-500">Cuisine Types</label>
                        <div className="flex flex-wrap gap-1 mt-1">
                            {app.basicInfo?.cuisineTypes?.map((c, i) => (
                                <span key={i} className="px-2 py-1 bg-gray-100 rounded text-xs">{c}</span>
                            ))}
                        </div>
                    </div>
                </div>
            </div>

            {/* Documents */}
            <div className="p-6">
                <h3 className="font-bold text-gray-900 mb-4">Documents</h3>
                <div className="grid md:grid-cols-2 gap-3">
                    {app.documents?.businessCertificate?.url && (
                        <DocumentCard
                            label="Business Certificate"
                            document={app.documents.businessCertificate}
                            onView={() => onViewDocument({ url: app.documents.businessCertificate.url, name: 'Business Certificate' })}
                        />
                    )}
                    {app.documents?.ownerCnicFront?.url && (
                        <DocumentCard
                            label="CNIC Front"
                            document={app.documents.ownerCnicFront}
                            onView={() => onViewDocument({ url: app.documents.ownerCnicFront.url, name: 'CNIC Front' })}
                        />
                    )}
                    {app.documents?.ownerCnicBack?.url && (
                        <DocumentCard
                            label="CNIC Back"
                            document={app.documents.ownerCnicBack}
                            onView={() => onViewDocument({ url: app.documents.ownerCnicBack.url, name: 'CNIC Back' })}
                        />
                    )}
                    {app.documents?.menuDocument?.url && (
                        <DocumentCard
                            label="Menu Document"
                            document={app.documents.menuDocument}
                            onView={() => onViewDocument({ url: app.documents.menuDocument.url, name: 'Menu Document' })}
                        />
                    )}
                </div>
            </div>

            {/* Bank Details */}
            <div className="p-6">
                <h3 className="font-bold text-gray-900 mb-4">Bank Details</h3>
                <div className="grid md:grid-cols-2 gap-4">
                    <InfoItem icon={FiDollarSign} label="Account Title" value={app.bankDetails?.accountTitle} />
                    <InfoItem icon={FiDollarSign} label="Account Number" value={app.bankDetails?.accountNumber} />
                    <InfoItem icon={FiDollarSign} label="Bank Name" value={app.bankDetails?.bankName} />
                    <InfoItem icon={FiDollarSign} label="IBAN" value={app.bankDetails?.iban} />
                </div>
            </div>

            {/* Commercial Package */}
            <div className="p-6">
                <h3 className="font-bold text-gray-900 mb-4">Commercial Package</h3>
                <div className="bg-gray-50 rounded-xl p-4">
                    <div className="flex items-center justify-between">
                        <div>
                            <span className="text-2xl font-black text-primary capitalize">{app.commercialPackage?.tier}</span>
                            <span className="text-gray-500 ml-2">Package</span>
                        </div>
                        <div className="text-right">
                            <span className="text-3xl font-black text-gray-900">{app.commercialPackage?.commission}%</span>
                            <p className="text-xs text-gray-500">commission</p>
                        </div>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1">
                        {app.commercialPackage?.features?.map((f, i) => (
                            <span key={i} className="px-2 py-1 bg-white rounded text-xs text-gray-600">{f}</span>
                        ))}
                    </div>
                </div>
            </div>

            {/* Review Notes */}
            {app.review && (
                <div className="p-6 bg-gray-50">
                    <h3 className="font-bold text-gray-900 mb-4">Review Notes</h3>
                    {app.review.notes && (
                        <div className="bg-white rounded-lg p-3 mb-3">
                            <p className="text-sm text-gray-600">{app.review.notes}</p>
                        </div>
                    )}
                    {app.review.rejectionReason && (
                        <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                            <p className="text-sm text-red-600"><strong>Rejection Reason:</strong> {app.review.rejectionReason}</p>
                        </div>
                    )}
                    {app.review.documentFeedback?.length > 0 && (
                        <div className="mt-3 space-y-2">
                            {app.review.documentFeedback.map((fb, i) => (
                                <div key={i} className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                                    <p className="text-sm text-yellow-800"><strong>{fb.document}:</strong> {fb.issue}</p>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

// Info Item Component
const InfoItem = ({ icon: Icon, label, value }) => (
    <div>
        <label className="text-xs text-gray-500">{label}</label>
        <div className="flex items-center gap-2 mt-1">
            {Icon && <Icon size={14} className="text-gray-400" />}
            <span className="font-medium text-gray-900">{value || '-'}</span>
        </div>
    </div>
);

// Document Card Component
const DocumentCard = ({ label, document, onView }) => (
    <div className="border border-gray-200 rounded-lg p-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
            <FiFileText className="text-gray-400" />
            <div>
                <p className="font-medium text-sm">{label}</p>
                {document.verified && (
                    <span className="text-xs text-green-600">Verified</span>
                )}
            </div>
        </div>
        <button
            onClick={onView}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
        >
            <FiEye className="text-gray-500" />
        </button>
    </div>
);

// Approve Modal
const ApproveModal = ({ application, onConfirm, onClose }) => {
    const [notes, setNotes] = useState('');
    const [commissionOverride, setCommissionOverride] = useState('');

    const handleSubmit = () => {
        onConfirm(application._id, notes, commissionOverride ? parseFloat(commissionOverride) : null);
    };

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
                className="bg-white rounded-2xl max-w-md w-full p-6"
                onClick={(e) => e.stopPropagation()}
            >
                <h3 className="text-xl font-bold text-gray-900 mb-4">Approve Application</h3>
                
                <div className="bg-green-50 border border-green-200 rounded-xl p-4 mb-4">
                    <p className="font-medium text-green-800">{application.basicInfo?.restaurantName}</p>
                    <p className="text-sm text-green-600 mt-1">Current commission: {application.commercialPackage?.commission}%</p>
                </div>

                <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                        Commission Override (optional)
                    </label>
                    <div className="flex items-center gap-2">
                        <input
                            type="number"
                            value={commissionOverride}
                            onChange={(e) => setCommissionOverride(e.target.value)}
                            className="flex-1 px-4 py-2 border border-gray-200 rounded-lg"
                            placeholder="e.g., 20"
                            min="10"
                            max="30"
                        />
                        <span className="text-gray-500">%</span>
                    </div>
                    <p className="text-xs text-gray-400 mt-1">Leave empty to use package default</p>
                </div>

                <div className="mb-6">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                        Notes (optional)
                    </label>
                    <textarea
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        rows={3}
                        className="w-full px-4 py-2 border border-gray-200 rounded-lg resize-none"
                        placeholder="Any special notes for the restaurant..."
                    />
                </div>

                <div className="flex gap-3">
                    <button
                        onClick={onClose}
                        className="flex-1 py-3 border border-gray-200 rounded-xl font-medium hover:bg-gray-50 transition-colors"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={handleSubmit}
                        className="flex-1 py-3 bg-green-500 text-white rounded-xl font-bold hover:bg-green-600 transition-colors"
                    >
                        Approve
                    </button>
                </div>
            </motion.div>
        </motion.div>
    );
};

// Reject Modal
const RejectModal = ({ application, onConfirm, onClose }) => {
    const [reason, setReason] = useState('');
    const [documentFeedback, setDocumentFeedback] = useState([]);

    const handleSubmit = () => {
        if (!reason.trim()) {
            toast.error('Please provide a rejection reason');
            return;
        }
        onConfirm(application._id, reason, documentFeedback);
    };

    const addDocumentFeedback = () => {
        setDocumentFeedback([...documentFeedback, { document: '', issue: '' }]);
    };

    const updateDocumentFeedback = (index, field, value) => {
        const updated = [...documentFeedback];
        updated[index][field] = value;
        setDocumentFeedback(updated);
    };

    const removeDocumentFeedback = (index) => {
        setDocumentFeedback(documentFeedback.filter((_, i) => i !== index));
    };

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
                className="bg-white rounded-2xl max-w-md w-full p-6 max-h-[90vh] overflow-y-auto"
                onClick={(e) => e.stopPropagation()}
            >
                <h3 className="text-xl font-bold text-gray-900 mb-4">Reject Application</h3>
                
                <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-4">
                    <p className="font-medium text-red-800">{application.basicInfo?.restaurantName}</p>
                </div>

                <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                        Rejection Reason *
                    </label>
                    <textarea
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        rows={3}
                        className="w-full px-4 py-2 border border-gray-200 rounded-lg resize-none"
                        placeholder="Explain why the application is being rejected..."
                    />
                </div>

                <div className="mb-6">
                    <div className="flex items-center justify-between mb-2">
                        <label className="text-sm font-medium text-gray-700">
                            Document Feedback (optional)
                        </label>
                        <button
                            type="button"
                            onClick={addDocumentFeedback}
                            className="text-xs text-primary hover:underline"
                        >
                            + Add feedback
                        </button>
                    </div>
                    {documentFeedback.map((fb, index) => (
                        <div key={index} className="bg-gray-50 rounded-lg p-3 mb-2">
                            <select
                                value={fb.document}
                                onChange={(e) => updateDocumentFeedback(index, 'document', e.target.value)}
                                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm mb-2"
                            >
                                <option value="">Select document</option>
                                <option value="business_certificate">Business Certificate</option>
                                <option value="owner_cnic">Owner CNIC</option>
                                <option value="menu">Menu Document</option>
                            </select>
                            <input
                                type="text"
                                value={fb.issue}
                                onChange={(e) => updateDocumentFeedback(index, 'issue', e.target.value)}
                                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm"
                                placeholder="Describe the issue..."
                            />
                            <button
                                type="button"
                                onClick={() => removeDocumentFeedback(index)}
                                className="text-xs text-red-500 mt-1 hover:underline"
                            >
                                Remove
                            </button>
                        </div>
                    ))}
                </div>

                <div className="flex gap-3">
                    <button
                        onClick={onClose}
                        className="flex-1 py-3 border border-gray-200 rounded-xl font-medium hover:bg-gray-50 transition-colors"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={handleSubmit}
                        className="flex-1 py-3 bg-red-500 text-white rounded-xl font-bold hover:bg-red-600 transition-colors"
                    >
                        Reject
                    </button>
                </div>
            </motion.div>
        </motion.div>
    );
};

// Document Viewer
const DocumentViewer = ({ document, onClose }) => {
    const isImage = document.url.match(/\.(jpg|jpeg|png|gif|webp)$/i);

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/90 flex items-center justify-center z-50 p-4"
            onClick={onClose}
        >
            <div className="absolute top-4 right-4 flex items-center gap-4">
                <span className="text-white font-medium">{document.name}</span>
                <a
                    href={document.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-2 bg-white/10 rounded-lg hover:bg-white/20 transition-colors"
                    onClick={(e) => e.stopPropagation()}
                >
                    <FiDownload className="text-white" />
                </a>
                <button
                    onClick={onClose}
                    className="p-2 bg-white/10 rounded-lg hover:bg-white/20 transition-colors"
                >
                    <FiXCircle className="text-white text-xl" />
                </button>
            </div>
            
            {isImage ? (
                <img
                    src={document.url}
                    alt={document.name}
                    className="max-w-full max-h-[90vh] object-contain"
                    onClick={(e) => e.stopPropagation()}
                />
            ) : (
                <iframe
                    src={document.url}
                    className="w-full h-full max-w-4xl max-h-[90vh] bg-white rounded-lg"
                    onClick={(e) => e.stopPropagation()}
                />
            )}
        </motion.div>
    );
};

export default AdminRestaurantApprovals;
