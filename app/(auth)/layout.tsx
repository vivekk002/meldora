import { ThemeToggle } from "@/components/ui/theme-toggle";
import Link from "next/link";
import { BrandLogo } from "@/components/brand/brand-logo";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-muted/30 to-primary/5">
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
    </div>
  );
}
