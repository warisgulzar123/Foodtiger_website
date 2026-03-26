import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useGetRestaurantProfileQuery, useUpdateRestaurantProfileMutation } from '../../api/restaurantPortalApi';
import Loader from '../../components/ui/Loader';
import toast from 'react-hot-toast';
import {
    FiUser,
    FiMapPin,
    FiPhone,
    FiMail,
    FiCreditCard,
    FiClock,
    FiSave,
    FiInfo,
    FiCheck
} from 'react-icons/fi';

const Settings = () => {
    const { data: profileResp, isLoading: isFetching } = useGetRestaurantProfileQuery();
    const [updateProfile, { isLoading: isUpdating }] = useUpdateRestaurantProfileMutation();
    const [activeTab, setActiveTab] = useState('basic');

    const { register, handleSubmit, reset, formState: { errors } } = useForm();

    useEffect(() => {
        if (profileResp?.data) {
            reset({
                name: profileResp.data.name,
                description: profileResp.data.description,
                phoneNumber: profileResp.data.phoneNumber,
                address: profileResp.data.address,
                city: profileResp.data.city,
                minimumOrder: profileResp.data.minimumOrder,
                deliveryFee: profileResp.data.deliveryFee,
                deliveryTime: profileResp.data.deliveryTime,
                'openingHours.open': profileResp.data.openingHours?.open,
                'openingHours.close': profileResp.data.openingHours?.close,
                'bankDetails.accountTitle': profileResp.data.bankDetails?.accountTitle,
                'bankDetails.accountNumber': profileResp.data.bankDetails?.accountNumber,
                'bankDetails.bankName': profileResp.data.bankDetails?.bankName,
                'bankDetails.iban': profileResp.data.bankDetails?.iban,
            });
        }
    }, [profileResp, reset]);

    const onSubmit = async (data) => {
        try {
            await updateProfile(data).unwrap();
            toast.success('Profile updated successfully');
        } catch (err) {
            toast.error(err.data?.error || 'Failed to update profile');
        }
    };

    if (isFetching) return <Loader />;

    const tabs = [
        { id: 'basic', label: 'Basic Info', icon: FiInfo },
        { id: 'operations', label: 'Operations', icon: FiClock },
        { id: 'bank', label: 'Bank Details', icon: FiCreditCard },
    ];

    return (
        <div className="max-w-4xl !mx-auto !space-y-6 !pb-20">
            <div>
                <h1 className="text-2xl font-bold text-gray-900">Restaurant Settings</h1>
                <p className="text-gray-500 !mt-1">Manage your business profile and preferences.</p>
            </div>

            <div className="flex !border-b !border-gray-200">
                {tabs.map(tab => (
                    <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        className={`flex items-center !gap-2 !px-6 !py-3 !border-b-2 font-bold text-sm transition-all ${activeTab === tab.id
                                ? 'border-primary text-primary'
                                : 'border-transparent text-gray-500 hover:text-gray-700'
                            }`}
                    >
                        <tab.icon /> {tab.label}
                    </button>
                ))}
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="!space-y-6">
                {/* Basic Info Tab */}
                {activeTab === 'basic' && (
                    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-black text-gray-500 uppercase mb-2">Restaurant Name</label>
                                <div className="relative">
                                    <FiUser className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                    <input
                                        {...register('name', { required: 'Name is required' })}
                                        className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-200 focus:border-primary outline-none transition-all text-sm font-medium"
                                        placeholder="Restaurant Name"
                                    />
                                </div>
                                {errors.name && <p className="text-red-500 text-xs !mt-1">{errors.name.message}</p>}
                            </div>
                            <div>
                                <label className="block text-xs font-black text-gray-500 uppercase mb-2">Phone Number</label>
                                <div className="relative">
                                    <FiPhone className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                    <input
                                        {...register('phoneNumber', { required: 'Phone is required' })}
                                        className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-200 focus:border-primary outline-none transition-all text-sm font-medium"
                                        placeholder="03xx-xxxxxxx"
                                    />
                                </div>
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-black text-gray-500 uppercase mb-2">Description</label>
                            <textarea
                                {...register('description')}
                                className="!w-full !px-4 !py-3 rounded-xl !border !border-gray-200 focus:border-primary outline-none transition-all text-sm font-medium bg-white h-24 resize-none"
                                placeholder="Describe your restaurant..."
                            />
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-black text-gray-500 uppercase mb-2">Address</label>
                                <div className="relative">
                                    <FiMapPin className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                    <input
                                        {...register('address', { required: 'Address is required' })}
                                        className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-200 focus:border-primary outline-none transition-all text-sm font-medium"
                                        placeholder="Street address"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-black text-gray-500 uppercase mb-2">City</label>
                                <input
                                    {...register('city', { required: 'City is required' })}
                                    className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-primary outline-none transition-all text-sm font-medium"
                                    placeholder="City"
                                />
                            </div>
                        </div>
                    </div>
                )}

                {/* Operations Tab */}
                {activeTab === 'operations' && (
                    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-black text-gray-500 uppercase mb-2">Opening Time</label>
                                <input
                                    type="time"
                                    {...register('openingHours.open')}
                                    className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-primary outline-none transition-all text-sm font-medium"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-black text-gray-500 uppercase mb-2">Closing Time</label>
                                <input
                                    type="time"
                                    {...register('openingHours.close')}
                                    className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-primary outline-none transition-all text-sm font-medium"
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 !gap-4">
                            <div>
                                <label className="block text-xs font-black text-gray-500 uppercase mb-2">Min. Order (Rs.)</label>
                                <input
                                    type="number"
                                    {...register('minimumOrder')}
                                    className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-primary outline-none transition-all text-sm font-medium"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-black text-gray-500 uppercase mb-2">Delivery Fee (Rs.)</label>
                                <input
                                    type="number"
                                    {...register('deliveryFee')}
                                    className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-primary outline-none transition-all text-sm font-medium"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-black text-gray-500 uppercase mb-2">Avg. Delivery Time</label>
                                <input
                                    {...register('deliveryTime')}
                                    className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-primary outline-none transition-all text-sm font-medium"
                                    placeholder="30-45"
                                />
                            </div>
                        </div>
                    </div>
                )}

                {/* Bank Details Tab */}
                {activeTab === 'bank' && (
                    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-black text-gray-500 uppercase mb-2">Account Title</label>
                                <input
                                    {...register('bankDetails.accountTitle')}
                                    className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-primary outline-none transition-all text-sm font-medium"
                                    placeholder="Account Title"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-black text-gray-500 uppercase mb-2">Bank Name</label>
                                <input
                                    {...register('bankDetails.bankName')}
                                    className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-primary outline-none transition-all text-sm font-medium"
                                    placeholder="Bank Name"
                                />
                            </div>
                        </div>
                        <div>
                            <label className="block text-xs font-black text-gray-500 uppercase mb-2">Account Number / IBAN</label>
                            <input
                                {...register('bankDetails.accountNumber')}
                                className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-primary outline-none transition-all text-sm font-medium"
                                placeholder="Account Number or IBAN"
                            />
                        </div>
                    </div>
                )}

                <div className="flex justify-end">
                    <button
                        type="submit"
                        disabled={isUpdating}
                        className="flex items-center !gap-2 !px-8 !py-3 bg-primary text-white rounded-xl font-bold shadow-lg shadow-primary/30 hover:bg-primary/90 transition-all disabled:opacity-50"
                    >
                        {isUpdating ? 'Saving...' : <><FiSave /> Save Changes</>}
                    </button>
                </div>
            </form>
        </div>
    );
};

export default Settings;
