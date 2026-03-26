import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { 
    FiUpload, FiX, FiCheck, FiFile, FiImage, FiArrowRight, FiArrowLeft, 
    FiAlertCircle, FiCheckCircle 
} from 'react-icons/fi';
import toast from 'react-hot-toast';
import { useUploadRiderDocsMutation, useGetRiderStatusQuery } from '../../api/riderApi';

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

const DOCUMENT_REQUIREMENTS = [
    { 
        key: 'licenseFront', 
        label: "Driving License (Front)", 
        description: "Upload front side of your driving license",
        required: true 
    },
    { 
        key: 'licenseBack', 
        label: "Driving License (Back)", 
        description: "Upload back side of your driving license",
        required: true 
    },
    { 
        key: 'cnicFront', 
        label: "CNIC (Front)", 
        description: "Upload front side of your CNIC card",
        required: true 
    },
    { 
        key: 'cnicBack', 
        label: "CNIC (Back)", 
        description: "Upload back side of your CNIC card",
        required: true 
    },
    { 
        key: 'vehicleReg', 
        label: "Vehicle Registration", 
        description: "Upload vehicle registration document",
        required: true 
    },
    { 
        key: 'riderWithVehicle', 
        label: "Photo with Vehicle", 
        description: "Take a photo standing next to your vehicle",
        required: true 
    }
];

const RiderStep2Documents = () => {
    const navigate = useNavigate();
    const [uploadDocs, { isLoading: isUploading }] = useUploadRiderDocsMutation();
    const { data: statusData } = useGetRiderStatusQuery();

    const [documents, setDocuments] = useState({});
    const [previews, setPreviews] = useState({});
    const [uploadProgress, setUploadProgress] = useState({});
    const [errors, setErrors] = useState({});

    useEffect(() => {
        // Redirect if not coming from step 1
        if (statusData?.data?.status && statusData.data.status !== 'pending') {
            // User might be already past this step
        }
    }, [statusData]);

    const validateFile = (file) => {
        if (!ALLOWED_TYPES.includes(file.type)) {
            return 'Only JPG, PNG, WebP, and PDF files are allowed';
        }
        if (file.size > MAX_FILE_SIZE) {
            return 'File size must be less than 5MB';
        }
        return null;
    };

    const handleFileSelect = (docKey, file) => {
        const error = validateFile(file);
        if (error) {
            setErrors(prev => ({ ...prev, [docKey]: error }));
            toast.error(error);
            return;
        }

        setDocuments(prev => ({ ...prev, [docKey]: file }));
        setErrors(prev => ({ ...prev, [docKey]: '' }));

        // Create preview for images
        if (file.type.startsWith('image/')) {
            const reader = new FileReader();
            reader.onloadend = () => {
                setPreviews(prev => ({ ...prev, [docKey]: reader.result }));
            };
            reader.readAsDataURL(file);
        } else {
            setPreviews(prev => ({ ...prev, [docKey]: 'pdf' }));
        }
    };

    const handleRemove = (docKey) => {
        setDocuments(prev => {
            const newDocs = { ...prev };
            delete newDocs[docKey];
            return newDocs;
        });
        setPreviews(prev => {
            const newPreviews = { ...prev };
            delete newPreviews[docKey];
            return newPreviews;
        });
    };

    const uploadSingleDocument = async (docKey, file) => {
        const formData = new FormData();
        formData.append('document', file);

        setUploadProgress(prev => ({ ...prev, [docKey]: 'uploading' }));

        try {
            await uploadDocs({ docType: docKey, body: formData }).unwrap();
            setUploadProgress(prev => ({ ...prev, [docKey]: 'done' }));
            return true;
        } catch (error) {
            setUploadProgress(prev => ({ ...prev, [docKey]: 'error' }));
            throw error;
        }
    };

    const handleSubmit = async () => {
        // Check all required documents
        const missingDocs = DOCUMENT_REQUIREMENTS.filter(doc => !documents[doc.key]);
        
        if (missingDocs.length > 0) {
            toast.error(`Please upload all required documents: ${missingDocs.map(d => d.label).join(', ')}`);
            return;
        }

        try {
            // Upload all documents
            for (const docKey of Object.keys(documents)) {
                await uploadSingleDocument(docKey, documents[docKey]);
            }

            toast.success('All documents uploaded successfully!');
            navigate('/rider/step3-vehicle');
        } catch (error) {
            toast.error(error?.data?.error || 'Failed to upload documents');
        }
    };

    const handleBack = () => {
        navigate('/rider/step1-basic');
    };

    const allUploaded = DOCUMENT_REQUIREMENTS.every(doc => documents[doc.key]);

    return (
        <div className="min-h-screen bg-gray-50">
            {/* Header */}
            <div className="bg-primary text-white !p-6 sticky !top-0 z-10">
                <div className="flex items-center !gap-3 !mb-4">
                    <div className="!w-10 !h-10 bg-white/20 rounded-xl flex items-center justify-center">
                        <FiFile className="text-white" size={20} />
                    </div>
                    <div>
                        <h1 className="font-black text-lg">FoodTiger Rider</h1>
                        <p className="text-white/70 text-xs">Document Upload</p>
                    </div>
                </div>

                {/* Progress */}
                <div className="flex items-center !gap-2">
                    {[1, 2, 3, 4].map(step => (
                        <div key={step} className="flex items-center">
                            <div className={`!w-8 !h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                                step <= 2 ? 'bg-white text-primary' : 'bg-white/20 text-white/60'
                            }`}>
                                {step < 2 ? <FiCheck size={16} /> : step}
                            </div>
                            {step < 4 && <div className={`!w-8 !h-1 ${step < 2 ? 'bg-white' : 'bg-white/20'}`} />}
                        </div>
                    ))}
                </div>
                <p className="text-white/80 text-sm !mt-2">Step 2 of 4: Upload Documents</p>
            </div>

            {/* Content */}
            <div className="max-w-2xl !mx-auto !p-6 !space-y-4">
                {/* Info Banner */}
                <div className="bg-blue-50 !border !border-blue-200 rounded-xl !p-4 flex !gap-3">
                    <FiAlertCircle className="text-blue-500 flex-shrink-0 !mt-0.5" size={20} />
                    <div>
                        <p className="text-blue-800 font-medium text-sm">Document Requirements</p>
                        <p className="text-blue-600 text-xs !mt-1">
                            All documents must be clear and readable. Supported formats: JPG, PNG, WebP, PDF (max 5MB each)
                        </p>
                    </div>
                </div>

                {/* Document Cards */}
                {DOCUMENT_REQUIREMENTS.map((doc, index) => (
                    <motion.div
                        key={doc.key}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.1 }}
                        className={`bg-white rounded-xl !border-2 overflow-hidden ${
                            documents[doc.key] ? '!border-green-300' : errors[doc.key] ? '!border-red-300' : '!border-gray-200'
                        }`}
                    >
                        <div className="!p-4">
                            <div className="flex items-start justify-between">
                                <div className="flex-1">
                                    <div className="flex items-center !gap-2">
                                        <h3 className="font-bold text-gray-900">{doc.label}</h3>
                                        {doc.required && <span className="text-red-500 text-xs">*</span>}
                                    </div>
                                    <p className="text-gray-500 text-sm !mt-1">{doc.description}</p>
                                </div>
                                {documents[doc.key] && (
                                    <FiCheckCircle className="text-green-500" size={24} />
                                )}
                            </div>

                            {/* Upload Area */}
                            {!documents[doc.key] ? (
                                <label className="!mt-4 block">
                                    <input
                                        type="file"
                                        accept="image/*,.pdf"
                                        onChange={(e) => handleFileSelect(doc.key, e.target.files[0])}
                                        className="hidden"
                                    />
                                    <div className="!border-2 !border-dashed !border-gray-300 rounded-xl !p-6 text-center cursor-pointer hover:!border-primary hover:bg-primary/5 transition-colors">
                                        <FiUpload className="!mx-auto text-gray-400 !mb-2" size={32} />
                                        <p className="text-gray-600 font-medium">Click to upload</p>
                                        <p className="text-gray-400 text-sm !mt-1">JPG, PNG, WebP, PDF up to 5MB</p>
                                    </div>
                                </label>
                            ) : (
                                <div className="!mt-4 relative">
                                    {previews[doc.key] === 'pdf' ? (
                                        <div className="bg-gray-100 rounded-xl !p-8 flex items-center justify-center">
                                            <FiFile className="text-gray-400" size={48} />
                                        </div>
                                    ) : (
                                        <img
                                            src={previews[doc.key]}
                                            alt={doc.label}
                                            className="w-full !h-40 object-cover rounded-xl"
                                        />
                                    )}
                                    <button
                                        onClick={() => handleRemove(doc.key)}
                                        className="absolute !top-2 !right-2 !w-8 !h-8 bg-red-500 text-white rounded-full flex items-center justify-center hover:bg-red-600 transition-colors"
                                    >
                                        <FiX size={16} />
                                    </button>
                                    {uploadProgress[doc.key] === 'uploading' && (
                                        <div className="absolute inset-0 bg-black/50 rounded-xl flex items-center justify-center">
                                            <div className="!w-10 !h-10 !border-4 !border-white !border-t-transparent rounded-full animate-spin" />
                                        </div>
                                    )}
                                </div>
                            )}

                            {errors[doc.key] && (
                                <p className="text-red-500 text-sm !mt-2">{errors[doc.key]}</p>
                            )}
                        </div>
                    </motion.div>
                ))}

                {/* Navigation Buttons */}
                <div className="flex !gap-3 !pt-4">
                    <button
                        onClick={handleBack}
                        className="flex-1 !py-4 bg-gray-100 text-gray-700 rounded-xl font-bold flex items-center justify-center !gap-2 hover:bg-gray-200 transition-colors"
                    >
                        <FiArrowLeft /> Back
                    </button>
                    <button
                        onClick={handleSubmit}
                        disabled={!allUploaded || isUploading}
                        className={`flex-1 !py-4 rounded-xl font-bold flex items-center justify-center !gap-2 transition-colors ${
                            allUploaded
                                ? 'bg-primary text-white hover:bg-primary-dark'
                                : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                        }`}
                    >
                        {isUploading ? (
                            <div className="!w-6 !h-6 !border-2 !border-white !border-t-transparent rounded-full animate-spin" />
                        ) : (
                            <>
                                Continue <FiArrowRight />
                            </>
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default RiderStep2Documents;
