import { useState, useEffect } from 'react';

const useNetworkStatus = () => {
    const [isOnline, setOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);

    const updateNetworkStatus = () => {
        setOnline(navigator.onLine);
    };

    useEffect(() => {
        window.addEventListener('load', updateNetworkStatus);
        window.addEventListener('online', updateNetworkStatus);
        window.addEventListener('offline', updateNetworkStatus);

        return () => {
            window.removeEventListener('load', updateNetworkStatus);
            window.removeEventListener('online', updateNetworkStatus);
            window.removeEventListener('offline', updateNetworkStatus);
        };
    }, [navigator.onLine]);

    return isOnline;
};

export default useNetworkStatus;
