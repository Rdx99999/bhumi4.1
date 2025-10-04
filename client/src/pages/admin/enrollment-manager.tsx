import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { queryClient } from '@/lib/queryClient';
import { getAllEnrollments, updateEnrollmentStatus } from '@/lib/cloudflare-api';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { Loader2, CheckCircle, Clock, XCircle, Search, ChevronLeft, ChevronRight, Download } from 'lucide-react';
import { formatDate } from '@/lib/utils';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

const ITEMS_PER_PAGE = 10;

interface Enrollment {
  id: number;
  participant_id: number;
  participant_name: string;
  participant_email: string;
  training_program_id: number;
  program_title: string;
  enrollment_status: string;
  payment_status: string;
  enrolled_at: string;
  test_completed: boolean;
  test_score?: number;
  delivery_mode: string;
  passing_score?: number; // Added passing_score to interface
}

export default function EnrollmentManager() {
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const { data: enrollmentsResponse, isLoading: isLoadingEnrollments } = useQuery({
    queryKey: ['/api/enrollments'],
    queryFn: getAllEnrollments,
    staleTime: 5000,
  });

  const markCompletedMutation = useMutation({
    mutationFn: async (enrollmentId: number) => {
      return updateEnrollmentStatus(enrollmentId, { enrollmentStatus: 'completed' });
    },
    onSuccess: (data) => {
      if (data.success) {
        queryClient.invalidateQueries({ queryKey: ['/api/enrollments'] });
        toast({
          title: "Training Marked as Completed",
          description: "Participant can now access the test.",
        });
      } else {
        toast({
          title: "Error",
          description: data.error || "Failed to update enrollment status",
          variant: "destructive",
        });
      }
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Filter enrollments based on search term
  const enrollments = (enrollmentsResponse?.success ? enrollmentsResponse.data : []) as unknown as Enrollment[];
  const filteredEnrollments = enrollments.filter((enrollment) => {
    if (!searchTerm) return true;
    const searchLower = searchTerm.toLowerCase();
    return (
      enrollment.participant_name?.toLowerCase().includes(searchLower) ||
      enrollment.participant_email?.toLowerCase().includes(searchLower) ||
      enrollment.program_title?.toLowerCase().includes(searchLower) ||
      enrollment.enrollment_status?.toLowerCase().includes(searchLower)
    );
  });

  // Pagination calculations
  const totalPages = Math.ceil(filteredEnrollments.length / ITEMS_PER_PAGE);
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const endIndex = startIndex + ITEMS_PER_PAGE;
  const paginatedEnrollments = filteredEnrollments.slice(startIndex, endIndex);

  // Reset to page 1 when search term changes
  const handleSearch = (value: string) => {
    setSearchTerm(value);
    setCurrentPage(1);
  };

  // Export to CSV
  const exportToCSV = () => {
    if (!filteredEnrollments.length) {
      toast({
        title: "No data to export",
        description: "There are no enrollments to export",
        variant: "destructive"
      });
      return;
    }

    const headers = [
      'ID',
      'Participant Name',
      'Participant Email',
      'Program',
      'Enrollment Status',
      'Payment Status',
      'Enrolled Date',
      'Test Score',
      'Passing Score' // Added Passing Score to headers
    ];

    const csvData = filteredEnrollments.map((e: Enrollment) => [
      e.id,
      e.participant_name,
      e.participant_email,
      e.program_title,
      e.enrollment_status,
      e.payment_status,
      formatDate(e.enrolled_at),
      e.test_completed ? `${e.test_score}%` : 'Not taken',
      e.passing_score ? `${e.passing_score}%` : 'N/A' // Added Passing Score to data
    ]);

    const csvContent = [
      headers.join(','),
      ...csvData.map(row => row.map(cell => `"${cell}"`).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `enrollments_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    toast({
      title: "Export successful",
      description: `Exported ${filteredEnrollments.length} enrollments to CSV`
    });
  };

  const getStatusBadge = (status: string) => {
    const statusConfig: Record<string, { variant: 'default' | 'secondary' | 'destructive' | 'outline'; label: string }> = {
      pending: { variant: 'secondary', label: 'Awaiting Payment' },
      enrolled: { variant: 'default', label: 'Training in Progress' },
      completed: { variant: 'default', label: 'Training Completed' },
      cancelled: { variant: 'destructive', label: 'Enrollment Cancelled' },
      rejected: { variant: 'destructive', label: 'Enrollment Rejected' },
    };

    const config = statusConfig[status] || { variant: 'outline' as const, label: status };
    return <Badge variant={config.variant}>{config.label}</Badge>;
  };

  const getPaymentStatusBadge = (status: string) => {
    const statusConfig: Record<string, { variant: 'default' | 'secondary' | 'destructive' | 'outline'; label: string }> = {
      pending: { variant: 'secondary', label: 'Payment Pending' },
      succeeded: { variant: 'default', label: 'Payment Verified' },
      verified: { variant: 'default', label: 'Payment Verified' },
      rejected: { variant: 'destructive', label: 'Payment Rejected' },
      failed: { variant: 'destructive', label: 'Payment Failed' },
    };

    const config = statusConfig[status] || { variant: 'outline' as const, label: status };
    return <Badge variant={config.variant}>{config.label}</Badge>;
  };

  const canMarkCompleted = (enrollment: Enrollment) => {
    return (
      enrollment.enrollment_status === 'enrolled' &&
      (enrollment.payment_status === 'succeeded' || enrollment.payment_status === 'verified')
    );
  };

  // Loading state
  if (isLoadingEnrollments) {
    return (
      <div className="flex justify-center py-10">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold">Manage Enrollments</h2>
          <p className="text-sm text-gray-600 mt-1">Mark training as completed to allow participants to take tests</p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
          {/* Search Box */}
          <div className="relative w-full sm:w-80">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              type="text"
              placeholder="Search by name, email, or program..."
              value={searchTerm}
              onChange={(e) => handleSearch(e.target.value)}
              className="pl-10"
            />
          </div>

          {/* Export Button */}
          <Button
            variant="outline"
            onClick={exportToCSV}
            disabled={!filteredEnrollments.length}
            className="whitespace-nowrap"
          >
            <Download className="h-4 w-4 mr-2" />
            Export CSV
          </Button>
        </div>
      </div>

      {/* Stats Summary */}
      {enrollments.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-4">
              <div className="text-2xl font-bold">{enrollments.length}</div>
              <p className="text-xs text-muted-foreground">Total Enrollments</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4">
              <div className="text-2xl font-bold text-yellow-600">
                {enrollments.filter((e: Enrollment) => e.enrollment_status === 'pending').length}
              </div>
              <p className="text-xs text-muted-foreground">Awaiting Payment</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4">
              <div className="text-2xl font-bold text-blue-600">
                {enrollments.filter((e: Enrollment) => e.enrollment_status === 'enrolled').length}
              </div>
              <p className="text-xs text-muted-foreground">Training in Progress</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4">
              <div className="text-2xl font-bold text-green-600">
                {enrollments.filter((e: Enrollment) => e.enrollment_status === 'completed').length}
              </div>
              <p className="text-xs text-muted-foreground">Training Completed</p>
            </CardContent>
          </Card>
        </div>
      )}

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Participant</TableHead>
                <TableHead>Training Program</TableHead>
                <TableHead>Enrollment Status</TableHead>
                <TableHead>Payment Status</TableHead>
                <TableHead>Enrolled Date</TableHead>
                <TableHead>Test Status</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedEnrollments.map((enrollment: Enrollment) => (
                <TableRow key={enrollment.id}>
                  <TableCell>
                    <div>
                      <div className="font-medium">{enrollment.participant_name}</div>
                      <div className="text-sm text-muted-foreground">{enrollment.participant_email}</div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div>{enrollment.program_title}</div>
                    <div className="text-sm text-muted-foreground capitalize">{enrollment.delivery_mode}</div>
                  </TableCell>
                  <TableCell>{getStatusBadge(enrollment.enrollment_status)}</TableCell>
                  <TableCell>{getPaymentStatusBadge(enrollment.payment_status)}</TableCell>
                  <TableCell>{new Date(enrollment.enrolled_at).toLocaleDateString()}</TableCell>
                  <TableCell>
                    {enrollment.test_completed ? (
                      <div className="flex items-center gap-1 text-green-600">
                        <CheckCircle className="h-4 w-4" />
                        <span className="font-medium">
                        {enrollment.test_completed ? (
                          <>
                            {enrollment.test_score}%
                            {enrollment.test_score !== undefined && enrollment.passing_score !== undefined && (
                              <span className={`ml-2 text-xs ${enrollment.test_score >= enrollment.passing_score ? 'text-green-600' : 'text-red-600'}`}>
                                ({enrollment.test_score >= enrollment.passing_score ? 'Passed' : 'Failed'} - Required: {enrollment.passing_score}%)
                              </span>
                            )}
                          </>
                        ) : 'Not taken'}
                      </span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1 text-muted-foreground">
                        <XCircle className="h-4 w-4" />
                        <span>Not taken</span>
                      </div>
                    )}
                  </TableCell>
                  <TableCell>
                    {canMarkCompleted(enrollment) ? (
                      <Button
                        size="sm"
                        onClick={() => markCompletedMutation.mutate(enrollment.id)}
                        disabled={markCompletedMutation.isPending}
                      >
                        {markCompletedMutation.isPending ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <>
                            <CheckCircle className="h-4 w-4 mr-1" />
                            Mark Completed
                          </>
                        )}
                      </Button>
                    ) : enrollment.enrollment_status === 'completed' ? (
                      <Badge variant="default">
                        <CheckCircle className="h-3 w-3 mr-1" />
                        Training Completed
                      </Badge>
                    ) : enrollment.enrollment_status === 'pending' ? (
                      <Badge variant="secondary">
                        <Clock className="h-3 w-3 mr-1" />
                        Awaiting Payment
                      </Badge>
                    ) : (
                      <span className="text-sm text-muted-foreground">N/A</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}

              {paginatedEnrollments.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="py-6 text-center text-gray-500">
                    {searchTerm
                      ? `No enrollments found matching "${searchTerm}"`
                      : 'No enrollments found.'}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t pt-4">
          <div className="text-sm text-gray-600">
            Showing {startIndex + 1} to {Math.min(endIndex, filteredEnrollments.length)} of {filteredEnrollments.length} enrollments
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