import { ThemeToggle } from "@/components/ui/theme-toggle";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { BrandLogo } from "@/components/brand/brand-logo";

export default async function Home() {
  const session = await auth();
  if (session) {
    redirect("/dashboard");
  }
  return (
    <div className="min-h-screen flex flex-col gap-6 items-center bg-background justify-center">
      <div className="absolute top-4 right-4 flex items-center gap-2 p-2">
        <ThemeToggle />
        <Link href="/login">
          <Button>Login</Button>
        </Link>
      </div>
      <div className="flex flex-col gap-4 items-center text-center px-4">
        <h1 className="flex justify-center">
          <BrandLogo size="large" priority />
        </h1>
        <p className="text-muted-foreground text-xl">
          Your team&apos;s collaborative workspace
        </p>
        <div className="flex items-center gap-2 border border-primary rounded-md p-3">
          <span className="text-muted-foreground">New here?</span>
          <Link href="/signup">
            <Button>Get Started</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
