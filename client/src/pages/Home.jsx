import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import { COMPANY_INFO } from '../utils/companyInfo';
import {
  services as mockServices,
  projects as mockProjects
} from '../data/mockData';

const API = import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL || (import.meta.env.PROD ? '/api' : 'http://localhost:5000/api');

const getItemKey = (item) => item?._id || item?.id || item?.slug;

const Home = () => {
  const { t } = useTranslation('common');
  const [homeData, setHomeData] = useState(null);
  const [liveServices, setLiveServices] = useState([]);
  const [liveProjects, setLiveProjects] = useState([]);
  const [liveTestimonials, setLiveTestimonials] = useState([]);
  const [loading, setLoading] = useState(true);

  // Home Enquiry Form State (Fully wired to backend /api/enquiries)
  const [enquiryForm, setEnquiryForm] = useState({
    name: '',
    phone: '',
    email: '',
    pinCode: '',
    serviceCategory: 'General Question',
    projectScope: '',
    ndaRequested: false,
  });
  const [formStatus, setFormStatus] = useState('idle'); // 'idle' | 'loading' | 'success' | 'error'
  const [formError, setFormError] = useState('');

  const handleEnquirySubmit = async (e) => {
    e.preventDefault();
    if (!enquiryForm.name.trim() || !enquiryForm.phone.trim() || !enquiryForm.email.trim() || !enquiryForm.projectScope.trim()) {
      setFormError('Please fill in all required fields (Name, Phone, Email, and Project Scope).');
      return;
    }
    setFormStatus('loading');
    setFormError('');

    try {
      const payload = {
        name: enquiryForm.name.trim(),
        phone: enquiryForm.phone.trim(),
        email: enquiryForm.email.trim().toLowerCase(),
        pinCode: enquiryForm.pinCode.trim(),
        vendorRegion: enquiryForm.pinCode.trim() || undefined,
        serviceCategory: enquiryForm.serviceCategory,
        projectScope: enquiryForm.projectScope.trim(),
        ndaRequested: Boolean(enquiryForm.ndaRequested),
        type: 'contact',
        source: 'homepage_contact_section',
      };

      await axios.post(`${API}/enquiries`, payload);
      setFormStatus('success');
      setEnquiryForm({
        name: '',
        phone: '',
        email: '',
        pinCode: '',
        serviceCategory: 'General Question',
        projectScope: '',
        ndaRequested: false,
      });
    } catch (err) {
      console.error('Failed to submit enquiry:', err);
      setFormStatus('error');
      setFormError(
        err.response?.data?.error ||
        err.response?.data?.message ||
        'Failed to submit enquiry. Please check your network or call our engineering desk directly at +91 8596911655.'
      );
    }
  };

  useEffect(() => {
    const fetchAllData = async () => {
      try {
        const [homeRes, svcRes, prjRes, testRes] = await Promise.all([
          axios.get(`${API}/home`).catch(() => ({ data: {} })),
          axios.get(`${API}/services?limit=4`).catch(() => ({ data: {} })),
          axios.get(`${API}/projects?limit=3`).catch(() => ({ data: {} })),
          axios.get(`${API}/testimonials?limit=6`).catch(() => ({ data: {} })),
        ]);

        if (homeRes.data?.success && homeRes.data?.data) {
          setHomeData(homeRes.data.data);
        }

        if (svcRes.data?.success) {
          const items = svcRes.data.items || svcRes.data.data || [];
          setLiveServices(items.map((s, idx) => ({
            id: s._id,
            slug: s.slug,
            title: s.title,
            category: s.category || 'Civil Engineering',
            shortDescription: s.shortDescription || (s.description ? s.description.substring(0, 110) + '...' : ''),
            image: s.image || s.coverImage || mockServices[idx % mockServices.length]?.image || '/images/client_commercial.webp',
          })));
        }

        if (prjRes.data?.success) {
          const items = prjRes.data.items || prjRes.data.data || [];
          setLiveProjects(items.map((p, idx) => ({
            id: p._id,
            slug: p.slug,
            title: p.name || p.title,
            category: p.category ? (p.category.charAt(0).toUpperCase() + p.category.slice(1)) : 'Civil Infrastructure',
            location: p.location ? (p.location + (p.region ? `, ${p.region}` : '')) : 'Odisha Region',
            status: p.status === 'commissioned' ? 'Completed' : (p.status || 'Active Execution'),
            shortDescription: p.shortDescription || (p.description ? p.description.substring(0, 120) + '...' : ''),
            coverImage: p.coverImage || p.image || mockProjects[idx % mockProjects.length]?.coverImage || '/images/client_hero.webp',
          })));
        }

        if (testRes.data?.success) {
          const items = testRes.data.items || testRes.data.data || [];
          setLiveTestimonials(items);
        }
      } catch (err) {
        console.error('Failed to load homepage data:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchAllData();
  }, []);

  // Merge live data with mock fallbacks
  const servicesList = (liveServices.length > 0 ? liveServices : mockServices).slice(0, 4);
  const featuredProjects = (liveProjects.length > 0 ? liveProjects : mockProjects).slice(0, 3);

  return (
    <main className="w-full flex-1">
      {/* ── 1. HEADER + HERO ── */}
      <section className="w-full bg-surface-warm border-b border-border-neutral px-4 sm:px-6 lg:px-10 py-10 sm:py-12 lg:py-20">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            {/* Left Content */}
            <div className="lg:col-span-5 space-y-5 sm:space-y-6">
              <div className="space-y-3">
                <h1 className="font-display text-[28px] min-[375px]:text-[32px] sm:text-5xl lg:text-[52px] text-graphite tracking-tight font-extrabold uppercase leading-[1.08]">
                  {homeData?.heroTitle ? homeData.heroTitle : (
                    <>BUILDING WHAT MATTERS.<br /><span className="text-brand-blue">ENGINEERING WITH PRECISION.</span></>
                  )}
                </h1>
                <p className="text-sm sm:text-base text-soft-grey leading-relaxed">
                  {homeData?.heroSubtitle || 'Engineering and construction solutions across residential, commercial, industrial, and infrastructure developments. Executed with technical performance and structural rigor.'}
                </p>
              </div>

              {/* Verified Technical Standards */}
              <div className="grid grid-cols-1 min-[380px]:grid-cols-3 gap-2.5 sm:gap-3 py-3 border-y border-border-neutral text-[11px] text-soft-grey">
                <div>
                  <span className="text-graphite font-bold block text-[13px]">Certified Codes</span>
                  <span>IS 456 • IS 800 • IRC</span>
                </div>
                <div>
                  <span className="text-graphite font-bold block text-[13px]">Precision Build</span>
                  <span>Structural Tolerance</span>
                </div>
                <div>
                  <span className="text-graphite font-bold block text-[13px]">Safe Protocols</span>
                  <span>Rigorous Site HSE</span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 pt-1">
                <Link
                  to="/projects"
                  className="px-6 py-3.5 bg-brand-blue hover:bg-brand-blue-hover text-white text-xs font-semibold uppercase tracking-wider flex items-center justify-center gap-2 rounded-sm transition-colors shadow-sm"
                >
                  <span>{homeData?.heroCtaLabel || t('home.exploreServices')}</span>
                  <span className="material-symbols-outlined text-[15px]">arrow_forward</span>
                </Link>
                <Link
                  to="/estimate"
                  className="px-5 py-3.5 bg-white text-[#07558F] border border-[#07558F]/30 hover:bg-[#07558F]/5 text-xs font-semibold uppercase tracking-wider flex items-center justify-center gap-2 rounded-sm transition-colors"
                >
                  <span>{t('nav.estimateProjectCost')}</span>
                  <span className="material-symbols-outlined text-[15px]">calculate</span>
                </Link>
                <Link
                  to="/contact"
                  className="px-5 py-3.5 bg-white text-graphite border border-border-neutral hover:bg-surface-muted text-xs font-semibold uppercase tracking-wider flex items-center justify-center gap-2 rounded-sm transition-colors"
                >
                  <span>{t('nav.contact')}</span>
                  <span className="material-symbols-outlined text-[15px]">north_east</span>
                </Link>
              </div>

              {/* Technical Governance Badge */}
              <div className="flex items-center gap-3.5 p-3.5 bg-white border border-border-neutral rounded-sm">
                <span className="material-symbols-outlined text-brand-green text-2xl shrink-0">verified</span>
                <div className="text-[12px] text-soft-grey">
                  <span className="font-bold text-graphite block">Director-Led Technical Governance</span>
                  <span>BE (Civil), MIE, Chart Eng. • MIRC, PBMC Registered</span>
                </div>
              </div>
            </div>

            {/* Right Hero Visual */}
            <div className="lg:col-span-7 relative">
              <div className="relative bg-white border border-border-neutral overflow-hidden rounded-sm shadow-sm">
                <img
                  alt="Neevevara Active Infrastructure Civil Engineering Site"
                  className="w-full h-[260px] min-[430px]:h-[320px] sm:h-[380px] lg:h-[520px] object-cover filter contrast-[1.02]"
                  src={homeData?.heroImage || "https://images.unsplash.com/photo-1504307651254-35680f356dfd?auto=format&fit=crop&w=1200&q=80"}
                  loading="eager"
                  onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = '/images/client_hero.webp'; }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-graphite/85 via-graphite/20 to-transparent pointer-events-none"></div>
                <div className="absolute bottom-3 left-3 right-3 sm:bottom-5 sm:left-5 sm:right-5 flex flex-col sm:flex-row justify-between sm:items-end gap-2 sm:gap-3 text-white">
                  <div>
                    <span className="text-[10px] sm:text-[11px] text-white/80 tracking-wider uppercase font-medium block">Structural Framework • Cast-in-Situ Core</span>
                    <p className="font-display text-sm sm:text-lg lg:text-xl font-bold leading-snug">Commercial &amp; Institutional Concrete Superstructure</p>
                  </div>
                  <div className="hidden sm:block bg-black/60 backdrop-blur-md px-3 py-1.5 border border-white/20 rounded-sm self-start sm:self-auto shrink-0">
                    <span className="text-[11px] tracking-wider text-white uppercase font-medium">Engineered Concrete &amp; Rebar Standard</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── 2. ABOUT NEEVEVARA PREVIEW ── */}
      <section className="w-full bg-surface-warm border-b border-border-neutral px-4 sm:px-6 lg:px-10 py-12 sm:py-14 lg:py-20" id="about-preview">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-7 space-y-5">
              <span className="text-xs text-brand-blue uppercase font-bold tracking-wider">ABOUT NEEVEVARA</span>
              <h2 className="font-display text-3xl lg:text-4xl text-graphite tracking-tight font-extrabold uppercase leading-tight">
                {homeData?.introHeadline ? homeData.introHeadline : (
                  <>ENGINEERING WITH PURPOSE.<br /><span className="text-brand-blue">CONSTRUCTION WITH RESPONSIBILITY.</span></>
                )}
              </h2>
              <p className="text-base text-soft-grey leading-relaxed">
                {homeData?.introBody || 'Neevevara Private Limited is a forward-thinking engineering and construction firm dedicated to creating resilient infrastructure and high-performance buildings across Eastern India and Island Territories.'}
              </p>
              <p className="text-sm text-soft-grey leading-relaxed">
                Backed by extensive chartered engineering discipline, we ensure every foundation, frame, and finish adheres strictly to national statutory codes (IS 456, IS 800) and verified structural integrity.
              </p>

              {/* 2 Core Proof Highlights */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div className="p-4 bg-white border border-border-neutral rounded-sm">
                  <span className="text-xs font-bold text-brand-blue uppercase block mb-1">Code Compliance</span>
                  <p className="text-xs text-soft-grey">Strict compliance with IS 456 for concrete, IS 800 for structural steel, and IRC specifications.</p>
                </div>
                <div className="p-4 bg-white border border-border-neutral rounded-sm">
                  <span className="text-xs font-bold text-brand-green uppercase block mb-1">Structural Governance</span>
                  <p className="text-xs text-soft-grey">Continuous QA/QC testing, cube crush metrics, and independent chartered engineer reviews.</p>
                </div>
              </div>

              {/* Clean Link to Dedicated About Page */}
              <div className="pt-2">
                <Link
                  to="/about"
                  className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-brand-blue hover:text-brand-blue-hover hover:underline transition-all"
                >
                  <span>Learn More About Our Company &amp; Board →</span>
                </Link>
              </div>
            </div>

            {/* Leadership Profile Preview Card */}
            <div className="lg:col-span-5 bg-white border border-border-neutral p-6 lg:p-8 space-y-4 rounded-sm shadow-sm">
              <div className="flex items-center justify-between border-b border-border-neutral pb-3">
                <span className="text-xs text-brand-blue font-bold uppercase tracking-wider">Leadership Profile</span>
                <span className="w-2 h-2 rounded-full bg-brand-green"></span>
              </div>
              <div>
                <h3 className="font-display text-xl sm:text-2xl font-extrabold text-graphite uppercase">{COMPANY_INFO.director.name}</h3>
                <p className="text-xs text-brand-blue font-semibold uppercase pt-0.5">{COMPANY_INFO.director.title} • {COMPANY_INFO.name}</p>
                <p className="text-xs text-soft-grey pt-1">Direct: <a href={`tel:${COMPANY_INFO.director.phone.replace(/\s+/g, '')}`} className="font-semibold text-graphite hover:text-brand-blue">{COMPANY_INFO.director.phone}</a></p>
              </div>
              <div className="bg-surface-muted p-4 space-y-1.5 border-l-2 border-brand-blue rounded-r-sm">
                <span className="text-[11px] text-soft-grey uppercase font-semibold">Technical Charter &amp; Credentials</span>
                <p className="font-display text-sm text-graphite font-bold">{COMPANY_INFO.director.credentials}</p>
                <p className="text-xs text-soft-grey leading-relaxed">{COMPANY_INFO.director.registrations} Chartered Structural &amp; Civil Engineer</p>
              </div>
              <p className="text-xs text-soft-grey leading-relaxed">
                Direct oversight on project engineering, subgrade stability, foundation designs, and statutory compliance across Odisha, Andaman &amp; Nicobar, and West Bengal.
              </p>
              <div className="pt-2 border-t border-border-neutral">
                <Link
                  to="/team"
                  className="inline-flex items-center gap-2 text-xs uppercase font-bold text-brand-blue hover:text-brand-blue-hover transition-colors"
                >
                  <span>View Leadership &amp; Engineering Team →</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── 3. SERVICES PREVIEW ── */}
      <section className="w-full bg-surface-white border-b border-border-neutral px-4 sm:px-6 lg:px-10 py-12 sm:py-14 lg:py-20" id="services-preview">
        <div className="max-w-7xl mx-auto space-y-8">
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 border-b border-border-neutral pb-5">
            <div className="space-y-2">
              <span className="text-xs text-brand-blue uppercase font-bold tracking-wider">SERVICES</span>
              <h2 className="font-display text-3xl lg:text-4xl font-extrabold text-graphite uppercase">Core Engineering Capabilities</h2>
              <p className="text-sm text-soft-grey max-w-2xl">A concise selection of services. Visit our services portal for detailed specifications and scopes.</p>
            </div>
            <Link
              to="/services"
              className="shrink-0 inline-flex items-center gap-2 text-xs uppercase font-bold tracking-wider text-brand-blue hover:text-brand-blue-hover transition-colors"
            >
              Explore All Services <span className="material-symbols-outlined text-[15px]">arrow_forward</span>
            </Link>
          </div>

          {servicesList.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {servicesList.map((svc, index) => (
                <Link
                  key={getItemKey(svc) || index}
                  to={`/services/${svc.slug}`}
                  className="bg-surface-warm border border-border-neutral hover:border-brand-blue transition-colors rounded-sm flex flex-col justify-between overflow-hidden shadow-2xs group"
                >
                  <div className="h-44 overflow-hidden relative bg-surface-muted">
                    <img
                      src={svc.image}
                      alt={svc.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      loading="lazy"
                      onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = '/images/client_commercial.webp'; }}
                    />
                    <div className="absolute top-3 left-3 bg-white/90 backdrop-blur-xs px-2.5 py-0.5 text-[10px] uppercase font-bold text-brand-blue rounded-xs">
                      {svc.category}
                    </div>
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                    <div className="space-y-2">
                      <h3 className="font-display text-base font-bold text-graphite uppercase leading-snug group-hover:text-brand-blue transition-colors">
                        {svc.title}
                      </h3>
                      <p className="text-xs text-soft-grey leading-relaxed">
                        {svc.shortDescription}
                      </p>
                    </div>

                    <div className="text-xs font-bold text-brand-blue group-hover:text-brand-blue-hover uppercase tracking-wider pt-3 border-t border-border-neutral flex items-center justify-between">
                      <span>View Service Details</span>
                      <span className="material-symbols-outlined text-[15px] group-hover:translate-x-1 transition-transform">arrow_forward</span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <p className="bg-white border border-border-neutral p-5 text-sm text-soft-grey">Services will be displayed here when they are available.</p>
          )}
        </div>
      </section>

      {/* ── 4. CONSOLIDATED FEATURED PROJECTS: ONE FEATURE + TWO HIGHLIGHTS ── */}
      <section className="w-full bg-surface-white border-b border-border-neutral px-4 sm:px-6 lg:px-10 py-12 sm:py-14 lg:py-20" id="featured-projects">
        <div className="max-w-7xl mx-auto space-y-8">
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 border-b border-border-neutral pb-5">
            <div className="space-y-2">
              <span className="text-xs text-brand-blue uppercase font-bold tracking-wider">PROJECTS</span>
              <h2 className="font-display text-3xl lg:text-4xl font-extrabold text-graphite uppercase">Selected Project Experience</h2>
              <p className="text-sm text-soft-grey max-w-2xl">A concise look at selected work. Visit the portfolio to explore available project details.</p>
            </div>
            <Link
              to="/projects"
              className="shrink-0 inline-flex items-center gap-2 text-xs uppercase font-bold tracking-wider text-brand-blue hover:text-brand-blue-hover transition-colors"
            >
              Explore Full Portfolio <span className="material-symbols-outlined text-[15px]">arrow_forward</span>
            </Link>
          </div>

          {featuredProjects.length > 0 ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              {featuredProjects[0] && (
                <article className="lg:col-span-7 bg-surface-warm border border-border-neutral overflow-hidden rounded-sm shadow-sm flex flex-col">
                  <div className="relative h-64 sm:h-80 overflow-hidden bg-surface-muted">
                    <img
                      alt={featuredProjects[0].title || featuredProjects[0].name || 'Featured project'}
                      className="w-full h-full object-cover"
                      src={featuredProjects[0].coverImage || featuredProjects[0].image || '/images/client_hero.webp'}
                      loading="lazy"
                      onError={(event) => {
                        event.currentTarget.onerror = null;
                        event.currentTarget.src = '/images/client_hero.webp';
                      }}
                    />
                    <span className="absolute top-3 left-3 bg-white/95 border border-border-neutral px-2.5 py-1 text-[11px] text-brand-blue font-bold uppercase rounded-sm">
                      {featuredProjects[0].category || 'Featured Project'}
                    </span>
                  </div>
                  <div className="p-5 lg:p-7 space-y-3 flex flex-col flex-1">
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-soft-grey">
                      {featuredProjects[0].location && <span>{featuredProjects[0].location}</span>}
                      {featuredProjects[0].status && <span>{featuredProjects[0].status}</span>}
                    </div>
                    <h3 className="font-display text-xl lg:text-2xl font-bold text-graphite uppercase">{featuredProjects[0].title || featuredProjects[0].name}</h3>
                    <p className="text-sm text-soft-grey leading-relaxed flex-1">
                      {featuredProjects[0].shortDescription || featuredProjects[0].description || 'View the project portfolio for further information.'}
                    </p>
                    <Link
                      to={featuredProjects[0].slug ? `/projects/${featuredProjects[0].slug}` : '/projects'}
                      className="pt-3 border-t border-border-neutral inline-flex items-center justify-between gap-2 text-xs font-bold text-brand-blue hover:text-brand-blue-hover uppercase"
                    >
                      View Project <span aria-hidden="true">→</span>
                    </Link>
                  </div>
                </article>
              )}

              <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-5">
                {featuredProjects.slice(1, 3).map((project, index) => (
                  <article key={getItemKey(project) || index} className="bg-white border border-border-neutral rounded-sm overflow-hidden shadow-sm grid grid-cols-1 sm:grid-cols-5">
                    <div className="sm:col-span-2 h-44 sm:h-full min-h-40 bg-surface-muted overflow-hidden">
                      <img
                        alt={project.title || project.name || 'Project highlight'}
                        className="w-full h-full object-cover"
                        src={project.coverImage || project.image || '/images/client_commercial.webp'}
                        loading="lazy"
                        onError={(event) => {
                          event.currentTarget.onerror = null;
                          event.currentTarget.src = '/images/client_commercial.webp';
                        }}
                      />
                    </div>
                    <div className="sm:col-span-3 p-4 sm:p-5 flex flex-col gap-2">
                      <span className="text-[10px] text-brand-blue uppercase font-bold tracking-wider">{project.category || 'Project Highlight'}</span>
                      <h3 className="font-display text-base font-bold text-graphite uppercase">{project.title || project.name}</h3>
                      <p className="text-xs text-soft-grey leading-relaxed line-clamp-3 flex-1">
                        {project.shortDescription || project.description || 'Explore this project in the full portfolio.'}
                      </p>
                      <Link
                        to={project.slug ? `/projects/${project.slug}` : '/projects'}
                        className="pt-2 border-t border-border-neutral inline-flex items-center justify-between gap-2 text-xs font-bold text-brand-blue hover:text-brand-blue-hover uppercase"
                      >
                        View Details <span aria-hidden="true">→</span>
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          ) : (
            <p className="bg-surface-warm border border-border-neutral p-5 text-sm text-soft-grey">Projects will be displayed here when they are available.</p>
          )}
        </div>
      </section>

      {/* ── 4B. CLIENT REVIEWS (Published from Admin Testimonials) ── */}
      {liveTestimonials.length > 0 && (
        <section className="w-full bg-surface-white px-4 sm:px-6 lg:px-10 py-12 sm:py-16 border-b border-border-neutral" id="client-reviews">
          <div className="max-w-7xl mx-auto space-y-8">
            <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 border-b border-border-neutral pb-5">
              <div>
                <span className="text-xs text-brand-blue uppercase font-bold tracking-wider">Client Feedback</span>
                <h2 className="font-display text-3xl lg:text-4xl font-extrabold text-graphite uppercase tracking-tight mt-1">
                  Client Reviews
                </h2>
              </div>
              <Link to="/testimonials" className="text-xs font-bold text-brand-blue hover:underline uppercase tracking-wider">
                View All Reviews →
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {liveTestimonials.map((rev) => (
                <article key={rev._id} className="bg-[#FAF9F6] border border-border-neutral rounded-sm p-6 flex flex-col justify-between space-y-5 shadow-2xs">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center text-brand-gold">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <span key={i} className="material-symbols-outlined text-[16px]">
                            {i < (rev.rating || 5) ? 'star' : 'star_outline'}
                          </span>
                        ))}
                      </div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-brand-green">Verified Client</span>
                    </div>
                    <p className="text-sm text-graphite leading-relaxed italic">
                      &ldquo;{rev.review}&rdquo;
                    </p>
                  </div>

                  <div className="pt-4 border-t border-border-neutral flex items-center gap-3">
                    {rev.photo ? (
                      <img src={rev.photo} alt={rev.clientName} className="w-10 h-10 rounded-full object-cover border border-border-neutral shrink-0" />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-brand-blue text-white flex items-center justify-center font-bold text-xs shrink-0">
                        {(rev.clientName || 'C').slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-graphite truncate">{rev.clientName}</div>
                      {(rev.clientDesignation || rev.clientOrganization) && (
                        <div className="text-xs text-soft-grey truncate">
                          {[rev.clientDesignation, rev.clientOrganization].filter(Boolean).join(' • ')}
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ── 5. DIRECT SITE ENQUIRY & REGIONAL HEADQUARTERS (Map + Form) ── */}
      <section className="w-full bg-surface-warm px-4 sm:px-6 lg:px-10 py-12 sm:py-16 lg:py-20 border-b border-border-neutral" id="contact-section">
        <div className="max-w-7xl mx-auto space-y-10">
          <div className="border-b border-border-neutral pb-5">
            <span className="text-xs text-brand-blue uppercase font-bold tracking-wider">PROJECT ENQUIRY & CONSULTATION</span>
            <h2 className="font-display text-3xl lg:text-4xl font-extrabold text-graphite uppercase tracking-tight mt-1">
              Request a Site Inspection or Consultation
            </h2>
            <p className="text-sm text-soft-grey max-w-2xl mt-1">
              Direct communication with our central estimating and site engineering desk in Bhubaneswar &amp; Cuttack.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            {/* Left: Regional Contact Hub & Interactive Map (5 cols) */}
            <div className="lg:col-span-5 bg-white border border-border-neutral p-6 sm:p-7 rounded-sm shadow-sm flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <span className="text-[11px] font-bold text-brand-blue uppercase tracking-widest font-display">
                  {COMPANY_INFO.hq.label}
                </span>
                <h3 className="font-display text-xl font-bold text-graphite uppercase">
                  {COMPANY_INFO.hq.title}
                </h3>

                <div className="text-xs text-soft-grey space-y-2.5 pt-1">
                  <div className="flex items-start gap-2.5">
                    <span className="material-symbols-outlined text-brand-blue text-[18px] shrink-0 mt-0.5">location_on</span>
                    <span>{COMPANY_INFO.hq.fullAddress}</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="material-symbols-outlined text-brand-blue text-[18px] shrink-0">call</span>
                    <div className="flex flex-wrap gap-x-2">
                      <a href="tel:+918596911655" className="font-bold text-graphite hover:text-brand-blue transition-colors">+91 8596911655</a>
                      <span>•</span>
                      <a href="tel:06744110763" className="font-bold text-graphite hover:text-brand-blue transition-colors">0674-4110763</a>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="material-symbols-outlined text-brand-blue text-[18px] shrink-0">mail</span>
                    <a href={`mailto:${COMPANY_INFO.hq.email}`} className="font-bold text-brand-blue hover:underline">{COMPANY_INFO.hq.email}</a>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="material-symbols-outlined text-brand-blue text-[18px] shrink-0">schedule</span>
                    <span>Call Timings: {COMPANY_INFO.supportHours}</span>
                  </div>
                </div>
              </div>

              {/* Interactive Google Map Embed */}
              <div className="w-full h-52 sm:h-60 rounded border border-border-neutral overflow-hidden bg-surface-muted relative">
                <iframe
                  title="Neevevara Corporate Headquarters — Bhubaneswar"
                  src={COMPANY_INFO.hq.mapEmbedUrl}
                  width="100%"
                  height="100%"
                  style={{ border: 0 }}
                  allowFullScreen=""
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  className="w-full h-full"
                />
              </div>

              <div className="pt-2 border-t border-border-neutral flex flex-wrap items-center justify-between gap-2 text-xs text-soft-grey">
                <a
                  href={COMPANY_INFO.hq.directionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold text-brand-blue hover:underline uppercase text-[11px]"
                >
                  Get Directions ↗
                </a>
                <Link to="/contact" className="font-bold text-brand-blue hover:underline uppercase text-[11px]">
                  All Office Locations →
                </Link>
              </div>
            </div>

            {/* Right: Simple Enquiry Form (7 cols) */}
            <div className="lg:col-span-7 bg-white border border-border-neutral p-6 sm:p-8 rounded-sm shadow-sm flex flex-col justify-between">
              <div className="space-y-4">
                <div className="pb-3 border-b border-border-neutral flex items-center justify-between gap-2">
                  <h3 className="font-display text-lg font-bold text-graphite">
                    Send Us an Enquiry
                  </h3>
                  <Link to="/enquiry" className="text-xs font-semibold text-brand-blue hover:underline">
                    Open Full Page →
                  </Link>
                </div>

                {formStatus === 'success' ? (
                  <div className="py-10 text-center bg-emerald-50 border border-emerald-200 rounded p-6 space-y-3">
                    <span className="material-symbols-outlined text-emerald-600 text-5xl">check_circle</span>
                    <h4 className="font-display text-xl font-bold text-emerald-900">
                      Enquiry Received
                    </h4>
                    <p className="text-xs sm:text-sm text-emerald-800 max-w-md mx-auto leading-relaxed">
                      Thank you! Your enquiry has been submitted successfully. Our team will contact you.
                    </p>
                    <button
                      onClick={() => setFormStatus('idle')}
                      className="mt-4 px-5 py-2 bg-brand-blue text-white text-xs font-bold font-display uppercase tracking-wider rounded"
                    >
                      Send Another Enquiry
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleEnquirySubmit} className="space-y-4 text-xs">
                    {formStatus === 'error' && (
                      <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded flex items-start gap-2">
                        <span className="material-symbols-outlined text-[18px] shrink-0">error</span>
                        <span>{formError}</span>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block font-semibold text-graphite mb-1">Full Name *</label>
                        <input
                          type="text"
                          required
                          placeholder="Enter your name"
                          value={enquiryForm.name}
                          onChange={(e) => setEnquiryForm({ ...enquiryForm, name: e.target.value })}
                          className="w-full px-3 py-2.5 border border-border-neutral rounded bg-surface-white focus:outline-none focus:border-brand-blue"
                        />
                      </div>

                      <div>
                        <label className="block font-semibold text-graphite mb-1">Phone Number *</label>
                        <input
                          type="tel"
                          required
                          placeholder="Enter your phone number"
                          value={enquiryForm.phone}
                          onChange={(e) => setEnquiryForm({ ...enquiryForm, phone: e.target.value })}
                          className="w-full px-3 py-2.5 border border-border-neutral rounded bg-surface-white focus:outline-none focus:border-brand-blue"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block font-semibold text-graphite mb-1">Email Address *</label>
                        <input
                          type="email"
                          required
                          placeholder="Enter your email address"
                          value={enquiryForm.email}
                          onChange={(e) => setEnquiryForm({ ...enquiryForm, email: e.target.value })}
                          className="w-full px-3 py-2.5 border border-border-neutral rounded bg-surface-white focus:outline-none focus:border-brand-blue"
                        />
                      </div>

                      <div>
                        <label className="block font-semibold text-graphite mb-1">Project Location (Optional)</label>
                        <input
                          type="text"
                          placeholder="Enter city or project location"
                          value={enquiryForm.pinCode}
                          onChange={(e) => setEnquiryForm({ ...enquiryForm, pinCode: e.target.value })}
                          className="w-full px-3 py-2.5 border border-border-neutral rounded bg-surface-white focus:outline-none focus:border-brand-blue"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block font-semibold text-graphite mb-1">What is your enquiry about?</label>
                      <select
                        value={enquiryForm.serviceCategory}
                        onChange={(e) => setEnquiryForm({ ...enquiryForm, serviceCategory: e.target.value })}
                        className="w-full px-3 py-2.5 border border-border-neutral rounded bg-surface-white focus:outline-none focus:border-brand-blue"
                      >
                        <option value="General Question">General Question</option>
                        <option value="Service Enquiry">Service Enquiry</option>
                        <option value="Project / Quote Request">Project / Quote Request</option>
                        <option value="Vendor / Supplier Enquiry">Vendor / Supplier Enquiry</option>
                        <option value="Marketing Partnership">Marketing Partnership</option>
                        <option value="Investor Enquiry">Investor Enquiry</option>
                        <option value="Careers">Careers</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-semibold text-graphite mb-1">Your Message *</label>
                      <textarea
                        rows="3"
                        required
                        placeholder="Tell us briefly what you need help with..."
                        value={enquiryForm.projectScope}
                        onChange={(e) => setEnquiryForm({ ...enquiryForm, projectScope: e.target.value })}
                        className="w-full px-3 py-2.5 border border-border-neutral rounded bg-surface-white focus:outline-none focus:border-brand-blue"
                      />
                    </div>

                    <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <span className="text-[11px] text-soft-grey">
                        Call Timings: {COMPANY_INFO.supportHours}
                      </span>
                      <button
                        type="submit"
                        disabled={formStatus === 'loading'}
                        className="inline-flex items-center justify-center gap-2 px-6 py-2.5 bg-brand-blue hover:bg-brand-blue-hover text-white font-semibold text-xs rounded transition-colors shadow-xs disabled:opacity-50"
                      >
                        {formStatus === 'loading' ? 'Submitting...' : 'Submit Enquiry'}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
};

export default Home;
