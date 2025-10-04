import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { Loader2 } from "lucide-react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { queryClient, getQueryFn } from "@/lib/queryClient";
import type { TrainingProgram } from "@shared/schema";

interface ParticipantEnrollmentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  participantId: number;
  participantName: string;
}

export function ParticipantEnrollmentDialog({
  open,
  onOpenChange,
  participantId,
  participantName,
}: ParticipantEnrollmentDialogProps) {
  const { toast } = useToast();
  const [enrollmentData, setEnrollmentData] = useState({
    trainingProgramId: '',
    deliveryMode: 'online',
    paymentMethod: 'offline',
    paymentStatus: 'pending',
    enrollmentStatus: 'pending',
    transactionReference: '',
    paymentNotes: ''
  });

  // Query training programs for the dropdown
  const { data: programs } = useQuery<{ data: TrainingProgram[] }>({
    queryKey: ['/api/training-programs'],
    staleTime: 10000,
    queryFn: getQueryFn({ on401: "throw", authenticate: true }),
  });

  // Create enrollment mutation
  const createEnrollmentMutation = useMutation({
    mutationFn: async (data: any) => {
      // Get CSRF token from cookie
      const csrfToken = document.cookie
        .split('; ')
        .find(row => row.startsWith('csrf_token='))
        ?.split('=')[1];

      // Get admin API code from sessionStorage
      const apiCode = sessionStorage.getItem('admin_api_code');

      console.log('Creating enrollment with auth:', { 
        hasCsrfToken: !!csrfToken, 
        hasApiCode: !!apiCode,
        apiCodeLength: apiCode?.length 
      });

      if (!apiCode) {
        throw new Error('Admin authentication required. Please ensure you are logged in as admin.');
      }

      const response = await fetch('/api/enrollments/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken || '',
          'X-API-Code': apiCode,
        },
        credentials: 'include', // Include cookies for authentication
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const contentType = response.headers.get('content-type');
        if (contentType && contentType.includes('application/json')) {
          const error = await response.json();
          throw new Error(error.error || 'Failed to create enrollment');
        } else {
          // HTML error page was returned
          const errorText = await response.text();
          console.error('Server returned HTML error:', errorText.substring(0, 200));
          throw new Error(`Server error: ${response.status} - Authentication failed. Please ensure admin API code is set.`);
        }
      }

      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/participants'] });
      queryClient.invalidateQueries({ queryKey: ['/api/enrollments'] });
      toast({
        title: "Enrollment created",
        description: "The participant has been successfully enrolled in the program",
      });
      onOpenChange(false);
      // Reset form
      setEnrollmentData({
        trainingProgramId: '',
        deliveryMode: 'online',
        paymentMethod: 'offline',
        paymentStatus: 'pending',
        enrollmentStatus: 'pending',
        transactionReference: '',
        paymentNotes: ''
      });
    },
    onError: (error) => {
      console.error('Enrollment creation error:', error);
      toast({
        title: "Error creating enrollment",
        description: error instanceof Error ? error.message : "An unknown error occurred. Please ensure you are logged in as admin.",
        variant: "destructive",
      });
    }
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!enrollmentData.trainingProgramId) {
      toast({
        title: "Missing information",
        description: "Please select a training program",
        variant: "destructive",
      });
      return;
    }

    const submissionData = {
      participantId: participantId,
      trainingProgramId: Number(enrollmentData.trainingProgramId),
      deliveryMode: enrollmentData.deliveryMode,
      paymentMethod: enrollmentData.paymentMethod,
      paymentStatus: enrollmentData.paymentStatus,
      enrollmentStatus: enrollmentData.enrollmentStatus,
      transactionReference: enrollmentData.transactionReference || null,
      paymentNotes: enrollmentData.paymentNotes || null,
    };

    createEnrollmentMutation.mutate(submissionData);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold">
            Enroll {participantName} in Program
          </DialogTitle>
          <DialogDescription>
            Select a training program and configure enrollment settings
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="trainingProgram">Training Program *</Label>
            <Select
              value={enrollmentData.trainingProgramId}
              onValueChange={(value) => setEnrollmentData({ ...enrollmentData, trainingProgramId: value })}
              required
            >
              <SelectTrigger>
                <SelectValue placeholder="Select a training program" />
              </SelectTrigger>
              <SelectContent>
                {programs?.data?.map((program) => (
                  <SelectItem key={program.id} value={program.id.toString()}>
                    {program.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="deliveryMode">Delivery Mode *</Label>
            <Select
              value={enrollmentData.deliveryMode}
              onValueChange={(value) => setEnrollmentData({ ...enrollmentData, deliveryMode: value })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select delivery mode" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="online">Online</SelectItem>
                <SelectItem value="offline">Offline</SelectItem>
                <SelectItem value="hybrid">Hybrid</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="paymentMethod">Payment Method *</Label>
            <Select
              value={enrollmentData.paymentMethod}
              onValueChange={(value) => setEnrollmentData({ ...enrollmentData, paymentMethod: value })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select payment method" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="online">Online (Stripe)</SelectItem>
                <SelectItem value="offline">Offline</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="paymentStatus">Payment Status *</Label>
            <Select
              value={enrollmentData.paymentStatus}
              onValueChange={(value) => setEnrollmentData({ ...enrollmentData, paymentStatus: value })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select payment status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="verified">Verified</SelectItem>
                <SelectItem value="succeeded">Succeeded</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
                <SelectItem value="failed">Failed</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="enrollmentStatus">Enrollment Status *</Label>
            <Select
              value={enrollmentData.enrollmentStatus}
              onValueChange={(value) => setEnrollmentData({ ...enrollmentData, enrollmentStatus: value })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select enrollment status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="enrolled">Enrolled</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="transactionReference">Transaction Reference</Label>
            <Input
              id="transactionReference"
              value={enrollmentData.transactionReference}
              onChange={(e) => setEnrollmentData({ ...enrollmentData, transactionReference: e.target.value })}
              placeholder="For offline payments"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="paymentNotes">Payment Notes</Label>
            <Textarea
              id="paymentNotes"
              value={enrollmentData.paymentNotes}
              onChange={(e) => setEnrollmentData({ ...enrollmentData, paymentNotes: e.target.value })}
              placeholder="Add any notes about the payment"
              rows={3}
            />
          </div>

          <div className="flex gap-2 pt-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} className="flex-1">
              Cancel
            </Button>
            <Button
              type="submit"
              className="flex-1"
              disabled={createEnrollmentMutation.isPending}
            >
              {createEnrollmentMutation.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Enroll Participant
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}