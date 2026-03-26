import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { 
    FiUser, FiPhone, FiLock, FiChevronRight, FiChevronLeft,
    FiUpload, FiFileText, FiTruck, FiDollarSign, FiCheck,
    FiAlertCircle
} from 'react-icons/fi';
import { 
    useRegisterStep1Mutation, 
    useVerifyPhoneMutation,
    useResendOTPMutation,
    useRegisterStep2Mutation,
    useRegisterStep3Mutation,
    useGetRegistrationProgressQuery 
} from '../../api/riderApi';
import toast from 'react-hot-toast';
import Loader from '../../components/ui/Loader';

const RiderRegistration = () => {
    const navigate = useNavigate();
    const [currentStep, setCurrentStep] = useState(1);
    const [otp, setOtp] = useState(['', '', '', '', '', '']);
    const [formData, setFormData] = useState({
        // Step 1
        name: '',
        email: '',
        phone: '',
        password: '',
        confirmPassword: '',
        // Step 2
        fullName: '',
        alternatePhone: '',
        dateOfBirth: '',
        cnic: '',
        address: { street: '', city: 'Karachi', area: '' },
        emergencyContact: { name: '', phone: '', relation: '' },
        vehicleType: 'motorcycle',
        vehicleModel: '',
        vehicleColor: '',
        registrationNumber: '',
        licenseNumber: '',
        // Step 3
        preferredMethod: 'bank',
        accountTitle: '',
        accountNumber: '',
        bankName: '',
        iban: '',
        jazzCashNumber: '',
        easyPaisaNumber: ''
    });
    const [documents, setDocuments] = useState({
        license: null,
        cnicFront: null,
        cnicBack: null,
        vehicleImage: null,
        profilePhoto: null
    });
    const [documentPreviews, setDocumentPreviews] = useState({});

    const { data: progressData, isLoading: isLoadingProgress } = useGetRegistrationProgressQuery();
    const [registerStep1, { isLoading: isStep1Loading }] = useRegisterStep1Mutation();
    const [verifyPhone, { isLoading: isVerifying }] = useVerifyPhoneMutation();
    const [resendOTP] = useResendOTPMutation();
    const [registerStep2, { isLoading: isStep2Loading }] = useRegisterStep2Mutation();
    const [registerStep3, { isLoading: isStep3Loading }] = useRegisterStep3Mutation();

    // Check existing progress
    useEffect(() => {
        if (progressData?.data) {
            const progress = progressData.data;
            if (progress.step3?.completed) {
                // Already completed registration
                if (progress.userStatus === 'active') {
                    navigate('/rider/home');
                } else {
                    setCurrentStep('pending');
                }
            } else if (progress.step2?.completed) {
                setCurrentStep(3);
            } else if (progress.step1?.completed) {
                setCurrentStep(2);
            }
        }
    }, [progressData, navigate]);

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        if (name.includes('.')) {
            const [parent, child] = name.split('.');
            setFormData(prev => ({
                ...prev,
                [parent]: { ...prev[parent], [child]: value }
            }));
        } else {
            setFormData(prev => ({ ...prev, [name]: value }));
        }
    };

    const handleDocumentChange = (e, docType) => {
        const file = e.target.files[0];
        if (file) {
            setDocuments(prev => ({ ...prev, [docType]: file }));
            const reader = new FileReader();
            reader.onloadend = () => {
                setDocumentPreviews(prev => ({ ...prev, [docType]: reader.result }));
            };
            reader.readAsDataURL(file);
        }
    };

    const handleOtpChange = (index, value) => {
        if (value.length > 1) return;
        const newOtp = [...otp];
        newOtp[index] = value;
        setOtp(newOtp);
        
        // Auto-focus next input
        if (value && index < 5) {
            const nextInput = document.getElementById(`otp-${index + 1}`);
            nextInput?.focus();
        }
    };

    const handleStep1Submit = async (e) => {
        e.preventDefault();
        
        if (formData.password !== formData.confirmPassword) {
            toast.error('Passwords do not match');
            return;
        }

        try {
            await registerStep1({
                name: formData.name,
                email: formData.email,
                phone: formData.phone,
                password: formData.password
            }).unwrap();
            setCurrentStep('verify');
            toast.success('OTP sent to your phone');
        } catch (error) {
            toast.error(error?.data?.message || 'Registration failed');
        }
    };

    const handleVerifyOtp = async () => {
        const otpString = otp.join('');
        if (otpString.length !== 6) {
            toast.error('Please enter complete OTP');
            return;
        }

        try {
            await verifyPhone({ otp: otpString }).unwrap();
            setCurrentStep(2);
            toast.success('Phone verified successfully');
        } catch (error) {
            toast.error(error?.data?.message || 'Invalid OTP');
        }
    };

    const handleResendOtp = async () => {
        try {
            await resendOTP().unwrap();
            toast.success('OTP resent');
        } catch (error) {
            toast.error('Failed to resend OTP');
        }
    };

    const handleStep2Submit = async (e) => {
        e.preventDefault();

        // Validate documents
        const requiredDocs = ['license', 'cnicFront', 'cnicBack', 'vehicleImage'];
        const missingDocs = requiredDocs.filter(doc => !documents[doc]);
        if (missingDocs.length > 0) {
            toast.error(`Please upload: ${missingDocs.join(', ')}`);
            return;
        }

        const data = new FormData();
        // Personal info
        data.append('fullName', formData.fullName);
        data.append('phone', formData.phone);
        data.append('alternatePhone', formData.alternatePhone);
        data.append('dateOfBirth', formData.dateOfBirth);
        data.append('cnic', formData.cnic);
        data.append('address[street]', formData.address.street);
        data.append('address[city]', formData.address.city);
        data.append('address[area]', formData.address.area);
        data.append('emergencyContact[name]', formData.emergencyContact.name);
        data.append('emergencyContact[phone]', formData.emergencyContact.phone);
        data.append('emergencyContact[relation]', formData.emergencyContact.relation);
        // Vehicle info
        data.append('vehicleType', formData.vehicleType);
        data.append('vehicleModel', formData.vehicleModel);
        data.append('vehicleColor', formData.vehicleColor);
        data.append('registrationNumber', formData.registrationNumber);
        data.append('licenseNumber', formData.licenseNumber);
        // Documents
        data.append('license', documents.license);
        data.append('cnicFront', documents.cnicFront);
        data.append('cnicBack', documents.cnicBack);
        data.append('vehicleImage', documents.vehicleImage);
        if (documents.profilePhoto) {
            data.append('profilePhoto', documents.profilePhoto);
        }

        try {
            await registerStep2(data).unwrap();
            setCurrentStep(3);
            toast.success('Documents uploaded successfully');
        } catch (error) {
            toast.error(error?.data?.message || 'Upload failed');
        }
    };

    const handleStep3Submit = async (e) => {
        e.preventDefault();

        try {
            await registerStep3({
                preferredMethod: formData.preferredMethod,
                accountTitle: formData.accountTitle,
                accountNumber: formData.accountNumber,
                bankName: formData.bankName,
                iban: formData.iban,
                jazzCashNumber: formData.jazzCashNumber,
                easyPaisaNumber: formData.easyPaisaNumber
            }).unwrap();
            setCurrentStep('pending');
            toast.success('Registration completed!');
        } catch (error) {
            toast.error(error?.data?.message || 'Failed to save bank details');
        }
    };

    if (isLoadingProgress) return <Loader />;

    // Pending/Under Review Screen
    if (currentStep === 'pending') {
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-white rounded-2xl !p-8 max-w-md !w-full text-center shadow-lg"
                >
                    <div className="!w-20 !h-20 bg-yellow-100 rounded-full flex items-center justify-center !mx-auto !mb-6">
                        <FiClock size={40} className="text-yellow-600" />
                    </div>
                    <h1 className="text-2xl font-bold text-gray-900 !mb-2">Application Under Review</h1>
                    <p className="text-gray-500 mb-6">
                        Your application has been submitted successfully. Our team will review your documents 
                        and you'll be notified once approved.
                    </p>
                    <div className="bg-gray-50 rounded-xl !p-4 text-left !mb-6">
                        <p className="text-sm text-gray-500">This usually takes 1-2 business days.</p>
                        <p className="text-sm text-gray-500 !mt-1">You'll receive an SMS notification.</p>
                    </div>
                    <button
                        onClick={() => navigate('/')}
                        className="w-full !py-3 bg-primary text-white rounded-xl font-bold"
                    >
                        Back to Home
                    </button>
                </motion.div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gray-50">
            {/* Progress Bar */}
            <div className="bg-white !border-b sticky !top-0 z-10">
                <div className="max-w-lg mx-auto p-4">
                    <div className="flex items-center justify-between !mb-2">
                        {[1, 2, 3].map((step) => (
                            <div key={step} className="flex items-center">
                                <div className={`!w-8 !h-8 rounded-full flex items-center justify-center font-bold text-sm ${
                                    currentStep >= step ? 'bg-primary text-white' : 'bg-gray-200 text-gray-500'
                                }`}>
                                    {currentStep > step ? <FiCheck size={16} /> : step}
                                </div>
                                {step < 3 && (
                                    <div className={`!w-20 !h-1 !mx-2 ${
                                        currentStep > step ? 'bg-primary' : 'bg-gray-200'
                                    }`} />
                                )}
                            </div>
                        ))}
                    </div>
                    <div className="flex justify-between text-xs text-gray-500">
                        <span>Basic Info</span>
                        <span>Documents</span>
                        <span>Bank Details</span>
                    </div>
                </div>
            </div>

            <div className="max-w-lg mx-auto p-4">
                <AnimatePresence mode="wait">
                    {/* Step 1: Basic Info */}
                    {currentStep === 1 && (
                        <motion.div
                            key="step1"
                            initial={{ opacity: 0, x: 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -20 }}
                        >
                            <h2 className="text-xl font-bold text-gray-900 mb-6">Create your account</h2>
                            <form onSubmit={handleStep1Submit} className="space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
                                    <input
                                        type="text"
                                        name="name"
                                        value={formData.name}
                                        onChange={handleInputChange}
                                        className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary/50 focus:border-primary"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                                    <input
                                        type="email"
                                        name="email"
                                        value={formData.email}
                                        onChange={handleInputChange}
                                        className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary/50 focus:border-primary"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Phone Number</label>
                                    <div className="relative">
                                        <span className="absolute !left-4 top-1/2 -translate-y-1/2 text-gray-500">+92</span>
                                        <input
                                            type="tel"
                                            name="phone"
                                            value={formData.phone}
                                            onChange={handleInputChange}
                                            placeholder="3XX XXXXXXX"
                                            className="w-full !pl-12 !pr-4 !py-3 !border !border-gray-200 rounded-xl focus:ring-2 focus:ring-primary/50 focus:!border-primary"
                                            required
                                        />
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
                                    <input
                                        type="password"
                                        name="password"
                                        value={formData.password}
                                        onChange={handleInputChange}
                                        className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary/50 focus:border-primary"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Confirm Password</label>
                                    <input
                                        type="password"
                                        name="confirmPassword"
                                        value={formData.confirmPassword}
                                        onChange={handleInputChange}
                                        className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary/50 focus:border-primary"
                                        required
                                    />
                                </div>
                                <button
                                    type="submit"
                                    disabled={isStep1Loading}
                                    className="w-full !py-4 bg-primary text-white rounded-xl font-bold flex items-center justify-center !gap-2"
                                >
                                    Continue <FiChevronRight />
                                </button>
                            </form>
                        </motion.div>
                    )}

                    {/* OTP Verification */}
                    {currentStep === 'verify' && (
                        <motion.div
                            key="verify"
                            initial={{ opacity: 0, x: 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -20 }}
                            className="text-center"
                        >
                            <h2 className="text-xl font-bold text-gray-900 !mb-2">Verify your phone</h2>
                            <p className="text-gray-500 mb-6">Enter the 6-digit code sent to {formData.phone}</p>
                            
                            <div className="flex justify-center !gap-2 !mb-6">
                                {otp.map((digit, index) => (
                                    <input
                                        key={index}
                                        id={`otp-${index}`}
                                        type="text"
                                        inputMode="numeric"
                                        maxLength={1}
                                        value={digit}
                                        onChange={(e) => handleOtpChange(index, e.target.value)}
                                        className="!w-12 !h-12 text-center text-xl font-bold !border !border-gray-200 rounded-xl focus:ring-2 focus:ring-primary/50 focus:!border-primary"
                                    />
                                ))}
                            </div>

                            <button
                                onClick={handleVerifyOtp}
                                disabled={isVerifying}
                                className="w-full !py-4 bg-primary text-white rounded-xl font-bold !mb-4"
                            >
                                Verify
                            </button>

                            <button
                                onClick={handleResendOtp}
                                className="text-primary font-medium"
                            >
                                Resend OTP
                            </button>
                        </motion.div>
                    )}

                    {/* Step 2: Documents */}
                    {currentStep === 2 && (
                        <motion.div
                            key="step2"
                            initial={{ opacity: 0, x: 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -20 }}
                        >
                            <h2 className="text-xl font-bold text-gray-900 mb-6">Personal & Vehicle Details</h2>
                            <form onSubmit={handleStep2Submit} className="!space-y-6">
                                {/* Personal Info Section */}
                                <div className="bg-gray-50 rounded-xl p-4">
                                    <h3 className="font-bold text-gray-900 mb-4 flex items-center gap-2">
                                        <FiUser size={18} /> Personal Information
                                    </h3>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="col-span-2">
                                            <label className="block text-sm font-medium text-gray-700 mb-1">Full Name (as per CNIC)</label>
                                            <input
                                                type="text"
                                                name="fullName"
                                                value={formData.fullName}
                                                onChange={handleInputChange}
                                                className="w-full px-4 py-3 border border-gray-200 rounded-xl"
                                                required
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">CNIC Number</label>
                                            <input
                                                type="text"
                                                name="cnic"
                                                value={formData.cnic}
                                                onChange={handleInputChange}
                                                placeholder="XXXXX-XXXXXXX-X"
                                                className="w-full px-4 py-3 border border-gray-200 rounded-xl"
                                                required
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">Date of Birth</label>
                                            <input
                                                type="date"
                                                name="dateOfBirth"
                                                value={formData.dateOfBirth}
                                                onChange={handleInputChange}
                                                className="w-full px-4 py-3 border border-gray-200 rounded-xl"
                                                required
                                            />
                                        </div>
                                    </div>
                                </div>

                                {/* Vehicle Info Section */}
                                <div className="bg-gray-50 rounded-xl p-4">
                                    <h3 className="font-bold text-gray-900 mb-4 flex items-center gap-2">
                                        <FiTruck size={18} /> Vehicle Information
                                    </h3>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">Vehicle Type</label>
                                            <select
                                                name="vehicleType"
                                                value={formData.vehicleType}
                                                onChange={handleInputChange}
                                                className="w-full px-4 py-3 border border-gray-200 rounded-xl"
                                            >
                                                <option value="motorcycle">Motorcycle</option>
                                                <option value="bicycle">Bicycle</option>
                                                <option value="car">Car</option>
                                                <option value="scooter">Scooter</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">Registration No.</label>
                                            <input
                                                type="text"
                                                name="registrationNumber"
                                                value={formData.registrationNumber}
                                                onChange={handleInputChange}
                                                className="w-full px-4 py-3 border border-gray-200 rounded-xl"
                                                required
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">License Number</label>
                                            <input
                                                type="text"
                                                name="licenseNumber"
                                                value={formData.licenseNumber}
                                                onChange={handleInputChange}
                                                className="w-full px-4 py-3 border border-gray-200 rounded-xl"
                                                required
                                            />
                                        </div>
                                    </div>
                                </div>

                                {/* Documents Upload Section */}
                                <div className="bg-gray-50 rounded-xl p-4">
                                    <h3 className="font-bold text-gray-900 mb-4 flex items-center gap-2">
                                        <FiFileText size={18} /> Upload Documents
                                    </h3>
                                    <div className="grid grid-cols-2 gap-4">
                                        {[
                                            { key: 'license', label: 'Driving License' },
                                            { key: 'cnicFront', label: 'CNIC Front' },
                                            { key: 'cnicBack', label: 'CNIC Back' },
                                            { key: 'vehicleImage', label: 'Vehicle Photo' }
                                        ].map((doc) => (
                                            <div key={doc.key}>
                                                <label className="block text-sm font-medium text-gray-700 mb-1">{doc.label}</label>
                                                <div className="relative">
                                                    <input
                                                        type="file"
                                                        accept="image/*"
                                                        onChange={(e) => handleDocumentChange(e, doc.key)}
                                                        className="hidden"
                                                        id={`doc-${doc.key}`}
                                                    />
                                                    <label
                                                        htmlFor={`doc-${doc.key}`}
                                                        className="block w-full h-24 border-2 border-dashed border-gray-300 rounded-xl cursor-pointer hover:border-primary overflow-hidden"
                                                    >
                                                        {documentPreviews[doc.key] ? (
                                                            <img src={documentPreviews[doc.key]} alt={doc.label} className="w-full h-full object-cover" />
                                                        ) : (
                                                            <div className="h-full flex flex-col items-center justify-center text-gray-400">
                                                                <FiUpload size={20} />
                                                                <span className="text-xs mt-1">Upload</span>
                                                            </div>
                                                        )}
                                                    </label>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                <div className="flex !gap-3">
                                    <button
                                        type="button"
                                        onClick={() => setCurrentStep(1)}
                                        className="py-4 px-6 bg-gray-100 rounded-xl font-medium flex items-center gap-2"
                                    >
                                        <FiChevronLeft /> Back
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={isStep2Loading}
                                        className="flex-1 !py-4 bg-primary text-white rounded-xl font-bold flex items-center justify-center !gap-2"
                                    >
                                        Continue <FiChevronRight />
                                    </button>
                                </div>
                            </form>
                        </motion.div>
                    )}

                    {/* Step 3: Bank Details */}
                    {currentStep === 3 && (
                        <motion.div
                            key="step3"
                            initial={{ opacity: 0, x: 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -20 }}
                        >
                            <h2 className="text-xl font-bold text-gray-900 mb-6">Payment Details</h2>
                            <form onSubmit={handleStep3Submit} className="space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 !mb-2">Preferred Payment Method</label>
                                    <div className="grid grid-cols-3 !gap-3">
                                        {[
                                            { value: 'bank', label: 'Bank Account' },
                                            { value: 'jazzcash', label: 'JazzCash' },
                                            { value: 'easypaisa', label: 'EasyPaisa' }
                                        ].map((method) => (
                                            <button
                                                key={method.value}
                                                type="button"
                                                onClick={() => setFormData(prev => ({ ...prev, preferredMethod: method.value }))}
                                                className={`!p-3 rounded-xl !border-2 text-center font-medium ${
                                                    formData.preferredMethod === method.value
                                                        ? '!border-primary bg-primary/5 text-primary'
                                                        : '!border-gray-200 text-gray-700'
                                                }`}
                                            >
                                                {method.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {formData.preferredMethod === 'bank' && (
                                    <>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">Account Title</label>
                                            <input
                                                type="text"
                                                name="accountTitle"
                                                value={formData.accountTitle}
                                                onChange={handleInputChange}
                                                className="w-full px-4 py-3 border border-gray-200 rounded-xl"
                                                required
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">Bank Name</label>
                                            <input
                                                type="text"
                                                name="bankName"
                                                value={formData.bankName}
                                                onChange={handleInputChange}
                                                className="w-full px-4 py-3 border border-gray-200 rounded-xl"
                                                required
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">Account Number</label>
                                            <input
                                                type="text"
                                                name="accountNumber"
                                                value={formData.accountNumber}
                                                onChange={handleInputChange}
                                                className="w-full px-4 py-3 border border-gray-200 rounded-xl"
                                                required
                                            />
                                        </div>
                                    </>
                                )}

                                {formData.preferredMethod === 'jazzcash' && (
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">JazzCash Number</label>
                                        <input
                                            type="tel"
                                            name="jazzCashNumber"
                                            value={formData.jazzCashNumber}
                                            onChange={handleInputChange}
                                            placeholder="03XX XXXXXXX"
                                            className="w-full px-4 py-3 border border-gray-200 rounded-xl"
                                            required
                                        />
                                    </div>
                                )}

                                {formData.preferredMethod === 'easypaisa' && (
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">EasyPaisa Number</label>
                                        <input
                                            type="tel"
                                            name="easyPaisaNumber"
                                            value={formData.easyPaisaNumber}
                                            onChange={handleInputChange}
                                            placeholder="03XX XXXXXXX"
                                            className="w-full px-4 py-3 border border-gray-200 rounded-xl"
                                            required
                                        />
                                    </div>
                                )}

                                <div className="flex !gap-3 !pt-4">
                                    <button
                                        type="button"
                                        onClick={() => setCurrentStep(2)}
                                        className="py-4 px-6 bg-gray-100 rounded-xl font-medium flex items-center gap-2"
                                    >
                                        <FiChevronLeft /> Back
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={isStep3Loading}
                                        className="flex-1 !py-4 bg-green-500 text-white rounded-xl font-bold"
                                    >
                                        Submit Application
                                    </button>
                                </div>
                            </form>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        </div>
    );
};

export default RiderRegistration;
