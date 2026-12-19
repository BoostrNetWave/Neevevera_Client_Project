import { useSearchParams, Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Helmet } from 'react-helmet-async'
import { FiArrowRight } from 'react-icons/fi'
import { useCompanyInfo } from '../context/CompanyContextStore'

const Contact = () => {
  const { t } = useTranslation('common')
  const { company } = useCompanyInfo()
  const [searchParams] = useSearchParams()
  const serviceParam = (searchParams.get('service') || '').trim()
  const moduleParam = (searchParams.get('module') || '').trim()

  const enquiryPath = serviceParam || moduleParam
    ? `/enquiry?${new URLSearchParams({
        ...(serviceParam ? { service: serviceParam } : {}),
        ...(moduleParam ? { module: moduleParam } : {}),
      }).toString()}`
    : '/enquiry'

  return (
    <div className="w-full bg-[#FAF9F6] text-[#171717]">
      <Helmet>
        <title>Contact Us | Neevevara Private Limited</title>
        <meta name="description" content="Office addresses, phone numbers, and directions for Neevevara Private Limited across Bhubaneswar, Cuttack, Port Blair, and Kolkata." />
        <meta property="og:title" content="Contact Us | Neevevara" />
        <meta property="og:description" content="Reach Neevevara offices in Odisha, Andaman & Nicobar Islands, and Kolkata." />
      </Helmet>
      {/* ── Header ── */}
      <section className="border-b border-[#D8D8D2] pt-10 pb-12 bg-gradient-to-b from-[#F2EFE9]/70 to-[#FAF9F6]">
        <div className="max-w-7xl mx-auto px-6 lg:px-10">
          <h1 className="font-display text-4xl sm:text-5xl font-extrabold text-[#111822] tracking-tight">
            {t('contact.heading', 'Contact Us')}
          </h1>
          <p className="text-sm sm:text-base text-[#444440] mt-3 max-w-2xl font-light">
            {t('contact.sub')}
          </p>
          <div className="mt-4 inline-flex flex-wrap items-center gap-2 px-3.5 py-2 bg-white border border-[#D8D8D2] rounded-lg text-xs text-[#111822]">
            <span className="font-semibold text-[#07558F]">Call Timings:</span>
            <span>{company.supportHours}</span>
          </div>
        </div>
      </section>

      {/* ── Corporate Headquarters & Regional Directorate Hubs ── */}
      <section className="py-10 sm:py-12 border-b border-[#D8D8D2] bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">

            {/* Corporate HQ — Bhubaneswar */}
            <div className="border border-[#D8D8D2] bg-[#FAF9F6] p-5 sm:p-6 space-y-3 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="text-[10px] font-medium font-bold tracking-widest uppercase text-[#07558F]">
                  {company.hq.label}
                </div>
                <h3 className="font-display text-lg font-bold text-[#111822]">
                  {company.hq.title}
                </h3>
                <div className="text-xs text-[#444440] font-medium space-y-1">
                  <div>{company.hq.addressLine1}</div>
                  {company.hq.addressLine2 && <div>{company.hq.addressLine2}</div>}
                  <div>{company.hq.cityLine}</div>
                </div>
              </div>
              <div className="pt-2 border-t border-[#E5E3DC] space-y-1 text-xs font-medium">
                <div>
                  <span className="text-[#6B6B67]">Phone:</span>{' '}
                  {(company.hq.phones || []).map((ph, i) => (
                    <span key={`${ph}-${i}`}>
                      {i > 0 ? ', ' : ''}
                      <a href={`tel:${ph.replace(/\s+/g, '')}`} className="font-bold text-[#111822] hover:underline">{ph}</a>
                    </span>
                  ))}
                </div>
                <div><span className="text-[#6B6B67]">Email:</span> <a href={`mailto:${company.hq.email}`} className="font-bold text-[#07558F] hover:underline">{company.hq.email}</a></div>
                <div><a href={company.hq.directionsUrl} target="_blank" rel="noopener noreferrer" className="inline-block text-[#07558F] font-bold hover:underline pt-0.5">Get Directions →</a></div>
              </div>
            </div>

            {company.branches.map((branch) => (
              <div key={branch.id} className="border border-[#D8D8D2] bg-[#FAF9F6] p-5 sm:p-6 space-y-3 flex flex-col justify-between">
                <div className="space-y-3">
                  <div className={`text-[10px] font-medium font-bold tracking-widest uppercase ${branch.accentClass}`}>
                    {branch.badge}
                  </div>
                  <h3 className="font-display text-lg font-bold text-[#111822]">
                    {branch.title}
                  </h3>
                  <div className="text-xs text-[#444440] font-medium space-y-1">
                    {branch.addressLines.map((line) => (
                      <div key={line}>{line}</div>
                    ))}
                  </div>
                </div>
                <div className="pt-2 border-t border-[#E5E3DC] space-y-1 text-xs font-medium">
                  {(branch.phones || []).map((p, idx) => (
                    <div key={`${p.value}-${idx}`}>
                      <span className="text-[#6B6B67]">{p.label}:</span>{' '}
                      <a href={p.href} className="font-bold text-[#111822] hover:underline">{p.value}</a>
                    </div>
                  ))}
                  <div><span className="text-[#6B6B67]">Email:</span> <a href={`mailto:${branch.email}`} className="font-bold text-[#07558F] hover:underline">{branch.email}</a></div>
                  <div><a href={branch.directionsUrl} target="_blank" rel="noopener noreferrer" className="inline-block text-[#07558F] font-bold hover:underline pt-0.5">Get Directions →</a></div>
                </div>
              </div>
            ))}

          </div>
        </div>
      </section>

      {/* ── Dedicated Enquiry Form Redirect Card ── */}
      <section className="py-12 sm:py-16">
        <div className="max-w-3xl mx-auto px-4 sm:px-6">
          <div className="border border-[#D8D8D2] bg-white rounded-2xl p-6 sm:p-10 shadow-sm text-center space-y-4">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#111822]">
              Send Us an Enquiry
            </h2>
            <p className="text-sm sm:text-base text-[#4B5563] max-w-xl mx-auto leading-relaxed">
              Have a question or need help with a project? Share a few details on our simple enquiry page and our team will get back to you.
            </p>
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link
                to={enquiryPath}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 bg-[#07558F] hover:bg-[#054373] text-white text-sm font-semibold rounded-lg transition-colors shadow-xs"
              >
                <span>Open Enquiry Form</span>
                <FiArrowRight size={16} />
              </Link>
              <Link
                to="/book-inspection"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-[#FAF9F6] hover:bg-[#F2EFE9] border border-[#D8D8D2] text-[#111822] text-sm font-semibold rounded-lg transition-colors"
              >
                <span>Book Site Inspection</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── Google Maps — Corporate HQ (Bhubaneswar) ── */}
      <section className="border-t border-[#D8D8D2]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-10">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div className="text-[11px] font-bold tracking-widest uppercase text-[#07558F]">LOCATION // BHUBANESWAR CORPORATE HEADQUARTERS</div>
            <a
              href={company.hq.directionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-bold text-[#07558F] hover:underline"
            >
              Open in Google Maps (Directions) →
            </a>
          </div>
          <div className="border border-[#D8D8D2] overflow-hidden">
            <iframe
              title="Neevevara Corporate HQ"
              src={company.hq.mapEmbedUrl}
              width="100%"
              height="320"
              style={{ border: 0, display: 'block' }}
              allowFullScreen
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>
          <p className="text-[11px] text-[#6B6B67] font-medium mt-2">
            {company.hq.fullAddress}
          </p>
        </div>
      </section>
    </div>
  )
}

export default Contact
