import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'wouter';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { useQuery } from '@tanstack/react-query';
import { Loader2, Clock, CheckCircle, XCircle, AlertCircle } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface Test {
  id: number;
  training_program_id: number;
  title: string;
  description: string;
  passing_score: number;
  time_limit_minutes: number;
  is_published: boolean;
}

interface Question {
  id: number;
  test_id: number;
  question_type: 'multiple_choice' | 'true_false' | 'short_answer';
  question_text: string;
  options: string[] | null;
  points: number;
  display_order: number;
}

interface Participant {
  id: number;
  email: string;
  full_name: string;
}

interface TestSession {
  sessionToken: string;
  expiresAt: string;
  testId: number;
  enrollmentId: number;
  participantId: number;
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
}

interface PreTestCheck {
  canTakeTest: boolean;
  error?: string;
  warnings?: string[];
}

export default function TakeTest() {
  const { toast } = useToast();
  const params = useParams();
  const testId = params.testId;
  const enrollmentId = params.enrollmentId;
  const [, setLocation] = useLocation();

  console.log('TakeTest params:', { testId, enrollmentId, allParams: params });

  const [participant, setParticipant] = useState<Participant | null>(null);
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [timeRemaining, setTimeRemaining] = useState<number | null>(null);
  const [testSession, setTestSession] = useState<TestSession | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSubmitDialog, setShowSubmitDialog] = useState(false);
  const [isTimeUp, setIsTimeUp] = useState(false);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [autoSubmitAttempted, setAutoSubmitAttempted] = useState(false);
  const [autoSubmitFailed, setAutoSubmitFailed] = useState(false);
  const [sessionCreating, setSessionCreating] = useState(false);
  const [preTestCheck, setPreTestCheck] = useState<PreTestCheck | null>(null);
  const [showInstructions, setShowInstructions] = useState(true);
  const [isVerifying, setIsVerifying] = useState(true);
  const [autoSaveStatus, setAutoSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [testStarted, setTestStarted] = useState(false);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);

  const { data: testResponse, isLoading: testLoading } = useQuery<{ success: boolean; data: Test }>({
    queryKey: [`/api/tests/${testId}`],
    enabled: !!testId,
  });

  const { data: questionsResponse, isLoading: questionsLoading } = useQuery<{ success: boolean; data: Question[] }>({
    queryKey: [`/api/tests/${testId}/questions?participantId=${participant?.id}&enrollmentId=${enrollmentId}`, participant?.id, enrollmentId],
    enabled: !!testId && !!testSession && !!participant?.id && !!enrollmentId,
  });

  const test = testResponse?.data;
  const questions = questionsResponse?.data || [];

  useEffect(() => {
    const loadParticipant = async () => {
      const storedParticipant = sessionStorage.getItem('participant');
      if (!storedParticipant) {
        toast({
          title: "Authentication required",
          description: "Please log in to take the test",
          variant: "destructive",
        });
        setLocation('/participant/login');
        return;
      }

      try {
        const parsedParticipant = JSON.parse(storedParticipant);
        setParticipant(parsedParticipant);

        // Perform pre-test verification (includes enrollment and payment checks)
        await performPreTestChecks(parsedParticipant.id);
      } catch (error) {
        console.error('Error loading participant:', error);
        // Don't redirect on error, just show message
        toast({
          title: "Error",
          description: "Failed to load participant data. Please try again.",
          variant: "destructive",
        });
        setIsVerifying(false);
      }
    };

    loadParticipant();
  }, []);

  const performPreTestChecks = async (participantId: number) => {
    setIsVerifying(true);
    const checks: PreTestCheck = {
      canTakeTest: true,
      warnings: []
    };

    try {
      // 1. Verify enrollment exists and belongs to participant
      let enrollmentResponse;
      try {
        // Get CSRF token from sessionStorage (set during login)
        const csrfToken = sessionStorage.getItem('csrf_token');
        
        console.log('Pre-test check - CSRF token status:', csrfToken ? 'present' : 'missing');
        console.log('EnrollmentId:', enrollmentId);

        const headers: Record<string, string> = {
          'Accept': 'application/json',
          'Content-Type': 'application/json'
        };

        // CRITICAL: Always include CSRF token for authenticated requests
        if (csrfToken) {
          headers['X-CSRF-Token'] = csrfToken;
          console.log('CSRF token included in enrollment verification request');
        } else {
          console.error('NO CSRF TOKEN AVAILABLE - Request will likely fail');
          console.error('Please log out and log back in to get a fresh session');
        }

        enrollmentResponse = await fetch(`/api/enrollments/${enrollmentId}`, {
          credentials: 'include', // Include cookies for authentication
          headers
        });
      } catch (error) {
        console.error('Network error fetching enrollment:', error);
        checks.canTakeTest = false;
        checks.error = "Network error. Please check your internet connection and try again.";
        setPreTestCheck(checks);
        setIsVerifying(false);
        return;
      }

      if (!enrollmentResponse.ok) {
        let errorText = 'Unknown error';
        try {
          const errorData = await enrollmentResponse.json();
          errorText = errorData.error || errorData.message || enrollmentResponse.statusText;
        } catch {
          errorText = await enrollmentResponse.text().catch(() => enrollmentResponse.statusText);
        }

        console.error('Enrollment fetch failed:', {
          status: enrollmentResponse.status,
          statusText: enrollmentResponse.statusText,
          error: errorText
        });
        checks.canTakeTest = false;
        checks.error = `Failed to verify enrollment (${enrollmentResponse.status}): ${errorText}`;
        setPreTestCheck(checks);
        setIsVerifying(false);
        return;
      }

      // Parse successful response
      let enrollmentData;
      try {
        enrollmentData = await enrollmentResponse.json();
        console.log('Enrollment data received:', enrollmentData);
      } catch (err) {
        console.error('Failed to parse enrollment response:', err);
        checks.canTakeTest = false;
        checks.error = "Failed to load enrollment data. Please refresh the page and try again.";
        setPreTestCheck(checks);
        setIsVerifying(false);
        return;
      }

      if (!enrollmentData.success || !enrollmentData.data) {
        checks.canTakeTest = false;
        checks.error = enrollmentData.error || "Enrollment not found";
        setPreTestCheck(checks);
        setIsVerifying(false);
        return;
      }

      const enrollmentInfo = enrollmentData.data;
      setEnrollment(enrollmentInfo);

      if (enrollmentInfo.participant_id !== participantId) {
        checks.canTakeTest = false;
        checks.error = "This enrollment does not belong to you";
        setPreTestCheck(checks);
        setIsVerifying(false);
        return;
      }

      // 2. Check enrollment status - Must be 'completed' by admin
      if (enrollmentInfo.enrollment_status !== 'completed') {
        checks.canTakeTest = false;
        checks.error = enrollmentInfo.enrollment_status === 'enrolled' 
          ? "Your training is in progress. The admin must mark your training as completed before you can take the test."
          : `Enrollment status is ${enrollmentInfo.enrollment_status}. Only participants with completed training can take tests.`;
        setPreTestCheck(checks);
        setIsVerifying(false);
        return;
      }

      // 3. Verify payment status
      if (enrollmentInfo.payment_status !== 'succeeded' && enrollmentInfo.payment_status !== 'verified') {
        checks.canTakeTest = false;
        checks.error = `Payment status is ${enrollmentInfo.payment_status}. Please complete payment before taking the test.`;
        setPreTestCheck(checks);
        setIsVerifying(false);
        return;
      }

      // 4. Check if test already completed
      if (enrollmentInfo.test_completed) {
        checks.canTakeTest = false;
        checks.error = `You have already completed this test with a score of ${enrollmentInfo.test_score}%. Test retakes are not allowed.`;
        setPreTestCheck(checks);
        setIsVerifying(false);
        return;
      }

      // 5. Check for existing test submissions (optional check - don't fail if endpoint doesn't exist)
      try {
        const submissionsResponse = await fetch(`/api/test-submissions?participantId=${participantId}&testId=${testId}`);
        if (submissionsResponse.ok) {
          const contentType = submissionsResponse.headers.get('content-type');
          if (contentType && contentType.includes('application/json')) {
            const submissionsData = await submissionsResponse.json();
            if (submissionsData.success && submissionsData.data && submissionsData.data.length > 0) {
              checks.canTakeTest = false;
              checks.error = "You have already submitted this test. Multiple submissions are not allowed.";
              setPreTestCheck(checks);
              setIsVerifying(false);
              return;
            }
          }
        }
      } catch (err) {
        // If submission check fails, continue anyway - the test session creation will do its own validation
        console.warn('Could not check existing submissions:', err);
      }

      setPreTestCheck(checks);
      setIsVerifying(false);
    } catch (error) {
      checks.canTakeTest = false;
      checks.error = "Failed to verify test eligibility. Please try again.";
      setPreTestCheck(checks);
      setIsVerifying(false);

      toast({
        title: "Verification Error",
        description: error instanceof Error ? error.message : "Failed to verify test eligibility",
        variant: "destructive",
      });
    }
  };

  useEffect(() => {
    if (test && participant && !testSession && !sessionCreating && preTestCheck?.canTakeTest) {
      createTestSession();
    }
  }, [test, participant, preTestCheck]);

  const createTestSession = async () => {
    if (!participant || !test || !enrollmentId) {
      console.error('Missing required data for test session:', { participant, test, enrollmentId });
      return;
    }

    setSessionCreating(true);
    try {
      const { generateBrowserFingerprint } = await import('@/lib/browser-fingerprint');
      
      // Get CSRF token from sessionStorage (set during login)
      const csrfToken = sessionStorage.getItem('csrf_token');

      const browserFingerprint = await generateBrowserFingerprint();

      // Log fingerprint for debugging in development
      console.log('Browser fingerprint generated:', browserFingerprint.substring(0, 16) + '...');
      console.log('CSRF token status:', csrfToken ? 'present' : 'missing');

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };

      if (csrfToken) {
        headers['X-CSRF-Token'] = csrfToken;
        console.log('CSRF token included in session creation');
      } else {
        console.error('CRITICAL: No CSRF token available for session creation');
        console.error('User needs to log out and log back in');
      }

      const requestBody = {
        enrollmentId: parseInt(enrollmentId),
        testId: parseInt(testId || '0'),
        participantId: participant.id,
        browserFingerprint,
      };

      console.log('Creating test session with:', requestBody);

      const response = await fetch('/api/test-sessions/create', {
        method: 'POST',
        headers,
        credentials: 'include', // Include cookies for session tracking
        body: JSON.stringify(requestBody),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        console.error('Test session creation failed:', result);
        throw new Error(result.error || 'Failed to create test session');
      }

      const session = result.data;
      console.log('Test session created successfully:', session);
      setTestSession(session);

      const expiryTime = new Date(session.expiresAt).getTime();
      const startTime = new Date().getTime();
      const remainingSeconds = Math.floor((expiryTime - startTime) / 1000);

      setTimeRemaining(remainingSeconds);
      setTestStarted(true); // Mark test as started
    } catch (error) {
      console.error('Test session creation error:', error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to start test session",
        variant: "destructive",
      });
      setLocation('/participant/dashboard');
    } finally {
      setSessionCreating(false);
    }
  };

  // Timer effect with server-side sync
  useEffect(() => {
    if (!testStarted || !timeRemaining || !testSession) return;

    const timer = setInterval(() => {
      setTimeRemaining((prev) => {
        if (prev === null || prev <= 0) {
          clearInterval(timer);

          // Set time up state and trigger auto-submit
          setIsTimeUp(true);
          setAutoSubmitAttempted(true);

          // Auto-submit the test
          handleSubmit();

          return 0;
        }

        // Show warnings at 5 minutes and 1 minute
        if (prev === 300) {
          toast({
            title: "⏰ 5 Minutes Remaining",
            description: "You have 5 minutes left to complete the test.",
            variant: "default",
          });
        } else if (prev === 60) {
          toast({
            title: "⚠️ 1 Minute Remaining",
            description: "Please submit your test soon!",
            variant: "destructive",
          });
        }

        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [testStarted, timeRemaining, testSession]);

  // Server-side time sync - Check every 30 seconds to prevent timer manipulation
  useEffect(() => {
    if (!testStarted || !testSession) return;

    const syncWithServer = async () => {
      try {
        const response = await fetch(`/api/test-sessions/${testSession.sessionToken}/time-remaining`);
        const result = await response.json();

        if (response.ok && result.success) {
          const serverTime = result.data.remainingSeconds;
          
          // Update client timer with server time
          setTimeRemaining((currentTime) => {
            // If server time is significantly different (more than 5 seconds), sync with server
            if (currentTime !== null && Math.abs(currentTime - serverTime) > 5) {
              console.log(`Timer synced with server: ${currentTime}s → ${serverTime}s`);
              return serverTime;
            }
            return currentTime;
          });

          // If server says time is up, force submit
          if (result.data.expired) {
            setIsTimeUp(true);
            setAutoSubmitAttempted(true);
            handleSubmit();
          }
        }
      } catch (error) {
        console.error('Failed to sync time with server:', error);
      }
    };

    // Sync every 30 seconds
    const syncInterval = setInterval(syncWithServer, 30000);

    // Initial sync after 10 seconds
    const initialSync = setTimeout(syncWithServer, 10000);

    return () => {
      clearInterval(syncInterval);
      clearTimeout(initialSync);
    };
  }, [testStarted, testSession]);

  // Auto-save effect - saves answers every 30 seconds
  useEffect(() => {
    if (!testStarted || Object.keys(answers).length === 0) return;

    const autoSaveInterval = setInterval(() => {
      setAutoSaveStatus('saving');

      // Save to sessionStorage as backup
      try {
        sessionStorage.setItem(`test_${testId}_answers`, JSON.stringify(answers));
        sessionStorage.setItem(`test_${testId}_timestamp`, new Date().toISOString());

        setAutoSaveStatus('saved');
        setTimeout(() => setAutoSaveStatus('idle'), 2000);
      } catch (error) {
        console.error('Auto-save failed:', error);
        setAutoSaveStatus('idle');
      }
    }, 30000); // Save every 30 seconds

    return () => clearInterval(autoSaveInterval);
  }, [testStarted, answers, testId]);

  // Restore saved answers on component mount
  useEffect(() => {
    if (!testId) return;

    try {
      const savedAnswers = sessionStorage.getItem(`test_${testId}_answers`);
      const savedTimestamp = sessionStorage.getItem(`test_${testId}_timestamp`);

      if (savedAnswers && savedTimestamp) {
        const timestamp = new Date(savedTimestamp);
        const now = new Date();
        const minutesSinceLastSave = (now.getTime() - timestamp.getTime()) / 60000;

        // Only restore if saved within last 2 hours
        if (minutesSinceLastSave < 120) {
          setAnswers(JSON.parse(savedAnswers));
          toast({
            title: "Answers Restored",
            description: "Your previous answers have been restored.",
          });
        }
      }
    } catch (error) {
      console.error('Failed to restore answers:', error);
    }
  }, [testId]);

  const handleAnswerChange = (questionId: number, answer: string) => {
    setAnswers({ ...answers, [questionId]: answer });
  };

  const handleSubmit = async () => {
    if (!participant || !test || !testSession) return;

    // Allow retry if this is a manual retry after auto-submit failure
    if (hasSubmitted && !autoSubmitFailed) return;

    setHasSubmitted(true);
    setIsSubmitting(true);
    setAutoSubmitFailed(false); // Reset failure state on retry

    try {
      const answerArray = questions.map(q => ({
        questionId: q.id,
        answer: answers[q.id] || '',
      }));

      const { getCSRFCookie } = await import('@/lib/auth');
      const { generateBrowserFingerprint } = await import('@/lib/browser-fingerprint');
      const csrfToken = getCSRFCookie();

      const browserFingerprint = await generateBrowserFingerprint();

      // Log fingerprint for debugging in development
      console.log('Browser fingerprint generated:', browserFingerprint.substring(0, 16) + '...');
      console.log('CSRF token from cookie:', csrfToken ? 'present' : 'missing');

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };

      if (csrfToken) {
        headers['X-CSRF-Token'] = csrfToken;
      }

      console.log('Submitting test with answers:', answerArray);

      const response = await fetch(`/api/test-sessions/${testSession.sessionToken}/submit`, {
        method: 'POST',
        headers,
        credentials: 'include',
        body: JSON.stringify({
          answers: answerArray,
          browserFingerprint,
        }),
      });

      console.log('Raw response status:', response.status);
      console.log('Raw response headers:', Object.fromEntries(response.headers.entries()));

      // Check content-type to ensure we got JSON
      const contentType = response.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        const responseText = await response.text();
        console.error('Non-JSON response received:', responseText);
        throw new Error(`Server returned non-JSON response (${contentType}). This usually means the request didn't reach the API correctly.`);
      }

      let result;
      try {
        result = await response.json();
        console.log('Parsed test submission response:', result);
      } catch (parseError) {
        console.error('JSON parse error:', parseError);
        throw new Error('Failed to parse server response. Please try again.');
      }

      if (!response.ok || !result.success) {
        console.error('Test submission failed:', result);
        throw new Error(result.error || 'Failed to submit test');
      }

      const { score, passed } = result.data;

      // Clear auto-saved answers after successful submission
      try {
        sessionStorage.removeItem(`test_${testId}_answers`);
        sessionStorage.removeItem(`test_${testId}_timestamp`);
      } catch (error) {
        console.error('Failed to clear saved answers:', error);
      }

      toast({
        title: "Test Submitted Successfully",
        description: `Your score: ${score}%. ${passed ? 'Congratulations! You passed!' : 'Better luck next time.'}`,
        variant: passed ? "default" : "destructive",
      });

      setTimeout(() => {
        setLocation('/participant/dashboard');
      }, 3000);
    } catch (error) {
      // If this was an auto-submit (time expired), mark as failed and keep hasSubmitted true
      // This prevents infinite retry loop while allowing manual retry
      if (isTimeUp || autoSubmitAttempted) {
        setAutoSubmitFailed(true);
        setHasSubmitted(true); // Keep true to prevent auto-retry loop
      } else {
        // Manual submission before time-up can retry immediately
        setHasSubmitted(false);
      }

      toast({
        title: "Error",
        description: isTimeUp || autoSubmitAttempted
          ? "Time expired. Your answers could not be submitted automatically. Please click 'Retry Submission' below."
          : error instanceof Error ? error.message : "Failed to submit test",
        variant: "destructive",
      });

      // Log the error for debugging
      console.error('Test submission error:', error, {
        sessionToken: testSession?.sessionToken,
        isTimeUp,
        autoSubmitAttempted,
        participantId: participant?.id,
        errorMessage: error instanceof Error ? error.message : String(error)
      });
    } finally {
      setIsSubmitting(false);
      setShowSubmitDialog(false);
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getAnsweredCount = () => {
    return Object.keys(answers).length;
  };

  // Loading state
  if (isVerifying || testLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
          <p className="text-gray-600">
            {isVerifying ? 'Verifying eligibility...' : 'Loading test...'}
          </p>
        </div>
      </div>
    );
  }

  // Pre-test check failed
  if (preTestCheck && !preTestCheck.canTakeTest) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <Card className="max-w-md">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-red-600">
              <XCircle className="h-5 w-5" />
              Cannot Take Test
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-gray-700">{preTestCheck.error}</p>
            {enrollment && (
              <div className="bg-gray-50 p-4 rounded-lg space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">Enrollment Status:</span>
                  <span className="font-semibold">{enrollment.enrollment_status}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Payment Status:</span>
                  <span className="font-semibold">{enrollment.payment_status}</span>
                </div>
                {enrollment.test_completed && (
                  <div className="flex justify-between">
                    <span className="text-gray-600">Test Score:</span>
                    <span className="font-semibold">{enrollment.test_score}%</span>
                  </div>
                )}
              </div>
            )}
            <Link href="/participant/dashboard">
              <Button className="w-full">Back to Dashboard</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Show instructions before starting test
  if (showInstructions && test && !testSession) {
    return (
      <div className="min-h-screen bg-gray-50 p-4">
        <div className="container mx-auto max-w-3xl">
          <Card>
            <CardHeader>
              <CardTitle className="text-2xl">{test.title}</CardTitle>
              <CardDescription>Please read the instructions carefully before starting</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {test.description && (
                <div>
                  <h3 className="font-semibold mb-2">Test Description</h3>
                  <p className="text-gray-700">{test.description}</p>
                </div>
              )}

              <div className="bg-blue-50 p-4 rounded-lg space-y-3">
                <h3 className="font-semibold text-blue-900">Important Instructions</h3>
                <ul className="space-y-2 text-sm text-blue-800">
                  <li className="flex items-start gap-2">
                    <Clock className="h-4 w-4 mt-0.5 flex-shrink-0" />
                    <span>Time Limit: <strong>{test.time_limit_minutes} minutes</strong></span>
                  </li>
                  <li className="flex items-start gap-2">
                    <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
                    <span>Passing Score: <strong>{test.passing_score}%</strong></span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
                    <span>You can only take this test <strong>once</strong>. Make sure you're ready.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
                    <span>The test will auto-submit when time runs out.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
                    <span>Do not refresh the page or navigate away during the test.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
                    <span>Ensure you have a stable internet connection.</span>
                  </li>
                </ul>
              </div>

              {enrollment && (
                <div className="bg-green-50 p-4 rounded-lg space-y-2">
                  <h3 className="font-semibold text-green-900">Enrollment Details</h3>
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div>
                      <span className="text-green-700">Program:</span>
                      <p className="font-semibold text-green-900">{enrollment.program_title}</p>
                    </div>
                    <div>
                      <span className="text-green-700">Delivery Mode:</span>
                      <p className="font-semibold text-green-900 capitalize">{enrollment.delivery_mode}</p>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex gap-4">
                <Link href="/participant/dashboard" className="flex-1">
                  <Button variant="outline" className="w-full">
                    Cancel
                  </Button>
                </Link>
                <Button
                  onClick={() => setShowInstructions(false)}
                  className="flex-1"
                  disabled={sessionCreating}
                >
                  {sessionCreating ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Starting...
                    </>
                  ) : (
                    'Start Test'
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  if (sessionCreating) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
          <p className="text-gray-600">Starting test session...</p>
        </div>
      </div>
    );
  }

  if (!test || !participant || !testSession) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Card className="max-w-md">
          <CardContent className="pt-6">
            <p className="text-center text-gray-600">
              {!test ? 'Test not found' : 'Failed to start test session'}
            </p>
            <Link href="/participant/dashboard">
              <Button className="w-full mt-4">Back to Dashboard</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (questionsLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
          <p className="text-gray-600">Loading questions...</p>
        </div>
      </div>
    );
  }

  const answeredCount = getAnsweredCount();
  const totalQuestions = questions.length;

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white shadow-sm sticky top-0 z-10">
        <div className="container mx-auto px-4 py-4">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-xl font-bold text-gray-900">{test.title}</h1>
              <p className="text-sm text-gray-500">
                Questions: {answeredCount}/{totalQuestions} answered
              </p>
            </div>
            <div className="flex items-center gap-4">
              {autoSaveStatus !== 'idle' && (
                <div className="flex items-center gap-2 text-sm">
                  {autoSaveStatus === 'saving' && (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin text-blue-500" />
                      <span className="text-gray-600">Saving...</span>
                    </>
                  )}
                  {autoSaveStatus === 'saved' && (
                    <>
                      <CheckCircle className="h-4 w-4 text-green-500" />
                      <span className="text-green-600">Saved</span>
                    </>
                  )}
                </div>
              )}
              <div className={`flex items-center gap-2 px-4 py-2 rounded-lg ${
                timeRemaining !== null && timeRemaining < 300 ? 'bg-red-100 text-red-700' : 'bg-blue-100 text-blue-700'
              }`}>
                <Clock className="h-5 w-5" />
                <span className="font-mono font-semibold">{timeRemaining !== null ? formatTime(timeRemaining) : '--:--'}</span>
              </div>
              <Button
                onClick={() => setShowSubmitDialog(true)}
                disabled={isSubmitting || hasSubmitted}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Submitting...
                  </>
                ) : (
                  'Submit Test'
                )}
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8 max-w-4xl">
        {test.description && (
          <Card className="mb-6">
            <CardHeader>
              <CardTitle className="text-lg">Test Instructions</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-gray-600">{test.description}</p>
              <div className="mt-4 flex gap-4 text-sm">
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 text-blue-500" />
                  <span>Passing Score: {test.passing_score}%</span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-blue-500" />
                  <span>Time Limit: {test.time_limit_minutes} minutes</span>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Question Navigator - Show all questions with status */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="text-base">Question Progress</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {questions.map((question, index) => (
                <button
                  key={question.id}
                  onClick={() => setCurrentQuestionIndex(index)}
                  className={`w-10 h-10 rounded-lg font-medium transition-all ${
                    currentQuestionIndex === index
                      ? 'bg-blue-600 text-white ring-2 ring-blue-300'
                      : answers[question.id]
                      ? 'bg-green-500 text-white hover:bg-green-600'
                      : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                  }`}
                >
                  {index + 1}
                </button>
              ))}
            </div>
            <div className="mt-4 flex items-center gap-4 text-sm">
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-green-500 rounded"></div>
                <span>Answered ({answeredCount})</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-gray-200 rounded"></div>
                <span>Unanswered ({totalQuestions - answeredCount})</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Current Question Display */}
        {questions.length > 0 && questions[currentQuestionIndex] && (
          <Card className="border-2 border-blue-200 shadow-lg">
            <CardHeader>
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="bg-blue-600 text-white px-3 py-1 rounded-full text-sm font-medium">
                    Question {currentQuestionIndex + 1} of {questions.length}
                  </div>
                  <div className="text-sm text-gray-500 flex items-center gap-2">
                    <Clock className="h-4 w-4" />
                    {timeRemaining !== null ? formatTime(timeRemaining) : '--:--'}
                  </div>
                </div>
                <div className="text-sm font-medium text-gray-600">
                  {questions[currentQuestionIndex].points} {questions[currentQuestionIndex].points === 1 ? 'point' : 'points'}
                </div>
              </div>
              <CardTitle className="text-xl leading-relaxed">
                {questions[currentQuestionIndex].question_text}
              </CardTitle>
              {autoSaveStatus === 'saving' && (
                <span className="text-xs text-gray-500 flex items-center gap-1 mt-2">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Saving...
                </span>
              )}
              {autoSaveStatus === 'saved' && (
                <span className="text-xs text-green-600 flex items-center gap-1 mt-2">
                  ✓ Saved
                </span>
              )}
            </CardHeader>
            <CardContent className="pt-6">
              {questions[currentQuestionIndex].question_type === 'multiple_choice' && questions[currentQuestionIndex].options && (
                <RadioGroup
                  value={answers[questions[currentQuestionIndex].id] || ''}
                  onValueChange={(value) => handleAnswerChange(questions[currentQuestionIndex].id, value)}
                  className="space-y-3"
                >
                  {questions[currentQuestionIndex].options.map((option, optionIndex) => (
                    <div 
                      key={optionIndex} 
                      className={`flex items-center space-x-3 p-4 rounded-lg border-2 transition-all cursor-pointer ${
                        answers[questions[currentQuestionIndex].id] === option
                          ? 'border-blue-500 bg-blue-50'
                          : 'border-gray-200 hover:border-blue-300 hover:bg-gray-50'
                      }`}
                      onClick={() => handleAnswerChange(questions[currentQuestionIndex].id, option)}
                    >
                      <RadioGroupItem value={option} id={`q${questions[currentQuestionIndex].id}-opt${optionIndex}`} />
                      <Label 
                        htmlFor={`q${questions[currentQuestionIndex].id}-opt${optionIndex}`} 
                        className="cursor-pointer flex-1 text-base"
                      >
                        {option}
                      </Label>
                    </div>
                  ))}
                </RadioGroup>
              )}

              {/* Navigation Buttons */}
              <div className="flex items-center justify-between mt-8 pt-6 border-t">
                <Button
                  variant="outline"
                  onClick={() => setCurrentQuestionIndex(Math.max(0, currentQuestionIndex - 1))}
                  disabled={currentQuestionIndex === 0}
                  className="min-w-[120px]"
                >
                  Previous
                </Button>

                {currentQuestionIndex < questions.length - 1 ? (
                  <Button
                    onClick={() => setCurrentQuestionIndex(currentQuestionIndex + 1)}
                    className="min-w-[120px]"
                  >
                    Next
                  </Button>
                ) : (
                  <Button
                    onClick={() => setShowSubmitDialog(true)}
                    className="min-w-[120px] bg-green-600 hover:bg-green-700"
                  >
                    Finish Test
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      <AlertDialog open={showSubmitDialog} onOpenChange={setShowSubmitDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Submit Test?</AlertDialogTitle>
            <AlertDialogDescription>
              {answeredCount === totalQuestions ? (
                `You have answered all ${totalQuestions} questions. Are you sure you want to submit your test? This action cannot be undone.`
              ) : (
                `You have only answered ${answeredCount} out of ${totalQuestions} questions. Unanswered questions will be marked as incorrect. Are you sure you want to submit?`
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isSubmitting}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleSubmit} disabled={isSubmitting}>
              {isSubmitting ? 'Submitting...' : 'Submit Test'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={isTimeUp} onOpenChange={setIsTimeUp}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Time's Up!</AlertDialogTitle>
            <AlertDialogDescription>
              {autoSubmitFailed ? (
                "The time limit has been reached, but we couldn't submit your test automatically. Please click 'Retry Submission' to submit your answers."
              ) : (
                "The time limit for this test has been reached. Your test is being submitted automatically."
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {autoSubmitFailed && (
            <AlertDialogFooter>
              <AlertDialogAction 
                onClick={() => {
                  setAutoSubmitFailed(false);
                  setHasSubmitted(false);
                  handleSubmit();
                }}
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Retrying...
                  </>
                ) : (
                  'Retry Submission'
                )}
              </AlertDialogAction>
            </AlertDialogFooter>
          )}
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}