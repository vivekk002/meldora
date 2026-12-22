import Link from "next/link";
import { PublicLayout } from "@/components/marketing/public-layout";
import { marketingMetadata } from "@/lib/marketing-metadata";

export const metadata = marketingMetadata(
  "Privacy Policy",
  "How Meldora collects, uses, and safeguards account, workspace, and integration information.",
  "/privacy",
);

export default function PrivacyPolicyPage() {
  return (
    <PublicLayout>
      <article className="mx-auto max-w-4xl px-5 pb-20 pt-16 sm:px-6 sm:pt-24">
        <p className="text-sm font-medium text-primary">Legal</p>
        <h1 className="mt-4 max-w-3xl text-balance text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl">
          Privacy Policy
        </h1>
        <p className="mt-4 text-sm text-muted-foreground">
          Last updated: <time dateTime="2026-12-16">December 16, 2026</time>
        </p>
        <p className="mt-6 max-w-3xl text-lg leading-8 text-muted-foreground">
          This Privacy Policy explains how Meldora collects, uses, and protects personal and workspace information when you visit <code className="rounded bg-muted px-1.5 py-0.5 text-sm">meldora.site</code> or use the Meldora workspace.
        </p>

        <section className="mt-12 space-y-4 border-t border-border pt-8">
          <h2 className="text-2xl font-semibold tracking-tight">1. Information we collect</h2>
          <ul className="list-disc space-y-3 pl-5 leading-7 text-muted-foreground">
            <li>
              <strong className="text-foreground">Account information:</strong> When you sign up or sign in, we collect your name, email address, and profile details needed to identify you within your team workspaces.
            </li>
            <li>
              <strong className="text-foreground">Workspace content:</strong> Tasks, documents, uploaded files, decision records, messages, and notifications that you or your teammates submit to a workspace.
            </li>
            <li>
              <strong className="text-foreground">Connected integrations:</strong> If your team connects a third-party service such as GitHub, we access and link only the repository references and metadata authorized by your workspace and account permissions.
            </li>
            <li>
              <strong className="text-foreground">Diagnostic and usage signals:</strong> Basic technical logs and aggregate product interaction metrics used to keep the service reliable and improve workflows, without using private workspace text for advertising.
            </li>
          </ul>
        </section>

        <section className="mt-12 space-y-4 border-t border-border pt-8">
          <h2 className="text-2xl font-semibold tracking-tight">2. How we use information</h2>
          <p className="leading-7 text-muted-foreground">
            We use collected information solely to operate, maintain, and secure Meldora: authenticating users, enforcing workspace roles and permissions, delivering notifications and team communications, displaying authorized integrations, and responding to support inquiries.
          </p>
        </section>

        <section className="mt-12 space-y-4 border-t border-border pt-8">
          <h2 className="text-2xl font-semibold tracking-tight">3. Cookies and browser storage</h2>
          <p className="leading-7 text-muted-foreground">
            Meldora uses essential cookies and browser storage to maintain active sign-in sessions, remember workspace selections, and preserve display preferences. During editing, this tab can keep a recovery copy of unsaved decision text in session storage. Browser-local markers help count first project access and weekly use of linked decisions. We do not sell personal information or place third-party advertising trackers.
          </p>
        </section>

        <section className="mt-12 space-y-4 border-t border-border pt-8">
          <h2 className="text-2xl font-semibold tracking-tight">4. Sharing and service providers</h2>
          <p className="leading-7 text-muted-foreground">
            Your workspace content is shared only with teammates authorized in your workspace. We rely on trusted infrastructure, hosting, authentication, and integration providers strictly as necessary to deliver the service, or when required to comply with applicable law.
          </p>
        </section>

        <section className="mt-12 space-y-4 border-t border-border pt-8">
          <h2 className="text-2xl font-semibold tracking-tight">5. Retention and your rights</h2>
          <p className="leading-7 text-muted-foreground">
            We retain account and workspace data for as long as needed to provide the service unless deleted by you or your workspace administrator. You may request access to, correction of, or deletion of your personal data by contacting{" "}
            <a href="mailto:support@meldora.site" className="text-primary underline underline-offset-4">
              support@meldora.site
            </a>
            .
          </p>
        </section>

        <section className="mt-12 space-y-4 border-t border-border pt-8">
          <h2 className="text-2xl font-semibold tracking-tight">6. Security, children, and updates</h2>
          <p className="leading-7 text-muted-foreground">
            We apply technical and organizational safeguards to protect your data—learn more on our{" "}
            <Link href="/security" className="text-primary underline underline-offset-4">
              Security page
            </Link>
            . Meldora is not directed to individuals under 13 (or the minimum age required in your region). Any updates to this policy will appear on this page with a revised date.
          </p>
        </section>
      </article>
    </PublicLayout>
  );
}
