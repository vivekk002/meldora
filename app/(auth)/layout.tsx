import { ThemeToggle } from "@/components/ui/theme-toggle";
import Link from "next/link";
import { BrandLogo } from "@/components/brand/brand-logo";
import { ClerkProvider } from "@clerk/nextjs";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ClerkProvider><div className="min-h-svh bg-background">
      <div className="container mx-auto px-4">
        {/* Logo/Header */}
        <div className="flex items-center justify-center pt-8 pb-4">
          <Link href="/" className="flex items-center justify-center">
            <BrandLogo size="default" />
          </Link>
          <div className="absolute top-4 right-4">
            <ThemeToggle />
          </div>
        </div>

        {children}
      </div>
    </div></ClerkProvider>
  );
}
