import { useState, useRef } from 'react';
import { 
    useGetAdminBannersQuery, 
    useGetAdminPromotionsQuery,
    useCreateBannerMutation,
    useUpdateBannerMutation,
    useDeleteBannerMutation,
    useToggleBannerMutation,
    useUploadBannerImageMutation,
    useCreatePromotionMutation,
    useUpdatePromotionMutation,
    useDeletePromotionMutation,
    useTogglePromotionMutation,
    useLazyGeneratePromoCodeQuery
} from '../../api/adminApi';
import Loader from '../../components/ui/Loader';
import { FiImage, FiPlus, FiTrash2, FiTag, FiX, FiEdit2, FiToggleLeft, FiToggleRight, FiUpload, FiCheck } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { motion, AnimatePresence } from 'framer-motion';

const ContentManager = () => {
    // Queries
    const { data: bData, isLoading: isBannersLoading, refetch: refetchBanners } = useGetAdminBannersQuery();
    const { data: pData, isLoading: isPromosLoading, refetch: refetchPromos } = useGetAdminPromotionsQuery();

    // Mutations
    const [createBanner] = useCreateBannerMutation();
    const [updateBanner] = useUpdateBannerMutation();
    const [deleteBanner] = useDeleteBannerMutation();
    const [toggleBanner] = useToggleBannerMutation();
    const [uploadBannerImage] = useUploadBannerImageMutation();
    const [createPromotion] = useCreatePromotionMutation();
    const [updatePromotion] = useUpdatePromotionMutation();
    const [deletePromotion] = useDeletePromotionMutation();
    const [togglePromotion] = useTogglePromotionMutation();
    const [generatePromoCode] = useLazyGeneratePromoCodeQuery();

    // Modal states
    const [showBannerModal, setShowBannerModal] = useState(false);
    const [showPromoModal, setShowPromoModal] = useState(false);
    const [editingBanner, setEditingBanner] = useState(null);
    const [editingPromo, setEditingPromo] = useState(null);

    // Form states
    const [bannerForm, setBannerForm] = useState({
        title: '',
        subtitle: '',
        link: '',
        linkType: 'none',
        order: 0,
        image: null,
        imagePreview: null
    });

    const [promoForm, setPromoForm] = useState({
        code: '',
        title: '',
        description: '',
        type: 'percentage',
        value: 10,
        minOrderAmount: 0,
        maxDiscount: 500,
        usageLimit: null,
        validFrom: new Date().toISOString().split('T')[0],
        validUntil: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        applicableTo: 'all'
    });

    const [uploading, setUploading] = useState(false);
    const fileInputRef = useRef(null);

    if (isBannersLoading || isPromosLoading) return <Loader fullScreen={false} />;

    const banners = bData?.data || [];
    const promotions = pData?.data || [];

    // ============ BANNER HANDLERS ============

    const handleImageSelect = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        // Validate file type
        if (!file.type.startsWith('image/')) {
            toast.error('Please select an image file');
            return;
        }

        // Validate file size (5MB)
        if (file.size > 5 * 1024 * 1024) {
            toast.error('Image size must be less than 5MB');
            return;
        }

        // Show preview
        const reader = new FileReader();
        reader.onload = (e) => {
            setBannerForm(prev => ({ ...prev, imagePreview: e.target.result, image: file }));
        };
        reader.readAsDataURL(file);
    };

    const handleUploadImage = async () => {
        if (!bannerForm.image) return null;

        setUploading(true);
        try {
            const formData = new FormData();
            formData.append('image', bannerForm.image);

            const res = await uploadBannerImage(formData).unwrap();
            setUploading(false);
            return res.data; // { url, publicId }
        } catch (error) {
            setUploading(false);
            toast.error(error?.data?.error || 'Failed to upload image');
            return null;
        }
    };

    const handleSaveBanner = async () => {
        if (!bannerForm.title) {
            toast.error('Banner title is required');
            return;
        }

        let imageData = editingBanner?.image;

        // Upload new image if selected
        if (bannerForm.image) {
            const uploaded = await handleUploadImage();
            if (!uploaded) return;
            imageData = uploaded;
        }

        if (!imageData && !editingBanner) {
            toast.error('Please select an image for the banner');
            return;
        }

        try {
            const bannerData = {
                title: bannerForm.title,
                subtitle: bannerForm.subtitle,
                image: imageData,
                link: bannerForm.link,
                linkType: bannerForm.linkType,
                order: bannerForm.order
            };

            if (editingBanner) {
                await updateBanner({ id: editingBanner._id, ...bannerData }).unwrap();
                toast.success('Banner updated successfully');
            } else {
                await createBanner(bannerData).unwrap();
                toast.success('Banner created successfully');
            }

            setShowBannerModal(false);
            resetBannerForm();
            refetchBanners();
        } catch (error) {
            toast.error(error?.data?.error || 'Failed to save banner');
        }
    };

    const handleEditBanner = (banner) => {
        setEditingBanner(banner);
        setBannerForm({
            title: banner.title,
            subtitle: banner.subtitle || '',
            link: banner.link || '',
            linkType: banner.linkType || 'none',
            order: banner.order || 0,
            image: null,
            imagePreview: banner.image?.url || null
        });
        setShowBannerModal(true);
    };

    const handleDeleteBanner = async (id) => {
        if (!window.confirm('Are you sure you want to delete this banner?')) return;

        try {
            await deleteBanner(id).unwrap();
            toast.success('Banner deleted successfully');
            refetchBanners();
        } catch (error) {
            toast.error(error?.data?.error || 'Failed to delete banner');
        }
    };

    const handleToggleBannerStatus = async (id) => {
        try {
            await toggleBanner(id).unwrap();
            toast.success('Banner status updated');
            refetchBanners();
        } catch (error) {
            toast.error(error?.data?.error || 'Failed to toggle banner');
        }
    };

    const resetBannerForm = () => {
        setBannerForm({
            title: '',
            subtitle: '',
            link: '',
            linkType: 'none',
            order: 0,
            image: null,
            imagePreview: null
        });
        setEditingBanner(null);
    };

    // ============ PROMO HANDLERS ============

    const handleGenerateCode = async () => {
        try {
            const res = await generatePromoCode().unwrap();
            setPromoForm(prev => ({ ...prev, code: res.data.code }));
            toast.success('Unique code generated!');
        } catch (error) {
            toast.error('Failed to generate code');
        }
    };

    const handleSavePromo = async () => {
        if (!promoForm.code || !promoForm.title) {
            toast.error('Code and title are required');
            return;
        }

        try {
            const promoData = {
                code: promoForm.code.toUpperCase(),
                title: promoForm.title,
                description: promoForm.description,
                type: promoForm.type,
                value: promoForm.type === 'free_delivery' ? 0 : Number(promoForm.value),
                minOrderAmount: Number(promoForm.minOrderAmount),
                maxDiscount: promoForm.type === 'percentage' ? Number(promoForm.maxDiscount) : undefined,
                usageLimit: promoForm.usageLimit ? Number(promoForm.usageLimit) : null,
                validFrom: promoForm.validFrom,
                validUntil: promoForm.validUntil,
                applicableTo: promoForm.applicableTo
            };

            if (editingPromo) {
                await updatePromotion({ id: editingPromo._id, ...promoData }).unwrap();
                toast.success('Promotion updated successfully');
            } else {
                await createPromotion(promoData).unwrap();
                toast.success('Promotion created successfully');
            }

            setShowPromoModal(false);
            resetPromoForm();
            refetchPromos();
        } catch (error) {
            toast.error(error?.data?.error || 'Failed to save promotion');
        }
    };

    const handleEditPromo = (promo) => {
        setEditingPromo(promo);
        setPromoForm({
            code: promo.code,
            title: promo.title,
            description: promo.description || '',
            type: promo.type,
            value: promo.value,
            minOrderAmount: promo.minOrderAmount,
            maxDiscount: promo.maxDiscount || 500,
            usageLimit: promo.usageLimit,
            validFrom: new Date(promo.validFrom).toISOString().split('T')[0],
            validUntil: new Date(promo.validUntil).toISOString().split('T')[0],
            applicableTo: promo.applicableTo
        });
        setShowPromoModal(true);
    };

    const handleDeletePromo = async (id) => {
        if (!window.confirm('Are you sure you want to delete this promo code?')) return;

        try {
            await deletePromotion(id).unwrap();
            toast.success('Promo code deleted successfully');
            refetchPromos();
        } catch (error) {
            toast.error(error?.data?.error || 'Failed to delete promo');
        }
    };

    const handleTogglePromoStatus = async (id) => {
        try {
            await togglePromotion(id).unwrap();
            toast.success('Promo status updated');
            refetchPromos();
        } catch (error) {
            toast.error(error?.data?.error || 'Failed to toggle promo');
        }
    };

    const resetPromoForm = () => {
        setPromoForm({
            code: '',
            title: '',
            description: '',
            type: 'percentage',
            value: 10,
            minOrderAmount: 0,
            maxDiscount: 500,
            usageLimit: null,
            validFrom: new Date().toISOString().split('T')[0],
            validUntil: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
            applicableTo: 'all'
        });
        setEditingPromo(null);
    };

    // ============ RENDER ============

    return (
        <div className="max-w-7xl !mx-auto !space-y-8">
            <div>
                <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Content CMS</h1>
                <p className="text-gray-500 mt-1">Manage homepage marketing banners and active global promotion codes.</p>
            </div>

            {/* Banners Grid */}
            <div className="bg-white rounded-xl shadow-sm !border !border-gray-100 !p-6">
                <div className="flex justify-between items-center !mb-6 !border-b !border-gray-100 !pb-4">
                    <h2 className="text-lg font-bold text-gray-900 flex items-center !gap-2"><FiImage className="text-primary" /> Active Banners</h2>
                    <button
                        onClick={() => { resetBannerForm(); setShowBannerModal(true); }}
                        className="bg-primary/10 text-primary hover:bg-primary/20 transition-colors font-bold !px-4 !py-2 rounded-lg flex items-center !gap-2"
                    >
                        <FiPlus /> New Banner
                    </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 !gap-6">
                    {banners.map((banner) => (
                        <div key={banner._id} className="rounded-xl overflow-hidden shadow-sm border border-gray-200 group relative">
                            <img src={banner.image?.url} alt={banner.title} className="w-full h-40 object-cover" />
                            <div className="absolute top-2 right-2 flex gap-2">
                                <span className={`${banner.isActive ? 'bg-green-500' : 'bg-gray-500'} text-white text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded shadow-sm`}>
                                    {banner.isActive ? 'Live' : 'Inactive'}
                                </span>
                            </div>
                            <div className="absolute top-2 left-2 opacity-0 group-hover:opacity-100 transition-opacity flex gap-1">
                                <button 
                                    onClick={() => handleEditBanner(banner)}
                                    className="bg-white/90 p-1.5 rounded-lg shadow hover:bg-white"
                                >
                                    <FiEdit2 size={14} className="text-gray-700" />
                                </button>
                                <button 
                                    onClick={() => handleToggleBannerStatus(banner._id)}
                                    className="bg-white/90 p-1.5 rounded-lg shadow hover:bg-white"
                                >
                                    {banner.isActive ? (
                                        <FiToggleRight size={14} className="text-green-600" />
                                    ) : (
                                        <FiToggleLeft size={14} className="text-gray-400" />
                                    )}
                                </button>
                                <button 
                                    onClick={() => handleDeleteBanner(banner._id)}
                                    className="bg-white/90 p-1.5 rounded-lg shadow hover:bg-red-50"
                                >
                                    <FiTrash2 size={14} className="text-red-500" />
                                </button>
                            </div>
                            <div className="!p-4 bg-white">
                                <p className="font-bold text-gray-900">{banner.title}</p>
                                {banner.subtitle && <p className="text-xs text-gray-500 !mt-1">{banner.subtitle}</p>}
                            </div>
                        </div>
                    ))}

                    <div 
                        onClick={() => { resetBannerForm(); setShowBannerModal(true); }} 
                        className="border-2 border-dashed border-gray-200 rounded-xl h-[14.5rem] flex flex-col items-center justify-center text-gray-400 hover:text-primary hover:border-primary hover:bg-gray-50 cursor-pointer transition-all"
                    >
                        <FiImage size={32} className="mb-2 opacity-50" />
                        <p className="font-bold">Upload Slide</p>
                    </div>
                </div>
            </div>

            {/* Promo Codes */}
            <div className="bg-white rounded-xl shadow-sm !border !border-gray-100 !p-6 !pt-5">
                <div className="flex justify-between items-center !mb-6 !border-b !border-gray-100 !pb-4">
                    <h2 className="text-lg font-bold text-gray-900 flex items-center !gap-2"><FiTag className="text-primary" /> Promotional Codes</h2>
                    <button
                        onClick={() => { resetPromoForm(); setShowPromoModal(true); }}
                        className="bg-primary/10 text-primary hover:bg-primary/20 transition-colors font-bold !px-4 !py-2 rounded-lg flex items-center !gap-2"
                    >
                        <FiPlus /> Generate Code
                    </button>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead>
                            <tr className="bg-slate-50 border-b border-gray-100 text-xs font-bold text-slate-500 uppercase tracking-wider">
                                <th className="!p-3 !pl-4">Coupon Code</th>
                                <th className="!p-3">Title</th>
                                <th className="!p-3">Discount</th>
                                <th className="!p-3">Max Cap</th>
                                <th className="!p-3">Min Order</th>
                                <th className="!p-3">Valid Until</th>
                                <th className="!p-3">Status</th>
                                <th className="!p-3">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {promotions.map(promo => (
                                <tr key={promo._id} className="hover:bg-gray-50">
                                    <td className="p-3 pl-4 text-gray-900 font-black font-mono tracking-widest">{promo.code}</td>
                                    <td className="p-3 font-medium text-gray-700">{promo.title}</td>
                                    <td className="p-3 font-bold text-green-600">
                                        {promo.type === 'percentage' ? `${promo.value}% Off` : 
                                         promo.type === 'fixed' ? `Rs. ${promo.value} Off` : 
                                         'Free Delivery'}
                                    </td>
                                    <td className="p-3 font-semibold text-gray-600 text-sm">
                                        {promo.maxDiscount ? `Rs. ${promo.maxDiscount}` : '-'}
                                    </td>
                                    <td className="p-3 font-semibold text-gray-600 text-sm">
                                        Rs. {promo.minOrderAmount || 0}
                                    </td>
                                    <td className="p-3 text-sm text-gray-500">
                                        {new Date(promo.validUntil).toLocaleDateString()}
                                    </td>
                                    <td className="p-3">
                                        <span className={`${promo.isActive ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'} px-2 py-1 rounded text-[10px] font-bold uppercase tracking-widest`}>
                                            {promo.isActive ? 'Active' : 'Inactive'}
                                        </span>
                                    </td>
                                    <td className="p-3">
                                        <div className="flex gap-1">
                                            <button 
                                                onClick={() => handleTogglePromoStatus(promo._id)}
                                                className="p-1.5 hover:bg-gray-100 rounded"
                                                title={promo.isActive ? 'Deactivate' : 'Activate'}
                                            >
                                                {promo.isActive ? (
                                                    <FiToggleRight size={16} className="text-green-600" />
                                                ) : (
                                                    <FiToggleLeft size={16} className="text-gray-400" />
                                                )}
                                            </button>
                                            <button 
                                                onClick={() => handleEditPromo(promo)}
                                                className="p-1.5 hover:bg-gray-100 rounded"
                                                title="Edit"
                                            >
                                                <FiEdit2 size={16} className="text-gray-600" />
                                            </button>
                                            <button 
                                                onClick={() => handleDeletePromo(promo._id)}
                                                className="p-1.5 hover:bg-red-50 rounded"
                                                title="Delete"
                                            >
                                                <FiTrash2 size={16} className="text-red-500" />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                            {promotions.length === 0 && (
                                <tr>
                                    <td colSpan={8} className="p-8 text-center text-gray-400">
                                        No promo codes yet. Click "Generate Code" to create one.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Banner Modal */}
            <AnimatePresence>
                {showBannerModal && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
                        onClick={() => setShowBannerModal(false)}
                    >
                        <motion.div
                            initial={{ scale: 0.95, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.95, opacity: 0 }}
                            className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto"
                            onClick={e => e.stopPropagation()}
                        >
                            <div className="p-6 border-b border-gray-100 flex justify-between items-center sticky top-0 bg-white z-10">
                                <h3 className="text-xl font-bold text-gray-900">
                                    {editingBanner ? 'Edit Banner' : 'Create New Banner'}
                                </h3>
                                <button onClick={() => setShowBannerModal(false)} className="p-2 hover:bg-gray-100 rounded-lg">
                                    <FiX size={20} />
                                </button>
                            </div>

                            <div className="p-6 space-y-4">
                                {/* Image Upload */}
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">Banner Image</label>
                                    <input
                                        ref={fileInputRef}
                                        type="file"
                                        accept="image/*"
                                        onChange={handleImageSelect}
                                        className="hidden"
                                    />
                                    <div 
                                        onClick={() => fileInputRef.current?.click()}
                                        className="border-2 border-dashed border-gray-200 rounded-xl p-4 text-center cursor-pointer hover:border-primary hover:bg-gray-50 transition-all"
                                    >
                                        {bannerForm.imagePreview ? (
                                            <img src={bannerForm.imagePreview} alt="Preview" className="w-full h-40 object-cover rounded-lg" />
                                        ) : (
                                            <div className="py-8">
                                                <FiUpload size={32} className="mx-auto text-gray-400 mb-2" />
                                                <p className="text-gray-500">Click to upload image</p>
                                                <p className="text-xs text-gray-400 mt-1">PNG, JPG up to 5MB</p>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* Title */}
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Title *</label>
                                    <input
                                        type="text"
                                        value={bannerForm.title}
                                        onChange={e => setBannerForm(prev => ({ ...prev, title: e.target.value }))}
                                        className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                                        placeholder="Banner title"
                                    />
                                </div>

                                {/* Subtitle */}
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Subtitle</label>
                                    <input
                                        type="text"
                                        value={bannerForm.subtitle}
                                        onChange={e => setBannerForm(prev => ({ ...prev, subtitle: e.target.value }))}
                                        className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                                        placeholder="Optional subtitle"
                                    />
                                </div>

                                {/* Link Type */}
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Link Type</label>
                                    <select
                                        value={bannerForm.linkType}
                                        onChange={e => setBannerForm(prev => ({ ...prev, linkType: e.target.value }))}
                                        className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                                    >
                                        <option value="none">No Link</option>
                                        <option value="restaurant">Restaurant</option>
                                        <option value="promotion">Promotion</option>
                                        <option value="external">External URL</option>
                                    </select>
                                </div>

                                {/* Link */}
                                {bannerForm.linkType !== 'none' && (
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">Link URL</label>
                                        <input
                                            type="text"
                                            value={bannerForm.link}
                                            onChange={e => setBannerForm(prev => ({ ...prev, link: e.target.value }))}
                                            className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                                            placeholder="Enter URL"
                                        />
                                    </div>
                                )}

                                {/* Order */}
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Display Order</label>
                                    <input
                                        type="number"
                                        value={bannerForm.order}
                                        onChange={e => setBannerForm(prev => ({ ...prev, order: Number(e.target.value) }))}
                                        className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                                        placeholder="0"
                                    />
                                </div>
                            </div>

                            <div className="p-6 border-t border-gray-100 flex justify-end gap-3">
                                <button
                                    onClick={() => setShowBannerModal(false)}
                                    className="px-4 py-2 border border-gray-200 rounded-lg font-medium hover:bg-gray-50"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleSaveBanner}
                                    disabled={uploading}
                                    className="px-6 py-2 bg-primary text-white rounded-lg font-bold hover:bg-primary/90 disabled:opacity-50 flex items-center gap-2"
                                >
                                    {uploading ? (
                                        <>
                                            <span className="animate-spin">⏳</span> Uploading...
                                        </>
                                    ) : (
                                        <>
                                            <FiCheck /> {editingBanner ? 'Update' : 'Create'} Banner
                                        </>
                                    )}
                                </button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Promo Modal */}
            <AnimatePresence>
                {showPromoModal && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
                        onClick={() => setShowPromoModal(false)}
                    >
                        <motion.div
                            initial={{ scale: 0.95, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.95, opacity: 0 }}
                            className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto"
                            onClick={e => e.stopPropagation()}
                        >
                            <div className="p-6 border-b border-gray-100 flex justify-between items-center sticky top-0 bg-white z-10">
                                <h3 className="text-xl font-bold text-gray-900">
                                    {editingPromo ? 'Edit Promo Code' : 'Create Promo Code'}
                                </h3>
                                <button onClick={() => setShowPromoModal(false)} className="p-2 hover:bg-gray-100 rounded-lg">
                                    <FiX size={20} />
                                </button>
                            </div>

                            <div className="p-6 space-y-4">
                                {/* Code */}
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Code *</label>
                                    <div className="flex gap-2">
                                        <input
                                            type="text"
                                            value={promoForm.code}
                                            onChange={e => setPromoForm(prev => ({ ...prev, code: e.target.value.toUpperCase() }))}
                                            className="flex-1 px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none font-mono uppercase"
                                            placeholder="TIGERXXXXXX"
                                        />
                                        {!editingPromo && (
                                            <button
                                                type="button"
                                                onClick={handleGenerateCode}
                                                className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg font-medium hover:bg-gray-200 whitespace-nowrap"
                                            >
                                                Generate
                                            </button>
                                        )}
                                    </div>
                                </div>

                                {/* Title */}
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Title *</label>
                                    <input
                                        type="text"
                                        value={promoForm.title}
                                        onChange={e => setPromoForm(prev => ({ ...prev, title: e.target.value }))}
                                        className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                                        placeholder="Summer Sale 50% Off"
                                    />
                                </div>

                                {/* Description */}
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                                    <textarea
                                        value={promoForm.description}
                                        onChange={e => setPromoForm(prev => ({ ...prev, description: e.target.value }))}
                                        rows={2}
                                        className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none resize-none"
                                        placeholder="Promo description"
                                    />
                                </div>

                                {/* Type */}
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Discount Type</label>
                                    <select
                                        value={promoForm.type}
                                        onChange={e => setPromoForm(prev => ({ ...prev, type: e.target.value }))}
                                        className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                                    >
                                        <option value="percentage">Percentage Discount</option>
                                        <option value="fixed">Fixed Amount</option>
                                        <option value="free_delivery">Free Delivery</option>
                                    </select>
                                </div>

                                {/* Value */}
                                {promoForm.type !== 'free_delivery' && (
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            {promoForm.type === 'percentage' ? 'Discount %' : 'Discount Amount (Rs.)'}
                                        </label>
                                        <input
                                            type="number"
                                            value={promoForm.value}
                                            onChange={e => setPromoForm(prev => ({ ...prev, value: Number(e.target.value) }))}
                                            className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                                            placeholder={promoForm.type === 'percentage' ? '10' : '100'}
                                        />
                                    </div>
                                )}

                                {/* Max Discount */}
                                {promoForm.type === 'percentage' && (
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">Max Discount (Rs.)</label>
                                        <input
                                            type="number"
                                            value={promoForm.maxDiscount}
                                            onChange={e => setPromoForm(prev => ({ ...prev, maxDiscount: Number(e.target.value) }))}
                                            className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                                            placeholder="500"
                                        />
                                    </div>
                                )}

                                {/* Min Order */}
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Minimum Order (Rs.)</label>
                                    <input
                                        type="number"
                                        value={promoForm.minOrderAmount}
                                        onChange={e => setPromoForm(prev => ({ ...prev, minOrderAmount: Number(e.target.value) }))}
                                        className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                                        placeholder="0"
                                    />
                                </div>

                                {/* Usage Limit */}
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Usage Limit (leave empty for unlimited)</label>
                                    <input
                                        type="number"
                                        value={promoForm.usageLimit || ''}
                                        onChange={e => setPromoForm(prev => ({ ...prev, usageLimit: e.target.value ? Number(e.target.value) : null }))}
                                        className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                                        placeholder="Unlimited"
                                    />
                                </div>

                                {/* Validity */}
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">Valid From</label>
                                        <input
                                            type="date"
                                            value={promoForm.validFrom}
                                            onChange={e => setPromoForm(prev => ({ ...prev, validFrom: e.target.value }))}
                                            className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">Valid Until</label>
                                        <input
                                            type="date"
                                            value={promoForm.validUntil}
                                            onChange={e => setPromoForm(prev => ({ ...prev, validUntil: e.target.value }))}
                                            className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                                        />
                                    </div>
                                </div>

                                {/* Applicable To */}
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Applicable To</label>
                                    <select
                                        value={promoForm.applicableTo}
                                        onChange={e => setPromoForm(prev => ({ ...prev, applicableTo: e.target.value }))}
                                        className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                                    >
                                        <option value="all">All Users</option>
                                        <option value="new_users">New Users Only</option>
                                    </select>
                                </div>
                            </div>

                            <div className="p-6 border-t border-gray-100 flex justify-end gap-3">
                                <button
                                    onClick={() => setShowPromoModal(false)}
                                    className="px-4 py-2 border border-gray-200 rounded-lg font-medium hover:bg-gray-50"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleSavePromo}
                                    className="px-6 py-2 bg-primary text-white rounded-lg font-bold hover:bg-primary/90 flex items-center gap-2"
                                >
                                    <FiCheck /> {editingPromo ? 'Update' : 'Create'} Promo
                                </button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};

export default ContentManager;
