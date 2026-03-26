import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { 
    FiCreditCard, FiCheck, FiArrowRight, FiArrowLeft, FiDollarSign
} from 'react-icons/fi';
import toast from 'react-hot-toast';
import { useUpdateRiderProfileMutation, useSubmitForReviewMutation } from '../../api/riderApi';

const PAYMENT_METHODS = [
    { value: 'bank', label: 'Bank Account', icon: '🏦', recommended: true },
    { value: 'jazzcash', label: 'JazzCash', icon: '📱' },
    { value: 'easypaisa', label: 'EasyPaisa', icon: '💚' }
];

const BANKS = [
    'HBL', 'UBL', 'MCB', 'Bank Alfalah', 'Meezan Bank', 'Standard Chartered',
    'Faysal Bank', 'Bank Al-Habib', 'Silk Bank', 'Askari Bank', 'Other'
];

const RiderStep4Payment = () => {
    const navigate = useNavigate();
    const [updateProfile, { isLoading: isUpdating }] = useUpdateRiderProfileMutation();
    const [submitForReview, { isLoading: isSubmitting }] = useSubmitForReviewMutation();

    const [selectedMethod, setSelectedMethod] = useState('bank');
    const [formData, setFormData] = useState({
        // Bank
        accountTitle: '',
        accountNumber: '',
        bankName: '',
        iban: '',
        // JazzCash
        jazzCashNumber: '',
        // EasyPaisa
        easyPaisaNumber: ''
    });
    const [errors, setErrors] = useState({});

    const validateForm = () => {
        const newErrors = {};

        if (selectedMethod === 'bank') {
            if (!formData.accountTitle) newErrors.accountTitle = 'Account title is required';
            if (!formData.accountNumber) newErrors.accountNumber = 'Account number is required';
            if (!formData.bankName) newErrors.bankName = 'Bank name is required';
        } else if (selectedMethod === 'jazzcash') {
            if (!formData.jazzCashNumber) newErrors.jazzCashNumber = 'JazzCash number is required';
            else if (formData.jazzCashNumber.length < 10) newErrors.jazzCashNumber = 'Invalid number';
        } else if (selectedMethod === 'easypaisa') {
            if (!formData.easyPaisaNumber) newErrors.easyPaisaNumber = 'EasyPaisa number is required';
            else if (formData.easyPaisaNumber.length < 10) newErrors.easyPaisaNumber = 'Invalid number';
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
        if (errors[name]) {
            setErrors(prev => ({ ...prev, [name]: '' }));
        }
    };

    const handleSubmit = async () => {
        if (!validateForm()) {
            toast.error('Please fix the errors');
            return;
        }

        try {
            const bankDetails = {
                preferredMethod: selectedMethod
            };

            if (selectedMethod === 'bank') {
                bankDetails.accountTitle = formData.accountTitle;
                bankDetails.accountNumber = formData.accountNumber;
                bankDetails.bankName = formData.bankName;
                bankDetails.iban = formData.iban;
            } else if (selectedMethod === 'jazzcash') {
                bankDetails.jazzCashNumber = formData.jazzCashNumber;
            } else if (selectedMethod === 'easypaisa') {
                bankDetails.easyPaisaNumber = formData.easyPaisaNumber;
            }

            // Save bank details
            await updateProfile({ bankDetails }).unwrap();

            // Submit application for review
            await submitForReview().unwrap();

            toast.success('Application submitted successfully!');
            navigate('/rider/waiting-for-approval');
        } catch (error) {
            toast.error(error?.data?.error || 'Failed to submit application');
        }
    };

    const handleBack = () => {
        navigate('/rider/step3-vehicle');
    };

    return (
        <div className="min-h-screen bg-gray-50">
            {/* Header */}
            <div className="bg-primary text-white !p-6 sticky !top-0 z-10">
                <div className="flex items-center !gap-3 !mb-4">
                    <div className="!w-10 !h-10 bg-white/20 rounded-xl flex items-center justify-center">
                        <FiCreditCard className="text-white" size={20} />
                    </div>
                    <div>
                        <h1 className="font-black text-lg">FoodTiger Rider</h1>
                        <p className="text-white/70 text-xs">Payment Details</p>
                    </div>
                </div>

                {/* Progress */}
                <div className="flex items-center !gap-2">
                    {[1, 2, 3, 4].map(step => (
                        <div key={step} className="flex items-center">
                            <div className={`!w-8 !h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                                step <= 4 ? 'bg-white text-primary' : 'bg-white/20 text-white/60'
                            }`}>
                                {step < 4 ? <FiCheck size={16} /> : step}
                            </div>
                            {step < 4 && <div className={`!w-8 !h-1 ${step < 4 ? 'bg-white' : 'bg-white/20'}`} />}
                        </div>
                    ))}
                </div>
                <p className="text-white/80 text-sm !mt-2">Step 4 of 4: Payment Information</p>
            </div>

            {/* Content */}
            <div className="max-w-lg !mx-auto !p-6">
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-white rounded-2xl shadow-sm !border !border-gray-200 !p-6 !space-y-6"
                >
                    <div>
                        <h2 className="text-xl font-bold text-gray-900">How would you like to receive payments?</h2>
                        <p className="text-gray-500 text-sm !mt-1">Your earnings will be transferred to this account</p>
                    </div>

                    {/* Payment Method Selection */}
                    <div className="!space-y-3">
                        {PAYMENT_METHODS.map(method => (
                            <button
                                key={method.value}
                                type="button"
                                onClick={() => setSelectedMethod(method.value)}
                                className={`w-full !p-4 rounded-xl !border-2 text-left transition-all flex items-center justify-between ${
                                    selectedMethod === method.value
                                        ? '!border-primary bg-primary/5'
                                        : '!border-gray-200 hover:!border-gray-300'
                                }`}
                            >
                                <div className="flex items-center !gap-3">
                                    <span className="text-2xl">{method.icon}</span>
                                    <div>
                                        <p className="font-medium text-gray-900">{method.label}</p>
                                        {method.recommended && (
                                            <span className="text-xs text-primary font-medium">Recommended</span>
                                        )}
                                    </div>
                                </div>
                                <div className={`!w-6 !h-6 rounded-full !border-2 flex items-center justify-center ${
                                    selectedMethod === method.value
                                        ? 'border-primary bg-primary'
                                        : 'border-gray-300'
                                }`}>
                                    {selectedMethod === method.value && <FiCheck size={14} className="text-white" />}
                                </div>
                            </button>
                        ))}
                    </div>

                    {/* Bank Account Form */}
                    {selectedMethod === 'bank' && (
                        <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            className="!space-y-4 !pt-4"
                        >
                            <div>
                                <label className="text-sm font-medium text-gray-700 !mb-1 block">Account Title *</label>
                                <input
                                    type="text"
                                    name="accountTitle"
                                    value={formData.accountTitle}
                                    onChange={handleChange}
                                    placeholder="Account holder's name"
                                    className={`w-full !p-4 bg-gray-50 rounded-xl !border-2 ${
                                        errors.accountTitle ? '!border-red-300' : '!border-transparent focus:!border-primary'
                                    } transition-all outline-none`}
                                />
                                {errors.accountTitle && <p className="text-red-500 text-sm !mt-1">{errors.accountTitle}</p>}
                            </div>

                            <div>
                                <label className="text-sm font-medium text-gray-700 !mb-1 block">Bank Name *</label>
                                <select
                                    name="bankName"
                                    value={formData.bankName}
                                    onChange={handleChange}
                                    className={`w-full !p-4 bg-gray-50 rounded-xl !border-2 ${
                                        errors.bankName ? '!border-red-300' : '!border-transparent focus:!border-primary'
                                    } transition-all outline-none`}
                                >
                                    <option value="">Select bank</option>
                                    {BANKS.map(bank => (
                                        <option key={bank} value={bank}>{bank}</option>
                                    ))}
                                </select>
                                {errors.bankName && <p className="text-red-500 text-sm !mt-1">{errors.bankName}</p>}
                            </div>

                            <div>
                                <label className="text-sm font-medium text-gray-700 !mb-1 block">Account Number *</label>
                                <input
                                    type="text"
                                    name="accountNumber"
                                    value={formData.accountNumber}
                                    onChange={handleChange}
                                    placeholder="Your account number"
                                    className={`w-full !p-4 bg-gray-50 rounded-xl !border-2 ${
                                        errors.accountNumber ? '!border-red-300' : '!border-transparent focus:!border-primary'
                                    } transition-all outline-none`}
                                />
                                {errors.accountNumber && <p className="text-red-500 text-sm !mt-1">{errors.accountNumber}</p>}
                            </div>

                            <div>
                                <label className="text-sm font-medium text-gray-700 !mb-1 block">IBAN (Optional)</label>
                                <input
                                    type="text"
                                    name="iban"
                                    value={formData.iban}
                                    onChange={handleChange}
                                    placeholder="PK36SCBL0000001123456702"
                                    className="w-full !p-4 bg-gray-50 rounded-xl !border-2 !border-transparent focus:!border-primary transition-all outline-none"
                                />
                            </div>
                        </motion.div>
                    )}

                    {/* JazzCash Form */}
                    {selectedMethod === 'jazzcash' && (
                        <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            className="!space-y-4 !pt-4"
                        >
                            <div>
                                <label className="text-sm font-medium text-gray-700 !mb-1 block">JazzCash Number *</label>
                                <div className="relative">
                                    <span className="absolute !left-4 top-1/2 -translate-y-1/2 text-gray-500 font-medium">+92</span>
                                    <input
                                        type="tel"
                                        name="jazzCashNumber"
                                        value={formData.jazzCashNumber}
                                        onChange={handleChange}
                                        placeholder="3XX XXXXXXX"
                                        className={`w-full !pl-16 !p-4 bg-gray-50 rounded-xl !border-2 ${
                                            errors.jazzCashNumber ? '!border-red-300' : '!border-transparent focus:!border-primary'
                                        } transition-all outline-none`}
                                    />
                                </div>
                                {errors.jazzCashNumber && <p className="text-red-500 text-sm !mt-1">{errors.jazzCashNumber}</p>}
                            </div>
                        </motion.div>
                    )}

                    {/* EasyPaisa Form */}
                    {selectedMethod === 'easypaisa' && (
                        <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            className="!space-y-4 !pt-4"
                        >
                            <div>
                                <label className="text-sm font-medium text-gray-700 !mb-1 block">EasyPaisa Number *</label>
                                <div className="relative">
                                    <span className="absolute !left-4 top-1/2 -translate-y-1/2 text-gray-500 font-medium">+92</span>
                                    <input
                                        type="tel"
                                        name="easyPaisaNumber"
                                        value={formData.easyPaisaNumber}
                                        onChange={handleChange}
                                        placeholder="3XX XXXXXXX"
                                        className={`w-full !pl-16 !p-4 bg-gray-50 rounded-xl !border-2 ${
                                            errors.easyPaisaNumber ? '!border-red-300' : '!border-transparent focus:!border-primary'
                                        } transition-all outline-none`}
                                    />
                                </div>
                                {errors.easyPaisaNumber && <p className="text-red-500 text-sm !mt-1">{errors.easyPaisaNumber}</p>}
                            </div>
                        </motion.div>
                    )}

                    {/* Info Box */}
                    <div className="bg-yellow-50 !border !border-yellow-200 rounded-xl !p-4 flex !gap-3">
                        <FiDollarSign className="text-yellow-600 flex-shrink-0 !mt-0.5" size={20} />
                        <div>
                            <p className="text-yellow-800 font-medium text-sm">Payment Schedule</p>
                            <p className="text-yellow-600 text-xs !mt-1">
                                Earnings are transferred every Monday for orders delivered in the previous week.
                            </p>
                        </div>
                    </div>
                </motion.div>

                {/* Navigation Buttons */}
                <div className="flex !gap-3 !mt-6">
                    <button
                        onClick={handleBack}
                        className="flex-1 !py-4 bg-gray-100 text-gray-700 rounded-xl font-bold flex items-center justify-center !gap-2 hover:bg-gray-200 transition-colors"
                    >
                        <FiArrowLeft /> Back
                    </button>
                    <button
                        onClick={handleSubmit}
                        disabled={isUpdating || isSubmitting}
                        className="flex-1 !py-4 bg-primary text-white rounded-xl font-bold flex items-center justify-center !gap-2 hover:bg-primary-dark transition-colors disabled:opacity-50"
                    >
                        {(isUpdating || isSubmitting) ? (
                            <div className="!w-6 !h-6 !border-2 !border-white !border-t-transparent rounded-full animate-spin" />
                        ) : (
                            <>
                                Submit Application <FiArrowRight />
                            </>
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default RiderStep4Payment;
