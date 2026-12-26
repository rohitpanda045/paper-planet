import { RouterProvider, useRouter } from './context/RouterContext';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { SettingsProvider } from './context/SettingsContext';
import { Layout } from './components/Layout';
import { HomePage } from './pages/HomePage';
import { CataloguePage } from './pages/CataloguePage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { ProjectDetailPage } from './pages/ProjectDetailPage';
import { AboutPage } from './pages/AboutPage';
import { ContactPage } from './pages/ContactPage';
import { LegalPage } from './pages/LegalPage';
import { AdminPage } from './pages/AdminPage';
import { SellerPage } from './pages/SellerPage';
import { AccountPage } from './pages/AccountPage';
import { CartPage } from './pages/CartPage';

function RouteView() {
  const { pathname, navigate } = useRouter();

  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    return <AdminPage />;
  }

  if (pathname === '/seller' || pathname.startsWith('/seller/')) {
    return <SellerPage />;
  }

  let pageContent;
  if (pathname === '/' || pathname === '') {
    pageContent = <HomePage />;
  } else if (pathname === '/catalogue') {
    pageContent = <CataloguePage />;
  } else if (pathname === '/stationery') {
    pageContent = <CataloguePage forcedSegment="stationery" />;
  } else if (pathname === '/iot-components') {
    pageContent = <CataloguePage forcedSegment="iot" />;
  } else if (pathname === '/hardware') {
    pageContent = <CataloguePage forcedSegment="hardware" />;
  } else if (pathname.startsWith('/products/')) {
    const slug = decodeURIComponent(pathname.slice('/products/'.length));
    pageContent = <ProductDetailPage slug={slug} />;
  } else if (pathname === '/projects') {
    pageContent = <ProjectsPage />;
  } else if (pathname.startsWith('/projects/')) {
    const slug = decodeURIComponent(pathname.slice('/projects/'.length));
    pageContent = <ProjectDetailPage slug={slug} />;
  } else if (pathname === '/cart') {
    pageContent = <CartPage />;
  } else if (pathname === '/account' || pathname === '/login') {
    pageContent = <AccountPage initialMode="login" />;
  } else if (pathname === '/signup') {
    pageContent = <AccountPage initialMode="signup" />;
  } else if (pathname === '/about') {
    pageContent = <AboutPage />;
  } else if (pathname === '/contact') {
    pageContent = <ContactPage />;
  } else if (pathname === '/privacy') {
    pageContent = <LegalPage mode="privacy" />;
  } else if (pathname === '/terms') {
    pageContent = <LegalPage mode="terms" />;
  } else {
    pageContent = (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-20 text-center">
        <h1 className="text-2xl font-bold text-[#142B45]">Page Not Found</h1>
        <p className="text-sm text-[#64748B] mt-2">
          The page you requested does not exist on Plan to Project.
        </p>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="mt-6 px-5 py-2.5 bg-[#2563EB] text-white text-sm font-medium rounded-md hover:bg-[#1D4ED8]"
        >
          Back to Home
        </button>
      </div>
    );
  }

  return <Layout>{pageContent}</Layout>;
}

export default function App() {
  return (
    <RouterProvider>
      <AuthProvider>
        <SettingsProvider>
          <CartProvider>
            <RouteView />
          </CartProvider>
        </SettingsProvider>
      </AuthProvider>
    </RouterProvider>
  );
}
