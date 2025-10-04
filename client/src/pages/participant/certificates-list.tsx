import { useEffect, useState } from 'react';
import { useLocation } from 'wouter';
import { ParticipantLayout } from '@/components/participant/ParticipantLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Download, Share2, ExternalLink, Award } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface Certificate {
  id: number;
  certificate_id: string;
  enrollment_id: number;
  participant_id: number;
  participant_name: string;
  training_program_name: string;
  issue_date: string;
}

export default function CertificatesList() {
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [loading, setLoading] = useState(true);
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  useEffect(() => {
    const fetchCertificates = async () => {
      const storedParticipant = sessionStorage.getItem('participant');
      if (!storedParticipant) {
        setLocation('/participant/login');
        return;
      }

      try {
        const participant = JSON.parse(storedParticipant);
        const response = await fetch(`/api/certificates?participantId=${participant.id}`, {
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' }
        });
        const data = await response.json();
        if (data.success) {
          const participantCertificates = data.data.filter(
            (cert: Certificate) => cert.participant_id === participant.id
          );
          setCertificates(participantCertificates);
        }
      } catch (error) {
        console.error('Failed to fetch certificates:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchCertificates();
  }, []);

  const handleDownload = async (certificateId: string) => {
    try {
      const response = await fetch(`/api/certificates/download/${certificateId}`, {
        credentials: 'include'
      });
      
      if (response.ok) {
        const contentType = response.headers.get('content-type');
        
        // Check if response is JSON (contains URL) or PDF blob
        if (contentType && contentType.includes('application/json')) {
          const data = await response.json();
          console.log('Certificate download response:', data);
          
          if (data.success && data.data && (data.data.downloadUrl || data.data.url)) {
            const downloadUrl = data.data.downloadUrl || data.data.url;
            
            // Validate URL before opening
            if (downloadUrl && downloadUrl.trim() !== '') {
              // Open the certificate URL in a new tab
              window.open(downloadUrl, '_blank');
              toast({
                title: "Opening Certificate",
                description: "Certificate is opening in a new tab",
              });
            } else {
              throw new Error("Certificate URL is empty or invalid");
            }
          } else {
            throw new Error("No download URL found in response");
          }
        } else {
          // Handle PDF blob response
          const blob = await response.blob();
          const url = window.URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `certificate_${certificateId}.pdf`;
          document.body.appendChild(a);
          a.click();
          window.URL.revokeObjectURL(url);
          document.body.removeChild(a);
          
          toast({
            title: "Success",
            description: "Certificate downloaded successfully",
          });
        }
      } else {
        const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
        console.error('Download failed:', errorData);
        toast({
          title: "Download Failed",
          description: errorData.error || "Failed to download certificate",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error('Download error:', error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to download certificate",
        variant: "destructive",
      });
    }
  };

  const handleShare = (certificate: Certificate) => {
    const verifyUrl = `${window.location.origin}/verify-certificate/${certificate.certificate_id}/${encodeURIComponent(certificate.participant_name)}`;
    
    if (navigator.share) {
      navigator.share({
        title: `Certificate - ${certificate.training_program_name}`,
        text: `Check out my certificate for ${certificate.training_program_name}!`,
        url: verifyUrl,
      }).catch(console.error);
    } else {
      navigator.clipboard.writeText(verifyUrl);
      toast({
        title: "Link copied",
        description: "Certificate verification link copied to clipboard",
      });
    }
  };

  return (
    <ParticipantLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">My Certificates</h1>
            <p className="text-muted-foreground mt-2">View and download your earned certificates</p>
          </div>
        </div>

        {loading ? (
          <div className="text-center py-12">
            <p className="text-muted-foreground">Loading certificates...</p>
          </div>
        ) : certificates.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <Award className="h-16 w-16 text-muted-foreground mb-4" />
              <p className="text-muted-foreground mb-2">No certificates yet</p>
              <p className="text-sm text-muted-foreground">Complete your training and pass the test to earn certificates</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {certificates.map((certificate) => (
              <Card key={certificate.id} className="hover:shadow-lg transition-shadow">
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <CardTitle className="text-lg mb-2">{certificate.training_program_name}</CardTitle>
                      <Badge variant="secondary" className="mb-2">
                        {certificate.certificate_id}
                      </Badge>
                    </div>
                    <Award className="h-8 w-8 text-amber-500" />
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Issued to:</span>
                      <span className="font-medium">{certificate.participant_name}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Issue Date:</span>
                      <span className="font-medium">
                        {new Date(certificate.issue_date).toLocaleDateString()}
                      </span>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <Button
                      onClick={() => handleDownload(certificate.certificate_id)}
                      className="flex-1"
                      size="sm"
                    >
                      <Download className="mr-2 h-4 w-4" />
                      Download
                    </Button>
                    <Button
                      onClick={() => handleShare(certificate)}
                      variant="outline"
                      size="sm"
                    >
                      <Share2 className="h-4 w-4" />
                    </Button>
                  </div>

                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full"
                    onClick={() => window.open(`/verify-certificate/${certificate.certificate_id}/${encodeURIComponent(certificate.participant_name)}`, '_blank')}
                  >
                    <ExternalLink className="mr-2 h-4 w-4" />
                    Verify Certificate
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </ParticipantLayout>
  );
}
