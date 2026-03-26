import { lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { HelmetProvider } from 'react-helmet-async';
import Loader from './components/ui/Loader';
import ProtectedRoute from './components/ProtectedRoute';
import GlobalErrorBoundary from './components/GlobalErrorBoundary';
import useNetworkStatus from './hooks/useNetworkStatus';
import { FiWifiOff } from 'react-icons/fi';

// Lazy loaded pages
const HomePage = lazy(() => import('./pages/customer/HomePage'));
const LoginPage = lazy(() => import('./pages/auth/LoginPage'));
const RegisterPage = lazy(() => import('./pages/auth/RegisterPage'));
const ForgotPasswordPage = lazy(() => import('./pages/auth/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('./pages/auth/ResetPasswordPage'));

const RestaurantListingPage = lazy(() => import('./pages/customer/RestaurantListingPage'));
const RestaurantMenuPage = lazy(() => import('./pages/customer/RestaurantMenuPage'));
const CustomerDashboard = lazy(() => import('./pages/customer/CustomerDashboard'));
const CheckoutPage = lazy(() => import('./pages/customer/CheckoutPage'));
const OrderTrackingPage = lazy(() => import('./pages/customer/OrderTrackingPage'));


const RestaurantDashboard = lazy(() => import('./pages/restaurant/RestaurantDashboard'));
const RestaurantLayout = lazy(() => import('./components/layout/RestaurantLayout'));
const RestaurantWaitingForApproval = lazy(() => import('./pages/restaurant/WaitingForApproval'));
const RestaurantRouteGuard = lazy(() => import('./components/RestaurantRouteGuard'));
const OrderManagement = lazy(() => import('./pages/restaurant/OrderManagement'));
const MenuManagement = lazy(() => import('./pages/restaurant/MenuManagement'));
const Analytics = lazy(() => import('./pages/restaurant/Analytics'));
const SignupWizard = lazy(() => import('./pages/restaurant/SignupWizard'));
const Settings = lazy(() => import('./pages/restaurant/Settings'));

const RiderLayout = lazy(() => import('./components/layout/RiderLayout'));
const RiderDashboard = lazy(() => import('./pages/rider/RiderDashboard'));
const AvailableOrders = lazy(() => import('./pages/rider/AvailableOrders'));
const ActiveDelivery = lazy(() => import('./pages/rider/ActiveDelivery'));
const Earnings = lazy(() => import('./pages/rider/Earnings'));
const RiderProfile = lazy(() => import('./pages/rider/RiderProfile'));
const RiderLoginPage = lazy(() => import('./pages/rider/RiderLoginPage'));
const RiderChatPage = lazy(() => import('./pages/rider/RiderChatPage'));
const RiderRegister = lazy(() => import('./pages/rider/RiderRegister'));
const CompleteProfile = lazy(() => import('./pages/rider/CompleteProfile'));
const WaitingForApproval = lazy(() => import('./pages/rider/WaitingForApproval'));
const RiderStatusPage = lazy(() => import('./pages/rider/RiderStatusPage'));
const RiderStep1Basic = lazy(() => import('./pages/rider/RiderStep1Basic'));
const RiderStep2Documents = lazy(() => import('./pages/rider/RiderStep2Documents'));
const RiderStep3Vehicle = lazy(() => import('./pages/rider/RiderStep3Vehicle'));
const RiderStep4Payment = lazy(() => import('./pages/rider/RiderStep4Payment'));
const RegistrationComplete = lazy(() => import('./pages/rider/RegistrationComplete'));

const CustomerChatPage = lazy(() => import('./pages/customer/CustomerChatPage'));

// Admin pages
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const AdminLayout = lazy(() => import('./components/layout/AdminLayout'));
const UserManagement = lazy(() => import('./pages/admin/UserManagement'));
const RestaurantApprovals = lazy(() => import('./pages/admin/RestaurantApprovals'));
const RiderVerifications = lazy(() => import('./pages/admin/RiderVerifications'));
const VerifiedRiders = lazy(() => import('./pages/admin/VerifiedRiders'));
const VerifiedRestaurants = lazy(() => import('./pages/admin/VerifiedRestaurants'));
const OrderAdmin = lazy(() => import('./pages/admin/OrderAdmin'));
const FinanceAdmin = lazy(() => import('./pages/admin/FinanceAdmin'));
const ContentManager = lazy(() => import('./pages/admin/ContentManager'));

function App() {
  const isOnline = useNetworkStatus();

  return (
    <GlobalErrorBoundary>
      <HelmetProvider>
        <Router>
          <Toaster
            position="top-right"
            toastOptions={{
              duration: 4000,
              style: {
                borderRadius: '12px',
                background: '#1A1A2E',
                color: '#fff',
                fontSize: '14px',
                padding: '12px 16px',
              },
              success: {
                iconTheme: {
                  primary: '#22C55E',
                  secondary: '#fff',
                },
              },
              error: {
                iconTheme: {
                  primary: '#EF4444',
                  secondary: '#fff',
                },
              },
            }}
          />

          {!isOnline && (
            <div className="fixed top-0 left-0 right-0 z-[100] bg-red-500 text-white px-4 py-2 text-center text-sm font-bold flex items-center justify-center gap-2">
              <FiWifiOff size={16} />
              You are currently offline. Check your network connection.
            </div>
          )}

          <Suspense fallback={<Loader fullScreen />}>
            <Routes>
              {/* Public Routes */}
              <Route path="/" element={<HomePage />} />
              <Route path="/restaurants" element={<RestaurantListingPage />} />
              <Route path="/restaurant/:id" element={<RestaurantMenuPage />} />

              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password/:resettoken" element={<ResetPasswordPage />} />

              {/* Customer Protected Routes */}
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute roles={['customer']}>
                    <CustomerDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/checkout"
                element={
                  <ProtectedRoute roles={['customer']}>
                    <CheckoutPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/order-tracking/:orderId"
                element={
                  <ProtectedRoute roles={['customer']}>
                    <OrderTrackingPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/chat/:orderId"
                element={
                  <ProtectedRoute roles={['customer']}>
                    <CustomerChatPage />
                  </ProtectedRoute>
                }
              />
              <Route path="/cart" element={<Navigate to="/checkout" replace />} />

              {/* Restaurant Protected Routes */}
              {/* Waiting for approval - accessible for pending restaurants */}
              <Route
                path="/restaurant/waiting-for-approval"
                element={
                  <ProtectedRoute roles={['restaurant']} allowPending>
                    <RestaurantWaitingForApproval />
                  </ProtectedRoute>
                }
              />
              
              {/* Restaurant dashboard routes - require approval */}
              <Route
                path="/restaurant"
                element={
                  <RestaurantRouteGuard>
                    <RestaurantLayout />
                  </RestaurantRouteGuard>
                }
              >
                <Route path="dashboard" element={<RestaurantDashboard />} />
                <Route path="orders" element={<OrderManagement />} />
                <Route path="menu" element={<MenuManagement />} />
                <Route path="analytics" element={<Analytics />} />
                <Route path="settings" element={<Settings />} />
                {/* placeholder for later features like reviews */}
                <Route path="reviews" element={<div className="p-8">Reviews module coming soon...</div>} />
              </Route>
              <Route path="/restaurant/signup" element={<ProtectedRoute roles={['restaurant', 'admin']}><SignupWizard /></ProtectedRoute>} />

              {/* Rider Public Routes */}
              <Route path="/rider/login" element={<RiderLoginPage />} />
              <Route path="/rider/register" element={<RiderRegister />} />

              {/* Rider 4-Step Registration Wizard - Protected but allows pending status */}
              <Route
                path="/rider/step1-basic"
                element={
                  <ProtectedRoute roles={['rider']} allowPending>
                    <RiderStep1Basic />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/rider/step2-documents"
                element={
                  <ProtectedRoute roles={['rider']} allowPending>
                    <RiderStep2Documents />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/rider/step3-vehicle"
                element={
                  <ProtectedRoute roles={['rider']} allowPending>
                    <RiderStep3Vehicle />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/rider/step4-payment"
                element={
                  <ProtectedRoute roles={['rider']} allowPending>
                    <RiderStep4Payment />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/rider/registration-complete"
                element={
                  <ProtectedRoute roles={['rider']} allowPending>
                    <RegistrationComplete />
                  </ProtectedRoute>
                }
              />

              {/* Legacy Rider Registration Flow - Protected but allows pending status */}
              <Route
                path="/rider/complete-profile"
                element={
                  <ProtectedRoute roles={['rider']} allowPending>
                    <CompleteProfile />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/rider/waiting-for-approval"
                element={
                  <ProtectedRoute roles={['rider']} allowPending>
                    <WaitingForApproval />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/rider/rejected"
                element={
                  <ProtectedRoute roles={['rider']} allowPending>
                    <RiderStatusPage type="rejected" />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/rider/suspended"
                element={
                  <ProtectedRoute roles={['rider']} allowPending>
                    <RiderStatusPage type="suspended" />
                  </ProtectedRoute>
                }
              />

              {/* Rider Protected Routes - Only active riders */}
              <Route
                path="/rider"
                element={
                  <ProtectedRoute roles={['rider']} requireActive>
                    <RiderLayout />
                  </ProtectedRoute>
                }
              >
                <Route path="dashboard" element={<RiderDashboard />} />
                <Route path="orders" element={<AvailableOrders />} />
                <Route path="delivery/:id" element={<ActiveDelivery />} />
                <Route path="chat/:orderId" element={<RiderChatPage />} />
                <Route path="earnings" element={<Earnings />} />
                <Route path="profile" element={<RiderProfile />} />
              </Route>

              {/* Admin Protected Routes */}
              <Route
                path="/admin"
                element={
                  <ProtectedRoute roles={['admin', 'super_admin']}>
                    <AdminLayout />
                  </ProtectedRoute>
                }
              >
                <Route path="dashboard" element={<AdminDashboard />} />
                <Route path="users" element={<UserManagement />} />
                <Route path="restaurants" element={<RestaurantApprovals />} />
                <Route path="restaurants/verified" element={<VerifiedRestaurants />} />
                <Route path="riders" element={<RiderVerifications />} />
                <Route path="riders/verified" element={<VerifiedRiders />} />
                <Route path="orders" element={<OrderAdmin />} />
                <Route path="finance" element={<FinanceAdmin />} />
                <Route path="content" element={<ContentManager />} />
              </Route>
            </Routes>
          </Suspense>
        </Router>
      </HelmetProvider>
    </GlobalErrorBoundary>
  );
}

export default App;
