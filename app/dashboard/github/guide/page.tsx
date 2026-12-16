import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Github } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function GitHubGuidePage() {
  const appSlug = process.env.GITHUB_APP_SLUG;
  const installUrl = appSlug ? `https://github.com/apps/${encodeURIComponent(appSlug)}/installations/new` : null;

  return <div className="flex w-full max-w-7xl min-w-0 flex-col gap-5">
    <Link href="/dashboard/github" className="inline-flex w-fit items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Connected repositories</Link>
    <header className="border-b border-border pb-4">
      <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground"><Github className="size-4" /> GitHub setup guide</div>
      <h1 className="mt-1 text-balance text-2xl font-semibold tracking-tight">Connect your repositories to Meldora</h1>
      <p className="mt-1 max-w-2xl text-pretty text-sm text-muted-foreground">Follow these steps to connect your account, install the GitHub App and choose a repository for your workspace.</p>
    </header>

    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_16rem]">
      <div className="min-w-0 space-y-10">
        <section aria-labelledby="before-you-start">
          <h2 id="before-you-start" className="text-xl font-medium">Before you start</h2>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">Sign in to the GitHub account that can access the repository. A Meldora workspace admin connects repositories to the workspace. Each teammate connects their own GitHub account to see repositories they can access.</p>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">Connecting your account authorizes Meldora to check your access. Installing the GitHub App is a separate step that grants the app access to selected repositories.</p>
        </section>

        <section aria-labelledby="setup-steps">
          <h2 id="setup-steps" className="text-xl font-medium">Set up the connection</h2>
          <ol className="mt-5 space-y-7 border-l pl-6 text-sm">
            <li><h3 className="font-medium">1. Connect your GitHub account</h3><p className="mt-2 leading-6 text-muted-foreground">Open <Link href="/dashboard/github" className="text-primary underline underline-offset-4">Connected repositories</Link>, select <strong className="text-foreground">Connect GitHub</strong>, and authorize Meldora on GitHub. Check the GitHub username when you return.</p></li>
            <li><h3 className="font-medium">2. Open the app installation page</h3><p className="mt-2 leading-6 text-muted-foreground">Use the button below, or choose <strong className="text-foreground">Add repository</strong> in Meldora and select <strong className="text-foreground">Install GitHub App</strong>. GitHub opens in a new tab.</p><div className="mt-4">{installUrl ? <Button asChild variant="outline"><a href={installUrl} target="_blank" rel="noreferrer">Install GitHub App <ArrowUpRight className="size-4" /></a></Button> : <p className="rounded-md border p-3 text-muted-foreground">The installation link is not configured. Contact your Meldora administrator.</p>}</div></li>
            <li><h3 className="font-medium">3. Choose the repository owner</h3><p className="mt-2 leading-6 text-muted-foreground">On GitHub, select the personal account or organization that owns the repository. If you cannot install the app for an organization, follow GitHub’s request flow or ask an organization owner to install it. Wait for approval before continuing.</p></li>
            <li><h3 className="font-medium">4. Select repositories and install</h3><p className="mt-2 leading-6 text-muted-foreground">Choose <strong className="text-foreground">Only select repositories</strong> and select the ones you want to use, or choose all repositories if appropriate. Review the permissions shown by GitHub, then select <strong className="text-foreground">Install</strong> or submit the installation request. An organization owner may adjust the selection when approving it.</p></li>
            <li><h3 className="font-medium">5. Add a repository in Meldora</h3><p className="mt-2 leading-6 text-muted-foreground">Return to Meldora. A workspace admin opens <Link href="/dashboard/github/add" className="text-primary underline underline-offset-4">Add repository</Link>, selects <strong className="text-foreground">Refresh access</strong> if shown, then chooses <strong className="text-foreground">Connect</strong> next to the repository. Open it from Connected repositories to view its activity.</p></li>
          </ol>
        </section>

        <section aria-labelledby="troubleshooting" className="border-t pt-7">
          <h2 id="troubleshooting" className="text-xl font-medium">If something doesn’t appear</h2>
          <dl className="mt-5 space-y-5 text-sm">
            <div><dt className="font-medium">The organization is missing or says approval is needed</dt><dd className="mt-1 leading-6 text-muted-foreground">Check that you’re signed in to the right GitHub account. Organization policies can restrict who installs apps. Ask an organization owner to approve or install the app.</dd></div>
            <div><dt className="font-medium">The repository is missing</dt><dd className="mt-1 leading-6 text-muted-foreground">Make sure your GitHub account can access it and the app installation includes it. In GitHub’s installation settings, configure the app to include the repository, then return to Meldora and refresh access. For an organization, an owner or repository administrator may need to make the change.</dd></div>
            <div><dt className="font-medium">A teammate cannot see a connected repository</dt><dd className="mt-1 leading-6 text-muted-foreground">Ask them to connect their own GitHub account and confirm that account has access to the repository. Connecting a repository in Meldora does not grant GitHub access.</dd></div>
            <div><dt className="font-medium">Authorization did not complete</dt><dd className="mt-1 leading-6 text-muted-foreground">Return to Connected repositories and try <strong className="text-foreground">Connect GitHub</strong> or <strong className="text-foreground">Reconnect GitHub</strong> again. If the issue continues, contact your Meldora administrator.</dd></div>
          </dl>
        </section>
      </div>

      <aside className="h-fit rounded-xl border border-border bg-card p-5 text-sm lg:sticky lg:top-20">
        <h2 className="font-medium">Manage access</h2>
        <p className="mt-2 leading-6 text-muted-foreground">You can change the repositories available to an installation on GitHub. Disconnecting your personal account in Meldora does not uninstall the app or remove shared workspace connections.</p>
        <a href="https://github.com/settings/installations" target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-1 text-primary underline underline-offset-4">GitHub installation settings <ArrowUpRight className="size-3" /></a>
        <a href="https://docs.github.com/en/apps/using-github-apps/installing-a-github-app-from-a-third-party" target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 text-primary underline underline-offset-4">GitHub’s installation help <ArrowUpRight className="size-3" /></a>
      </aside>
    </div>
  </div>;
}
