"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { PhoneInput } from "@/components/PhoneInput";
import { stockCheckerAPI } from "@/lib/services/stock-checker-api";
import { AlertCircle, CheckCircle2, Loader, LocateFixed } from "lucide-react";
import { blurFadeInUp, blurFadeInDown } from "@/lib/animations/variants";
import { subtleBlur } from "@/lib/animations/transitions";
import posthog from 'posthog-js';
import { getCurrentLocation, getPincodeFromCoordinates } from "@/lib/utils";

interface StockCheckerFormProps {
  onSubscriptionCreated?: () => void;
}

const CREATION_PROGRESS = [
  { delay: 0, label: "Saving your alert..." },
  { delay: 3000, label: "Sending your WhatsApp confirmation..." },
  { delay: 10000, label: "Finishing your alert setup..." },
];

export default function StockCheckerForm({
  onSubscriptionCreated,
}: StockCheckerFormProps) {
  const { data: session } = useSession();
  const [formData, setFormData] = useState({
    productUrl: "",
    deliveryPincode: "",
    phoneNumber: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [detectingPincode, setDetectingPincode] = useState(false);
  const [creationProgressIndex, setCreationProgressIndex] = useState(0);
  const [rejectedPincode, setRejectedPincode] = useState<{
    pincode: string;
    valid: boolean;
  } | null>(null);
  const signedIn = Boolean(session?.user?.email);
  const pincodeRejected = rejectedPincode?.pincode === formData.deliveryPincode;

  // Only a definite "no" from Amul is shown. If the check fails, stay silent:
  // the backend checks again when the alert is created.
  useEffect(() => {
    const pincode = formData.deliveryPincode;
    if (!signedIn || pincode.length !== 6) return;

    const controller = new AbortController();
    fetch(`/api/stock-checker/pincodes/${pincode}`, {
      signal: controller.signal,
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (data?.served === false) {
          setRejectedPincode({ pincode, valid: data.valid !== false });
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [formData.deliveryPincode, signedIn]);

  useEffect(() => {
    if (!loading) {
      setCreationProgressIndex(0);
      return;
    }

    const timers = CREATION_PROGRESS.slice(1).map((step, index) =>
      window.setTimeout(() => {
        setCreationProgressIndex(index + 1);
      }, step.delay),
    );

    return () => {
      timers.forEach(window.clearTimeout);
    };
  }, [loading]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!session?.user?.email) {
      setError("Please sign in before creating an alert");
      return;
    }

    if (
      !formData.productUrl ||
      !formData.deliveryPincode ||
      !formData.phoneNumber
    ) {
      setError("Please fill in every required field");
      return;
    }

    setLoading(true);

    try {
      await stockCheckerAPI.createCheck({
        productUrl: formData.productUrl,
        deliveryPincode: formData.deliveryPincode,
        phoneNumber: formData.phoneNumber,
        intervalMinutes: 1,
      });

      posthog.capture('stock-monitor-subscription-created', {
        product_url: formData.productUrl,
        delivery_pincode: formData.deliveryPincode,
        check_interval_minutes: 1,
      });

      setSuccess(
        `Your alert is ready. We'll check every minute and message you when stock is available.`,
      );

      // Reset form
      setFormData({
        productUrl: "",
        deliveryPincode: "",
        phoneNumber: "",
      });

      // Notify parent component
      if (onSubscriptionCreated) {
        onSubscriptionCreated();
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "We couldn't create your alert";
      setError(errorMessage);
      posthog.capture('stock-monitor-subscription-failed', {
        product_url: formData.productUrl,
        delivery_pincode: formData.deliveryPincode,
        check_interval_minutes: 1,
        error_message: errorMessage,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleDetectPincode = async () => {
    // Show loader immediately on click
    setDetectingPincode(true);
    setError(null);

    const startTime = Date.now();
    const MIN_LOADER_TIME = 500; // Minimum 800ms loader display time

    try {
      // Get user's current location using GPS
      const position = await getCurrentLocation();
      const { latitude, longitude, accuracy } = position.coords;

      // Reverse geocode to get pincode
      const pincode = await getPincodeFromCoordinates(latitude, longitude);

      // Update form data
      setFormData({ ...formData, deliveryPincode: pincode });

      posthog.capture('pincode-detected-via-geolocation', {
        latitude,
        longitude,
        pincode,
        accuracy,
      });
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Failed to detect pincode";
      setError(errorMessage);
      posthog.capture('pincode-detection-failed', {
        error_message: errorMessage,
      });
    } finally {
      // Ensure loader shows for minimum time
      const elapsedTime = Date.now() - startTime;
      const remainingTime = Math.max(0, MIN_LOADER_TIME - elapsedTime);
      
      if (remainingTime > 0) {
        await new Promise((resolve) => setTimeout(resolve, remainingTime));
      }
      
      setDetectingPincode(false);
    }
  };

  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={blurFadeInUp}
      transition={subtleBlur}
    >
      <Card className="w-full">
        <CardHeader>
          <CardTitle>Create a stock alert</CardTitle>
          <CardDescription>
            Add the product, pincode, and WhatsApp number you want us to check
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="productUrl">Amul Shop product link *</Label>
              <Input
                id="productUrl"
                type="url"
                placeholder="https://shop.amul.com/en/product/..."
                value={formData.productUrl}
                onChange={(e) =>
                  setFormData({ ...formData, productUrl: e.target.value })
                }
                pattern="https://(www\.)?shop\.amul\.com/.*/product/.*"
                title="Paste an individual product page from shop.amul.com"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="deliveryPincode">Delivery pincode *</Label>
              <div className="relative">
                <Input
                  id="deliveryPincode"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  placeholder="431136"
                  value={formData.deliveryPincode}
                  onChange={(e) => {
                    // Only allow numbers, max 6 digits
                    const value = e.target.value.replace(/\D/g, "").slice(0, 6);
                    setFormData({ ...formData, deliveryPincode: value });
                  }}
                  required
                  className="pr-11"
                  maxLength={6}
                  aria-invalid={pincodeRejected}
                  aria-describedby="deliveryPincodeStatus"
                />
                <motion.button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    handleDetectPincode();
                  }}
                  disabled={detectingPincode || loading}
                  className=" cursor-pointer absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center w-8 h-8 rounded-md hover:bg-accent"
                  aria-label="Detect pincode using GPS"
                  whileHover={{ scale: 1.1 }}
                  whileTap={{ scale: 0.95 }}
                  transition={{ type: "spring", stiffness: 400, damping: 17 }}
                >
                  <AnimatePresence mode="wait">
                    {detectingPincode ? (
                      <motion.div
                        key="loader"
                        initial={{ opacity: 0, scale: 0.5 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.5 }}
                        transition={{ duration: 0.2 }}
                      >
                        <Loader className="h-5 w-5 animate-spin" />
                      </motion.div>
                    ) : (
                      <motion.div
                        key="icon"
                        initial={{ opacity: 0, scale: 0.5 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.5 }}
                        transition={{ duration: 0.2 }}
                      >
                        <LocateFixed className="h-5 w-5" />
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.button>
              </div>
              <p
                id="deliveryPincodeStatus"
                role="status"
                className="flex items-start gap-1.5 text-sm text-error empty:sr-only"
              >
                {pincodeRejected && (
                  <>
                    <AlertCircle
                      className="mt-0.5 h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                    <span>
                      {rejectedPincode.valid
                        ? `Amul doesn't deliver to ${rejectedPincode.pincode} yet. Try a different pincode.`
                        : `We couldn't find pincode ${rejectedPincode.pincode}. Check the number and try again.`}
                    </span>
                  </>
                )}
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="phoneNumber">WhatsApp number *</Label>
              <PhoneInput
                value={formData.phoneNumber}
                onChange={(phone) =>
                  setFormData({ ...formData, phoneNumber: phone })
                }
                placeholder="Phone number"
              />
              <p className="text-xs text-muted-foreground">
                Choose your country code, then enter your number
              </p>
            </div>

            <p className="text-sm text-muted-foreground">
              We check the Amul catalog for your delivery area every minute.
            </p>

            <AnimatePresence mode="wait">
              {error && (
                <motion.div
                  initial="hidden"
                  animate="visible"
                  exit="exit"
                  variants={blurFadeInDown}
                  transition={subtleBlur}
                >
                  <Alert variant="destructive">
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                </motion.div>
              )}

              {success && (
                <motion.div
                  initial="hidden"
                  animate="visible"
                  exit="exit"
                  variants={blurFadeInDown}
                  transition={subtleBlur}
                >
                  <Alert className="border-green-500 text-green-700 dark:text-green-400">
                    <CheckCircle2 className="h-4 w-4" />
                    <AlertDescription>{success}</AlertDescription>
                  </Alert>
                </motion.div>
              )}
            </AnimatePresence>

            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? (
                <>
                  <Loader
                    className="mr-2 h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                  {CREATION_PROGRESS[creationProgressIndex].label}
                </>
              ) : (
                "Create alert"
              )}
            </Button>
            {loading && (
              <div
                role="status"
                aria-live="polite"
                className="text-center text-muted-foreground"
              >
                <p className="sr-only">
                  {CREATION_PROGRESS[creationProgressIndex].label}
                </p>
                <p className="text-xs">
                  We save your alert and send a WhatsApp confirmation.
                </p>
              </div>
            )}
          </form>
        </CardContent>
      </Card>
    </motion.div>
  );
}
