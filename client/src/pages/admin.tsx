import { useState, useEffect } from 'react';
import { Link } from 'wouter';
import { useQuery, useMutation } from '@tanstack/react-query';
import { queryClient, getQueryFn } from '@/lib/queryClient';
import { 
  deleteService, 
  deleteTrainingProgram,
  getAllParticipants, deleteParticipant,
  getAllCertificates, deleteCertificate, downloadCertificate,
  getAllContacts, updateContactStatus, deleteContact,
  getAllTests, deleteTest,
  getPendingOfflinePayments, verifyOfflinePayment, rejectOfflinePayment,
  getAllEnrollments, updateEnrollmentStatus
} from '@/lib/cloudflare-api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Plus, Pencil, Trash2, Download, CheckCircle, XCircle, Clock, Building2, GraduationCap, Users, Award, MessageSquare, LogOut, LayoutDashboard, Menu, X, ClipboardList, CreditCard, BookOpen, Mail, FileText, DollarSign, AlertCircle, PlusCircle, ChevronLeft, ChevronRight, FileDown } from 'lucide-react';
import { formatDate, formatDateTime } from '@/lib/utils';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Filter, Search } from 'lucide-react';
import type { Service, TrainingProgram, Participant, Certificate, Contact } from '@shared/schema';
import EnrollmentManager from './admin/enrollment-manager';
import { exportToCSV, formatDateForCSV, formatDateTimeForCSV } from '@/lib/csv-export';
import { ParticipantEnrollmentDialog } from '@/components/ui/participant-enrollment-dialog';

// Dashboard stats type
interface DashboardStats {
  totalParticipants: number;
  activeEnrollments: number;
  completedTrainings: number;
  pendingPayments: number;
  totalRevenue: number;
  certificatesIssued: number;
  pendingRegistrations: number;
  recentActivities: any[];
}

// Dashboard stats data from API
interface DashboardStatsData {
  enrollments?: {
    total?: number;
    active?: number;
    completed?: number;
    pending?: number;
  };
  payments?: {
    pending?: number;
  };
  recentActivity?: any[];
}

// Navigation items for the sidebar
const navigationItems = [
  {
    id: 'overview',
    label: 'Overview',
    icon: LayoutDashboard,
  },
  {
    id: 'services',
    label: 'Services',
    icon: Building2,
  },
  {
    id: 'training',
    label: 'Training Programs',
    icon: GraduationCap,
  },
  {
    id: 'participants',
    label: 'Participants',
    icon: Users,
  },
  {
    id: 'enrollments',
    label: 'Enrollments',
    icon: BookOpen,
  },
  {
    id: 'certificates',
    label: 'Certificates',
    icon: Award,
  },
  {
    id: 'tests',
    label: 'Tests',
    icon: ClipboardList,
  },
  {
    id: 'payments',
    label: 'Payments',
    icon: CreditCard,
  },
  {
    id: 'contacts',
    label: 'Contacts',
    icon: MessageSquare,
  },
];

export default function AdminDashboard() {
  const { toast } = useToast();
  const [apiCode, setApiCode] = useState('');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  
  // Get section from URL query parameter
  const urlParams = new URLSearchParams(window.location.search);
  const sectionParam = urlParams.get('section');
  const [activeSection, setActiveSection] = useState(sectionParam || 'overview');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [dashboardStats, setDashboardStats] = useState<DashboardStats>({
    totalParticipants: 0,
    activeEnrollments: 0,
    completedTrainings: 0,
    pendingPayments: 0,
    totalRevenue: 0,
    certificatesIssued: 0,
    pendingRegistrations: 0,
    recentActivities: []
  });

  // Authentication handler
  const handleAuthenticate = () => {
    const validApiCode = import.meta.env.VITE_API_CODE;
    console.log('Attempting authentication...', {
      entered: apiCode.substring(0, 10) + '...',
      expected: validApiCode ? validApiCode.substring(0, 10) + '...' : 'NOT SET'
    });
    
    if (!validApiCode) {
      toast({
        title: "Configuration Error",
        description: "VITE_API_CODE environment variable is not set. Please restart the server.",
        variant: "destructive",
      });
      return;
    }
    
    if (apiCode === validApiCode) {
      setIsAuthenticated(true);
      // Store API code in sessionStorage for use in API calls
      sessionStorage.setItem('admin_api_code', apiCode);
      
      // Generate and set CSRF token for admin session
      const csrfToken = Array.from(crypto.getRandomValues(new Uint8Array(32)))
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');
      document.cookie = `csrf_token=${csrfToken}; SameSite=Strict; Path=/; Max-Age=86400`;
      
      fetchDashboardStats(apiCode);
      toast({
        title: "Authentication successful",
        description: "You are now logged in as admin",
      });
    } else {
      console.error('API code mismatch');
      toast({
        title: "Authentication failed",
        description: "Invalid API code",
        variant: "destructive",
      });
    }
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    setApiCode('');
    // Clear stored API code
    sessionStorage.removeItem('admin_api_code');
    // Clear CSRF token
    document.cookie = 'csrf_token=; SameSite=Strict; Path=/; Max-Age=0';
    // Reset dashboard stats on logout
    setDashboardStats({
      totalParticipants: 0,
      activeEnrollments: 0,
      completedTrainings: 0,
      pendingPayments: 0,
      totalRevenue: 0,
      certificatesIssued: 0,
      pendingRegistrations: 0,
      recentActivities: []
    });
  };

  // Check for stored API code on mount to maintain session
  useEffect(() => {
    const storedCode = sessionStorage.getItem('admin_api_code');
    if (storedCode && storedCode === import.meta.env.VITE_API_CODE) {
      setIsAuthenticated(true);
      setApiCode(storedCode);
      
      // Ensure CSRF token exists for admin session
      const cookies = document.cookie.split(';');
      const hasCSRF = cookies.some(cookie => cookie.trim().startsWith('csrf_token='));
      if (!hasCSRF) {
        // Regenerate CSRF token if missing
        const csrfToken = Array.from(crypto.getRandomValues(new Uint8Array(32)))
          .map(b => b.toString(16).padStart(2, '0'))
          .join('');
        document.cookie = `csrf_token=${csrfToken}; SameSite=Strict; Path=/; Max-Age=86400`;
      }
      
      fetchDashboardStats(storedCode);
    }
  }, []);

  const fetchDashboardStats = async (code: string) => {
    try {
      const headers = { 'X-API-Code': code };

      // Fetch all data in parallel
      const [participantsRes, enrollmentsRes, paymentsRes, certificatesRes] = await Promise.all([
        fetch('/api/participants', { headers }).then(res => res.ok ? res.json() : Promise.reject(new Error('Failed to fetch participants'))),
        fetch('/api/enrollments', { headers }).then(res => res.ok ? res.json() : Promise.reject(new Error('Failed to fetch enrollments'))),
        fetch('/api/payments/offline/pending', { headers }).then(res => res.ok ? res.json() : Promise.reject(new Error('Failed to fetch pending payments'))),
        fetch('/api/certificates', { headers }).then(res => res.ok ? res.json() : Promise.reject(new Error('Failed to fetch certificates')))
      ]);

      const stats = {
        totalParticipants: participantsRes.success ? participantsRes.data.filter((p: any) => p.email_verified).length : 0,
        activeEnrollments: enrollmentsRes.success ? enrollmentsRes.data.filter((e: any) => e.enrollment_status === 'enrolled').length : 0,
        completedTrainings: enrollmentsRes.success ? enrollmentsRes.data.filter((e: any) => e.enrollment_status === 'completed').length : 0,
        pendingPayments: paymentsRes.success ? paymentsRes.data.length : 0,
        totalRevenue: enrollmentsRes.success ? enrollmentsRes.data
          .filter((e: any) => e.payment_status === 'succeeded' || e.payment_status === 'verified')
          .reduce((sum: number, e: any) => sum + (e.amount || 0), 0) : 0,
        certificatesIssued: certificatesRes.success ? certificatesRes.data.length : 0,
        pendingRegistrations: participantsRes.success ? participantsRes.data.filter((p: any) => !p.email_verified).length : 0,
        recentActivities: enrollmentsRes.success ? enrollmentsRes.data
          .sort((a: any, b: any) => new Date(b.enrolled_at).getTime() - new Date(a.enrolled_at).getTime())
          .slice(0, 5)
          .map((e: any) => ({
            id: e.id,
            participant: e.participant_name,
            program: e.program_title,
            status: e.enrollment_status,
            date: new Date(e.enrolled_at).toLocaleDateString()
          })) : []
      };

      setDashboardStats(stats);
    } catch (error) {
      console.error('Failed to fetch dashboard stats:', error);
      toast({
        title: "Error loading dashboard stats",
        description: "Could not retrieve statistics. Please try again later.",
        variant: "destructive",
      });
    }
  };

  // Handle navigation item click - close mobile menu
  const handleNavigationClick = (sectionId: string) => {
    setActiveSection(sectionId);
    setIsMobileMenuOpen(false);
    // Refetch stats if navigating back to overview after potential changes
    if (sectionId === 'overview' && isAuthenticated) {
      fetchDashboardStats(apiCode);
    }
  };

  // Close mobile menu when clicking outside
  const handleOverlayClick = () => {
    setIsMobileMenuOpen(false);
  };

  // If not authenticated, show login form
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardHeader className="space-y-1">
            <CardTitle className="text-2xl font-bold text-center">Admin Login</CardTitle>
            <CardDescription className="text-center">
              Enter your API code to access the dashboard
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="space-y-2">
                <label htmlFor="apiCode">API Code</label>
                <input
                  id="apiCode"
                  type="password"
                  value={apiCode}
                  onChange={(e) => setApiCode(e.target.value)}
                  placeholder="Enter API code..."
                  data-testid="input-api-code"
                  className="w-full p-2 border rounded"
                />
              </div>
            </div>
          </CardContent>
          <div className="p-6 pt-0">
            <Button 
              onClick={handleAuthenticate} 
              className="w-full"
              data-testid="button-authenticate"
            >
              Sign In
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  // Render active section content
  const renderActiveContent = () => {
    switch (activeSection) {
      case 'overview':
        return <OverviewDashboard stats={dashboardStats} />;
      case 'services':
        return <ServiceManager />;
      case 'training':
        return <TrainingProgramManager />;
      case 'participants':
        return <ParticipantManager />;
      case 'enrollments':
        return <EnrollmentManager />;
      case 'certificates':
        return <CertificateManager />;
      case 'tests':
        return <TestManager />;
      case 'payments':
        return <PaymentManager />;
      case 'contacts':
        return <ContactManager />;
      default:
        return <OverviewDashboard stats={dashboardStats} />;
    }
  };

  return (
    <div className="flex min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Mobile Menu Overlay */}
      {isMobileMenuOpen && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 z-40 md:hidden"
          onClick={handleOverlayClick}
        />
      )}

      {/* Sidebar */}
      <div className={`
        fixed inset-y-0 left-0 z-50 w-64 bg-white dark:bg-gray-800 shadow-lg transform transition-transform duration-300 ease-in-out
        md:translate-x-0 md:static md:z-0
        ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'}
      `}>
        {/* Logo/Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-gray-700">
          <div>
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">
              Bhumi Admin
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              Management Dashboard
            </p>
          </div>
          {/* Close button for mobile */}
          <button
            onClick={() => setIsMobileMenuOpen(false)}
            className="md:hidden p-2 rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700"
            data-testid="button-close-menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="p-4 space-y-2">
          {navigationItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => handleNavigationClick(item.id)}
                data-testid={`nav-${item.id}`}
                className={`w-full flex items-center space-x-3 px-4 py-3 rounded-lg text-left transition-colors ${
                  activeSection === item.id
                    ? 'bg-blue-100 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400'
                    : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
                }`}
              >
                <Icon className="h-5 w-5 flex-shrink-0" />
                <span className="font-medium">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Logout */}
        <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800">
          <button
            onClick={handleLogout}
            data-testid="button-logout"
            className="w-full flex items-center space-x-3 px-4 py-3 rounded-lg text-left text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
          >
            <LogOut className="h-5 w-5 flex-shrink-0" />
            <span className="font-medium">Sign Out</span>
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col md:ml-0">
        {/* Top Header */}
        <div className="bg-white dark:bg-gray-800 shadow-sm border-b border-gray-200 dark:border-gray-700 px-4 sm:px-6 lg:px-8 py-4 sm:py-6">
          <div className="flex items-center justify-between">
            {/* Mobile menu button */}
            <button
              onClick={() => setIsMobileMenuOpen(true)}
              className="md:hidden p-2 rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700 mr-4"
              data-testid="button-hamburger"
            >
              <Menu className="h-6 w-6" />
            </button>

            <div className="flex-1">
              <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">
                {navigationItems.find(item => item.id === activeSection)?.label || 'Dashboard'}
              </h2>
              <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-1">
                Manage your {activeSection === 'overview' ? 'business overview' : activeSection}
              </p>
            </div>
          </div>
        </div>

        {/* Page Content */}
        <div className="flex-1 p-4 sm:p-6 lg:p-8 overflow-auto">
          {renderActiveContent()}
        </div>
      </div>
    </div>
  );
}

// Overview Dashboard Component
function OverviewDashboard({ stats }: { stats: DashboardStats }) {
  // Fetch other data needed for overview statistics if not already fetched or available in stats
  const { data: programs } = useQuery<{ data: TrainingProgram[] }>({
    queryKey: ['/api/training-programs'],
    staleTime: 10000,
    queryFn: getQueryFn({ on401: "throw", authenticate: true }),
  });
  const { data: certificates } = useQuery<{ data: Certificate[] }>({
    queryKey: ['/api/certificates'],
    staleTime: 10000,
    queryFn: getQueryFn({ on401: "throw", authenticate: true }),
  });
  const { data: contacts } = useQuery<{ data: Contact[] }>({
    queryKey: ['/api/contacts'],
    staleTime: 10000,
    queryFn: getQueryFn({ on401: "throw", authenticate: true }),
  });
  const { toast } = useToast();
  const [selectedTab, setSelectedTab] = useState('overview');

  // Query for dashboard statistics
  const { data: dashboardStatsData } = useQuery<DashboardStatsData>({
    queryKey: ['/api/admin/stats'],
    queryFn: getQueryFn({ on401: "throw", authenticate: true }),
    refetchInterval: 30000, // Refresh every 30 seconds
    retry: false, // Don't retry if endpoint doesn't exist yet
  });

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Statistics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Programs
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{programs?.data?.length || 0}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Active training programs
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Enrollments
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{dashboardStatsData?.enrollments?.total || 0}</div>
            <p className="text-xs text-muted-foreground mt-1">
              <span className="text-blue-600">{dashboardStatsData?.enrollments?.active || 0} active</span>
              {' · '}
              <span className="text-green-600">{dashboardStatsData?.enrollments?.completed || 0} completed</span>
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Certificates Issued
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{certificates?.data?.length || 0}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Total certificates issued
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Pending Actions
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-600">{ (dashboardStatsData?.payments?.pending || 0) + (dashboardStatsData?.enrollments?.pending || 0)}</div>
            <p className="text-xs text-muted-foreground mt-1">
              {dashboardStatsData?.payments?.pending || 0} payments · {dashboardStatsData?.enrollments?.pending || 0} enrollments
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Quick Actions</CardTitle>
          <CardDescription>Common administrative tasks</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Button 
              variant="outline" 
              className="h-auto py-4 flex flex-col items-start"
              onClick={() => setSelectedTab('enrollments')}
            >
              <CheckCircle className="h-5 w-5 mb-2 text-green-600" />
              <span className="font-semibold">Mark Training Complete</span>
              <span className="text-xs text-muted-foreground">Enable test access</span>
            </Button>

            <Button 
              variant="outline" 
              className="h-auto py-4 flex flex-col items-start"
              onClick={() => setSelectedTab('payments')}
            >
              <DollarSign className="h-5 w-5 mb-2 text-blue-600" />
              <span className="font-semibold">Verify Payments</span>
              <span className="text-xs text-muted-foreground">{dashboardStatsData?.payments?.pending || 0} pending</span>
            </Button>

            <Button 
              variant="outline" 
              className="h-auto py-4 flex flex-col items-start"
              onClick={() => setSelectedTab('training')}
            >
              <PlusCircle className="h-5 w-5 mb-2 text-purple-600" />
              <span className="font-semibold">Create Program</span>
              <span className="text-xs text-muted-foreground">Add training program</span>
            </Button>

            <Button 
              variant="outline" 
              className="h-auto py-4 flex flex-col items-start"
              onClick={() => setSelectedTab('certificates')}
            >
              <Award className="h-5 w-5 mb-2 text-yellow-600" />
              <span className="font-semibold">View Certificates</span>
              <span className="text-xs text-muted-foreground">{certificates?.data?.length || 0} issued</span>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Recent Activity */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Enrollments</CardTitle>
          <CardDescription>Latest enrollments and completions</CardDescription>
        </CardHeader>
        <CardContent>
          {dashboardStatsData?.recentActivity && dashboardStatsData.recentActivity.length > 0 ? (
            <div className="space-y-4">
              {dashboardStatsData.recentActivity.slice(0, 5).map((activity: any, idx: number) => (
                <div key={idx} className="flex items-start gap-3 pb-3 border-b last:border-0">
                  <div className="p-2 rounded-full bg-blue-100 dark:bg-blue-900">
                    <Users className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{activity.participant_name}</p>
                    <p className="text-xs text-muted-foreground">{activity.program_title}</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {new Date(activity.enrolled_at).toLocaleDateString()} · {activity.enrollment_status}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No recent activity</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// Services Manager Component
function ServiceManager() {
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 9;

  // Query services
  const { data: services, isLoading } = useQuery<{ data: Service[] }>({
    queryKey: ['/api/services'],
    staleTime: 10000,
    queryFn: getQueryFn({ on401: "throw", authenticate: true }),
  });

  // Delete service mutation
  const deleteServiceMutation = useMutation({
    mutationFn: deleteService,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/services'] });
      toast({
        title: "Service deleted",
        description: "The service has been successfully deleted",
      });
    },
    onError: (error) => {
      toast({
        title: "Error deleting service",
        description: error instanceof Error ? error.message : "An unknown error occurred",
        variant: "destructive",
      });
    }
  });

  // Filter services based on search term
  const allServices = services?.data || [];
  const filteredServices = allServices.filter((service: Service) => {
    if (!searchTerm) return true;
    const searchLower = searchTerm.toLowerCase();
    return (
      service.title?.toLowerCase().includes(searchLower) ||
      service.description?.toLowerCase().includes(searchLower)
    );
  });

  // Pagination calculations
  const totalPages = Math.ceil(filteredServices.length / ITEMS_PER_PAGE);
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const endIndex = startIndex + ITEMS_PER_PAGE;
  const paginatedServices = filteredServices.slice(startIndex, endIndex);

  // Reset to page 1 when search term changes
  const handleSearch = (value: string) => {
    setSearchTerm(value);
    setCurrentPage(1);
  };

  // Clamp currentPage when totalPages changes
  useEffect(() => {
    if (currentPage > totalPages && totalPages > 0) {
      setCurrentPage(totalPages);
    }
  }, [totalPages, currentPage]);

  // Export to CSV handler
  const handleExportCSV = () => {
    try {
      const exportData = filteredServices.map(service => ({
        id: service.id,
        title: service.title,
        description: service.description,
        icon: service.icon,
        features: Array.isArray(service.features) ? service.features.join('; ') : service.features
      }));

      exportToCSV({
        filename: `services_${new Date().toISOString().split('T')[0]}`,
        headers: ['ID', 'Title', 'Description', 'Icon', 'Features'],
        data: exportData,
        dataKeys: ['id', 'title', 'description', 'icon', 'features']
      });

      toast({
        title: "Export successful",
        description: `Exported ${exportData.length} services to CSV`,
      });
    } catch (error) {
      toast({
        title: "Export failed",
        description: error instanceof Error ? error.message : "Failed to export data",
        variant: "destructive",
      });
    }
  };

  // Loading state
  if (isLoading) {
    return (
      <div className="flex justify-center py-10">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h2 className="text-2xl font-bold">Manage Services</h2>
        <div className="flex gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-80">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              type="text"
              placeholder="Search services..."
              value={searchTerm}
              onChange={(e) => handleSearch(e.target.value)}
              className="pl-10"
            />
          </div>
          <Button 
            variant="outline" 
            onClick={handleExportCSV}
            disabled={filteredServices.length === 0}
          >
            <FileDown className="h-4 w-4 mr-2" />
            Export
          </Button>
          <Link href="/admin/services/create">
            <Button data-testid="button-add-service">
              <Plus className="h-4 w-4 mr-2" />
              Add
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {paginatedServices.map((service: Service) => (
          <Card key={service.id} className="overflow-hidden">
            <CardHeader>
              <CardTitle className="flex justify-between items-start">
                <span>{service.title}</span>
                <div className="flex space-x-2">
                  <Link href={`/admin/services/edit/${service.id}`}>
                    <Button variant="ghost" size="icon" data-testid={`button-edit-service-${service.id}`}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                  </Link>
                  <Link href={`/admin/delete/service/${service.id}`}>
                    <Button variant="ghost" size="icon" data-testid={`button-delete-service-${service.id}`}>
                      <Trash2 className="h-4 w-4 text-red-500" />
                    </Button>
                  </Link>
                </div>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-gray-500 truncate">{service.description}</p>
              <div className="mt-2">
                <h4 className="text-sm font-medium">Features:</h4>
                <ul className="text-sm pl-5 list-disc mt-1">
                  {Array.isArray(service.features) 
                    ? service.features.slice(0, 3).map((feature, index) => (
                        <li key={index}>{feature}</li>
                      ))
                    : typeof service.features === 'string' &&
                      JSON.parse(service.features as string).slice(0, 3).map((feature: string, index: number) => (
                        <li key={index}>{feature}</li>
                      ))
                  }
                  {((Array.isArray(service.features) && service.features.length > 3) ||
                    (typeof service.features === 'string' && JSON.parse(service.features as string).length > 3)) && (
                    <li>...</li>
                  )}
                </ul>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {paginatedServices.length === 0 && (
        <Card>
          <CardContent className="py-12 text-center">
            <Building2 className="mx-auto h-12 w-12 text-gray-400" />
            <h3 className="mt-4 text-sm font-medium text-gray-900">
              {searchTerm ? `No services found matching "${searchTerm}"` : 'No services found'}
            </h3>
            <p className="mt-2 text-sm text-gray-500">
              Get started by creating a new service.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t pt-4">
          <div className="text-sm text-gray-600">
            Showing {startIndex + 1} to {Math.min(endIndex, filteredServices.length)} of {filteredServices.length} services
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
              disabled={currentPage === 1}
            >
              <ChevronLeft className="h-4 w-4" />
              Previous
            </Button>
            <div className="text-sm">
              Page {currentPage} of {totalPages}
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
              disabled={currentPage === totalPages}
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

// Training Programs Manager Component - NO DIALOGS, FULL PAGE NAVIGATION
function TrainingProgramManager() {
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 9;

  // Query training programs
  const { data: programs, isLoading } = useQuery<{ data: TrainingProgram[] }>({
    queryKey: ['/api/training-programs'],
    staleTime: 10000,
    queryFn: getQueryFn({ on401: "throw", authenticate: true }),
  });

  // Delete training program mutation
  const deleteProgramMutation = useMutation({
    mutationFn: deleteTrainingProgram,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/training-programs'] });
      toast({
        title: "Training program deleted",
        description: "The training program has been successfully deleted",
      });
    },
    onError: (error) => {
      toast({
        title: "Error deleting training program",
        description: error instanceof Error ? error.message : "An unknown error occurred",
        variant: "destructive",
      });
    }
  });

  // Filter programs based on search term
  const allPrograms = programs?.data || [];
  const filteredPrograms = allPrograms.filter((program: TrainingProgram) => {
    if (!searchTerm) return true;
    const searchLower = searchTerm.toLowerCase();
    return (
      program.title?.toLowerCase().includes(searchLower) ||
      program.category?.toLowerCase().includes(searchLower) ||
      program.description?.toLowerCase().includes(searchLower)
    );
  });

  // Pagination calculations
  const totalPages = Math.ceil(filteredPrograms.length / ITEMS_PER_PAGE);
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const endIndex = startIndex + ITEMS_PER_PAGE;
  const paginatedPrograms = filteredPrograms.slice(startIndex, endIndex);

  // Reset to page 1 when search term changes
  const handleSearch = (value: string) => {
    setSearchTerm(value);
    setCurrentPage(1);
  };

  // Clamp currentPage when totalPages changes
  useEffect(() => {
    if (currentPage > totalPages && totalPages > 0) {
      setCurrentPage(totalPages);
    }
  }, [totalPages, currentPage]);

  // Export to CSV handler
  const handleExportCSV = () => {
    try {
      const exportData = filteredPrograms.map(program => ({
        id: program.id,
        title: program.title,
        slug: program.slug,
        category: program.category,
        duration: program.duration,
        description: program.description,
        online_price: program.online_price || program.price,
        offline_price: program.offline_price,
        delivery_mode: program.delivery_mode
      }));

      exportToCSV({
        filename: `training_programs_${new Date().toISOString().split('T')[0]}`,
        headers: ['ID', 'Title', 'Slug', 'Category', 'Duration', 'Description', 'Online Price', 'Offline Price', 'Delivery Mode'],
        data: exportData,
        dataKeys: ['id', 'title', 'slug', 'category', 'duration', 'description', 'online_price', 'offline_price', 'delivery_mode']
      });

      toast({
        title: "Export successful",
        description: `Exported ${exportData.length} training programs to CSV`,
      });
    } catch (error) {
      toast({
        title: "Export failed",
        description: error instanceof Error ? error.message : "Failed to export data",
        variant: "destructive",
      });
    }
  };

  // Loading state
  if (isLoading) {
    return (
      <div className="flex justify-center py-10">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h2 className="text-2xl font-bold">Manage Training Programs</h2>
        <div className="flex gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-80">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              type="text"
              placeholder="Search programs..."
              value={searchTerm}
              onChange={(e) => handleSearch(e.target.value)}
              className="pl-10"
            />
          </div>
          <Button 
            variant="outline" 
            onClick={handleExportCSV}
            disabled={filteredPrograms.length === 0}
          >
            <FileDown className="h-4 w-4 mr-2" />
            Export
          </Button>
          <Link href="/admin/training-programs/create">
            <Button data-testid="button-add-program">
              <Plus className="h-4 w-4 mr-2" />
              Add
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {paginatedPrograms.map((program: TrainingProgram) => (
          <Card key={program.id} className="overflow-hidden">
            <CardHeader>
              <CardTitle className="flex justify-between items-start">
                <span>{program.title}</span>
                <div className="flex space-x-2">
                  <Link href={`/admin/training-programs/edit/${program.id}`}>
                    <Button variant="ghost" size="icon" data-testid={`button-edit-program-${program.id}`}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                  </Link>
                  <Link href={`/admin/delete/training-program/${program.id}`}>
                    <Button variant="ghost" size="icon" data-testid={`button-delete-program-${program.id}`}>
                      <Trash2 className="h-4 w-4 text-red-500" />
                    </Button>
                  </Link>
                </div>
              </CardTitle>
              <CardDescription>{program.category}</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-gray-500 truncate">{program.description}</p>
              <div className="mt-2 space-y-1">
                <p className="text-sm"><span className="font-medium">Duration:</span> {program.duration}</p>
                <p className="text-sm"><span className="font-medium">Online:</span> ₹{program.online_price || program.price}</p>
                {program.offline_price && (
                  <p className="text-sm"><span className="font-medium">Offline:</span> ₹{program.offline_price}</p>
                )}
                <div className="flex items-center gap-2 mt-2">
                  <Badge variant={program.delivery_mode === 'online' ? 'default' : 'secondary'}>
                    {program.delivery_mode === 'online' ? 'Online Only' : 
                     program.delivery_mode === 'offline' ? 'Offline Only' : 'Both'}
                  </Badge>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {paginatedPrograms.length === 0 && (
        <Card>
          <CardContent className="py-12 text-center">
            <GraduationCap className="mx-auto h-12 w-12 text-gray-400" />
            <h3 className="mt-4 text-sm font-medium text-gray-900">
              {searchTerm ? `No programs found matching "${searchTerm}"` : 'No training programs found'}
            </h3>
            <p className="mt-2 text-sm text-gray-500">
              Get started by creating a new training program.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t pt-4">
          <div className="text-sm text-gray-600">
            Showing {startIndex + 1} to {Math.min(endIndex, filteredPrograms.length)} of {filteredPrograms.length} programs
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
              disabled={currentPage === 1}
            >
              <ChevronLeft className="h-4 w-4" />
              Previous
            </Button>
            <div className="text-sm">
              Page {currentPage} of {totalPages}
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
              disabled={currentPage === totalPages}
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

// Participant Manager Component - NO DIALOGS, FULL PAGE NAVIGATION
function ParticipantManager() {
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [enrollDialogOpen, setEnrollDialogOpen] = useState(false);
  const [selectedParticipant, setSelectedParticipant] = useState<{ id: number; name: string } | null>(null);
  const ITEMS_PER_PAGE = 10;

  // Query participants
  const { data: participants, isLoading: isLoadingParticipants } = useQuery<{ data: Participant[] }>({
    queryKey: ['/api/participants'],
    staleTime: 10000,
    queryFn: getQueryFn({ on401: "throw", authenticate: true }),
  });

  // Query training programs for the dropdown
  const { data: programs } = useQuery<{ data: TrainingProgram[] }>({
    queryKey: ['/api/training-programs'],
    staleTime: 10000,
    queryFn: getQueryFn({ on401: "throw", authenticate: true }),
  });

  // Delete participant mutation
  const deleteParticipantMutation = useMutation({
    mutationFn: async (id: number) => {
      const result = await deleteParticipant(id);
      if (!result.success) {
        throw new Error(result.error || 'Failed to delete participant');
      }
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/participants'] });
      toast({
        title: "Participant deleted",
        description: "The participant has been successfully deleted",
      });
    },
    onError: (error) => {
      toast({
        title: "Error deleting participant",
        description: error instanceof Error ? error.message : "An unknown error occurred",
        variant: "destructive",
      });
    }
  });

  // Approve participant mutation
  const approveParticipantMutation = useMutation({
    mutationFn: async (id: number) => {
      const response = await fetch(`/api/participants/${id}/approve`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-API-Code': sessionStorage.getItem('admin_api_code') || import.meta.env.VITE_API_CODE || '',
        },
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to approve participant');
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/participants'] });
      toast({
        title: "Participant approved",
        description: "The participant can now login",
      });
    },
    onError: (error) => {
      toast({
        title: "Error approving participant",
        description: error instanceof Error ? error.message : "An unknown error occurred",
        variant: "destructive",
      });
    }
  });

  // Reject participant mutation
  const rejectParticipantMutation = useMutation({
    mutationFn: async (id: number) => {
      const response = await fetch(`/api/participants/${id}/reject`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-API-Code': sessionStorage.getItem('admin_api_code') || import.meta.env.VITE_API_CODE || '',
        },
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to reject participant');
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/participants'] });
      toast({
        title: "Participant rejected",
        description: "The participant has been rejected",
      });
    },
    onError: (error) => {
      toast({
        title: "Error rejecting participant",
        description: error instanceof Error ? error.message : "An unknown error occurred",
        variant: "destructive",
      });
    }
  });

  // Toggle individual selection
  const toggleSelection = (id: number) => {
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(itemId => itemId !== id) : [...prev, id]
    );
  };

  // Toggle all selection on current page
  const toggleSelectAll = () => {
    const pageIds = paginatedParticipants.map((p: any) => p.id);
    if (pageIds.every(id => selectedIds.includes(id))) {
      setSelectedIds(prev => prev.filter(id => !pageIds.includes(id)));
    } else {
      setSelectedIds(prev => Array.from(new Set([...prev, ...pageIds])));
    }
  };

  // Bulk approve selected participants
  const handleBulkApprove = async () => {
    if (selectedIds.length === 0) return;
    
    const pendingParticipants = allParticipants.filter((p: any) => 
      selectedIds.includes(p.id) && p.status === 'pending_verification'
    );
    
    if (pendingParticipants.length === 0) {
      toast({
        title: "No pending participants selected",
        description: "Please select participants with pending status",
        variant: "destructive",
      });
      return;
    }

    try {
      await Promise.all(pendingParticipants.map((p: any) => 
        approveParticipantMutation.mutateAsync(p.id)
      ));
      setSelectedIds([]);
      toast({
        title: "Bulk approval successful",
        description: `Approved ${pendingParticipants.length} participant(s)`,
      });
    } catch (error) {
      toast({
        title: "Bulk approval failed",
        description: "Some participants could not be approved",
        variant: "destructive",
      });
    }
  };

  // Bulk reject selected participants
  const handleBulkReject = async () => {
    if (selectedIds.length === 0) return;
    
    const pendingParticipants = allParticipants.filter((p: any) => 
      selectedIds.includes(p.id) && p.status === 'pending_verification'
    );
    
    if (pendingParticipants.length === 0) {
      toast({
        title: "No pending participants selected",
        description: "Please select participants with pending status",
        variant: "destructive",
      });
      return;
    }

    try {
      await Promise.all(pendingParticipants.map((p: any) => 
        rejectParticipantMutation.mutateAsync(p.id)
      ));
      setSelectedIds([]);
      toast({
        title: "Bulk rejection successful",
        description: `Rejected ${pendingParticipants.length} participant(s)`,
      });
    } catch (error) {
      toast({
        title: "Bulk rejection failed",
        description: "Some participants could not be rejected",
        variant: "destructive",
      });
    }
  };

  // Bulk delete selected participants
  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    
    if (!confirm(`Are you sure you want to delete ${selectedIds.length} participant(s)? This action cannot be undone.`)) {
      return;
    }

    try {
      await Promise.all(selectedIds.map(id => 
        deleteParticipantMutation.mutateAsync(id)
      ));
      setSelectedIds([]);
      toast({
        title: "Bulk deletion successful",
        description: `Deleted ${selectedIds.length} participant(s)`,
      });
    } catch (error) {
      toast({
        title: "Bulk deletion failed",
        description: "Some participants could not be deleted",
        variant: "destructive",
      });
    }
  };

  // Filter participants based on search term
  const allParticipants = participants?.data || [];
  const filteredParticipants = allParticipants.filter((participant: any) => {
    if (!searchTerm) return true;
    const searchLower = searchTerm.toLowerCase();
    return (
      participant.full_name?.toLowerCase().includes(searchLower) ||
      participant.email?.toLowerCase().includes(searchLower) ||
      participant.participant_id?.toLowerCase().includes(searchLower) ||
      participant.training_program_name?.toLowerCase().includes(searchLower)
    );
  });

  // Pagination calculations
  const totalPages = Math.ceil(filteredParticipants.length / ITEMS_PER_PAGE);
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const endIndex = startIndex + ITEMS_PER_PAGE;
  const paginatedParticipants = filteredParticipants.slice(startIndex, endIndex);

  // Reset to page 1 when search term changes
  const handleSearch = (value: string) => {
    setSearchTerm(value);
    setCurrentPage(1);
  };

  // Get training program name by ID
  const getTrainingProgramName = (id: number): string => {
    const program = programs?.data?.find(p => p.id === id);
    return program ? program.title : `Program #${id}`;
  };

  // Render status badge with appropriate color
  const renderStatusBadge = (status: string) => {
    const statusColors: Record<string, string> = {
      active: 'bg-green-100 text-green-800',
      completed: 'bg-blue-100 text-blue-800',
      paused: 'bg-yellow-100 text-yellow-800',
      withdrawn: 'bg-red-100 text-red-800',
      pending_verification: 'bg-orange-100 text-orange-800',
      verified: 'bg-green-100 text-green-800',
      rejected: 'bg-red-100 text-red-800',
      registered: 'bg-blue-100 text-blue-800',
    };

    const displayText = {
      'pending_verification': 'Awaiting OTP',
      'verified': 'Email Verified',
      'active': 'Active',
      'rejected': 'Rejected',
      'completed': 'Completed',
      'paused': 'Paused',
      'withdrawn': 'Withdrawn',
      'registered': 'Registered'
    }[status] || status.charAt(0).toUpperCase() + status.slice(1).replace('_', ' ');

    return (
      <Badge className={statusColors[status] || 'bg-gray-100'}>
        {displayText}
      </Badge>
    );
  };

  // Clamp currentPage when totalPages changes
  useEffect(() => {
    if (currentPage > totalPages && totalPages > 0) {
      setCurrentPage(totalPages);
    }
  }, [totalPages, currentPage]);

  // Export to CSV handler
  const handleExportCSV = () => {
    try {
      const exportData = filteredParticipants.map((participant: any) => ({
        id: participant.id,
        participant_id: participant.participant_id,
        full_name: participant.full_name,
        email: participant.email,
        phone: participant.phone,
        training_program: participant.training_program_name || getTrainingProgramName(participant.training_program_id),
        enrollment_date: formatDateForCSV(participant.enrollment_date),
        status: participant.status,
        email_verified: participant.email_verified ? 'Yes' : 'No'
      }));

      exportToCSV({
        filename: `participants_${new Date().toISOString().split('T')[0]}`,
        headers: ['ID', 'Participant ID', 'Full Name', 'Email', 'Phone', 'Training Program', 'Enrollment Date', 'Status', 'Email Verified'],
        data: exportData,
        dataKeys: ['id', 'participant_id', 'full_name', 'email', 'phone', 'training_program', 'enrollment_date', 'status', 'email_verified']
      });

      toast({
        title: "Export successful",
        description: `Exported ${exportData.length} participants to CSV`,
      });
    } catch (error) {
      toast({
        title: "Export failed",
        description: error instanceof Error ? error.message : "Failed to export data",
        variant: "destructive",
      });
    }
  };

  // Loading state
  if (isLoadingParticipants) {
    return (
      <div className="flex justify-center py-10">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h2 className="text-2xl font-bold">Manage Participants</h2>
        <div className="flex gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-80">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              type="text"
              placeholder="Search by name, email, or ID..."
              value={searchTerm}
              onChange={(e) => handleSearch(e.target.value)}
              className="pl-10"
            />
          </div>
          <Button 
            variant="outline" 
            onClick={handleExportCSV}
            disabled={filteredParticipants.length === 0}
          >
            <FileDown className="h-4 w-4 mr-2" />
            Export
          </Button>
          <Link href="/admin/participants/create">
            <Button data-testid="button-add-participant">
              <Plus className="h-4 w-4 mr-2" />
              Add
            </Button>
          </Link>
        </div>
      </div>

      {/* Bulk Actions Bar */}
      {selectedIds.length > 0 && (
        <Card className="bg-blue-50 border-blue-200">
          <CardContent className="py-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="font-medium text-blue-900">
                  {selectedIds.length} participant(s) selected
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedIds([])}
                  className="text-blue-700 hover:text-blue-900"
                >
                  Clear selection
                </Button>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleBulkApprove}
                  className="bg-green-50 border-green-300 text-green-700 hover:bg-green-100"
                >
                  <CheckCircle className="h-4 w-4 mr-2" />
                  Bulk Approve
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleBulkReject}
                  className="bg-orange-50 border-orange-300 text-orange-700 hover:bg-orange-100"
                >
                  <XCircle className="h-4 w-4 mr-2" />
                  Bulk Reject
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleBulkDelete}
                  className="bg-red-50 border-red-300 text-red-700 hover:bg-red-100"
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Bulk Delete
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b">
              <th className="text-left py-3 px-4 w-12">
                <input
                  type="checkbox"
                  checked={paginatedParticipants.length > 0 && paginatedParticipants.every((p: any) => selectedIds.includes(p.id))}
                  onChange={toggleSelectAll}
                  className="w-4 h-4 cursor-pointer"
                />
              </th>
              <th className="text-left py-3 px-4">ID</th>
              <th className="text-left py-3 px-4">Name</th>
              <th className="text-left py-3 px-4">Training Program</th>
              <th className="text-left py-3 px-4">Enrollment Date</th>
              <th className="text-left py-3 px-4">Status</th>
              <th className="text-right py-3 px-4">Actions</th>
            </tr>
          </thead>
          <tbody>
            {paginatedParticipants.map((participant: any) => (
              <tr key={participant.id} className="border-b hover:bg-gray-50">
                <td className="py-3 px-4">
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(participant.id)}
                    onChange={() => toggleSelection(participant.id)}
                    className="w-4 h-4 cursor-pointer"
                  />
                </td>
                <td className="py-3 px-4">{participant.participant_id}</td>
                <td className="py-3 px-4">
                  <div>
                    {participant.full_name}
                    <div className="text-xs text-gray-500">{participant.email}</div>
                  </div>
                </td>
                <td className="py-3 px-4">{participant.training_program_name}</td>
                <td className="py-3 px-4">{formatDate(participant.enrollment_date)}</td>
                <td className="py-3 px-4">{renderStatusBadge(participant.status)}</td>
                <td className="py-3 px-4 text-right">
                  <div className="flex justify-end space-x-2">
                    {participant.status === 'pending_verification' ? (
                      <>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          onClick={() => approveParticipantMutation.mutate(participant.id)}
                          data-testid={`button-approve-participant-${participant.id}`}
                          title="Approve participant"
                        >
                          <CheckCircle className="h-4 w-4 text-green-600" />
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          onClick={() => rejectParticipantMutation.mutate(participant.id)}
                          data-testid={`button-reject-participant-${participant.id}`}
                          title="Reject participant"
                        >
                          <XCircle className="h-4 w-4 text-red-600" />
                        </Button>
                      </>
                    ) : (
                      <>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          onClick={() => {
                            setSelectedParticipant({ id: participant.id, name: participant.full_name });
                            setEnrollDialogOpen(true);
                          }}
                          title="Enroll in another program"
                        >
                          <PlusCircle className="h-4 w-4 text-blue-600" />
                        </Button>
                        <Link href={`/admin/participants/edit/${participant.id}`}>
                          <Button variant="ghost" size="icon" data-testid={`button-edit-participant-${participant.id}`}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                        </Link>
                        <Link href={`/admin/delete/participant/${participant.id}`}>
                          <Button variant="ghost" size="icon" data-testid={`button-delete-participant-${participant.id}`}>
                            <Trash2 className="h-4 w-4 text-red-500" />
                          </Button>
                        </Link>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {paginatedParticipants.length === 0 && (
              <tr>
                <td colSpan={7} className="py-6 text-center text-gray-500">
                  {searchTerm ? `No participants found matching "${searchTerm}"` : 'No participants found. Add one to get started.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t pt-4">
          <div className="text-sm text-gray-600">
            Showing {startIndex + 1} to {Math.min(endIndex, filteredParticipants.length)} of {filteredParticipants.length} participants
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
              disabled={currentPage === 1}
            >
              <ChevronLeft className="h-4 w-4" />
              Previous
            </Button>
            <div className="text-sm">
              Page {currentPage} of {totalPages}
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
              disabled={currentPage === totalPages}
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Enrollment Dialog */}
      {selectedParticipant && (
        <ParticipantEnrollmentDialog
          open={enrollDialogOpen}
          onOpenChange={setEnrollDialogOpen}
          participantId={selectedParticipant.id}
          participantName={selectedParticipant.name}
        />
      )}
    </div>
  );
}

// EnrollmentManager is imported from separate file at the top

// Certificate Manager Component - NO DIALOGS, FULL PAGE NAVIGATION
function CertificateManager() {
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  // Query certificates
  const { data: certificates, isLoading: isLoadingCertificates } = useQuery<{ data: Certificate[] }>({
    queryKey: ['/api/certificates'],
    staleTime: 10000,
    queryFn: getQueryFn({ on401: "throw", authenticate: true }),
  });

  // Query participants for dropdown
  const { data: participants } = useQuery<{ data: Participant[] }>({
    queryKey: ['/api/participants'],
    staleTime: 10000,
    queryFn: getQueryFn({ on401: "throw", authenticate: true }),
  });

  // Query training programs for the dropdown
  const { data: programs } = useQuery<{ data: TrainingProgram[] }>({
    queryKey: ['/api/training-programs'],
    staleTime: 10000,
  });

  // Delete certificate mutation
  const deleteCertificateMutation = useMutation({
    mutationFn: deleteCertificate,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/certificates'] });
      toast({
        title: "Certificate deleted",
        description: "The certificate has been successfully deleted",
      });
    },
    onError: (error) => {
      toast({
        title: "Error deleting certificate",
        description: error instanceof Error ? error.message : "An unknown error occurred",
        variant: "destructive",
      });
    }
  });

  // Download certificate mutation
  const downloadCertificateMutation = useMutation({
    mutationFn: downloadCertificate,
    onSuccess: (response) => {
      if (response.success && response.data?.url) {
        window.open(response.data.url, '_blank');
      } else {
        toast({
          title: "Download failed",
          description: "Certificate could not be downloaded",
          variant: "destructive",
        });
      }
    },
    onError: (error) => {
      toast({
        title: "Error downloading certificate",
        description: error instanceof Error ? error.message : "An unknown error occurred",
        variant: "destructive",
      });
    }
  });

  // Handler for downloading a certificate
  const handleDownloadCertificate = (certificateId: string) => {
    downloadCertificateMutation.mutate(certificateId);
  };

  // Check if certificate is expired
  const isCertificateExpired = (expiryDate: Date | string | null): boolean => {
    if (!expiryDate) return false;
    const expiryDateTime = expiryDate instanceof Date ? expiryDate : new Date(expiryDate);
    return expiryDateTime < new Date();
  };

  // Filter certificates based on search term
  const allCertificates = certificates?.data || [];
  const filteredCertificates = allCertificates.filter((certificate: any) => {
    if (!searchTerm) return true;
    const searchLower = searchTerm.toLowerCase();
    return (
      certificate.certificate_id?.toLowerCase().includes(searchLower) ||
      certificate.participant_name?.toLowerCase().includes(searchLower) ||
      certificate.training_program_name?.toLowerCase().includes(searchLower)
    );
  });

  // Pagination calculations
  const totalPages = Math.ceil(filteredCertificates.length / ITEMS_PER_PAGE);
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const endIndex = startIndex + ITEMS_PER_PAGE;
  const paginatedCertificates = filteredCertificates.slice(startIndex, endIndex);

  // Reset to page 1 when search term changes
  const handleSearch = (value: string) => {
    setSearchTerm(value);
    setCurrentPage(1);
  };

  // Clamp currentPage when totalPages changes
  useEffect(() => {
    if (currentPage > totalPages && totalPages > 0) {
      setCurrentPage(totalPages);
    }
  }, [totalPages, currentPage]);

  // Export to CSV handler
  const handleExportCSV = () => {
    try {
      const exportData = filteredCertificates.map((certificate: any) => ({
        id: certificate.id,
        certificate_id: certificate.certificate_id,
        participant_name: certificate.participant_name,
        training_program: certificate.training_program_name,
        issue_date: formatDateForCSV(certificate.issue_date),
        expiry_date: formatDateForCSV(certificate.expiry_date),
        expired: isCertificateExpired(certificate.expiry_date) ? 'Yes' : 'No'
      }));

      exportToCSV({
        filename: `certificates_${new Date().toISOString().split('T')[0]}`,
        headers: ['ID', 'Certificate ID', 'Participant', 'Training Program', 'Issue Date', 'Expiry Date', 'Expired'],
        data: exportData,
        dataKeys: ['id', 'certificate_id', 'participant_name', 'training_program', 'issue_date', 'expiry_date', 'expired']
      });

      toast({
        title: "Export successful",
        description: `Exported ${exportData.length} certificates to CSV`,
      });
    } catch (error) {
      toast({
        title: "Export failed",
        description: error instanceof Error ? error.message : "Failed to export data",
        variant: "destructive",
      });
    }
  };

  // Loading state
  if (isLoadingCertificates) {
    return (
      <div className="flex justify-center py-10">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h2 className="text-2xl font-bold">Manage Certificates</h2>
        <div className="flex gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-80">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              type="text"
              placeholder="Search by ID, participant, or program..."
              value={searchTerm}
              onChange={(e) => handleSearch(e.target.value)}
              className="pl-10"
            />
          </div>
          <Button 
            variant="outline" 
            onClick={handleExportCSV}
            disabled={filteredCertificates.length === 0}
          >
            <FileDown className="h-4 w-4 mr-2" />
            Export
          </Button>
          <Link href="/admin/certificates/create">
            <Button data-testid="button-add-certificate">
              <Plus className="h-4 w-4 mr-2" />
              Add
            </Button>
          </Link>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b">
              <th className="text-left py-3 px-4">Certificate ID</th>
              <th className="text-left py-3 px-4">Participant</th>
              <th className="text-left py-3 px-4">Training Program</th>
              <th className="text-left py-3 px-4">Issue Date</th>
              <th className="text-left py-3 px-4">Expiry Date</th>
              <th className="text-right py-3 px-4">Actions</th>
            </tr>
          </thead>
          <tbody>
            {paginatedCertificates.map((certificate: any) => (
              <tr key={certificate.id} className="border-b hover:bg-gray-50">
                <td className="py-3 px-4">{certificate.certificate_id}</td>
                <td className="py-3 px-4">{certificate.participant_name}</td>
                <td className="py-3 px-4">{certificate.training_program_name}</td>
                <td className="py-3 px-4">{formatDate(certificate.issue_date)}</td>
                <td className="py-3 px-4">
                  {certificate.expiry_date ? (
                    <span className={isCertificateExpired(certificate.expiry_date) ? 'text-red-500' : ''}>
                      {formatDate(certificate.expiry_date)}
                    </span>
                  ) : (
                    <span className="text-gray-500">No expiry</span>
                  )}
                </td>
                <td className="py-3 px-4 text-right">
                  <div className="flex justify-end space-x-2">
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      onClick={() => handleDownloadCertificate(certificate.certificate_id)}
                      title="Download Certificate"
                      data-testid={`button-download-certificate-${certificate.id}`}
                    >
                      <Download className="h-4 w-4 text-blue-500" />
                    </Button>
                    <Link href={`/admin/certificates/edit/${certificate.id}`}>
                      <Button variant="ghost" size="icon" data-testid={`button-edit-certificate-${certificate.id}`}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                    </Link>
                    <Link href={`/admin/delete/certificate/${certificate.id}`}>
                      <Button variant="ghost" size="icon" data-testid={`button-delete-certificate-${certificate.id}`}>
                        <Trash2 className="h-4 w-4 text-red-500" />
                      </Button>
                    </Link>
                  </div>
                </td>
              </tr>
            ))}
            {paginatedCertificates.length === 0 && (
              <tr>
                <td colSpan={6} className="py-6 text-center text-gray-500">
                  {searchTerm ? `No certificates found matching "${searchTerm}"` : 'No certificates found. Add one to get started.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t pt-4">
          <div className="text-sm text-gray-600">
            Showing {startIndex + 1} to {Math.min(endIndex, filteredCertificates.length)} of {filteredCertificates.length} certificates
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
              disabled={currentPage === 1}
            >
              <ChevronLeft className="h-4 w-4" />
              Previous
            </Button>
            <div className="text-sm">
              Page {currentPage} of {totalPages}
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
              disabled={currentPage === totalPages}
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

// Contact Manager Component - NO DIALOGS, FULL PAGE NAVIGATION  
function ContactManager() {
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  // Query contacts
  const { data: contacts, isLoading: isLoadingContacts } = useQuery<{ data: Contact[] }>({
    queryKey: ['/api/contacts'],
    staleTime: 10000,
    queryFn: getQueryFn({ on401: "throw", authenticate: true }),
  });

  // Delete contact mutation
  const deleteContactMutation = useMutation({
    mutationFn: deleteContact,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/contacts'] });
      toast({
        title: "Contact deleted",
        description: "The contact has been successfully deleted",
      });
    },
    onError: (error) => {
      toast({
        title: "Error deleting contact",
        description: error instanceof Error ? error.message : "An unknown error occurred",
        variant: "destructive",
      });
    }
  });

  // Update contact status mutation
  const updateContactStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: number, status: string }) => updateContactStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/contacts'] });
      toast({
        title: "Contact status updated",
        description: "The contact status has been successfully updated",
      });
    },
    onError: (error) => {
      toast({
        title: "Error updating contact status",
        description: error instanceof Error ? error.message : "An unknown error occurred",
        variant: "destructive",
      });
    }
  });

  // Handler for updating contact status
  const handleUpdateStatus = (id: number, status: string) => {
    updateContactStatusMutation.mutate({ id, status });
  };

  // Filter contacts based on search term
  const allContacts = contacts?.data || [];
  const filteredContacts = allContacts.filter((contact: Contact) => {
    if (!searchTerm) return true;
    const searchLower = searchTerm.toLowerCase();
    const fullName = (contact as any).full_name || contact.fullName || '';
    return (
      fullName.toLowerCase().includes(searchLower) ||
      contact.email?.toLowerCase().includes(searchLower) ||
      contact.subject?.toLowerCase().includes(searchLower)
    );
  });

  // Pagination calculations
  const totalPages = Math.ceil(filteredContacts.length / ITEMS_PER_PAGE);
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const endIndex = startIndex + ITEMS_PER_PAGE;
  const paginatedContacts = filteredContacts.slice(startIndex, endIndex);

  // Reset to page 1 when search term changes
  const handleSearch = (value: string) => {
    setSearchTerm(value);
    setCurrentPage(1);
  };

  // Clamp currentPage when totalPages changes
  useEffect(() => {
    if (currentPage > totalPages && totalPages > 0) {
      setCurrentPage(totalPages);
    }
  }, [totalPages, currentPage]);

  // Export to CSV handler
  const handleExportCSV = () => {
    try {
      const exportData = filteredContacts.map((contact: any) => ({
        id: contact.id,
        full_name: contact.full_name || contact.fullName,
        email: contact.email,
        phone: contact.phone || '',
        subject: contact.subject,
        message: contact.message,
        status: contact.status,
        created_at: formatDateTimeForCSV(contact.created_at || contact.createdAt)
      }));

      exportToCSV({
        filename: `contacts_${new Date().toISOString().split('T')[0]}`,
        headers: ['ID', 'Full Name', 'Email', 'Phone', 'Subject', 'Message', 'Status', 'Received At'],
        data: exportData,
        dataKeys: ['id', 'full_name', 'email', 'phone', 'subject', 'message', 'status', 'created_at']
      });

      toast({
        title: "Export successful",
        description: `Exported ${exportData.length} contacts to CSV`,
      });
    } catch (error) {
      toast({
        title: "Export failed",
        description: error instanceof Error ? error.message : "Failed to export data",
        variant: "destructive",
      });
    }
  };

  // Render status badge with appropriate color
  const renderStatusBadge = (status: string) => {
    const statusColors: Record<string, string> = {
      pending: 'bg-yellow-100 text-yellow-800',
      contacted: 'bg-blue-100 text-blue-800',
      resolved: 'bg-green-100 text-green-800',
      archived: 'bg-gray-100 text-gray-800',
    };

    return (
      <Badge className={statusColors[status] || 'bg-gray-100'}>
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </Badge>
    );
  };

  // Render status update buttons
  const renderStatusButtons = (contact: Contact) => {
    const statuses = ['pending', 'contacted', 'resolved', 'archived'];
    return (
      <div className="flex space-x-2">
        {statuses.map((status) => (
          <Button
            key={status}
            variant={contact.status === status ? "default" : "outline"}
            size="sm"
            onClick={() => handleUpdateStatus(contact.id, status)}
            disabled={updateContactStatusMutation.isPending}
            data-testid={`button-status-${status}-${contact.id}`}
          >
            {status.charAt(0).toUpperCase() + status.slice(1)}
          </Button>
        ))}
      </div>
    );
  };

  // Loading state
  if (isLoadingContacts) {
    return (
      <div className="flex justify-center py-10">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h2 className="text-2xl font-bold">Manage Contacts</h2>
        <div className="flex gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-80">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              type="text"
              placeholder="Search by name, email, or subject..."
              value={searchTerm}
              onChange={(e) => handleSearch(e.target.value)}
              className="pl-10"
            />
          </div>
          <Button 
            variant="outline" 
            onClick={handleExportCSV}
            disabled={filteredContacts.length === 0}
          >
            <FileDown className="h-4 w-4 mr-2" />
            Export
          </Button>
        </div>
      </div>

      <div className="space-y-4">
        {paginatedContacts.map((contact: Contact) => (
          <Card key={contact.id} className="overflow-hidden">
            <CardHeader>
              <div className="flex justify-between items-start">
                <div className="space-y-1">
                  <CardTitle className="text-lg">{(contact as any).full_name || contact.fullName}</CardTitle>
                  <p className="text-sm text-gray-600">{contact.email}</p>
                  {contact.phone && <p className="text-sm text-gray-600">{contact.phone}</p>}
                </div>
                <div className="flex items-center space-x-2">
                  {renderStatusBadge(contact.status)}
                  <Link href={`/admin/delete/contact/${contact.id}`}>
                    <Button variant="ghost" size="icon" data-testid={`button-delete-contact-${contact.id}`}>
                      <Trash2 className="h-4 w-4 text-red-500" />
                    </Button>
                  </Link>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <h4 className="font-medium text-sm">Subject:</h4>
                <p className="text-sm">{contact.subject}</p>
              </div>
              <div>
                <h4 className="font-medium text-sm">Message:</h4>
                <p className="text-sm text-gray-700">{contact.message}</p>
              </div>
              <div className="flex justify-between items-center">
                <p className="text-xs text-gray-500">
                  Received: {formatDateTime((contact as any).created_at || contact.createdAt)}
                </p>
                <div>
                  {renderStatusButtons(contact)}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}

        {paginatedContacts.length === 0 && (
          <Card>
            <CardContent className="py-12 text-center">
              <MessageSquare className="mx-auto h-12 w-12 text-gray-400" />
              <h3 className="mt-4 text-sm font-medium text-gray-900">
                {searchTerm ? `No contacts found matching "${searchTerm}"` : 'No contacts found'}
              </h3>
              <p className="mt-2 text-sm text-gray-500">
                Contact submissions will appear here when received.
              </p>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t pt-4">
          <div className="text-sm text-gray-600">
            Showing {startIndex + 1} to {Math.min(endIndex, filteredContacts.length)} of {filteredContacts.length} contacts
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
              disabled={currentPage === 1}
            >
              <ChevronLeft className="h-4 w-4" />
              Previous
            </Button>
            <div className="text-sm">
              Page {currentPage} of {totalPages}
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
              disabled={currentPage === totalPages}
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

// Test Manager Component
function TestManager() {
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  // Query tests
  const { data: tests, isLoading: isLoadingTests } = useQuery<{ data: any[] }>({
    queryKey: ['/api/tests'],
    staleTime: 10000,
    queryFn: getQueryFn({ on401: "throw", authenticate: true }),
  });

  // Query training programs for display
  const { data: programs } = useQuery<{ data: TrainingProgram[] }>({
    queryKey: ['/api/training-programs'],
    staleTime: 10000,
    queryFn: getQueryFn({ on401: "throw", authenticate: true }),
  });

  // Delete test mutation
  const deleteTestMutation = useMutation({
    mutationFn: deleteTest,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/tests'] });
      toast({
        title: "Test deleted",
        description: "The test has been successfully deleted",
      });
    },
    onError: (error) => {
      toast({
        title: "Error deleting test",
        description: error instanceof Error ? error.message : "An unknown error occurred",
        variant: "destructive",
      });
    }
  });

  // Get training program name by ID
  const getTrainingProgramName = (id: number): string => {
    const program = programs?.data?.find(p => p.id === id);
    return program ? program.title : `Program #${id}`;
  };

  // Filter tests based on search term
  const allTests = tests?.data || [];
  const filteredTests = allTests.filter((test: any) => {
    if (!searchTerm) return true;
    const searchLower = searchTerm.toLowerCase();
    const programName = getTrainingProgramName(test.training_program_id || test.trainingProgramId);
    return (
      test.title?.toLowerCase().includes(searchLower) ||
      programName.toLowerCase().includes(searchLower)
    );
  });

  // Pagination calculations
  const totalPages = Math.ceil(filteredTests.length / ITEMS_PER_PAGE);
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const endIndex = startIndex + ITEMS_PER_PAGE;
  const paginatedTests = filteredTests.slice(startIndex, endIndex);

  // Reset to page 1 when search term changes
  const handleSearch = (value: string) => {
    setSearchTerm(value);
    setCurrentPage(1);
  };

  // Clamp currentPage when totalPages changes
  useEffect(() => {
    if (currentPage > totalPages && totalPages > 0) {
      setCurrentPage(totalPages);
    }
  }, [totalPages, currentPage]);

  // Export to CSV handler
  const handleExportCSV = () => {
    try {
      const exportData = filteredTests.map((test: any) => ({
        id: test.id,
        title: test.title,
        training_program: getTrainingProgramName(test.training_program_id || test.trainingProgramId),
        description: test.description || '',
        passing_score: test.passing_score || test.passingScore || 70,
        time_limit_minutes: test.time_limit_minutes || test.timeLimitMinutes || '',
        is_published: test.is_published || test.isPublished ? 'Yes' : 'No',
        created_at: formatDateTimeForCSV(test.created_at || test.createdAt)
      }));

      exportToCSV({
        filename: `tests_${new Date().toISOString().split('T')[0]}`,
        headers: ['ID', 'Title', 'Training Program', 'Description', 'Passing Score (%)', 'Time Limit (min)', 'Published', 'Created At'],
        data: exportData,
        dataKeys: ['id', 'title', 'training_program', 'description', 'passing_score', 'time_limit_minutes', 'is_published', 'created_at']
      });

      toast({
        title: "Export successful",
        description: `Exported ${exportData.length} tests to CSV`,
      });
    } catch (error) {
      toast({
        title: "Export failed",
        description: error instanceof Error ? error.message : "Failed to export data",
        variant: "destructive",
      });
    }
  };

  // Loading state
  if (isLoadingTests) {
    return (
      <div className="flex justify-center py-10">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h2 className="text-2xl font-bold">Manage Tests</h2>
        <div className="flex gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-80">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              type="text"
              placeholder="Search by test or program..."
              value={searchTerm}
              onChange={(e) => handleSearch(e.target.value)}
              className="pl-10"
            />
          </div>
          <Button 
            variant="outline" 
            onClick={handleExportCSV}
            disabled={filteredTests.length === 0}
          >
            <FileDown className="h-4 w-4 mr-2" />
            Export
          </Button>
          <Link href="/admin/tests/create">
            <Button data-testid="button-add-test">
              <Plus className="h-4 w-4 mr-2" />
              Add
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {paginatedTests.map((test: any) => (
          <Card key={test.id} className="overflow-hidden">
            <CardHeader>
              <CardTitle className="flex justify-between items-start">
                <span className="text-base">{test.title}</span>
                <div className="flex space-x-2">
                  <Link href={`/admin/tests/edit/${test.id}`}>
                    <Button variant="ghost" size="icon" data-testid={`button-edit-test-${test.id}`}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                  </Link>
                  <Link href={`/admin/delete/test/${test.id}`}>
                    <Button variant="ghost" size="icon" data-testid={`button-delete-test-${test.id}`}>
                      <Trash2 className="h-4 w-4 text-red-500" />
                    </Button>
                  </Link>
                </div>
              </CardTitle>
              <CardDescription>
                {getTrainingProgramName(test.training_program_id || test.trainingProgramId)}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {test.description && (
                <p className="text-sm text-gray-500 truncate mb-3">{test.description}</p>
              )}
              <div className="space-y-1">
                <p className="text-sm">
                  <span className="font-medium">Passing Score:</span> {test.passing_score || test.passingScore || 70}%
                </p>
                {(test.time_limit_minutes || test.timeLimitMinutes) && (
                  <p className="text-sm">
                    <span className="font-medium">Time Limit:</span> {test.time_limit_minutes || test.timeLimitMinutes} minutes
                  </p>
                )}
                <div className="flex items-center gap-2 mt-2">
                  <Badge variant={test.is_published || test.isPublished ? 'default' : 'secondary'}>
                    {test.is_published || test.isPublished ? 'Published' : 'Draft'}
                  </Badge>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {paginatedTests.length === 0 && (
        <Card>
          <CardContent className="py-12 text-center">
            <ClipboardList className="mx-auto h-12 w-12 text-gray-400" />
            <h3 className="mt-4 text-sm font-medium text-gray-900">
              {searchTerm ? `No tests found matching "${searchTerm}"` : 'No tests found'}
            </h3>
            <p className="mt-2 text-sm text-gray-500">
              Get started by creating a new test for your training programs.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t pt-4">
          <div className="text-sm text-gray-600">
            Showing {startIndex + 1} to {Math.min(endIndex, filteredTests.length)} of {filteredTests.length} tests
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
              disabled={currentPage === 1}
            >
              <ChevronLeft className="h-4 w-4" />
              Previous
            </Button>
            <div className="text-sm">
              Page {currentPage} of {totalPages}
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
              disabled={currentPage === totalPages}
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

// Payment Manager Component
function PaymentManager() {
  const { toast } = useToast();
  const [verifyingId, setVerifyingId] = useState<number | null>(null);
  const [rejectingId, setRejectingId] = useState<number | null>(null);
  const [verifiedBy, setVerifiedBy] = useState('');
  const [paymentNotes, setPaymentNotes] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterMethod, setFilterMethod] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  // Query pending offline payments
  const { data: payments, isLoading, refetch } = useQuery<{ data: any[] }>({
    queryKey: ['/api/payments/offline/pending'],
    staleTime: 5000,
    queryFn: getQueryFn({ on401: "throw", authenticate: true }),
  });

  // Query ALL payments for transaction history
  const { data: allPaymentsData, isLoading: isLoadingAllPayments } = useQuery<{ data: any[] }>({
    queryKey: ['/api/payments'],
    staleTime: 5000,
    queryFn: getQueryFn({ on401: "throw", authenticate: true }),
  });

  const allPayments = allPaymentsData?.data || [];

  // Verify payment mutation
  const verifyPaymentMutation = useMutation({
    mutationFn: async ({ paymentId, verifiedBy, notes }: { paymentId: number, verifiedBy: string, notes?: string }) => {
      return await verifyOfflinePayment(paymentId, verifiedBy, notes);
    },
    onSuccess: () => {
      refetch();
      queryClient.invalidateQueries({ queryKey: ['/api/payments'] });
      setVerifyingId(null);
      setVerifiedBy('');
      setPaymentNotes('');
      toast({
        title: "Payment verified",
        description: "The payment has been successfully verified and the participant has been notified",
      });
    },
    onError: (error) => {
      toast({
        title: "Error verifying payment",
        description: error instanceof Error ? error.message : "An unknown error occurred",
        variant: "destructive",
      });
    }
  });

  // Reject payment mutation
  const rejectPaymentMutation = useMutation({
    mutationFn: async ({ paymentId, rejectedBy, notes }: { paymentId: number, rejectedBy: string, notes?: string }) => {
      return await rejectOfflinePayment(paymentId, rejectedBy, notes);
    },
    onSuccess: () => {
      refetch();
      queryClient.invalidateQueries({ queryKey: ['/api/payments'] });
      setRejectingId(null);
      setVerifiedBy('');
      setPaymentNotes('');
      toast({
        title: "Payment rejected",
        description: "The payment has been rejected and the participant has been notified",
      });
    },
    onError: (error) => {
      toast({
        title: "Error rejecting payment",
        description: error instanceof Error ? error.message : "An unknown error occurred",
        variant: "destructive",
      });
    }
  });

  // Handle verify payment
  const handleVerifyPayment = (paymentId: number) => {
    if (!verifiedBy.trim()) {
      toast({
        title: "Admin name required",
        description: "Please enter your name before verifying",
        variant: "destructive",
      });
      return;
    }
    verifyPaymentMutation.mutate({ paymentId, verifiedBy, notes: paymentNotes });
  };

  // Handle reject payment
  const handleRejectPayment = (paymentId: number) => {
    if (!verifiedBy.trim()) {
      toast({
        title: "Admin name required",
        description: "Please enter your name before rejecting",
        variant: "destructive",
      });
      return;
    }
    rejectPaymentMutation.mutate({ paymentId, rejectedBy: verifiedBy, notes: paymentNotes });
  };

  const getStatusBadge = (status: string) => {
    if (status === 'succeeded' || status === 'verified') {
      return <Badge className="bg-green-500"><CheckCircle className="h-3 w-3 mr-1" />Payment Verified</Badge>;
    } else if (status === 'rejected') {
      return <Badge variant="destructive"><XCircle className="h-3 w-3 mr-1" />Payment Rejected</Badge>;
    } else if (status === 'pending') {
      return <Badge variant="secondary"><Clock className="h-3 w-3 mr-1" />Payment Pending</Badge>;
    } else if (status === 'failed') {
      return <Badge variant="destructive"><XCircle className="h-3 w-3 mr-1" />Payment Failed</Badge>;
    }
    return <Badge variant="outline">{status}</Badge>;
  };

  const filteredPayments = allPayments.filter(payment => {
    if (filterStatus !== 'all') {
      if (filterStatus === 'verified' && payment.status !== 'verified' && payment.status !== 'succeeded') return false;
      if (filterStatus === 'pending' && payment.status !== 'pending') return false;
      if (filterStatus === 'rejected' && payment.status !== 'rejected') return false;
    }

    if (filterMethod !== 'all' && payment.payment_method !== filterMethod) return false;

    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      return (
        payment.participant_email?.toLowerCase().includes(query) ||
        payment.full_name?.toLowerCase().includes(query) ||
        payment.program_title?.toLowerCase().includes(query) ||
        payment.transaction_reference?.toLowerCase().includes(query) ||
        payment.id.toString().includes(query)
      );
    }

    return true;
  });

  // Pagination calculations for transaction history
  const totalPages = Math.ceil(filteredPayments.length / ITEMS_PER_PAGE);
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const endIndex = startIndex + ITEMS_PER_PAGE;
  const paginatedPayments = filteredPayments.slice(startIndex, endIndex);

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [filterStatus, filterMethod, searchQuery]);

  const calculateStats = () => {
    const total = allPayments.length;
    const totalAmount = allPayments.reduce((sum, p) => sum + (p.amount || 0), 0);
    const verified = allPayments.filter(p => p.status === 'verified' || p.status === 'succeeded').length;
    const verifiedAmount = allPayments
      .filter(p => p.status === 'verified' || p.status === 'succeeded')
      .reduce((sum, p) => sum + (p.amount || 0), 0);
    const pending = allPayments.filter(p => p.status === 'pending').length;
    const pendingAmount = allPayments
      .filter(p => p.status === 'pending')
      .reduce((sum, p) => sum + (p.amount || 0), 0);
    const rejected = allPayments.filter(p => p.status === 'rejected').length;
    const online = allPayments.filter(p => p.payment_method === 'online').length;
    const offline = allPayments.filter(p => p.payment_method === 'offline').length;

    return { total, totalAmount, verified, verifiedAmount, pending, pendingAmount, rejected, online, offline };
  };

  const stats = calculateStats();

  // Export to CSV handler
  const handleExportCSV = () => {
    try {
      const exportData = filteredPayments.map((payment: any) => ({
        id: payment.id,
        date: formatDateTimeForCSV(payment.created_at),
        participant_name: payment.full_name || 'N/A',
        participant_email: payment.participant_email,
        program_title: payment.program_title || 'N/A',
        amount: payment.amount,
        payment_method: payment.payment_method,
        status: payment.status,
        transaction_reference: payment.transaction_reference || payment.stripe_payment_intent_id?.substring(0, 20) || 'N/A',
        verified_by: payment.verified_by || '-',
        verified_at: payment.verified_at ? formatDateTimeForCSV(payment.verified_at) : '-',
        notes: payment.notes || ''
      }));

      exportToCSV({
        filename: `payments_${new Date().toISOString().split('T')[0]}`,
        headers: ['ID', 'Date', 'Participant Name', 'Participant Email', 'Program', 'Amount (₹)', 'Payment Method', 'Status', 'Reference', 'Verified By', 'Verified At', 'Notes'],
        data: exportData,
        dataKeys: ['id', 'date', 'participant_name', 'participant_email', 'program_title', 'amount', 'payment_method', 'status', 'transaction_reference', 'verified_by', 'verified_at', 'notes']
      });

      toast({
        title: "Export successful",
        description: `Exported ${exportData.length} payments to CSV`,
      });
    } catch (error) {
      toast({
        title: "Export failed",
        description: error instanceof Error ? error.message : "Failed to export data",
        variant: "destructive",
      });
    }
  };

  // Loading state
  if (isLoading && isLoadingAllPayments) {
    return (
      <div className="flex justify-center py-10">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="mb-6">
        <h2 className="text-3xl font-bold text-gray-900 mb-2">Payment Manager</h2>
        <p className="text-gray-600">Verify offline payments and view complete transaction history</p>
      </div>

      <Tabs defaultValue="pending" className="space-y-6">
        <TabsList className="grid w-full max-w-2xl grid-cols-2 h-12 bg-gray-100">
          <TabsTrigger value="pending" className="text-base font-medium">
            <Clock className="h-4 w-4 mr-2" />
            Pending Verification
            {payments?.data && payments.data.length > 0 && (
              <Badge variant="destructive" className="ml-2">{payments.data.length}</Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="history" className="text-base font-medium">
            <DollarSign className="h-4 w-4 mr-2" />
            Transaction History
          </TabsTrigger>
        </TabsList>

        {/* Pending Payments Tab */}
        <TabsContent value="pending">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5" />
                Verify Offline Payments
              </CardTitle>
              <CardDescription>Review and verify pending offline/cash payments</CardDescription>
            </CardHeader>
            <CardContent>
              {payments?.data && payments.data.length > 0 ? (
                <div className="space-y-4">
                  {payments.data.map((payment: any) => (
                    <Card key={payment.id} className="overflow-hidden">
                      <CardHeader className="bg-gray-50 dark:bg-gray-800">
                        <CardTitle className="flex justify-between items-start">
                          <div className="flex-1">
                            <span className="text-base font-semibold">Payment #{payment.id}</span>
                            <Badge variant="secondary" className="ml-2">Pending Verification</Badge>
                          </div>
                          <span className="text-lg font-bold text-green-600">₹{payment.amount}</span>
                        </CardTitle>
                        <CardDescription>
                          Submitted: {formatDateTime(payment.created_at)}
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="pt-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                          <div>
                            <p className="text-sm"><span className="font-medium">Participant:</span> {payment.full_name || 'N/A'}</p>
                            <p className="text-sm"><span className="font-medium">Email:</span> {payment.participant_email}</p>
                            <p className="text-sm"><span className="font-medium">Program:</span> {payment.program_title || `Program #${payment.training_program_id}`}</p>
                          </div>
                          <div>
                            <p className="text-sm"><span className="font-medium">Payment Method:</span> {payment.payment_method}</p>
                            <p className="text-sm"><span className="font-medium">Delivery Mode:</span> {payment.delivery_mode}</p>
                            {payment.transaction_reference && (
                              <p className="text-sm"><span className="font-medium">Transaction Ref:</span> {payment.transaction_reference}</p>
                            )}
                          </div>
                        </div>

                        {(verifyingId === payment.id || rejectingId === payment.id) && (
                          <div className="border-t pt-4 mt-4 space-y-3">
                            <div>
                              <label htmlFor={`admin-name-${payment.id}`} className="block text-sm font-medium mb-1">
                                Your Name (Admin)
                              </label>
                              <input
                                id={`admin-name-${payment.id}`}
                                type="text"
                                value={verifiedBy}
                                onChange={(e) => setVerifiedBy(e.target.value)}
                                placeholder="Enter your name"
                                className="w-full p-2 border rounded"
                              />
                            </div>
                            <div>
                              <label htmlFor={`notes-${payment.id}`} className="block text-sm font-medium mb-1">
                                Notes (Optional)
                              </label>
                              <textarea
                                id={`notes-${payment.id}`}
                                value={paymentNotes}
                                onChange={(e) => setPaymentNotes(e.target.value)}
                                placeholder="Add any notes about this payment verification..."
                                className="w-full p-2 border rounded"
                                rows={3}
                              />
                            </div>
                          </div>
                        )}

                        <div className="flex justify-end space-x-2 mt-4">
                          {verifyingId === payment.id ? (
                            <>
                              <Button 
                                variant="outline" 
                                onClick={() => {
                                  setVerifyingId(null);
                                  setVerifiedBy('');
                                  setPaymentNotes('');
                                }}
                              >
                                Cancel
                              </Button>
                              <Button 
                                onClick={() => handleVerifyPayment(payment.id)}
                                disabled={verifyPaymentMutation.isPending}
                                className="bg-green-600 hover:bg-green-700"
                              >
                                {verifyPaymentMutation.isPending ? (
                                  <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Verifying...</>
                                ) : (
                                  <><CheckCircle className="h-4 w-4 mr-2" /> Confirm Verify</>
                                )}
                              </Button>
                            </>
                          ) : rejectingId === payment.id ? (
                            <>
                              <Button 
                                variant="outline" 
                                onClick={() => {
                                  setRejectingId(null);
                                  setVerifiedBy('');
                                  setPaymentNotes('');
                                }}
                              >
                                Cancel
                              </Button>
                              <Button 
                                onClick={() => handleRejectPayment(payment.id)}
                                disabled={rejectPaymentMutation.isPending}
                                variant="destructive"
                              >
                                {rejectPaymentMutation.isPending ? (
                                  <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Rejecting...</>
                                ) : (
                                  <><XCircle className="h-4 w-4 mr-2" /> Confirm Reject</>
                                )}
                              </Button>
                            </>
                          ) : (
                            <>
                              <Button 
                                variant="outline"
                                onClick={() => setRejectingId(payment.id)}
                                className="text-red-600 hover:text-red-700"
                              >
                                <XCircle className="h-4 w-4 mr-2" />
                                Reject
                              </Button>
                              <Button 
                                onClick={() => setVerifyingId(payment.id)}
                                className="bg-green-600 hover:bg-green-700"
                              >
                                <CheckCircle className="h-4 w-4 mr-2" />
                                Verify Payment
                              </Button>
                            </>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              ) : (
                <div className="text-center py-12">
                  <CheckCircle className="h-16 w-16 mx-auto text-green-500 mb-4" />
                  <h3 className="text-lg font-semibold mb-2">All Caught Up!</h3>
                  <p className="text-gray-600">No pending payments require verification at this time.</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Payment History Tab */}
        <TabsContent value="history">
          {/* Statistics Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Total Payments</p>
                    <p className="text-2xl font-bold">{stats.total}</p>
                    <p className="text-xs text-gray-500 mt-1">₹{stats.totalAmount.toLocaleString()}</p>
                  </div>
                  <DollarSign className="h-8 w-8 text-blue-500" />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Verified</p>
                    <p className="text-2xl font-bold text-green-600">{stats.verified}</p>
                    <p className="text-xs text-gray-500 mt-1">₹{stats.verifiedAmount.toLocaleString()}</p>
                  </div>
                  <CheckCircle className="h-8 w-8 text-green-500" />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Pending</p>
                    <p className="text-2xl font-bold text-yellow-600">{stats.pending}</p>
                    <p className="text-xs text-gray-500 mt-1">₹{stats.pendingAmount.toLocaleString()}</p>
                  </div>
                  <Clock className="h-8 w-8 text-yellow-500" />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Rejected</p>
                    <p className="text-2xl font-bold text-red-600">{stats.rejected}</p>
                    <p className="text-xs text-gray-500 mt-1">Online: {stats.online} | Offline: {stats.offline}</p>
                  </div>
                  <XCircle className="h-8 w-8 text-red-500" />
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <DollarSign className="h-5 w-5" />
                    Complete Transaction History
                  </CardTitle>
                  <CardDescription>All payment transactions with advanced filtering</CardDescription>
                </div>
                <div className="flex flex-wrap gap-2">
                  <div className="relative">
                    <Search className="absolute left-2 top-2.5 h-4 w-4 text-gray-400" />
                    <Input
                      placeholder="Search by email, name, ID..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-8 w-64"
                    />
                  </div>
                  <Button 
                    variant="outline" 
                    onClick={handleExportCSV}
                    disabled={filteredPayments.length === 0}
                  >
                    <FileDown className="h-4 w-4 mr-2" />
                    Export
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {/* Filters */}
              <div className="flex flex-wrap gap-2 mb-4 p-4 bg-gray-50 rounded-lg">
                <div className="flex items-center gap-2">
                  <Filter className="h-4 w-4 text-gray-600" />
                  <span className="text-sm font-medium">Status:</span>
                  <Button
                    variant={filterStatus === 'all' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setFilterStatus('all')}
                  >
                    All
                  </Button>
                  <Button
                    variant={filterStatus === 'verified' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setFilterStatus('verified')}
                  >
                    Verified
                  </Button>
                  <Button
                    variant={filterStatus === 'pending' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setFilterStatus('pending')}
                  >
                    Pending
                  </Button>
                  <Button
                    variant={filterStatus === 'rejected' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setFilterStatus('rejected')}
                  >
                    Rejected
                  </Button>
                </div>
                <div className="h-6 w-px bg-gray-300" />
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium">Method:</span>
                  <Button
                    variant={filterMethod === 'all' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setFilterMethod('all')}
                  >
                    All
                  </Button>
                  <Button
                    variant={filterMethod === 'online' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setFilterMethod('online')}
                  >
                    Online
                  </Button>
                  <Button
                    variant={filterMethod === 'offline' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setFilterMethod('offline')}
                  >
                    Offline
                  </Button>
                </div>
              </div>

              {/* Transaction Table */}
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>ID</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Participant</TableHead>
                      <TableHead>Program</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Method</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Reference</TableHead>
                      <TableHead>Verified By</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedPayments.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={9} className="text-center py-8 text-gray-500">
                          No payments found matching your filters
                        </TableCell>
                      </TableRow>
                    ) : (
                      paginatedPayments.map((payment) => (
                        <TableRow key={payment.id} className="hover:bg-gray-50">
                          <TableCell className="font-medium">#{payment.id}</TableCell>
                          <TableCell className="text-sm">
                            {new Date(payment.created_at).toLocaleDateString('en-IN', {
                              year: 'numeric',
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit'
                            })}
                          </TableCell>
                          <TableCell>
                            <div>
                              <div className="font-medium">{payment.full_name || 'N/A'}</div>
                              <div className="text-xs text-gray-500">{payment.participant_email}</div>
                            </div>
                          </TableCell>
                          <TableCell className="max-w-xs truncate">{payment.program_title || 'N/A'}</TableCell>
                          <TableCell className="font-semibold text-green-600">₹{payment.amount}</TableCell>
                          <TableCell>
                            <Badge variant="outline" className="flex items-center gap-1 w-fit">
                              <CreditCard className="h-3 w-3" />
                              {payment.payment_method}
                            </Badge>
                          </TableCell>
                          <TableCell>{getStatusBadge(payment.status)}</TableCell>
                          <TableCell className="text-sm">
                            {payment.stripe_payment_intent_id ? (
                              <span className="font-mono text-xs">{payment.stripe_payment_intent_id.substring(0, 12)}...</span>
                            ) : payment.transaction_reference || 'N/A'}
                          </TableCell>
                          <TableCell className="text-sm">
                            {payment.verified_by || '-'}
                            {payment.verified_at && (
                              <div className="text-xs text-gray-500">
                                {new Date(payment.verified_at).toLocaleDateString()}
                              </div>
                            )}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>

              {/* Pagination Controls */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between mt-4 pt-4 border-t">
                  <div className="text-sm text-gray-600">
                    Showing {startIndex + 1} to {Math.min(endIndex, filteredPayments.length)} of {filteredPayments.length} transactions
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                      disabled={currentPage === 1}
                    >
                      <ChevronLeft className="h-4 w-4" />
                      Previous
                    </Button>
                    <div className="text-sm">
                      Page {currentPage} of {totalPages}
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                      disabled={currentPage === totalPages}
                    >
                      Next
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}

              {/* Summary Footer */}
              <div className="mt-4 p-4 bg-blue-50 rounded-lg">
                <div className="flex justify-between text-sm">
                  <span className="font-medium">Total: {filteredPayments.length} of {allPayments.length} transactions</span>
                  <span className="font-semibold">
                    Amount: ₹{filteredPayments.reduce((sum, p) => sum + (p.amount || 0), 0).toLocaleString()}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}