import { useEffect, useMemo, useState } from 'react';
import api from '../services/api';
import { COMPANY_INFO } from '../utils/companyInfo';
import { CompanyContext } from './CompanyContextStore';

function mergeCompanyInfo(live) {
  if (!live) return COMPANY_INFO;

  const hqAddress = live.address || COMPANY_INFO.hq.fullAddress;
  const hqCityLine =
    live.city || live.state || live.pinCode
      ? `${live.city || 'Bhubaneswar'}${live.state ? `, ${live.state}` : ''}${live.pinCode ? ` – ${live.pinCode}` : ''}`
      : COMPANY_INFO.hq.cityLine;

  const phonesList = Array.isArray(live.phones) && live.phones.filter(Boolean).length > 0
    ? live.phones.filter(Boolean)
    : live.phone
    ? [live.phone]
    : COMPANY_INFO.hq.phones;

  const primaryPhone = phonesList[0] || COMPANY_INFO.hq.phones[0];
  const primaryEmail = live.email || COMPANY_INFO.email;
  const websiteUrl = live.website || COMPANY_INFO.website;
  const websiteLabel =
    live.websiteLabel ||
    (websiteUrl ? websiteUrl.replace(/^https?:\/\//i, '').replace(/\/+$/, '') : COMPANY_INFO.websiteLabel);

  const defaultBranches = COMPANY_INFO.branches;
  const mergedBranches =
    Array.isArray(live.branches) && live.branches.length > 0
      ? live.branches.map((b, idx) => {
          const fallback = defaultBranches.find((d) => d.id === b.id) || defaultBranches[idx] || {};
          const rawPhones = Array.isArray(b.phones)
            ? b.phones.filter((p) => p && p.value && String(p.value).trim())
            : [];
          const normalizedPhones =
            rawPhones.length > 0
              ? rawPhones.map((p) => ({
                  label: p.label || 'Phone',
                  value: String(p.value).trim(),
                  href: `tel:${String(p.value).replace(/\s+/g, '')}`,
                }))
              : fallback.phones || [];
          const fullAddress = String(b.fullAddress || '').trim() || fallback.fullAddress || '';
          return {
            ...fallback,
            id: b.id || fallback.id || `branch-${idx}`,
            badge: b.badge || fallback.badge || 'REGIONAL OFFICE',
            title: b.title || fallback.title || 'Regional Office',
            accentClass: fallback.accentClass || 'text-[#07558F]',
            footerTitleKey: fallback.footerTitleKey || '',
            fullAddress,
            addressLines: fullAddress
              ? fullAddress.split(',').map((s) => s.trim()).filter(Boolean)
              : fallback.addressLines || [],
            description: b.description !== undefined ? b.description : fallback.description || '',
            email: b.email || fallback.email || primaryEmail,
            directionsUrl: b.directionsUrl || fallback.directionsUrl || '',
            phones: normalizedPhones,
          };
        })
      : defaultBranches;

  return {
    ...COMPANY_INFO,
    name: live.name || COMPANY_INFO.name,
    shortName: live.shortName || COMPANY_INFO.shortName,
    tagline: live.tagline || '',
    logoLight: live.logoLight || '',
    logoDark: live.logoDark || '',
    email: primaryEmail,
    secondaryEmail: live.secondaryEmail || '',
    phone: primaryPhone,
    website: websiteUrl,
    websiteLabel,
    whatsappNumber: String(live.whatsappNumber || COMPANY_INFO.whatsappNumber).replace(/\D/g, ''),
    supportHours: live.supportHours || COMPANY_INFO.supportHours,
    footerDescription: live.footerDescription || '',
    copyrightText: live.copyrightText || '',
    social: {
      linkedin: live.social?.linkedin || '',
      instagram: live.social?.instagram || '',
      facebook: live.social?.facebook || '',
      youtube: live.social?.youtube || '',
      twitter: live.social?.twitter || '',
    },
    branches: mergedBranches,
    hq: {
      ...COMPANY_INFO.hq,
      title: live.headquarters || COMPANY_INFO.hq.title,
      addressLine1: live.address || COMPANY_INFO.hq.addressLine1,
      addressLine2: live.city || live.state ? '' : COMPANY_INFO.hq.addressLine2,
      cityLine: hqCityLine,
      fullAddress:
        live.address && (live.city || live.state || live.pinCode)
          ? [live.address, hqCityLine].filter(Boolean).join(', ')
          : hqAddress,
      phones: phonesList,
      email: primaryEmail,
      mapEmbedUrl: live.mapEmbedUrl || COMPANY_INFO.hq.mapEmbedUrl,
      directionsUrl: live.directionsUrl || COMPANY_INFO.hq.directionsUrl,
    },
  };
}

export const CompanyProvider = ({ children }) => {
  const [rawCompany, setRawCompany] = useState(null);

  const refreshCompany = async () => {
    try {
      const res = await api.get('/company');
      if (res.data?.success && res.data?.data) {
        setRawCompany(res.data.data);
      }
    } catch {
      // Keep fallback COMPANY_INFO when CompanyInfo singleton is unseeded
    }
  };

  useEffect(() => {
    let active = true;
    api
      .get('/company')
      .then((res) => {
        if (active && res.data?.success && res.data?.data) {
          setRawCompany(res.data.data);
        }
      })
      .catch(() => {
        // Fallback defaults apply cleanly
      });
    return () => {
      active = false;
    };
  }, []);

  const value = useMemo(
    () => ({
      company: mergeCompanyInfo(rawCompany),
      rawCompany,
      refreshCompany,
    }),
    [rawCompany]
  );

  return <CompanyContext.Provider value={value}>{children}</CompanyContext.Provider>;
};
