import { useNavigate, useLocation } from 'react-router-dom';
import { FiArrowLeft } from 'react-icons/fi';

function resolveFallbackPath(pathname) {
  if (/^\/services\/[^/]+\/[^/]+/.test(pathname)) {
    const parts = pathname.split('/').filter(Boolean);
    return `/services/${parts[1]}`;
  }
  if (pathname.startsWith('/services/')) return '/services';
  if (pathname.startsWith('/projects/')) return '/projects';
  if (pathname.startsWith('/insights/')) return '/insights';
  if (pathname.startsWith('/careers/') && pathname.endsWith('/apply')) {
    const parts = pathname.split('/').filter(Boolean);
    return `/careers/${parts[1]}`;
  }
  if (pathname.startsWith('/careers/')) return '/careers';
  if (pathname.startsWith('/book-inspection/status')) return '/book-inspection';
  return '/';
}

function resolveBackLabel(pathname) {
  if (/^\/services\/[^/]+\/[^/]+/.test(pathname)) return 'Back to Service';
  if (pathname.startsWith('/services/')) return 'Back to Services';
  if (pathname.startsWith('/projects/')) return 'Back to Projects';
  if (pathname.startsWith('/insights/')) return 'Back to Insights';
  if (pathname.startsWith('/careers/')) return 'Back to Careers';
  if (pathname.startsWith('/book-inspection/status')) return 'Back to Booking';
  return 'Back';
}

const BackButton = ({ fallbackTo, label, className = '' }) => {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  if (pathname === '/') return null;

  const targetFallback = fallbackTo || resolveFallbackPath(pathname);
  const displayLabel = label || resolveBackLabel(pathname);

  const handleBack = () => {
    const idx = typeof window !== 'undefined' ? window.history.state?.idx : 0;
    if (typeof idx === 'number' && idx > 0) {
      navigate(-1);
    } else {
      navigate(targetFallback);
    }
  };

  return (
    <div className={`w-full border-b border-[#E8E5DF] bg-[#FAF9F6] ${className}`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-2.5">
        <button
          type="button"
          onClick={handleBack}
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#07558F] hover:text-[#054373] transition-colors cursor-pointer py-1"
        >
          <FiArrowLeft className="w-4 h-4 shrink-0" />
          <span>{displayLabel}</span>
        </button>
      </div>
    </div>
  );
};

export default BackButton;
