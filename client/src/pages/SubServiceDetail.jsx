import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import axios from 'axios';
import { FiArrowRight, FiCheckCircle, FiInfo } from 'react-icons/fi';
import { services as mockServices } from '../data/mockData';
import { DSR_ITEMS } from '../data/dsrRates';
import { getDsrRatesForService, slugifySubService } from '../utils/serviceDsrRates';

const API =
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.PROD ? '/api' : 'http://localhost:5000/api');

export default function SubServiceDetail() {
  const { slug, subSlug } = useParams();
  const [service, setService] = useState(null);
  const [section, setSection] = useState(null);
  const [subService, setSubService] = useState(null);
  const [liveDsrItems, setLiveDsrItems] = useState(DSR_ITEMS);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setNotFound(false);

      let resolvedService = null;
      try {
        const res = await axios.get(`${API}/services/${slug}`);
        if (res.data?.success && res.data?.data) {
          resolvedService = res.data.data;
        }
      } catch {
        resolvedService = mockServices.find((s) => s.slug === slug) || null;
      }

      if (!resolvedService) {
        resolvedService = mockServices.find((s) => s.slug === slug) || null;
      }

      if (!active) return;

      if (!resolvedService) {
        setNotFound(true);
        setLoading(false);
        return;
      }

      let foundSection = null;
      let foundSub = null;
      for (const sec of resolvedService.sections || []) {
        const match = (sec.services || []).find(
          (item) => item.isActive !== false && slugifySubService(item.title) === subSlug
        );
        if (match) {
          foundSection = sec;
          foundSub = match;
          break;
        }
      }

      if (!foundSub) {
        setService(resolvedService);
        setNotFound(true);
        setLoading(false);
        return;
      }

      setService(resolvedService);
      setSection(foundSection);
      setSubService(foundSub);

      try {
        const dsrRes = await axios.get(`${API}/dsr/items?limit=100`);
        const list = dsrRes.data?.data || dsrRes.data?.items;
        if (active && Array.isArray(list) && list.length > 0) {
          setLiveDsrItems(
            list.map((d) => ({
              itemNo: d.itemNo,
              category: d.category,
              title: d.title,
              unit: d.unit,
              rate: d.clientRate ?? d.rate,
              rateSqft: d.clientRateSqft ?? d.rateSqft,
            }))
          );
        }
      } catch {
        // Keep bundled DSR_ITEMS fallback
      }

      if (active) setLoading(false);
    }

    load();
    return () => {
      active = false;
    };
  }, [slug, subSlug]);

  if (loading) {
    return (
      <div className="w-full min-h-[60vh] bg-[#FAF9F6] flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-[#07558F] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (notFound || !service || !subService) {
    return (
      <div className="w-full min-h-[60vh] bg-[#FAF9F6] flex flex-col items-center justify-center text-center px-6 gap-4">
        <h1 className="font-display text-2xl font-bold text-[#111822]">Service Option Not Found</h1>
        <p className="text-sm text-[#4B5563]">The requested service page could not be found.</p>
        <Link
          to={service ? `/services/${service.slug}` : '/services'}
          className="px-6 py-3 bg-[#07558F] text-white text-sm font-semibold rounded-lg hover:bg-[#054373]"
        >
          Back to Services
        </Link>
      </div>
    );
  }

  const dsrInfo = getDsrRatesForService({
    serviceCategory: service.category || service.slug,
    subServiceTitle: subService.title,
    items: liveDsrItems,
  });

  const siblingSubs = (section?.services || []).filter(
    (s) => s.isActive !== false && slugifySubService(s.title) !== subSlug
  );

  const enquiryUrl = `/enquiry?topic=${encodeURIComponent('Service Enquiry')}&service=${encodeURIComponent(
    service.slug
  )}&module=${encodeURIComponent(subService.title)}`;

  const coverImage = subService.image || service.image || '/images/client_hero.webp';

  return (
    <div className="w-full bg-[#FAF9F6] text-[#171717] pb-16">
      <Helmet>
        <title>{subService.title} — {service.title} | Neevevara</title>
        <meta
          name="description"
          content={subService.description || `${subService.title} under ${service.title} at Neevevara Private Limited.`}
        />
      </Helmet>

      {/* Hero & Overview */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-10 space-y-6">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B6B67]">
          <Link to="/services" className="text-[#07558F] hover:underline font-medium">
            Services
          </Link>
          <span>/</span>
          <Link to={`/services/${service.slug}`} className="text-[#07558F] hover:underline font-medium">
            {service.title}
          </Link>
          <span>/</span>
          <span className="text-[#111822] font-semibold">{subService.title}</span>
        </div>

        <div className="space-y-3">
          {section?.title && (
            <div className="text-xs font-semibold text-[#07558F] uppercase tracking-wide">
              {section.title}
            </div>
          )}
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#111822] tracking-tight">
            {subService.title}
          </h1>
          <p className="text-sm sm:text-base text-[#4B5563] leading-relaxed max-w-3xl">
            {subService.description ||
              service.shortDescription ||
              `Executed by Neevevara's engineering team with verified materials, quality checks, and transparent pricing.`}
          </p>
        </div>

        {/* Cover Image */}
        {coverImage && (
          <div className="w-full aspect-[16/9] max-h-[420px] rounded-xl overflow-hidden border border-[#D8D8D2] bg-neutral-200">
            <img
              src={coverImage}
              alt={subService.title}
              className="w-full h-full object-cover"
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = '/images/client_hero.webp';
              }}
            />
          </div>
        )}

        {/* Scope & Next Steps */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2">
          <div className="lg:col-span-7 bg-white border border-[#D8D8D2] rounded-xl p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-[#111822]">
              What Is Included
            </h2>
            <p className="text-sm text-[#4B5563] leading-relaxed">
              {section?.description || service.description}
            </p>
            {(service.benefits?.length > 0 || service.features?.length > 0) && (
              <ul className="space-y-2.5 pt-1">
                {(service.benefits?.length > 0 ? service.benefits : service.features)
                  .slice(0, 6)
                  .map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 text-sm text-[#374151]">
                      <FiCheckCircle className="text-[#075638] shrink-0 mt-0.5" size={16} />
                      <span>{item}</span>
                    </li>
                  ))}
              </ul>
            )}
          </div>

          <div className="lg:col-span-5 bg-white border border-[#D8D8D2] rounded-xl p-6 flex flex-col justify-between space-y-5">
            <div className="space-y-3">
              <h2 className="font-display text-lg font-bold text-[#111822]">
                Next Steps &amp; Pricing Basis
              </h2>
              <div className="p-3.5 rounded-lg bg-[#FAF9F6] border border-[#E5E3DC] space-y-1 text-xs text-[#4B5563]">
                <div className="font-semibold text-[#111822]">Rate Basis: {dsrInfo.rateBasis}</div>
                {dsrInfo.startingRateLabel && (
                  <div className="font-bold text-[#07558F]">{dsrInfo.startingRateLabel}</div>
                )}
                {service.priceNote && <p className="pt-0.5">{service.priceNote}</p>}
              </div>
            </div>

            <div className="space-y-2.5">
              <Link
                to={enquiryUrl}
                className="w-full py-3 px-4 bg-[#07558F] hover:bg-[#054373] text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2"
              >
                <span>Enquire About This Service</span>
                <FiArrowRight size={15} />
              </Link>
              <Link
                to="/estimate"
                className="w-full py-2.5 px-4 bg-white border border-[#07558F] text-[#07558F] hover:bg-[#07558F]/5 text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2"
              >
                <span>Open Cost Calculator</span>
              </Link>
              <Link
                to="/book-inspection"
                className="w-full py-2.5 px-4 bg-[#FAF9F6] border border-[#D8D8D2] text-[#111822] hover:bg-[#F2EFE9] text-sm font-semibold rounded-lg transition-colors flex items-center justify-center"
              >
                Book a Site Inspection
              </Link>
            </div>
          </div>
        </div>

        {/* DSR Reference Rates Table (when applicable) */}
        {dsrInfo.matchedItems.length > 0 && (
          <div className="bg-white border border-[#D8D8D2] rounded-xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-bold text-[#111822]">
                  Applicable DSR Reference Rates
                </h2>
                <p className="text-xs text-[#6B6B67] mt-0.5">
                  Indicative rates based on CPWD Delhi Schedule of Rates (DSR 2023). Final pricing is shared after site inspection.
                </p>
              </div>
              <Link
                to="/estimate"
                className="text-xs font-semibold text-[#07558F] hover:underline shrink-0"
              >
                Calculate Custom Estimate →
              </Link>
            </div>

            <div className="overflow-x-auto border border-[#E5E3DC] rounded-lg">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-[#FAF9F6] border-b border-[#E5E3DC] text-[#6B6B67] text-xs uppercase">
                  <tr>
                    <th className="p-3">DSR Code</th>
                    <th className="p-3">Work Item</th>
                    <th className="p-3">Unit</th>
                    <th className="p-3 text-right">Indicative Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E3DC]">
                  {dsrInfo.matchedItems.map((item) => (
                    <tr key={item.itemNo} className="hover:bg-[#FAF9F6]/60">
                      <td className="p-3 font-mono text-xs text-[#07558F] font-semibold whitespace-nowrap">
                        {item.itemNo}
                      </td>
                      <td className="p-3 font-medium text-[#111822]">{item.title}</td>
                      <td className="p-3 text-[#6B6B67] whitespace-nowrap">{item.unit}</td>
                      <td className="p-3 text-right font-mono font-bold text-[#111822] whitespace-nowrap">
                        ₹{Number(item.rate).toLocaleString('en-IN')} / {item.unit}
                        {item.rateSqft ? (
                          <span className="block text-[11px] font-normal text-[#6B6B67]">
                            ₹{Number(item.rateSqft).toLocaleString('en-IN')} / sq.ft
                          </span>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-start gap-2 text-xs text-[#6B6B67]">
              <FiInfo className="shrink-0 mt-0.5 text-[#07558F]" />
              <span>Rates shown follow approved CPWD DSR item definitions and vary depending on final drawings, quantities, and site conditions.</span>
            </div>
          </div>
        )}

        {/* Other Sub-services in Same Section */}
        {siblingSubs.length > 0 && (
          <div className="pt-4 space-y-4">
            <h2 className="font-display text-lg font-bold text-[#111822]">
              More Under {section?.title || service.title}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {siblingSubs.slice(0, 6).map((sib, idx) => (
                <Link
                  key={idx}
                  to={`/services/${service.slug}/${slugifySubService(sib.title)}`}
                  className="bg-white border border-[#D8D8D2] hover:border-[#07558F] rounded-xl p-4 flex items-center justify-between gap-3 transition-colors group"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-[#111822] group-hover:text-[#07558F] truncate">
                      {sib.title}
                    </div>
                    {sib.description && (
                      <div className="text-xs text-[#6B6B67] line-clamp-1 mt-0.5">{sib.description}</div>
                    )}
                  </div>
                  <FiArrowRight className="text-[#07558F] shrink-0" size={14} />
                </Link>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
