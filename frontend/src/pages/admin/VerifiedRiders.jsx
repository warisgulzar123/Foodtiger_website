import React, { useState, useEffect } from 'react';
import { useGetVerifiedRidersQuery, useDeleteRiderMutation } from '../../api/adminApi';
import { FiSearch, FiDownload, FiEye, FiX, FiFileText, FiPhone, FiTruck, FiHash, FiTrash2, FiCheckCircle, FiCalendar } from 'react-icons/fi';
import Loader from '../../components/ui/Loader';
import toast from 'react-hot-toast';

const VerifiedRiders = () => {
    const [page, setPage] = useState(1);
    const [search, setSearch] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [selectedRider, setSelectedRider] = useState(null);
    const [showDeleteModal, setShowDeleteModal] = useState(false);
    const [riderToDelete, setRiderToDelete] = useState(null);

    // Debounce search
    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(search);
            setPage(1);
        }, 500);
        return () => clearTimeout(timer);
    }, [search]);

    const { data, isLoading, isFetching } = useGetVerifiedRidersQuery({
        page,
        limit: 20,
        search: debouncedSearch
    });

    const [deleteRider, { isLoading: isDeleting }] = useDeleteRiderMutation();

    const handleExport = () => {
        if (!data?.data?.length) return;
        
        const headers = 'Name,Email,Phone,Vehicle Type,Registration,Verified Date\n';
        const csvContent = data.data.map(rider => 
            `${rider.name},${rider.email},${rider.phone},${rider.vehicleInfo?.type || 'N/A'},${rider.vehicleInfo?.registrationNumber || 'N/A'},${rider.verifiedAt ? new Date(rider.verifiedAt).toLocaleDateString() : 'N/A'}`
        ).join('\n');
        
        const blob = new Blob([headers + csvContent], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `verified-riders-${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        window.URL.revokeObjectURL(url);
    };

    const formatDate = (date) => {
        if (!date) return 'N/A';
        return new Date(date).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
    };

    const handleDelete = async () => {
        if (!riderToDelete) return;
        
        const riderId = riderToDelete?.id || riderToDelete?._id;
        
        try {
            await deleteRider(riderId).unwrap();
            toast.success('Rider deleted successfully');
            setShowDeleteModal(false);
            setRiderToDelete(null);
        } catch (err) {
            toast.error(err?.data?.error || 'Failed to delete rider');
        }
    };

    if (isLoading) return <Loader />;

    return (
        <div className="!p-6">
            {/* Header */}
            <div className="flex justify-between items-center !mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Verified Riders</h1>
                    <p className="text-gray-500 mt-1">
                        Total verified riders: {data?.pagination?.total || 0}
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
                        placeholder="Search by name, email or phone..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="w-full !pl-10 !pr-10 !py-2.5 !border !border-gray-200 rounded-lg focus:border-blue-500 focus:ring-1 focus:ring-blue-500 placeholder:text-gray-400"
                    />
                    {search && (
                        <button 
                            onClick={() => setSearch('')}
                            className="absolute !right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                        >
                            <FiX size={14} />
                        </button>
                    )}
                </div>
            </div>

            {/* Loading overlay for pagination/search */}
            {isFetching && !isLoading && (
                <div className="text-center py-4 text-gray-500">Loading...</div>
            )}

            {/* Riders Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 !gap-6">
                {data?.data?.map((rider) => (
                    <div
                        key={rider.id || rider._id}
                        className="bg-white rounded-2xl shadow-md border overflow-hidden flex flex-col hover:shadow-xl transition-all duration-300 border-l-4 border-l-green-400 border-gray-200"
                    >
                        {/* Header with Avatar */}
                        <div className="!p-4 border-b border-gray-100 bg-gradient-to-r from-green-50 to-white">
                            <div className="flex justify-between items-center">
                                <div className="flex items-center gap-3">
                                    <div className="!w-12 !h-12 rounded-full flex items-center justify-center font-bold text-lg shadow-sm bg-green-100 text-green-600">
                                        {rider.name?.charAt(0) || 'R'}
                                    </div>
                                    <div>
                                        <h3 className="font-bold text-gray-900 text-base">{rider.name}</h3>
                                        <p className="text-xs text-gray-400 truncate max-w-[180px]">{rider.email}</p>
                                    </div>
                                </div>
                                <span className="px-2.5 py-1 bg-green-100 text-green-700 rounded-full text-xs font-semibold flex items-center gap-1">
                                    <FiCheckCircle size={12} /> Verified
                                </span>
                            </div>
                        </div>

                        {/* Content */}
                        <div className="!p-4 flex-1 space-y-3">
                            {/* Contact Info with Icons */}
                            <div className="flex items-center gap-2 text-sm">
                                <FiPhone className="text-gray-400 flex-shrink-0" size={14} />
                                <span className="text-gray-600">{rider.phone || 'N/A'}</span>
                            </div>
                            
                            {/* Vehicle Info with Icons */}
                            <div className="bg-gray-50 rounded-xl !p-3 border border-gray-100 space-y-2">
                                <div className="flex items-center !gap-2">
                                    <FiTruck className="text-primary flex-shrink-0" size={14} />
                                    <span className="text-xs text-gray-500">Vehicle:</span>
                                    <span className="text-sm font-semibold text-gray-900">{rider.vehicleInfo?.type || 'N/A'}</span>
                                </div>
                                <div className="flex items-center !gap-2">
                                    <FiHash className="text-primary flex-shrink-0" size={14} />
                                    <span className="text-xs text-gray-500">Plate:</span>
                                    <span className="text-sm font-bold text-gray-900 font-mono tracking-wide">{rider.vehicleInfo?.registrationNumber || 'N/A'}</span>
                                </div>
                            </div>

                            {/* Verified Date */}
                            <div className="flex items-center !gap-2 text-sm text-gray-500">
                                <FiCalendar className="text-green-500 flex-shrink-0" size={14} />
                                <span>Verified: {formatDate(rider.verifiedAt)}</span>
                            </div>
                        </div>

                        {/* Action Buttons */}
                        <div className="!p-4 !pt-0">
                            <button
                                onClick={() => setSelectedRider(rider)}
                                className="w-full flex items-center justify-center gap-1.5 bg-primary text-white py-2.5 rounded-xl font-semibold hover:bg-primary-dark transition-colors text-sm"
                            >
                                <FiEye size={14} /> View Details
                            </button>
                        </div>
                    </div>
                ))}
            </div>

            {/* Empty State */}
            {data?.data?.length === 0 && (
                <div className="text-center !py-12">
                    <p className="text-gray-500">No verified riders found</p>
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

            {/* Rider Details Modal */}
            {selectedRider && (
                <RiderDetailsModal
                    rider={selectedRider}
                    onClose={() => setSelectedRider(null)}
                    formatDate={formatDate}
                />
            )}
        </div>
    );
};

// Rider Details Modal Component
const RiderDetailsModal = ({ rider, onClose, formatDate }) => {
    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg p-6 max-w-2xl w-full max-h-[80vh] overflow-y-auto">
                <div className="flex justify-between items-center mb-4">
                    <h2 className="text-xl font-bold">Rider Details</h2>
                    <button 
                        onClick={onClose} 
                        className="text-gray-500 hover:text-gray-700 p-1"
                    >
                        <FiX size={20} />
                    </button>
                </div>

                <div className="space-y-4">
                    {/* Personal Info */}
                    <div className="border-b pb-4">
                        <h3 className="font-semibold mb-2 text-gray-700">Personal Information</h3>
                        <div className="grid grid-cols-2 gap-2 text-sm">
                            <p><span className="text-gray-500">Name:</span> {rider.name}</p>
                            <p><span className="text-gray-500">Email:</span> {rider.email}</p>
                            <p><span className="text-gray-500">Phone:</span> {rider.phone}</p>
                            <p><span className="text-gray-500">Verified:</span> {formatDate(rider.verifiedAt)}</p>
                        </div>
                    </div>

                    {/* Vehicle Info */}
                    <div className="border-b pb-4">
                        <h3 className="font-semibold mb-2 text-gray-700">Vehicle Information</h3>
                        <div className="grid grid-cols-2 gap-2 text-sm">
                            <p><span className="text-gray-500">Type:</span> {rider.vehicleInfo?.type || 'N/A'}</p>
                            <p><span className="text-gray-500">Model:</span> {rider.vehicleInfo?.model || 'N/A'}</p>
                            <p><span className="text-gray-500">Registration:</span> {rider.vehicleInfo?.registrationNumber || 'N/A'}</p>
                            <p><span className="text-gray-500">Color:</span> {rider.vehicleInfo?.color || 'N/A'}</p>
                        </div>
                    </div>

                    {/* Documents */}
                    <div>
                        <h3 className="font-semibold mb-2 text-gray-700">Documents</h3>
                        <div className="grid grid-cols-2 gap-2">
                            {rider.documents?.licenseImage && (
                                <a 
                                    href={rider.documents.licenseImage} 
                                    target="_blank" 
                                    rel="noopener noreferrer"
                                    className="flex items-center gap-2 p-2 border rounded hover:bg-gray-50 text-blue-600 text-sm"
                                >
                                    <FiFileText /> View License
                                </a>
                            )}
                            {rider.documents?.licenseFront && (
                                <a 
                                    href={rider.documents.licenseFront} 
                                    target="_blank" 
                                    rel="noopener noreferrer"
                                    className="flex items-center gap-2 p-2 border rounded hover:bg-gray-50 text-blue-600 text-sm"
                                >
                                    <FiFileText /> License Front
                                </a>
                            )}
                            {rider.documents?.licenseBack && (
                                <a 
                                    href={rider.documents.licenseBack} 
                                    target="_blank" 
                                    rel="noopener noreferrer"
                                    className="flex items-center gap-2 p-2 border rounded hover:bg-gray-50 text-blue-600 text-sm"
                                >
                                    <FiFileText /> License Back
                                </a>
                            )}
                            {rider.documents?.cnicFront && (
                                <a 
                                    href={rider.documents.cnicFront} 
                                    target="_blank" 
                                    rel="noopener noreferrer"
                                    className="flex items-center gap-2 p-2 border rounded hover:bg-gray-50 text-blue-600 text-sm"
                                >
                                    <FiFileText /> CNIC Front
                                </a>
                            )}
                            {rider.documents?.cnicBack && (
                                <a 
                                    href={rider.documents.cnicBack} 
                                    target="_blank" 
                                    rel="noopener noreferrer"
                                    className="flex items-center gap-2 p-2 border rounded hover:bg-gray-50 text-blue-600 text-sm"
                                >
                                    <FiFileText /> CNIC Back
                                </a>
                            )}
                            {rider.documents?.vehicleImage && (
                                <a 
                                    href={rider.documents.vehicleImage} 
                                    target="_blank" 
                                    rel="noopener noreferrer"
                                    className="flex items-center gap-2 p-2 border rounded hover:bg-gray-50 text-blue-600 text-sm"
                                >
                                    <FiFileText /> Vehicle Photo
                                </a>
                            )}
                            {rider.documents?.vehicleReg && (
                                <a 
                                    href={rider.documents.vehicleReg} 
                                    target="_blank" 
                                    rel="noopener noreferrer"
                                    className="flex items-center gap-2 p-2 border rounded hover:bg-gray-50 text-blue-600 text-sm"
                                >
                                    <FiFileText /> Vehicle Reg
                                </a>
                            )}
                        </div>
                        {!rider.documents?.licenseImage && 
                         !rider.documents?.cnicFront && 
                         !rider.documents?.vehicleImage &&
                         !rider.documents?.vehicleReg && (
                            <p className="text-gray-500 text-sm">No documents available</p>
                        )}
                    </div>
                </div>

                <div className="mt-6 flex justify-end">
                    <button
                        onClick={onClose}
                        className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300"
                    >
                        Close
                    </button>
                </div>
            </div>
        </div>
    );
};

export default VerifiedRiders;
