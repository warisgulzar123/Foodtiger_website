const Skeleton = ({ className = '', variant = 'text', count = 1 }) => {
    const variants = {
        text: 'h-4 w-full',
        title: 'h-6 w-3/4',
        avatar: 'h-12 w-12 rounded-full',
        thumbnail: 'h-40 w-full',
        card: 'h-64 w-full',
        button: 'h-10 w-28',
        circle: 'h-10 w-10 rounded-full',
    };

    return (
        <>
            {Array.from({ length: count }).map((_, i) => (
                <div
                    key={i}
                    className={`skeleton ${variants[variant]} ${className}`}
                    style={{ marginBottom: count > 1 ? '8px' : 0 }}
                />
            ))}
        </>
    );
};

// Pre-built skeleton patterns
export const CardSkeleton = () => (
    <div className="bg-white rounded-2xl p-4 space-y-3">
        <Skeleton variant="thumbnail" className="rounded-xl" />
        <Skeleton variant="title" />
        <Skeleton variant="text" className="w-1/2" />
        <div className="flex justify-between items-center pt-2">
            <Skeleton variant="button" />
            <Skeleton variant="circle" />
        </div>
    </div>
);

export const ListItemSkeleton = () => (
    <div className="flex items-center gap-4 py-3">
        <Skeleton variant="avatar" />
        <div className="flex-1 space-y-2">
            <Skeleton variant="title" />
            <Skeleton variant="text" className="w-2/3" />
        </div>
    </div>
);

export const RestaurantCardSkeleton = () => (
    <div className="bg-white rounded-2xl overflow-hidden border border-gray-100 shadow-sm">
        <Skeleton variant="thumbnail" className="h-[160px] w-full rounded-none" />
        <div className="p-5 space-y-4">
            <div className="flex justify-between items-center">
                <Skeleton variant="title" className="w-1/2 h-5" />
                <Skeleton variant="circle" className="h-6 w-10 rounded-lg" />
            </div>
            <Skeleton variant="text" className="w-2/3" />
            <div className="pt-4 border-t border-gray-50 flex justify-between">
                <Skeleton variant="text" className="w-20" />
                <Skeleton variant="text" className="w-24" />
            </div>
        </div>
    </div>
);

export const SkeletonCard = CardSkeleton;
export default Skeleton;
