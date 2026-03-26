import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { 
    FiTruck, FiCheck, FiArrowRight, FiArrowLeft, FiCalendar
} from 'react-icons/fi';
import toast from 'react-hot-toast';
import { useUpdateRiderProfileMutation, useGetRiderStatusQuery } from '../../api/riderApi';

const VEHICLE_TYPES = [
    { value: 'motorcycle', label: 'Motorcycle', icon: '🏍️' },
    { value: 'scooter', label: 'Scooter', icon: '🛵' },
    { value: 'bicycle', label: 'Bicycle', icon: '🚲' },
    { value: 'car', label: 'Car', icon: '🚗' }
];

const VEHICLE_MAKES = [
    'Honda', 'Suzuki', 'Yamaha', 'Kawasaki', 'BMW', 'Toyota', 'Suzuki Mehran',
    'Honda CD 70', 'Honda CG 125', 'Suzuki GS 150', 'Yamaha YBR', 'Other'
];

const VEHICLE_COLORS = [
    'Black', 'White', 'Red', 'Blue', 'Green', 'Yellow', 'Silver', 'Grey', 'Orange', 'Other'
];

const RiderStep3Vehicle = () => {
    const navigate = useNavigate();
    const [updateProfile, { isLoading }] = useUpdateRiderProfileMutation();
    const { data: statusData } = useGetRiderStatusQuery();

    const [formData, setFormData] = useState({
        vehicleType: '',
        vehicleMake: '',
        vehicleModel: '',
        vehicleColor: '',
        registrationNumber: '',
        insuranceExpiry: ''
    });
    const [errors, setErrors] = useState({});

    useEffect(() => {
        // Check if documents are uploaded
        if (statusData?.data && statusData.data.status === 'pending') {
            // Still on step 1 or 2
        }
    }, [statusData]);

    const validateForm = () => {
        const newErrors = {};

        if (!formData.vehicleType) {
            newErrors.vehicleType = 'Please select a vehicle type';
        }
        if (!formData.vehicleMake) {
            newErrors.vehicleMake = 'Please select vehicle make/model';
        }
        if (!formData.vehicleColor) {
            newErrors.vehicleColor = 'Please select vehicle color';
        }
        if (!formData.registrationNumber) {
            newErrors.registrationNumber = 'Registration number is required';
        } else if (!/^[A-Z]{2,3}-\d{3,4}$/i.test(formData.registrationNumber)) {
            newErrors.registrationNumber = 'Invalid format (e.g., KHI-1234)';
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
            await updateProfile({
                vehicleInfo: {
                    type: formData.vehicleType,
                    model: `${formData.vehicleMake} ${formData.vehicleModel}`.trim(),
                    color: formData.vehicleColor,
                    registrationNumber: formData.registrationNumber.toUpperCase(),
                    insuranceExpiry: formData.insuranceExpiry || null
                }
            }).unwrap();

            toast.success('Vehicle details saved!');
            navigate('/rider/step4-payment');
        } catch (error) {
            toast.error(error?.data?.error || 'Failed to save vehicle details');
        }
    };

    const handleBack = () => {
        navigate('/rider/step2-documents');
    };

    return (
        <div className="min-h-screen bg-gray-50">
            {/* Header */}
            <div className="bg-primary text-white !p-6 sticky !top-0 z-10">
                <div className="flex items-center !gap-3 !mb-4">
                    <div className="!w-10 !h-10 bg-white/20 rounded-xl flex items-center justify-center">
                        <FiTruck className="text-white" size={20} />
                    </div>
                    <div>
                        <h1 className="font-black text-lg">FoodTiger Rider</h1>
                        <p className="text-white/70 text-xs">Vehicle Details</p>
                    </div>
                </div>

                {/* Progress */}
                <div className="flex items-center !gap-2">
                    {[1, 2, 3, 4].map(step => (
                        <div key={step} className="flex items-center">
                            <div className={`!w-8 !h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                                step <= 3 ? 'bg-white text-primary' : 'bg-white/20 text-white/60'
                            }`}>
                                {step < 3 ? <FiCheck size={16} /> : step}
                            </div>
                            {step < 4 && <div className={`!w-8 !h-1 ${
                                step < 3 ? 'bg-white' : 'bg-white/20'
                            }`} />}
                        </div>
                    ))}
                </div>
                <p className="text-white/80 text-sm !mt-2">Step 3 of 4: Vehicle Information</p>
            </div>

            {/* Content */}
            <div className="max-w-lg !mx-auto !p-6">
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-white rounded-2xl shadow-sm !border !border-gray-200 !p-6 !space-y-6"
                >
                    <h2 className="text-xl font-bold text-gray-900">Tell us about your vehicle</h2>

                    {/* Vehicle Type */}
                    <div>
                        <label className="text-sm font-medium text-gray-700 !mb-3 block">Vehicle Type *</label>
                        <div className="grid grid-cols-2 !gap-3">
                            {VEHICLE_TYPES.map(type => (
                                <button
                                    key={type.value}
                                    type="button"
                                    onClick={() => setFormData(prev => ({ ...prev, vehicleType: type.value }))}
                                    className={`!p-4 rounded-xl !border-2 text-left transition-all ${
                                        formData.vehicleType === type.value
                                            ? '!border-primary bg-primary/5'
                                            : '!border-gray-200 hover:!border-gray-300'
                                    }`}
                                >
                                    <span className="text-2xl">{type.icon}</span>
                                    <p className="font-medium text-gray-900 !mt-1">{type.label}</p>
                                </button>
                            ))}
                        </div>
                        {errors.vehicleType && <p className="text-red-500 text-sm mt-2">{errors.vehicleType}</p>}
                    </div>

                    {/* Vehicle Make/Model */}
                    <div>
                        <label className="text-sm font-medium text-gray-700 mb-1 block">Vehicle Make/Model *</label>
                        <select
                            name="vehicleMake"
                            value={formData.vehicleMake}
                            onChange={handleChange}
                            className={`w-full !p-4 bg-gray-50 rounded-xl !border-2 ${
                                errors.vehicleMake ? '!border-red-300' : '!border-transparent focus:!border-primary'
                            } transition-all outline-none`}
                        >
                            <option value="">Select make/model</option>
                            {VEHICLE_MAKES.map(make => (
                                <option key={make} value={make}>{make}</option>
                            ))}
                        </select>
                        {errors.vehicleMake && <p className="text-red-500 text-sm mt-1">{errors.vehicleMake}</p>}
                    </div>

                    {/* Custom Model Input */}
                    <div>
                        <label className="text-sm font-medium text-gray-700 mb-1 block">Model Year/Variant (Optional)</label>
                        <input
                            type="text"
                            name="vehicleModel"
                            value={formData.vehicleModel}
                            onChange={handleChange}
                            placeholder="e.g., 2023, 150cc"
                            className="w-full !p-4 bg-gray-50 rounded-xl !border-2 !border-transparent focus:!border-primary transition-all outline-none"
                        />
                    </div>

                    {/* Vehicle Color */}
                    <div>
                        <label className="text-sm font-medium text-gray-700 mb-1 block">Vehicle Color *</label>
                        <div className="flex flex-wrap !gap-2">
                            {VEHICLE_COLORS.map(color => (
                                <button
                                    key={color}
                                    type="button"
                                    onClick={() => setFormData(prev => ({ ...prev, vehicleColor: color }))}
                                    className={`!px-4 !py-2 rounded-full text-sm font-medium transition-all ${
                                        formData.vehicleColor === color
                                            ? 'bg-primary text-white'
                                            : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                                    }`}
                                >
                                    {color}
                                </button>
                            ))}
                        </div>
                        {errors.vehicleColor && <p className="text-red-500 text-sm mt-2">{errors.vehicleColor}</p>}
                    </div>

                    {/* Registration Number */}
                    <div>
                        <label className="text-sm font-medium text-gray-700 mb-1 block">Registration Number *</label>
                        <input
                            type="text"
                            name="registrationNumber"
                            value={formData.registrationNumber}
                            onChange={handleChange}
                            placeholder="e.g., KHI-1234"
                            className={`w-full !p-4 bg-gray-50 rounded-xl !border-2 ${
                                errors.registrationNumber ? '!border-red-300' : '!border-transparent focus:!border-primary'
                            } transition-all outline-none uppercase`}
                        />
                        <p className="text-gray-400 text-xs !mt-1">Format: ABC-1234 (e.g., KHI-5678)</p>
                        {errors.registrationNumber && <p className="text-red-500 text-sm mt-1">{errors.registrationNumber}</p>}
                    </div>

                    {/* Insurance Expiry */}
                    <div>
                        <label className="text-sm font-medium text-gray-700 mb-1 block">Insurance Expiry Date (Optional)</label>
                        <div className="relative">
                            <FiCalendar className="absolute !left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                            <input
                                type="date"
                                name="insuranceExpiry"
                                value={formData.insuranceExpiry}
                                onChange={handleChange}
                                className="w-full !pl-12 !p-4 bg-gray-50 rounded-xl !border-2 !border-transparent focus:!border-primary transition-all outline-none"
                            />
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
                        disabled={isLoading}
                        className="flex-1 !py-4 bg-primary text-white rounded-xl font-bold flex items-center justify-center !gap-2 hover:bg-primary-dark transition-colors disabled:opacity-50"
                    >
                        {isLoading ? (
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

export default RiderStep3Vehicle;
