import { Link } from 'react-router-dom';
import { FiFacebook, FiTwitter, FiInstagram, FiYoutube, FiMail, FiPhone, FiMapPin } from 'react-icons/fi';

const Footer = () => {
    return (
        <footer className="bg-[#1F2937] !pt-12 !pb-8">
            <div className="max-w-[1280px] !mx-auto !px-6">
                {/* Main Footer Content - 4 Columns */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 !gap-8 lg:!gap-12 !mb-12">
                    
                    {/* Column 1: Brand */}
                    <div className="flex flex-col">
                        <h2 className="text-3xl font-bold text-white !mb-4 font-display tracking-tight">
                            FoodTiger
                        </h2>
                        <p className="text-gray-400 text-sm leading-relaxed !mb-6 max-w-xs">
                            Pakistan's favorite food delivery service. We bring the best restaurants right to your doorstep, fast and fresh.
                        </p>
                        {/* Social Icons */}
                        <div className="flex !gap-3">
                            {[
                                { icon: FiFacebook, href: '#' },
                                { icon: FiTwitter, href: '#' },
                                { icon: FiInstagram, href: '#' },
                                { icon: FiYoutube, href: '#' },
                            ].map((social, i) => (
                                <a
                                    key={i}
                                    href={social.href}
                                    className="!w-10 !h-10 rounded-lg bg-gray-800 text-gray-400 hover:bg-[#FF2B85] hover:text-white flex items-center justify-center transition-all duration-300"
                                >
                                    <social.icon size={18} />
                                </a>
                            ))}
                        </div>
                    </div>

                    {/* Column 2: Explore */}
                    <div>
                        <h4 className="text-white text-sm font-bold uppercase tracking-wider !mb-6 font-display">
                            Explore
                        </h4>
                        <ul className="!space-y-3">
                            {[
                                { to: '/', label: 'Home' },
                                { to: '/restaurants', label: 'All Restaurants' },
                                { to: '/about', label: 'Our Story' },
                                { to: '/contact', label: 'Help Center' },
                            ].map((link) => (
                                <li key={link.to}>
                                    <Link 
                                        to={link.to} 
                                        className="text-gray-400 hover:text-[#FF2B85] text-sm font-medium transition-colors no-underline"
                                    >
                                        {link.label}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </div>

                    {/* Column 3: Partner with us */}
                    <div>
                        <h4 className="text-white text-sm font-bold uppercase tracking-wider !mb-6 font-display">
                            Partner with us
                        </h4>
                        <ul className="!space-y-3">
                            {[
                                { to: '/register?role=restaurant', label: 'Join as a Restaurant' },
                                { to: '/register?role=rider', label: 'Ride with FoodTiger' },
                                { to: '/business', label: 'FoodTiger for Business' },
                                { to: '/careers', label: 'Join our Team' },
                            ].map((link) => (
                                <li key={link.to}>
                                    <Link 
                                        to={link.to} 
                                        className="text-gray-400 hover:text-[#FF2B85] text-sm font-medium transition-colors no-underline"
                                    >
                                        {link.label}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </div>

                    {/* Column 4: Headquarters */}
                    <div>
                        <h4 className="text-white text-sm font-bold uppercase tracking-wider !mb-6 font-display">
                            Headquarters
                        </h4>
                        <ul className="!space-y-4">
                            <li className="flex items-start !gap-3">
                                <FiMapPin size={18} className="text-[#FF2B85] flex-shrink-0 !mt-0.5" />
                                <span className="text-gray-400 text-sm">Centaurus Mall, F-8, Islamabad, Pakistan</span>
                            </li>
                            <li className="flex items-center !gap-3">
                                <FiMail size={18} className="text-[#FF2B85] flex-shrink-0" />
                                <a href="mailto:hello@FoodTiger.pk" className="text-gray-400 hover:text-[#FF2B85] text-sm transition-colors no-underline">
                                    hello@FoodTiger.pk
                                </a>
                            </li>
                            <li className="flex items-center !gap-3">
                                <FiPhone size={18} className="text-[#FF2B85] flex-shrink-0" />
                                <a href="tel:+9251111222333" className="text-gray-400 hover:text-[#FF2B85] text-sm transition-colors no-underline">
                                    +92 (51) 111-222-333
                                </a>
                            </li>
                        </ul>
                    </div>
                </div>

                {/* Bottom Bar */}
                <div className="!border-t !border-gray-700 !pt-8 flex flex-col sm:flex-row justify-between items-center !gap-4">
                    {/* Copyright */}
                    <div className="flex items-center !gap-2">
                        <span className="text-xl">🇵🇰</span>
                        <p className="text-gray-500 text-xs font-medium">
                            © {new Date().getFullYear()} FoodTiger Pakistan. All rights reserved.
                        </p>
                    </div>
                    
                    {/* Legal Links */}
                    <div className="flex items-center !gap-6">
                        <Link 
                            to="/privacy" 
                            className="text-gray-500 hover:text-[#FF2B85] text-xs font-medium transition-colors no-underline"
                        >
                            Privacy Policy
                        </Link>
                        <Link 
                            to="/terms" 
                            className="text-gray-500 hover:text-[#FF2B85] text-xs font-medium transition-colors no-underline"
                        >
                            Terms of Service
                        </Link>
                    </div>
                </div>
            </div>
        </footer>
    );
};

export default Footer;
