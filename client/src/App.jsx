import { useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { HelmetProvider } from 'react-helmet-async'

// Layout
import Layout from './components/layout/Layout'
import ScrollToTop from './components/ScrollToTop';
import AdminLayout from './components/admin/AdminLayout'
import { CompanyProvider } from './context/CompanyContext'

// Phase 1 — Public Pages
import Home from './pages/Home'
import About from './pages/About'
import Services from './pages/Services'
import ServiceDetail from './pages/ServiceDetail'
import SubServiceDetail from './pages/SubServiceDetail'
import Projects from './pages/Projects'
import ProjectDetail from './pages/ProjectDetail'
import Gallery from './pages/Gallery'
import Team from './pages/Team'
import Testimonials from './pages/Testimonials'
import Careers from './pages/Careers'
import JobDetail from './pages/JobDetail'
import Application from './pages/Application'
import Insights from './pages/Insights'
import ArticleDetail from './pages/ArticleDetail'
import Newsletter from './pages/Newsletter'
import Podcast from './pages/Podcast'
import Contact from './pages/Contact'
import Enquiry from './pages/Enquiry'
import Search from './pages/Search'
import Vendors from './pages/Vendors'
import VendorDashboard from './pages/VendorDashboard'
import CustomerPortal from './pages/CustomerPortal'
import CustomerDashboard from './pages/CustomerDashboard'
import Research from './pages/Research'
import Estimate from './pages/Estimate'
import Partners from './pages/Partners'
import InvestorEnquiry from './pages/InvestorEnquiry'
import DynamicPage from './pages/DynamicPage'
import BookInspection from './pages/BookInspection'
import InspectionStatus from './pages/InspectionStatus'
import Terms from './pages/legal/Terms'
import Privacy from './pages/legal/Privacy'
import RefundPolicy from './pages/legal/RefundPolicy'
import PartnerTerms from './pages/legal/PartnerTerms'
import NotFound from './pages/NotFound'

// Phase 3 — Admin Pages
import AdminLogin        from './pages/admin/Login'
import AdminDashboard    from './pages/admin/Dashboard'
import AdminHome         from './pages/admin/Home'
import AdminPages        from './pages/admin/Pages'
import AdminCompany      from './pages/admin/Company'
import AdminServices     from './pages/admin/Services'
import AdminProjects     from './pages/admin/Projects'
import AdminGallery      from './pages/admin/Gallery'
import AdminTeam         from './pages/admin/Team'
import AdminTestimonials from './pages/admin/Testimonials'
import AdminCareers      from './pages/admin/Careers'
import AdminBlog         from './pages/admin/Insights'   // file is Insights.jsx, route is /admin/blog
import AdminPodcast      from './pages/admin/Podcast'
import AdminMedia        from './pages/admin/Media'
import AdminEnquiries    from './pages/admin/Enquiries'
import AdminVendors      from './pages/admin/Vendors'
import AdminTenders      from './pages/admin/Tenders'
import AdminTenderDetail from './pages/admin/TenderDetail'
import AdminVendorApplications from './pages/admin/VendorApplications'
import AdminVendorProjects from './pages/admin/VendorProjects'
import AdminVendorProjectDetail from './pages/admin/VendorProjectDetail'
import AdminVendorPayments from './pages/admin/VendorPayments'
import AdminCustomers from './pages/admin/Customers'
import AdminCustomerProjects from './pages/admin/CustomerProjects'
import AdminCustomerProjectDetail from './pages/admin/CustomerProjectDetail'
import AdminCustomerPayments from './pages/admin/CustomerPayments'
import AdminBusinessDocuments from './pages/admin/BusinessDocuments'
import AdminNewsletter   from './pages/admin/Newsletter'
import AdminUsers        from './pages/admin/Users'
import AdminApplications from './pages/admin/Applications'
import AdminServiceAreas from './pages/admin/ServiceAreas'
import AdminDsrRates        from './pages/admin/DsrRates'
import AdminSiteInspections from './pages/admin/SiteInspections'
import AdminFieldInspections from './pages/admin/FieldInspections'
import AdminResearchers     from './pages/admin/Researchers'
import AdminMarketingPartners from './pages/admin/MarketingPartners'

import { trackIncomingReferral } from './utils/referralTracking'

const ProtectedRoute = ({ children }) => {
  const authed = localStorage.getItem('admin_authed');
  const token = localStorage.getItem('admin_token');
  const cookieOnly = import.meta.env.PROD && window.location.protocol === 'https:';
  if (!authed || (!cookieOnly && !token)) {
    return <Navigate to="/admin/login" replace />
  }
  return children
}

const App = () => {
  // Capture ?ref=NV-XXXX on any incoming link and establish 60-day server cookie (first-touch wins)
  useEffect(() => {
    trackIncomingReferral();
  }, []);

  return (
  <HelmetProvider>
    <CompanyProvider>
      <BrowserRouter>
        <ScrollToTop />

        <Routes>
          <Route path="/" element={<Layout />}>
            {/* Phase 1 — Public Website */}
            <Route index element={<Home />} />
            <Route path="about" element={<About />} />
            <Route path="services" element={<Services />} />
            <Route path="services/:slug" element={<ServiceDetail />} />
            <Route path="services/:slug/:subSlug" element={<SubServiceDetail />} />
            <Route path="capabilities" element={<Navigate to="/services" replace />} />
            <Route path="projects" element={<Projects />} />
            <Route path="projects/:slug" element={<ProjectDetail />} />
            <Route path="gallery" element={<Gallery />} />
            <Route path="team" element={<Team />} />
            <Route path="testimonials" element={<Testimonials />} />
            <Route path="careers" element={<Careers />} />
            <Route path="careers/:slug" element={<JobDetail />} />
            <Route path="careers/:slug/apply" element={<Application />} />
            <Route path="insights" element={<Insights />} />
            <Route path="insights/:slug" element={<ArticleDetail />} />
            <Route path="newsletter" element={<Newsletter />} />
            <Route path="podcast" element={<Podcast />} />
            <Route path="contact" element={<Contact />} />
            <Route path="enquiry" element={<Enquiry />} />
            <Route path="search" element={<Search />} />
            <Route path="vendors" element={<Vendors />} />
            <Route path="vendors/login" element={<Navigate to="/vendors?mode=login" replace />} />
            <Route path="vendors/dashboard" element={<VendorDashboard />} />
            <Route path="customer" element={<CustomerPortal />} />
            <Route path="customer/login" element={<Navigate to="/customer" replace />} />
            <Route path="customer/dashboard" element={<CustomerDashboard />} />
            <Route path="freelancers" element={<Vendors />} />
            <Route path="research" element={<Research />} />
            <Route path="estimate" element={<Estimate />} />
            <Route path="estimate/items" element={<Estimate />} />
            <Route path="partners" element={<Partners />} />
            <Route path="partners/verify" element={<Partners />} />
            <Route path="investor-enquiry" element={<InvestorEnquiry />} />
            <Route path="book-inspection" element={<BookInspection />} />
            <Route path="book-inspection/status" element={<InspectionStatus />} />
            <Route path="field/inspections" element={<Navigate to="/admin/field-inspections" replace />} />
            <Route path="book-inspection/status/:bookingRef" element={<InspectionStatus />} />
            <Route path="site-inspection" element={<Navigate to="/book-inspection" replace />} />
            <Route path="site-inspection/status" element={<Navigate to="/book-inspection/status" replace />} />
            <Route path="site-inspection/status/:bookingRef" element={<InspectionStatus />} />

            {/* Legal Pages */}
            <Route path="terms" element={<Terms />} />
            <Route path="terms-and-conditions" element={<Navigate to="/terms" replace />} />
            <Route path="privacy" element={<Privacy />} />
            <Route path="privacy-policy" element={<Navigate to="/privacy" replace />} />
            <Route path="refund-policy" element={<RefundPolicy />} />
            <Route path="cancellation-policy" element={<Navigate to="/refund-policy" replace />} />
            <Route path="partner-terms" element={<PartnerTerms />} />

            {/* Published CMS Dynamic Pages */}
            <Route path=":slug" element={<DynamicPage />} />

            <Route path="*" element={<NotFound />} />
          </Route>

          {/* Phase 3 — Admin CMS */}
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route path="/admin" element={<ProtectedRoute><AdminLayout /></ProtectedRoute>}>
            {/* Dashboard */}
            <Route index element={<AdminDashboard />} />

            {/* Content */}
            <Route path="home"          element={<AdminHome />} />
            <Route path="pages"         element={<AdminPages />} />
            <Route path="company"       element={<AdminCompany />} />
            <Route path="services"      element={<AdminServices />} />
            <Route path="projects"      element={<AdminProjects />} />
            <Route path="gallery"       element={<AdminGallery />} />
            <Route path="media"         element={<AdminMedia />} />
            <Route path="team"          element={<AdminTeam />} />
            <Route path="testimonials"  element={<AdminTestimonials />} />

            {/* Publishing */}
            <Route path="blog"          element={<AdminBlog />} />
            <Route path="podcast"       element={<AdminPodcast />} />
            <Route path="newsletter"    element={<AdminNewsletter />} />

            {/* Interactions */}
            <Route path="enquiries"     element={<AdminEnquiries />} />
            <Route path="dsr"           element={<AdminDsrRates />} />
            <Route path="careers"       element={<AdminCareers />} />
            <Route path="applications"  element={<AdminApplications />} />
            <Route path="vendors"       element={<AdminVendors />} />
            <Route path="tenders"       element={<AdminTenders />} />
            <Route path="tenders/:id"   element={<AdminTenderDetail />} />
            <Route path="vendor-applications" element={<AdminVendorApplications />} />
            <Route path="vendor-projects" element={<AdminVendorProjects />} />
            <Route path="vendor-projects/:id" element={<AdminVendorProjectDetail />} />
            <Route path="vendor-payments" element={<AdminVendorPayments />} />
            <Route path="customers"     element={<AdminCustomers />} />
            <Route path="customer-projects" element={<AdminCustomerProjects />} />
            <Route path="customer-projects/:id" element={<AdminCustomerProjectDetail />} />
            <Route path="customer-payments" element={<AdminCustomerPayments />} />
            <Route path="documents"     element={<AdminBusinessDocuments />} />
            <Route path="researchers"   element={<AdminResearchers />} />
            <Route path="marketing-partners" element={<AdminMarketingPartners />} />
            <Route path="service-areas" element={<AdminServiceAreas />} />
            <Route path="site-inspections" element={<AdminSiteInspections />} />
            <Route path="field-inspections" element={<AdminFieldInspections />} />

            {/* System */}
            <Route path="users"         element={<AdminUsers />} />

            {/* Legacy alias — /admin/insights redirects to /admin/blog */}
            <Route path="insights"      element={<Navigate to="/admin/blog" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </CompanyProvider>
  </HelmetProvider>
  )
}

export default App
