import { useState, useEffect } from 'react';
import {
    useGetRestaurantMenuAdminQuery,
    useGetCategoriesQuery,
    useToggleMenuItemAvailabilityMutation,
    useDeleteMenuItemMutation,
    useCreateCategoryMutation,
    useUpdateCategoryMutation,
    useCreateMenuItemMutation,
    useUpdateMenuItemMutation,
    useDeleteCategoryMutation
} from '../../api/restaurantPortalApi';
import { useSocket } from '../../context/SocketContext';
import Loader from '../../components/ui/Loader';
import CategoryItemEditor from './CategoryItemEditor';
import { FiPlus, FiEdit2, FiTrash2, FiSearch } from 'react-icons/fi';
import toast from 'react-hot-toast';

const MenuManagement = () => {
    const { data: menuResp, isLoading, refetch } = useGetRestaurantMenuAdminQuery();
    const { data: categoriesResp } = useGetCategoriesQuery();
    const [toggleAvailability] = useToggleMenuItemAvailabilityMutation();
    const [deleteItem] = useDeleteMenuItemMutation();
    const [createCategory] = useCreateCategoryMutation();
    const [updateCategory] = useUpdateCategoryMutation();
    const [deleteCategory] = useDeleteCategoryMutation();
    const [createItem] = useCreateMenuItemMutation();
    const [updateItem] = useUpdateMenuItemMutation();
    const { onMenuItemUpdate, onMenuCategoryUpdate } = useSocket();

    const [activeTab, setActiveTab] = useState(0);
    const [editorConfig, setEditorConfig] = useState(null); // { type: 'category'|'item', data: null|object }

    // Listen for real-time menu updates
    useEffect(() => {
        const unsubscribeItem = onMenuItemUpdate?.((data) => {
            console.log('Menu item updated via socket:', data);
            // Refetch menu data to ensure consistency
            refetch();
        });

        const unsubscribeCategory = onMenuCategoryUpdate?.((data) => {
            console.log('Menu category updated via socket:', data);
            refetch();
        });

        return () => {
            unsubscribeItem?.();
            unsubscribeCategory?.();
        };
    }, [onMenuItemUpdate, onMenuCategoryUpdate, refetch]);

    // Menu data comes as { categories: [...], menuStrength: {...} }
    const menu = menuResp?.data?.categories || [];
    const categories = Array.isArray(categoriesResp?.data) ? categoriesResp.data : [];
    const activeCategory = menu[activeTab];

    const handleToggle = async (categoryId, itemId, currentState) => {
        try {
            await toggleAvailability({ categoryId, itemId }).unwrap();
            toast.success(currentState ? 'Item marked Out of Stock' : 'Item marked Available');
        } catch (err) {
            toast.error('Failed to toggle availability');
        }
    };

    const handleDeleteItem = async (categoryId, itemId) => {
        if (window.confirm('Are you sure you want to delete this item?')) {
            try {
                await deleteItem({ categoryId, itemId }).unwrap();
                toast.success('Item deleted successfully');
            } catch (err) {
                toast.error('Failed to delete item');
            }
        }
    };

    const handleDeleteCategory = async (categoryId) => {
        if (window.confirm('Are you sure you want to delete this category? This will delete all items within it.')) {
            try {
                await deleteCategory(categoryId).unwrap();
                toast.success('Category deleted successfully');
                setActiveTab(0);
            } catch (err) {
                toast.error('Failed to delete category');
            }
        }
    };

    const handleSave = async (formData) => {
        try {
            if (editorConfig.type === 'category') {
                if (editorConfig.data) {
                    await updateCategory({ id: editorConfig.data._id, ...formData }).unwrap();
                    toast.success('Category updated');
                } else {
                    await createCategory(formData).unwrap();
                    toast.success('Category created');
                }
            } else {
                if (editorConfig.data) {
                    await updateItem({ categoryId: activeCategory._id, itemId: editorConfig.data._id, ...formData }).unwrap();
                    toast.success('Item updated');
                } else {
                    await createItem({ categoryId: formData.categoryId, ...formData }).unwrap();
                    toast.success('Item added');
                }
            }
            setEditorConfig(null);
        } catch (err) {
            toast.error(err.data?.error || 'Operation failed');
        }
    };

    if (isLoading) return <Loader />;

    return (
        <div className="flex flex-col h-[calc(100vh-100px)]">
            {/* Header */}
            <div className="flex justify-between items-center !mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 leading-tight">Menu Builder</h1>
                    <p className="text-sm text-gray-500 font-medium">Manage your categories, items, and pricing</p>
                </div>
                <div className="flex gap-3">
                    <button
                        onClick={() => setEditorConfig({ type: 'category', data: null })}
                        className="!px-4 !py-2 bg-white !border !border-gray-200 text-gray-700 font-bold rounded-lg hover:bg-gray-50 transition-colors shadow-sm flex items-center !gap-2"
                    >
                        <FiPlus /> Category
                    </button>
                    <button
                        onClick={() => setEditorConfig({ type: 'item', data: null })}
                        className="!px-4 !py-2 bg-primary text-white font-bold rounded-lg hover:bg-primary-dark transition-colors shadow-sm flex items-center !gap-2"
                    >
                        <FiPlus /> Menu Item
                    </button>
                </div>
            </div>

            <div className="flex !gap-6 flex-1 min-h-0 bg-white rounded-2xl !border !border-gray-200 shadow-sm overflow-hidden">
                {/* Sidebar Categories */}
                <div className="!w-64 !border-r !border-gray-100 flex flex-col bg-gray-50/50">
                    <div className="!p-4 !border-b !border-gray-100 bg-white sticky !top-0">
                        <div className="relative">
                            <FiSearch className="absolute !left-3 !top-1/2 -translate-y-1/2 text-gray-400" />
                            <input type="text" placeholder="Search menu..." className="!w-full !pl-9 !pr-4 !py-2 bg-gray-100 !border-none rounded-lg text-sm focus:ring-2 focus:ring-primary/20 transition-all outline-none" />
                        </div>
                    </div>
                    <div className="flex-1 overflow-y-auto !p-4 !space-y-1 no-scrollbar">
                        {menu.map((category, idx) => (
                            <button
                                key={category._id}
                                onClick={() => setActiveTab(idx)}
                                className={`!w-full text-left !px-4 !py-3 rounded-xl transition-all font-medium flex justify-between items-center group ${activeTab === idx
                                    ? 'bg-white shadow-sm !border !border-gray-200 text-primary'
                                    : 'text-gray-600 hover:bg-gray-100 !border !border-transparent'
                                    }`}
                            >
                                <span>{category.name}</span>
                                <span className={`text-xs !px-2 !py-0.5 rounded-full ${activeTab === idx ? 'bg-primary/10 text-primary' : 'bg-gray-200 text-gray-500'}`}>
                                    {category.items?.length || 0}
                                </span>
                            </button>
                        ))}
                    </div>
                </div>

                {/* Main Items View */}
                <div className="flex-1 flex flex-col bg-white overflow-hidden">
                    {activeCategory ? (
                        <>
                            <div className="!px-8 !py-5 !border-b !border-gray-100 flex justify-between items-center bg-white shrink-0">
                                <h2 className="text-xl font-bold text-gray-900">{activeCategory.name}</h2>
                                <div className="flex gap-3">
                                    <button
                                        onClick={() => setEditorConfig({ type: 'category', data: activeCategory })}
                                        className="text-gray-400 hover:text-primary transition-colors"
                                    ><FiEdit2 /></button>
                                    <button
                                        onClick={() => handleDeleteCategory(activeCategory._id)}
                                        className="text-gray-400 hover:text-red-500 transition-colors"
                                    ><FiTrash2 /></button>
                                </div>
                            </div>
                            <div className="flex-1 overflow-y-auto !p-8 no-scrollbar bg-gray-50/30">
                                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 !gap-6">
                                    {activeCategory.items?.map(item => (
                                        <div key={item._id} className={`bg-white rounded-2xl !border ${item.isAvailable ? '!border-gray-200 shadow-sm' : '!border-dashed !border-gray-300 opacity-60'} !p-4 flex flex-col relative group transition-all hover:shadow-md`}>

                                            <div className="flex !gap-4 !mb-4">
                                                {item.image?.url ? (
                                                    <img src={item.image.url} alt={item.name} className="!w-20 !h-20 rounded-xl object-cover shrink-0 bg-gray-100" />
                                                ) : (
                                                    <div className="!w-20 !h-20 rounded-xl bg-gray-100 shrink-0 flex items-center justify-center text-gray-400 text-xs text-center !p-2">No Image</div>
                                                )}
                                                <div>
                                                    <h3 className="font-bold text-gray-900 leading-tight pr-4">{item.name}</h3>
                                                    <div className="flex items-center !gap-2 !mt-1">
                                                        {item.discountPrice > 0 ? (
                                                            <>
                                                                <span className="text-sm font-bold text-primary">Rs. {item.discountPrice}</span>
                                                                <span className="text-xs text-gray-400 line-through font-medium">Rs. {item.price}</span>
                                                            </>
                                                        ) : (
                                                            <span className="text-sm font-bold text-primary">Rs. {item.price}</span>
                                                        )}
                                                    </div>
                                                    <div className="flex !gap-1 !mt-2">
                                                        {item.isPopular && <span className="text-[10px] font-bold bg-orange-100 text-orange-700 !px-1.5 !py-0.5 rounded uppercase flex items-center !gap-1">🔥 Popular</span>}
                                                        {item.dietaryFlags?.isVeg && <span className="text-[10px] font-bold bg-green-100 text-green-700 !px-1.5 !py-0.5 rounded uppercase !border !border-green-200">Veg</span>}
                                                    </div>
                                                </div>
                                            </div>

                                            {item.description && <p className="text-sm text-gray-500 line-clamp-2 !mb-4">{item.description}</p>}

                                            <div className="flex items-center justify-between !border-t !border-gray-100 !pt-4 !mt-auto">
                                                <label className="flex items-center cursor-pointer">
                                                    <div className="relative">
                                                        <input
                                                            type="checkbox"
                                                            className="sr-only"
                                                            checked={item.isAvailable}
                                                            onChange={() => handleToggle(activeCategory._id, item._id, item.isAvailable)}
                                                        />
                                                        <div className={`block w-10 h-6 rounded-full transition-colors ${item.isAvailable ? 'bg-green-500' : 'bg-gray-300'}`}></div>
                                                        <div className={`dot absolute left-1 top-1 bg-white w-4 h-4 rounded-full transition-transform ${item.isAvailable ? 'translate-x-4' : ''}`}></div>
                                                    </div>
                                                    <div className={`!ml-3 text-xs font-bold ${item.isAvailable ? 'text-gray-900' : 'text-gray-400'}`}>
                                                        {item.isAvailable ? 'In Stock' : 'Out of Stock'}
                                                    </div>
                                                </label>
                                                <div className="flex !gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                                    <button
                                                        onClick={() => setEditorConfig({ type: 'item', data: item })}
                                                        className="!p-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors"
                                                    ><FiEdit2 size={14} /></button>
                                                    <button
                                                        onClick={() => handleDeleteItem(activeCategory._id, item._id)}
                                                        className="!p-2 bg-red-50 hover:bg-red-100 text-red-600 rounded-lg transition-colors"
                                                    ><FiTrash2 size={14} /></button>
                                                </div>
                                            </div>

                                            {!item.isAvailable && (
                                                <div className="absolute !top-3 !right-3 bg-red-500 text-white text-[10px] uppercase font-bold !px-2 !py-0.5 rounded shadow-sm">
                                                    Sold Out
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </>
                    ) : (
                        <div className="flex items-center justify-center h-full text-gray-400 font-medium">
                            Select a category to view items
                        </div>
                    )}
                </div>
            </div>

            {/* Editor Modal */}
            {editorConfig && (
                <CategoryItemEditor
                    type={editorConfig.type}
                    data={editorConfig.data}
                    categories={categories}
                    onClose={() => setEditorConfig(null)}
                    onSave={handleSave}
                    isSaving={false} // Would be tied to mutation isLoading
                />
            )}
        </div>
    );
};

export default MenuManagement;
