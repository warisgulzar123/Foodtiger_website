import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion, AnimatePresence } from 'framer-motion';
import { FiUser, FiMail, FiLock, FiEye, FiEyeOff, FiPhone, FiArrowLeft, FiArrowRight, FiCheck } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { useRegisterMutation } from '../../api/authApi';
import { setCredentials } from '../../features/authSlice';
import Loader from '../../components/ui/Loader';

// Phone number formatting helper
const formatPhoneNumber = (value) => {
    const digits = value.replace(/\D/g, '');
    return digits.slice(0, 11);
};

const registerSchema = z.object({
    name: z.string().min(2, 'Name must be at least 2 characters').max(50),
    email: z.string().email('Please enter a valid email'),
    password: z.string().min(6, 'Password must be at least 6 characters'),
    confirmPassword: z.string(),
    phone: z.string()
        .min(10, 'Phone number must be at least 10 digits')
        .max(11, 'Phone number must be at most 11 digits')
        .refine((val) => /^(\+92|0|92)?[0-9]{10,11}$/.test(val.replace(/\D/g, '')), {
            message: 'Please enter a valid Pakistan phone number (e.g., 03XXXXXXXXX)',
        }),
    role: z.enum(['customer', 'restaurant', 'rider']),
    restaurantName: z.string().min(2, 'Restaurant name is required').max(100).optional(),
    cuisine: z.string().min(2, 'At least one cuisine type is required').optional(),
    address: z.string().min(5, 'Address is required').optional(),
    city: z.string().min(2, 'City is required').optional(),
}).refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
}).refine((data) => {
    // If role is restaurant, require restaurant fields
    if (data.role === 'restaurant') {
        return data.restaurantName && data.restaurantName.length >= 2 &&
               data.cuisine && data.cuisine.length >= 2 &&
               data.address && data.address.length >= 5 &&
               data.city && data.city.length >= 2;
    }
    return true;
}, {
    message: 'Restaurant details are required for restaurant registration',
    path: ['restaurantName'],
});

const ROLES = [
    { value: 'customer', label: 'Customer', icon: '🛒', desc: 'Order food from your favorite restaurants' },
    { value: 'restaurant', label: 'Restaurant', icon: '🍳', desc: 'List your restaurant and manage orders' },
    { value: 'rider', label: 'Delivery Rider', icon: '🏍️', desc: 'Deliver orders and earn money' },
];

const RegisterPage = () => {
    const [step, setStep] = useState(1);
    const [showPassword, setShowPassword] = useState(false);
    const [searchParams] = useSearchParams();
    const dispatch = useDispatch();
    const navigate = useNavigate();

    const defaultRole = searchParams.get('role') || 'customer';
    const [registerUser, { isLoading }] = useRegisterMutation();

    const {
        register,
        handleSubmit,
        watch,
        trigger,
        formState: { errors },
    } = useForm({
        resolver: zodResolver(registerSchema),
        defaultValues: { role: defaultRole },
    });

    const selectedRole = watch('role');

    const handleNext = async () => {
        let fieldsToValidate = [];
        if (step === 1) fieldsToValidate = ['role'];
        if (step === 2) fieldsToValidate = ['name', 'email', 'phone'];
        if (step === 3) fieldsToValidate = ['password', 'confirmPassword'];
        if (step === 4 && selectedRole === 'restaurant') fieldsToValidate = ['restaurantName', 'cuisine', 'address', 'city'];

        const isValid = await trigger(fieldsToValidate);
        if (isValid) setStep((prev) => prev + 1);
    };

    const onSubmit = async (data) => {
        try {
            // Format phone number
            const cleanPhone = data.phone.replace(/\D/g, '');
            const formattedPhone = cleanPhone.startsWith('0') ? cleanPhone : `0${cleanPhone.slice(-10)}`;
            
            const payload = {
                name: data.name,
                email: data.email,
                password: data.password,
                phone: formattedPhone,
                role: data.role,
            };

            if (data.role === 'restaurant') {
                payload.restaurantName = data.restaurantName;
                payload.cuisine = data.cuisine ? data.cuisine.split(',').map((c) => c.trim()) : [];
                payload.address = data.address;
                payload.city = data.city;
            }

            const res = await registerUser(payload).unwrap();
            dispatch(setCredentials({ user: res.user, token: res.token }));

            if (data.role === 'restaurant') {
                toast.success('Account created! Please complete your restaurant profile.');
                navigate('/restaurant/signup');
            } else if (data.role === 'rider') {
                toast.success('Rider registered! Please complete your profile.');
                navigate('/rider/complete-profile');
            } else {
                toast.success('Account created successfully!');
                navigate('/');
            }
        } catch (err) {
            console.error('Registration error:', err);
            const errorMessage = err?.data?.error || err?.data?.message || err?.message || 'Registration failed';
            toast.error(errorMessage);
        }
    };

    const totalSteps = selectedRole === 'restaurant' ? 4 : 3;

    return (
        <div className="min-h-screen flex">
            {/* Left: Form */}
            <div className="flex-1 flex items-center justify-center !p-6 sm:!p-8 lg:!p-12 bg-gray-50">
                <motion.div
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.5 }}
                    className="!w-full max-w-md"
                >
                    {/* Logo */}
                    <Link to="/" className="inline-block !mb-8">
                        <span className="text-3xl font-bold gradient-text">🐯 FoodTiger</span>
                    </Link>

                    {/* Header */}
                    <div className="!mb-8">
                        <h1 className="text-3xl font-bold text-gray-900 !mb-2">Create an account</h1>
                        <p className="text-gray-500">Join FoodTiger and start ordering delicious food</p>
                    </div>

                    {/* Progress Bar */}
                    <div className="flex !gap-2 !mb-8">
                        {Array.from({ length: totalSteps }).map((_, i) => (
                            <div
                                key={i}
                                className={`!h-1.5 flex-1 rounded-full transition-all duration-300 ${i + 1 <= step ? 'bg-primary' : 'bg-gray-200'}`}
                            />
                        ))}
                    </div>

                    {/* Form Card */}
                    <div className="bg-white rounded-2xl shadow-lg !p-6 sm:!p-8 !border !border-gray-100">
                        <form onSubmit={handleSubmit(onSubmit)}>
                            <AnimatePresence mode="wait">
                                {/* Step 1: Role Selection */}
                                {step === 1 && (
                                    <motion.div key="step1" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="!space-y-3">
                                        <p className="text-sm font-semibold text-gray-700 !mb-4">I want to join as a:</p>
                                        {ROLES.map((role) => (
                                            <label
                                                key={role.value}
                                                className={`flex items-center !gap-4 !p-4 rounded-xl !border-2 cursor-pointer transition-all hover:shadow-md ${selectedRole === role.value
                                                        ? '!border-primary bg-primary/5 shadow-md'
                                                        : '!border-gray-200 hover:!border-gray-300'
                                                    }`}
                                            >
                                                <input type="radio" {...register('role')} value={role.value} className="hidden" />
                                                <span className="text-3xl">{role.icon}</span>
                                                <div className="flex-1">
                                                    <p className="font-semibold text-gray-900">{role.label}</p>
                                                    <p className="text-xs text-gray-500">{role.desc}</p>
                                                </div>
                                                {selectedRole === role.value && (
                                                    <FiCheck className="text-primary" size={20} />
                                                )}
                                            </label>
                                        ))}
                                    </motion.div>
                                )}

                                {/* Step 2: Personal Info */}
                                {step === 2 && (
                                    <motion.div key="step2" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="!space-y-5">
                                        <div>
                                            <label className="block text-sm font-semibold text-gray-700 !mb-2">Full Name</label>
                                            <div className="relative">
                                                <FiUser className="absolute !left-4 !top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                                                <input {...register('name')} type="text" placeholder="John Doe" className={`input-field !pl-11 ${errors.name ? 'error' : ''}`} />
                                            </div>
                                            {errors.name && <p className="text-danger text-xs !mt-1">{errors.name.message}</p>}
                                        </div>
                                        <div>
                                            <label className="block text-sm font-semibold text-gray-700 !mb-2">Email</label>
                                            <div className="relative">
                                                <FiMail className="absolute !left-4 !top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                                                <input {...register('email')} type="email" placeholder="you@example.com" className={`input-field !pl-11 ${errors.email ? 'error' : ''}`} />
                                            </div>
                                            {errors.email && <p className="text-danger text-xs !mt-1">{errors.email.message}</p>}
                                        </div>
                                        <div>
                                            <label className="block text-sm font-semibold text-gray-700 !mb-2">
                                                Phone Number <span className="text-red-500">*</span>
                                            </label>
                                            <div className="relative">
                                                <FiPhone className="absolute !left-4 !top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                                                <input 
                                                    {...register('phone')} 
                                                    type="tel" 
                                                    placeholder="03XXXXXXXXX" 
                                                    className={`input-field !pl-11 ${errors.phone ? 'error' : ''}`}
                                                    onChange={(e) => {
                                                        const formatted = formatPhoneNumber(e.target.value);
                                                        e.target.value = formatted;
                                                    }}
                                                />
                                            </div>
                                            {errors.phone && <p className="text-danger text-xs !mt-1">{errors.phone.message}</p>}
                                            <p className="text-xs text-gray-400 !mt-1">Enter 10-11 digit Pakistan number (e.g., 03123456789)</p>
                                        </div>
                                    </motion.div>
                                )}

                                {/* Step 3: Password */}
                                {step === 3 && (
                                    <motion.div key="step3" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="!space-y-5">
                                        <div>
                                            <label className="block text-sm font-semibold text-gray-700 !mb-2">Password</label>
                                            <div className="relative">
                                                <FiLock className="absolute !left-4 !top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                                                <input
                                                    {...register('password')}
                                                    type={showPassword ? 'text' : 'password'}
                                                    placeholder="••••••••"
                                                    className={`input-field !pl-11 !pr-11 ${errors.password ? 'error' : ''}`}
                                                />
                                                <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute !right-4 !top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                                                    {showPassword ? <FiEyeOff size={18} /> : <FiEye size={18} />}
                                                </button>
                                            </div>
                                            {errors.password && <p className="text-danger text-xs !mt-1">{errors.password.message}</p>}
                                        </div>
                                        <div>
                                            <label className="block text-sm font-semibold text-gray-700 !mb-2">Confirm Password</label>
                                            <div className="relative">
                                                <FiLock className="absolute !left-4 !top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                                                <input
                                                    {...register('confirmPassword')}
                                                    type={showPassword ? 'text' : 'password'}
                                                    placeholder="••••••••"
                                                    className={`input-field !pl-11 ${errors.confirmPassword ? 'error' : ''}`}
                                                />
                                            </div>
                                            {errors.confirmPassword && <p className="text-danger text-xs !mt-1">{errors.confirmPassword.message}</p>}
                                        </div>
                                    </motion.div>
                                )}

                                {/* Step 4: Restaurant Info (conditional) */}
                                {step === 4 && selectedRole === 'restaurant' && (
                                    <motion.div key="step4" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="!space-y-5">
                                        <div>
                                            <label className="block text-sm font-semibold text-gray-700 !mb-2">Restaurant Name <span className="text-red-500">*</span></label>
                                            <input {...register('restaurantName')} type="text" placeholder="My Restaurant" className={`input-field ${errors.restaurantName ? 'error' : ''}`} />
                                            {errors.restaurantName && <p className="text-danger text-xs !mt-1">{errors.restaurantName.message}</p>}
                                        </div>
                                        <div>
                                            <label className="block text-sm font-semibold text-gray-700 !mb-2">Cuisine Types <span className="text-red-500">*</span></label>
                                            <input {...register('cuisine')} type="text" placeholder="Pakistani, BBQ, Chinese" className={`input-field ${errors.cuisine ? 'error' : ''}`} />
                                            {errors.cuisine && <p className="text-danger text-xs !mt-1">{errors.cuisine.message}</p>}
                                            <p className="text-xs text-gray-400 !mt-1">Separate with commas</p>
                                        </div>
                                        <div>
                                            <label className="block text-sm font-semibold text-gray-700 !mb-2">Address <span className="text-red-500">*</span></label>
                                            <input {...register('address')} type="text" placeholder="123 Main Street" className={`input-field ${errors.address ? 'error' : ''}`} />
                                            {errors.address && <p className="text-danger text-xs !mt-1">{errors.address.message}</p>}
                                        </div>
                                        <div>
                                            <label className="block text-sm font-semibold text-gray-700 !mb-2">City <span className="text-red-500">*</span></label>
                                            <input {...register('city')} type="text" placeholder="Karachi" className={`input-field ${errors.city ? 'error' : ''}`} />
                                            {errors.city && <p className="text-danger text-xs !mt-1">{errors.city.message}</p>}
                                        </div>
                                    </motion.div>
                                )}
                            </AnimatePresence>

                            {/* Navigation */}
                            <div className="flex !gap-3 !mt-8">
                                {step > 1 && (
                                    <button type="button" onClick={() => setStep((prev) => prev - 1)} className="btn-outline flex-1 !py-3.5 font-semibold">
                                        <FiArrowLeft size={16} /> Back
                                    </button>
                                )}

                                {step < totalSteps ? (
                                    <button type="button" onClick={handleNext} className="btn-primary flex-1 !py-3.5 font-semibold">
                                        Continue <FiArrowRight size={16} />
                                    </button>
                                ) : (
                                    <button type="submit" disabled={isLoading} className="btn-primary flex-1 !py-3.5 font-semibold">
                                        {isLoading ? <Loader size="sm" /> : 'Create Account'}
                                    </button>
                                )}
                            </div>
                        </form>
                    </div>

                    <p className="text-center text-gray-500 text-sm !mt-6">
                        Already have an account?{' '}
                        <Link to="/login" className="text-primary font-semibold hover:text-primary-dark">
                            Sign in
                        </Link>
                    </p>
                </motion.div>
            </div>

            {/* Right: Visual with Food Image */}
            <div className="hidden lg:flex flex-1 relative overflow-hidden">
                {/* Food Background Image */}
                <div 
                    className="absolute inset-0 bg-cover bg-center"
                    style={{
                        backgroundImage: `url('https://images.unsplash.com/photo-1504674900247-08469376ac28?ixlib=rb-4.0.3&auto=format&fit=crop&w=1200&q=80')`,
                    }}
                />
                {/* Gradient Overlay */}
                <div className="absolute inset-0 bg-gradient-to-br from-primary/90 via-primary/80 to-primary-dark/90" />
                
                {/* Content */}
                <div className="relative z-10 flex flex-col items-center justify-center !p-12 text-white text-center">
                    <motion.div
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 0.6, delay: 0.2 }}
                        className="max-w-lg"
                    >
                        {/* Food Icons */}
                        <div className="flex justify-center !gap-4 !mb-8">
                            <span className="text-6xl">🍕</span>
                            <span className="text-6xl">🍔</span>
                            <span className="text-6xl">🍜</span>
                        </div>
                        
                        <h2 className="text-4xl font-bold !mb-4 leading-tight">
                            Join the food revolution
                        </h2>
                        <p className="text-lg text-white/90 leading-relaxed !mb-8">
                            Whether you're a foodie, restaurant owner, or delivery partner — there's a place for you at FoodTiger.
                        </p>
                        
                        {/* Stats */}
                        <div className="flex justify-center !gap-8">
                            <div className="text-center">
                                <p className="text-3xl font-bold">500+</p>
                                <p className="text-sm text-white/70">Restaurants</p>
                            </div>
                            <div className="text-center">
                                <p className="text-3xl font-bold">50K+</p>
                                <p className="text-sm text-white/70">Happy Users</p>
                            </div>
                            <div className="text-center">
                                <p className="text-3xl font-bold">100+</p>
                                <p className="text-sm text-white/70">Cities</p>
                            </div>
                        </div>
                    </motion.div>
                </div>
            </div>
        </div>
    );
};

export default RegisterPage;
