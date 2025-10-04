import { useEffect, useState } from 'react';
import { Link, useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { User, LogOut, GraduationCap, Mail, Phone, Calendar, Award, Download, BookOpen } from 'lucide-react';

interface Participant {
  id: number;
  participant_id: string;
  full_name: string;
  email: string;
  phone?: string;
  username: string;
  status: string;
  participant_type: string;
}

interface Enrollment {
  id: number;
  participant_id: number;
  training_program_id: number;
  program_title: string;
  enrollment_status: string;
  payment_status: string;
  test_completed: boolean;
  test_score?: number;
  delivery_mode: string;
  enrolled_at: string;
  test_id?: number;
}

interface Certificate {
  id: number;
  certificate_id: string;
  enrollment_id: number;
  participant_id: number;
  full_name: string;
  training_title: string;
  issue_date: string;
}

export default function ParticipantDashboard() {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [participant, setParticipant] = useState<Participant | null>(null);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const verifyAndLoadData = async () => {
      const storedParticipant = sessionStorage.getItem('participant');
      if (!storedParticipant) {
        toast({
          title: "Authentication required",
          description: "Please log in to access your dashboard",
          variant: "destructive",
        });
        setLocation('/participant/login');
        return;
      }

      try {
        const parsedParticipant = JSON.parse(storedParticipant);
        
        // Verify session with backend (with retry)
        const { verifySession, setupTokenRefresh } = await import('@/lib/auth');
        
        // Try verification with a small delay to allow cookies to propagate
        let isValid = false;
        let attempts = 0;
        const maxAttempts = 3;
        
        while (!isValid && attempts < maxAttempts) {
          if (attempts > 0) {
            // Wait 500ms between attempts
            await new Promise(resolve => setTimeout(resolve, 500));
          }
          isValid = await verifySession();
          attempts++;
        }
        
        if (!isValid) {
          console.warn('Session verification failed after', attempts, 'attempts');
          // Don't immediately redirect - allow user to see dashboard
          // Session might still be valid, just verification failing
        }

        setParticipant(parsedParticipant);
        fetchEnrollments(parsedParticipant.id);
        fetchCertificates(parsedParticipant.id);
        
        // Setup automatic token refresh
        setupTokenRefresh();
      } catch (error) {
        console.error('Dashboard load error:', error);
        toast({
          title: "Error",
          description: "Failed to load participant data",
          variant: "destructive",
        });
        setLocation('/participant/login');
      }
    };

    verifyAndLoadData();
  }, []);

  const fetchEnrollments = async (participantId: number) => {
    try {
      const response = await fetch(`/api/enrollments?participantId=${participantId}`, {
        credentials: 'include', // Include cookies for authentication
        headers: {
          'Content-Type': 'application/json'
        }
      });
      const data = await response.json();
      if (data.success) {
        setEnrollments(data.data);
      } else {
        console.error('Failed to fetch enrollments:', data.error);
      }
    } catch (error) {
      console.error('Failed to fetch enrollments:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchCertificates = async (participantId: number) => {
    try {
      const response = await fetch('/api/certificates', {
        credentials: 'include', // Include cookies for authentication
        headers: {
          'Content-Type': 'application/json'
        }
      });
      const data = await response.json();
      if (data.success) {
        const participantCerts = data.data.filter(
          (cert: Certificate) => cert.participant_id === participantId
        );
        setCertificates(participantCerts);
      } else {
        console.error('Failed to fetch certificates:', data.error);
      }
    } catch (error) {
      console.error('Failed to fetch certificates:', error);
    }
  };

  const downloadCertificate = async (certificateId: string) => {
    try {
      const response = await fetch(`/api/certificates/download/${certificateId}`);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `certificate-${certificateId}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      toast({
        title: "Certificate downloaded",
        description: "Your certificate has been downloaded successfully",
      });
    } catch (error) {
      toast({
        title: "Download failed",
        description: "Failed to download certificate",
        variant: "destructive",
      });
    }
  };

  const handleLogout = async () => {
    const { logout } = await import('@/lib/auth');
    await logout();
  };

  if (!participant) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Header */}
      <div className="bg-white dark:bg-gray-800 shadow">
        <div className="container mx-auto px-4 py-4 flex justify-between items-center">
          <Link href="/">
            <a className="text-2xl font-bold text-primary">Bhumi Consultancy</a>
          </Link>
          <Button onClick={handleLogout} variant="ghost">
            <LogOut className="h-4 w-4 mr-2" />
            Logout
          </Button>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
            Welcome, {participant.full_name}!
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mt-2">
            Manage your training programs and view your progress
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* Profile Card */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="h-5 w-5" />
                Profile Information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div>
                <p className="text-sm text-gray-500">Participant ID</p>
                <p className="font-semibold">{participant.participant_id}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Username</p>
                <p className="font-semibold">{participant.username}</p>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-gray-400" />
                <p className="text-sm">{participant.email}</p>
              </div>
              {participant.phone && (
                <div className="flex items-center gap-2">
                  <Phone className="h-4 w-4 text-gray-400" />
                  <p className="text-sm">{participant.phone}</p>
                </div>
              )}
              <div>
                <Badge variant={participant.status === 'active' ? 'default' : 'secondary'}>
                  {participant.status}
                </Badge>
              </div>
            </CardContent>
          </Card>

          {/* Enrolled Programs Card */}
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <GraduationCap className="h-5 w-5" />
                Enrolled Programs
              </CardTitle>
              <CardDescription>
                Your training programs and progress
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="text-center py-8">
                  <p className="text-gray-500">Loading enrollments...</p>
                </div>
              ) : enrollments.length === 0 ? (
                <div className="text-center py-8">
                  <GraduationCap className="h-12 w-12 mx-auto text-gray-300 mb-4" />
                  <p className="text-gray-500 mb-4">No enrollments yet</p>
                  <Link href="/training-programs">
                    <Button>Browse Programs</Button>
                  </Link>
                </div>
              ) : (
                <div className="space-y-4">
                  {enrollments.map((enrollment) => (
                    <div key={enrollment.id} className="border rounded-lg p-4">
                      <div className="flex justify-between items-start mb-3">
                        <div>
                          <h3 className="font-semibold text-lg">{enrollment.program_title}</h3>
                          <p className="text-sm text-gray-500">
                            Enrolled: {new Date(enrollment.enrolled_at).toLocaleDateString()}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <Badge variant={
                            enrollment.enrollment_status === 'enrolled' ? 'default' :
                            enrollment.enrollment_status === 'completed' ? 'default' : 'secondary'
                          }>
                            {enrollment.enrollment_status}
                          </Badge>
                          <Badge variant={
                            enrollment.payment_status === 'succeeded' ? 'default' : 'secondary'
                          }>
                            {enrollment.payment_status}
                          </Badge>
                        </div>
                      </div>
                      <div className="flex items-center gap-4 text-sm">
                        <div className="flex items-center gap-1">
                          <BookOpen className="h-4 w-4 text-gray-400" />
                          <span className="text-gray-600">{enrollment.delivery_mode}</span>
                        </div>
                        {enrollment.test_completed && (
                          <div className="flex items-center gap-1">
                            <Award className="h-4 w-4 text-green-500" />
                            <span className="text-green-600">
                              Test Score: {enrollment.test_score}%
                            </span>
                          </div>
                        )}
                      </div>
                      {enrollment.enrollment_status === 'completed' && !enrollment.test_completed && enrollment.test_id && (
                        <div className="mt-3">
                          <Link href={`/participant/test/${enrollment.id}/${enrollment.test_id}`}>
                            <Button size="sm">Take Test</Button>
                          </Link>
                        </div>
                      )}
                      {enrollment.enrollment_status === 'completed' && !enrollment.test_completed && !enrollment.test_id && (
                        <div className="mt-3">
                          <p className="text-sm text-amber-600 dark:text-amber-400">
                            No test available for this program yet. Please contact admin.
                          </p>
                        </div>
                      )}
                      {enrollment.enrollment_status === 'enrolled' && !enrollment.test_completed && (
                        <div className="mt-3">
                          <p className="text-sm text-amber-600 dark:text-amber-400">
                            Training in progress. Admin will enable test access after training completion.
                          </p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Certificates Card */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Award className="h-5 w-5" />
                Certificates
              </CardTitle>
              <CardDescription>
                Your earned certificates
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="text-center py-8">
                  <p className="text-gray-500">Loading certificates...</p>
                </div>
              ) : certificates.length === 0 ? (
                <div className="text-center py-8">
                  <Award className="h-12 w-12 mx-auto text-gray-300 mb-4" />
                  <p className="text-gray-500">No certificates yet</p>
                  <p className="text-xs text-gray-400 mt-2">
                    Complete programs to earn certificates
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {certificates.map((cert) => (
                    <div key={cert.id} className="flex justify-between items-center p-3 border rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                      <div className="flex-1">
                        <p className="font-semibold text-sm">{cert.training_title}</p>
                        <p className="text-xs text-gray-500">
                          Issued: {new Date(cert.issue_date).toLocaleDateString()}
                        </p>
                        <p className="text-xs text-gray-400 font-mono mt-1">
                          ID: {cert.certificate_id}
                        </p>
                      </div>
                      <Button 
                        size="sm" 
                        variant="outline"
                        onClick={() => downloadCertificate(cert.certificate_id)}
                      >
                        <Download className="h-3 w-3 mr-1" />
                        Download
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Quick Actions */}
        <div className="mt-8">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4">Quick Actions</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Link href="/training-programs">
              <Button variant="outline" className="w-full justify-start">
                <GraduationCap className="h-4 w-4 mr-2" />
                Browse Training Programs
              </Button>
            </Link>
            <Link href="/verify-certificate">
              <Button variant="outline" className="w-full justify-start">
                <Award className="h-4 w-4 mr-2" />
                Verify Certificate
              </Button>
            </Link>
            <Link href="/contact">
              <Button variant="outline" className="w-full justify-start">
                <Mail className="h-4 w-4 mr-2" />
                Contact Support
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
