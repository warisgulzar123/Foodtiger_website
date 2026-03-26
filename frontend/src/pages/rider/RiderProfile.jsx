import { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { motion } from 'framer-motion';
import {
    FiUser, FiTruck, FiMapPin, FiCreditCard, FiShield,
    FiCheckCircle, FiUpload, FiEdit, FiSave, FiX, FiCamera
} from 'react-icons/fi';
import {
    useGetFullRiderProfileQuery,
    useUpdateFullRiderProfileMutation,
    useUploadRiderDocsMutation
} from '../../api/riderApi';
import Loader from '../../components/ui/Loader';
import toast from 'react-hot-toast';

const RiderProfile = () => {
    const { user } = useSelector(state => state.auth);
    const { data: profileData, isLoading, refetch } = useGetFullRiderProfileQuery();
    const [updateProfile, { isLoading: isUpdating }] = useUpdateFullRiderProfileMutation();
    const [uploadDocs, { isLoading: isUploading }] = useUploadRiderDocsMutation();

    const [isEditing, setIsEditing] = useState(false);
    const [formData, setFormData] = useState(null);
    const [uploadingPhoto, setUploadingPhoto] = useState(false);

    const profile = profileData?.data;

    // Initialize form data when profile is loaded
    useEffect(() => {
        if (profile) {
            setFormData({
                name: user?.name,
                phone: user?.phone,
                personalInfo: profile.personalInfo || {},
                vehicleInfo: profile.vehicleInfo || { type: 'bike' },
                bankDetails: profile.bankDetails || {},
            });
        }
    }, [profile, user?.name, user?.phone]);

    // Handle profile photo upload
    const handlePhotoUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        // Validate file type
        if (!file.type.startsWith('image/')) {
            toast.error('Please upload an image file');
            return;
        }

        // Validate file size (max 5MB)
        if (file.size > 5 * 1024 * 1024) {
            toast.error('File size must be less than 5MB');
            return;
        }

        const uploadFormData = new FormData();
        uploadFormData.append('document', file);

        setUploadingPhoto(true);
        try {
            await uploadDocs({ docType: 'profilePhoto', body: uploadFormData }).unwrap();
            toast.success('Profile photo updated');
            await refetch();
        } catch (error) {
            console.error('Upload failed:', error);
            toast.error('Failed to upload photo');
        } finally {
            setUploadingPhoto(false);
        }
    };

    const handleSave = async () => {
        try {
            await updateProfile(formData).unwrap();
            setIsEditing(false);
            // Refetch profile data after successful update
            await refetch();
            toast.success('Profile updated successfully!');
        } catch (err) {
            toast.error(err?.data?.message || 'Failed to update profile');
        }
    };

    if (isLoading) return <Loader fullScreen={false} />;
    if (!profile) return <div>Failed to load profile.</div>;

    const stats = profile.stats || {};
    const docs = profile.documents || {};

    // Use profile photo from documents or fallback to user avatar
    const avatarUrl = docs.profilePhoto || user?.avatar?.url;

    // Debug log for profile photo
    console.log('🖼️ Profile photo debug:', {
        profilePhoto: docs.profilePhoto,
        userAvatar: user?.avatar?.url,
        avatarUrl,
        fullDocs: docs
    });

    return (
        <div className="max-w-4xl !mx-auto !p-4 sm:!p-6 !mb-20">
            {/* Profile Header */}
            <div className="bg-white rounded-3xl !p-8 shadow-sm !border !border-gray-100 flex flex-col md:flex-row items-center !gap-8 !mb-8">
                <div className="relative group">
                    <div className="!w-32 !h-32 rounded-[2.5rem] bg-primary/10 flex items-center justify-center text-primary text-4xl font-bold overflow-hidden !border-4 !border-white shadow-xl">
                        {avatarUrl ? (
                            <img 
                                src={avatarUrl} 
                                alt="Profile" 
                                className="w-full h-full object-cover"
                                onError={(e) => {
                                    console.log('❌ Image failed to load:', avatarUrl);
                                    e.target.style.display = 'none';
                                    e.target.parentElement.innerHTML = `<span class="text-primary">${user?.name?.charAt(0) || 'R'}</span>`;
                                }}
                            />
                        ) : (
                            user?.name?.charAt(0)
                        )}
                    </div>
                    {/* Camera button for photo upload */}
                    <label className="absolute inset-0 flex items-center justify-center bg-black/50 rounded-[2.5rem] opacity-0 group-hover:opacity-100 cursor-pointer transition-opacity">
                        {uploadingPhoto ? (
                            <div className="animate-spin rounded-full !h-8 !w-8 !border-b-2 !border-white"></div>
                        ) : (
                            <FiCamera className="text-white text-2xl" />
                        )}
                        <input
                            type="file"
                            accept="image/*"
                            onChange={handlePhotoUpload}
                            className="hidden"
                            disabled={uploadingPhoto}
                        />
                    </label>
                    {profile.status?.isVerified && (
                        <div className="absolute !-bottom-2 !-right-2 bg-green-500 text-white !p-2 rounded-2xl !border-4 !border-white shadow-lg">
                            <FiCheckCircle size={20} />
                        </div>
                    )}
                </div>

                <div className="flex-1 text-center md:text-left">
                    <div className="flex flex-col md:flex-row md:items-center !gap-4 !mb-4">
                        <h1 className="text-3xl font-black text-gray-900">{user?.name}</h1>
                        <span className={`!px-4 !py-1.5 rounded-full text-xs font-black uppercase tracking-widest ${
                            profile.user?.status === 'active' || profile.status?.isActive 
                                ? 'bg-green-100 text-green-600' 
                                : 'bg-orange-100 text-orange-600'
                        }`}>
                            {profile.user?.status === 'active' || profile.status?.isActive 
                                ? 'Approved Partner' 
                                : 'Verification Pending'}
                        </span>
                    </div>
                    <p className="text-gray-500 font-medium !mb-6">Partner since {new Date(profile.createdAt).toLocaleDateString()}</p>

                    <div className="grid grid-cols-2 sm:grid-cols-4 !gap-4">
                        <div className="bg-gray-50 p-3 rounded-2xl text-center">
                            <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">Deliveries</p>
                            <p className="text-lg font-black text-gray-900">{stats.totalDeliveries}</p>
                        </div>
                        <div className="bg-gray-50 p-3 rounded-2xl text-center">
                            <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">Rating</p>
                            <p className="text-lg font-black text-gray-900">⭐ {stats.rating?.toFixed(1)}</p>
                        </div>
                        <div className="bg-gray-50 p-3 rounded-2xl text-center">
                            <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">Late Rate</p>
                            <p className="text-lg font-black text-gray-900">{100 - stats.onTimeRate}%</p>
                        </div>
                    </div>
                </div>

                <button
                    onClick={() => isEditing ? handleSave() : setIsEditing(true)}
                    disabled={isUpdating}
                    className="md:self-start bg-primary text-white !px-6 !py-3 rounded-2xl font-bold flex items-center !gap-2 shadow-lg shadow-primary/20 hover:scale-105 transition-transform"
                >
                    {isEditing ? <><FiSave /> Save Profile</> : <><FiEdit /> Edit Profile</>}
                </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 !gap-8">
                {/* Personal & Vehicle Info */}
                <div className="space-y-8">
                    <section className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm">
                        <h2 className="text-xl font-bold text-gray-900 mb-6 flex items-center gap-2">
                            <FiUser className="text-primary" /> Personal Information
                        </h2>
                        <div className="space-y-4">
                            <div>
                                <label className="text-xs font-black text-gray-400 uppercase tracking-widest mb-1 block">Full Name</label>
                                {isEditing ? (
                                    <input
                                        type="text"
                                        className="w-full bg-gray-50 border-none rounded-xl px-4 py-2 font-bold"
                                        value={formData?.name}
                                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                    />
                                ) : (
                                    <p className="font-bold text-gray-800">{user?.name}</p>
                                )}
                            </div>
                            <div>
                                <label className="text-xs font-black text-gray-400 uppercase tracking-widest mb-1 block">Phone Number</label>
                                <p className="font-bold text-gray-800">{user?.phone}</p>
                            </div>
                            <div>
                                <label className="text-xs font-black text-gray-400 uppercase tracking-widest mb-1 block">City</label>
                                {isEditing ? (
                                    <input
                                        type="text"
                                        className="w-full bg-gray-50 border-none rounded-xl px-4 py-2 font-bold"
                                        value={formData?.personalInfo?.city}
                                        onChange={(e) => setFormData({
                                            ...formData,
                                            personalInfo: { ...formData.personalInfo, city: e.target.value }
                                        })}
                                    />
                                ) : (
                                    <p className="font-bold text-gray-800">{profile.personalInfo?.city || 'Not set'}</p>
                                )}
                            </div>
                        </div>
                    </section>

                    <section className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm">
                        <h2 className="text-xl font-bold text-gray-900 mb-6 flex items-center gap-2">
                            <FiTruck className="text-primary" /> Vehicle Details
                        </h2>
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="text-xs font-black text-gray-400 uppercase tracking-widest mb-1 block">Type</label>
                                <p className="font-bold text-gray-800 capitalize">{profile.vehicleInfo?.type}</p>
                            </div>
                            <div>
                                <label className="text-xs font-black text-gray-400 uppercase tracking-widest mb-1 block">Plate Number</label>
                                {isEditing ? (
                                    <input
                                        type="text"
                                        className="w-full bg-gray-50 border-none rounded-xl px-4 py-2 font-bold"
                                        value={formData?.vehicleInfo?.plateNumber}
                                        onChange={(e) => setFormData({
                                            ...formData,
                                            vehicleInfo: { ...formData.vehicleInfo, plateNumber: e.target.value }
                                        })}
                                    />
                                ) : (
                                    <p className="font-bold text-gray-800 uppercase">{profile.vehicleInfo?.plateNumber || 'N/A'}</p>
                                )}
                            </div>
                        </div>
                    </section>
                </div>

                {/* Documents & Bank Details */}
                <div className="space-y-8">
                    <section className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm">
                        <h2 className="text-xl font-bold text-gray-900 mb-6 flex items-center gap-2">
                            <FiShield className="text-primary" /> Verification Documents
                        </h2>
                        <div className="grid grid-cols-2 gap-4">
                            {[
                                { key: 'licenseImage', label: 'Driving License' },
                                { key: 'cnicFront', label: 'CNIC Front' },
                                { key: 'cnicBack', label: 'CNIC Back' },
                                { key: 'vehicleImage', label: 'Vehicle Photo' }
                            ].map(({ key, label }) => {
                                const docUrl = docs[key];
                                return (
                                    <div 
                                        key={key} 
                                        onClick={() => docUrl && window.open(docUrl, '_blank')}
                                        className={`relative aspect-video bg-gray-50 rounded-2xl !border-2 !border-dashed flex flex-col items-center justify-center !p-2 group transition-colors overflow-hidden ${
                                            docUrl 
                                                ? 'border-green-300 cursor-pointer hover:border-green-500' 
                                                : 'border-gray-200 cursor-default'
                                        }`}
                                    >
                                        {docUrl ? (
                                            <>
                                                <img src={docUrl} alt={label} className="w-full h-full object-cover rounded-xl" />
                                                <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity rounded-xl">
                                                    <span className="text-white text-xs font-bold">Click to view</span>
                                                </div>
                                            </>
                                        ) : (
                                            <>
                                                <FiUpload className="text-gray-300 group-hover:text-primary !mb-2" size={24} />
                                                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest text-center">
                                                    {label}
                                                </span>
                                            </>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                        <p className="text-[10px] text-gray-400 font-bold !mt-4 italic">* Click on uploaded documents to view full size.</p>
                    </section>

                    <section className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm">
                        <h2 className="text-xl font-bold text-gray-900 mb-6 flex items-center gap-2">
                            <FiCreditCard className="text-primary" /> Payout Settings
                        </h2>
                        <div className="space-y-4">
                            <div className="flex items-center !gap-4 bg-gray-50 !p-4 rounded-2xl">
                                <div className="!w-12 !h-12 bg-white rounded-xl flex items-center justify-center shadow-sm font-black text-primary">
                                    {profile.bankDetails?.bankName?.charAt(0) || 'B'}
                                </div>
                                <div className="flex-1">
                                    {isEditing ? (
                                        <div className="space-y-2">
                                            <input
                                                type="text"
                                                placeholder="Bank Name"
                                                className="w-full bg-white border rounded-lg px-3 py-1.5 text-sm font-bold"
                                                value={formData?.bankDetails?.bankName || ''}
                                                onChange={(e) => setFormData({
                                                    ...formData,
                                                    bankDetails: { ...formData?.bankDetails, bankName: e.target.value }
                                                })}
                                            />
                                            <input
                                                type="text"
                                                placeholder="Account Number"
                                                className="w-full bg-white border rounded-lg px-3 py-1.5 text-sm font-bold"
                                                value={formData?.bankDetails?.accountNumber || ''}
                                                onChange={(e) => setFormData({
                                                    ...formData,
                                                    bankDetails: { ...formData?.bankDetails, accountNumber: e.target.value }
                                                })}
                                            />
                                            <input
                                                type="text"
                                                placeholder="Account Title"
                                                className="w-full bg-white border rounded-lg px-3 py-1.5 text-sm font-bold"
                                                value={formData?.bankDetails?.accountTitle || ''}
                                                onChange={(e) => setFormData({
                                                    ...formData,
                                                    bankDetails: { ...formData?.bankDetails, accountTitle: e.target.value }
                                                })}
                                            />
                                        </div>
                                    ) : (
                                        <>
                                            <p className="font-bold text-gray-900">{profile.bankDetails?.bankName || 'Not set'}</p>
                                            <p className="text-xs font-bold text-gray-500">
                                                {profile.bankDetails?.accountNumber ? `•••• ${profile.bankDetails.accountNumber.slice(-4)}` : 'No account added'}
                                            </p>
                                        </>
                                    )}
                                </div>
                                {!isEditing && (
                                    <button 
                                        onClick={() => setIsEditing(true)}
                                        className="text-xs font-black text-primary uppercase tracking-widest hover:text-primary-dark"
                                    >
                                        Change
                                    </button>
                                )}
                            </div>
                        </div>
                    </section>
                </div>
            </div>
        </div>
    );
};

export default RiderProfile;
