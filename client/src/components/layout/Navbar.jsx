import { useState, useRef, useEffect } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { SUPPORTED_LANGUAGES, selectLanguage } from '../../i18n'
import BrandLogo from './BrandLogo'
import api from '../../services/api'

const FALLBACK_MAIN_ITEMS = [
  { key: 'home', to: '/', label: 'Home' },
  { key: 'about', to: '/about', label: 'About' },
  { key: 'services', to: '/services', label: 'Services' },
  { key: 'projects', to: '/projects', label: 'Projects' },
  { key: 'contact', to: '/contact', label: 'Contact' },
]

const FALLBACK_MORE_ITEMS = [
  { key: 'book-inspection', to: '/book-inspection', label: 'Book Site Visit', desc: 'Certified civil & soil inspection', icon: 'event_available' },
  { key: 'estimate', to: '/estimate', label: 'Cost Estimator', desc: 'Area & item-wise cost calculator', icon: 'calculate' },
  { key: 'gallery', to: '/gallery', label: 'Gallery', desc: 'On-site imagery & drones', icon: 'camera' },
  { key: 'team', to: '/team', label: 'Team', desc: 'Board & technical staff', icon: 'diversity_3' },
  { key: 'careers', to: '/careers', label: 'Careers', desc: 'Join Odisha & Port Blair units', icon: 'work_history' },
  { key: 'vendors', to: '/vendors', label: 'Vendors', desc: 'Vendor portal & tenders', icon: 'local_shipping' },
  { key: 'customer', to: '/customer', label: 'Client Portal', desc: 'Track your projects & payments', icon: 'assignment' },
  { key: 'partners', to: '/partners', label: 'Marketing Partners', desc: 'Become a referral partner', icon: 'handshake' },
  { key: 'investor-enquiry', to: '/investor-enquiry', label: 'Investor Enquiry', desc: 'Project & partnership enquiries', icon: 'trending_up' },
  { key: 'insights', to: '/insights', label: 'Insights', desc: 'Articles & press releases', icon: 'auto_stories' },
]

const Navbar = () => {
  const { t, i18n } = useTranslation('common')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const [moreOpenMobile, setMoreOpenMobile] = useState(false)
  const [langOpen, setLangOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [dynamicNav, setDynamicNav] = useState(null)
  const navigate = useNavigate()
  const location = useLocation()
  const moreRef = useRef(null)
  const langRef = useRef(null)
  const searchInputRef = useRef(null)

  // Current active language object
  const currentLangCode = i18n.language || 'en'
  const currentLang = SUPPORTED_LANGUAGES.find((l) => l.code === currentLangCode) || SUPPORTED_LANGUAGES[0]

  // Focus search input when opened
  useEffect(() => {
    if (searchOpen && searchInputRef.current) {
      searchInputRef.current.focus()
    }
  }, [searchOpen])

  // Close More & Language dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (moreRef.current && !moreRef.current.contains(e.target)) {
        setMoreOpen(false)
      }
      if (langRef.current && !langRef.current.contains(e.target)) {
        setLangOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const closeAllMenus = () => {
    setMobileMenuOpen(false)
    setMoreOpen(false)
    setLangOpen(false)
    setSearchOpen(false)
  }

  const handleSearch = (e) => {
    e.preventDefault()
    if (searchQuery.trim()) {
      navigate(`/search?q=${encodeURIComponent(searchQuery.trim())}`)
      setSearchOpen(false)
      setSearchQuery('')
    }
  }

  const handleLanguageChange = (code) => {
    selectLanguage(code)
    setLangOpen(false)
  }

  // Load all navigation items dynamically from backend
  useEffect(() => {
    let active = true
    api
      .get('/pages/public/nav')
      .then((res) => {
        if (!active || !res.data?.success || !res.data?.data) return
        setDynamicNav({
          main: Array.isArray(res.data.data.main) ? res.data.data.main : [],
          more: Array.isArray(res.data.data.more) ? res.data.data.more : [],
        })
      })
      .catch(() => {
        // Keep fallback navigation cleanly if endpoint unavailable
      })
    return () => {
      active = false
    }
  }, [location.pathname])

  const mainItems = dynamicNav ? dynamicNav.main : FALLBACK_MAIN_ITEMS
  const allMoreItems = dynamicNav ? dynamicNav.more : FALLBACK_MORE_ITEMS

  const isPathActive = (targetPath) => {
    if (!targetPath || /^https?:\/\//i.test(targetPath)) return false
    if (targetPath === '/') return location.pathname === '/'
    return location.pathname.startsWith(targetPath)
  }

  const isMoreActive = allMoreItems.some((item) => isPathActive(item.to))

  return (
    <header className="sticky top-0 z-50 w-full py-2 sm:py-3 px-2.5 sm:px-6 lg:px-8 bg-surface-warm/85 backdrop-blur-md transition-all">
      <div className="max-w-[1400px] mx-auto min-h-[62px] sm:h-[74px] px-3 sm:px-5 bg-white rounded-2xl shadow-md flex items-center justify-between gap-2 sm:gap-3 xl:gap-3 2xl:gap-5 border border-[#DDDAD1]/70 relative">

        {/* ── Left: Horizontal Brand Logo ── */}
        <div className="flex items-center shrink-0 min-w-0">
          <Link
            aria-label="Neevevara Private Limited"
            className="group flex items-center py-1 focus:outline-none"
            to="/"
          >
            <BrandLogo variant="horizontal" />
          </Link>
        </div>

        {/* ── Center: Floating Pill Navigation Track ── */}
        <nav className="hidden xl:flex items-center bg-[#FAF9F6] p-1 rounded-full border border-[#DDDAD1]/50 gap-0.5 2xl:gap-1 shadow-2xs min-w-0">
          {mainItems.map((navItem) => {
            const active = isPathActive(navItem.to)
            const isExt = /^https?:\/\//i.test(navItem.to || '')
            const itemClasses = `px-2.5 2xl:px-4 py-2 rounded-full text-[12px] 2xl:text-[13px] uppercase tracking-wider transition-all flex items-center gap-1.5 whitespace-nowrap ${
              active
                ? 'text-[#07558F] font-bold bg-[#07558F]/10 shadow-2xs'
                : 'text-[#171717] font-semibold hover:bg-black/5 hover:text-[#07558F]'
            }`
            return isExt ? (
              <a
                key={navItem.key || navItem.to}
                href={navItem.to}
                target="_blank"
                rel="noopener noreferrer"
                className={itemClasses}
              >
                <span>{navItem.label}</span>
              </a>
            ) : (
              <Link
                key={navItem.key || navItem.to}
                to={navItem.to}
                onClick={closeAllMenus}
                className={itemClasses}
              >
                {active && <span className="w-1.5 h-1.5 rounded-full bg-[#B9923B] shrink-0" />}
                <span>{navItem.label}</span>
              </Link>
            )
          })}

          {/* More Dropdown Pill */}
          {allMoreItems.length > 0 && (
            <div className="relative" ref={moreRef}>
              <button
                type="button"
                onClick={() => setMoreOpen((v) => !v)}
                className={`px-4 py-2 rounded-full text-[13px] uppercase tracking-wider transition-all flex items-center gap-1 cursor-pointer ${
                  isMoreActive || moreOpen
                    ? 'text-[#07558F] font-bold bg-[#07558F]/10 shadow-2xs'
                    : 'text-[#171717] font-semibold hover:bg-black/5 hover:text-[#07558F]'
                }`}
                aria-haspopup="true"
                aria-expanded={moreOpen}
              >
                {isMoreActive && <span className="w-1.5 h-1.5 rounded-full bg-[#B9923B] shrink-0" />}
                <span>{t('nav.more')}</span>
                <span
                  className="material-symbols-outlined text-[16px] transition-transform duration-200"
                  style={{ transform: moreOpen ? 'rotate(180deg)' : 'rotate(0deg)' }}
                >
                  expand_more
                </span>
              </button>

              {moreOpen && (
                <div className="absolute top-full left-1/2 -translate-x-1/2 mt-3 w-[min(420px,calc(100vw-2rem))] bg-white p-5 rounded-2xl shadow-xl border border-[#DDDAD1]/70 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                  <div className="flex items-center justify-between pb-3 border-b border-[#DDDAD1]/40 mb-3">
                    <span className="font-bold text-[13px] text-[#111822] tracking-wider uppercase font-mono">
                      {t('nav.directoryOverview')}
                    </span>
                    <span className="w-2 h-2 rounded-full bg-[#B9923B]" />
                  </div>
                  <div className="space-y-1.5 max-h-[65vh] overflow-y-auto">
                    {allMoreItems.map((item) => {
                      const isItemActive = isPathActive(item.to)
                      const isExt = /^https?:\/\//i.test(item.to || '')
                      const content = (
                        <div className="flex items-center justify-between p-2 rounded-xl hover:bg-[#FAF9F6] transition-colors group cursor-pointer">
                          <div className="flex items-center gap-3">
                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${
                              isItemActive ? 'bg-[#07558F] text-white' : 'bg-[#07558F]/10 text-[#07558F]'
                            }`}>
                              <span className="material-symbols-outlined text-[18px]">{item.icon || 'article'}</span>
                            </div>
                            <div className="text-left">
                              <div className="text-[13px] font-semibold text-[#111822] group-hover:text-[#07558F] transition-colors">
                                {item.label}
                              </div>
                              <div className="text-[11px] text-[#747878]">{item.desc}</div>
                            </div>
                          </div>
                          <span className="material-symbols-outlined text-[16px] text-[#DDDAD1] group-hover:text-[#07558F] group-hover:translate-x-1 transition-all">
                            chevron_right
                          </span>
                        </div>
                      )

                      return isExt ? (
                        <a
                          key={item.key || item.to}
                          href={item.to}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={closeAllMenus}
                          className="block"
                        >
                          {content}
                        </a>
                      ) : (
                        <Link
                          key={item.key || item.to}
                          to={item.to}
                          onClick={closeAllMenus}
                          className="block"
                        >
                          {content}
                        </Link>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </nav>

        {/* ── Right: Search + Interactive Lang Dropdown + CTA ── */}
        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          {/* Search Trigger */}
          <button
            aria-label="Search Database"
            onClick={() => setSearchOpen(!searchOpen)}
            className="w-9 h-9 flex items-center justify-center rounded-full bg-[#FAF9F6] text-[#444748] hover:text-[#07558F] hover:bg-[#E6E2D9] transition-all border border-transparent hover:border-[#DDDAD1] cursor-pointer"
            title="Search Database"
            type="button"
          >
            <span className="material-symbols-outlined text-[18px]">
              {searchOpen ? 'close' : 'search'}
            </span>
          </button>

          {/* Interactive Language Selector Dropdown (Desktop) */}
          {SUPPORTED_LANGUAGES.length > 1 && (
            <div className="relative hidden sm:block" ref={langRef}>
            <button
              type="button"
              onClick={() => setLangOpen((v) => !v)}
              className="flex items-center gap-1.5 text-[12px] font-mono text-[#444748] hover:text-[#07558F] cursor-pointer px-3 py-1.5 rounded-full bg-[#FAF9F6] border border-[#DDDAD1]/70 hover:border-[#07558F]/50 select-none transition-all shadow-2xs"
              aria-haspopup="true"
              aria-expanded={langOpen}
              title="Change Language"
            >
              <span className="material-symbols-outlined text-[15px] text-[#07558F]">language</span>
              <span className="font-bold text-[#07558F]">{currentLang.label}</span>
              <span
                className="material-symbols-outlined text-[14px] text-gray-500 transition-transform duration-200"
                style={{ transform: langOpen ? 'rotate(180deg)' : 'rotate(0deg)' }}
              >
                expand_more
              </span>
            </button>

            {langOpen && (
              <div className="absolute right-0 top-full mt-2 w-48 bg-white rounded-2xl shadow-xl border border-[#DDDAD1]/80 py-2 z-50 animate-in fade-in slide-in-from-top-1 duration-150">
                <div className="px-3.5 py-1.5 text-[10px] uppercase font-bold tracking-wider text-gray-400 font-mono border-b border-[#DDDAD1]/40 mb-1">
                  Select Language
                </div>
                {SUPPORTED_LANGUAGES.map((lang) => {
                  const isSelected = currentLangCode === lang.code
                  return (
                    <button
                      key={lang.code}
                      type="button"
                      onClick={() => handleLanguageChange(lang.code)}
                      className={`w-full px-3.5 py-2 text-left flex items-center justify-between text-xs transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#07558F]/10 text-[#07558F] font-bold'
                          : 'hover:bg-[#FAF9F6] text-[#111822]'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] font-bold text-gray-400 uppercase w-5">
                          {lang.label}
                        </span>
                        <span className="font-medium">{lang.nativeName}</span>
                      </div>
                      {isSelected && (
                        <span className="w-1.5 h-1.5 rounded-full bg-[#B9923B] shrink-0" />
                      )}
                    </button>
                  )
                })}
              </div>
            )}
            </div>
          )}

          {/* Primary CTA (Start a Project with circular forward arrow) */}
          <Link
            to="/enquiry"
            className="hidden sm:inline-flex group px-3.5 2xl:px-5 py-2 2xl:py-2.5 bg-[#07558F] text-white rounded-full text-[12px] 2xl:text-[13px] font-semibold uppercase tracking-wider hover:bg-[#054370] transition-all items-center gap-2 shadow-sm shrink-0 whitespace-nowrap"
          >
            <span>{t('nav.startProject')}</span>
            <span className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center group-hover:translate-x-1 transition-transform">
              <span className="material-symbols-outlined text-[13px] text-white">arrow_forward</span>
            </span>
          </Link>

          {/* Mobile Menu Toggle Button */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="xl:hidden w-10 h-10 rounded-full bg-[#FAF9F6] hover:bg-[#E6E2D9] border border-[#DDDAD1]/50 flex items-center justify-center text-[#111822] cursor-pointer transition-colors"
            type="button"
            aria-label="Toggle navigation menu"
          >
            <span className="material-symbols-outlined text-[22px]">
              {mobileMenuOpen ? 'close' : 'menu'}
            </span>
          </button>
        </div>

        {/* ── Search Flyout Bar (When Search Open) ── */}
        {searchOpen && (
          <div className="absolute top-full left-0 right-0 mt-2 p-2.5 sm:p-3 bg-white rounded-2xl shadow-xl border border-[#DDDAD1]/80 z-50 animate-in fade-in slide-in-from-top-1 duration-150">
            <form onSubmit={handleSearch} className="flex items-center gap-2 sm:gap-3">
              <span className="material-symbols-outlined text-[#07558F] text-[20px] ml-1 shrink-0">search</span>
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('nav.searchPlaceholder')}
                className="flex-1 min-w-0 text-xs sm:text-sm px-1 sm:px-2 py-1.5 bg-transparent border-none focus:outline-none text-[#111822] placeholder:text-gray-400 font-medium"
              />
              <button
                type="submit"
                className="px-3 sm:px-4 py-1.5 bg-[#07558F] text-white text-xs font-bold uppercase tracking-wider rounded-full hover:bg-[#054370] transition-colors cursor-pointer shrink-0"
              >
                {t('nav.search')}
              </button>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="text-gray-400 hover:text-gray-600 p-1 cursor-pointer shrink-0"
                aria-label="Close search"
              >
                ✕
              </button>
            </form>
          </div>
        )}

        {/* ── Concept 5: Mobile Drawer ── */}
        {mobileMenuOpen && (
          <div className="xl:hidden absolute top-full left-0 right-0 mt-2 p-3.5 sm:p-4 bg-white rounded-2xl shadow-2xl border border-[#DDDAD1]/80 space-y-2 z-50 text-[13px] max-h-[calc(100dvh-5.5rem)] overflow-y-auto animate-in fade-in slide-in-from-top-2 duration-150">
            {mainItems.map((navItem) => {
              const active = isPathActive(navItem.to)
              const isExt = /^https?:\/\//i.test(navItem.to || '')
              const rowCls = `p-2.5 rounded-xl font-semibold flex items-center justify-between transition-colors ${
                active ? 'bg-[#07558F]/10 text-[#07558F]' : 'hover:bg-neutral-100 text-[#111822]'
              }`
              const inner = (
                <>
                  <div className="flex items-center gap-2">
                    {active && <span className="w-1.5 h-1.5 rounded-full bg-[#B9923B]" />}
                    <span>{navItem.label}</span>
                  </div>
                  <span className="material-symbols-outlined text-[16px] text-gray-400">chevron_right</span>
                </>
              )
              return isExt ? (
                <a
                  key={navItem.key || navItem.to}
                  href={navItem.to}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={closeAllMenus}
                  className={rowCls}
                >
                  {inner}
                </a>
              ) : (
                <Link
                  key={navItem.key || navItem.to}
                  to={navItem.to}
                  onClick={closeAllMenus}
                  className={rowCls}
                >
                  {inner}
                </Link>
              )
            })}

            {/* More Accordion for Mobile */}
            {allMoreItems.length > 0 && (
              <div className="rounded-xl border border-[#DDDAD1]/60 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setMoreOpenMobile(!moreOpenMobile)}
                  className="w-full p-2.5 font-semibold flex items-center justify-between bg-[#FAF9F6] text-[#111822] cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    {isMoreActive && <span className="w-1.5 h-1.5 rounded-full bg-[#B9923B]" />}
                    <span>{t('nav.moreDestinations')}</span>
                  </div>
                  <span
                    className="material-symbols-outlined text-[16px] transition-transform duration-200"
                    style={{ transform: moreOpenMobile ? 'rotate(180deg)' : 'rotate(0deg)' }}
                  >
                    expand_more
                  </span>
                </button>

                {moreOpenMobile && (
                  <div className="p-2 space-y-1 bg-white border-t border-[#DDDAD1]/40">
                    {allMoreItems.map((item) => {
                      const isItemActive = isPathActive(item.to)
                      const isExt = /^https?:\/\//i.test(item.to || '')
                      const inner = (
                        <div className={`p-2 rounded-lg flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-2 ${
                          isItemActive ? 'bg-[#07558F]/10 text-[#07558F]' : 'hover:bg-neutral-50 text-gray-700'
                        }`}>
                          <div className="flex items-center gap-2.5">
                            <span className="material-symbols-outlined text-[16px] text-[#07558F] shrink-0">{item.icon || 'article'}</span>
                            <span className="text-xs font-semibold">{item.label}</span>
                          </div>
                          <span className="text-[10px] text-gray-400 pl-6 sm:pl-0">{item.desc}</span>
                        </div>
                      )

                      return isExt ? (
                        <a
                          key={item.key || item.to}
                          href={item.to}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={closeAllMenus}
                          className="block"
                        >
                          {inner}
                        </a>
                      ) : (
                        <Link
                          key={item.key || item.to}
                          to={item.to}
                          onClick={closeAllMenus}
                          className="block"
                        >
                          {inner}
                        </Link>
                      )
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Mobile Language Switcher Selector */}
            {SUPPORTED_LANGUAGES.length > 1 && (
              <div className="p-2.5 rounded-xl bg-[#FAF9F6] border border-[#DDDAD1]/60">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] uppercase tracking-wider font-mono font-bold text-gray-500 flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[14px] text-[#07558F]">language</span>
                  Language
                </span>
                <span className="text-[10px] text-[#07558F] font-bold font-mono">
                  {currentLang.nativeName}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {SUPPORTED_LANGUAGES.map((lang) => {
                  const isSelected = currentLangCode === lang.code
                  return (
                    <button
                      key={lang.code}
                      type="button"
                      onClick={() => handleLanguageChange(lang.code)}
                      className={`py-1.5 px-1 rounded-lg text-center transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-[#07558F] text-white font-bold shadow-2xs'
                          : 'bg-white border border-[#DDDAD1]/70 text-[#111822] hover:bg-neutral-50'
                      }`}
                    >
                      <div className="text-[10px] font-mono leading-none">{lang.label}</div>
                      <div className="text-[10px] truncate mt-0.5">{lang.nativeName}</div>
                    </button>
                  )
                })}
              </div>
              </div>
            )}

            {/* Utility Row: Direct Search */}
            <div className="pt-2 flex items-center justify-between border-t border-[#DDDAD1]/40">
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className="text-xs text-[#07558F] font-semibold flex items-center gap-1 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">search</span>
                <span>{t('nav.searchPortal')}</span>
              </button>
            </div>

            {/* Full-width CTA */}
            <div className="pt-2">
              <Link
                to="/enquiry"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full py-3 bg-[#07558F] text-white rounded-full text-center block text-[13px] font-semibold uppercase tracking-wider hover:bg-[#054370] transition-colors shadow-sm"
              >
                {t('nav.startProject')} →
              </Link>
            </div>
          </div>
        )}

      </div>
    </header>
  )
}

export default Navbar
