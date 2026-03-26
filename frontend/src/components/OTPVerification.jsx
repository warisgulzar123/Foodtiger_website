import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { FiArrowLeft, FiRefreshCw, FiCheck, FiPhone } from 'react-icons/fi';
import toast from 'react-hot-toast';

const OTPVerification = ({ phone, onVerified, onBack }) => {
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [timer, setTimer] = useState(60);
  const [canResend, setCanResend] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const inputRefs = useRef([]);

  useEffect(() => {
    // Send OTP automatically when component mounts
    handleSendOTP();
  }, []);

  useEffect(() => {
    let interval;
    if (timer > 0 && !canResend) {
      interval = setInterval(() => {
        setTimer((prev) => {
          if (prev <= 1) {
            setCanResend(true);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [timer, canResend]);

  const handleSendOTP = async () => {
    setIsSending(true);
    try {
      const response = await fetch('/api/rider/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to send OTP');
      }

      if (data.devOtp) {
        toast.success(`DEV MODE: OTP is ${data.devOtp}`, { duration: 10000 });
        // Auto-fill in dev mode
        setOtp(data.devOtp.split(''));
      } else {
        toast.success('OTP sent successfully');
      }
      setTimer(60);
      setCanResend(false);
    } catch (error) {
      toast.error(error.message || 'Failed to send OTP');
    } finally {
      setIsSending(false);
    }
  };

  const handleResendOTP = async () => {
    setIsResending(true);
    try {
      const response = await fetch('/api/rider/resend-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to resend OTP');
      }

      if (data.devOtp) {
        toast.success(`DEV MODE: New OTP is ${data.devOtp}`, { duration: 10000 });
        setOtp(data.devOtp.split(''));
      } else {
        toast.success('OTP resent successfully');
      }
      setTimer(60);
      setCanResend(false);
    } catch (error) {
      toast.error(error.message || 'Failed to resend OTP');
    } finally {
      setIsResending(false);
    }
  };

  const handleVerifyOTP = async () => {
    const otpString = otp.join('');
    if (otpString.length !== 6) {
      toast.error('Please enter 6-digit OTP');
      return;
    }

    setIsVerifying(true);
    try {
      const response = await fetch('/api/rider/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, otp: otpString })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Invalid OTP');
      }

      toast.success('Phone verified successfully!');
      
      // Store token
      if (data.token) {
        localStorage.setItem('token', data.token);
      }

      // Call callback with response data
      onVerified(data);
    } catch (error) {
      toast.error(error.message || 'Invalid OTP');
      // Clear OTP fields on error
      setOtp(['', '', '', '', '', '']);
      inputRefs.current[0]?.focus();
    } finally {
      setIsVerifying(false);
    }
  };

  const handleOtpChange = (index, value) => {
    // Only allow numbers
    if (value && !/^\d$/.test(value)) return;
    
    const newOtp = [...otp];
    newOtp[index] = value;
    setOtp(newOtp);

    // Auto-focus next input
    if (value && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }

    // Auto-verify when all digits entered
    if (index === 5 && value && newOtp.every(d => d)) {
      setTimeout(() => handleVerifyOTP(), 100);
    }
  };

  const handleKeyDown = (index, e) => {
    // Handle backspace
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const pastedData = e.clipboardData.getData('text').slice(0, 6);
    if (/^\d+$/.test(pastedData)) {
      const newOtp = pastedData.split('').concat(Array(6 - pastedData.length).fill(''));
      setOtp(newOtp);
      // Focus last filled input or last input
      const focusIndex = Math.min(pastedData.length - 1, 5);
      inputRefs.current[focusIndex]?.focus();
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="min-h-screen bg-gradient-to-br from-primary via-primary-dark to-primary/90 flex flex-col"
    >
      {/* Header */}
      <div className="p-6">
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-white/80 hover:text-white transition-colors"
        >
          <FiArrowLeft /> Change Number
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 flex flex-col justify-end">
        <motion.div
          initial={{ y: 100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="bg-white rounded-t-[2.5rem] p-8 pb-12"
        >
          <div className="text-center mb-8">
            <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <FiPhone className="text-primary" size={32} />
            </div>
            <h2 className="text-2xl font-black text-gray-900">Verify Phone</h2>
            <p className="text-gray-500 mt-2">
              We've sent a 6-digit code to<br />
              <span className="font-semibold text-gray-700">{phone}</span>
            </p>
          </div>

          {/* OTP Input Fields */}
          <div className="flex justify-center gap-3 mb-6" onPaste={handlePaste}>
            {otp.map((digit, index) => (
              <input
                key={index}
                ref={el => inputRefs.current[index] = el}
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={1}
                value={digit}
                onChange={(e) => handleOtpChange(index, e.target.value)}
                onKeyDown={(e) => handleKeyDown(index, e)}
                className={`w-12 h-14 text-center text-xl font-bold border-2 rounded-xl focus:outline-none transition-all ${
                  digit 
                    ? 'border-primary bg-primary/5' 
                    : 'border-gray-200 focus:border-primary'
                }`}
                disabled={isVerifying}
              />
            ))}
          </div>

          {/* Verify Button */}
          <button
            onClick={handleVerifyOTP}
            disabled={isVerifying || otp.join('').length !== 6}
            className={`w-full py-4 rounded-xl font-bold text-lg flex items-center justify-center gap-2 transition-all ${
              otp.join('').length === 6
                ? 'bg-primary text-white hover:bg-primary-dark'
                : 'bg-gray-100 text-gray-400 cursor-not-allowed'
            }`}
          >
            {isVerifying ? (
              <>
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Verifying...
              </>
            ) : (
              <>
                <FiCheck size={20} />
                Verify OTP
              </>
            )}
          </button>

          {/* Resend Option */}
          <div className="text-center mt-6">
            {canResend ? (
              <button
                onClick={handleResendOTP}
                disabled={isResending}
                className="text-primary font-semibold hover:underline flex items-center justify-center gap-2 mx-auto"
              >
                {isResending ? (
                  <>
                    <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                    Sending...
                  </>
                ) : (
                  <>
                    <FiRefreshCw size={16} />
                    Resend OTP
                  </>
                )}
              </button>
            ) : (
              <p className="text-gray-500">
                Resend OTP in <span className="font-bold text-primary">{timer}s</span>
              </p>
            )}
          </div>

          {/* Dev Mode Info */}
          {process.env.NODE_ENV !== 'production' && (
            <p className="text-center text-xs text-gray-400 mt-4">
              DEV MODE: OTP will be shown in toast notification
            </p>
          )}
        </motion.div>
      </div>
    </motion.div>
  );
};

export default OTPVerification;
