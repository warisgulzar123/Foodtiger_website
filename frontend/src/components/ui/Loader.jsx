import { motion } from 'framer-motion';

const Loader = ({ fullScreen = false, size = 'md' }) => {
    const sizes = {
        sm: 'w-6 h-6',
        md: 'w-10 h-10',
        lg: 'w-16 h-16',
    };

    const spinner = (
        <div className="flex flex-col items-center gap-4">
            <motion.div
                className={`${sizes[size]} rounded-full border-3 border-gray-200 border-t-primary`}
                animate={{ rotate: 360 }}
                transition={{ duration: 0.8, repeat: Infinity, ease: 'linear' }}
            />
            {size !== 'sm' && (
                <motion.p
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="text-gray-500 text-sm font-medium"
                >
                    Loading...
                </motion.p>
            )}
        </div>
    );

    if (fullScreen) {
        return (
            <div className="fixed inset-0 bg-white/80 backdrop-blur-sm flex items-center justify-center z-50">
                {spinner}
            </div>
        );
    }

    return <div className="flex items-center justify-center py-12">{spinner}</div>;
};

export default Loader;
