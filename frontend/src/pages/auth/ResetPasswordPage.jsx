import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion } from 'framer-motion';
import { FiLock, FiEye, FiEyeOff } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { useResetPasswordMutation } from '../../api/authApi';
import { setCredentials } from '../../features/authSlice';
import Loader from '../../components/ui/Loader';

const resetSchema = z.object({
    password: z.string().min(6, 'Password must be at least 6 characters'),
    confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
});

const ResetPasswordPage = () => {
    const [showPassword, setShowPassword] = useState(false);
    const { resettoken } = useParams();
    const navigate = useNavigate();
    const dispatch = useDispatch();
    const [resetPassword, { isLoading }] = useResetPasswordMutation();

    const { register, handleSubmit, formState: { errors } } = useForm({
        resolver: zodResolver(resetSchema),
    });

    const onSubmit = async (data) => {
        try {
            const res = await resetPassword({ resettoken, password: data.password }).unwrap();
            dispatch(setCredentials({ user: res.user, token: res.token }));
            toast.success('Password reset successfully!');
            navigate('/');
        } catch (err) {
            toast.error(err?.data?.message || 'Failed to reset password');
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center !p-6 bg-gray-50">
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="!w-full max-w-md"
            >
                <div className="bg-white rounded-2xl shadow-lg !p-8">
                    <span className="text-2xl font-bold gradient-text block !mb-6">🐯 FoodTiger</span>
                    <h1 className="text-2xl font-bold text-gray-900 !mb-2">Set new password</h1>
                    <p className="text-gray-500 text-sm !mb-6">Enter your new password below</p>

                    <form onSubmit={handleSubmit(onSubmit)} className="!space-y-5">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 !mb-1.5">New Password</label>
                            <div className="relative">
                                <FiLock className="absolute !left-4 !top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                                <input
                                    {...register('password')}
                                    type={showPassword ? 'text' : 'password'}
                                    placeholder="••••••••"
                                    className="input-field !pl-11 !pr-11 ${errors.password ? 'error' : ''}`
                                />
                                <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute !right-4 !top-1/2 -translate-y-1/2 text-gray-400">
                                    {showPassword ? <FiEyeOff size={18} /> : <FiEye size={18} />}
                                </button>
                            </div>
                            {errors.password && <p className="text-danger text-xs !mt-1">{errors.password.message}</p>}
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 !mb-1.5">Confirm Password</label>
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

                        <button type="submit" disabled={isLoading} className="btn-primary !w-full !py-3">
                            {isLoading ? <Loader size="sm" /> : 'Reset Password'}
                        </button>
                    </form>
                </div>
            </motion.div>
        </div>
    );
};

export default ResetPasswordPage;
