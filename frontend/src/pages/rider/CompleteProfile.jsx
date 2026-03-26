import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { motion, AnimatePresence } from 'framer-motion';
import { 
    FiUpload, FiCheck, FiFileText, FiUser, FiTruck, FiCreditCard,
    FiChevronRight, FiChevronLeft, FiLoader, FiX, FiCamera
} from 'react-icons/fi';
import { useGetRiderStatusQuery, useUploadRiderDocsMutation, useUpdateFullRiderProfileMutation, useSubmitForReviewMutation } from '../../api/riderApi';
import Loader from '../../components/ui/Loader';
import toast from 'react-hot-toast';

const STEPS = [
    { id: 1, title: 'Personal Info', icon: FiUser },
    { id: 2, title: 'Vehicle Details', icon: FiTruck },
    { id: 3, title: 'Documents', icon: FiFileText },
    { id: 4, title: 'Bank Details', icon: FiCreditCard },
];

const CompleteProfile = () => {
    const navigate = useNavigate();
    const { user } = useSelector(state => state.auth);
    const { data: statusData, isLoading: isStatusLoading, refetch } = useGetRiderStatusQuery();
    const [uploadDocs, { isLoading: isUploading }] = useUploadRiderDocsMutation();
    const [updateProfile, { isLoading: isUpdating }] = useUpdateFullRiderProfileMutation();
    const [submitForReview, { isLoading: isSubmitting }] = useSubmitForReviewMutation();

    const [currentStep, setCurrentStep] = useState(1);
    const [formData, setFormData] = useState({
        // Personal Info
        profilePhoto: null,
        profilePhotoPreview: null,
        
        // Vehicle Details
        vehicleType: 'motorcycle',
        vehicleModel: '',
        vehicleRegistration: '',
        vehicleYear: '',
        
        // Documents
        licenseFront: null,
        licenseFrontPreview: null,
        licenseBack: null,
        licenseBackPreview: null,
        cnicFront: null,
        cnicFrontPreview: null,
        cnicBack: null,
        cnicBackPreview: null,
        vehiclePhoto: null,
        vehiclePhotoPreview: null,
        
        // Bank Details
        bankName: '',
        accountTitle: '',
        accountNumber: '',
        jazzCash: '',
        easyPaisa: ''
    });

    const [uploadProgress, setUploadProgress] = useState({});

    // Check status on mount
    useEffect(() => {
        refetch();
    }, [refetch]);

    // Redirect if already active
    useEffect(() => {
        if (statusData?.data?.status === 'active') {
            navigate('/rider/dashboard');
        } else if (statusData?.data?.status === 'pending_verification') {
            navigate('/rider/waiting-for-approval');
        }
    }, [statusData, navigate]);

    if (isStatusLoading) return <Loader fullScreen={false} />;

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleFileChange = (e, fieldName) => {
        const file = e.target.files[0];
        if (!file) return;

        // Validate file size (max 5MB)
        if (file.size > 5 * 1024 * 1024) {
            toast.error('File size must be less than 5MB');
            return;
        }

        // Validate file type
        if (!file.type.startsWith('image/')) {
            toast.error('Please upload an image file');
            return;
        }

        // Create preview
        const reader = new FileReader();
        reader.onload = () => {
            setFormData(prev => ({
                ...prev,
                [fieldName]: file,
                [`${fieldName}Preview`]: reader.result
            }));
        };
        reader.readAsDataURL(file);
    };

    const removeFile = (fieldName) => {
        setFormData(prev => ({
            ...prev,
            [fieldName]: null,
            [`${fieldName}Preview`]: null
        }));
    };

    const uploadSingleDocument = async (docType, file) => {
        const formData = new FormData();
        formData.append('document', file);
        formData.append('docType', docType);

        try {
            await uploadDocs({ docType, body: formData }).unwrap();
            return true;
        } catch (error) {
            console.error(`Failed to upload ${docType}:`, error);
            return false;
        }
    };

    const handleNext = () => {
        if (currentStep < 4) {
            setCurrentStep(currentStep + 1);
        }
    };

    const handleBack = () => {
        if (currentStep > 1) {
            setCurrentStep(currentStep - 1);
        }
    };

    const handleSubmit = async () => {
        // Validate required documents
        const requiredDocs = ['licenseFront', 'licenseBack', 'cnicFront', 'cnicBack', 'vehiclePhoto'];
        const missingDocs = requiredDocs.filter(doc => !formData[doc]);
        
        if (missingDocs.length > 0) {
            toast.error('Please upload all required documents');
            return;
        }

        // Validate vehicle details
        if (!formData.vehicleModel || !formData.vehicleRegistration) {
            toast.error('Please fill in all vehicle details');
            return;
        }

        // Validate bank details
        if (!formData.bankName || !formData.accountTitle || !formData.accountNumber) {
            toast.error('Please fill in all bank details');
            return;
        }

        try {
            // Upload documents one by one
            const docMappings = [
                { field: 'licenseFront', type: 'licenseFront' },
                { field: 'licenseBack', type: 'licenseBack' },
                { field: 'cnicFront', type: 'cnicFront' },
                { field: 'cnicBack', type: 'cnicBack' },
                { field: 'vehiclePhoto', type: 'vehicleImage' },
            ];

            let uploadedCount = 0;
            for (const { field, type } of docMappings) {
                setUploadProgress(prev => ({ ...prev, [type]: 'uploading' }));
                const success = await uploadSingleDocument(type, formData[field]);
                if (success) {
                    uploadedCount++;
                    setUploadProgress(prev => ({ ...prev, [type]: 'done' }));
                } else {
                    setUploadProgress(prev => ({ ...prev, [type]: 'error' }));
                    toast.error(`Failed to upload ${type}`);
                    return;
                }
            }

            // Update profile with vehicle and bank details
            await updateProfile({
                vehicleInfo: {
                    type: formData.vehicleType,
                    model: formData.vehicleModel,
                    registration: formData.vehicleRegistration,
                    year: formData.vehicleYear
                },
                bankDetails: {
                    bankName: formData.bankName,
                    accountTitle: formData.accountTitle,
                    accountNumber: formData.accountNumber,
                    jazzCash: formData.jazzCash,
                    easyPaisa: formData.easyPaisa
                }
            }).unwrap();

            // Submit for review - this updates status to pending_verification
            await submitForReview().unwrap();

            toast.success('✅ Application submitted successfully!');
            navigate('/rider/waiting-for-approval');
        } catch (error) {
            toast.error(error?.data?.message || 'Failed to complete profile');
        }
    };

    const renderStepContent = () => {
        switch (currentStep) {
            case 1:
                return <PersonalInfoStep formData={formData} onChange={handleInputChange} onFileChange={handleFileChange} removeFile={removeFile} />;
            case 2:
                return <VehicleDetailsStep formData={formData} onChange={handleInputChange} />;
            case 3:
                return <DocumentsStep formData={formData} onFileChange={handleFileChange} removeFile={removeFile} uploadProgress={uploadProgress} />;
            case 4:
                return <BankDetailsStep formData={formData} onChange={handleInputChange} />;
            default:
                return null;
        }
    };

    return (
        <div className="min-h-screen bg-gray-50">
            {/* Header */}
            <div className="bg-white !border-b !border-gray-200 sticky top-0 z-10">
                <div className="max-w-lg !mx-auto !px-4 !py-4">
                    <h1 className="text-xl font-bold text-gray-900">Complete Your Profile</h1>
                    <p className="text-sm text-gray-500">Step {currentStep} of 4</p>
                </div>
            </div>

            {/* Progress Steps */}
            <div className="bg-white !border-b !border-gray-200">
                <div className="max-w-lg !mx-auto !px-4 !py-3">
                    <div className="flex items-center justify-between">
                        {STEPS.map((step, index) => (
                            <div key={step.id} className="flex items-center">
                                <div className={`flex items-center justify-center !w-10 !h-10 rounded-full ${
                                    currentStep >= step.id 
                                        ? 'bg-primary text-white' 
                                        : 'bg-gray-100 text-gray-400'
                                }`}>
                                    {currentStep > step.id ? (
                                        <FiCheck size={18} />
                                    ) : (
                                        <step.icon size={18} />
                                    )}
                                </div>
                                {index < STEPS.length - 1 && (
                                    <div className={`!w-12 !h-1 !mx-2 ${
                                        currentStep > step.id ? 'bg-primary' : 'bg-gray-200'
                                    }`} />
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Content */}
            <div className="max-w-lg !mx-auto !px-4 !py-6">
                <AnimatePresence mode="wait">
                    <motion.div
                        key={currentStep}
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -20 }}
                        transition={{ duration: 0.2 }}
                    >
                        {renderStepContent()}
                    </motion.div>
                </AnimatePresence>

                {/* Navigation Buttons */}
                <div className="flex !gap-3 !mt-8">
                    {currentStep > 1 && (
                        <button
                            onClick={handleBack}
                            className="flex-1 !py-4 bg-gray-100 text-gray-700 rounded-xl font-bold flex items-center justify-center !gap-2"
                        >
                            <FiChevronLeft /> Back
                        </button>
                    )}
                    {currentStep < 4 ? (
                        <button
                            onClick={handleNext}
                            className="flex-1 !py-4 bg-primary text-white rounded-xl font-bold flex items-center justify-center !gap-2"
                        >
                            Next <FiChevronRight />
                        </button>
                    ) : (
                        <button
                            onClick={handleSubmit}
                            disabled={isUploading || isUpdating}
                            className="flex-1 !py-4 bg-primary text-white rounded-xl font-bold flex items-center justify-center !gap-2 disabled:opacity-50"
                        >
                            {isUploading || isUpdating ? (
                                <>
                                    <FiLoader className="animate-spin" /> Submitting...
                                </>
                            ) : (
                                <>
                                    <FiCheck /> Submit for Review
                                </>
                            )}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};

// Personal Info Step
const PersonalInfoStep = ({ formData, onChange, onFileChange, removeFile }) => {
    return (
        <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-gray-200 p-6">
                <h2 className="text-lg font-bold text-gray-900 mb-4">Profile Photo</h2>
                
                <div className="flex flex-col items-center">
                    {formData.profilePhotoPreview ? (
                        <div className="relative">
                            <img 
                                src={formData.profilePhotoPreview} 
                                alt="Profile" 
                                className="!w-32 !h-32 rounded-full object-cover !border-4 !border-primary"
                            />
                            <button
                                onClick={() => removeFile('profilePhoto')}
                                className="absolute !-top-2 !-right-2 !w-8 !h-8 bg-red-500 text-white rounded-full flex items-center justify-center"
                            >
                                <FiX size={16} />
                            </button>
                        </div>
                    ) : (
                        <label className="!w-32 !h-32 rounded-full bg-gray-100 !border-2 !border-dashed !border-gray-300 flex flex-col items-center justify-center cursor-pointer hover:bg-gray-50">
                            <FiCamera size={32} className="text-gray-400 mb-2" />
                            <span className="text-xs text-gray-500">Add Photo</span>
                            <input 
                                type="file" 
                                accept="image/*"
                                className="hidden" 
                                onChange={(e) => onFileChange(e, 'profilePhoto')}
                            />
                        </label>
                    )}
                </div>
            </div>

            <div className="bg-blue-50 rounded-xl !p-4 text-sm text-blue-700">
                <p>Your profile photo helps customers recognize you during deliveries.</p>
            </div>
        </div>
    );
};

// Vehicle Details Step
const VehicleDetailsStep = ({ formData, onChange }) => {
    return (
        <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-gray-200 p-6">
                <h2 className="text-lg font-bold text-gray-900 mb-4">Vehicle Information</h2>
                
                <div className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Vehicle Type *</label>
                        <select
                            name="vehicleType"
                            value={formData.vehicleType}
                            onChange={onChange}
                            className="w-full p-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent"
                        >
                            <option value="motorcycle">Motorcycle</option>
                            <option value="scooter">Scooter</option>
                            <option value="bicycle">Bicycle</option>
                            <option value="car">Car</option>
                        </select>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Vehicle Model *</label>
                        <input
                            type="text"
                            name="vehicleModel"
                            value={formData.vehicleModel}
                            onChange={onChange}
                            placeholder="e.g., Honda CD 70"
                            className="w-full p-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Registration Number *</label>
                        <input
                            type="text"
                            name="vehicleRegistration"
                            value={formData.vehicleRegistration}
                            onChange={onChange}
                            placeholder="e.g., KHI-1234"
                            className="w-full p-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Year (Optional)</label>
                        <input
                            type="text"
                            name="vehicleYear"
                            value={formData.vehicleYear}
                            onChange={onChange}
                            placeholder="e.g., 2022"
                            className="w-full p-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent"
                        />
                    </div>
                </div>
            </div>
        </div>
    );
};

// Documents Step
const DocumentsStep = ({ formData, onFileChange, removeFile, uploadProgress }) => {
    const documents = [
        { key: 'licenseFront', label: "Driver's License (Front)", required: true },
        { key: 'licenseBack', label: "Driver's License (Back)", required: true },
        { key: 'cnicFront', label: 'CNIC (Front)', required: true },
        { key: 'cnicBack', label: 'CNIC (Back)', required: true },
        { key: 'vehiclePhoto', label: 'Vehicle Photo', required: true },
    ];

    return (
        <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-gray-200 p-6">
                <h2 className="text-lg font-bold text-gray-900 mb-2">Upload Documents</h2>
                <p className="text-sm text-gray-500 mb-4">All documents are required for verification</p>
                
                <div className="space-y-4">
                    {documents.map(doc => (
                        <div key={doc.key} className="!border !border-gray-200 rounded-xl !p-4">
                            <div className="flex items-center justify-between !mb-2">
                                <span className="font-medium text-gray-700">{doc.label}</span>
                                {formData[`${doc.key}Preview`] && (
                                    <span className="text-green-600 text-sm flex items-center !gap-1">
                                        <FiCheck size={14} /> Uploaded
                                    </span>
                                )}
                            </div>
                            
                            {formData[`${doc.key}Preview`] ? (
                                <div className="relative">
                                    <img 
                                        src={formData[`${doc.key}Preview`]} 
                                        alt={doc.label}
                                        className="w-full h-40 object-cover rounded-lg"
                                    />
                                    <button
                                        onClick={() => removeFile(doc.key)}
                                        className="absolute !top-2 !right-2 !w-8 !h-8 bg-red-500 text-white rounded-full flex items-center justify-center"
                                    >
                                        <FiX size={16} />
                                    </button>
                                </div>
                            ) : (
                                <label className="block w-full h-40 !border-2 !border-dashed !border-gray-300 rounded-lg flex flex-col items-center justify-center cursor-pointer hover:bg-gray-50">
                                    <FiUpload size={24} className="text-gray-400 mb-2" />
                                    <span className="text-sm text-gray-500">Click to upload</span>
                                    <input 
                                        type="file" 
                                        accept="image/*"
                                        className="hidden" 
                                        onChange={(e) => onFileChange(e, doc.key)}
                                    />
                                </label>
                            )}
                        </div>
                    ))}
                </div>
            </div>

            <div className="bg-yellow-50 rounded-xl !p-4 text-sm text-yellow-700">
                <p>Make sure all documents are clear and readable. Blurry documents may cause delays in verification.</p>
            </div>
        </div>
    );
};

// Bank Details Step
const BankDetailsStep = ({ formData, onChange }) => {
    return (
        <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-gray-200 p-6">
                <h2 className="text-lg font-bold text-gray-900 mb-2">Bank Account Details</h2>
                <p className="text-sm text-gray-500 mb-4">Your earnings will be transferred to this account</p>
                
                <div className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Bank Name *</label>
                        <select
                            name="bankName"
                            value={formData.bankName}
                            onChange={onChange}
                            className="w-full p-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent"
                        >
                            <option value="">Select Bank</option>
                            <option value="HBL">HBL</option>
                            <option value="UBL">UBL</option>
                            <option value="MCB">MCB</option>
                            <option value="Bank Alfalah">Bank Alfalah</option>
                            <option value="Meezan Bank">Meezan Bank</option>
                            <option value="Faysal Bank">Faysal Bank</option>
                            <option value="Standard Chartered">Standard Chartered</option>
                            <option value="Other">Other</option>
                        </select>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Account Title *</label>
                        <input
                            type="text"
                            name="accountTitle"
                            value={formData.accountTitle}
                            onChange={onChange}
                            placeholder="Your name as per bank record"
                            className="w-full p-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Account Number *</label>
                        <input
                            type="text"
                            name="accountNumber"
                            value={formData.accountNumber}
                            onChange={onChange}
                            placeholder="Your bank account number"
                            className="w-full p-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent"
                        />
                    </div>
                </div>
            </div>

            <div className="bg-white rounded-2xl border border-gray-200 p-6">
                <h2 className="text-lg font-bold text-gray-900 mb-2">Mobile Wallets (Optional)</h2>
                <p className="text-sm text-gray-500 mb-4">Alternative payment methods</p>
                
                <div className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">JazzCash Number</label>
                        <input
                            type="text"
                            name="jazzCash"
                            value={formData.jazzCash}
                            onChange={onChange}
                            placeholder="03XX-XXXXXXX"
                            className="w-full p-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">EasyPaisa Number</label>
                        <input
                            type="text"
                            name="easyPaisa"
                            value={formData.easyPaisa}
                            onChange={onChange}
                            placeholder="03XX-XXXXXXX"
                            className="w-full p-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent"
                        />
                    </div>
                </div>
            </div>

            <div className="bg-green-50 rounded-xl !p-4 text-sm text-green-700">
                <p>Your earnings will be transferred to your bank account every week. Mobile wallets can be used for instant withdrawals.</p>
            </div>
        </div>
    );
};

export default CompleteProfile;
