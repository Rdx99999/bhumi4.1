import { useEffect, useState } from 'react';
import { Link, useLocation } from 'wouter';
import { ParticipantLayout } from '@/components/participant/ParticipantLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { GraduationCap, ClipboardCheck, Award, TrendingUp, BookOpen, MessageCircle, ArrowRight } from 'lucide-react';

interface Enrollment {
  id: number;
  program_title: string;
  enrollment_status: string;
  payment_status: string;
  test_completed: boolean;
  test_score?: number;
  delivery_mode: string;
  test_id?: number;
  passing_score?: number;
}

export default function DashboardOverview() {
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [certificates, setCertificates] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [, setLocation] = useLocation();

  useEffect(() => {
    const fetchData = async () => {
      const storedParticipant = sessionStorage.getItem('participant');
      if (!storedParticipant) {
        setLocation('/participant/login');
        return;
      }

      const participant = JSON.parse(storedParticipant);

      try {
        const [enrollmentsRes, certificatesRes] = await Promise.all([
          fetch(`/api/enrollments?participantId=${participant.id}`, {
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' }
          }),
          fetch(`/api/certificates?participantId=${participant.id}`, {
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' }
          })
        ]);

        const enrollmentsData = await enrollmentsRes.json();
        const certificatesData = await certificatesRes.json();

        if (enrollmentsData.success) {
          setEnrollments(enrollmentsData.data);
        }
        if (certificatesData.success) {
          const participantCertificates = certificatesData.data.filter((cert: any) => 
            cert.participant_id === participant.id
          );
          setCertificates(participantCertificates);
        }
      } catch (error) {
        console.error('Failed to fetch data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const storedParticipant = sessionStorage.getItem('participant');
  const participant = storedParticipant ? JSON.parse(storedParticipant) : null;

  const activeEnrollments = enrollments.filter(e => 
    e.enrollment_status === 'enrolled' && e.payment_status === 'verified'
  );

  const availableTests = activeEnrollments.filter(e => 
    !e.test_completed && e.test_id
  );

  const completedTests = enrollments.filter(e => e.test_completed);

  const calculateOverallProgress = () => {
    if (enrollments.length === 0) return 0;
    // Only count passed tests as completed
    const passed = enrollments.filter(e => 
      e.test_completed && 
      e.test_score !== undefined && 
      e.test_score !== null &&
      (e.passing_score ? e.test_score >= e.passing_score : e.test_score >= 70)
    ).length;
    return Math.round((passed / enrollments.length) * 100);
  };

  return (
    <ParticipantLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Welcome back, {participant?.full_name || 'User'}!</h1>
          <p className="text-muted-foreground mt-2">Here's your learning progress overview</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Active Programs
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between">
                <div className="text-3xl font-bold">{activeEnrollments.length}</div>
                <GraduationCap className="h-10 w-10 text-blue-500" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Tests Available
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between">
                <div className="text-3xl font-bold">{availableTests.length}</div>
                <ClipboardCheck className="h-10 w-10 text-purple-500" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Certificates
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between">
                <div className="text-3xl font-bold">{certificates.length}</div>
                <Award className="h-10 w-10 text-amber-500" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Overall Progress
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between">
                <div className="text-3xl font-bold">{calculateOverallProgress()}%</div>
                <TrendingUp className="h-10 w-10 text-green-500" />
              </div>
            </CardContent>
          </Card>
        </div>

        {activeEnrollments.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Continue Learning</CardTitle>
              <CardDescription>Pick up where you left off</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {activeEnrollments.slice(0, 3).map((enrollment) => {
                  const isPassed = enrollment.test_completed && 
                    enrollment.test_score !== undefined && 
                    enrollment.test_score !== null &&
                    (enrollment.passing_score ? enrollment.test_score >= enrollment.passing_score : enrollment.test_score >= 70);
                  
                  const isFailed = enrollment.test_completed && 
                    enrollment.test_score !== undefined && 
                    enrollment.test_score !== null &&
                    (enrollment.passing_score ? enrollment.test_score < enrollment.passing_score : enrollment.test_score < 70);
                  
                  const progress = isPassed ? 100 : isFailed ? 75 : enrollment.test_completed ? 50 : 25;

                  return (
                    <div key={enrollment.id} className="flex items-center justify-between p-4 border rounded-lg hover:bg-accent/50 transition-colors">
                      <div className="flex-1 space-y-2">
                        <div className="flex items-center gap-2">
                          <h3 className="font-semibold">{enrollment.program_title}</h3>
                          <Badge variant={isPassed ? "default" : isFailed ? "destructive" : "secondary"}>
                            {enrollment.delivery_mode}
                          </Badge>
                          {isFailed && (
                            <Badge variant="destructive" className="text-xs">
                              Failed
                            </Badge>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <Progress 
                            value={progress} 
                            className={`flex-1 max-w-xs h-2 ${isFailed ? '[&>div]:bg-red-500' : ''}`}
                          />
                          <span className="text-sm text-muted-foreground">{progress}%</span>
                        </div>
                      </div>
                      <Button asChild>
                        <Link href={isPassed ? `/participant/certificates` : `/participant/tests`}>
                          {isPassed ? 'View Certificate' : isFailed ? 'Retake Test' : 'Continue'}
                          <ArrowRight className="ml-2 h-4 w-4" />
                        </Link>
                      </Button>
                    </div>
                  );
                })}
              </div>
              {activeEnrollments.length > 3 && (
                <Button variant="outline" className="w-full mt-4" asChild>
                  <Link href="/participant/programs">View All Programs</Link>
                </Button>
              )}
            </CardContent>
          </Card>
        )}

        <div>
          <h2 className="text-xl font-semibold mb-4">Quick Actions</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="hover:shadow-lg transition-shadow cursor-pointer group" onClick={() => setLocation('/training-programs')}>
              <CardContent className="p-6 text-center">
                <GraduationCap className="h-12 w-12 mx-auto mb-4 text-blue-500 group-hover:scale-110 transition-transform" />
                <h3 className="font-semibold mb-2">Browse Programs</h3>
                <p className="text-sm text-muted-foreground">Explore new training opportunities</p>
              </CardContent>
            </Card>

            <Card className="hover:shadow-lg transition-shadow cursor-pointer group" onClick={() => setLocation('/participant/tests')}>
              <CardContent className="p-6 text-center">
                <ClipboardCheck className="h-12 w-12 mx-auto mb-4 text-purple-500 group-hover:scale-110 transition-transform" />
                <h3 className="font-semibold mb-2">Take Tests</h3>
                <p className="text-sm text-muted-foreground">Complete your assessments</p>
              </CardContent>
            </Card>

            <Card className="hover:shadow-lg transition-shadow cursor-pointer group" onClick={() => setLocation('/participant/certificates')}>
              <CardContent className="p-6 text-center">
                <Award className="h-12 w-12 mx-auto mb-4 text-amber-500 group-hover:scale-110 transition-transform" />
                <h3 className="font-semibold mb-2">View Certificates</h3>
                <p className="text-sm text-muted-foreground">Download and share</p>
              </CardContent>
            </Card>

            <Card className="hover:shadow-lg transition-shadow cursor-pointer group" onClick={() => setLocation('/participant/support')}>
              <CardContent className="p-6 text-center">
                <MessageCircle className="h-12 w-12 mx-auto mb-4 text-green-500 group-hover:scale-110 transition-transform" />
                <h3 className="font-semibold mb-2">Get Support</h3>
                <p className="text-sm text-muted-foreground">We're here to help</p>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </ParticipantLayout>
  );
}