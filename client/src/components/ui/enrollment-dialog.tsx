import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { Loader2, CreditCard, Banknote, ArrowRight, User } from "lucide-react";
import { loadStripe } from "@stripe/stripe-js";
import { Elements, PaymentElement, useStripe, useElements } from "@stripe/react-stripe-js";

const stripePromise = loadStripe(import.meta.env.VITE_STRIPE_PUBLIC_KEY || '');

interface EnrollmentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  programName: string;
  programId: number;
}

interface TrainingProgram {
  id: number;
  title: string;
  price: number;
  online_price: number;
  offline_price: number;
}

function PaymentForm({ clientSecret, onSuccess }: { clientSecret: string; onSuccess: () => void }) {
  const stripe = useStripe();
  const elements = useElements();
  const [isProcessing, setIsProcessing] = useState(false);
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!stripe || !elements) return;

    setIsProcessing(true);

    try {
      const { error } = await stripe.confirmPayment({
        elements,
        confirmParams: {
          return_url: `${window.location.origin}/participant/dashboard`,
        },
      });

      if (error) {
        toast({
          title: "Payment failed",
          description: error.message,
          variant: "destructive",
        });
      } else {
        onSuccess();
      }
    } catch (err) {
      toast({
        title: "Payment error",
        description: "An unexpected error occurred",
        variant: "destructive",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <PaymentElement />
      <Button 
        type="submit" 
        className="w-full" 
        disabled={!stripe || isProcessing}
      >
        {isProcessing ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Processing...
          </>
        ) : (
          "Complete Payment"
        )}
      </Button>
    </form>
  );
}

export function EnrollmentDialog({
  open,
  onOpenChange,
  programName,
  programId,
}: EnrollmentDialogProps) {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [step, setStep] = useState<"check-auth" | "delivery-mode" | "payment" | "offline-form" | "success">("check-auth");
  const [participant, setParticipant] = useState<any>(null);
  const [deliveryMode, setDeliveryMode] = useState<"online" | "offline">("online");
  const [program, setProgram] = useState<TrainingProgram | null>(null);
  const [clientSecret, setClientSecret] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [offlineData, setOfflineData] = useState({
    transactionReference: "",
    paymentNotes: "",
  });

  useEffect(() => {
    if (open) {
      const storedParticipant = sessionStorage.getItem('participant');
      if (storedParticipant) {
        setParticipant(JSON.parse(storedParticipant));
        setStep("delivery-mode");
        fetchProgramDetails();
      } else {
        // No participant found - redirect to registration
        toast({
          title: "Registration Required",
          description: "Please create an account to enroll in training programs",
        });
        onOpenChange(false);
        setLocation("/participant/register");
      }
    } else {
      setStep("check-auth");
      setClientSecret("");
      setDeliveryMode("online");
    }
  }, [open, programId]);

  const fetchProgramDetails = async () => {
    try {
      const response = await fetch(`/api/training-programs/${programId}`);
      const data = await response.json();
      if (data.success) {
        setProgram(data.data);
      }
    } catch (error) {
      console.error("Failed to fetch program details:", error);
    }
  };

  const handleContinue = async () => {
    if (deliveryMode === "online") {
      await createPaymentIntent();
    } else {
      setStep("offline-form");
    }
  };

  const createPaymentIntent = async () => {
    setIsLoading(true);
    try {
      const response = await fetch("/api/create-payment-intent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          trainingProgramId: programId,
          participantEmail: participant.email,
          deliveryMode: deliveryMode,
        }),
      });

      const data = await response.json();
      if (data.success) {
        setClientSecret(data.data.clientSecret);
        setStep("payment");
      } else {
        toast({
          title: "Error",
          description: data.error || "Failed to create payment",
          variant: "destructive",
        });
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to initialize payment",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleOfflineSubmit = async () => {
    if (!offlineData.transactionReference.trim()) {
      toast({
        title: "Missing information",
        description: "Please enter your transaction reference",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    try {
      const amount = deliveryMode === 'online' 
        ? (program?.online_price || program?.price || 0)
        : (program?.offline_price || program?.price || 0);

      // Get CSRF token from participant data or cookie
      const csrfToken = participant.csrfToken || document.cookie
        .split('; ')
        .find(row => row.startsWith('csrf_token='))
        ?.split('=')[1];

      const paymentResponse = await fetch("/api/payments/create", {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          ...(csrfToken && { "X-CSRF-Token": csrfToken })
        },
        body: JSON.stringify({
          participantEmail: participant.email,
          trainingProgramId: programId,
          amount: amount,
          currency: "inr",
          paymentMethod: "offline",
          status: "pending",
          deliveryMode: deliveryMode,
          transactionReference: offlineData.transactionReference,
          paymentNotes: offlineData.paymentNotes,
        }),
      });

      const paymentData = await paymentResponse.json();

      if (paymentData.success) {
        setStep("success");
        toast({
          title: "Enrollment request submitted",
          description: "Your enrollment is pending admin verification. We'll notify you once approved.",
        });

        setTimeout(() => {
          onOpenChange(false);
          setLocation("/participant/dashboard");
        }, 3000);
      } else {
        toast({
          title: "Error",
          description: paymentData.error || "Failed to submit enrollment",
          variant: "destructive",
        });
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to submit enrollment request",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const getPrice = () => {
    if (!program) return 0;
    return deliveryMode === 'online' 
      ? (program.online_price || program.price)
      : (program.offline_price || program.price);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold">
            Enroll in {programName}
          </DialogTitle>
          <DialogDescription>
            {step === "check-auth" && "Checking authentication..."}
            {step === "delivery-mode" && "Select your preferred delivery mode"}
            {step === "payment" && "Complete your payment"}
            {step === "offline-form" && "Enter payment details"}
            {step === "success" && "Enrollment successful!"}
          </DialogDescription>
        </DialogHeader>

        {step === "check-auth" && (
          <div className="py-8 text-center">
            <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
            <p className="text-sm text-gray-600">Verifying authentication...</p>
          </div>
        )}

        {step === "delivery-mode" && program && (
          <div className="space-y-4">
            <RadioGroup value={deliveryMode} onValueChange={(value) => setDeliveryMode(value as "online" | "offline")}>
              <div className="flex items-center space-x-2 p-4 border rounded-lg cursor-pointer hover:bg-gray-50">
                <RadioGroupItem value="online" id="online" />
                <Label htmlFor="online" className="flex-1 cursor-pointer">
                  <div className="flex items-center gap-2">
                    <CreditCard className="h-5 w-5 text-blue-600" />
                    <div>
                      <div className="font-semibold">Online Payment</div>
                      <div className="text-sm text-gray-600">Pay now with card</div>
                      <div className="text-sm font-semibold text-blue-600 mt-1">
                        ₹{program.online_price || program.price}
                      </div>
                    </div>
                  </div>
                </Label>
              </div>

              <div className="flex items-center space-x-2 p-4 border rounded-lg cursor-pointer hover:bg-gray-50">
                <RadioGroupItem value="offline" id="offline" />
                <Label htmlFor="offline" className="flex-1 cursor-pointer">
                  <div className="flex items-center gap-2">
                    <Banknote className="h-5 w-5 text-green-600" />
                    <div>
                      <div className="font-semibold">Offline/Cash Payment</div>
                      <div className="text-sm text-gray-600">Pay via bank transfer or cash</div>
                      <div className="text-sm font-semibold text-green-600 mt-1">
                        ₹{program.offline_price || program.price}
                      </div>
                    </div>
                  </div>
                </Label>
              </div>
            </RadioGroup>

            <Button onClick={handleContinue} className="w-full" disabled={isLoading}>
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Processing...
                </>
              ) : (
                <>
                  Continue <ArrowRight className="ml-2 h-4 w-4" />
                </>
              )}
            </Button>
          </div>
        )}

        {step === "payment" && clientSecret && (
          <Elements stripe={stripePromise} options={{ clientSecret }}>
            <PaymentForm 
              clientSecret={clientSecret} 
              onSuccess={() => {
                setStep("success");
                setTimeout(() => {
                  onOpenChange(false);
                  setLocation("/participant/dashboard");
                }, 2000);
              }} 
            />
          </Elements>
        )}

        {step === "offline-form" && (
          <div className="space-y-4">
            <div className="bg-blue-50 p-4 rounded-lg text-sm">
              <p className="font-semibold text-blue-900 mb-2">Payment Instructions:</p>
              <p className="text-blue-800">
                1. Transfer ₹{getPrice()} to our bank account<br />
                2. Enter your transaction reference below<br />
                3. Admin will verify and approve your enrollment
              </p>
            </div>

            <div>
              <Label htmlFor="transactionRef">Transaction Reference *</Label>
              <Input
                id="transactionRef"
                placeholder="Enter transaction ID or reference number"
                value={offlineData.transactionReference}
                onChange={(e) => setOfflineData({ ...offlineData, transactionReference: e.target.value })}
              />
            </div>

            <div>
              <Label htmlFor="notes">Additional Notes (Optional)</Label>
              <Textarea
                id="notes"
                placeholder="Any additional information about your payment"
                value={offlineData.paymentNotes}
                onChange={(e) => setOfflineData({ ...offlineData, paymentNotes: e.target.value })}
                rows={3}
              />
            </div>

            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setStep("delivery-mode")} className="flex-1">
                Back
              </Button>
              <Button onClick={handleOfflineSubmit} className="flex-1" disabled={isLoading}>
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Submitting...
                  </>
                ) : (
                  "Submit Enrollment"
                )}
              </Button>
            </div>
          </div>
        )}

        {step === "success" && (
          <div className="py-8 text-center space-y-4">
            <div className="text-green-600 text-5xl mb-4">✓</div>
            <h3 className="text-xl font-semibold text-green-600">Success!</h3>
            <p className="text-gray-600">
              {deliveryMode === "online" 
                ? "Your payment was successful. Redirecting to dashboard..."
                : "Your enrollment request has been submitted. We'll notify you once verified."}
            </p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
