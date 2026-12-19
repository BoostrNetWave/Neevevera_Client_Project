import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { FiLoader } from 'react-icons/fi';
import api from '../services/api';
import DynamicPageRenderer from '../components/DynamicPageRenderer';
import NotFound from './NotFound';

const DynamicPage = () => {
  const { slug } = useParams();
  const [page, setPage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let active = true;
    const loadPage = async () => {
      try {
        const res = await api.get(`/pages/public/${encodeURIComponent(slug)}`);
        if (!active) return;
        if (res.data?.success && res.data?.data) {
          setPage(res.data.data);
          setNotFound(false);
        } else {
          setNotFound(true);
        }
      } catch {
        if (active) setNotFound(true);
      } finally {
        if (active) setLoading(false);
      }
    };
    loadPage();
    return () => {
      active = false;
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center bg-[#FAF9F6] text-[#0A2540]">
        <div className="flex items-center gap-2 text-sm font-medium">
          <FiLoader className="animate-spin" size={18} />
          <span>Loading page...</span>
        </div>
      </div>
    );
  }

  if (notFound || !page) {
    return <NotFound />;
  }

  return (
    <>
      <Helmet>
        <title>{page.title} | Neevevara Private Limited</title>
        {page.metaDescription && <meta name="description" content={page.metaDescription} />}
      </Helmet>
      <DynamicPageRenderer sections={page.sections} pageSlug={page.slug} />
    </>
  );
};

export default DynamicPage;
