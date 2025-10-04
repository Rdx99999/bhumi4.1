import { useState, useEffect } from 'react';
import { Link, useLocation, useParams } from 'wouter';
import { useQuery, useMutation } from '@tanstack/react-query';
import { queryClient, getQueryFn } from '@/lib/queryClient';
import { updateParticipant } from '@/lib/cloudflare-api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { Loader2, ArrowLeft, PlusCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { TrainingProgram, Participant } from '@shared/schema';
import { ParticipantEnrollmentDialog } from '@/components/ui/participant-enrollment-dialog';

export default function EditParticipant() {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const { id } = useParams();
  const participantId = parseInt(id!);
  const [enrollDialogOpen, setEnrollDialogOpen] = useState(false);

  const [participantData, setParticipantData] = useState({
    participantId: '',
    fullName: '',
    email: '',
    phone: '',
    enrollmentDate: '',
    status: 'active'
  });

  // Query participant
  const { data: participant, isLoading: isLoadingParticipant } = useQuery<{ data: Participant }>({
    queryKey: [`/api/participants/${participantId}`],
    queryFn: getQueryFn({ on401: "throw", authenticate: true }),
    enabled: !!participantId,
  });

  // Query enrollments for this participant
  const { data: enrollmentsData } = useQuery<{ data: any[] }>({
    queryKey: [`/api/enrollments?participantId=${participantId}`],
    queryFn: async () => {
      const csrfToken = document.cookie
        .split('; ')
        .find(row => row.startsWith('csrf_token='))
        ?.split('=')[1];

      const apiCode = sessionStorage.getItem('admin_api_code');

      console.log('Fetching enrollments with auth:', {
        hasCsrfToken: !!csrfToken,
        hasApiCode: !!apiCode,
        apiCodeLength: apiCode?.length
      });

      if (!apiCode) {
        throw new Error('Admin authentication required. Please log in as admin.');
      }

      const response = await fetch(`/api/enrollments?participantId=${participantId}`, {
        headers: {
          'X-CSRF-Token': csrfToken || '',
          'X-API-Code': apiCode,
        },
        credentials: 'include',
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({ error: 'Failed to fetch enrollments' }));
        console.error('Enrollment fetch failed:', response.status, error);
        throw new Error(error.error || 'Failed to fetch enrollments');
      }

      return response.json();
    },
    staleTime: 5000,
  });

  // Update participant data when query loads
  useEffect(() => {
    if (participant?.data) {
      const p = participant.data as any;

      setParticipantData({
        participantId: p.participantId || p.participant_id || '',
        fullName: p.fullName || p.full_name || '',
        email: p.email || '',
        phone: p.phone || '',
        enrollmentDate: (() => {
          const dateField = p.enrollmentDate || p.enrollment_date;
          if (!dateField) return '';
          try {
            if (dateField instanceof Date) {
              if (dateField.getFullYear() === 1970) return '';
              return dateField.toISOString().split('T')[0];
            }
            const date = new Date(dateField);
            if (isNaN(date.getTime()) || date.getFullYear() === 1970) return '';
            return date.toISOString().split('T')[0];
          } catch (error) {
            console.error('Error parsing date:', dateField, error);
            return '';
          }
        })(),
        status: (p.status as string) || 'active'
      });
    }
  }, [participant]);

  // Update participant mutation
  const updateParticipantMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number, data: Partial<Participant> }) => {
      console.log('Making API call to update participant:', id, 'with data:', data);
      const result = await updateParticipant(id, data);
      console.log('API response:', result);
      return result;
    },
    onSuccess: (result) => {
      console.log('Update successful:', result);
      queryClient.invalidateQueries({ queryKey: ['/api/participants'] });
      queryClient.invalidateQueries({ queryKey: [`/api/participants/${participantId}`] });
      toast({
        title: "Participant updated",
        description: "The participant has been successfully updated",
      });
      setLocation('/admin?section=participants');
    },
    onError: (error) => {
      console.error('Update failed:', error);
      toast({
        title: "Error updating participant",
        description: error instanceof Error ? error.message : "An unknown error occurred",
        variant: "destructive",
      });
    }
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const submissionData: any = {
      participantId: participantData.participantId,
      fullName: participantData.fullName,
      email: participantData.email,
      phone: participantData.phone || null,
      status: participantData.status,
      participant_id: participantData.participantId,
      full_name: participantData.fullName,
    };

    if (participantData.enrollmentDate && participantData.enrollmentDate.trim() !== '') {
      try {
        const dateStr = participantData.enrollmentDate;
        submissionData.enrollmentDate = dateStr;
        submissionData.enrollment_date = dateStr;
      } catch (error) {
        console.error('Invalid enrollment date:', participantData.enrollmentDate);
      }
    }

    updateParticipantMutation.mutate({ id: participantId, data: submissionData });
  };

  if (isLoadingParticipant) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 p-4 sm:p-6 lg:p-8">
      <div className="max-w-4xl mx-auto">
        <div className="mb-6">
          <Link href="/admin" className="inline-flex items-center text-blue-600 hover:text-blue-800 mb-4">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Admin Dashboard
          </Link>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">Edit Participant</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-2">Update the participant information.</p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Participant Details</CardTitle>
            <CardDescription>Update the information for this participant</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="participantId">Participant ID *</Label>
                  <Input
                    id="participantId"
                    value={participantData.participantId}
                    onChange={(e) => setParticipantData({ ...participantData, participantId: e.target.value })}
                    placeholder="Participant ID"
                    disabled // Usually don't change ID after creation
                    data-testid="input-participant-id"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="fullName">Full Name *</Label>
                  <Input
                    id="fullName"
                    value={participantData.fullName}
                    onChange={(e) => setParticipantData({ ...participantData, fullName: e.target.value })}
                    placeholder="Enter participant's full name"
                    required
                    data-testid="input-full-name"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="email">Email *</Label>
                  <Input
                    id="email"
                    type="email"
                    value={participantData.email}
                    onChange={(e) => setParticipantData({ ...participantData, email: e.target.value })}
                    placeholder="Enter email address"
                    required
                    data-testid="input-email"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="phone">Phone Number *</Label>
                  <Input
                    id="phone"
                    value={participantData.phone}
                    onChange={(e) => setParticipantData({ ...participantData, phone: e.target.value })}
                    placeholder="Enter phone number"
                    required
                    data-testid="input-phone"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="enrollmentDate">Registration Date</Label>
                  <Input
                    id="enrollmentDate"
                    type="date"
                    value={participantData.enrollmentDate}
                    onChange={(e) => setParticipantData({ ...participantData, enrollmentDate: e.target.value })}
                    data-testid="input-enrollment-date"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="status">Account Status *</Label>
                  <Select
                    value={participantData.status}
                    onValueChange={(value) => setParticipantData({ ...participantData, status: value })}
                  >
                    <SelectTrigger data-testid="select-status">
                      <SelectValue placeholder="Select account status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="pending_verification">Awaiting OTP Verification</SelectItem>
                      <SelectItem value="verified">Email Verified</SelectItem>
                      <SelectItem value="active">Active (Admin Created)</SelectItem>
                      <SelectItem value="rejected">Rejected</SelectItem>
                      <SelectItem value="withdrawn">Withdrawn</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-gray-500 mt-1">
                    {participantData.status === 'pending_verification' && '⏳ Registered, waiting for email OTP verification'}
                    {participantData.status === 'verified' && '✅ Email verified via OTP - can login'}
                    {participantData.status === 'active' && '✅ Admin-created account - can login'}
                    {participantData.status === 'rejected' && '❌ Account rejected - cannot login'}
                    {participantData.status === 'withdrawn' && '🚫 Account withdrawn/inactive'}
                  </p>
                </div>
              </div>

              <div className="flex space-x-4 pt-6">
                <Link href="/admin">
                  <Button type="button" variant="outline">Cancel</Button>
                </Link>
                <Button
                  type="submit"
                  disabled={updateParticipantMutation.isPending}
                  data-testid="button-update-participant"
                >
                  {updateParticipantMutation.isPending && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  Update Participant
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Program Enrollments Section */}
        <Card className="mt-6">
          <CardHeader>
            <div className="flex justify-between items-center">
              <div className="flex-1">
                <CardTitle>Program Enrollments</CardTitle>
                <CardDescription>
                  ✅ <strong>Multi-Program Support:</strong> This participant can be enrolled in multiple training programs
                </CardDescription>
              </div>
              <Button
                onClick={() => setEnrollDialogOpen(true)}
                size="sm"
              >
                <PlusCircle className="h-4 w-4 mr-2" />
                Enroll in Program
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {enrollmentsData?.data && enrollmentsData.data.length > 0 ? (
              <div className="space-y-4">
                <div className="bg-green-50 border border-green-200 rounded-lg p-3 mb-4">
                  <p className="text-sm text-green-800">
                    <strong>✓ Multi-Enrollment Active:</strong> This participant is enrolled in {enrollmentsData.data.length} program(s)
                  </p>
                </div>
                {enrollmentsData.data.map((enrollment: any, index: number) => (
                  <div key={enrollment.id} className="border rounded-lg p-4 hover:shadow-md transition-shadow">
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <Badge variant="outline" className="text-xs">
                            Enrollment #{index + 1}
                          </Badge>
                          <h4 className="font-semibold text-lg">{enrollment.program_title}</h4>
                        </div>
                        <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
                          <div>
                            <span className="text-gray-500">Enrollment Status:</span>{' '}
                            <Badge variant={enrollment.enrollment_status === 'enrolled' ? 'default' : 'secondary'}>
                              {enrollment.enrollment_status}
                            </Badge>
                          </div>
                          <div>
                            <span className="text-gray-500">Payment Status:</span>{' '}
                            <Badge variant={enrollment.payment_status === 'verified' || enrollment.payment_status === 'succeeded' ? 'default' : 'secondary'}>
                              {enrollment.payment_status}
                            </Badge>
                          </div>
                          <div>
                            <span className="text-gray-500">Delivery Mode:</span>{' '}
                            <span className="capitalize">{enrollment.delivery_mode}</span>
                          </div>
                          <div>
                            <span className="text-gray-500">Enrolled Date:</span>{' '}
                            {new Date(enrollment.enrolled_at).toLocaleDateString()}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8">
                <p className="text-gray-500 mb-2">
                  No program enrollments yet
                </p>
                <p className="text-sm text-blue-600">
                  💡 Click "Enroll in Program" above to add the first enrollment
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Enrollment Dialog */}
        {participantData.fullName && (
          <ParticipantEnrollmentDialog
            open={enrollDialogOpen}
            onOpenChange={setEnrollDialogOpen}
            participantId={participantId}
            participantName={participantData.fullName}
          />
        )}
      </div>
    </div>
  );
}