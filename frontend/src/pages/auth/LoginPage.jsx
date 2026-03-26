import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion } from 'framer-motion';
import { FiMail, FiLock, FiEye, FiEyeOff } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { useLoginMutation } from '../../api/authApi';
import { setCredentials } from '../../features/authSlice';
import Loader from '../../components/ui/Loader';

const loginSchema = z.object({
    email: z.string().email('Please enter a valid email'),
    password: z.string().min(6, 'Password must be at least 6 characters'),
});

const LoginPage = () => {
    const [showPassword, setShowPassword] = useState(false);
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const location = useLocation();
    const from = location.state?.from?.pathname || '/';

    const [login, { isLoading }] = useLoginMutation();

    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm({ resolver: zodResolver(loginSchema) });

    const onSubmit = async (data) => {
        try {
            const res = await login(data).unwrap();
            dispatch(setCredentials({ user: res.user, token: res.token }));
            toast.success(`Welcome back, ${res.user.name}!`);

            // Redirect based on role
            const roleRedirects = {
                admin: '/admin/dashboard',
                restaurant: '/restaurant/signup', // Redirect to complete profile first
                rider: '/rider/dashboard',
                customer: from,
            };
            navigate(roleRedirects[res.user.role] || from);
        } catch (err) {
            toast.error(err?.data?.message || 'Login failed. Please try again.');
        }
    };

    return (
        <div className="min-h-screen flex">
            {/* Left: Form */}
            <div className="flex-1 flex items-center justify-center !p-6 sm:!p-10">
                <motion.div
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.5 }}
                    className="!w-full max-w-md"
                >
                    <Link to="/" className="inline-block !mb-8">
                        <span className="text-3xl font-bold gradient-text">🐯 FoodTiger</span>
                    </Link>

                    <h1 className="text-3xl font-bold text-gray-900 !mb-2">Welcome back</h1>
                    <p className="text-gray-500 !mb-8">Sign in to your account to continue</p>

                    <form onSubmit={handleSubmit(onSubmit)} className="!space-y-5">
                        {/* Email */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 !mb-1.5">Email</label>
                            <div className="relative">
                                <FiMail className="absolute !left-4 !top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                                <input
                                    {...register('email')}
                                    type="email"
                                    placeholder="you@example.com"
                                    className={`input-field !pl-11 ${errors.email ? 'error' : ''}`}
                                />
                            </div>
                            {errors.email && (
                                <motion.p initial={{ opacity: 0, y: -5 }} animate={{ opacity: 1, y: 0 }} className="text-danger text-xs !mt-1.5">
                                    {errors.email.message}
                                </motion.p>
                            )}
                        </div>

                        {/* Password */}
                        <div>
                            <div className="flex justify-between items-center !mb-1.5">
                                <label className="text-sm font-medium text-gray-700">Password</label>
                                <Link to="/forgot-password" className="text-xs text-primary hover:text-primary-dark font-medium">
                                    Forgot password?
                                </Link>
                            </div>
                            <div className="relative">
                                <FiLock className="absolute !left-4 !top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                                <input
                                    {...register('password')}
                                    type={showPassword ? 'text' : 'password'}
                                    placeholder="••••••••"
                                    className={`input-field !pl-11 !pr-11 ${errors.password ? 'error' : ''}`}
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    className="absolute !right-4 !top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                                >
                                    {showPassword ? <FiEyeOff size={18} /> : <FiEye size={18} />}
                                </button>
                            </div>
                            {errors.password && (
                                <motion.p initial={{ opacity: 0, y: -5 }} animate={{ opacity: 1, y: 0 }} className="text-danger text-xs !mt-1.5">
                                    {errors.password.message}
                                </motion.p>
                            )}
                        </div>

                        {/* Submit */}
                        <button type="submit" disabled={isLoading} className="btn-primary !w-full !py-3.5 text-base">
                            {isLoading ? <Loader size="sm" /> : 'Sign In'}
                        </button>
                    </form>

                    <p className="text-center text-gray-500 text-sm !mt-8">
                        Don't have an account?{' '}
                        <Link to="/register" className="text-primary font-semibold hover:text-primary-dark">
                            Sign up free
                        </Link>
                    </p>
                </motion.div>
            </div>

            {/* Right: Visual */}
            <div className="hidden lg:flex flex-1 bg-gradient-to-br from-primary to-primary-dark items-center justify-center !p-12">
                <motion.div
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.6, delay: 0.2 }}
                    className="text-center text-white max-w-lg"
                >
                    <div className="text-8xl !mb-6">🍕</div>
                    <h2 className="text-4xl font-bold !mb-4">Craving something delicious?</h2>
                    <p className="text-lg text-white/80 leading-relaxed">
                        Order from your favorite restaurants and get it delivered to your doorstep in minutes.
                    </p>
                </motion.div>
            </div>
        </div>
    );
};

export default LoginPage;
