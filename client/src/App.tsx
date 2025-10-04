import { Switch, Route, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import NotFound from "@/pages/not-found";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import Home from "@/pages/home";
import TrainingPrograms from "@/pages/training-programs";
import TrainingProgramDetails from "@/pages/training-program-details";
import ServiceDetails from "@/pages/service-details";
import VerifyCertificate from "@/pages/verify-certificate";
import Contact from "@/pages/contact";
import AboutUs from "@/pages/about";
import AdminDashboard from "@/pages/admin";
import CreateService from "@/pages/admin/create-service";
import EditService from "@/pages/admin/edit-service";
import CreateTrainingProgram from "@/pages/admin/create-training-program";
import EditTrainingProgram from "@/pages/admin/edit-training-program";
import CreateParticipant from "@/pages/admin/create-participant";
import EditParticipant from "@/pages/admin/edit-participant";
import CreateCertificate from "@/pages/admin/create-certificate";
import EditCertificate from "@/pages/admin/edit-certificate";
import CreateTest from "@/pages/admin/tests/create-test";
import EditTest from "@/pages/admin/tests/edit-test";
import DeleteConfirmation from "@/pages/admin/delete-confirmation";
import ParticipantLogin from "@/pages/participant-login";
import ParticipantRegister from "@/pages/participant-register";
import DashboardOverview from "@/pages/participant/dashboard-overview";
import MyPrograms from "@/pages/participant/my-programs";
import CertificatesList from "@/pages/participant/certificates-list";
import TestsList from "@/pages/participant/tests-list";
import LearningProgress from "@/pages/participant/learning-progress";
import Resources from "@/pages/participant/resources";
import Support from "@/pages/participant/support";
import AccountSettings from "@/pages/participant/account-settings";
import TakeTest from "@/pages/participant/take-test";
import ForgotPassword from "@/pages/participant/forgot-password";
import ResetPassword from "@/pages/participant/reset-password";
import VerifyOTP from "@/pages/verify-otp";
import { useEffect } from "react";

function Router() {
  const [location, setLocation] = useLocation();
  const isAdminRoute = location.startsWith('/admin');
  const isParticipantRoute = location.startsWith('/participant');
  
  useEffect(() => {
    if (window.routeCache) {
      window.routeCache.currentPath = location;
    }
    
    window.scrollTo(0, 0);
    
    const path = window.location.pathname;
    if (path !== '/' && path !== location) {
      setLocation(path);
    }
  }, [location, setLocation]);
  
  if (isAdminRoute) {
    return (
      <div className="min-h-screen min-h-screen-dynamic">
        <main id="main-content" className="flex-grow">
          <Switch>
            <Route path="/admin" component={AdminDashboard} />
            <Route path="/admin/services/create" component={CreateService} />
            <Route path="/admin/services/edit/:id" component={EditService} />
            <Route path="/admin/training-programs/create" component={CreateTrainingProgram} />
            <Route path="/admin/training-programs/edit/:id" component={EditTrainingProgram} />
            <Route path="/admin/participants/create" component={CreateParticipant} />
            <Route path="/admin/participants/edit/:id" component={EditParticipant} />
            <Route path="/admin/certificates/create" component={CreateCertificate} />
            <Route path="/admin/certificates/edit/:id" component={EditCertificate} />
            <Route path="/admin/tests/create" component={CreateTest} />
            <Route path="/admin/tests/edit/:id" component={EditTest} />
            <Route path="/admin/delete/:type/:id" component={DeleteConfirmation} />
            <Route component={AdminDashboard} />
          </Switch>
        </main>
      </div>
    );
  }

  if (isParticipantRoute) {
    return (
      <div className="min-h-screen min-h-screen-dynamic">
        <main id="main-content" className="flex-grow">
          <Switch>
            <Route path="/participant/login" component={ParticipantLogin} />
            <Route path="/participant/register" component={ParticipantRegister} />
            <Route path="/participant/forgot-password" component={ForgotPassword} />
            <Route path="/participant/reset-password" component={ResetPassword} />
            <Route path="/participant/dashboard" component={DashboardOverview} />
            <Route path="/participant/programs" component={MyPrograms} />
            <Route path="/participant/tests" component={TestsList} />
            <Route path="/participant/certificates" component={CertificatesList} />
            <Route path="/participant/progress" component={LearningProgress} />
            <Route path="/participant/resources" component={Resources} />
            <Route path="/participant/support" component={Support} />
            <Route path="/participant/settings" component={AccountSettings} />
            <Route path="/participant/take-test/:testId/:enrollmentId" component={TakeTest} />
            <Route component={ParticipantLogin} />
          </Switch>
        </main>
      </div>
    );
  }
  
  return (
    <div className="flex flex-col min-h-screen min-h-screen-dynamic">
      <Header />
      <main id="main-content" className="flex-grow">
        <Switch>
          <Route path="/" component={Home} />
          <Route path="/about" component={AboutUs} />
          <Route path="/training-programs" component={TrainingPrograms} />
          <Route path="/training-programs/:id" component={TrainingProgramDetails} />
          <Route path="/services/:id" component={ServiceDetails} />
          <Route path="/verify-certificate/:certificateId?/:participantName?" component={VerifyCertificate} />
          <Route path="/verify-otp/:email" component={VerifyOTP} />
          <Route path="/contact" component={Contact} />
          <Route component={NotFound} />
        </Switch>
      </main>
      <Footer />
    </div>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Router />
    </QueryClientProvider>
  );
}

export default App;
