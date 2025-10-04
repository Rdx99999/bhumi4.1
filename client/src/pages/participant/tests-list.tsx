import { useEffect, useState } from 'react';
import { Link, useLocation } from 'wouter';
import { ParticipantLayout } from '@/components/participant/ParticipantLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ClipboardList, Clock, CheckCircle, ArrowRight, Trophy, XCircle, Download } from 'lucide-react';

interface Enrollment {
  id: number;
  program_title: string;
  test_completed: boolean;
  test_score?: number;
  test_id?: number;
  payment_status: string;
  passing_score?: number;
  time_limit_minutes?: number;
}

export default function TestsList() {
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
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
        const headers: Record<string, string> = { 
          'Content-Type': 'application/json' 
        };

        // Include CSRF token for authenticated requests
        if (csrfToken) {
          headers['X-CSRF-Token'] = csrfToken;
        }

        const response = await fetch(`/api/enrollments?participantId=${participant.id}`, {
          credentials: 'include',
          headers
        });
        const data = await response.json();
        if (data.success) {
          // Fetch test details for each enrollment to get time limits
          const enrollmentsWithTests = await Promise.all(
            data.data.map(async (enrollment: Enrollment) => {
              if (enrollment.test_id) {
                try {
                  const testResponse = await fetch(`/api/tests/${enrollment.test_id}`, {
                    credentials: 'include',
                    headers
                  });
                  const testData = await testResponse.json();
                  if (testData.success) {
                    return {
                      ...enrollment,
                      time_limit_minutes: testData.data.time_limit_minutes || 30
                    };
                  }
                } catch (error) {
                  console.error(`Failed to fetch test ${enrollment.test_id}:`, error);
                }
              }
              return enrollment;
            })
          );
          setEnrollments(enrollmentsWithTests);
        }
      } catch (error) {
        console.error('Failed to fetch enrollments:', error);
      }
    };

    fetchEnrollments();
  }, []);

  const availableTests = enrollments.filter(e => 
    !e.test_completed && e.test_id && e.payment_status === 'verified'
  );

  const completedTests = enrollments.filter(e => e.test_completed);

  return (
    <ParticipantLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Tests & Assessments</h1>
          <p className="text-muted-foreground mt-2">Complete your assessments to earn certificates</p>
        </div>

        <Tabs defaultValue="available" className="space-y-4">
          <TabsList>
            <TabsTrigger value="available">Available ({availableTests.length})</TabsTrigger>
            <TabsTrigger value="completed">Completed ({completedTests.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="available" className="space-y-4">
            {availableTests.length === 0 ? (
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-12">
                  <ClipboardList className="h-16 w-16 text-muted-foreground mb-4" />
                  <p className="text-muted-foreground mb-2">No tests available</p>
                  <p className="text-sm text-muted-foreground mb-4">Enroll in a program to take tests</p>
                  <Button asChild>
                    <Link href="/training-programs">Browse Programs</Link>
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {availableTests.map((enrollment) => (
                  <Card key={enrollment.id} className="hover:shadow-lg transition-shadow">
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <CardTitle className="text-lg">{enrollment.program_title}</CardTitle>
                          <CardDescription className="mt-2">Assessment Test</CardDescription>
                        </div>
                        <Badge className="bg-purple-500">Available</Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Clock className="h-4 w-4" />
                        <span>Time limit: {enrollment.time_limit_minutes || 30} minutes</span>
                      </div>

                      <Button asChild className="w-full">
                        <Link href={`/participant/take-test/${enrollment.test_id}/${enrollment.id}`}>
                          Start Test
                          <ArrowRight className="ml-2 h-4 w-4" />
                        </Link>
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="completed" className="space-y-4">
            {completedTests.length === 0 ? (
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-12">
                  <CheckCircle className="h-16 w-16 text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">No completed tests yet</p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {completedTests.map((enrollment) => (
                  <Card key={enrollment.id} className="hover:shadow-lg transition-shadow">
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <CardTitle className="text-lg">{enrollment.program_title}</CardTitle>
                          <CardDescription className="mt-2">Completed</CardDescription>
                        </div>
                        <Badge 
                          variant={enrollment.test_score && enrollment.test_score >= (enrollment.passing_score || 70) ? "default" : "destructive"}
                          className={enrollment.test_score && enrollment.test_score >= (enrollment.passing_score || 70) ? "bg-green-500 hover:bg-green-600" : "bg-red-500 hover:bg-red-600"}
                        >
                          {enrollment.test_score && enrollment.test_score >= (enrollment.passing_score || 70) ? (
                            <>
                              <CheckCircle className="h-3 w-3 mr-1" />
                              Passed ({enrollment.test_score}% ≥ {enrollment.passing_score || 70}%)
                            </>
                          ) : (
                            <>
                              <XCircle className="h-3 w-3 mr-1" />
                              Failed ({enrollment.test_score}% &lt; {enrollment.passing_score || 70}%)
                            </>
                          )}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="flex items-center justify-between p-3 bg-amber-50 dark:bg-amber-950 rounded-lg">
                        <div className="flex items-center gap-2">
                          <Trophy className="h-5 w-5 text-amber-500" />
                          <span className="font-semibold">Score</span>
                        </div>
                        <span className="text-2xl font-bold text-amber-600">
                          {enrollment.test_score}%
                        </span>
                      </div>

                      <div className="flex gap-2">
                        <Button 
                          variant="outline" 
                          className="flex-1"
                          onClick={async () => {
                            try {
                              const certsResponse = await fetch('/api/certificates', {
                                credentials: 'include'
                              });
                              const certsData = await certsResponse.json();
                              
                              if (certsData.success && certsData.data) {
                                const participantCert = certsData.data.find(
                                  (c: any) => c.training_program_id === enrollment.training_program_id && 
                                             c.participant_id === enrollment.participant_id
                                );
                                
                                if (participantCert) {
                                  const response = await fetch(`/api/certificates/download/${participantCert.certificate_id}`, {
                                    credentials: 'include'
                                  });
                                  
                                  if (response.ok) {
                                    const contentType = response.headers.get('content-type');
                                    
                                    if (contentType && contentType.includes('application/json')) {
                                      const data = await response.json();
                                      if (data.success && data.data && (data.data.downloadUrl || data.data.url)) {
                                        window.open(data.data.downloadUrl || data.data.url, '_blank');
                                        toast({
                                          title: "Success",
                                          description: "Certificate download started",
                                        });
                                      }
                                    } else {
                                      const blob = await response.blob();
                                      const url = window.URL.createObjectURL(blob);
                                      const a = document.createElement('a');
                                      a.href = url;
                                      a.download = `certificate_${participantCert.certificate_id}.pdf`;
                                      document.body.appendChild(a);
                                      a.click();
                                      window.URL.revokeObjectURL(url);
                                      document.body.removeChild(a);
                                      toast({
                                        title: "Success",
                                        description: "Certificate downloaded",
                                      });
                                    }
                                  }
                                }
                              }
                            } catch (error) {
                              toast({
                                title: "Error",
                                description: "Failed to download certificate",
                                variant: "destructive",
                              });
                            }
                          }}
                        >
                          <Download className="mr-2 h-4 w-4" />
                          Download
                        </Button>
                        <Button variant="outline" asChild className="flex-1">
                          <Link href="/participant/certificates">
                            View All
                            <ArrowRight className="ml-2 h-4 w-4" />
                          </Link>
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </ParticipantLayout>
  );
}