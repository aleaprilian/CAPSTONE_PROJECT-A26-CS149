import { Outlet, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import PublicNavbar from '../components/public/PublicNavbar.jsx';
import PublicFooter from '../components/public/PublicFooter.jsx';
import ChatWidget from '../components/public/ChatWidget.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function PublicLayout() {
  const { pathname } = useLocation();
  const { selesaiKeluar } = useAuth();

  useEffect(() => {
    selesaiKeluar();
  }, [selesaiKeluar]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <PublicNavbar />
      <main>
        <Outlet />
      </main>
      <PublicFooter />
      <ChatWidget />
    </div>
  );
}