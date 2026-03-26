import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { motion, AnimatePresence } from 'framer-motion';
import { FiCheck, FiUpload, FiArrowRight, FiArrowLeft, FiMapPin, FiBriefcase, FiCreditCard, FiInfo, FiShield, FiTrendingUp, FiActivity } from 'react-icons/fi';
import { useNavigate } from 'react-router-dom';
import { useRegisterStep1Mutation, useUploadDocumentsMutation, useCompleteOnboardingMutation } from '../../api/restaurantApi';
import toast from 'react-hot-toast';

const steps = [
    { id: 1, title: 'Identity', description: 'Business & Contact', icon: FiBriefcase },
    { id: 2, title: 'Verification', description: 'Legal Documents', icon: FiShield },
    { id: 3, title: 'Commercials', description: 'Plans & Payouts', icon: FiActivity },
];

const SignupWizard = () => {
    const [currentStep, setCurrentStep] = useState(1);
    const [restaurantId, setRestaurantId] = useState(null);
    const { register, handleSubmit, watch, formState: { errors }, setValue } = useForm({
        defaultValues: {
            commissionTier: 'standard'
        }
    });
    const navigate = useNavigate();

    const [registerStep1, { isLoading: isStep1Loading }] = useRegisterStep1Mutation();
    const [uploadDocs, { isLoading: isDocsLoading }] = useUploadDocumentsMutation();
    const [completeOnboarding, { isLoading: isCompleteLoading }] = useCompleteOnboardingMutation();

    const nextStep = () => setCurrentStep((prev) => Math.min(prev + 1, 4));
    const prevStep = () => setCurrentStep((prev) => Math.max(prev - 1, 1));

    const onSubmitStep1 = async (data) => {
        try {
            const res = await registerStep1(data).unwrap();
            setRestaurantId(res.data._id);
            toast.success('Identity verified globally');
            nextStep();
        } catch (err) {
            toast.error(err?.data?.error || 'Validation failed');
        }
    };

    const onSubmitStep2 = async (data) => {
        if (!data.registrationCertificate?.[0] || !data.ownerIdFront?.[0]) {
            return toast.error('Required documents missing');
        }
        try {
            const formData = new FormData();
            formData.append('registrationCertificate', data.registrationCertificate[0]);
            formData.append('ownerIdFront', data.ownerIdFront[0]);
            formData.append('ownerIdBack', data.ownerIdBack[0]);
            if (data.menuFile?.[0]) formData.append('menuFile', data.menuFile[0]);

            await uploadDocs({ id: restaurantId, formData }).unwrap();
            toast.success('Documents verified successfully');
            nextStep();
        } catch (err) {
            toast.error(err?.data?.error || 'Upload failed');
        }
    };

    const onSubmitStep3 = async (data) => {
        try {
            const onboardingData = {
                commissionTier: data.commissionTier,
                bankDetails: {
                    accountTitle: data.accountTitle,
                    accountNumber: data.accountNumber,
                    bankName: data.bankName,
                    iban: data.iban
                }
            };
            await completeOnboarding({ id: restaurantId, data: onboardingData }).unwrap();
            toast.success('Commercial setup complete');
            nextStep();
        } catch (err) {
            toast.error(err?.data?.error || 'Setup failed');
        }
    };

    const renderStep = () => {
        switch (currentStep) {
            case 1:
                return (
                    <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-8">
                        <div>
                            <h2 className="text-2xl font-black text-gray-900 tracking-tight">Business Identity</h2>
                            <p className="text-sm font-bold text-gray-400 uppercase tracking-widest mt-1">Foundational restaurant details</p>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 !gap-x-8 !gap-y-6">
                            <div className="space-y-2">
                                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Restaurant Name</label>
                                <input {...register('name', { required: true })} className="w-full bg-gray-50 border-2 border-gray-100 rounded-2xl px-5 py-4 text-sm font-bold focus:border-primary focus:bg-white transition-all outline-none" placeholder="e.g. Tiger Gourmet Hub" />
                            </div>
                            <div className="space-y-2">
                                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Business Email</label>
                                <input {...register('businessEmail', { required: true })} className="w-full bg-gray-50 border-2 border-gray-100 rounded-2xl px-5 py-4 text-sm font-bold focus:border-primary focus:bg-white transition-all outline-none" placeholder="hello@FoodTiger.com" />
                            </div>
                            <div className="space-y-2">
                                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Phone Number</label>
                                <input {...register('phoneNumber', { required: true })} className="w-full bg-gray-50 border-2 border-gray-100 rounded-2xl px-5 py-4 text-sm font-bold focus:border-primary focus:bg-white transition-all outline-none" placeholder="+92 XXX XXXXXXX" />
                            </div>
                            <div className="space-y-2">
                                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Tax ID (NTN/STN)</label>
                                <input {...register('taxId')} className="w-full bg-gray-50 border-2 border-gray-100 rounded-2xl px-5 py-4 text-sm font-bold focus:border-primary focus:bg-white transition-all outline-none" placeholder="1234567-8" />
                            </div>
                            <div className="md:col-span-2 !space-y-2">
                                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Official Address</label>
                                <div className="relative">
                                    <FiMapPin className="absolute !right-5 !top-1/2 -translate-y-1/2 text-primary" size={20} />
                                    <input {...register('address', { required: true })} className="!w-full bg-gray-50 !border-2 !border-gray-100 rounded-2xl !px-5 !py-4 !pr-14 text-sm font-bold focus:!border-primary focus:bg-white transition-all outline-none" placeholder="Street address, Floor, Locality" />
                                </div>
                            </div>
                            <div className="space-y-2">
                                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">City</label>
                                <input {...register('city', { required: true })} className="w-full bg-gray-50 border-2 border-gray-100 rounded-2xl px-5 py-4 text-sm font-bold focus:border-primary focus:bg-white transition-all outline-none" placeholder="Lahore" />
                            </div>
                            <div className="space-y-2">
                                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Cuisines Selection</label>
                                <input {...register('cuisine', { required: true })} className="w-full bg-gray-50 border-2 border-gray-100 rounded-2xl px-5 py-4 text-sm font-bold focus:border-primary focus:bg-white transition-all outline-none" placeholder="Fast Food, Pizza, Chinese" />
                            </div>
                        </div>
                        <button onClick={handleSubmit(onSubmitStep1)} disabled={isStep1Loading} className="!w-full bg-gray-900 text-white rounded-2xl !py-5 text-xs font-black uppercase tracking-widest shadow-xl shadow-gray-200 hover:bg-black transition-all flex items-center justify-center !gap-3">
                            {isStep1Loading ? 'Processing...' : 'Save & Secure Identity'} <FiArrowRight />
                        </button>
                    </motion.div>
                );
            case 2:
                const DocUpload = ({ id, label, watchKey }) => (
                    <div className="relative group">
                        <input type="file" {...register(id)} className="absolute inset-0 w-full h-full opacity-0 z-10 cursor-pointer" />
                        <div className={`!p-8 rounded-[2rem] !border-2 border-dashed transition-all flex flex-col items-center justify-center text-center ${watch(watchKey)?.[0] ? 'bg-emerald-50 !border-emerald-200' : 'bg-gray-50 !border-gray-100 group-hover:!border-primary group-hover:bg-primary/5'}`}>
                            <div className={`!w-14 !h-14 rounded-2xl flex items-center justify-center !mb-4 ${watch(watchKey)?.[0] ? 'bg-emerald-500 text-white' : 'bg-white text-primary shadow-sm'}`}>
                                <FiUpload size={24} />
                            </div>
                            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">{label}</p>
                            <p className="text-xs font-bold text-gray-900 !mt-2 truncate max-w-[200px]">
                                {watch(watchKey)?.[0]?.name || 'Format: PDF, JPG, PNG'}
                            </p>
                        </div>
                    </div>
                );
                return (
                    <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-8">
                        <div>
                            <h2 className="text-2xl font-black text-gray-900 tracking-tight">Security & Verification</h2>
                            <p className="text-sm font-bold text-gray-400 uppercase tracking-widest mt-1">Upload required legal documentation</p>
                        </div>
                        <div className="bg-primary/5 !p-6 rounded-3xl flex items-start !gap-4 !border !border-primary/10">
                            <FiInfo className="text-primary shrink-0 !mt-1" size={20} />
                            <p className="text-xs font-bold text-primary/80 leading-relaxed">Ensure all uploads are clear and legible. Blurred or incomplete documents will result in application rejection during audit.</p>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 !gap-6">
                            <DocUpload id="registrationCertificate" label="Business Registration" watchKey="registrationCertificate" />
                            <DocUpload id="ownerIdFront" label="Owner ID (Front)" watchKey="ownerIdFront" />
                            <DocUpload id="ownerIdBack" label="Owner ID (Back)" watchKey="ownerIdBack" />
                            <DocUpload id="menuFile" label="Price List / Menu (Optional)" watchKey="menuFile" />
                        </div>
                        <div className="flex gap-4">
                            <button onClick={prevStep} className="flex-1 bg-white border-2 border-gray-100 rounded-2xl py-5 text-xs font-black uppercase tracking-widest text-gray-400 hover:text-gray-900 transition-all flex items-center justify-center gap-3">
                                <FiArrowLeft /> Back
                            </button>
                            <button onClick={handleSubmit(onSubmitStep2)} disabled={isDocsLoading} className="flex-[2] bg-gray-900 text-white rounded-2xl py-5 text-xs font-black uppercase tracking-widest shadow-xl shadow-gray-200 hover:bg-black transition-all flex items-center justify-center gap-3">
                                {isDocsLoading ? 'Uploading Assets...' : 'Verify Documentation'} <FiArrowRight />
                            </button>
                        </div>
                    </motion.div>
                );
            case 3:
                return (
                    <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="!space-y-10">
                        <div>
                            <h2 className="text-2xl font-black text-gray-900 tracking-tight">Commercial Package</h2>
                            <p className="text-sm font-bold text-gray-400 uppercase tracking-widest mt-1">Select your partnership commission tier</p>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 !gap-6">
                            {[
                                { id: 'basic', name: 'Lite', rate: '25%', tag: 'Standard Entrance', color: 'border-blue-200 bg-blue-50/30' },
                                { id: 'standard', name: 'Plus', rate: '22%', tag: 'Most Popular', color: 'border-primary/20 bg-primary/5', best: true },
                                { id: 'premium', name: 'Elite', rate: '18%', tag: 'Premium Growth', color: 'border-amber-200 bg-amber-50/30' },
                            ].map((pkg) => (
                                <button
                                    key={pkg.id}
                                    onClick={() => setValue('commissionTier', pkg.id)}
                                    className={`relative !p-8 rounded-[2.5rem] !border-2 text-left transition-all duration-500 overflow-hidden ${watch('commissionTier') === pkg.id ? pkg.color + ' scale-[1.02] shadow-xl' : '!border-gray-100 bg-white hover:!border-gray-200'}`}
                                >
                                    {pkg.best && (
                                        <div className="absolute !top-0 !right-0 bg-primary text-white text-[8px] font-black uppercase !px-4 !py-1.5 rounded-bl-3xl">Highly Recomm.</div>
                                    )}
                                    <div className={`!w-12 !h-12 rounded-2xl flex items-center justify-center !mb-6 bg-white shadow-sm ${watch('commissionTier') === pkg.id ? 'text-primary' : 'text-gray-400'}`}>
                                        <FiTrendingUp size={24} />
                                    </div>
                                    <h4 className="text-sm font-black text-gray-900 uppercase tracking-widest">{pkg.name}</h4>
                                    <div className="flex items-baseline !gap-1 !mt-2">
                                        <span className="text-3xl font-black text-gray-900">{pkg.rate}</span>
                                        <span className="text-[10px] font-black text-gray-400 uppercase">Comm.</span>
                                    </div>
                                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest !mt-6 bg-white inline-block !px-3 !py-1.5 rounded-full !border !border-gray-100">{pkg.tag}</p>
                                </button>
                            ))}
                        </div>

                        <div className="!space-y-6">
                            <h3 className="text-xs font-black text-gray-900 uppercase tracking-widest flex items-center !gap-3">
                                <div className="!w-8 !h-8 rounded-xl bg-indigo-50 text-indigo-500 flex items-center justify-center shrink-0"><FiCreditCard size={16} /></div>
                                Financial Settlement Details
                            </h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 !gap-6 bg-gray-50 !p-8 rounded-[3rem] !border !border-gray-100">
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Account Holder Title</label>
                                    <input {...register('accountTitle', { required: true })} className="w-full bg-white border-2 border-white rounded-2xl px-5 py-4 text-sm font-bold focus:border-primary transition-all outline-none" placeholder="FULL NAME AS PER BANK" />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Bank Name</label>
                                    <input {...register('bankName', { required: true })} className="w-full bg-white border-2 border-white rounded-2xl px-5 py-4 text-sm font-bold focus:border-primary transition-all outline-none" placeholder="e.g. Standard Chartered / HBL" />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Account Number</label>
                                    <input {...register('accountNumber', { required: true })} className="w-full bg-white border-2 border-white rounded-2xl px-5 py-4 text-sm font-bold focus:border-primary transition-all outline-none" placeholder="000XXX0000XXX" />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Global IBAN</label>
                                    <input {...register('iban', { required: true })} className="w-full bg-white border-2 border-white rounded-2xl px-5 py-4 text-sm font-bold focus:border-primary transition-all outline-none" placeholder="PK00 XXXX 0000..." />
                                </div>
                            </div>
                        </div>

                        <div className="flex gap-4">
                            <button onClick={prevStep} className="flex-1 bg-white border-2 border-gray-100 rounded-2xl py-5 text-xs font-black uppercase tracking-widest text-gray-400 hover:text-gray-900 transition-all flex items-center justify-center gap-3">
                                <FiArrowLeft /> Back
                            </button>
                            <button onClick={handleSubmit(onSubmitStep3)} disabled={isCompleteLoading} className="flex-[2] bg-gray-900 text-white rounded-2xl py-5 text-xs font-black uppercase tracking-widest shadow-xl shadow-gray-200 hover:bg-black transition-all flex items-center justify-center gap-3">
                                {isCompleteLoading ? 'Finalizing...' : 'Finalize Partnership'} <FiCheckCircle />
                            </button>
                        </div>
                    </motion.div>
                );
            case 4:
                return (
                    <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="text-center !py-16 !px-4">
                        <div className="!w-24 !h-24 bg-emerald-50 text-emerald-500 rounded-[2.5rem] flex items-center justify-center !mx-auto !mb-8 shadow-inner shadow-emerald-200/50">
                            <FiCheck size={48} strokeWidth={3} />
                        </div>
                        <h2 className="text-4xl font-black text-gray-900 tracking-tight">System Deployment Underway</h2>
                        <p className="text-sm font-bold text-gray-400 uppercase tracking-widest !mt-2 max-w-sm !mx-auto">Application ID: TP-{Math.random().toString(36).substr(2, 9).toUpperCase()}</p>

                        <div className="!mt-12 !space-y-4 max-w-md !mx-auto">
                            {[
                                { t: 'Security Audit', d: 'Background checks and legal document verification.' },
                                { t: 'System Integration', d: 'Bank accounts and payout pipelines setup.' },
                                { t: 'Dashboard Access', d: 'Temporary portal link sent to provided email.' },
                            ].map((item, i) => (
                                <div key={i} className="bg-white !border !border-gray-100 !p-6 rounded-3xl text-left flex !gap-5 items-center group hover:!border-emerald-100 transition-all">
                                    <div className="!w-10 !h-10 rounded-2xl bg-gray-50 text-gray-400 flex items-center justify-center font-black text-xs shrink-0 group-hover:bg-emerald-50 group-hover:text-emerald-500">0{i + 1}</div>
                                    <div>
                                        <h4 className="text-sm font-black text-gray-900 leading-none !mb-1">{item.t}</h4>
                                        <p className="text-xs font-bold text-gray-400">{item.d}</p>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <button onClick={() => navigate('/restaurant/waiting-for-approval')} className="!mt-12 bg-gray-900 text-white rounded-2xl !px-12 !py-5 text-xs font-black uppercase tracking-widest shadow-2xl shadow-gray-200 hover:bg-black transition-all">
                            Continue to Dashboard
                        </button>
                    </motion.div>
                );
            default: return null;
        }
    };

    return (
        <div className="min-h-screen bg-[#FDFDFD] flex flex-col md:flex-row">
            {/* Sidebar Progress */}
            <div className="!w-full md:!w-[350px] bg-white !border-r !border-gray-100 !p-12 flex flex-col !pt-32">
                <div className="!mb-16">
                    <h1 className="text-3xl font-black text-gray-900">FoodTiger</h1>
                    <p className="text-[10px] font-black text-primary uppercase tracking-[0.3em] !mt-1">Vendor Portal Genesis</p>
                </div>
                <div className="!space-y-12 relative">
                    <div className="absolute !left-[23px] !top-6 !bottom-6 !w-0.5 bg-gray-100" />
                    {steps.map((step) => (
                        <div key={step.id} className="relative flex items-center !gap-6 group">
                            <div className={`!w-12 !h-12 rounded-2xl flex items-center justify-center transition-all duration-500 z-10 ${currentStep === step.id ? 'bg-primary text-white shadow-xl shadow-primary/30' : currentStep > step.id ? 'bg-emerald-500 text-white' : 'bg-gray-50 text-gray-300 !border !border-gray-100'}`}>
                                {currentStep > step.id ? <FiCheck size={20} strokeWidth={3} /> : <step.icon size={20} />}
                            </div>
                            <div className="flex flex-col">
                                <span className={`text-[10px] font-black uppercase tracking-widest leading-none !mb-1.5 ${currentStep === step.id ? 'text-primary' : 'text-gray-400'}`}>Step 0{step.id}</span>
                                <span className={`text-sm font-black transition-all ${currentStep === step.id ? 'text-gray-900' : 'text-gray-300'}`}>{step.title}</span>
                                <span className="text-[10px] font-bold text-gray-300 !mt-0.5 line-clamp-1">{step.description}</span>
                            </div>
                        </div>
                    ))}
                </div>

                <div className="!mt-auto !p-8 rounded-[2rem] bg-gray-50 !border !border-gray-100 italic">
                    <p className="text-[10px] font-bold text-gray-400 leading-relaxed">"Joining our ecosystem is the fastest way to scale your restaurant's digital presence in Pakistan."</p>
                    <p className="text-[10px] font-black text-gray-900 !mt-4 uppercase">— FoodTiger Support</p>
                </div>
            </div>

            {/* Main Content Area */}
            <div className="flex-1 min-h-screen overflow-y-auto !px-6 md:!px-24 !pt-32 !pb-24">
                <div className="max-w-2xl !mx-auto">
                    <AnimatePresence mode="wait">
                        {renderStep()}
                    </AnimatePresence>
                </div>
            </div>
        </div>
    );
};

export default SignupWizard;
