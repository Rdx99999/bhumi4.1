import { useEffect, useState } from 'react';
import { Link, useLocation } from 'wouter';
import { ParticipantLayout } from '@/components/participant/ParticipantLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import { Search, CheckCircle, Clock, XCircle, ArrowRight } from 'lucide-react';
import { ClipboardCheck } from 'lucide-react'; // Import ClipboardCheck

interface Enrollment {
  id: number;
  program_title: string;
  enrollment_status: string;
  payment_status: string;
  test_completed: boolean;
  test_score?: number;
  delivery_mode: string;
  enrolled_at: string;
  test_id?: number;
  passing_score?: number;
}

export default function MyPrograms() {
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [, setLocation] = useLocation();

  useEffect(() => {
    const fetchEnrollments = async () => {
      const storedParticipant = sessionStorage.getItem('participant');
      if (!storedParticipant) {
        setLocation('/participant/login');
        return;
      }

      const participant = JSON.parse(storedParticipant);

      try {
        // Get CSRF token from sessionStorage (set during login)
        const csrfToken = sessionStorage.getItem('csrf_token');

        console.log('Enrollments fetch - CSRF token status:', csrfToken ? 'present' : 'missing');

        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        };

        if (csrfToken) {
          headers['X-CSRF-Token'] = csrfToken;
        } else {
          console.error('CRITICAL: No CSRF token available for enrollments request');
          console.error('User needs to log out and log back in');
        }

        const response = await fetch(`/api/enrollments?participantId=${participant.id}`, {
          credentials: 'include',
          headers
        });

        // Handle authentication errors specifically
        if (response.status === 401) {
          console.error('Session expired, redirecting to login');
          setLocation('/participant/login');
          return;
        }

        const data = await response.json();
        if (data.success) {
          setEnrollments(data.data);
        } else {
          console.error('Failed to fetch enrollments:', data.error);
        }
      } catch (error) {
        console.error('Failed to fetch enrollments:', error);
      }
    };

    fetchEnrollments();
  }, []);

  const getStatusBadge = (enrollment: Enrollment) => {
    if (enrollment.test_completed) {
      // Check if test was passed or failed
      if (enrollment.test_score !== undefined && enrollment.passing_score !== undefined) {
        if (enrollment.test_score >= enrollment.passing_score) {
          return <Badge className="bg-green-500">Completed</Badge>;
        } else {
          return <Badge className="bg-red-500">Failed</Badge>;
        }
      }
      return <Badge className="bg-green-500">Completed</Badge>; // Default to completed if score data is missing
    }
    if (enrollment.payment_status === 'verified') {
      return <Badge className="bg-blue-500">Active</Badge>;
    }
    return <Badge variant="secondary">Pending</Badge>;
  };

  const getProgressSteps = (enrollment: Enrollment) => {
    const steps = [
      { label: 'Enrolled', completed: true },
      { label: 'Payment', completed: enrollment.payment_status === 'verified' },
      { label: 'Training', completed: enrollment.payment_status === 'verified' },
      { label: 'Test', completed: enrollment.test_completed },
      { label: 'Certificate', completed: enrollment.test_completed }
    ];
    return steps;
  };

  const calculateProgress = (enrollment: Enrollment) => {
    const steps = getProgressSteps(enrollment);
    const completed = steps.filter(s => s.completed).length;
    return Math.round((completed / steps.length) * 100);
  };

  const filteredEnrollments = enrollments.filter(e =>
    e.program_title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const activeEnrollments = filteredEnrollments.filter(e =>
    e.enrollment_status === 'enrolled' && e.payment_status === 'verified' && !e.test_completed
  );

  const completedEnrollments = filteredEnrollments.filter(e => e.test_completed);

  const renderEnrollmentCard = (enrollment: Enrollment) => (
    <Card key={enrollment.id} className="hover:shadow-md transition-shadow">
      <CardHeader>
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <CardTitle className="text-lg">{enrollment.program_title}</CardTitle>
            <p className="text-sm text-muted-foreground mt-1">
              Enrolled: {new Date(enrollment.enrolled_at).toLocaleDateString()}
            </p>
          </div>
          {getStatusBadge(enrollment)}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center gap-2">
          <Badge variant="outline">{enrollment.delivery_mode}</Badge>
          {enrollment.test_score !== undefined && (
            <Badge variant="outline">Score: {enrollment.test_score}%</Badge>
          )}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Progress</span>
            <span className="font-medium">{calculateProgress(enrollment)}%</span>
          </div>
          <Progress value={calculateProgress(enrollment)} className="h-2" />
        </div>

        <div className="space-y-2">
          {enrollment.payment_status === 'verified' && !enrollment.test_completed && enrollment.test_id && (
            <div className="bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800 rounded-lg p-3">
              <p className="text-sm text-purple-700 dark:text-purple-300 text-center">
                📝 Test available - Go to Tests section to take your test
              </p>
            </div>
          )}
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
            <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-3">
              <p className="text-sm text-yellow-700 dark:text-yellow-300 text-center">
                ⚠️ Program marked as completed, but test is not finished.
              </p>
            </div>
          ) : null}
          {enrollment.payment_status === 'pending' && (
            <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-3">
              <p className="text-sm text-amber-700 dark:text-amber-300 text-center">
                ⏳ Payment Pending
              </p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );

  return (
    <ParticipantLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">My Programs</h1>
            <p className="text-muted-foreground mt-2">Manage your enrolled training programs</p>
          </div>
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search programs..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>

        <Tabs defaultValue="all" className="space-y-4">
          <TabsList>
            <TabsTrigger value="all">All ({filteredEnrollments.length})</TabsTrigger>
            <TabsTrigger value="active">Active ({activeEnrollments.length})</TabsTrigger>
            <TabsTrigger value="completed">Completed ({completedEnrollments.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="all" className="space-y-4">
            {filteredEnrollments.length === 0 ? (
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-12">
                  <p className="text-muted-foreground mb-4">No programs found</p>
                  <Button asChild>
                    <Link href="/training-programs">Browse Programs</Link>
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {filteredEnrollments.map(renderEnrollmentCard)}
              </div>
            )}
          </TabsContent>

          <TabsContent value="active" className="space-y-4">
            {activeEnrollments.length === 0 ? (
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-12">
                  <p className="text-muted-foreground mb-4">No active programs</p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {activeEnrollments.map(renderEnrollmentCard)}
              </div>
            )}
          </TabsContent>

          <TabsContent value="completed" className="space-y-4">
            {completedEnrollments.length === 0 ? (
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-12">
                  <p className="text-muted-foreground mb-4">No completed programs yet</p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {completedEnrollments.map(renderEnrollmentCard)}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </ParticipantLayout>
  );
}