/**
 * BrandLogo — Consistent Neevevara brand lockups across Navbar, Footer, and Admin.
 *
 * Asset provenance note:
 *   The supplied official `/neevevara-logo.png` (308×233 px) has a vertical stacked layout
 *   whose small wordmark becomes unreadable at compact navbar heights (36–48 px).
 *   For `variant="horizontal"`, we pair `/neevevara-mark.png` (cleanly cropped official
 *   gold house/infinity emblem from the source PNG) with a crisp vector-text wordmark
 *   matching the exact brand colors (Blue #07558F, Red #C62828, Green #075638).
 *   For `variant="stacked"`, the full official `/neevevara-logo.png` is preserved intact.
 */
import { useCompanyInfo } from '../../context/CompanyContextStore'

const BrandLogo = ({ variant = 'horizontal', className = '' }) => {
  const { company } = useCompanyInfo()
  const customLogo = variant === 'stacked' ? (company.logoDark || company.logoLight) : company.logoLight

  if (variant === 'stacked') {
    return (
      <img
        alt={company.name || 'Neevevara Private Limited'}
        src={customLogo || '/neevevara-logo.png'}
        onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = '/neevevara-logo.png' }}
        className={`h-14 sm:h-16 w-auto object-contain select-none ${className}`}
      />
    )
  }

  if (variant === 'compact') {
    return (
      <div className={`inline-flex items-center gap-2.5 min-w-0 ${className}`}>
        <img
          alt="Neevevara"
          src="/neevevara-mark.png"
          className="h-7 w-auto object-contain shrink-0 select-none"
          onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = '/neevevara-logo.png' }}
        />
        <span className="font-display text-sm font-extrabold tracking-tight uppercase truncate">
          <span className="text-[#07558F]">NEEV</span>
          <span className="text-[#C62828]">E</span>
          <span className="text-[#075638]">VARA</span>
          <span className="text-graphite font-bold ml-1.5">CMS</span>
        </span>
      </div>
    )
  }

  // Default: Horizontal Navbar Lockup (36–40px mobile, 44–46px desktop)
  return (
    <div className={`inline-flex items-center gap-2 sm:gap-3 shrink-0 ${className}`}>
      <img
        alt={`${company.shortName || 'Neevevara'} Emblem`}
        src={company.logoLight || '/neevevara-mark.png'}
        className="h-9 sm:h-11 w-auto object-contain shrink-0 select-none transition-transform duration-200 group-hover:scale-[1.02]"
        onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = '/neevevara-logo.png' }}
      />
      <div className="flex flex-col justify-center leading-none">
        {company.shortName && company.shortName.toUpperCase() !== 'NEEVEVARA' ? (
          <span className="font-display font-extrabold tracking-tight text-[17px] min-[375px]:text-[19px] sm:text-[22px] leading-none text-[#07558F]">
            {company.shortName}
          </span>
        ) : (
          <span className="font-display font-extrabold tracking-tight text-[17px] min-[375px]:text-[19px] sm:text-[22px] leading-none">
            <span className="text-[#07558F]">NEEV</span>
            <span className="text-[#C62828]">E</span>
            <span className="text-[#075638]">VARA</span>
          </span>
        )}
        <span className="font-sans font-semibold text-[#2B3038] text-[7.5px] min-[375px]:text-[8.5px] sm:text-[9.5px] tracking-[0.14em] sm:tracking-[0.2em] uppercase mt-1 leading-none">
          PRIVATE LIMITED
        </span>
      </div>
    </div>
  )
}

export default BrandLogo
