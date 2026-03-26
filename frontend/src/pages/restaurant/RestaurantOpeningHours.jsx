import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
    FiClock, FiPlus, FiTrash2, FiCalendar, FiAlertCircle,
    FiCheck, FiX, FiEdit2, FiSave
} from 'react-icons/fi';
import { useGetSettingsQuery, useUpdateOpeningHoursMutation, 
         useAddSpecialHoursMutation, useRemoveSpecialHoursMutation,
         useGetUpcomingHolidaysQuery } from '../../api/restaurantSettingsApi';
import toast from 'react-hot-toast';
import Loader from '../../components/ui/Loader';

const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

const RestaurantOpeningHours = () => {
    const { data: settings, isLoading } = useGetSettingsQuery();
    const { data: holidays } = useGetUpcomingHolidaysQuery();
    
    const [updateHours] = useUpdateOpeningHoursMutation();
    const [addSpecial] = useAddSpecialHoursMutation();
    const [removeSpecial] = useRemoveSpecialHoursMutation();

    const [editingDay, setEditingDay] = useState(null);
    const [showSpecialModal, setShowSpecialModal] = useState(false);
    const [specialForm, setSpecialForm] = useState({
        date: '',
        isOpen: false,
        slots: [{ open: '09:00', close: '17:00' }],
        reason: ''
    });

    if (isLoading) return <Loader />;

    const openingHours = settings?.data?.openingHours || getDefaultHours();
    const specialHours = settings?.data?.specialHours || [];

    const handleToggleDay = async (day) => {
        const newHours = { ...openingHours };
        newHours[day] = {
            ...newHours[day],
            isOpen: !newHours[day].isOpen
        };

        try {
            await updateHours({ openingHours: newHours }).unwrap();
            toast.success(`${day} ${newHours[day].isOpen ? 'opened' : 'closed'}`);
        } catch (error) {
            toast.error('Failed to update');
        }
    };

    const handleAddSlot = (day) => {
        const newHours = { ...openingHours };
        if (!newHours[day].slots) newHours[day].slots = [];
        newHours[day].slots.push({ open: '09:00', close: '17:00' });
        updateHours({ openingHours: newHours });
    };

    const handleRemoveSlot = (day, index) => {
        const newHours = { ...openingHours };
        newHours[day].slots.splice(index, 1);
        updateHours({ openingHours: newHours });
    };

    const handleSlotChange = (day, index, field, value) => {
        const newHours = { ...openingHours };
        newHours[day].slots[index][field] = value;
    };

    const handleSaveSlots = async (day) => {
        try {
            await updateHours({ openingHours }).unwrap();
            setEditingDay(null);
            toast.success('Hours saved');
        } catch (error) {
            toast.error('Failed to save');
        }
    };

    const handleAddSpecialHours = async () => {
        if (!specialForm.date) {
            toast.error('Please select a date');
            return;
        }

        try {
            await addSpecial(specialForm).unwrap();
            toast.success('Special hours added');
            setShowSpecialModal(false);
            setSpecialForm({
                date: '',
                isOpen: false,
                slots: [{ open: '09:00', close: '17:00' }],
                reason: ''
            });
        } catch (error) {
            toast.error('Failed to add special hours');
        }
    };

    const handleRemoveSpecialHours = async (id) => {
        try {
            await removeSpecial(id).unwrap();
            toast.success('Special hours removed');
        } catch (error) {
            toast.error('Failed to remove');
        }
    };

    const handleAddHolidayAsSpecial = (holiday) => {
        setSpecialForm({
            date: holiday.date.toISOString().split('T')[0],
            isOpen: false,
            slots: [],
            reason: holiday.name
        });
        setShowSpecialModal(true);
    };

    return (
        <div className="!p-6 max-w-4xl !mx-auto">
            <div className="!mb-8">
                <h1 className="text-2xl font-bold text-gray-900">Opening Hours</h1>
                <p className="text-gray-500">Manage your restaurant's operating hours</p>
            </div>

            {/* Weekly Hours */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden mb-8">
                <div className="p-4 border-b border-gray-100 flex items-center justify-between">
                    <h2 className="font-bold text-gray-900">Weekly Schedule</h2>
                    <p className="text-sm text-gray-500">Click on a day to edit hours</p>
                </div>

                <div className="divide-y divide-gray-100">
                    {DAYS.map((day) => (
                        <div key={day} className="!p-4">
                            <div className="flex items-center justify-between !mb-3">
                                <div className="flex items-center gap-3">
                                    <button
                                        onClick={() => handleToggleDay(day)}
                                        className="!w-12 !h-6 rounded-full relative transition-colors ${
                                            openingHours[day]?.isOpen ? 'bg-green-500' : 'bg-gray-200'
                                        }`
                                    >
                                        <div className="absolute !top-1 !w-4 !h-4 bg-white rounded-full shadow transition-transform ${
                                            openingHours[day]?.isOpen ? 'translate-x-7' : 'translate-x-1'
                                        }` />
                                    </button>
                                    <span className="font-medium text-gray-900 capitalize">{day}</span>
                                </div>
                                
                                {openingHours[day]?.isOpen && editingDay === day ? (
                                    <button
                                        onClick={() => handleSaveSlots(day)}
                                        className="flex items-center !gap-1 text-primary font-medium text-sm"
                                    >
                                        <FiSave size={14} /> Save
                                    </button>
                                ) : openingHours[day]?.isOpen ? (
                                    <button
                                        onClick={() => setEditingDay(day)}
                                        className="flex items-center !gap-1 text-gray-500 text-sm hover:text-primary"
                                    >
                                        <FiEdit2 size={14} /> Edit
                                    </button>
                                ) : (
                                    <span className="text-sm text-red-500 font-medium">Closed</span>
                                )}
                            </div>

                            {/* Time Slots */}
                            {openingHours[day]?.isOpen && (
                                <div className="!ml-15 !pl-4 !space-y-2">
                                    {openingHours[day]?.slots?.map((slot, index) => (
                                        <div key={index} className="flex items-center gap-3">
                                            {editingDay === day ? (
                                                <>
                                                    <input
                                                        type="time"
                                                        value={slot.open}
                                                        onChange={(e) => handleSlotChange(day, index, 'open', e.target.value)}
                                                        className="px-3 py-2 border border-gray-200 rounded-lg text-sm"
                                                    />
                                                    <span className="text-gray-400">to</span>
                                                    <input
                                                        type="time"
                                                        value={slot.close}
                                                        onChange={(e) => handleSlotChange(day, index, 'close', e.target.value)}
                                                        className="px-3 py-2 border border-gray-200 rounded-lg text-sm"
                                                    />
                                                    {openingHours[day].slots.length > 1 && (
                                                        <button
                                                            onClick={() => handleRemoveSlot(day, index)}
                                                            className="p-2 text-red-500 hover:bg-red-50 rounded-lg"
                                                        >
                                                            <FiTrash2 size={14} />
                                                        </button>
                                                    )}
                                                </>
                                            ) : (
                                                <div className="flex items-center !gap-2 text-sm text-gray-600">
                                                    <FiClock size={14} className="text-gray-400" />
                                                    <span>{slot.open}</span>
                                                    <span className="text-gray-300">-</span>
                                                    <span>{slot.close}</span>
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                    
                                    {editingDay === day && openingHours[day]?.slots?.length < 3 && (
                                        <button
                                            onClick={() => handleAddSlot(day)}
                                            className="flex items-center !gap-1 text-primary text-sm !mt-2"
                                        >
                                            <FiPlus size={14} /> Add another slot
                                        </button>
                                    )}
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            </div>

            {/* Special Hours */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden mb-8">
                <div className="p-4 border-b border-gray-100 flex items-center justify-between">
                    <h2 className="font-bold text-gray-900">Special Hours</h2>
                    <button
                        onClick={() => setShowSpecialModal(true)}
                        className="flex items-center !gap-1 !px-3 !py-1.5 bg-primary text-white rounded-lg text-sm font-medium"
                    >
                        <FiPlus size={14} /> Add
                    </button>
                </div>

                {specialHours.length > 0 ? (
                    <div className="divide-y divide-gray-100">
                        {specialHours.map((special) => (
                            <div key={special._id} className="!p-4 flex items-center justify-between">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <FiCalendar className="text-gray-400" size={16} />
                                        <span className="font-medium text-gray-900">
                                            {new Date(special.date).toLocaleDateString('en-US', { 
                                                weekday: 'long', 
                                                year: 'numeric', 
                                                month: 'long', 
                                                day: 'numeric' 
                                            })}
                                        </span>
                                    </div>
                                    {special.reason && (
                                        <p className="text-sm text-gray-500 !mt-1">{special.reason}</p>
                                    )}
                                    {special.isOpen && special.slots?.length > 0 && (
                                        <div className="flex items-center !gap-2 !mt-2 text-sm text-gray-600">
                                            <FiClock size={14} />
                                            {special.slots.map((s, i) => (
                                                <span key={i}>{s.open} - {s.close}</span>
                                            ))}
                                        </div>
                                    )}
                                </div>
                                <div className="flex items-center gap-3">
                                    <span className="!px-2 !py-1 rounded-full text-xs font-medium ${
                                        special.isOpen 
                                            ? 'bg-green-100 text-green-700' 
                                            : 'bg-red-100 text-red-700'
                                    }`>
                                        {special.isOpen ? 'Open' : 'Closed'}
                                    </span>
                                    <button
                                        onClick={() => handleRemoveSpecialHours(special._id)}
                                        className="p-2 text-red-500 hover:bg-red-50 rounded-lg"
                                    >
                                        <FiTrash2 size={16} />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="!p-8 text-center text-gray-400">
                        <FiCalendar size={32} className="!mx-auto !mb-2 opacity-50" />
                        <p>No special hours set</p>
                    </div>
                )}
            </div>

            {/* Upcoming Holidays */}
            {holidays?.data?.length > 0 && (
                <div className="bg-yellow-50 !border !border-yellow-200 rounded-2xl !p-4">
                    <div className="flex items-start !gap-3">
                        <FiAlertCircle className="text-yellow-600 !mt-0.5" />
                        <div>
                            <h3 className="font-bold text-yellow-800">Upcoming Holidays</h3>
                            <p className="text-sm text-yellow-700 !mt-1">
                                Consider setting special hours for these dates
                            </p>
                            <div className="!mt-3 flex flex-wrap !gap-2">
                                {holidays.data.map((holiday, i) => (
                                    <button
                                        key={i}
                                        onClick={() => handleAddHolidayAsSpecial(holiday)}
                                        className="!px-3 !py-1.5 bg-white !border !border-yellow-300 rounded-lg text-sm text-yellow-800 hover:bg-yellow-100 transition-colors"
                                    >
                                        {holiday.name} ({new Date(holiday.date).toLocaleDateString()})
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Add Special Hours Modal */}
            <AnimatePresence>
                {showSpecialModal && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 !p-4"
                        onClick={() => setShowSpecialModal(false)}
                    >
                        <motion.div
                            initial={{ scale: 0.95 }}
                            animate={{ scale: 1 }}
                            exit={{ scale: 0.95 }}
                            className="bg-white rounded-2xl max-w-md !w-full !p-6"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <h3 className="text-lg font-bold text-gray-900 !mb-4">Add Special Hours</h3>

                            <div className="!space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Date</label>
                                    <input
                                        type="date"
                                        value={specialForm.date}
                                        onChange={(e) => setSpecialForm(prev => ({ ...prev, date: e.target.value }))}
                                        className="w-full px-4 py-2 border border-gray-200 rounded-lg"
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Reason</label>
                                    <input
                                        type="text"
                                        value={specialForm.reason}
                                        onChange={(e) => setSpecialForm(prev => ({ ...prev, reason: e.target.value }))}
                                        placeholder="e.g., Eid Holiday"
                                        className="w-full px-4 py-2 border border-gray-200 rounded-lg"
                                    />
                                </div>

                                <div className="flex items-center gap-3">
                                    <button
                                        onClick={() => setSpecialForm(prev => ({ ...prev, isOpen: !prev.isOpen }))}
                                        className="!w-12 !h-6 rounded-full relative transition-colors ${
                                            specialForm.isOpen ? 'bg-green-500' : 'bg-gray-200'
                                        }`
                                    >
                                        <div className="absolute !top-1 !w-4 !h-4 bg-white rounded-full shadow transition-transform ${
                                            specialForm.isOpen ? 'translate-x-7' : 'translate-x-1'
                                        }` />
                                    </button>
                                    <span className="text-sm font-medium">
                                        {specialForm.isOpen ? 'Open on this day' : 'Closed on this day'}
                                    </span>
                                </div>

                                {specialForm.isOpen && (
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">Hours</label>
                                        <div className="flex items-center gap-2">
                                            <input
                                                type="time"
                                                value={specialForm.slots[0]?.open || '09:00'}
                                                onChange={(e) => setSpecialForm(prev => ({
                                                    ...prev,
                                                    slots: [{ ...prev.slots[0], open: e.target.value }]
                                                }))}
                                                className="px-3 py-2 border border-gray-200 rounded-lg"
                                            />
                                            <span className="text-gray-400">to</span>
                                            <input
                                                type="time"
                                                value={specialForm.slots[0]?.close || '17:00'}
                                                onChange={(e) => setSpecialForm(prev => ({
                                                    ...prev,
                                                    slots: [{ ...prev.slots[0], close: e.target.value }]
                                                }))}
                                                className="px-3 py-2 border border-gray-200 rounded-lg"
                                            />
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="flex !gap-3 !mt-6">
                                <button
                                    onClick={() => setShowSpecialModal(false)}
                                    className="flex-1 !py-2 !border !border-gray-200 rounded-lg font-medium hover:bg-gray-50"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleAddSpecialHours}
                                    className="flex-1 !py-2 bg-primary text-white rounded-lg font-bold hover:bg-primary-dark"
                                >
                                    Add
                                </button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};

function getDefaultHours() {
    const hours = {};
    DAYS.forEach(day => {
        hours[day] = {
            isOpen: true,
            slots: [{ open: '09:00', close: '23:00' }]
        };
    });
    return hours;
}

export default RestaurantOpeningHours;
