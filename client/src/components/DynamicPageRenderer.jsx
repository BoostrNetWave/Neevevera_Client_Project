import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FiArrowRight, FiCheckCircle, FiExternalLink, FiLoader } from 'react-icons/fi';
import api from '../services/api';

function renderSafeButton(button, variant = 'primary') {
  if (!button || !button.label || !button.target) return null;

  const baseClass =
    variant === 'secondary'
      ? 'inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-white border border-[#CBD5E1] hover:border-[#0A2540] text-[#0A2540] text-sm font-semibold rounded-xs transition-colors'
      : 'inline-flex items-center justify-center gap-2 px-6 py-3 bg-[#0A2540] hover:bg-[#073660] text-white text-sm font-semibold rounded-xs transition-colors';

  const target = String(button.target).trim();
  const lowered = target.toLowerCase();
  if (lowered.startsWith('javascript:') || lowered.startsWith('data:') || lowered.startsWith('vbscript:')) {
    return null;
  }

  if (button.linkType === 'external') {
    if (!/^https?:\/\//i.test(target)) return null;
    return (
      <a href={target} target="_blank" rel="noopener noreferrer" className={baseClass}>
        <span>{button.label}</span>
        <FiExternalLink size={14} />
      </a>
    );
  }

  const internalTo = button.linkType === 'enquiry'
    ? (target.startsWith('/enquiry') ? target : '/enquiry')
    : (target.startsWith('/') ? target : `/${target}`);

  return (
    <Link to={internalTo} className={baseClass}>
      <span>{button.label}</span>
      <FiArrowRight size={14} />
    </Link>
  );
}

function renderParagraphs(text) {
  if (!text) return null;
  return String(text)
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((para, idx) => (
      <p key={idx} className="text-sm sm:text-base text-[#334155] leading-relaxed whitespace-pre-line">
        {para}
      </p>
    ));
}

const CustomFormSection = ({ section, pageSlug, preview = false }) => {
  const fields = Array.isArray(section.formFields) ? section.formFields : [];
  const [values, setValues] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    for (const f of fields) {
      const val = String(values[f.id] || '').trim();
      if (f.required && !val) {
        setError(`Please fill in "${f.label}".`);
        return;
      }
      if (val && f.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
        setError(`Please enter a valid email for "${f.label}".`);
        return;
      }
    }

    if (preview || !pageSlug) {
      setSuccessMsg(
        section.successMessage ||
          'Preview mode: on the published page this submits directly to Admin & sends an email notification.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post(`/pages/public/${encodeURIComponent(pageSlug)}/submit`, {
        sectionId: section.id,
        values,
      });
      setSuccessMsg(
        res.data?.message ||
          section.successMessage ||
          'Thank you! Your submission has been received.'
      );
      setValues({});
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to submit right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="py-10 sm:py-14 bg-[#FAF9F6] border-b border-[#E2E8F0]">
      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white border border-[#D8D8D2] rounded-sm p-6 sm:p-8 shadow-2xs space-y-5">
          {(section.heading || section.subheading || section.body) && (
            <div className="space-y-1.5 border-b border-[#E2E8F0] pb-4">
              {section.subheading && (
                <p className="text-xs font-semibold uppercase tracking-wider text-[#07558F]">
                  {section.subheading}
                </p>
              )}
              {section.heading && (
                <h2 className="font-display text-2xl font-bold text-[#0A2540]">
                  {section.heading}
                </h2>
              )}
              {section.body && (
                <p className="text-sm text-[#475569] leading-relaxed whitespace-pre-line">
                  {section.body}
                </p>
              )}
            </div>
          )}

          {successMsg ? (
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xs text-emerald-800 text-sm flex items-start gap-2.5">
              <FiCheckCircle className="shrink-0 mt-0.5" size={18} />
              <div className="space-y-2">
                <p className="font-medium">{successMsg}</p>
                <button
                  type="button"
                  onClick={() => setSuccessMsg('')}
                  className="text-xs font-semibold text-[#07558F] hover:underline"
                >
                  Submit another response
                </button>
              </div>
            </div>
          ) : fields.length === 0 ? (
            <p className="text-sm text-[#64748B]">Form fields are not configured yet.</p>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xs text-xs sm:text-sm text-red-700">
                  {error}
                </div>
              )}

              {fields.map((field) => {
                const val = values[field.id] || '';
                const inputCls =
                  'w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBD5E1] rounded-xs focus:outline-none focus:border-[#0A2540]';
                return (
                  <div key={field.id}>
                    <label className="block text-xs sm:text-sm font-semibold text-[#0A2540] mb-1">
                      {field.label}{' '}
                      {field.required && <span className="text-red-600">*</span>}
                    </label>
                    {field.type === 'textarea' ? (
                      <textarea
                        rows={4}
                        value={val}
                        onChange={(e) => setValues((p) => ({ ...p, [field.id]: e.target.value }))}
                        placeholder={field.placeholder || ''}
                        className={inputCls}
                      />
                    ) : field.type === 'select' ? (
                      <select
                        value={val}
                        onChange={(e) => setValues((p) => ({ ...p, [field.id]: e.target.value }))}
                        className={inputCls}
                      >
                        <option value="">{field.placeholder || 'Select an option'}</option>
                        {(field.options || []).map((opt, oi) => (
                          <option key={oi} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type={field.type === 'phone' ? 'tel' : field.type || 'text'}
                        value={val}
                        onChange={(e) => setValues((p) => ({ ...p, [field.id]: e.target.value }))}
                        placeholder={field.placeholder || ''}
                        className={inputCls}
                      />
                    )}
                  </div>
                );
              })}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 px-6 bg-[#0A2540] hover:bg-[#073660] disabled:opacity-60 text-white text-sm font-semibold rounded-xs transition-colors inline-flex items-center justify-center gap-2"
              >
                {submitting && <FiLoader className="animate-spin" size={15} />}
                <span>{section.submitLabel || 'Submit Form'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
};

const DynamicPageRenderer = ({ sections = [], pageSlug = '', preview = false }) => {
  if (!Array.isArray(sections) || sections.length === 0) {
    return (
      <div className="py-16 px-4 text-center text-sm text-[#64748B]">
        This page has no sections added yet.
      </div>
    );
  }

  return (
    <div className="w-full bg-[#FAF9F6] text-[#111822]">
      {sections.map((section) => {
        const key = section.id || `${section.type}-${section.heading}`;

        if (section.type === 'hero') {
          const hasImage = Boolean(section.imageUrl);
          return (
            <section key={key} className="bg-[#0A2540] text-white py-12 sm:py-16 border-b border-[#163659]">
              <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className={`grid grid-cols-1 ${hasImage ? 'lg:grid-cols-12' : ''} gap-8 items-center`}>
                  <div className={hasImage ? 'lg:col-span-7 space-y-4' : 'max-w-3xl space-y-4'}>
                    {section.subheading && (
                      <p className="text-xs font-semibold uppercase tracking-wider text-blue-200">
                        {section.subheading}
                      </p>
                    )}
                    {section.heading && (
                      <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight">
                        {section.heading}
                      </h1>
                    )}
                    {section.body && (
                      <p className="text-sm sm:text-base text-slate-200 leading-relaxed whitespace-pre-line">
                        {section.body}
                      </p>
                    )}
                    {(section.button?.label || section.secondaryButton?.label) && (
                      <div className="flex flex-wrap gap-3 pt-2">
                        {section.button?.label && section.button?.target && (
                          <span className="inline-block">
                            {section.button.linkType === 'external' ? (
                              /^https?:\/\//i.test(section.button.target) && (
                                <a
                                  href={section.button.target}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-2 px-6 py-3 bg-white text-[#0A2540] hover:bg-slate-100 text-sm font-semibold rounded-xs transition-colors"
                                >
                                  <span>{section.button.label}</span>
                                  <FiExternalLink size={14} />
                                </a>
                              )
                            ) : (
                              <Link
                                to={section.button.linkType === 'enquiry' ? '/enquiry' : (section.button.target.startsWith('/') ? section.button.target : `/${section.button.target}`)}
                                className="inline-flex items-center gap-2 px-6 py-3 bg-white text-[#0A2540] hover:bg-slate-100 text-sm font-semibold rounded-xs transition-colors"
                              >
                                <span>{section.button.label}</span>
                                <FiArrowRight size={14} />
                              </Link>
                            )}
                          </span>
                        )}
                        {renderSafeButton(section.secondaryButton, 'secondary')}
                      </div>
                    )}
                  </div>

                  {hasImage && (
                    <div className="lg:col-span-5">
                      <img
                        src={section.imageUrl}
                        alt={section.imageAlt || section.heading || 'Hero visual'}
                        className="w-full h-64 sm:h-80 object-cover rounded-sm border border-[#1E3F66]"
                      />
                    </div>
                  )}
                </div>
              </div>
            </section>
          );
        }

        if (section.type === 'text') {
          return (
            <section key={key} className="py-10 sm:py-14 bg-white border-b border-[#E2E8F0]">
              <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
                {section.subheading && (
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#07558F]">
                    {section.subheading}
                  </p>
                )}
                {section.heading && (
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0A2540]">
                    {section.heading}
                  </h2>
                )}
                <div className="space-y-4">{renderParagraphs(section.body)}</div>
                {section.button?.label && section.button?.target && (
                  <div className="pt-2">{renderSafeButton(section.button, 'primary')}</div>
                )}
              </div>
            </section>
          );
        }

        if (section.type === 'image_text') {
          const isRight = section.imagePosition === 'right';
          return (
            <section key={key} className="py-10 sm:py-14 bg-[#FAF9F6] border-b border-[#E2E8F0]">
              <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                  <div className={`lg:col-span-6 ${isRight ? 'lg:order-2' : 'lg:order-1'}`}>
                    {section.imageUrl ? (
                      <img
                        src={section.imageUrl}
                        alt={section.imageAlt || section.heading || 'Section image'}
                        className="w-full aspect-16/10 object-cover rounded-sm border border-[#D8D8D2] bg-white"
                      />
                    ) : (
                      <div className="w-full aspect-16/10 bg-[#F1F5F9] border border-[#E2E8F0] rounded-sm flex items-center justify-center text-xs text-[#64748B]">
                        Image not set
                      </div>
                    )}
                  </div>
                  <div className={`lg:col-span-6 space-y-4 ${isRight ? 'lg:order-1' : 'lg:order-2'}`}>
                    {section.subheading && (
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#07558F]">
                        {section.subheading}
                      </p>
                    )}
                    {section.heading && (
                      <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0A2540]">
                        {section.heading}
                      </h2>
                    )}
                    <div className="space-y-3">{renderParagraphs(section.body)}</div>
                    {section.button?.label && section.button?.target && (
                      <div className="pt-2">{renderSafeButton(section.button, 'primary')}</div>
                    )}
                  </div>
                </div>
              </div>
            </section>
          );
        }

        if (section.type === 'gallery') {
          const imgs = Array.isArray(section.images) ? section.images : [];
          return (
            <section key={key} className="py-10 sm:py-14 bg-white border-b border-[#E2E8F0]">
              <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
                {(section.heading || section.subheading) && (
                  <div className="max-w-3xl space-y-1.5">
                    {section.subheading && (
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#07558F]">
                        {section.subheading}
                      </p>
                    )}
                    {section.heading && (
                      <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0A2540]">
                        {section.heading}
                      </h2>
                    )}
                  </div>
                )}

                {imgs.length === 0 ? (
                  <p className="text-sm text-[#64748B]">No images added to this gallery yet.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                    {imgs.map((img, i) => (
                      <figure key={i} className="bg-[#FAF9F6] border border-[#E2E8F0] rounded-sm overflow-hidden">
                        <img
                          src={img.url}
                          alt={img.caption || section.heading || `Gallery image ${i + 1}`}
                          className="w-full aspect-4/3 object-cover"
                        />
                        {img.caption && (
                          <figcaption className="px-3.5 py-2.5 text-xs text-[#475569]">
                            {img.caption}
                          </figcaption>
                        )}
                      </figure>
                    ))}
                  </div>
                )}
              </div>
            </section>
          );
        }

        if (section.type === 'cards') {
          const cards = Array.isArray(section.cards) ? section.cards : [];
          return (
            <section key={key} className="py-10 sm:py-14 bg-[#FAF9F6] border-b border-[#E2E8F0]">
              <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
                {(section.heading || section.subheading || section.body) && (
                  <div className="max-w-3xl space-y-2">
                    {section.subheading && (
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#07558F]">
                        {section.subheading}
                      </p>
                    )}
                    {section.heading && (
                      <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0A2540]">
                        {section.heading}
                      </h2>
                    )}
                    {section.body && <p className="text-sm text-[#475569]">{section.body}</p>}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {cards.map((card, i) => (
                    <div key={i} className="bg-white border border-[#D8D8D2] rounded-sm overflow-hidden flex flex-col justify-between">
                      <div>
                        {card.imageUrl && (
                          <img
                            src={card.imageUrl}
                            alt={card.title || `Card ${i + 1}`}
                            className="w-full aspect-16/10 object-cover border-b border-[#E2E8F0]"
                          />
                        )}
                        <div className="p-5 space-y-2">
                          {card.title && (
                            <h3 className="font-display text-lg font-bold text-[#0A2540]">{card.title}</h3>
                          )}
                          {card.description && (
                            <p className="text-sm text-[#475569] leading-relaxed whitespace-pre-line">
                              {card.description}
                            </p>
                          )}
                        </div>
                      </div>
                      {card.button?.label && card.button?.target && (
                        <div className="px-5 pb-5 pt-1">
                          {renderSafeButton(card.button, 'secondary')}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </section>
          );
        }

        if (section.type === 'cta') {
          return (
            <section key={key} className="py-12 sm:py-16 bg-[#0A2540] text-white border-b border-[#163659]">
              <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="space-y-2 max-w-2xl">
                  {section.subheading && (
                    <p className="text-xs font-semibold uppercase tracking-wider text-blue-200">
                      {section.subheading}
                    </p>
                  )}
                  {section.heading && (
                    <h2 className="font-display text-2xl sm:text-3xl font-bold">{section.heading}</h2>
                  )}
                  {section.body && (
                    <p className="text-sm sm:text-base text-slate-200 whitespace-pre-line">{section.body}</p>
                  )}
                </div>

                {section.button?.label && section.button?.target && (
                  <div className="shrink-0">
                    {section.button.linkType === 'external' ? (
                      /^https?:\/\//i.test(section.button.target) && (
                        <a
                          href={section.button.target}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 px-6 py-3 bg-white text-[#0A2540] hover:bg-slate-100 text-sm font-semibold rounded-xs transition-colors"
                        >
                          <span>{section.button.label}</span>
                          <FiExternalLink size={14} />
                        </a>
                      )
                    ) : (
                      <Link
                        to={section.button.linkType === 'enquiry' ? '/enquiry' : (section.button.target.startsWith('/') ? section.button.target : `/${section.button.target}`)}
                        className="inline-flex items-center gap-2 px-6 py-3 bg-white text-[#0A2540] hover:bg-slate-100 text-sm font-semibold rounded-xs transition-colors"
                      >
                        <span>{section.button.label}</span>
                        <FiArrowRight size={14} />
                      </Link>
                    )}
                  </div>
                )}
              </div>
            </section>
          );
        }

        if (section.type === 'form') {
          return (
            <CustomFormSection
              key={key}
              section={section}
              pageSlug={pageSlug}
              preview={preview}
            />
          );
        }

        return null;
      })}
    </div>
  );
};

export default DynamicPageRenderer;
