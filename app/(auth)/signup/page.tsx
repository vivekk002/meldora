"use client";

import { useState } from "react";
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
  FormControl,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import axios from "axios";
import { Eye, EyeOff } from "lucide-react";
import { registerSchema, type RegisterInput } from "@/lib/validation";
import { SocialAuth } from "@/components/social-auth";
import { safeSharedWorkPath, WORK_RETURN_STORAGE_KEY } from "@/lib/safe-work-return";
import { trackFunnelEvent } from "@/lib/analytics";

type FormValues = RegisterInput;

export default function RegisterPage() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [needsEmailVerification, setNeedsEmailVerification] = useState(false);
  const [verificationCode, setVerificationCode] = useState("");
  const { signUp } = useSignUp();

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

  async function onSubmit(values: FormValues) {
    setIsLoading(true);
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
        const verification = await signUp.verifications.sendEmailCode();
        if (verification.error) {
          setError(verification.error.longMessage || verification.error.message);
          return;
        }
        setNeedsEmailVerification(true);
      }
    } catch (err) {
      if (axios.isAxiosError(err)) {
        setError(err.response?.data?.error || "Workspace setup failed. Please try again.");
      } else {
        setError(err instanceof Error ? err.message : "Something went wrong");
      }
    } finally {
      setIsLoading(false);
    }
  }

  async function finishRegistration(role: "ADMIN" | "MEMBER") {
    await signUp.finalize({ navigate: async () => {} });
    const response = await axios.post("/api/v1/auth/register", { role });
    if (response.status < 200 || response.status >= 300) {
      throw new Error("Your account was created, but workspace setup failed. Please try again.");
    }
    trackFunnelEvent("signup_completed", { role });
    let destination: string | null = null;
    try { destination = safeSharedWorkPath(sessionStorage.getItem(WORK_RETURN_STORAGE_KEY)); sessionStorage.removeItem(WORK_RETURN_STORAGE_KEY); } catch { /* Fall back to the workspace directory. */ }
    router.replace(destination || "/dashboard");
    router.refresh();
  }

  async function verifyEmail(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsLoading(true);
    setError("");
    try {
      const result = await signUp.verifications.verifyEmailCode({
        code: verificationCode,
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
      setIsLoading(false);
    }
  }

  return (
    <div className="flex min-h-[75svh] w-full items-center justify-center border-t border-border py-4 sm:p-4">
      <Card className="w-full max-w-md border-border shadow-sm">
        <CardHeader className="space-y-1">
          <CardTitle className="text-2xl font-medium">
            Create an account
          </CardTitle>
          <CardDescription className="text-muted-foreground">
            Bring your team together in one shared workspace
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
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={verificationCode}
                  onChange={(event) => setVerificationCode(event.target.value)}
                  disabled={isLoading}
                />
              </div>
              {error && (
                <div className="text-sm text-destructive bg-destructive/10 p-3 rounded-md">
                  {error}
                </div>
              )}
              <Button type="submit" className="w-full" disabled={isLoading}>
                {isLoading ? "Verifying..." : "Verify email"}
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
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Role Field */}
              <FormField
                control={form.control}
                name="role"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>What would you like to do?</FormLabel>
                    <FormControl>
                      <Select
                        value={field.value}
                        onValueChange={field.onChange}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="MEMBER">
                            Join an existing workspace
                          </SelectItem>
                          <SelectItem value="ADMIN">
                            Create a new workspace
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Error Message */}
              {error && (
                <div className="text-sm text-destructive bg-destructive/10 p-3 rounded-md">
                  {error}
                </div>
              )}

              {/* Submit Button */}
              <Button type="submit" className="w-full" disabled={isLoading}>
                {isLoading ? "Creating account..." : "Create account"}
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
              href="/login"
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
