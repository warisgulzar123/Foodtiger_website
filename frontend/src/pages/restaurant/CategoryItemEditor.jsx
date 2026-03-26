import { useState, useEffect } from 'react';
import { useForm, useFieldArray } from 'react-hook-form';
import {
    FiX,
    FiPlus,
    FiTrash2,
    FiCheck,
    FiUpload
} from 'react-icons/fi';
import { useUploadMenuImageMutation } from '../../api/restaurantPortalApi';
import toast from 'react-hot-toast';

const CustomizationGroup = ({ index, control, register, remove }) => {
    const { fields: optionFields, append: appendOption, remove: removeOption } = useFieldArray({
        control,
        name: `customizations.${index}.options`
    });

    return (
        <div className="!p-6 bg-gray-50 rounded-2xl !border !border-gray-200 !space-y-4 relative group">
            <button
                type="button"
                onClick={remove}
                className="absolute !top-4 !right-4 text-gray-400 hover:text-red-500 transition-colors"
            >
                <FiTrash2 />
            </button>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                    <label className="block text-[10px] font-black text-gray-500 uppercase !mb-1">Group Title (e.g. Choose Size)</label>
                    <input
                        {...register(`customizations.${index}.title`, { required: true })}
                        className="!w-full !px-3 !py-2 rounded-lg !border !border-gray-200 focus:border-primary outline-none text-sm font-medium"
                        placeholder="Group Title"
                    />
                </div>
                <div className="flex items-center !gap-4 !mt-6">
                    <label className="flex items-center !gap-2 cursor-pointer">
                        <input type="checkbox" {...register(`customizations.${index}.required`)} className="rounded text-primary focus:ring-primary" />
                        <span className="text-xs font-bold text-gray-700">Required</span>
                    </label>
                    <div className="flex items-center !gap-2">
                        <span className="text-xs font-bold text-gray-700">Max Selection:</span>
                        <input
                            type="number"
                            {...register(`customizations.${index}.maxSelect`)}
                            className="!w-12 !px-2 !py-1 rounded !border !border-gray-200 text-xs font-bold"
                        />
                    </div>
                </div>
            </div>

            <div className="!space-y-2">
                <div className="flex justify-between items-center">
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Options & Prices</label>
                    <button
                        type="button"
                        onClick={() => appendOption({ name: '', price: 0 })}
                        className="text-[10px] font-bold text-primary flex items-center !gap-1 hover:underline uppercase"
                    >
                        <FiPlus /> Add Option
                    </button>
                </div>

                {optionFields.map((opt, optIndex) => (
                    <div key={opt.id} className="flex !gap-2 items-center">
                        <input
                            {...register(`customizations.${index}.options.${optIndex}.name`, { required: true })}
                            className="flex-1 !px-3 !py-1.5 rounded-lg !border !border-gray-200 focus:border-primary outline-none text-xs font-medium"
                            placeholder="Option Name (e.g. Large)"
                        />
                        <div className="relative !w-24">
                            <span className="absolute !left-2 !top-1/2 -translate-y-1/2 text-[10px] text-gray-400 font-bold">Rs.</span>
                            <input
                                type="number"
                                {...register(`customizations.${index}.options.${optIndex}.price`, { required: true })}
                                className="!w-full !pl-8 !pr-2 !py-1.5 rounded-lg !border !border-gray-200 focus:border-primary outline-none text-xs font-medium"
                                placeholder="0"
                            />
                        </div>
                        {optionFields.length > 1 && (
                            <button
                                type="button"
                                onClick={() => removeOption(optIndex)}
                                className="!p-1.5 text-gray-400 hover:text-red-500 transition-colors"
                            >
                                <FiX size={14} />
                            </button>
                        )}
                    </div>
                ))}
            </div>
        </div>
    );
};

const CategoryItemEditor = ({
    type,
    data,
    onClose,
    onSave,
    isSaving,
    categories = []
}) => {
    const [uploadImage, { isLoading: isUploading }] = useUploadMenuImageMutation();
    const [imagePreview, setImagePreview] = useState(data?.image?.url || null);
    const [imageData, setImageData] = useState(data?.image || null);

    const { register, control, handleSubmit, reset, watch, formState: { errors } } = useForm({
        defaultValues: data || {
            name: '',
            description: '',
            price: 0,
            discountPrice: 0,
            isAvailable: true,
            isPopular: false,
            dietaryFlags: { isVeg: false, isHalal: true },
            customizations: [],
            image: null
        }
    });

    const handleImageUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        // Validate file
        if (file.size > 2 * 1024 * 1024) {
            toast.error('Image must be less than 2MB');
            return;
        }

        // Show preview
        const reader = new FileReader();
        reader.onloadend = () => setImagePreview(reader.result);
        reader.readAsDataURL(file);

        // Upload to server
        try {
            const formData = new FormData();
            formData.append('image', file);
            const result = await uploadImage(formData).unwrap();
            setImageData({ url: result.data.url, publicId: result.data.publicId });
            toast.success('Image uploaded');
        } catch (err) {
            toast.error(err.data?.error || 'Image upload failed');
        }
    };

    const { fields: customFields, append: appendCustom, remove: removeCustom } = useFieldArray({
        control,
        name: "customizations"
    });

    const onSubmit = (formData) => {
        // Include image data
        if (imageData) {
            formData.image = imageData;
        }
        onSave(formData);
    };

    return (
        <div className="fixed inset-0 z-[60] flex items-center justify-center !p-4 sm:!p-6 bg-black/60 backdrop-blur-sm">
            <div className="bg-white !w-full max-w-2xl max-h-[90vh] rounded-3xl shadow-2xl overflow-hidden flex flex-col">
                <div className="!px-8 !py-6 !border-b !border-gray-100 flex justify-between items-center shrink-0">
                    <div>
                        <h2 className="text-2xl font-bold text-gray-900">
                            {data ? 'Edit' : 'Add'} {type === 'category' ? 'Category' : 'Menu Item'}
                        </h2>
                        <p className="text-sm text-gray-500 font-medium">
                            {type === 'category' ? 'Organize your menu with a new section.' : 'Add a delicious item to your menu.'}
                        </p>
                    </div>
                    <button onClick={onClose} className="!p-2 hover:bg-gray-100 rounded-full transition-colors"><FiX size={24} /></button>
                </div>

                <form onSubmit={handleSubmit(onSubmit)} className="flex-1 overflow-y-auto !p-8 no-scrollbar !space-y-6 text-left">
                    {type === 'category' ? (
                        <div>
                            <label className="block text-xs font-black text-gray-500 uppercase mb-2">Category Name</label>
                            <input
                                {...register('name', { required: 'Category name is required' })}
                                className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-primary outline-none transition-all font-medium"
                                placeholder="e.g. Starters, Main Course, Desserts"
                            />
                            {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name.message}</p>}
                        </div>
                    ) : (
                        <>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="md:col-span-2">
                                    <label className="block text-xs font-black text-gray-500 uppercase mb-2">Item Name</label>
                                    <input
                                        {...register('name', { required: 'Item name is required' })}
                                        className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-primary outline-none transition-all font-medium"
                                        placeholder="e.g. Classic Beef Burger"
                                    />
                                    {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name.message}</p>}
                                </div>

                                <div>
                                    <label className="block text-xs font-black text-gray-500 uppercase mb-2">Base Price (Rs.)</label>
                                    <input
                                        type="number"
                                        {...register('price', { required: 'Price is required' })}
                                        className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-primary outline-none transition-all font-medium"
                                        placeholder="0"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-black text-gray-500 uppercase mb-2">Discount Price (Optional)</label>
                                    <input
                                        type="number"
                                        {...register('discountPrice')}
                                        className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-primary outline-none transition-all font-medium"
                                        placeholder="0"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-black text-gray-500 uppercase mb-2">Description</label>
                                <textarea
                                    {...register('description', { required: 'Description is required' })}
                                    className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-primary outline-none transition-all font-medium h-24 resize-none"
                                    placeholder="Briefly describe the item ingredients and taste..."
                                />
                            </div>

                            {/* Image Upload Section */}
                            <div className="bg-gray-50 rounded-xl !p-4">
                                <label className="block text-xs font-black text-gray-500 uppercase !mb-3">Item Image</label>
                                <div className="flex items-start !gap-4">
                                    {/* Image Preview */}
                                    <div className="!w-28 !h-28 !border-2 border-dashed !border-gray-300 rounded-xl flex items-center justify-center overflow-hidden bg-white shrink-0">
                                        {imagePreview ? (
                                            <img 
                                                src={imagePreview} 
                                                alt="Preview" 
                                                className="w-full h-full object-cover"
                                            />
                                        ) : (
                                            <div className="text-center text-gray-400 !p-2">
                                                <FiUpload className="!mx-auto text-xl !mb-1" />
                                                <span className="text-[10px]">No Image</span>
                                            </div>
                                        )}
                                    </div>

                                    {/* Upload Controls */}
                                    <div className="flex-1">
                                        <input
                                            type="file"
                                            id="itemImage"
                                            accept="image/*"
                                            className="hidden"
                                            onChange={handleImageUpload}
                                        />
                                        <label
                                            htmlFor="itemImage"
                                            className="inline-flex items-center !gap-2 !px-4 !py-2 bg-primary text-white rounded-lg cursor-pointer hover:bg-primary-dark transition-colors text-sm font-bold ${isUploading ? 'opacity-50 cursor-wait' : ''}`
                                        >
                                            <FiUpload size={14} />
                                            {isUploading ? 'Uploading...' : 'Choose Image'}
                                        </label>
                                        <p className="text-[10px] text-gray-500 !mt-2">
                                            Recommended: 800x600px, JPG/PNG, max 2MB
                                        </p>
                                        {imagePreview && (
                                            <button
                                                type="button"
                                                onClick={() => { setImagePreview(null); setImageData(null); }}
                                                className="text-xs text-red-500 hover:underline !mt-1"
                                            >
                                                Remove Image
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {!data && (
                                <div>
                                    <label className="block text-xs font-black text-gray-500 uppercase mb-2">Target Category</label>
                                    <select
                                        {...register('categoryId', { required: 'Category is required' })}
                                        className="!w-full !px-4 !py-3 rounded-xl !border !border-gray-200 focus:border-primary outline-none transition-all font-medium bg-white"
                                    >
                                        <option value="">Select a category</option>
                                        {categories.map(cat => (
                                            <option key={cat._id} value={cat._id}>{cat.name}</option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            {/* Dietary Flags */}
                            <div className="flex !gap-4">
                                <label className="flex items-center gap-2 cursor-pointer group">
                                    <input type="checkbox" {...register('dietaryFlags.isVeg')} className="sr-only peer" />
                                    <div className="!w-5 !h-5 !border-2 !border-gray-300 rounded-md peer-checked:bg-green-500 peer-checked:border-green-500 flex items-center justify-center transition-all">
                                        <FiCheck className="text-white text-xs opacity-0 peer-checked:opacity-100" />
                                    </div>
                                    <span className="text-sm font-bold text-gray-700">Vegetarian</span>
                                </label>
                                <label className="flex items-center gap-2 cursor-pointer group">
                                    <input type="checkbox" {...register('dietaryFlags.isHalal')} className="sr-only peer" />
                                    <div className="!w-5 !h-5 !border-2 !border-gray-300 rounded-md peer-checked:bg-primary peer-checked:border-primary flex items-center justify-center transition-all">
                                        <FiCheck className="text-white text-xs opacity-0 peer-checked:opacity-100" />
                                    </div>
                                    <span className="text-sm font-bold text-gray-700">Halal</span>
                                </label>
                            </div>

                            {/* Customizations Section */}
                            <div className="!space-y-4 !pt-4 !border-t !border-gray-100">
                                <div className="flex justify-between items-center">
                                    <h3 className="text-sm font-black text-gray-900 uppercase tracking-wider">Customizations / Add-ons</h3>
                                    <button
                                        type="button"
                                        onClick={() => appendCustom({ title: '', required: false, maxSelect: 1, options: [{ name: '', price: 0 }] })}
                                        className="text-xs font-bold text-primary flex items-center !gap-1 hover:underline"
                                    >
                                        <FiPlus /> Add Group
                                    </button>
                                </div>

                                {customFields.map((field, index) => (
                                    <CustomizationGroup
                                        key={field.id}
                                        index={index}
                                        control={control}
                                        register={register}
                                        remove={() => removeCustom(index)}
                                    />
                                ))}
                            </div>
                        </>
                    )}
                </form>

                <div className="!px-8 !py-6 !border-t !border-gray-100 flex justify-end !gap-3 shrink-0 bg-gray-50">
                    <button
                        type="button"
                        onClick={onClose}
                        className="!px-6 !py-2.5 text-sm font-bold text-gray-500 hover:text-gray-700 transition-colors"
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        onClick={handleSubmit(onSubmit)}
                        disabled={isSaving}
                        className="!px-8 !py-2.5 bg-primary text-white rounded-xl font-bold shadow-lg shadow-primary/20 hover:bg-primary/90 transition-all disabled:opacity-50 flex items-center !gap-2"
                    >
                        {isSaving ? 'Saving...' : <><FiCheck /> Save {type === 'category' ? 'Category' : 'Item'}</>}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default CategoryItemEditor;
