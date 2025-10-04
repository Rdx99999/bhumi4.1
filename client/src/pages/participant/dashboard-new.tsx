import { useEffect, useState } from 'react';
import { Link, useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { 
  User, LogOut, GraduationCap, Mail, Phone, Award, Download, 
  BookOpen, Clock, CheckCircle, Settings, ChevronRight, TrendingUp,
  Lock, Edit
} from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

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

export default function ParticipantDashboardNew() {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [participant, setParticipant] = useState<Participant | null>(null);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [loading, setLoading] = useState(true);
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);
  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });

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
        const { verifySession, setupTokenRefresh } = await import('@/lib/auth');
        
        let isValid = false;
        let attempts = 0;
        const maxAttempts = 3;
        
        while (!isValid && attempts < maxAttempts) {
          if (attempts > 0) {
            await new Promise(resolve => setTimeout(resolve, 500));
          }
          isValid = await verifySession();
          attempts++;
        }

        setParticipant(parsedParticipant);
        fetchEnrollments(parsedParticipant.id);
        fetchCertificates(parsedParticipant.id);
        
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
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json'
        }
      });
      const data = await response.json();
      if (data.success) {
        setEnrollments(data.data);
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
        credentials: 'include',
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
      }
    } catch (error) {
      console.error('Failed to fetch certificates:', error);
    }
  };

  const downloadCertificate = async (certificateId: string) => {
    try {
      const response = await fetch(`/api/certificates/download/${certificateId}`, {
        credentials: 'include'
      });
      
      if (response.ok) {
        const contentType = response.headers.get('content-type');
        
        if (contentType && contentType.includes('application/json')) {
          const data = await response.json();
          if (data.success && data.data && (data.data.downloadUrl || data.data.url)) {
            window.open(data.data.downloadUrl || data.data.url, '_blank');
            toast({
              title: "Certificate downloaded",
              description: "Your certificate download has started",
            });
          } else {
            throw new Error("No download URL found");
          }
        } else {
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
        }
      } else {
        throw new Error("Download failed");
      }
    } catch (error) {
      console.error('Certificate download error:', error);
      toast({
        title: "Download failed",
        description: "Failed to download certificate. Please try again.",
        variant: "destructive",
      });
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (passwordData.newPassword !== passwordData.confirmPassword) {
      toast({
        title: "Passwords don't match",
        description: "Please make sure both passwords are the same",
        variant: "destructive",
      });
      return;
    }

    try {
      const response = await fetch('/api/participants/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          currentPassword: passwordData.currentPassword,
          newPassword: passwordData.newPassword
        }),
      });

      const data = await response.json();

      if (data.success) {
        toast({
          title: "Password changed",
          description: "Your password has been updated successfully",
        });
        setChangePasswordOpen(false);
        setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' });
      } else {
        toast({
          title: "Error",
          description: data.error || "Failed to change password",
          variant: "destructive",
        });
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "An error occurred. Please try again.",
        variant: "destructive",
      });
    }
  };

  const handleLogout = async () => {
    const { logout } = await import('@/lib/auth');
    await logout();
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
        return 'bg-green-500';
      case 'enrolled':
        return 'bg-blue-500';
      case 'pending':
        return 'bg-yellow-500';
      default:
        return 'bg-gray-500';
    }
  };

  const getEnrollmentProgress = (enrollment: Enrollment) => {
    // Check if test is passed
    if (enrollment.test_completed && enrollment.test_score !== undefined && 
        enrollment.passing_score !== undefined && enrollment.test_score >= enrollment.passing_score) {
      return 100;
    }
    // Check if test is failed
    if (enrollment.test_completed && enrollment.test_score !== undefined && 
        enrollment.passing_score !== undefined && enrollment.test_score < enrollment.passing_score) {
      return 75; // Failed test shows 75% progress
    }
    // Test available but not taken
    if (enrollment.enrollment_status === 'completed' && !enrollment.test_completed) return 75;
    // Payment verified, training in progress
    if (enrollment.payment_status === 'succeeded' || enrollment.payment_status === 'verified') return 50;
    return 25;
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

  const testsPassedCount = enrollments.filter(e => 
    e.test_completed && e.test_score !== undefined && e.passing_score !== undefined && e.test_score >= e.passing_score
  ).length;

  const testsFailedCount = enrollments.filter(e => 
    e.test_completed && e.test_score !== undefined && e.passing_score !== undefined && e.test_score < e.passing_score
  ).length;

  const overallProgress = enrollments.length > 0 ? (testsPassedCount / enrollments.length) * 100 : 0;

  const stats = [
    {
      title: 'Enrolled Programs',
      value: enrollments.length,
      icon: BookOpen,
      color: 'text-blue-600',
      bgColor: 'bg-blue-100',
    },
    {
      title: 'Tests Passed',
      value: testsPassedCount,
      icon: CheckCircle,
      color: 'text-green-600',
      bgColor: 'bg-green-100',
    },
    {
      title: 'Tests Failed',
      value: testsFailedCount,
      icon: Clock,
      color: 'text-red-600',
      bgColor: 'bg-red-100',
    },
    {
      title: 'Certificates',
      value: certificates.length,
      icon: Award,
      color: 'text-purple-600',
      bgColor: 'bg-purple-100',
    },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-blue-50 dark:from-gray-900 dark:to-gray-800">
      {/* Header */}
      <div className="bg-white dark:bg-gray-800 shadow-sm border-b">
        <div className="container mx-auto px-4 py-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-4">
              <Link href="/">
                <a className="text-2xl font-bold text-primary">Bhumi Consultancy</a>
              </Link>
              <Badge variant="outline">{participant.status}</Badge>
            </div>
            <div className="flex items-center gap-2">
              <Dialog open={changePasswordOpen} onOpenChange={setChangePasswordOpen}>
                <DialogTrigger asChild>
                  <Button variant="outline" size="sm">
                    <Lock className="h-4 w-4 mr-2" />
                    Change Password
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Change Password</DialogTitle>
                    <DialogDescription>
                      Update your password to keep your account secure
                    </DialogDescription>
                  </DialogHeader>
                  <form onSubmit={handleChangePassword} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="currentPassword">Current Password</Label>
                      <Input
                        id="currentPassword"
                        type="password"
                        value={passwordData.currentPassword}
                        onChange={(e) => setPasswordData({...passwordData, currentPassword: e.target.value})}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="newPassword">New Password</Label>
                      <Input
                        id="newPassword"
                        type="password"
                        value={passwordData.newPassword}
                        onChange={(e) => setPasswordData({...passwordData, newPassword: e.target.value})}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="confirmPassword">Confirm New Password</Label>
                      <Input
                        id="confirmPassword"
                        type="password"
                        value={passwordData.confirmPassword}
                        onChange={(e) => setPasswordData({...passwordData, confirmPassword: e.target.value})}
                        required
                      />
                    </div>
                    <div className="flex gap-2 pt-4">
                      <Button type="submit" className="flex-1">Update Password</Button>
                      <Button type="button" variant="outline" onClick={() => setChangePasswordOpen(false)} className="flex-1">
                        Cancel
                      </Button>
                    </div>
                  </form>
                </DialogContent>
              </Dialog>
              <Button onClick={handleLogout} variant="ghost" size="sm">
                <LogOut className="h-4 w-4 mr-2" />
                Logout
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8">
        {/* Welcome Section */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
            Welcome back, {participant.full_name}!
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            Track your progress and manage your training programs
          </p>
          {enrollments.length > 0 && (
            <div className="mt-4 flex items-center gap-4">
              <span className="text-sm text-gray-500">Overall Completion:</span>
              <div className="flex-1 max-w-md">
                <Progress 
                  value={overallProgress} 
                  className="h-2"
                />
              </div>
              <span className="text-sm font-semibold">
                {Math.round(overallProgress)}%
              </span>
              <span className="text-xs text-gray-400">
                ({testsPassedCount} passed / {enrollments.length} total)
              </span>
            </div>
          )}
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          {stats.map((stat, index) => (
            <Card key={index} className="hover:shadow-lg transition-shadow">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600 dark:text-gray-400">
                      {stat.title}
                    </p>
                    <p className="text-3xl font-bold mt-2">{stat.value}</p>
                  </div>
                  <div className={`${stat.bgColor} p-3 rounded-lg`}>
                    <stat.icon className={`h-6 w-6 ${stat.color}`} />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Main Content with Tabs */}
        <Tabs defaultValue="overview" className="space-y-6">
          <TabsList className="grid w-full grid-cols-3 lg:w-[400px]">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="certificates">Certificates</TabsTrigger>
            <TabsTrigger value="profile">Profile</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>My Training Programs</CardTitle>
                <CardDescription>
                  View and manage your enrolled programs
                </CardDescription>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="text-center py-8">
                    <p className="text-gray-500">Loading enrollments...</p>
                  </div>
                ) : enrollments.length === 0 ? (
                  <div className="text-center py-12">
                    <GraduationCap className="h-16 w-16 mx-auto text-gray-300 mb-4" />
                    <p className="text-gray-500 mb-4">No enrollments yet</p>
                    <Link href="/training-programs">
                      <Button>Browse Programs</Button>
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {enrollments.map((enrollment) => (
                      <div key={enrollment.id} className="border rounded-lg p-6 hover:shadow-md transition-shadow">
                        <div className="flex justify-between items-start mb-4">
                          <div className="flex-1">
                            <h3 className="font-bold text-lg mb-2">{enrollment.program_title}</h3>
                            <div className="flex flex-wrap gap-2 mb-3">
                              <Badge className={getStatusColor(enrollment.enrollment_status)}>
                                {enrollment.enrollment_status}
                              </Badge>
                              <Badge variant="outline">
                                {enrollment.delivery_mode}
                              </Badge>
                              {enrollment.test_completed && (
                                <Badge className="bg-green-500">
                                  Score: {enrollment.test_score}%
                                </Badge>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Progress Bar */}
                        <div className="mb-4">
                          <div className="flex justify-between text-sm mb-2">
                            <span className="text-gray-600">Progress</span>
                            <span className="font-medium">{getEnrollmentProgress(enrollment)}%</span>
                          </div>
                          <Progress 
                            value={getEnrollmentProgress(enrollment)} 
                            className={`h-2 ${
                              enrollment.test_completed && 
                              enrollment.test_score !== undefined && 
                              enrollment.passing_score !== undefined && 
                              enrollment.test_score < enrollment.passing_score 
                                ? '[&>div]:bg-red-500' 
                                : ''
                            }`}
                          />
                        </div>

                        {/* Status Steps */}
                        <div className="flex items-center gap-2 text-sm mb-4">
                          <div className="flex items-center gap-1">
                            <CheckCircle className="h-4 w-4 text-green-500" />
                            <span className="text-gray-600">Payment</span>
                          </div>
                          <ChevronRight className="h-4 w-4 text-gray-400" />
                          <div className="flex items-center gap-1">
                            {enrollment.enrollment_status === 'completed' ? (
                              <CheckCircle className="h-4 w-4 text-green-500" />
                            ) : (
                              <Clock className="h-4 w-4 text-orange-500" />
                            )}
                            <span className="text-gray-600">Training</span>
                          </div>
                          <ChevronRight className="h-4 w-4 text-gray-400" />
                          <div className="flex items-center gap-1">
                            {enrollment.test_completed ? (
                              <CheckCircle className="h-4 w-4 text-green-500" />
                            ) : (
                              <Clock className="h-4 w-4 text-gray-400" />
                            )}
                            <span className="text-gray-600">Test</span>
                          </div>
                        </div>

                        {/* Program Status Info */}
                        {enrollment.test_completed && enrollment.test_score !== null && enrollment.test_score !== undefined ? (
                          enrollment.test_score >= (enrollment.passing_score || 70) ? (
                            <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg p-3">
                              <p className="text-sm text-green-700 dark:text-green-300 font-medium text-center">
                                ✅ Test Completed - Score: {enrollment.test_score}%
                              </p>
                            </div>
                          ) : (
                            <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-3">
                              <p className="text-sm text-red-700 dark:text-red-300 font-medium text-center">
                                ❌ Test Failed - Score: {enrollment.test_score}% (Required: {enrollment.passing_score || 70}%)
                              </p>
                            </div>
                          )
                        ) : enrollment.enrollment_status === 'completed' && !enrollment.test_completed ? (
                          <div className="bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800 rounded-lg p-3">
                            <p className="text-sm text-purple-700 dark:text-purple-300 text-center">
                              📝 Test available - Go to Tests section to take your test
                            </p>
                          </div>
                        ) : enrollment.enrollment_status === 'enrolled' ? (
                          <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-3">
                            <p className="text-sm text-blue-700 dark:text-blue-300 text-center">
                              🎓 Training in progress
                            </p>
                          </div>
                        ) : null}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="certificates" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>My Certificates</CardTitle>
                <CardDescription>
                  Download and share your achievements
                </CardDescription>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="text-center py-8">
                    <p className="text-gray-500">Loading certificates...</p>
                  </div>
                ) : certificates.length === 0 ? (
                  <div className="text-center py-12">
                    <Award className="h-16 w-16 mx-auto text-gray-300 mb-4" />
                    <p className="text-gray-500 mb-2">No certificates yet</p>
                    <p className="text-xs text-gray-400">
                      Complete programs and pass tests to earn certificates
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {certificates.map((cert) => (
                      <Card key={cert.id} className="hover:shadow-lg transition-shadow">
                        <CardContent className="p-6">
                          <div className="flex items-start justify-between mb-4">
                            <div className="h-12 w-12 rounded-lg bg-purple-100 dark:bg-purple-900 flex items-center justify-center">
                              <Award className="h-6 w-6 text-purple-600 dark:text-purple-400" />
                            </div>
                            <Badge>Verified</Badge>
                          </div>
                          <h3 className="font-semibold mb-2">{cert.training_title}</h3>
                          <p className="text-sm text-gray-500 mb-1">
                            Issued: {new Date(cert.issue_date).toLocaleDateString()}
                          </p>
                          <p className="text-xs text-gray-400 font-mono mb-4">
                            ID: {cert.certificate_id}
                          </p>
                          <Button 
                            variant="outline" 
                            className="w-full"
                            onClick={() => downloadCertificate(cert.certificate_id)}
                          >
                            <Download className="h-4 w-4 mr-2" />
                            Download Certificate
                          </Button>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="profile" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Profile Information</CardTitle>
                <CardDescription>
                  Your account details
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label className="text-sm text-gray-500">Participant ID</Label>
                    <p className="font-semibold">{participant.participant_id}</p>
                  </div>
                  <div>
                    <Label className="text-sm text-gray-500">Username</Label>
                    <p className="font-semibold">{participant.username}</p>
                  </div>
                  <div>
                    <Label className="text-sm text-gray-500">Full Name</Label>
                    <p className="font-semibold">{participant.full_name}</p>
                  </div>
                  <div>
                    <Label className="text-sm text-gray-500">Email</Label>
                    <p className="font-semibold flex items-center gap-2">
                      <Mail className="h-4 w-4 text-gray-400" />
                      {participant.email}
                    </p>
                  </div>
                  {participant.phone && (
                    <div>
                      <Label className="text-sm text-gray-500">Phone</Label>
                      <p className="font-semibold flex items-center gap-2">
                        <Phone className="h-4 w-4 text-gray-400" />
                        {participant.phone}
                      </p>
                    </div>
                  )}
                  <div>
                    <Label className="text-sm text-gray-500">Status</Label>
                    <Badge variant={participant.status === 'active' ? 'default' : 'secondary'}>
                      {participant.status}
                    </Badge>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Quick Actions</CardTitle>
                <CardDescription>
                  Common tasks and shortcuts
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <Link href="/training-programs">
                    <Button variant="outline" className="w-full justify-start">
                      <GraduationCap className="h-4 w-4 mr-2" />
                      Browse Programs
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
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
