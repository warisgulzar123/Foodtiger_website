import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FiUser, FiPhone, FiMail, FiLock, FiChevronRight, FiLoader } from 'react-icons/fi';
import { useRegisterRiderMutation } from '../../api/riderApi';
import { setCredentials } from '../../store/slices/authSlice';
import { useDispatch } from 'react-redux';
import toast from 'react-hot-toast';

const RiderRegister = () => {
    const navigate = useNavigate();
    const dispatch = useDispatch();
    const [register, { isLoading }] = useRegisterRiderMutation();

    const [formData, setFormData] = useState({
        name: '',
        phone: '',
        email: '',
        password: '',
        confirmPassword: ''
    });

    const [errors, setErrors] = useState({});

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
        // Clear error when user types
        if (errors[name]) {
            setErrors(prev => ({ ...prev, [name]: '' }));
        }
    };

    const validateForm = () => {
        const newErrors = {};

        if (!formData.name.trim()) {
            newErrors.name = 'Name is required';
        }

        if (!formData.phone.trim()) {
            newErrors.phone = 'Phone number is required';
        } else if (!/^0[0-9]{10}$/.test(formData.phone.replace(/-/g, ''))) {
            newErrors.phone = 'Enter a valid Pakistani phone number';
        }

        if (formData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
            newErrors.email = 'Enter a valid email address';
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

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!validateForm()) return;

        try {
            const response = await register({
                name: formData.name,
                phone: formData.phone.replace(/-/g, ''),
                email: formData.email || undefined,
                password: formData.password
            }).unwrap();

            // Store token and user info
            dispatch(setCredentials({
                user: response.user,
                token: response.token
            }));

            toast.success('Account created successfully!');
            navigate('/rider/complete-profile');
        } catch (error) {
            toast.error(error?.data?.error || 'Registration failed');
        }
    };

    return (
        <div className="min-h-screen bg-gradient-to-b from-primary/5 to-white flex items-center justify-center !p-4">
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="max-w-md w-full"
            >
                {/* Logo */}
                <div className="text-center !mb-8">
                    <h1 className="text-3xl font-bold text-primary">FoodTiger</h1>
                    <p className="text-gray-500 !mt-1">Rider Registration</p>
                </div>

                {/* Card */}
                <div className="bg-white rounded-3xl shadow-xl !border !border-gray-100 overflow-hidden">
                    {/* Header */}
                    <div className="bg-gradient-to-r from-primary to-primary-dark !p-6 text-center">
                        <h2 className="text-xl font-bold text-white">Become a Rider</h2>
                        <p className="text-primary-light !mt-1">Earn money delivering food</p>
                    </div>

                    {/* Form */}
                    <form onSubmit={handleSubmit} className="!p-6 !space-y-4">
                        {/* Name */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">Full Name *</label>
                            <div className="relative">
                                <FiUser className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                                <input
                                    type="text"
                                    name="name"
                                    value={formData.name}
                                    onChange={handleInputChange}
                                    placeholder="Enter your full name"
                                    className={`w-full !pl-12 !pr-4 !py-3 !border rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent ${
                                        errors.name ? '!border-red-300' : '!border-gray-200'
                                    }`}
                                />
                            </div>
                            {errors.name && <p className="text-red-500 text-sm mt-1">{errors.name}</p>}
                        </div>

                        {/* Phone */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">Phone Number *</label>
                            <div className="relative">
                                <FiPhone className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                                <input
                                    type="tel"
                                    name="phone"
                                    value={formData.phone}
                                    onChange={handleInputChange}
                                    placeholder="03XX-XXXXXXX"
                                    className={`w-full !pl-12 !pr-4 !py-3 !border rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent ${
                                        errors.phone ? '!border-red-300' : '!border-gray-200'
                                    }`}
                                />
                            </div>
                            {errors.phone && <p className="text-red-500 text-sm mt-1">{errors.phone}</p>}
                        </div>

                        {/* Email */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">Email (Optional)</label>
                            <div className="relative">
                                <FiMail className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                                <input
                                    type="email"
                                    name="email"
                                    value={formData.email}
                                    onChange={handleInputChange}
                                    placeholder="your@email.com"
                                    className={`w-full !pl-12 !pr-4 !py-3 !border rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent ${
                                        errors.email ? '!border-red-300' : '!border-gray-200'
                                    }`}
                                />
                            </div>
                            {errors.email && <p className="text-red-500 text-sm mt-1">{errors.email}</p>}
                        </div>

                        {/* Password */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">Password *</label>
                            <div className="relative">
                                <FiLock className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                                <input
                                    type="password"
                                    name="password"
                                    value={formData.password}
                                    onChange={handleInputChange}
                                    placeholder="Create a password"
                                    className={`w-full !pl-12 !pr-4 !py-3 !border rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent ${
                                        errors.password ? '!border-red-300' : '!border-gray-200'
                                    }`}
                                />
                            </div>
                            {errors.password && <p className="text-red-500 text-sm mt-1">{errors.password}</p>}
                        </div>

                        {/* Confirm Password */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">Confirm Password *</label>
                            <div className="relative">
                                <FiLock className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                                <input
                                    type="password"
                                    name="confirmPassword"
                                    value={formData.confirmPassword}
                                    onChange={handleInputChange}
                                    placeholder="Confirm your password"
                                    className={`w-full !pl-12 !pr-4 !py-3 !border rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent ${
                                        errors.confirmPassword ? '!border-red-300' : '!border-gray-200'
                                    }`}
                                />
                            </div>
                            {errors.confirmPassword && <p className="text-red-500 text-sm mt-1">{errors.confirmPassword}</p>}
                        </div>

                        {/* Submit Button */}
                        <button
                            type="submit"
                            disabled={isLoading}
                            className="w-full !py-4 bg-primary text-white rounded-xl font-bold flex items-center justify-center !gap-2 hover:bg-primary-dark transition-colors disabled:opacity-50"
                        >
                            {isLoading ? (
                                <>
                                    <FiLoader className="animate-spin" /> Creating Account...
                                </>
                            ) : (
                                <>
                                    Create Account <FiChevronRight />
                                </>
                            )}
                        </button>
                    </form>

                    {/* Footer */}
                    <div className="!px-6 !pb-6">
                        <p className="text-center text-gray-500 text-sm">
                            Already have an account?{' '}
                            <Link to="/rider/login" className="text-primary font-medium hover:underline">
                                Login
                            </Link>
                        </p>
                    </div>
                </div>

                {/* Benefits */}
                <div className="!mt-6 bg-white rounded-xl !border !border-gray-100 !p-4">
                    <h3 className="font-bold text-gray-900 !mb-3">Why join FoodTiger?</h3>
                    <ul className="!space-y-2 text-sm text-gray-600">
                        <li className="flex items-center gap-2">
                            <span className="w-2 h-2 bg-green-500 rounded-full"></span>
                            Flexible working hours
                        </li>
                        <li className="flex items-center gap-2">
                            <span className="w-2 h-2 bg-green-500 rounded-full"></span>
                            Weekly earnings payout
                        </li>
                        <li className="flex items-center gap-2">
                            <span className="w-2 h-2 bg-green-500 rounded-full"></span>
                            Keep 100% of your tips
                        </li>
                        <li className="flex items-center gap-2">
                            <span className="w-2 h-2 bg-green-500 rounded-full"></span>
                            Insurance coverage
                        </li>
                    </ul>
                </div>
            </motion.div>
        </div>
    );
};

export default RiderRegister;
