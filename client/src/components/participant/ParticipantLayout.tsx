import { ReactNode, useEffect, useState } from 'react';
import { useLocation } from 'wouter';
import { SidebarProvider, SidebarInset } from '@/components/ui/sidebar';
import { ParticipantSidebar } from './ParticipantSidebar';
import { ParticipantHeader } from './ParticipantHeader';
import { useToast } from '@/hooks/use-toast';

interface ParticipantLayoutProps {
  children: ReactNode;
}

export function ParticipantLayout({ children }: ParticipantLayoutProps) {
  const [participant, setParticipant] = useState<any>(null);
  const [enrollmentCount, setEnrollmentCount] = useState(0);
  const [testCount, setTestCount] = useState(0);
  const [certificateCount, setCertificateCount] = useState(0);
  const [, setLocation] = useLocation();
  const { toast } = useToast();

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
        const { verifySession, setupTokenRefresh } = await import('@/lib/auth');

        const isValid = await verifySession();
        if (!isValid) {
          setLocation('/participant/login');
          return;
        }

        setParticipant(JSON.parse(storedParticipant));

        fetchCounts(JSON.parse(storedParticipant).id);
        setupTokenRefresh();
      } catch (error) {
        console.error('Layout load error:', error);
        setLocation('/participant/login');
      }
    };

    verifyAndLoadData();
  }, []);

  const fetchCounts = async (participantId: number) => {
    try {
      const [enrollmentsRes, certificatesRes] = await Promise.all([
        fetch(`/api/enrollments?participantId=${participantId}`, {
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' }
        }),
        fetch(`/api/certificates?participantId=${participantId}`, {
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' }
        })
      ]);

      const enrollmentsData = await enrollmentsRes.json();
      const certificatesData = await certificatesRes.json();

      if (enrollmentsData.success) {
        const activeEnrollments = enrollmentsData.data.filter((e: any) => 
          e.enrollment_status === 'enrolled' && e.payment_status === 'verified'
        );
        setEnrollmentCount(activeEnrollments.length);

        const availableTests = activeEnrollments.filter((e: any) => 
          !e.test_completed && e.test_id
        );
        setTestCount(availableTests.length);
      }

      if (certificatesData.success) {
        const participantCertificates = certificatesData.data.filter((cert: any) => 
          cert.participant_id === participantId
        );
        setCertificateCount(participantCertificates.length);
      }
    } catch (error) {
      console.error('Failed to fetch counts:', error);
    }
  };

  if (!participant) {
    return null;
  }

  return (
    <SidebarProvider defaultOpen={true}>
      <div className="flex min-h-screen w-full">
        <ParticipantSidebar 
          participant={participant}
          enrollmentCount={enrollmentCount}
          testCount={testCount}
          certificateCount={certificateCount}
        />

        <SidebarInset className="flex-1 flex flex-col">
          <ParticipantHeader participant={participant} />

          <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-auto">
            {children}
          </main>
        </SidebarInset>
      </div>
    </SidebarProvider>
  );
}