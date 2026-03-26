import { useState } from 'react';
import { useGetPendingRestaurantsQuery, useApproveRestaurantMutation, useRejectRestaurantMutation } from '../../api/adminApi';
import Loader from '../../components/ui/Loader';
import { FiCheckCircle, FiXCircle, FiFileText, FiPercent } from 'react-icons/fi';
import toast from 'react-hot-toast';

const RestaurantApprovals = () => {
    const { data: qData, isLoading, refetch } = useGetPendingRestaurantsQuery();
    const [approveRestaurant, { isLoading: isApproving }] = useApproveRestaurantMutation();
    const [rejectRestaurant, { isLoading: isRejecting }] = useRejectRestaurantMutation();

    const [commissions, setCommissions] = useState({});
    const [rejectionReasons, setRejectionReasons] = useState({});

    const handleApprove = async (id) => {
        try {
            await approveRestaurant(id).unwrap();
            toast.success('Restaurant Approved!');
            refetch();
        } catch (err) {
            toast.error(err?.data?.error || 'Approval failed');
        }
    };

    const handleReject = async (id) => {
        const reason = rejectionReasons[id];
        if (!reason) return toast.error("Please provide a rejection reason");
        if (!window.confirm("Are you sure you want to reject this application?")) return;
        try {
            await rejectRestaurant({ id, reason }).unwrap();
            toast.success('Restaurant application rejected');
            refetch();
        } catch (err) {
            toast.error(err?.data?.error || 'Rejection failed');
        }
    };

    if (isLoading) return <Loader fullScreen={false} />;

    const pending = qData?.data || [];

    return (
        <div className="max-w-7xl !mx-auto !space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Restaurant Partner Approvals</h1>
                <p className="text-gray-500 !mt-1">Review onboarding documentation and assign platform commission rates.</p>
            </div>

            <div className="!space-y-4">
                {pending.length === 0 ? (
                    <div className="bg-white rounded-xl !border !border-dashed !border-gray-300 !p-12 text-center">
                        <FiCheckCircle size={48} className="mx-auto text-gray-300 !mb-4" />
                        <h3 className="text-lg font-bold text-gray-900">All Caught Up!</h3>
                        <p className="text-gray-500 !mt-1">There are no pending restaurant applications in the queue.</p>
                    </div>
                ) : (
                    pending.map((res) => (
                        <div key={res._id} className="bg-white rounded-xl shadow-sm !border !border-orange-200 overflow-hidden flex flex-col md:flex-row">
                            {/* Information Panel */}
                            <div className="!p-6 flex-1 !border-b md:!border-b-0 md:!border-r !border-gray-100 bg-orange-50/10">
                                <div className="flex justify-between items-start !mb-4">
                                    <div>
                                        <h2 className="text-xl font-bold text-gray-900 !mb-1">{res.name}</h2>
                                        <p className="text-sm font-semibold text-gray-600 uppercase tracking-wide">{res.cuisine?.join(', ') || 'General Food'}</p>
                                    </div>
                                    <span className="bg-orange-100 text-orange-700 !px-3 !py-1 rounded-full text-xs font-bold border border-orange-200 uppercase tracking-wider">Review Required</span>
                                </div>

                                <div className="grid grid-cols-2 gap-y-4 !py-4 !border-t !border-b !border-gray-100 !my-4 text-sm">
                                    <div className="min-w-0">
                                        <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">Business Email</p>
                                        <p className="font-medium text-gray-900 !mt-0.5 truncate" title={res.businessEmail || res.email}>{res.businessEmail || res.email}</p>
                                    </div>
                                    <div>
                                        <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">Contact Phone</p>
                                        <p className="font-medium text-gray-900 !mt-0.5">{res.phoneNumber || res.phone}</p>
                                    </div>
                                    <div>
                                        <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">Owner</p>
                                        <p className="font-medium text-gray-900 !mt-0.5">{res.owner?.name || 'N/A'}</p>
                                    </div>
                                    <div className="min-w-0">
                                        <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">Owner Email</p>
                                        <p className="font-medium text-gray-900 !mt-0.5 truncate" title={res.owner?.email || 'N/A'}>{res.owner?.email || 'N/A'}</p>
                                    </div>
                                    <div className="col-span-2">
                                        <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">Address</p>
                                        <p className="font-medium text-gray-900 !mt-0.5 truncate">{res.address}, {res.city}</p>
                                    </div>
                                </div>

                                <div className="flex flex-wrap !gap-3">
                                    <a href={res.documents?.registrationCertificate} target="_blank" rel="noreferrer" className="flex items-center !gap-2 text-[11px] font-bold text-blue-600 bg-blue-50 !px-3 !py-1.5 rounded-lg border border-blue-100 hover:bg-blue-100 transition-colors">
                                        <FiFileText /> Business License
                                    </a>
                                    <a href={res.documents?.ownerIdFront} target="_blank" rel="noreferrer" className="flex items-center !gap-2 text-[11px] font-bold text-purple-600 bg-purple-50 !px-3 !py-1.5 rounded-lg border border-purple-100 hover:bg-purple-100 transition-colors">
                                        <FiFileText /> CNIC (Front)
                                    </a>
                                    <a href={res.documents?.ownerIdBack} target="_blank" rel="noreferrer" className="flex items-center !gap-2 text-[11px] font-bold text-purple-600 bg-purple-50 !px-3 !py-1.5 rounded-lg border border-purple-100 hover:bg-purple-100 transition-colors">
                                        <FiFileText /> CNIC (Back)
                                    </a>
                                    {res.documents?.menuFile && (
                                        <a href={res.documents?.menuFile} target="_blank" rel="noreferrer" className="flex items-center !gap-2 text-[11px] font-bold text-gray-600 bg-gray-50 !px-3 !py-1.5 rounded-lg border border-gray-100 hover:bg-gray-100 transition-colors">
                                            <FiFileText /> Menu File
                                        </a>
                                    )}
                                </div>
                            </div>

                            {/* Action Configuration Panel */}
                            <div className="w-full md:w-80 !p-6 flex flex-col justify-between bg-white">
                                <div>
                                    <div className="!space-y-4">
                                        <div>
                                            <label className="block text-xs font-bold text-gray-700 !mb-2 flex items-center !gap-2">
                                                <FiPercent /> Commission Override (%)
                                            </label>
                                            <input
                                                type="number"
                                                placeholder={res.commission || '25'}
                                                value={commissions[res._id] || ''}
                                                onChange={(e) => setCommissions({ ...commissions, [res._id]: e.target.value })}
                                                className="w-full !px-3 !py-2 text-sm !border !border-gray-300 rounded-lg outline-none"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-bold text-gray-700 !mb-2 flex items-center !gap-2">
                                                Rejection Reason (if any)
                                            </label>
                                            <textarea
                                                placeholder="Reason for rejection..."
                                                value={rejectionReasons[res._id] || ''}
                                                onChange={(e) => setRejectionReasons({ ...rejectionReasons, [res._id]: e.target.value })}
                                                className="w-full !px-3 !py-2 text-sm !border !border-gray-300 rounded-lg outline-none h-20 resize-none"
                                            />
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 !gap-3 !mt-6">
                                        <button
                                            disabled={isRejecting}
                                            onClick={() => handleReject(res._id)}
                                            className="flex justify-center items-center !gap-2 !py-2 rounded-lg text-sm font-bold text-red-600 bg-white border-2 border-red-200 hover:bg-red-50"
                                        >
                                            <FiXCircle /> Reject
                                        </button>
                                        <button
                                            disabled={isApproving}
                                            onClick={() => handleApprove(res._id)}
                                            className="flex justify-center items-center !gap-2 !py-2 rounded-lg text-sm font-bold text-white bg-green-500 hover:bg-green-600 shadow-sm"
                                        >
                                            <FiCheckCircle /> Approve
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    ))
                )}
            </div>
        </div>
    );
};

export default RestaurantApprovals;
