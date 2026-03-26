import React, { useState } from 'react';
import { useGetVerifiedRestaurantsQuery, useDeleteRestaurantMutation } from '../../api/adminApi';
import { FiSearch, FiDownload, FiEye, FiX, FiMapPin, FiPhone, FiMail, FiClock, FiTrash2, FiAlertTriangle } from 'react-icons/fi';
import Loader from '../../components/ui/Loader';
import toast from 'react-hot-toast';

const VerifiedRestaurants = () => {
    const [page, setPage] = useState(1);
    const [search, setSearch] = useState('');
    const [selectedRestaurant, setSelectedRestaurant] = useState(null);
    const [deleteModal, setDeleteModal] = useState({ isOpen: false, restaurant: null });

    const { data, isLoading, isFetching } = useGetVerifiedRestaurantsQuery({
        page,
        limit: 20,
        search
    });

    const [deleteRestaurant, { isLoading: isDeleting }] = useDeleteRestaurantMutation();

    const handleSearch = (e) => {
        setSearch(e.target.value);
        setPage(1);
    };

    const handleExport = () => {
        if (!data?.data?.length) return;
        
        const headers = 'Name,Email,Phone,Address,City,Cuisine,Approved Date\n';
        const csvContent = data.data.map(restaurant => 
            `"${restaurant.name}","${restaurant.businessEmail || restaurant.email}","${restaurant.phoneNumber || ''}","${restaurant.address}","${restaurant.city}","${restaurant.cuisine?.join(', ') || 'N/A'}","${restaurant.approvedAt ? new Date(restaurant.approvedAt).toLocaleDateString() : 'N/A'}"`
        ).join('\n');
        
        const blob = new Blob([headers + csvContent], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `verified-restaurants-${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        window.URL.revokeObjectURL(url);
    };

    const handleDelete = async () => {
        if (!deleteModal.restaurant) return;
        
        try {
            await deleteRestaurant(deleteModal.restaurant._id).unwrap();
            toast.success('Restaurant deleted successfully');
            setDeleteModal({ isOpen: false, restaurant: null });
            setSelectedRestaurant(null);
        } catch (error) {
            toast.error(error?.data?.message || 'Failed to delete restaurant');
        }
    };

    const openDeleteModal = (restaurant, e) => {
        e?.stopPropagation();
        setDeleteModal({ isOpen: true, restaurant });
    };

    const formatDate = (date) => {
        if (!date) return 'N/A';
        return new Date(date).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
    };

    if (isLoading) return <Loader />;

    return (
        <div className="!p-6">
            {/* Header */}
            <div className="flex justify-between items-center !mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Verified Restaurants</h1>
                    <p className="text-gray-500 !mt-1">
                        Total verified restaurants: {data?.pagination?.total || 0}
                    </p>
                </div>
                <button
                    onClick={handleExport}
                    disabled={!data?.data?.length}
                    className="flex items-center !gap-2 bg-green-600 text-white !px-4 !py-2 rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    <FiDownload /> Export CSV
                </button>
            </div>

            {/* Search Bar */}
            <div className="!mb-6">
                <div className="relative max-w-md">
                    <FiSearch className="absolute !left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                        type="text"
                        placeholder="Search by name, email or city..."
                        value={search}
                        onChange={handleSearch}
                        className="w-full !pl-10 !pr-4 !py-2 !border rounded-lg focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                    />
                </div>
            </div>

            {/* Loading overlay for pagination/search */}
            {isFetching && !isLoading && (
                <div className="text-center !py-4 text-gray-500">Loading...</div>
            )}

            {/* Restaurants Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 !gap-4">
                {data?.data?.map((restaurant) => (
                    <div
                        key={restaurant._id}
                        className="bg-white rounded-lg shadow-md !p-4 !border-l-4 !border-orange-500 hover:shadow-lg transition"
                    >
                        <div className="flex justify-between items-start !mb-3">
                            <div>
                                <h3 className="font-semibold text-lg">{restaurant.name}</h3>
                                <p className="text-sm text-gray-500">{restaurant.cuisine?.join(', ') || 'General Food'}</p>
                            </div>
                            <span className="bg-green-100 text-green-700 !px-2 !py-1 rounded-full text-xs font-medium">
                                Verified
                            </span>
                        </div>

                        <div className="text-sm text-gray-600 !mb-3 !space-y-1">
                            <p className="flex items-center !gap-2"><FiMapPin size={14} className="flex-shrink-0" /> <span className="truncate">{restaurant.address}, {restaurant.city}</span></p>
                            <p className="flex items-center !gap-2"><FiPhone size={14} className="flex-shrink-0" /> {restaurant.phoneNumber || 'N/A'}</p>
                            <p className="flex items-center !gap-2" title={restaurant.businessEmail || restaurant.email}>
                                <FiMail size={14} className="flex-shrink-0" /> 
                                <span className="truncate">{restaurant.businessEmail || restaurant.email}</span>
                            </p>
                            <p className="flex items-center !gap-2"><FiClock size={14} className="flex-shrink-0" /> Approved: {formatDate(restaurant.approvedAt)}</p>
                        </div>

                        <div className="flex !gap-2 !mb-3">
                            {restaurant.isOpen ? (
                                <span className="bg-green-50 text-green-600 !px-2 !py-1 rounded text-xs font-medium">Open Now</span>
                            ) : (
                                <span className="bg-gray-100 text-gray-500 !px-2 !py-1 rounded text-xs font-medium">Closed</span>
                            )}
                            <span className="bg-orange-50 text-orange-600 !px-2 !py-1 rounded text-xs font-medium">
                                {restaurant.commission || 15}% Commission
                            </span>
                        </div>

                        <button
                            onClick={() => setSelectedRestaurant(restaurant)}
                            className="w-full flex items-center justify-center !gap-2 bg-blue-600 text-white !py-2 rounded-lg hover:bg-blue-700 transition"
                        >
                            <FiEye /> View Details
                        </button>
                    </div>
                ))}
            </div>

            {/* Empty State */}
            {data?.data?.length === 0 && (
                <div className="text-center !py-12">
                    <p className="text-gray-500">No verified restaurants found</p>
                </div>
            )}

            {/* Pagination */}
            {data?.pagination?.pages > 1 && (
                <div className="flex justify-center !gap-2 !mt-6">
                    <button
                        onClick={() => setPage(p => Math.max(1, p - 1))}
                        disabled={page === 1}
                        className="!px-4 !py-2 !border rounded-lg disabled:opacity-50 hover:bg-gray-50"
                    >
                        Previous
                    </button>
                    <span className="!px-4 !py-2 flex items-center">
                        Page {page} of {data.pagination.pages}
                    </span>
                    <button
                        onClick={() => setPage(p => Math.min(data.pagination.pages, p + 1))}
                        disabled={page === data.pagination.pages}
                        className="!px-4 !py-2 !border rounded-lg disabled:opacity-50 hover:bg-gray-50"
                    >
                        Next
                    </button>
                </div>
            )}

            {/* Restaurant Details Modal */}
            {selectedRestaurant && (
                <RestaurantDetailsModal
                    restaurant={selectedRestaurant}
                    onClose={() => setSelectedRestaurant(null)}
                    formatDate={formatDate}
                    onDelete={(e) => openDeleteModal(selectedRestaurant, e)}
                />
            )}

            {/* Delete Confirmation Modal */}
            {deleteModal.isOpen && (
                <DeleteConfirmModal
                    restaurant={deleteModal.restaurant}
                    onConfirm={handleDelete}
                    onCancel={() => setDeleteModal({ isOpen: false, restaurant: null })}
                    isLoading={isDeleting}
                />
            )}
        </div>
    );
};

// Restaurant Details Modal Component
const RestaurantDetailsModal = ({ restaurant, onClose, formatDate, onDelete }) => {
    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 !p-4">
            <div className="bg-white rounded-lg !p-6 max-w-2xl w-full max-h-[80vh] overflow-y-auto">
                <div className="flex justify-between items-center !mb-4">
                    <h2 className="text-xl font-bold">Restaurant Details</h2>
                    <button 
                        onClick={onClose} 
                        className="text-gray-500 hover:text-gray-700 !p-1"
                    >
                        <FiX size={20} />
                    </button>
                </div>

                {/* Restaurant Image */}
                <div className="!mb-4">
                    <img 
                        src={restaurant.coverImage?.url || '/fast_food.png'} 
                        alt={restaurant.name}
                        className="w-full h-40 object-cover rounded-lg"
                        onError={(e) => {
                            e.target.src = '/fast_food.png';
                        }}
                    />
                </div>

                <div className="!space-y-4">
                    {/* Basic Info */}
                    <div className="!border-b !pb-4">
                        <h3 className="font-semibold !mb-2 text-gray-700">Basic Information</h3>
                        <div className="grid grid-cols-2 !gap-2 text-sm">
                            <p><span className="text-gray-500">Name:</span> {restaurant.name}</p>
                            <p><span className="text-gray-500">Email:</span> {restaurant.businessEmail || restaurant.email}</p>
                            <p><span className="text-gray-500">Phone:</span> {restaurant.phoneNumber || 'N/A'}</p>
                            <p><span className="text-gray-500">City:</span> {restaurant.city}</p>
                            <p className="col-span-2"><span className="text-gray-500">Address:</span> {restaurant.address}</p>
                            <p><span className="text-gray-500">Approved:</span> {formatDate(restaurant.approvedAt)}</p>
                            <p><span className="text-gray-500">Commission:</span> {restaurant.commission || 15}%</p>
                        </div>
                    </div>

                    {/* Cuisine & Stats */}
                    <div className="!border-b !pb-4">
                        <h3 className="font-semibold !mb-2 text-gray-700">Cuisine & Stats</h3>
                        <div className="flex flex-wrap !gap-2 !mb-2">
                            {restaurant.cuisine?.map((c, i) => (
                                <span key={i} className="!px-2 !py-1 bg-orange-100 text-orange-700 rounded text-xs">
                                    {c}
                                </span>
                            ))}
                        </div>
                        <div className="grid grid-cols-2 !gap-2 text-sm">
                            <p><span className="text-gray-500">Rating:</span> {restaurant.averageRating?.toFixed(1) || '0'} ({restaurant.totalReviews || 0} reviews)</p>
                            <p><span className="text-gray-500">Delivery Fee:</span> Rs. {restaurant.deliveryFee || 50}</p>
                            <p><span className="text-gray-500">Min Order:</span> Rs. {restaurant.minimumOrder || 200}</p>
                            <p><span className="text-gray-500">Delivery Time:</span> {restaurant.deliveryTime || '30-45 min'}</p>
                        </div>
                    </div>

                    {/* Location */}
                    {restaurant.location?.coordinates && (
                        <div className="!border-b !pb-4">
                            <h3 className="font-semibold !mb-2 text-gray-700">Location</h3>
                            <p className="text-sm">
                                <span className="text-gray-500">Coordinates:</span>{' '}
                                {restaurant.location.coordinates[1]?.toFixed(4)}, {restaurant.location.coordinates[0]?.toFixed(4)}
                            </p>
                            <a 
                                href={`https://www.google.com/maps?q=${restaurant.location.coordinates[1]},${restaurant.location.coordinates[0]}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-blue-600 text-sm hover:underline"
                            >
                                View on Google Maps
                            </a>
                        </div>
                    )}

                    {/* Documents */}
                    <div>
                        <h3 className="font-semibold !mb-2 text-gray-700">Documents</h3>
                        <div className="grid grid-cols-2 !gap-2">
                            {restaurant.documents?.registrationCertificate && (
                                <a 
                                    href={restaurant.documents.registrationCertificate} 
                                    target="_blank" 
                                    rel="noopener noreferrer"
                                    className="flex items-center !gap-2 !p-2 !border rounded hover:bg-gray-50 text-blue-600 text-sm"
                                >
                                    <FiMapPin /> Business License
                                </a>
                            )}
                            {restaurant.documents?.ownerIdFront && (
                                <a 
                                    href={restaurant.documents.ownerIdFront} 
                                    target="_blank" 
                                    rel="noopener noreferrer"
                                    className="flex items-center !gap-2 !p-2 !border rounded hover:bg-gray-50 text-blue-600 text-sm"
                                >
                                    <FiMapPin /> CNIC Front
                                </a>
                            )}
                            {restaurant.documents?.ownerIdBack && (
                                <a 
                                    href={restaurant.documents.ownerIdBack} 
                                    target="_blank" 
                                    rel="noopener noreferrer"
                                    className="flex items-center !gap-2 !p-2 !border rounded hover:bg-gray-50 text-blue-600 text-sm"
                                >
                                    <FiMapPin /> CNIC Back
                                </a>
                            )}
                        </div>
                        {!restaurant.documents?.registrationCertificate && 
                         !restaurant.documents?.ownerIdFront && (
                            <p className="text-gray-500 text-sm">No documents available</p>
                        )}
                    </div>
                </div>

                <div className="!mt-6 flex justify-between">
                    <button
                        onClick={onDelete}
                        className="flex items-center !gap-2 !px-4 !py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition"
                    >
                        <FiTrash2 /> Delete Restaurant
                    </button>
                    <button
                        onClick={onClose}
                        className="!px-4 !py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300"
                    >
                        Close
                    </button>
                </div>
            </div>
        </div>
    );
};

// Delete Confirmation Modal
const DeleteConfirmModal = ({ restaurant, onConfirm, onCancel, isLoading }) => {
    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[60] !p-4">
            <div className="bg-white rounded-xl !p-6 max-w-md w-full shadow-2xl">
                <div className="flex items-center !gap-3 !mb-4">
                    <div className="!w-12 !h-12 bg-red-100 rounded-full flex items-center justify-center">
                        <FiAlertTriangle className="text-red-600" size={24} />
                    </div>
                    <div>
                        <h3 className="text-lg font-bold text-gray-900">Delete Restaurant</h3>
                        <p className="text-sm text-gray-500">This action cannot be undone</p>
                    </div>
                </div>

                <p className="text-gray-600 !mb-4">
                    Are you sure you want to permanently delete <strong className="text-gray-900">{restaurant?.name}</strong>? 
                    All associated data including menu items, orders, and reviews will be removed.
                </p>

                <div className="flex !gap-3">
                    <button
                        onClick={onCancel}
                        disabled={isLoading}
                        className="flex-1 !px-4 !py-2 !border !border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={onConfirm}
                        disabled={isLoading}
                        className="flex-1 !px-4 !py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 flex items-center justify-center !gap-2"
                    >
                        {isLoading ? (
                            <>
                                <div className="!w-4 !h-4 !border-2 !border-white !border-t-transparent rounded-full animate-spin" />
                                Deleting...
                            </>
                        ) : (
                            <>
                                <FiTrash2 size={16} />
                                Delete
                            </>
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default VerifiedRestaurants;
