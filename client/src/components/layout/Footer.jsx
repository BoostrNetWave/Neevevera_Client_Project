import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useFormSubmit } from '../../hooks/useFormSubmit'
import { subscribeNewsletter } from '../../services/newsletter.api'
import BrandLogo from './BrandLogo'
import { useCompanyInfo } from '../../context/CompanyContextStore'

const Footer = () => {
  const { t } = useTranslation('common')
  const { company } = useCompanyInfo()
  const { submit: subscribeFn, status: subStatus } = useFormSubmit(subscribeNewsletter)
  const [email, setEmail] = useState('')
  const [showCredits, setShowCredits] = useState(false)

  useEffect(() => {
    // Professional Developer Console Signature
    console.log(
      `%c🏗️ NEEVEVARA DIGITAL INFRASTRUCTURE\n%cProduct & Architecture: Boostr Netwave Solutions\nLead Engineer: Ayan Azmi\nBuilt for Permanence | IS 456 & IS 800 Standard`,
      'color: #07558F; font-size: 12px; font-weight: 800; font-family: monospace;',
      'color: #6B6B67; font-size: 10px; font-family: monospace;'
    )
  }, [])

  const handleSubscribe = async (e) => {
    e.preventDefault()
    if (email.trim()) {
      await subscribeFn({ email })
      setEmail('')
    }
  }

  return (
    <footer className="w-full bg-surface-warm border-t border-border-neutral text-graphite">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-10 sm:py-14">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-8 pb-10 border-b border-border-neutral">
          {/* Brand Info */}
          <div className="lg:col-span-4 space-y-4">
            <Link className="inline-block" to="/">
              <BrandLogo variant="stacked" />
            </Link>
            <p className="text-xs text-soft-grey leading-relaxed">
              {company.footerDescription || t('footer.tagline')}
            </p>
            <div className="space-y-1 text-xs text-soft-grey">
              <div>
                Email: <a className="text-brand-blue font-semibold hover:underline" href={`mailto:${company.email}`}>{company.email}</a>
                {company.secondaryEmail && (
                  <> • <a className="text-brand-blue font-semibold hover:underline" href={`mailto:${company.secondaryEmail}`}>{company.secondaryEmail}</a></>
                )}
              </div>
              <div>
                Web: <a className="text-brand-blue font-semibold hover:underline" href={company.website}>{company.websiteLabel}</a>
              </div>
              <div className="pt-1.5 leading-relaxed">
                <span className="font-semibold text-graphite uppercase text-[10px] tracking-wider block">{company.hq.title}</span>
                {company.hq.fullAddress}
                <span className="block text-graphite font-medium mt-0.5">Ph: {company.hq.phones.join(', ')}</span>
                <span className="block text-soft-grey mt-0.5">Call Timings: {company.supportHours}</span>
                <a
                  href={company.hq.directionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block text-[11px] font-semibold text-brand-blue hover:underline mt-0.5"
                >
                  Get Directions →
                </a>
              </div>
            </div>
            <div className="pt-2 space-y-1">
              <div className="text-[11px] font-bold text-graphite uppercase tracking-wider">Social Media Channels</div>
              <div className="flex items-center gap-2 text-xs text-soft-grey flex-wrap">
                {[
                  { key: 'linkedin', label: 'LinkedIn', url: company.social?.linkedin },
                  { key: 'facebook', label: 'Facebook', url: company.social?.facebook },
                  { key: 'instagram', label: 'Instagram', url: company.social?.instagram },
                  { key: 'youtube', label: 'YouTube', url: company.social?.youtube },
                  { key: 'twitter', label: 'X / Twitter', url: company.social?.twitter },
                ].map((s) =>
                  s.url ? (
                    <a
                      key={s.key}
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2 py-1 bg-white border border-border-neutral hover:border-brand-blue hover:text-brand-blue rounded text-[11px] transition-colors"
                    >
                      {s.label}
                    </a>
                  ) : (
                    <span key={s.key} className="px-2 py-1 bg-white border border-border-neutral rounded text-[11px]">
                      {s.label}
                    </span>
                  )
                )}
              </div>
            </div>
          </div>

          {/* Navigation Links */}
          <div className="lg:col-span-2 space-y-3">
            <div className="text-xs font-bold text-graphite uppercase border-b border-border-neutral pb-1">
              {t('footer.quickLinks')}
            </div>
            <ul className="space-y-2 text-xs text-soft-grey">
              <li><Link className="hover:text-brand-blue transition-colors" to="/about">{t('nav.about')}</Link></li>
              <li><Link className="hover:text-brand-blue transition-colors" to="/services">{t('nav.services')}</Link></li>
              <li><Link className="hover:text-brand-blue transition-colors" to="/projects">{t('nav.projects')}</Link></li>
              <li><Link className="hover:text-brand-blue transition-colors" to="/services">{t('nav.capabilities')}</Link></li>
              <li><Link className="hover:text-brand-blue transition-colors" to="/gallery">{t('nav.gallery')}</Link></li>
              <li><Link className="hover:text-brand-blue transition-colors" to="/team">{t('nav.team')}</Link></li>
              <li><Link className="hover:text-brand-blue transition-colors" to="/careers">{t('nav.careers')}</Link></li>
              <li><Link className="hover:text-brand-blue transition-colors" to="/vendors">{t('nav.vendors')}</Link></li>
              <li><Link className="hover:text-brand-blue transition-colors" to="/customer">Client Portal (Sign In)</Link></li>
              <li><Link className="hover:text-brand-blue transition-colors" to="/partners">Marketing Partners</Link></li>
              <li><Link className="hover:text-brand-blue transition-colors" to="/insights">{t('nav.insights')}</Link></li>
              <li><Link className="hover:text-brand-blue transition-colors" to="/enquiry">Send an Enquiry</Link></li>
              <li><Link className="hover:text-brand-blue transition-colors" to="/contact">{t('nav.contact')}</Link></li>
            </ul>
            <div className="pt-2 border-t border-border-neutral">
              <span className="text-[10px] font-bold text-graphite uppercase tracking-wider block mb-1">
                Plan Your Project
              </span>
              <Link
                to="/estimate"
                className="text-xs font-bold text-brand-blue hover:text-brand-blue-hover transition-colors flex items-center gap-1"
              >
                <span>{t('nav.estimateProjectCost')} →</span>
              </Link>
              <Link
                to="/book-inspection"
                className="text-xs font-bold text-brand-blue hover:text-brand-blue-hover transition-colors flex items-center gap-1 mt-1.5"
              >
                <span>{t('bookInspection.title')} →</span>
              </Link>
            </div>
          </div>

          {/* Operational Commands */}
          <div className="lg:col-span-3 space-y-3">
            <div className="text-xs font-bold text-graphite uppercase border-b border-border-neutral pb-1">
              {t('footer.regionalHubs')}
            </div>
            <div className="space-y-3 text-xs">
              {company.branches.map((branch) => (
                <div key={branch.id} className="space-y-0.5">
                  <span className={`font-semibold uppercase ${
                    branch.id === 'odisha' ? 'text-brand-blue' : branch.id === 'andaman' ? 'text-brand-green' : 'text-brand-gold'
                  }`}>
                    {branch.footerTitleKey ? t(branch.footerTitleKey) : branch.title || branch.badge}
                  </span>
                  <p className="text-soft-grey leading-tight">{branch.fullAddress}</p>
                  <p className="text-graphite font-medium">
                    {(branch.phones || []).map((p, idx) => (
                      <span key={`${p.value}-${idx}`}>
                        {idx > 0 ? ' | ' : ''}
                        {p.label === 'Mobile' ? 'Mob: ' : 'Ph: '}
                        <a href={p.href} className="hover:text-brand-blue hover:underline">{p.value}</a>
                      </span>
                    ))}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Technical Updates / Subscription */}
          <div className="lg:col-span-3 space-y-3">
            <div className="text-xs font-bold text-graphite uppercase border-b border-border-neutral pb-1">
              {t('footer.newsletterTitle')}
            </div>
            <p className="text-xs text-soft-grey leading-relaxed">
              {t('footer.newsletterDesc')}
            </p>
            {subStatus === 'success' ? (
              <div className="p-2.5 bg-green-50 border border-green-200 text-brand-green text-xs rounded-sm">
                ✓ {t('footer.subscribed')}
              </div>
            ) : (
              <form className="space-y-2" onSubmit={handleSubscribe}>
                <input
                  className="w-full bg-white border border-border-neutral px-3 py-2 text-xs text-graphite rounded-sm focus:outline-none focus:border-brand-blue"
                  placeholder="Enter corporate email..."
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={subStatus === 'loading'}
                />
                <button
                  className="w-full py-2 bg-brand-blue hover:bg-brand-blue-hover disabled:opacity-60 text-white text-xs uppercase font-semibold rounded-sm transition-colors"
                  type="submit"
                  disabled={subStatus === 'loading'}
                >
                  {subStatus === 'loading' ? t('common.loading') : t('footer.subscribe')}
                </button>
              </form>
            )}
          </div>
        </div>

        {/* Bottom Legal bar */}
        <div className="pt-8 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-soft-grey text-center md:text-left">
          <div>{company.copyrightText || `© ${company.name}. ${t('footer.rights')}`}</div>
          <div className="flex items-center justify-center md:justify-end gap-x-3 gap-y-1.5 flex-wrap">
            <span>{t('footer.standards')}</span>
            <span className="text-border-neutral">•</span>
            <button
              type="button"
              onClick={() => setShowCredits(true)}
              className="hover:text-graphite transition-colors text-xs text-soft-grey cursor-pointer"
            >
              Credits
            </button>
            <span className="text-border-neutral">•</span>
            <Link className="hover:text-graphite transition-colors" to="/privacy">Privacy Policy</Link>
            <span className="text-border-neutral">•</span>
            <Link className="hover:text-graphite transition-colors" to="/terms">Terms of Service</Link>
            <span className="text-border-neutral">•</span>
            <Link className="hover:text-graphite transition-colors" to="/refund-policy">Refund Policy</Link>
            <span className="text-border-neutral">•</span>
            <Link className="hover:text-graphite transition-colors" to="/partner-terms">Partner Terms</Link>
          </div>
        </div>
      </div>

      {/* ── Professional Credits Modal (Neevevara Brand Palette) ── */}
      {showCredits && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#111822]/80 backdrop-blur-sm animate-fadeIn"
          onClick={() => setShowCredits(false)}
        >
          <div
            className="bg-[#111822] border border-[#232D3F] rounded-xl max-w-xs sm:max-w-sm w-full p-6 shadow-2xl relative text-white space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header: Logo in Neevevara Blue + Version + Close */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-[#07558F] border border-[#0A6DB7] flex items-center justify-center font-bold text-white shadow-md text-sm font-display">
                  N
                </div>
                <div>
                  <h3 className="font-display font-bold text-sm tracking-tight text-white leading-tight">
                    Neevevara Portal
                  </h3>
                  <span className="text-[11px] font-mono text-[#94A3B8]">v2.4</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowCredits(false)}
                className="text-[#94A3B8] hover:text-white transition-colors p-1 text-sm leading-none"
                aria-label="Close"
              >
                ✕
              </button>
            </div>

            {/* Content Details: Product & Lead Engineer */}
            <div className="space-y-4 pt-1">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#94A3B8] block mb-0.5">
                  PRODUCT &amp; ARCHITECTURE
                </span>
                <p className="text-sm font-semibold text-white tracking-tight">
                  Boostr Netwave Solutions
                </p>
              </div>

              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#94A3B8] block mb-0.5">
                  LEAD ENGINEER
                </span>
                <p className="text-sm font-semibold text-white tracking-tight">
                  Ayan Azmi
                </p>
              </div>
            </div>

            {/* Modal Footer Copyright */}
            <div className="pt-3 border-t border-[#232D3F] text-center">
              <p className="text-[11px] text-[#94A3B8]">
                © Boostr Netwave Solutions
              </p>
            </div>
          </div>
        </div>
      )}
    </footer>
  )
}

export default Footer
