import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion } from 'framer-motion';
import { FiMail, FiArrowLeft, FiCheckCircle } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { useForgotPasswordMutation } from '../../api/authApi';
import Loader from '../../components/ui/Loader';

const forgotSchema = z.object({
    email: z.string().email('Please enter a valid email'),
});

const ForgotPasswordPage = () => {
    const [sent, setSent] = useState(false);
    const [forgotPassword, { isLoading }] = useForgotPasswordMutation();

    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm({ resolver: zodResolver(forgotSchema) });

    const onSubmit = async (data) => {
        try {
            await forgotPassword(data).unwrap();
            setSent(true);
            toast.success('Password reset email sent!');
        } catch (err) {
            toast.error(err?.data?.message || 'Failed to send reset email');
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center !p-6 bg-gray-50">
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5 }}
                className="!w-full max-w-md"
            >
                <div className="bg-white rounded-2xl shadow-lg !p-8">
                    <Link to="/" className="inline-block !mb-6">
                        <span className="text-2xl font-bold gradient-text">🐯 FoodTiger</span>
                    </Link>

                    {!sent ? (
                        <>
                            <h1 className="text-2xl font-bold text-gray-900 !mb-2">Forgot your password?</h1>
                            <p className="text-gray-500 text-sm !mb-6">
                                Enter your email and we'll send you a link to reset your password.
                            </p>

                            <form onSubmit={handleSubmit(onSubmit)} className="!space-y-5">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 !mb-1.5">Email address</label>
                                    <div className="relative">
                                        <FiMail className="absolute !left-4 !top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                                        <input
                                            {...register('email')}
                                            type="email"
                                            placeholder="you@example.com"
                                            className={`input-field !pl-11 ${errors.email ? 'error' : ''}`}
                                        />
                                    </div>
                                    {errors.email && <p className="text-danger text-xs !mt-1">{errors.email.message}</p>}
                                </div>

                                <button type="submit" disabled={isLoading} className="btn-primary !w-full !py-3">
                                    {isLoading ? <Loader size="sm" /> : 'Send Reset Link'}
                                </button>
                            </form>
                        </>
                    ) : (
                        <motion.div
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            className="text-center !py-6"
                        >
                            <FiCheckCircle className="!mx-auto text-success !mb-4" size={56} />
                            <h2 className="text-xl font-bold text-gray-900 !mb-2">Check your email</h2>
                            <p className="text-gray-500 text-sm !mb-6">
                                We've sent a password reset link to your email address. The link will expire in 10 minutes.
                            </p>
                            <button onClick={() => setSent(false)} className="btn-outline !py-2.5">
                                Didn't receive it? Send again
                            </button>
                        </motion.div>
                    )}

                    <Link to="/login" className="flex items-center justify-center !gap-2 !mt-6 text-sm text-gray-500 hover:text-primary transition-colors">
                        <FiArrowLeft size={14} /> Back to login
                    </Link>
                </div>
            </motion.div>
        </div>
    );
};

export default ForgotPasswordPage;
