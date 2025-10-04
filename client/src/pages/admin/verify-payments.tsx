
import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { getAllPayments, getPendingOfflinePayments, verifyOfflinePayment, rejectOfflinePayment } from '@/lib/cloudflare-api';
import { useQueryClient } from '@tanstack/react-query';
import { CheckCircle, XCircle, Clock, DollarSign, CreditCard, Filter, Search } from 'lucide-react';

interface Payment {
  id: number;
  participant_email: string;
  full_name: string;
  program_title: string;
  amount: number;
  payment_method: string;
  status: string;
  transaction_reference?: string;
  stripe_payment_intent_id?: string;
  verified_by?: string;
  payment_notes?: string;
  created_at: string;
  verified_at?: string;
}

export default function VerifyPayments() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [allPayments, setAllPayments] = useState<Payment[]>([]);
  const [selectedPayment, setSelectedPayment] = useState<Payment | null>(null);
  const [verifyDialog, setVerifyDialog] = useState(false);
  const [rejectDialog, setRejectDialog] = useState(false);
  const [adminName, setAdminName] = useState('');
  const [notes, setNotes] = useState('');
  const [rejectReason, setRejectReason] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterMethod, setFilterMethod] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const { toast } = useToast();
  const queryClient = useQueryClient();

  useEffect(() => {
    fetchPayments();
    fetchAllPayments();
  }, []);

  const fetchPayments = async () => {
    try {
      const response = await getPendingOfflinePayments();
      if (response.success && response.data) {
        setPayments(response.data);
      } else {
        throw new Error(response.error || 'Failed to fetch payments');
      }
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to fetch payments",
        variant: "destructive",
      });
    }
  };

  const fetchAllPayments = async () => {
    try {
      const response = await getAllPayments();
      if (response.success && response.data) {
        setAllPayments(response.data);
      } else {
        throw new Error(response.error || 'Failed to fetch payment history');
      }
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to fetch payment history",
        variant: "destructive",
      });
    }
  };

  const verifyPayment = async () => {
    if (!selectedPayment || !adminName) return;

    try {
      const response = await verifyOfflinePayment(selectedPayment.id, adminName, notes);

      if (!response.success) {
        throw new Error(response.error || 'Failed to verify payment');
      }

      toast({
        title: "Payment Verified",
        description: `Payment for ${selectedPayment.full_name} has been approved. Participant can now access the test.`,
      });

      queryClient.invalidateQueries({ queryKey: ['/api/payments/offline/pending'] });
      queryClient.invalidateQueries({ queryKey: ['/api/enrollments'] });

      setVerifyDialog(false);
      setAdminName('');
      setNotes('');
      fetchPayments();
      fetchAllPayments();
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to verify payment",
        variant: "destructive",
      });
    }
  };

  const rejectPayment = async () => {
    if (!selectedPayment || !rejectReason) return;

    try {
      const response = await rejectOfflinePayment(selectedPayment.id, 'Admin', rejectReason);

      if (!response.success) {
        throw new Error(response.error || 'Failed to reject payment');
      }

      toast({
        title: "Payment Rejected",
        description: `Payment for ${selectedPayment.full_name} has been rejected. Participant will be notified.`,
        variant: "destructive",
      });

      queryClient.invalidateQueries({ queryKey: ['/api/payments/offline/pending'] });
      queryClient.invalidateQueries({ queryKey: ['/api/enrollments'] });

      setRejectDialog(false);
      setRejectReason('');
      fetchPayments();
      fetchAllPayments();
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to reject payment",
        variant: "destructive",
      });
    }
  };

  const getStatusBadge = (status: string, method: string) => {
    if (status === 'succeeded' || status === 'verified') {
      return <Badge className="bg-green-500"><CheckCircle className="h-3 w-3 mr-1" />Verified</Badge>;
    } else if (status === 'rejected') {
      return <Badge variant="destructive"><XCircle className="h-3 w-3 mr-1" />Rejected</Badge>;
    } else if (status === 'pending') {
      return <Badge variant="secondary"><Clock className="h-3 w-3 mr-1" />Pending</Badge>;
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

  return (
    <div className="space-y-6">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Payment Manager</h1>
        <p className="text-gray-600">Verify offline payments and view complete transaction history</p>
      </div>

      <Tabs defaultValue="pending" className="space-y-6">
        <TabsList className="grid w-full max-w-2xl grid-cols-2 h-12 bg-gray-100">
          <TabsTrigger value="pending" className="text-base font-medium">
            <Clock className="h-4 w-4 mr-2" />
            Pending Verification
            {payments.length > 0 && (
              <Badge variant="destructive" className="ml-2">{payments.length}</Badge>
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
              {payments.length === 0 ? (
                <div className="text-center py-12">
                  <CheckCircle className="h-16 w-16 mx-auto text-green-500 mb-4" />
                  <h3 className="text-lg font-semibold mb-2">All Caught Up!</h3>
                  <p className="text-gray-600">No pending payments require verification at this time.</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Participant</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Program</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Method</TableHead>
                      <TableHead>Reference</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {payments.map((payment) => (
                      <TableRow key={payment.id}>
                        <TableCell>{payment.full_name}</TableCell>
                        <TableCell>{payment.participant_email}</TableCell>
                        <TableCell>{payment.program_title}</TableCell>
                        <TableCell className="font-semibold">₹{payment.amount}</TableCell>
                        <TableCell>
                          <Badge variant="outline">{payment.payment_method}</Badge>
                        </TableCell>
                        <TableCell>{payment.transaction_reference || 'N/A'}</TableCell>
                        <TableCell>{new Date(payment.created_at).toLocaleDateString()}</TableCell>
                        <TableCell>
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              onClick={() => {
                                setSelectedPayment(payment);
                                setVerifyDialog(true);
                              }}
                            >
                              Verify
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => {
                                setSelectedPayment(payment);
                                setRejectDialog(true);
                              }}
                            >
                              Reject
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}

              <Dialog open={verifyDialog} onOpenChange={setVerifyDialog}>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Verify Payment</DialogTitle>
                    <DialogDescription>
                      Confirm payment verification for {selectedPayment?.full_name}
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div>
                      <Label>Admin Name</Label>
                      <Input
                        value={adminName}
                        onChange={(e) => setAdminName(e.target.value)}
                        placeholder="Your name"
                      />
                    </div>
                    <div>
                      <Label>Notes (Optional)</Label>
                      <Textarea
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Payment verification notes"
                      />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setVerifyDialog(false)}>
                      Cancel
                    </Button>
                    <Button onClick={verifyPayment} disabled={!adminName}>
                      Verify Payment
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>

              <Dialog open={rejectDialog} onOpenChange={setRejectDialog}>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Reject Payment</DialogTitle>
                    <DialogDescription>
                      Provide reason for rejecting payment from {selectedPayment?.full_name}
                    </DialogDescription>
                  </DialogHeader>
                  <div>
                    <Label>Rejection Reason</Label>
                    <Textarea
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      placeholder="Reason for rejection"
                    />
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setRejectDialog(false)}>
                      Cancel
                    </Button>
                    <Button
                      variant="destructive"
                      onClick={rejectPayment}
                      disabled={!rejectReason}
                    >
                      Reject Payment
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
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
                    {filteredPayments.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={9} className="text-center py-8 text-gray-500">
                          No payments found matching your filters
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredPayments.map((payment) => (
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
                          <TableCell>{getStatusBadge(payment.status, payment.payment_method)}</TableCell>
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

              {/* Summary Footer */}
              <div className="mt-4 p-4 bg-blue-50 rounded-lg">
                <div className="flex justify-between text-sm">
                  <span className="font-medium">Showing {filteredPayments.length} of {allPayments.length} transactions</span>
                  <span className="font-semibold">
                    Total: ₹{filteredPayments.reduce((sum, p) => sum + (p.amount || 0), 0).toLocaleString()}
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
