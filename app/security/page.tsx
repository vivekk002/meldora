import Link from "next/link";
import { PublicLayout } from "@/components/marketing/public-layout";
import { marketingMetadata } from "@/lib/marketing-metadata";

export const metadata = marketingMetadata(
  "Security",
  "How Meldora protects workspace data, member permissions, and connected integrations.",
  "/security",
);

export default function SecurityPage() {
  return (
    <PublicLayout>
      <article className="mx-auto max-w-4xl px-5 pb-20 pt-16 sm:px-6 sm:pt-24">
        <p className="text-sm font-medium text-primary">Trust &amp; Security</p>
        <h1 className="mt-4 max-w-3xl text-balance text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl">
          Security and access control in Meldora
        </h1>
        <p className="mt-6 max-w-3xl text-lg leading-8 text-muted-foreground">
          Meldora is designed so teams can share engineering context while keeping workspaces, project permissions, and connected repository access properly scoped.
        </p>

        <section className="mt-12 space-y-4 border-t border-border pt-8">
          <h2 className="text-2xl font-semibold tracking-tight">Core safeguards</h2>
          <ul className="list-disc space-y-3 pl-5 leading-7 text-muted-foreground">
            <li>
              <strong className="text-foreground">Workspace &amp; project role isolation:</strong> Access to tasks, documents, decisions, and team conversations is enforced server-side against your active workspace membership and project role.
            </li>
            <li>
              <strong className="text-foreground">Per-user integration checks:</strong> Connecting a GitHub repository requires administrator setup as well as each viewer’s own repository permission—workspace membership alone never exposes private repositories.
            </li>
            <li>
              <strong className="text-foreground">Data integrity &amp; invitation controls:</strong> Decision records and documents enforce version checks against conflicting edits, and workspace invitations are single-use and time-limited.
            </li>
            <li>
              <strong className="text-foreground">Encrypted transport:</strong> All traffic between your browser and Meldora is protected over HTTPS, and private workspace routes are excluded from search engine indexing.
            </li>
          </ul>
        </section>

        <section className="mt-12 space-y-4 border-t border-border pt-8">
          <h2 className="text-2xl font-semibold tracking-tight">Responsible disclosure</h2>
          <p className="leading-7 text-muted-foreground">
            If you believe you have found a security issue in Meldora, please contact{" "}
            <a href="mailto:support@meldora.site" className="text-primary underline underline-offset-4">
              support@meldora.site
            </a>{" "}
            with details to reproduce. For privacy and legal details, see our{" "}
            <Link href="/privacy" className="text-primary underline underline-offset-4">
              Privacy Policy
            </Link>{" "}
            and{" "}
            <Link href="/terms" className="text-primary underline underline-offset-4">
              Terms of Service
            </Link>
            .
          </p>
        </section>
      </article>
    </PublicLayout>
  );
}
