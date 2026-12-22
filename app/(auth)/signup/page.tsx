"use client";

import { useEffect, useState } from "react";
import { useSignUp } from "@clerk/nextjs";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import {
  Form,
  FormField,
  FormItem,
  FormLabel,
  FormDescription,
  FormControl,
  FormMessage,
} from "@/components/ui/form";
import { NativeSelect } from "@/components/ui/native-select";
import { openAccount } from "@/lib/complete-auth";
import { Eye, EyeOff } from "lucide-react";
import { newPasswordMinimum, registerSchema, type RegisterInput } from "@/lib/validation";
import { SocialAuth } from "@/components/social-auth";
import { safeSharedWorkPath, WORK_RETURN_STORAGE_KEY } from "@/lib/safe-work-return";
import { templatePath } from "@/lib/decision-template";
import { trackFunnelEvent } from "@/lib/analytics";

type FormValues = RegisterInput;

export default function RegisterPage() {
  const [progress, setProgress] = useState("");
  const isLoading = !!progress;
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [needsEmailVerification, setNeedsEmailVerification] = useState(false);
  const [verificationCode, setVerificationCode] = useState("");
  const { signUp } = useSignUp();
  const [returnPath, setReturnPath] = useState<string | null>(null);
  const router = useRouter();

  const form = useForm<FormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      role: "MEMBER",
    },
  });

  const setRole = form.setValue;
  useEffect(() => {
    const destination = safeSharedWorkPath(new URLSearchParams(window.location.search).get("return_to"));
    setReturnPath(destination);
    setRole("role", destination && destination !== templatePath ? "MEMBER" : "ADMIN");
    try {
      if (destination) sessionStorage.setItem(WORK_RETURN_STORAGE_KEY, destination);
      else sessionStorage.removeItem(WORK_RETURN_STORAGE_KEY);
    } catch { /* Keep the current return path in memory. */ }
  }, [setRole]);

  async function sendCode() {
    setError("");
    setSent(false);
    setProgress("Sending code…");
    setVerificationCode("");
    try {
      const { error } = await signUp.verifications.sendEmailCode();
      if (error) setError(error.longMessage || error.message);
      else setSent(true);
    } catch {
      setError("Could not send the code. Check your connection and try again.");
    } finally {
      setProgress("");
    }
  }

  async function onSubmit(values: FormValues) {
    if (isLoading) return;
    setProgress("Creating account…");
    setError("");
    trackFunnelEvent("signup_started", { method: "email" });

    try {
      const result = await signUp.password({
        emailAddress: values.email,
        password: values.password,
        firstName: values.name,
      });
      if (result.error) {
        setError(result.error.longMessage || result.error.message);
        return;
      }

      if (signUp.status === "complete") {
        await finishRegistration(values.role ?? "MEMBER");
      } else {
        form.resetField("password");
        setNeedsEmailVerification(true);
        await sendCode();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setProgress("");
    }
  }

  async function finishRegistration(role: "ADMIN" | "MEMBER") {
    setProgress("Opening your account…");
    const { error } = await signUp.finalize({
      navigate: async ({ session, decorateUrl }) => {
        if (session.currentTask) {
          setError("Additional account verification is required.");
          return;
        }
        await openAccount({ role, purpose: "signup", returnPath }, decorateUrl, router.replace);
      },
    });
    if (error) setError(error.longMessage || error.message);
  }

  async function verifyEmail(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isLoading || !verificationCode.trim()) return;
    setProgress("Verifying code…");
    setError("");
    try {
      const result = await signUp.verifications.verifyEmailCode({
        code: verificationCode.trim(),
      });
      if (result.error) {
        setError(result.error.longMessage || result.error.message);
        return;
      }
      if (signUp.status === "complete") {
        await finishRegistration(form.getValues("role") ?? "MEMBER");
      } else {
        setError("Email verification is incomplete. Please try again.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Email verification failed.");
    } finally {
      setProgress("");
    }
  }

  return (
    <div className="flex min-h-[75svh] w-full items-center justify-center border-t border-border py-4 sm:p-4">
      <Card className="w-full max-w-md border-border shadow-sm">
        <CardHeader className="space-y-1">
          <CardTitle className="text-2xl font-medium">
            {needsEmailVerification ? "Check your email" : "Create an account"}
          </CardTitle>
          <CardDescription className="text-muted-foreground">
            {needsEmailVerification ? "Enter the verification code for " + form.getValues("email") + "." : returnPath?.startsWith("/invite/") ? "Use the email address on your invitation to join your team." : returnPath === templatePath ? "Create a workspace to edit the decision template, or sign in to use an existing project." : "Bring your team together in one shared workspace"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {needsEmailVerification ? (
            <form onSubmit={verifyEmail} className="space-y-4">
              <div className="space-y-2">
                <label
                  htmlFor="verification-code"
                  className="text-sm font-medium leading-none"
                >
                  Verification code
                </label>
                <Input
                  id="verification-code"
                  autoFocus
                  required
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={verificationCode}
                  onChange={(event) => setVerificationCode(event.target.value)}
                  readOnly={isLoading}
                />
              </div>
              {error && (
                <div role="alert" className="text-sm text-destructive bg-destructive/10 p-3 rounded-md">
                  {error}
                </div>
              )}
              <Button type="submit" className="w-full" disabled={isLoading || !verificationCode.trim()} aria-live="polite">
                {progress || "Verify email"}
              </Button>
              <Button type="button" className="w-full" variant="link" disabled={isLoading} onClick={sendCode}>
                {sent ? "Resend code" : "Send code"}
              </Button>
            </form>
          ) : (
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              {/* Name Field */}
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="John Doe"
                        {...field}
                        disabled={isLoading}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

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
                          autoComplete="new-password"
                          placeholder="••••••••"
                          {...field}
                          disabled={isLoading}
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
                    <FormDescription>Use at least {newPasswordMinimum} characters.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {!returnPath?.startsWith("/invite/") && <FormField
                control={form.control}
                name="role"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>What would you like to do?</FormLabel>
                    <FormControl>
                      <NativeSelect {...field}>
                        <option value="MEMBER">Join an existing workspace</option>
                        <option value="ADMIN">Create a new workspace</option>
                      </NativeSelect>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />}

              {/* Error Message */}
              {error && (
                <div role="alert" className="text-sm text-destructive bg-destructive/10 p-3 rounded-md">
                  {error}
                </div>
              )}

              {/* Submit Button */}
              <Button type="submit" className="w-full" disabled={isLoading}>
                {progress || "Create account"}
              </Button>
            </form>
          </Form>
          )}
          {!needsEmailVerification && <SocialAuth role={form.watch("role") ?? "MEMBER"} />}
          <div id="clerk-captcha" />
        </CardContent>
        <CardFooter className="flex flex-col items-center gap-3 text-center">
          <p className="text-xs leading-5 text-muted-foreground">
            By creating an account, you agree to our{" "}
            <Link href="/terms" className="text-primary underline-offset-4 hover:underline">
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link href="/privacy" className="text-primary underline-offset-4 hover:underline">
              Privacy Policy
            </Link>
            .
          </p>
          <p className="text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link
              href={returnPath ? `/login?return_to=${encodeURIComponent(returnPath)}` : "/login"}
              className="text-primary hover:underline font-medium"
            >
              Sign in
            </Link>
          </p>
        </CardFooter>
      </Card>
    </div>
  );
}
