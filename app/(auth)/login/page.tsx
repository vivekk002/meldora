"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState, type FormEvent } from "react";
import { safeSharedWorkPath, WORK_RETURN_STORAGE_KEY } from "@/lib/safe-work-return";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { openAccount } from "@/lib/complete-auth";
import { useSignIn } from "@clerk/nextjs";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { Eye, EyeOff } from "lucide-react";
import { useRouter } from "next/navigation";
import { SocialAuth } from "@/components/social-auth";

const formSchema = z.object({
  email: z.string().email("invalid email address"),
  // Existing passwords may predate the current registration policy.
  password: z.string().min(8, "Password must be at least 8 characters long"),
});

type FormValues = z.infer<typeof formSchema>;

export default function LoginPage() {
  const [progress, setProgress] = useState("");
  const isLoading = !!progress;
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const router = useRouter();
  const { signIn } = useSignIn();
  const [needsCode, setNeedsCode] = useState(false);
  const [code, setCode] = useState("");
  const [notice, setNotice] = useState("");
  const [destination, setDestination] = useState<string | null>(null);
  useEffect(() => {
    const value = safeSharedWorkPath(new URLSearchParams(window.location.search).get("return_to"));
    setDestination(value);
    try { if (value) sessionStorage.setItem(WORK_RETURN_STORAGE_KEY, value); else sessionStorage.removeItem(WORK_RETURN_STORAGE_KEY); } catch { /* Sign-in remains available when storage is blocked. */ }
  }, []);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  async function finishSignIn() {
    setProgress("Opening your account…");
    const { error } = await signIn.finalize({
      navigate: async ({ session, decorateUrl }) => {
        if (session.currentTask) {
          setError("Additional account verification is required.");
          return;
        }
        await openAccount({ role: "MEMBER", purpose: "login", returnPath: destination }, decorateUrl, router.replace);
      },
    });
    if (error) setError(error.message || "Please try signing in again.");
  }

  async function sendCode() {
    setError("");
    setNotice("");
    setProgress("Sending code…");
    try {
      const result = await signIn.mfa.sendEmailCode();
      if (result.error) setError(result.error.longMessage || result.error.message);
      else {
        setCode("");
        setNotice("We sent a verification code to your email address.");
      }
    } catch {
      setError("Could not send a code. Check your connection and try again.");
    } finally {
      setProgress("");
    }
  }

  async function verifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isLoading || !code.trim()) return;
    setProgress("Verifying code…");
    setError("");
    setNotice("");
    try {
      const result = await signIn.mfa.verifyEmailCode({ code: code.trim() });
      if (result.error) setError(result.error.longMessage || result.error.message);
      else if (signIn.status === "complete") await finishSignIn();
      else setError("Additional verification is required. Please start sign-in again.");
    } catch {
      setError("Could not verify that code. Please try again.");
    } finally {
      setProgress("");
    }
  }

  async function startOver() {
    setProgress("Restarting sign-in…");
    try {
      const { error } = await signIn.reset();
      if (error) throw error;
      setNeedsCode(false);
      setCode("");
      setNotice("");
      setError("");
    } catch {
      setError("Could not restart sign-in. Refresh this page to try again.");
    } finally {
      setProgress("");
    }
  }

  async function onSubmit(values: FormValues) {
    setProgress("Signing in…");
    setError("");

    try {
      const result = await signIn.password({
        identifier: values.email,
        password: values.password,
      });
      if (result.error) {
        setError(result.error.message || "Invalid email or password");
      } else if (signIn.status === "complete") {
        await finishSignIn();
      } else if ((signIn.status === "needs_client_trust" || signIn.status === "needs_second_factor")
          && signIn.supportedSecondFactors.some(factor => factor.strategy === "email_code")) {
        form.resetField("password");
        setShowPassword(false);
        setNeedsCode(true);
        await sendCode();
      } else {
        setError("Additional verification is required to finish signing in.");
      }
    } catch {
      setError("An error occurred. Please try again.");
    } finally {
      setProgress("");
    }
  }

  if (needsCode) {
    return <div className="flex min-h-[75svh] w-full items-center justify-center border-t border-border py-4 sm:p-4">
      <Card className="w-full max-w-md border-border shadow-sm">
        <CardHeader>
          <h1 className="text-2xl font-medium">Verify your sign-in</h1>
          <CardDescription>Enter the code from your email to continue on this device.</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={verifyCode}>
            <div className="space-y-2">
              <label htmlFor="sign-in-code" className="text-sm font-medium">Verification code</label>
              <Input id="sign-in-code" autoComplete="one-time-code" inputMode="numeric" required autoFocus
                readOnly={isLoading} value={code} onChange={event => setCode(event.target.value)} />
            </div>
            {notice && <p role="status" className="text-sm text-muted-foreground">{notice}</p>}
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <Button type="submit" className="w-full" disabled={isLoading || !code.trim()} aria-live="polite">{progress || "Verify and sign in"}</Button>
            <div className="flex flex-wrap justify-between gap-2">
              <Button type="button" variant="link" disabled={isLoading} onClick={sendCode}>Resend code</Button>
              <Button type="button" variant="link" disabled={isLoading} onClick={startOver}>Back to sign in</Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>;
  }

  return (
    <div className="flex min-h-[75svh] w-full items-center justify-center border-t border-border py-4 sm:p-4">
      <Card className="w-full max-w-md border-border shadow-sm">
        <CardHeader className="space-y-1">
          <CardTitle className="text-2xl font-medium">
            Sign in to Meldora
          </CardTitle>
          <CardDescription className="text-muted-foreground">
            {destination?.startsWith("/invite/") ? "Sign in with your invited email to review the invitation." : "Use your account to open your workspace"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              {/* Email Field */}
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input
                        type="email"
                        placeholder="john@example.com"
                        {...field}
                        disabled={isLoading}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Password Field */}
              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Password</FormLabel>
                    <div className="relative">
                      <FormControl>
                        <Input
                          type={showPassword ? "text" : "password"}
                          autoComplete="current-password"
                          placeholder="Password"
                          {...field}
                          disabled={isLoading}
                          className="pr-10"
                        />
                      </FormControl>
                        <button
                          type="button"
                          aria-label={showPassword ? "Hide password" : "Show password"}
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                          disabled={isLoading}
                        >
                          {showPassword ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="flex justify-end">
                <Link href="/login/forgot-password" className="rounded-sm text-sm text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">Forgot password?</Link>
              </div>

              {/* Error Message */}
              {error && (
                <div role="alert" className="text-sm text-destructive bg-destructive/10 p-3 rounded-md">
                  {error}
                </div>
              )}

              {/* Submit Button */}
              <Button type="submit" className="w-full" disabled={isLoading}>
                {progress || "Login"}
              </Button>
            </form>
          </Form>
          <SocialAuth />
        </CardContent>
        <CardFooter className="flex justify-center">
          <p className="text-sm text-muted-foreground">
            Don&apos;t have an account?{" "}
            <Link
              href={destination ? `/signup?return_to=${encodeURIComponent(destination)}` : "/signup"}
              className="text-primary hover:underline font-medium"
            >
              Sign up
            </Link>
          </p>
        </CardFooter>
      </Card>
    </div>
  );
}
