import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { RTIProvider } from './context/RTIContext';
import { AppealReviewPage } from './pages/AppealReviewPage';
import { AuthorityPage } from './pages/AuthorityPage';
import { CheckReplyPage } from './pages/CheckReplyPage';
import { DashboardPage } from './pages/DashboardPage';
import { DraftPage } from './pages/DraftPage';
import { FilingApplicantPage } from './pages/FilingApplicantPage';
import { FilingDocumentsPage } from './pages/FilingDocumentsPage';
import { FilingPaymentPage } from './pages/FilingPaymentPage';
import { FilingReviewPage } from './pages/FilingReviewPage';
import { FilingSubmitPage } from './pages/FilingSubmitPage';
import { HelpPage } from './pages/HelpPage';
import { HomePage } from './pages/HomePage';
import { HowItWorksPage } from './pages/HowItWorksPage';
import { ReadyToFilePage } from './pages/ReadyToFilePage';
import { ReplyCheckPage } from './pages/ReplyCheckPage';
import { RequestDetailPage } from './pages/RequestDetailPage';
import { SuitabilityPage } from './pages/SuitabilityPage';

export function App() {
  return (
    <RTIProvider>
      <BrowserRouter>
        <Layout>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/suitability" element={<SuitabilityPage />} />
            <Route path="/authority" element={<AuthorityPage />} />
            <Route path="/draft" element={<DraftPage />} />
            {/* The quality-check step was removed: old links go straight to filing. */}
            <Route path="/quality-check" element={<Navigate to="/ready-to-file" replace />} />
            <Route path="/ready-to-file" element={<ReadyToFilePage />} />

            <Route path="/filing/dashboard" element={<DashboardPage />} />
            <Route path="/filing/:id/applicant" element={<FilingApplicantPage />} />
            <Route path="/filing/:id/documents" element={<FilingDocumentsPage />} />
            <Route path="/filing/:id/payment" element={<FilingPaymentPage />} />
            <Route path="/filing/:id/review" element={<FilingReviewPage />} />
            <Route path="/filing/:id/submit" element={<FilingSubmitPage />} />
            <Route path="/filing/:id/reply" element={<ReplyCheckPage />} />
            <Route path="/filing/:id/appeal" element={<AppealReviewPage />} />
            <Route path="/filing/:id" element={<RequestDetailPage />} />
            <Route path="/check-reply" element={<CheckReplyPage />} />

            <Route path="/how-it-works" element={<HowItWorksPage />} />
            <Route path="/help" element={<HelpPage />} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
      </BrowserRouter>
    </RTIProvider>
  );
}

export default App;
