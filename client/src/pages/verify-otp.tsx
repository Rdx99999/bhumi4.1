import { useState, useEffect } from "react";
import { useRoute, useLocation } from "wouter";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Mail, CheckCircle2 } from "lucide-react";

export default function VerifyOTP() {
  const [, params] = useRoute("/verify-otp/:email");
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [otp, setOtp] = useState("");
  const [email, setEmail] = useState("");
  const [timer, setTimer] = useState(600);
  const [canResend, setCanResend] = useState(false);

  useEffect(() => {
    if (params?.email) {
      setEmail(decodeURIComponent(params.email));
    }
  }, [params]);

  useEffect(() => {
    if (timer > 0) {
      const interval = setInterval(() => {
        setTimer((prev) => prev - 1);
      }, 1000);
      return () => clearInterval(interval);
    } else {
      setCanResend(true);
    }
  }, [timer]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const verifyOtpMutation = useMutation({
    mutationFn: async (data: { email: string; otp: string }) => {
      const response = await fetch("/api/participants/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Failed to verify OTP");
      }

      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Email Verified!",
        description: data.message || "Your email has been successfully verified. Redirecting to login...",
      });
      setTimeout(() => {
        navigate("/participant-login");
      }, 2000);
    },
    onError: (error: Error) => {
      toast({
        title: "Verification Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const resendOtpMutation = useMutation({
    mutationFn: async (email: string) => {
      const response = await fetch("/api/participants/resend-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Failed to resend OTP");
      }

      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "OTP Resent",
        description: data.message || "A new OTP has been sent to your email.",
      });
      setTimer(600);
      setCanResend(false);
      setOtp("");
    },
    onError: (error: Error) => {
      toast({
        title: "Resend Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (otp.length !== 8) {
      toast({
        title: "Invalid OTP",
        description: "Please enter the complete 8-digit OTP code sent to your email",
        variant: "destructive",
      });
      return;
    }
    verifyOtpMutation.mutate({ email, otp });
  };

  const handleResend = () => {
    if (canResend && !resendOtpMutation.isPending) {
      resendOtpMutation.mutate(email);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto w-16 h-16 bg-blue-100 dark:bg-blue-900 rounded-full flex items-center justify-center mb-4">
            <Mail className="h-8 w-8 text-blue-600 dark:text-blue-400" />
          </div>
          <CardTitle className="text-2xl">Verify Your Email</CardTitle>
          <CardDescription className="text-base">
            We've sent an 8-digit verification code to<br />
            <span className="font-semibold text-gray-900 dark:text-gray-100">{email}</span>
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="otp">Enter OTP Code</Label>
              <Input
                id="otp"
                type="text"
                maxLength={8}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                placeholder="00000000"
                className="text-center text-2xl tracking-widest font-mono"
                required
                autoFocus
              />
              <div className="flex justify-between items-center text-sm">
                <span className={`${canResend ? 'text-red-600' : 'text-gray-600 dark:text-gray-400'}`}>
                  {canResend ? 'OTP Expired' : `Expires in ${formatTime(timer)}`}
                </span>
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={!canResend || resendOtpMutation.isPending}
                  className={`${
                    canResend ? 'text-blue-600 hover:text-blue-700' : 'text-gray-400 cursor-not-allowed'
                  } font-medium`}
                >
                  {resendOtpMutation.isPending ? 'Sending...' : 'Resend OTP'}
                </button>
              </div>
            </div>

            <Button
              type="submit"
              className="w-full"
              disabled={verifyOtpMutation.isPending || otp.length !== 8}
            >
              {verifyOtpMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Verifying...
                </>
              ) : (
                <>
                  <CheckCircle2 className="mr-2 h-4 w-4" />
                  Verify Email
                </>
              )}
            </Button>
          </form>

          <div className="mt-6 text-center text-sm text-gray-600 dark:text-gray-400">
            <p>Didn't receive the code?</p>
            <p className="mt-1">
              Check your spam folder or{" "}
              <button
                onClick={handleResend}
                disabled={!canResend || resendOtpMutation.isPending}
                className={`${
                  canResend ? 'text-blue-600 hover:underline' : 'text-gray-400 cursor-not-allowed'
                } font-medium`}
              >
                request a new one
              </button>
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}