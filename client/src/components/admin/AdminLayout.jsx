import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import adminApi from '../../utils/adminApi';
import BrandLogo from '../layout/BrandLogo';

const NAV = [
  {
    group: 'Content',
    items: [
      { label: 'Overview',      path: '/admin',              icon: 'grid_view',            exact: true },
      { label: 'Home Page',     path: '/admin/home',          icon: 'home' },
      { label: 'Pages & Navigation', path: '/admin/pages',    icon: 'web' },
      { label: 'Company Info',  path: '/admin/company',       icon: 'apartment' },
      { label: 'Services',      path: '/admin/services',      icon: 'home_repair_service' },
      { label: 'Projects',      path: '/admin/projects',      icon: 'architecture' },
      { label: 'Gallery',       path: '/admin/gallery',       icon: 'photo_library' },
      { label: 'Media Library', path: '/admin/media',         icon: 'perm_media' },
      { label: 'Team',          path: '/admin/team',          icon: 'people' },
      { label: 'Testimonials',  path: '/admin/testimonials',  icon: 'format_quote' },
    ],
  },
  {
    group: 'Publishing',
    items: [
      { label: 'Blog / Insights', path: '/admin/blog',       icon: 'article' },
      { label: 'Newsletter',      path: '/admin/newsletter',  icon: 'mail' },
      { label: 'Podcast',         path: '/admin/podcast',     icon: 'podcasts' },
    ],
  },
  {
    group: 'Interactions',
    items: [
      { label: 'Enquiries',        path: '/admin/enquiries',     icon: 'inbox' },
      { label: 'Site Inspections', path: '/admin/site-inspections', icon: 'event_available' },
      { label: 'Calculator & Rates',  path: '/admin/dsr',           icon: 'calculate' },
      { label: 'Service Coverage', path: '/admin/service-areas',  icon: 'share_location' },
      { label: 'Careers',          path: '/admin/careers',       icon: 'work' },
      { label: 'Applications',     path: '/admin/applications',  icon: 'badge' },
      { label: 'Researchers',      path: '/admin/researchers',   icon: 'science' },
      { label: 'Marketing Partners', path: '/admin/marketing-partners', icon: 'handshake' },
    ],
  },
  {
    group: 'Vendor & Tender CRM',
    items: [
      { label: 'Vendor Management',   path: '/admin/vendors',              icon: 'local_shipping' },
      { label: 'Tender Management',   path: '/admin/tenders',              icon: 'gavel' },
      { label: 'Vendor Applications', path: '/admin/vendor-applications',  icon: 'request_quote' },
      { label: 'Project Management',  path: '/admin/vendor-projects',      icon: 'engineering' },
      { label: 'Vendor Payments',     path: '/admin/vendor-payments',      icon: 'payments' },
    ],
  },
  {
    group: 'Customer Projects',
    items: [
      { label: 'Customer Management', path: '/admin/customers',            icon: 'person' },
      { label: 'Customer Projects',   path: '/admin/customer-projects',    icon: 'assignment' },
      { label: 'Customer Payments',   path: '/admin/customer-payments',    icon: 'account_balance_wallet' },
      { label: 'Documents',           path: '/admin/documents',            icon: 'folder_shared' },
    ],
  },
  {
    group: 'System',
    items: [
      { label: 'Admin Users',   path: '/admin/users',        icon: 'manage_accounts' },
    ],
  },
];

const AdminLayout = () => {
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const adminUser = (() => {
    try { return JSON.parse(localStorage.getItem('admin_user') || '{}'); }
    catch { return {}; }
  })();
  const displayName = adminUser.name || 'Admin';
  const initials = displayName.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();

  const handleLogout = async () => {
    try {
      await adminApi.post('/auth/logout', {});
    } catch { /* still clear local state */ }
    localStorage.removeItem('admin_authed');
    localStorage.removeItem('admin_token');
    localStorage.removeItem('admin_user');
    navigate('/admin/login');
  };

  return (
    <div className="min-h-screen flex bg-surface-white font-sans text-graphite antialiased overflow-x-clip">

      {/* Mobile Drawer Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-graphite/50 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* ── SIDEBAR ──────────────────────────────────────────── */}
      <aside
        className={`fixed inset-y-0 left-0 w-64 lg:w-60 bg-white border-r border-border-neutral flex flex-col z-50 shadow-sm transition-transform duration-200 lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >

        {/* Logo */}
        <div className="h-14 px-4 flex items-center justify-between gap-2 border-b border-border-neutral shrink-0">
          <BrandLogo variant="compact" />
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1 text-soft-grey hover:text-graphite"
            aria-label="Close sidebar"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-5">
          {NAV.map(section => (
            <div key={section.group}>
              <div className="px-2 mb-1.5 text-[10px] font-bold uppercase tracking-widest text-soft-grey/70 font-display">
                {section.group}
              </div>
              <ul className="space-y-0.5">
                {section.items.map(item => (
                  <li key={item.path}>
                    <NavLink
                      to={item.path}
                      end={item.exact}
                      onClick={() => setSidebarOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center gap-2.5 px-2.5 py-2 rounded-sm text-sm transition-colors ${
                          isActive
                            ? 'bg-brand-blue/8 text-brand-blue font-semibold'
                            : 'text-soft-grey hover:bg-surface-warm hover:text-graphite'
                        }`
                      }
                    >
                      <span className="material-symbols-outlined text-[17px] shrink-0">{item.icon}</span>
                      <span className="truncate">{item.label}</span>
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        {/* User + Logout */}
        <div className="px-3 py-4 border-t border-border-neutral shrink-0 space-y-2">
          <div className="flex items-center gap-2.5 px-2.5 py-2">
            <div className="w-7 h-7 rounded-sm bg-brand-blue text-white flex items-center justify-center text-[11px] font-bold font-display shrink-0">
              {initials}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-graphite truncate">{displayName}</div>
              <div className="text-[10px] text-soft-grey capitalize">{adminUser.role || 'admin'}</div>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-sm text-sm text-soft-grey hover:bg-red-50 hover:text-red-600 transition-colors"
          >
            <span className="material-symbols-outlined text-[17px]">logout</span>
            <span className="text-xs font-bold uppercase tracking-wider font-display">Sign Out</span>
          </button>
        </div>
      </aside>

      {/* ── MAIN ─────────────────────────────────────────────── */}
      <div className="lg:pl-60 flex flex-col w-full min-w-0 min-h-screen">

        {/* Top bar */}
        <header className="sticky top-0 h-14 bg-white border-b border-border-neutral z-30 flex items-center justify-between px-4 sm:px-6 lg:px-8 gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-1.5 -ml-1.5 rounded-sm border border-border-neutral text-graphite hover:bg-surface-warm"
              aria-label="Open navigation menu"
            >
              <span className="material-symbols-outlined text-[20px]">menu</span>
            </button>
            <span className="text-[11px] font-bold uppercase tracking-widest text-soft-grey font-display truncate">
              Admin Console
            </span>
          </div>
          <div className="text-right shrink-0">
            <span className="text-xs sm:text-sm text-graphite font-medium block truncate max-w-[140px] sm:max-w-none">{displayName}</span>
            <span className="text-[11px] text-soft-grey capitalize">{adminUser.role || 'admin'}</span>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 min-w-0">
          <div className="max-w-5xl mx-auto w-full min-w-0">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;
