import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FiUser, FiMail, FiPhone, FiLock, FiCamera, FiArrowRight, FiEye, FiEyeOff } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { useDispatch } from 'react-redux';
import { useRegisterRiderMutation } from '../../api/riderApi';
import { setCredentials } from '../../features/authSlice';

const RiderStep1Basic = () => {
    const navigate = useNavigate();
    const dispatch = useDispatch();
    const [registerRider, { isLoading }] = useRegisterRiderMutation();

    const [formData, setFormData] = useState({
        name: '',
        email: '',
        phone: '',
        password: '',
        confirmPassword: '',
        profilePhoto: null
    });
    const [showPassword, setShowPassword] = useState(false);
    const [errors, setErrors] = useState({});
    const [photoPreview, setPhotoPreview] = useState(null);

    const validateForm = () => {
        const newErrors = {};
        
        if (!formData.name.trim()) {
            newErrors.name = 'Full name is required';
        }
        
        if (!formData.email.trim()) {
            newErrors.email = 'Email is required';
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
            newErrors.email = 'Invalid email format';
        }
        
        if (!formData.phone.trim()) {
            newErrors.phone = 'Phone number is required';
        } else if (formData.phone.length < 10) {
            newErrors.phone = 'Invalid phone number';
        }
        
        if (!formData.password) {
            newErrors.password = 'Password is required';
        } else if (formData.password.length < 6) {
            newErrors.password = 'Password must be at least 6 characters';
        }
        
        if (formData.password !== formData.confirmPassword) {
            newErrors.confirmPassword = 'Passwords do not match';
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

    const handlePhotoChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            if (file.size > 5 * 1024 * 1024) {
                toast.error('Photo must be less than 5MB');
                return;
            }
            setFormData(prev => ({ ...prev, profilePhoto: file }));
            const reader = new FileReader();
            reader.onloadend = () => setPhotoPreview(reader.result);
            reader.readAsDataURL(file);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        
        if (!validateForm()) {
            toast.error('Please fix the errors');
            return;
        }

        try {
            const result = await registerRider({
                name: formData.name,
                email: formData.email,
                phone: formData.phone.startsWith('+') ? formData.phone : `+92${formData.phone.replace(/^0/, '')}`,
                password: formData.password
            }).unwrap();

            dispatch(setCredentials({
                user: result.user,
                token: result.token
            }));

            toast.success('Account created! Continue with document upload.');
            navigate('/rider/step2-documents');
        } catch (error) {
            toast.error(error?.data?.error || 'Registration failed');
        }
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-primary via-primary-dark to-primary/90 flex flex-col">
            {/* Header */}
            <div className="!p-6">
                <div className="flex items-center !gap-3">
                    <div className="!w-12 !h-12 bg-white rounded-xl flex items-center justify-center">
                        <FiUser className="text-primary" size={24} />
                    </div>
                    <div>
                        <h1 className="text-white font-black text-xl">FoodTiger</h1>
                        <p className="text-white/70 text-xs font-medium">Rider Registration</p>
                    </div>
                </div>
            </div>

            {/* Progress Indicator */}
            <div className="!px-6 !pb-4">
                <div className="flex items-center !gap-2">
                    {[1, 2, 3, 4].map(step => (
                        <div key={step} className="flex items-center">
                            <div className={`!w-8 !h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                                step === 1 ? 'bg-white text-primary' : 'bg-white/20 text-white/60'
                            }`}>
                                {step}
                            </div>
                            {step < 4 && <div className="!w-8 !h-1 bg-white/20" />}
                        </div>
                    ))}
                </div>
                <p className="text-white/80 text-sm !mt-2">Step 1 of 4: Basic Information</p>
            </div>

            {/* Form */}
            <div className="flex-1 flex flex-col justify-end">
                <motion.div
                    initial={{ y: 100, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    className="bg-white rounded-t-[2.5rem] !p-8 !pb-12"
                >
                    <h2 className="text-2xl font-black text-gray-900 !mb-6">Create Your Account</h2>

                    <form onSubmit={handleSubmit} className="!space-y-4">
                        {/* Profile Photo */}
                        <div className="flex justify-center !mb-6">
                            <label className="relative cursor-pointer">
                                <input
                                    type="file"
                                    accept="image/*"
                                    onChange={handlePhotoChange}
                                    className="hidden"
                                />
                                <div className="!w-24 !h-24 rounded-full bg-gray-100 !border-2 !border-dashed !border-gray-300 flex items-center justify-center overflow-hidden hover:border-primary transition-colors">
                                    {photoPreview ? (
                                        <img src={photoPreview} alt="Preview" className="w-full h-full object-cover" />
                                    ) : (
                                        <FiCamera size={32} className="text-gray-400" />
                                    )}
                                </div>
                                {photoPreview && (
                                    <div className="absolute bottom-0 right-0 !w-8 !h-8 bg-primary rounded-full flex items-center justify-center">
                                        <FiCamera size={16} className="text-white" />
                                    </div>
                                )}
                            </label>
                        </div>

                        {/* Full Name */}
                        <div>
                            <label className="text-sm font-medium text-gray-700 !mb-1 block">Full Name *</label>
                            <div className="relative">
                                <FiUser className="absolute !left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                                <input
                                    type="text"
                                    name="name"
                                    value={formData.name}
                                    onChange={handleChange}
                                    placeholder="John Doe"
                                    className={`w-full !pl-12 !pr-4 !py-4 bg-gray-50 rounded-xl text-lg focus:ring-2 focus:ring-primary/20 outline-none !border-2 ${
                                        errors.name ? '!border-red-300' : '!border-transparent focus:border-primary'
                                    } transition-all`}
                                />
                            </div>
                            {errors.name && <p className="text-red-500 text-sm !mt-1">{errors.name}</p>}
                        </div>

                        {/* Email */}
                        <div>
                            <label className="text-sm font-medium text-gray-700 !mb-1 block">Email *</label>
                            <div className="relative">
                                <FiMail className="absolute !left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                                <input
                                    type="email"
                                    name="email"
                                    value={formData.email}
                                    onChange={handleChange}
                                    placeholder="john@example.com"
                                    className={`w-full !pl-12 !pr-4 !py-4 bg-gray-50 rounded-xl text-lg focus:ring-2 focus:ring-primary/20 outline-none !border-2 ${
                                        errors.email ? '!border-red-300' : '!border-transparent focus:border-primary'
                                    } transition-all`}
                                />
                            </div>
                            {errors.email && <p className="text-red-500 text-sm !mt-1">{errors.email}</p>}
                        </div>

                        {/* Phone */}
                        <div>
                            <label className="text-sm font-medium text-gray-700 !mb-1 block">Phone Number *</label>
                            <div className="relative">
                                <span className="absolute !left-4 top-1/2 -translate-y-1/2 text-gray-500 font-medium">🇵🇰 +92</span>
                                <input
                                    type="tel"
                                    name="phone"
                                    value={formData.phone}
                                    onChange={handleChange}
                                    placeholder="3XX XXXXXXX"
                                    className={`w-full !pl-20 !pr-4 !py-4 bg-gray-50 rounded-xl text-lg focus:ring-2 focus:ring-primary/20 outline-none !border-2 ${
                                        errors.phone ? '!border-red-300' : '!border-transparent focus:border-primary'
                                    } transition-all`}
                                />
                            </div>
                            {errors.phone && <p className="text-red-500 text-sm !mt-1">{errors.phone}</p>}
                        </div>

                        {/* Password */}
                        <div>
                            <label className="text-sm font-medium text-gray-700 !mb-1 block">Password *</label>
                            <div className="relative">
                                <FiLock className="absolute !left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                                <input
                                    type={showPassword ? 'text' : 'password'}
                                    name="password"
                                    value={formData.password}
                                    onChange={handleChange}
                                    placeholder="Min 6 characters"
                                    className={`w-full !pl-12 !pr-12 !py-4 bg-gray-50 rounded-xl text-lg focus:ring-2 focus:ring-primary/20 outline-none !border-2 ${
                                        errors.password ? '!border-red-300' : '!border-transparent focus:border-primary'
                                    } transition-all`}
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    className="absolute !right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                                >
                                    {showPassword ? <FiEyeOff size={20} /> : <FiEye size={20} />}
                                </button>
                            </div>
                            {errors.password && <p className="text-red-500 text-sm !mt-1">{errors.password}</p>}
                        </div>

                        {/* Confirm Password */}
                        <div>
                            <label className="text-sm font-medium text-gray-700 !mb-1 block">Confirm Password *</label>
                            <div className="relative">
                                <FiLock className="absolute !left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                                <input
                                    type="password"
                                    name="confirmPassword"
                                    value={formData.confirmPassword}
                                    onChange={handleChange}
                                    placeholder="Re-enter password"
                                    className={`w-full !pl-12 !pr-4 !py-4 bg-gray-50 rounded-xl text-lg focus:ring-2 focus:ring-primary/20 outline-none !border-2 ${
                                        errors.confirmPassword ? '!border-red-300' : '!border-transparent focus:border-primary'
                                    } transition-all`}
                                />
                            </div>
                            {errors.confirmPassword && <p className="text-red-500 text-sm !mt-1">{errors.confirmPassword}</p>}
                        </div>

                        {/* Submit Button */}
                        <button
                            type="submit"
                            disabled={isLoading}
                            className="w-full !py-4 bg-primary text-white rounded-xl font-bold text-lg flex items-center justify-center !gap-2 hover:bg-primary-dark transition-colors disabled:opacity-50 disabled:cursor-not-allowed !mt-6"
                        >
                            {isLoading ? (
                                <div className="!w-6 !h-6 !border-2 !border-white !border-t-transparent rounded-full animate-spin" />
                            ) : (
                                <>
                                    Continue to Documents
                                    <FiArrowRight size={20} />
                                </>
                            )}
                        </button>
                    </form>

                    <p className="text-center text-gray-500 text-sm !mt-4">
                        Already have an account? <button onClick={() => navigate('/rider/login')} className="text-primary font-bold">Login</button>
                    </p>
                </motion.div>
            </div>
        </div>
    );
};

export default RiderStep1Basic;
