import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { 
    FiChevronRight, FiChevronLeft, FiCheck, FiUpload, 
    FiMapPin, FiPhone, FiMail, FiDollarSign, FiFileText,
    FiAlertCircle, FiInfo, FiCheckCircle
} from 'react-icons/fi';
import { useCreateApplicationMutation, useGetCurrentApplicationQuery, 
         useSaveStep1Mutation, useSaveStep2Mutation, useSaveStep3Mutation,
         useSaveStep4Mutation, useUploadDocumentMutation, useSubmitApplicationMutation } from '../../api/restaurantOnboardingApi';
import toast from 'react-hot-toast';
import KarachiLocationPicker from '../../components/location/KarachiLocationPicker';
import Loader from '../../components/ui/Loader';

// Cuisine options
const CUISINE_OPTIONS = [
    'Pakistani', 'BBQ', 'Fast Food', 'Chinese', 'Italian', 
    'Indian', 'Thai', 'Japanese', 'Mexican', 'Arabic', 
    'Continental', 'Desserts', 'Beverages', 'Street Food',
    'Seafood', 'Healthy Food', 'Cafe', 'Bakery', 'Pizza',
    'Burgers', 'Biryani', 'Karachi Special'
];

// Commission packages
const PACKAGES = {
    basic: {
        name: 'Basic',
        commission: 25,
        color: 'gray',
        features: [
            'Restaurant listing',
            'Order management',
            'Basic analytics',
            'Standard support'
        ]
    },
    standard: {
        name: 'Standard',
        commission: 22,
        color: 'blue',
        features: [
            'All Basic features',
            'Featured listing',
            'Priority support',
            'Advanced analytics',
            'Menu optimization tips'
        ]
    },
    premium: {
        name: 'Premium',
        commission: 18,
        color: 'primary',
        features: [
            'All Standard features',
            'Priority support 24/7',
            'Marketing support',
            'Custom promotions',
            'Dedicated account manager',
            'API access'
        ]
    }
};

const RestaurantOnboarding = () => {
    const navigate = useNavigate();
    const { data: existingApp, isLoading: loadingApp } = useGetCurrentApplicationQuery();
    
    const [createApp] = useCreateApplicationMutation();
    const [saveStep1] = useSaveStep1Mutation();
    const [saveStep2] = useSaveStep2Mutation();
    const [saveStep3] = useSaveStep3Mutation();
    const [saveStep4] = useSaveStep4Mutation();
    const [uploadDoc] = useUploadDocumentMutation();
    const [submitApp] = useSubmitApplicationMutation();

    const [currentStep, setCurrentStep] = useState(1);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [applicationId, setApplicationId] = useState(null);

    // Form data for each step
    const [step1Data, setStep1Data] = useState({
        restaurantName: '',
        email: '',
        phone: '',
        alternatePhone: '',
        street: '',
        area: '',
        city: 'Karachi',
        lat: null,
        lng: null,
        cuisineTypes: [],
        businessRegistrationNumber: '',
        taxId: '',
        description: ''
    });

    const [step2Data, setStep2Data] = useState({
        businessCertificate: null,
        ownerCnicFront: null,
        ownerCnicBack: null,
        menuDocument: null
    });

    const [step3Data, setStep3Data] = useState({
        accountTitle: '',
        accountNumber: '',
        bankName: '',
        iban: '',
        branchCode: ''
    });

    const [step4Data, setStep4Data] = useState({
        tier: 'standard',
        eSignature: null
    });

    const [location, setLocation] = useState(null);
    const [signaturePad, setSignaturePad] = useState(null);

    // Check existing application
    useEffect(() => {
        if (existingApp?.data) {
            const app = existingApp.data;
            setApplicationId(app._id);
            setCurrentStep(app.currentStep || 1);

            // Populate step 1
            if (app.basicInfo) {
                setStep1Data({
                    restaurantName: app.basicInfo.restaurantName || '',
                    email: app.basicInfo.email || '',
                    phone: app.basicInfo.phone || '',
                    alternatePhone: app.basicInfo.alternatePhone || '',
                    street: app.basicInfo.businessAddress?.street || '',
                    area: app.basicInfo.businessAddress?.area || '',
                    city: app.basicInfo.businessAddress?.city || 'Karachi',
                    lat: app.basicInfo.businessAddress?.coordinates?.[1] || null,
                    lng: app.basicInfo.businessAddress?.coordinates?.[0] || null,
                    cuisineTypes: app.basicInfo.cuisineTypes || [],
                    businessRegistrationNumber: app.basicInfo.businessRegistrationNumber || '',
                    taxId: app.basicInfo.taxId || '',
                    description: app.basicInfo.description || ''
                });
            }

            // Populate step 2
            if (app.documents) {
                setStep2Data({
                    businessCertificate: app.documents.businessCertificate?.url ? { url: app.documents.businessCertificate.url } : null,
                    ownerCnicFront: app.documents.ownerCnicFront?.url ? { url: app.documents.ownerCnicFront.url } : null,
                    ownerCnicBack: app.documents.ownerCnicBack?.url ? { url: app.documents.ownerCnicBack.url } : null,
                    menuDocument: app.documents.menuDocument?.url ? { url: app.documents.menuDocument.url } : null
                });
            }

            // Populate step 3
            if (app.bankDetails) {
                setStep3Data({
                    accountTitle: app.bankDetails.accountTitle || '',
                    accountNumber: app.bankDetails.accountNumber || '',
                    bankName: app.bankDetails.bankName || '',
                    iban: app.bankDetails.iban || '',
                    branchCode: app.bankDetails.branchCode || ''
                });
            }

            // Populate step 4
            if (app.commercialPackage) {
                setStep4Data({
                    tier: app.commercialPackage.tier || 'standard',
                    eSignature: app.commercialPackage.eSignature?.signatureData || null
                });
            }

            // Check if already submitted
            if (['submitted', 'under_review', 'approved', 'rejected'].includes(app.status)) {
                navigate('/restaurant/application-status');
            }
        }
    }, [existingApp, navigate]);

    const handleLocationSelect = (loc) => {
        setLocation(loc);
        setStep1Data(prev => ({
            ...prev,
            lat: loc.lat,
            lng: loc.lng,
            area: loc.area || prev.area
        }));
    };

    const handleCuisineToggle = (cuisine) => {
        setStep1Data(prev => ({
            ...prev,
            cuisineTypes: prev.cuisineTypes.includes(cuisine)
                ? prev.cuisineTypes.filter(c => c !== cuisine)
                : [...prev.cuisineTypes, cuisine]
        }));
    };

    const handleFileUpload = async (field, file) => {
        const formData = new FormData();
        formData.append('document', file);

        try {
            const result = await uploadDoc(formData).unwrap();
            setStep2Data(prev => ({
                ...prev,
                [field]: {
                    url: result.data.url,
                    publicId: result.data.publicId,
                    name: file.name
                }
            }));
            toast.success('Document uploaded successfully');
        } catch (error) {
            toast.error('Failed to upload document');
        }
    };

    const handleNext = async () => {
        setIsSubmitting(true);
        try {
            if (currentStep === 1) {
                if (!step1Data.restaurantName || !step1Data.email || !step1Data.phone) {
                    toast.error('Please fill all required fields');
                    setIsSubmitting(false);
                    return;
                }
                if (!step1Data.lat || !step1Data.lng) {
                    toast.error('Please select your restaurant location');
                    setIsSubmitting(false);
                    return;
                }
                await saveStep1(step1Data).unwrap();
            } else if (currentStep === 2) {
                if (!step2Data.businessCertificate || !step2Data.ownerCnicFront || !step2Data.ownerCnicBack) {
                    toast.error('Please upload all required documents');
                    setIsSubmitting(false);
                    return;
                }
                await saveStep2({ documents: step2Data }).unwrap();
            } else if (currentStep === 3) {
                if (!step3Data.accountTitle || !step3Data.accountNumber || !step3Data.bankName || !step3Data.iban) {
                    toast.error('Please fill all required bank details');
                    setIsSubmitting(false);
                    return;
                }
                await saveStep3(step3Data).unwrap();
            } else if (currentStep === 4) {
                if (!step4Data.eSignature) {
                    toast.error('Please provide your e-signature');
                    setIsSubmitting(false);
                    return;
                }
                await saveStep4({
                    tier: step4Data.tier,
                    eSignature: step4Data.eSignature
                }).unwrap();
                
                // Submit the application
                await submitApp().unwrap();
                toast.success('Application submitted successfully!');
                navigate('/restaurant/application-status');
                return;
            }

            setCurrentStep(prev => Math.min(prev + 1, 4));
        } catch (error) {
            toast.error(error?.data?.message || 'Failed to save');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleBack = () => {
        setCurrentStep(prev => Math.max(prev - 1, 1));
    };

    // Signature pad component
    const SignaturePad = () => {
        const canvasRef = useRef(null);
        const [isDrawing, setIsDrawing] = useState(false);

        useEffect(() => {
            const canvas = document.getElementById('signatureCanvas');
            if (canvas) {
                const ctx = canvas.getContext('2d');
                ctx.strokeStyle = '#212529';
                ctx.lineWidth = 2;
                ctx.lineCap = 'round';
            }
        }, []);

        const startDrawing = (e) => {
            const canvas = document.getElementById('signatureCanvas');
            const ctx = canvas.getContext('2d');
            const rect = canvas.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            ctx.beginPath();
            ctx.moveTo(x, y);
            setIsDrawing(true);
        };

        const draw = (e) => {
            if (!isDrawing) return;
            const canvas = document.getElementById('signatureCanvas');
            const ctx = canvas.getContext('2d');
            const rect = canvas.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            ctx.lineTo(x, y);
            ctx.stroke();
        };

        const stopDrawing = () => {
            setIsDrawing(false);
            const canvas = document.getElementById('signatureCanvas');
            const dataUrl = canvas.toDataURL();
            setStep4Data(prev => ({ ...prev, eSignature: dataUrl }));
        };

        const clearSignature = () => {
            const canvas = document.getElementById('signatureCanvas');
            const ctx = canvas.getContext('2d');
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            setStep4Data(prev => ({ ...prev, eSignature: null }));
        };

        return (
            <div className="border-2 border-dashed !border-gray-300 rounded-xl !p-4">
                <canvas
                    id="signatureCanvas"
                    width={400}
                    height={150}
                    className="!w-full bg-gray-50 rounded-lg cursor-crosshair touch-none"
                    onMouseDown={startDrawing}
                    onMouseMove={draw}
                    onMouseUp={stopDrawing}
                    onMouseLeave={stopDrawing}
                    onTouchStart={(e) => {
                        e.preventDefault();
                        const touch = e.touches[0];
                        startDrawing({ clientX: touch.clientX, clientY: touch.clientY });
                    }}
                    onTouchMove={(e) => {
                        e.preventDefault();
                        const touch = e.touches[0];
                        draw({ clientX: touch.clientX, clientY: touch.clientY });
                    }}
                    onTouchEnd={stopDrawing}
                />
                <div className="flex justify-between !mt-2">
                    <span className="text-xs text-gray-500">Sign above</span>
                    <button
                        type="button"
                        onClick={clearSignature}
                        className="text-xs text-primary hover:underline"
                    >
                        Clear
                    </button>
                </div>
            </div>
        );
    };

    if (loadingApp) return <Loader />;

    return (
        <div className="min-h-screen bg-gray-50 !py-8 !px-4">
            <div className="max-w-3xl !mx-auto">
                {/* Header */}
                <div className="text-center !mb-8">
                    <h1 className="text-3xl font-black text-gray-900">Partner with FoodTiger</h1>
                    <p className="text-gray-500 !mt-2">Join Karachi's largest food delivery platform</p>
                </div>

                {/* Progress Steps */}
                <div className="flex items-center justify-center !mb-8">
                    {[1, 2, 3, 4].map((step) => (
                        <div key={step} className="flex items-center">
                            <div className={`!w-10 !h-10 rounded-full flex items-center justify-center font-bold ${
                                currentStep >= step 
                                    ? 'bg-primary text-white' 
                                    : 'bg-gray-200 text-gray-500'
                            }`}>
                                {currentStep > step ? <FiCheck /> : step}
                            </div>
                            {step < 4 && (
                                <div className={`!w-16 !h-1 ${
                                    currentStep > step ? 'bg-primary' : 'bg-gray-200'
                                }`} />
                            )}
                        </div>
                    ))}
                </div>

                {/* Step Labels */}
                <div className="flex justify-between text-xs font-medium text-gray-500 !mb-8 !px-4">
                    <span className={currentStep >= 1 ? 'text-primary' : ''}>Basic Info</span>
                    <span className={currentStep >= 2 ? 'text-primary' : ''}>Documents</span>
                    <span className={currentStep >= 3 ? 'text-primary' : ''}>Bank Details</span>
                    <span className={currentStep >= 4 ? 'text-primary' : ''}>Package</span>
                </div>

                {/* Form Card */}
                <div className="bg-white rounded-2xl shadow-sm !border !border-gray-100 !p-6 md:!p-8">
                    <AnimatePresence mode="wait">
                        {/* Step 1: Basic Information */}
                        {currentStep === 1 && (
                            <motion.div
                                key="step1"
                                initial={{ opacity: 0, x: 20 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: -20 }}
                                className="space-y-6"
                            >
                                <h2 className="text-xl font-bold text-gray-900 mb-6">Basic Information</h2>

                                <div className="grid md:grid-cols-2 gap-4">
                                    <div className="md:col-span-2">
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            Restaurant Name *
                                        </label>
                                        <input
                                            type="text"
                                            value={step1Data.restaurantName}
                                            onChange={(e) => setStep1Data(prev => ({ ...prev, restaurantName: e.target.value }))}
                                            className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                                            placeholder="Your restaurant name"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            <FiMail className="inline mr-1" /> Email *
                                        </label>
                                        <input
                                            type="email"
                                            value={step1Data.email}
                                            onChange={(e) => setStep1Data(prev => ({ ...prev, email: e.target.value }))}
                                            className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                                            placeholder="restaurant@email.com"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            <FiPhone className="inline mr-1" /> Phone *
                                        </label>
                                        <input
                                            type="tel"
                                            value={step1Data.phone}
                                            onChange={(e) => setStep1Data(prev => ({ ...prev, phone: e.target.value }))}
                                            className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                                            placeholder="0300-1234567"
                                        />
                                    </div>

                                    <div className="md:col-span-2">
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            <FiMapPin className="inline mr-1" /> Restaurant Location *
                                        </label>
                                        <KarachiLocationPicker
                                            onLocationSelect={handleLocationSelect}
                                            initialLocation={step1Data.lat ? { lat: step1Data.lat, lng: step1Data.lng } : null}
                                            showMap={true}
                                        />
                                    </div>

                                    <div className="md:col-span-2">
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            Street Address
                                        </label>
                                        <input
                                            type="text"
                                            value={step1Data.street}
                                            onChange={(e) => setStep1Data(prev => ({ ...prev, street: e.target.value }))}
                                            className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                                            placeholder="Shop #, Building, Street"
                                        />
                                    </div>

                                    <div className="md:col-span-2">
                                        <label className="block text-sm font-medium text-gray-700 !mb-2">
                                            Cuisine Types *
                                        </label>
                                        <div className="flex flex-wrap !gap-2">
                                            {CUISINE_OPTIONS.map((cuisine) => (
                                                <button
                                                    key={cuisine}
                                                    type="button"
                                                    onClick={() => handleCuisineToggle(cuisine)}
                                                    className={`!px-3 !py-1.5 rounded-full text-sm font-medium transition-all ${
                                                        step1Data.cuisineTypes.includes(cuisine)
                                                            ? 'bg-primary text-white'
                                                            : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                                    }`}
                                                >
                                                    {cuisine}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            Business Registration #
                                        </label>
                                        <input
                                            type="text"
                                            value={step1Data.businessRegistrationNumber}
                                            onChange={(e) => setStep1Data(prev => ({ ...prev, businessRegistrationNumber: e.target.value }))}
                                            className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            Tax ID (NTN)
                                        </label>
                                        <input
                                            type="text"
                                            value={step1Data.taxId}
                                            onChange={(e) => setStep1Data(prev => ({ ...prev, taxId: e.target.value }))}
                                            className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                                        />
                                    </div>

                                    <div className="md:col-span-2">
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            Description
                                        </label>
                                        <textarea
                                            value={step1Data.description}
                                            onChange={(e) => setStep1Data(prev => ({ ...prev, description: e.target.value }))}
                                            rows={3}
                                            className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none resize-none"
                                            placeholder="Tell customers about your restaurant..."
                                        />
                                    </div>
                                </div>
                            </motion.div>
                        )}

                        {/* Step 2: Documents */}
                        {currentStep === 2 && (
                            <motion.div
                                key="step2"
                                initial={{ opacity: 0, x: 20 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: -20 }}
                                className="space-y-6"
                            >
                                <h2 className="text-xl font-bold text-gray-900 mb-6">Upload Documents</h2>

                                <div className="bg-blue-50 !border !border-blue-200 rounded-xl !p-4 !mb-6">
                                    <div className="flex items-start gap-3">
                                        <FiInfo className="text-blue-500 !mt-0.5" />
                                        <div className="text-sm text-blue-700">
                                            <p className="font-medium">Document Requirements:</p>
                                            <ul className="list-disc list-inside !mt-1 text-blue-600">
                                                <li>All documents must be clear and readable</li>
                                                <li>Accepted formats: JPG, PNG, PDF</li>
                                                <li>Maximum file size: 10MB</li>
                                            </ul>
                                        </div>
                                    </div>
                                </div>

                                {/* Business Certificate */}
                                <DocumentUpload
                                    label="Business Registration Certificate *"
                                    description="Upload your business registration certificate"
                                    value={step2Data.businessCertificate}
                                    onChange={(file) => handleFileUpload('businessCertificate', file)}
                                />

                                {/* CNIC Front */}
                                <DocumentUpload
                                    label="Owner's CNIC (Front) *"
                                    description="Clear photo of the front side of CNIC"
                                    value={step2Data.ownerCnicFront}
                                    onChange={(file) => handleFileUpload('ownerCnicFront', file)}
                                />

                                {/* CNIC Back */}
                                <DocumentUpload
                                    label="Owner's CNIC (Back) *"
                                    description="Clear photo of the back side of CNIC"
                                    value={step2Data.ownerCnicBack}
                                    onChange={(file) => handleFileUpload('ownerCnicBack', file)}
                                />

                                {/* Menu Document */}
                                <DocumentUpload
                                    label="Delivery Menu (Optional)"
                                    description="Upload your menu with prices"
                                    value={step2Data.menuDocument}
                                    onChange={(file) => handleFileUpload('menuDocument', file)}
                                    required={false}
                                />
                            </motion.div>
                        )}

                        {/* Step 3: Bank Details */}
                        {currentStep === 3 && (
                            <motion.div
                                key="step3"
                                initial={{ opacity: 0, x: 20 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: -20 }}
                                className="space-y-6"
                            >
                                <h2 className="text-xl font-bold text-gray-900 mb-6">Bank Details</h2>

                                <div className="bg-green-50 !border !border-green-200 rounded-xl !p-4 !mb-6">
                                    <div className="flex items-start gap-3">
                                        <FiDollarSign className="text-green-500 !mt-0.5" />
                                        <div className="text-sm text-green-700">
                                            <p className="font-medium">Payment Information:</p>
                                            <p className="!mt-1 text-green-600">Your earnings will be transferred to this bank account weekly.</p>
                                        </div>
                                    </div>
                                </div>

                                <div className="grid md:grid-cols-2 gap-4">
                                    <div className="md:col-span-2">
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            Account Title *
                                        </label>
                                        <input
                                            type="text"
                                            value={step3Data.accountTitle}
                                            onChange={(e) => setStep3Data(prev => ({ ...prev, accountTitle: e.target.value }))}
                                            className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                                            placeholder="Account holder name"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            Account Number *
                                        </label>
                                        <input
                                            type="text"
                                            value={step3Data.accountNumber}
                                            onChange={(e) => setStep3Data(prev => ({ ...prev, accountNumber: e.target.value }))}
                                            className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                                            placeholder="0012345678"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            Bank Name *
                                        </label>
                                        <select
                                            value={step3Data.bankName}
                                            onChange={(e) => setStep3Data(prev => ({ ...prev, bankName: e.target.value }))}
                                            className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                                        >
                                            <option value="">Select Bank</option>
                                            <option>HBL</option>
                                            <option>UBL</option>
                                            <option>MCB</option>
                                            <option>Bank Alfalah</option>
                                            <option>Faysal Bank</option>
                                            <option>Standard Chartered</option>
                                            <option>Bank Al Habib</option>
                                            <option>Askari Bank</option>
                                            <option>Soneri Bank</option>
                                            <option>Other</option>
                                        </select>
                                    </div>

                                    <div className="md:col-span-2">
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            IBAN *
                                        </label>
                                        <input
                                            type="text"
                                            value={step3Data.iban}
                                            onChange={(e) => setStep3Data(prev => ({ ...prev, iban: e.target.value.toUpperCase() }))}
                                            className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                                            placeholder="PK36SCBL0000001123456702"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            Branch Code
                                        </label>
                                        <input
                                            type="text"
                                            value={step3Data.branchCode}
                                            onChange={(e) => setStep3Data(prev => ({ ...prev, branchCode: e.target.value }))}
                                            className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                                            placeholder="0123"
                                        />
                                    </div>
                                </div>
                            </motion.div>
                        )}

                        {/* Step 4: Commercial Package */}
                        {currentStep === 4 && (
                            <motion.div
                                key="step4"
                                initial={{ opacity: 0, x: 20 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: -20 }}
                                className="space-y-6"
                            >
                                <h2 className="text-xl font-bold text-gray-900 mb-6">Select Your Package</h2>

                                {/* Package Selection */}
                                <div className="grid md:grid-cols-3 gap-4 mb-6">
                                    {Object.entries(PACKAGES).map(([key, pkg]) => (
                                        <button
                                            key={key}
                                            type="button"
                                            onClick={() => setStep4Data(prev => ({ ...prev, tier: key }))}
                                            className={`relative !p-4 rounded-xl !border-2 text-left transition-all ${
                                                step4Data.tier === key
                                                    ? `!border-${pkg.color === 'primary' ? 'primary' : pkg.color + '-500'} !bg-${pkg.color === 'primary' ? 'primary' : pkg.color + '-50'}`
                                                    : '!border-gray-200 hover:!border-gray-300'
                                            }`}
                                        >
                                            {step4Data.tier === key && (
                                                <div className="absolute !top-2 !right-2">
                                                    <FiCheckCircle className="text-primary text-xl" />
                                                </div>
                                            )}
                                            <h3 className="font-bold text-lg text-gray-900">{pkg.name}</h3>
                                            <p className="text-2xl font-black text-primary !my-2">{pkg.commission}%</p>
                                            <p className="text-xs text-gray-500">commission per order</p>
                                            <ul className="!mt-4 !space-y-1">
                                                {pkg.features.slice(0, 3).map((feature, i) => (
                                                    <li key={i} className="text-xs text-gray-600 flex items-center !gap-1">
                                                        <FiCheck className="text-green-500" size={12} />
                                                        {feature}
                                                    </li>
                                                ))}
                                            </ul>
                                        </button>
                                    ))}
                                </div>

                                {/* Features Comparison */}
                                <div className="bg-gray-50 rounded-xl !p-4 !mb-6">
                                    <h4 className="font-bold text-gray-900 mb-3">Package Features</h4>
                                    <div className="!space-y-2">
                                        {PACKAGES[step4Data.tier].features.map((feature, i) => (
                                            <div key={i} className="flex items-center !gap-2 text-sm text-gray-600">
                                                <FiCheck className="text-green-500" />
                                                {feature}
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {/* Contract Agreement */}
                                <div className="!border !border-gray-200 rounded-xl !p-4 !mb-6">
                                    <h4 className="font-bold text-gray-900 mb-3">Digital Contract</h4>
                                    <p className="text-sm text-gray-600 !mb-4">
                                        By signing below, you agree to the FoodTiger Partner Terms & Conditions, 
                                        including the commission structure and payment terms.
                                    </p>
                                    <SignaturePad />
                                </div>

                                {/* Summary */}
                                <div className="bg-primary/5 rounded-xl !p-4">
                                    <h4 className="font-bold text-gray-900 mb-3">Application Summary</h4>
                                    <div className="space-y-2 text-sm">
                                        <div className="flex justify-between">
                                            <span className="text-gray-600">Restaurant:</span>
                                            <span className="font-medium">{step1Data.restaurantName}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-gray-600">Package:</span>
                                            <span className="font-medium">{PACKAGES[step4Data.tier].name}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-gray-600">Commission:</span>
                                            <span className="font-medium text-primary">{PACKAGES[step4Data.tier].commission}%</span>
                                        </div>
                                    </div>
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>

                    {/* Navigation Buttons */}
                    <div className="flex justify-between !mt-8 !pt-6 !border-t !border-gray-100">
                        <button
                            type="button"
                            onClick={handleBack}
                            disabled={currentStep === 1}
                            className={`flex items-center !gap-2 !px-6 !py-3 rounded-xl font-medium transition-all ${
                                currentStep === 1
                                    ? 'text-gray-300 cursor-not-allowed'
                                    : 'text-gray-600 hover:bg-gray-100'
                            }`}
                        >
                            <FiChevronLeft /> Back
                        </button>

                        <button
                            type="button"
                            onClick={handleNext}
                            disabled={isSubmitting}
                            className="flex items-center !gap-2 !px-8 !py-3 bg-primary text-white rounded-xl font-bold hover:bg-primary-dark transition-all disabled:opacity-50"
                        >
                            {isSubmitting ? (
                                <>
                                    <div className="!w-5 !h-5 !border-2 !border-white !border-t-transparent rounded-full animate-spin" />
                                    Processing...
                                </>
                            ) : currentStep === 4 ? (
                                <>
                                    Submit Application <FiCheck />
                                </>
                            ) : (
                                <>
                                    Continue <FiChevronRight />
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

// Document Upload Component
const DocumentUpload = ({ label, description, value, onChange, required = true }) => {
    const inputRef = useRef(null);

    return (
        <div className="!border !border-gray-200 rounded-xl !p-4">
            <div className="flex items-start justify-between">
                <div>
                    <h4 className="font-medium text-gray-900">
                        {label}
                        {!required && <span className="text-gray-400 text-sm !ml-1">(Optional)</span>}
                    </h4>
                    <p className="text-sm text-gray-500 !mt-1">{description}</p>
                </div>
                {value && (
                    <FiCheckCircle className="text-green-500 text-xl" />
                )}
            </div>

            {value ? (
                <div className="!mt-3 flex items-center !gap-3">
                    <div className="flex-1 bg-gray-50 rounded-lg !p-2 flex items-center !gap-2">
                        <FiFileText className="text-gray-400" />
                        <span className="text-sm text-gray-600 truncate">{value.name || 'Document uploaded'}</span>
                    </div>
                    <button
                        type="button"
                        onClick={() => onChange(null)}
                        className="text-red-500 text-sm hover:underline"
                    >
                        Remove
                    </button>
                </div>
            ) : (
                <label className="!mt-3 flex flex-col items-center justify-center !border-2 border-dashed !border-gray-300 rounded-xl !p-6 cursor-pointer hover:!border-primary transition-colors">
                    <FiUpload className="text-gray-400 text-2xl !mb-2" />
                    <span className="text-sm text-gray-500">Click to upload</span>
                    <input
                        type="file"
                        accept="image/*,.pdf"
                        className="hidden"
                        onChange={(e) => e.target.files[0] && onChange(e.target.files[0])}
                    />
                </label>
            )}
        </div>
    );
};

export default RestaurantOnboarding;
