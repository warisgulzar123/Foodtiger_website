import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FiPhone, FiArrowRight, FiRefreshCw, FiCheck, FiTruck } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { useSendOTPMutation, useVerifyOTPMutation } from '../../api/riderApi';
import { useDispatch } from 'react-redux';
import { setCredentials } from '../../features/authSlice';

const RiderLoginPage = () => {
    const navigate = useNavigate();
    const dispatch = useDispatch();
    
    const [step, setStep] = useState('phone'); // 'phone' or 'otp'
    const [phone, setPhone] = useState('');
    const [otp, setOtp] = useState(['', '', '', '', '', '']);
    const [cooldown, setCooldown] = useState(0);
    const [isLoading, setIsLoading] = useState(false);
    
    const [sendOTP] = useSendOTPMutation();
    const [verifyOTP] = useVerifyOTPMutation();

    // Cooldown timer
    useEffect(() => {
        let timer;
        if (cooldown > 0) {
            timer = setInterval(() => {
                setCooldown(prev => prev - 1);
            }, 1000);
        }
        return () => clearInterval(timer);
    }, [cooldown]);

    const handleSendOTP = async () => {
        if (!phone || phone.length < 10) {
            toast.error('Please enter a valid phone number');
            return;
        }

        setIsLoading(true);
        try {
            const formattedPhone = phone.startsWith('+') ? phone : `+92${phone.replace(/^0/, '')}`;
            await sendOTP({ phone: formattedPhone }).unwrap();
            setStep('otp');
            setCooldown(60);
            toast.success('OTP sent successfully!');
        } catch (error) {
            toast.error(error?.data?.error || 'Failed to send OTP');
        } finally {
            setIsLoading(false);
        }
    };

    const handleResendOTP = async () => {
        if (cooldown > 0) return;
        
        setIsLoading(true);
        try {
            const formattedPhone = phone.startsWith('+') ? phone : `+92${phone.replace(/^0/, '')}`;
            await sendOTP({ phone: formattedPhone }).unwrap();
            setCooldown(60);
            toast.success('OTP resent successfully!');
        } catch (error) {
            toast.error(error?.data?.error || 'Failed to resend OTP');
        } finally {
            setIsLoading(false);
        }
    };

    const handleOTPChange = (index, value) => {
        if (!/^\d*$/.test(value)) return;
        
        const newOtp = [...otp];
        newOtp[index] = value.slice(-1);
        setOtp(newOtp);

        // Auto-focus next input
        if (value && index < 5) {
            const nextInput = document.getElementById(`otp-${index + 1}`);
            nextInput?.focus();
        }

        // Auto-submit when all digits entered
        if (newOtp.every(d => d) && newOtp.join('').length === 6) {
            handleVerifyOTP(newOtp.join(''));
        }
    };

    const handleKeyDown = (index, e) => {
        if (e.key === 'Backspace' && !otp[index] && index > 0) {
            const prevInput = document.getElementById(`otp-${index - 1}`);
            prevInput?.focus();
        }
    };

    const handleVerifyOTP = async (otpCode) => {
        setIsLoading(true);
        try {
            const formattedPhone = phone.startsWith('+') ? phone : `+92${phone.replace(/^0/, '')}`;
            const result = await verifyOTP({ 
                phone: formattedPhone, 
                otp: otpCode 
            }).unwrap();

            dispatch(setCredentials({
                user: result.user,
                token: result.token
            }));

            // Handle redirect based on rider status
            if (result.requiresRedirect && result.redirectTo) {
                toast.success(result.statusMessage || 'Login successful!');
                navigate(result.redirectTo);
            } else {
                toast.success('Login successful!');
                navigate('/rider/dashboard');
            }
        } catch (error) {
            toast.error(error?.data?.error || 'Invalid OTP');
            setOtp(['', '', '', '', '', '']);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-primary via-primary-dark to-primary/90 flex flex-col">
            {/* Header */}
            <div className="!p-6">
                <div className="flex items-center !gap-3">
                    <div className="!w-12 !h-12 bg-white rounded-xl flex items-center justify-center">
                        <FiTruck className="text-primary" size={24} />
                    </div>
                    <div>
                        <h1 className="text-white font-black text-xl">FoodTiger</h1>
                        <p className="text-white/70 text-xs font-medium">Rider Partner</p>
                    </div>
                </div>
            </div>

            {/* Main Content */}
            <div className="flex-1 flex flex-col justify-end">
                <motion.div
                    initial={{ y: 100, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    className="bg-white rounded-t-[2.5rem] !p-8 !pb-12"
                >
                    {step === 'phone' ? (
                        <>
                            <div className="text-center mb-8">
                                <h2 className="text-2xl font-black text-gray-900 mb-2">
                                    Welcome, Partner!
                                </h2>
                                <p className="text-gray-500 font-medium">
                                    Enter your phone number to continue
                                </p>
                            </div>

                            <div className="!space-y-4">
                                <div className="relative">
                                    <div className="absolute !left-4 top-1/2 -translate-y-1/2 flex items-center !gap-2">
                                        <span className="text-gray-400 font-medium">🇵🇰 +92</span>
                                    </div>
                                    <input
                                        type="tel"
                                        value={phone}
                                        onChange={(e) => setPhone(e.target.value)}
                                        placeholder="3XX XXXXXXX"
                                        className="w-full !pl-20 !pr-4 !py-4 bg-gray-50 rounded-2xl text-lg font-medium focus:ring-2 focus:ring-primary/20 outline-none !border-2 !border-transparent focus:border-primary transition-all"
                                    />
                                </div>

                                <button
                                    onClick={handleSendOTP}
                                    disabled={isLoading || !phone}
                                    className="w-full !py-4 bg-primary text-white rounded-2xl font-bold text-lg flex items-center justify-center !gap-2 hover:bg-primary-dark transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    {isLoading ? (
                                        <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                    ) : (
                                        <>
                                            Continue
                                            <FiArrowRight size={20} />
                                        </>
                                    )}
                                </button>
                            </div>
                        </>
                    ) : (
                        <>
                            <div className="text-center mb-8">
                                <h2 className="text-2xl font-black text-gray-900 mb-2">
                                    Verify OTP
                                </h2>
                                <p className="text-gray-500 font-medium">
                                    We sent a code to +92{phone.replace(/^0/, '')}
                                </p>
                            </div>

                            <div className="flex justify-center !gap-3 !mb-6">
                                {otp.map((digit, index) => (
                                    <input
                                        key={index}
                                        id={`otp-${index}`}
                                        type="text"
                                        inputMode="numeric"
                                        maxLength={1}
                                        value={digit}
                                        onChange={(e) => handleOTPChange(index, e.target.value)}
                                        onKeyDown={(e) => handleKeyDown(index, e)}
                                        className="!w-12 !h-14 text-center text-xl font-bold bg-gray-50 rounded-xl !border-2 !border-transparent focus:border-primary focus:bg-white transition-all outline-none"
                                        autoFocus={index === 0}
                                    />
                                ))}
                            </div>

                            <button
                                onClick={() => handleVerifyOTP(otp.join(''))}
                                disabled={isLoading || otp.some(d => !d)}
                                className="w-full !py-4 bg-primary text-white rounded-2xl font-bold text-lg flex items-center justify-center !gap-2 hover:bg-primary-dark transition-colors disabled:opacity-50 disabled:cursor-not-allowed !mb-4"
                            >
                                {isLoading ? (
                                    <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                ) : (
                                    <>
                                        Verify & Login
                                        <FiCheck size={20} />
                                    </>
                                )}
                            </button>

                            <div className="text-center">
                                <button
                                    onClick={handleResendOTP}
                                    disabled={cooldown > 0 || isLoading}
                                    className="text-primary font-bold flex items-center justify-center !gap-2 !mx-auto disabled:text-gray-400 disabled:cursor-not-allowed"
                                >
                                    <FiRefreshCw size={16} className={cooldown > 0 ? '' : 'animate-spin'} />
                                    {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend OTP'}
                                </button>
                            </div>

                            <button
                                onClick={() => setStep('phone')}
                                className="w-full !mt-4 !py-3 text-gray-500 font-medium hover:text-gray-700 transition-colors"
                            >
                                Change phone number
                            </button>
                        </>
                    )}
                </motion.div>
            </div>
        </div>
    );
};

export default RiderLoginPage;
