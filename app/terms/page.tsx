import Link from "next/link";
import { PublicLayout } from "@/components/marketing/public-layout";
import { marketingMetadata } from "@/lib/marketing-metadata";

export const metadata = marketingMetadata(
  "Terms of Service",
  "Terms governing access to and use of Meldora workspaces, integrations, and public resources.",
  "/terms",
);

export default function TermsPage() {
  return (
    <PublicLayout>
      <article className="mx-auto max-w-4xl px-5 pb-20 pt-16 sm:px-6 sm:pt-24">
        <p className="text-sm font-medium text-primary">Legal</p>
        <h1 className="mt-4 max-w-3xl text-balance text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl">
          Terms of Service
        </h1>
        <p className="mt-4 text-sm text-muted-foreground">
          Last updated: <time dateTime="2026-12-16">December 16, 2026</time>
        </p>
        <p className="mt-6 max-w-3xl text-lg leading-8 text-muted-foreground">
          By accessing <code className="rounded bg-muted px-1.5 py-0.5 text-sm">meldora.site</code> or using Meldora, you agree to these Terms of Service and our{" "}
          <Link href="/privacy" className="text-primary underline underline-offset-4">
            Privacy Policy
          </Link>
          .
        </p>

        <section className="mt-12 space-y-4 border-t border-border pt-8">
          <h2 className="text-2xl font-semibold tracking-tight">1. Accounts and workspace administration</h2>
          <p className="leading-7 text-muted-foreground">
            You are responsible for maintaining the security of your account credentials and for all activity under your account. Workspace administrators control member invitations, role assignments, and connected integrations within their workspaces.
          </p>
        </section>

        <section className="mt-12 space-y-4 border-t border-border pt-8">
          <h2 className="text-2xl font-semibold tracking-tight">2. Your content</h2>
          <p className="leading-7 text-muted-foreground">
            You and your organization retain all ownership rights to the tasks, documents, files, decision records, and messages you submit to Meldora. You grant Meldora only the limited rights required to host, process, and display that content to authorized members of your workspace.
          </p>
        </section>

        <section className="mt-12 space-y-4 border-t border-border pt-8">
          <h2 className="text-2xl font-semibold tracking-tight">3. Acceptable use</h2>
          <p className="leading-7 text-muted-foreground">
            You agree not to misuse Meldora, including distributing malware, attempting to bypass authentication or permission boundaries, probing systems without authorization, or interfering with service availability for other users.
          </p>
        </section>

        <section className="mt-12 space-y-4 border-t border-border pt-8">
          <h2 className="text-2xl font-semibold tracking-tight">4. Third-party integrations &amp; public templates</h2>
          <p className="leading-7 text-muted-foreground">
            Optional integrations such as GitHub are governed by the respective provider’s terms and your team’s access settings. Public templates and guides published on <code className="rounded bg-muted px-1 py-0.5 text-xs">meldora.site</code> may be copied and adapted for your team’s internal workflows.
          </p>
        </section>

        <section className="mt-12 space-y-4 border-t border-border pt-8">
          <h2 className="text-2xl font-semibold tracking-tight">5. Disclaimers &amp; limitation of liability</h2>
          <p className="leading-7 text-muted-foreground">
            Meldora is provided on an “as is” and “as available” basis. To the fullest extent permitted by law, Meldora disclaims implied warranties of merchantability, fitness for a particular purpose, and non-infringement, and is not liable for indirect, incidental, or consequential damages arising from use of the service.
          </p>
        </section>

        <section className="mt-12 space-y-4 border-t border-border pt-8">
          <h2 className="text-2xl font-semibold tracking-tight">6. Termination and contact</h2>
          <p className="leading-7 text-muted-foreground">
            We may suspend or terminate access if these terms are violated or to protect platform security. Questions regarding these terms may be sent to{" "}
            <a href="mailto:support@meldora.site" className="text-primary underline underline-offset-4">
              support@meldora.site
            </a>
            .
          </p>
        </section>
      </article>
    </PublicLayout>
  );
}
