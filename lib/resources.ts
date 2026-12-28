export type Resource = {
  slug: string;
  type: "guide" | "blog";
  title: string;
  description: string;
  publishedAt: string;
  updatedAt?: string;
  sections: { title: string; paragraphs: string[] }[];
  related: { href: string; label: string }[];
};

export const resources: Resource[] = [
  {
    slug: "how-meldora-works",
    type: "guide",
    title: "How Meldora Works: A Guide to Your Workspace",
    description: "Step-by-step guide to creating a Meldora workspace, inviting teammates, recording engineering decisions, and linking tasks and GitHub pull requests.",
    publishedAt: "2026-12-12",
    updatedAt: "2026-12-28",
    sections: [
      {
        title: "Problem: work lives in four places with no shared index",
        paragraphs: [
          "Most software teams split one feature across a ticket tracker, a docs app, a chat tool, and GitHub. Each tool solves its own job, yet nobody has one reliable path from a shipped pull request back to the requirements and the choice behind it.",
          "Meldora addresses that by grouping tasks, written documents (or file uploads up to 10 MiB), structured decision records, and public-channel chat inside a role-scoped workspace—with optional read-only links to GitHub repositories.",
        ],
      },
      {
        title: "Start with a workspace and default project",
        paragraphs: [
          "When you sign up with email, Google, or GitHub and choose Create a new workspace, Meldora creates a General project, default #general workspace and project chat channels, and Admin, Member, and Viewer project roles.",
          "Invite teammates using an invitation link and assign both a workspace role and an optional project role. If you belong to multiple workspaces, switch between them from the sidebar.",
        ],
      },
      {
        title: "Example: shipping a CSV export endpoint",
        paragraphs: [
          "Write a document outlining the columns, row limits, and permission checks for a CSV export. Create tasks for the backend route and download UI, and record a decision if the team chooses between synchronous streaming and background job generation.",
          "Link the requirements document and implementation tasks to that decision. Discuss edge cases in the project’s public chat channel and attach a link to the same document instead of pasting duplicate copies. If a workspace admin connects GitHub, members with repository access can link the implementation pull request back to the task or decision.",
        ],
      },
      {
        title: "Follow activity and know the boundaries",
        paragraphs: [
          "The context timeline lists selected project activity—task and document updates, decision revisions, and accessible GitHub links—filtered by date and type. It skips deleted items, removed links, and chat messages, so treat it as a navigation aid rather than a complete audit log.",
          "GitHub is optional and read-only for repository data. Linking a pull request stores a reference inside Meldora; it never edits GitHub, imports issues as tasks, or synchronizes GitHub Projects. Workspace membership and current GitHub repository access are checked independently.",
        ],
      },
    ],
    related: [
      { href: "/features/context-timeline", label: "Explore the context timeline" },
      { href: "/guides/invitations-roles-notifications", label: "Understand invitations and roles" },
      { href: "/integrations/github", label: "Read how the GitHub integration works" },
    ],
  },
  {
    slug: "getting-started-with-tasks",
    type: "guide",
    title: "Getting Started with Tasks in Meldora",
    description: "Create software tasks with clear outcomes, filter by status, priority, or assignee, and connect specs, decisions, and GitHub pull requests.",
    publishedAt: "2026-12-12",
    updatedAt: "2026-12-28",
    sections: [
      {
        title: "Problem: vague tickets hide what 'done' means",
        paragraphs: [
          "Short tickets like 'Fix API list' or 'Update pagination' force engineers to hunt through old messages for acceptance criteria and prior design choices. Over time, status boards fill with cards nobody can review confidently.",
          "A task in Meldora works best as a concise outcome linked to the spec and decision that already hold the background.",
        ],
      },
      {
        title: "Create a task with clear ownership",
        paragraphs: [
          "Open Tasks in your active project and select Add Task. Write an outcome-oriented title, describe how reviewers will verify completion, and set priority, status (Todo, In Progress, In Review, Completed), assignees, and an optional due date.",
          "Use status, priority, and assignee filters (including Assigned to me and Unassigned) to focus the task list during check-ins. Viewers can read tasks but cannot create or edit them.",
        ],
      },
      {
        title: "Example: adding cursor pagination to an API endpoint",
        paragraphs: [
          "Instead of a task called 'Pagination,' create 'Return cursor-based pages from GET /api/v1/events.' In the description, note the expected default page size, stable tie-breaking sort order, and invalid-cursor error response.",
          "Attach the API spec document from task details, then connect the task to the decision record explaining why cursor pagination beat offset pagination. Once the PR is open, link the GitHub pull request or paste an issue URL from a connected repository. When GitHub marks a linked PR merged or an issue completed, Meldora prompts you to review and save the status update rather than changing it silently.",
        ],
      },
      {
        title: "Keep the task list maintainable",
        paragraphs: [
          "Break large deliveries into independently verifiable tasks so each one maps cleanly to a single pull request. Keep background details inside the linked document rather than copying paragraphs across three tickets.",
          "When scope changes mid-sprint, update the task description and any linked decision so reviewers compare the pull request against the current target—not last week’s plan.",
        ],
      },
    ],
    related: [
      { href: "/features/tasks", label: "Explore task management" },
      { href: "/guides/organize-project-documents", label: "Organize project documents" },
      { href: "/blog/technical-decisions-to-implementation", label: "From technical decision to implementation" },
    ],
  },
  {
    slug: "organize-project-documents",
    type: "guide",
    title: "How to Organize Project Documents in Meldora",
    description: "Write project specs and runbooks or upload files up to 10 MiB, manage editing access with conflict warnings, and link docs to tasks and decisions.",
    publishedAt: "2026-12-12",
    updatedAt: "2026-12-28",
    sections: [
      {
        title: "Problem: specs drift into disconnected folders and duplicate downloads",
        paragraphs: [
          "When requirements live in personal drives and runbooks sit in chat attachments, teams quickly end up reading different versions of the same document. Editing conflicts silently overwrite someone else’s notes.",
          "Meldora keeps written documents and uploaded reference files inside the project where tasks and decisions live, with explicit edit rules and version conflict checks.",
        ],
      },
      {
        title: "Choose between a written document and a file upload",
        paragraphs: [
          "Create a written document for living content your team updates in place: API specs, incident runbooks, migration checklists, or onboarding guides. Use file uploads (up to 10 MiB per file) for binaries, exported PDFs, diagrams, or spreadsheets teammates need to download.",
          "Use descriptive, searchable titles that include the feature or system name—for example, 'Runbook: rotating webhook secrets' rather than 'Notes.'",
        ],
      },
      {
        title: "Example: keeping a secrets-rotation runbook accurate",
        paragraphs: [
          "Write the step-by-step rotation checklist, rollback steps, and affected environment variables in a written document. Link it to the quarterly rotation task so the on-call engineer opens the exact steps from the ticket.",
          "If the rotation policy changes, record the rationale as a decision and link the runbook. Share the document link in a public channel during review; teammates open the same workspace record instead of saving disconnected local copies.",
        ],
      },
      {
        title: "Editing permissions and conflict safety",
        paragraphs: [
          "Documents open in reading mode first to prevent accidental edits. The author and workspace admins with write access can edit a written document, while other members read and leave comments if permitted.",
          "Live multi-cursor co-editing is not currently available. Instead, Meldora detects when a newer version has been saved elsewhere and warns you before overwriting, so you can copy unsaved text and reload safely. Note that production object storage and automated malware scanning for uploaded files still require deployment verification.",
        ],
      },
    ],
    related: [
      { href: "/features/documents", label: "Explore documents" },
      { href: "/guides/chat-and-share-documents", label: "Share documents in chat" },
      { href: "/blog/project-context-for-new-teammates", label: "Preserve project context for new teammates" },
    ],
  },
  {
    slug: "using-the-decision-log",
    type: "guide",
    title: "How to Use the Decision Log in Meldora",
    description: "Draft, finalize, review, import, and supersede decision records inside Meldora—and link each record to tasks, documents, and GitHub PRs.",
    publishedAt: "2026-12-12",
    updatedAt: "2026-12-28",
    sections: [
      {
        title: "Problem: decisions lack ownership, status, and a clean update path",
        paragraphs: [
          "Writing choices inside free-form wiki pages makes it hard to tell what is still under discussion, what is settled, who owns revisiting it, and which older pages have been replaced.",
          "Meldora’s decision log gives every record structured fields, an owner, lifecycle status (Draft, Decided, Superseded), revision history, and optional review dates.",
        ],
      },
      {
        title: "Create a draft or import existing Markdown records",
        paragraphs: [
          "Open Decisions in your project and select New decision. Fill in the title, question, context, alternatives (one per line), outcome, rationale, owner, participants, effective date, and optional review date. Keep the record in Draft while options remain open.",
          "Already have ADRs in a repo? Use Import to preview and bring in up to 25 Markdown decision records as drafts at once, then assign owners and link tasks or documents. Export any single record or the entire project log as Markdown anytime.",
        ],
      },
      {
        title: "Example: moving transactional email out of request handlers",
        paragraphs: [
          "Suppose invitation emails occasionally stall signup requests during provider slowdowns. Create a Draft decision asking whether to send emails inline with short timeouts or hand them off to a background queue.",
          "List both alternatives with operational cost and latency trade-offs, assign the backend lead as owner, and set a review date six months out. Once agreed, mark the record Decided and link the queue-worker task, error-handling spec, and implementation PR. Owners see review reminders starting seven days before the due date.",
        ],
      },
      {
        title: "Supersede outdated choices without erasing history",
        paragraphs: [
          "When requirements shift, never overwrite the original decision as if the old constraints never existed. Create a new record describing the updated context and outcome, mark it Decided, then open the earlier record and select the replacement to mark it Superseded.",
          "Superseded records become read-only so future teammates can still see why legacy code or migrations were written the way they were, and follow the replacement link straight to today’s direction.",
        ],
      },
    ],
    related: [
      { href: "/features/decision-log", label: "Explore the decision log" },
      { href: "/guides/architecture-decision-record-template", label: "Copy the ADR template" },
      { href: "/blog/track-outdated-decisions-before-they-bite", label: "Prevent outdated ADRs from misleading teams" },
    ],
  },
  {
    slug: "connect-github-repository",
    type: "guide",
    title: "How to Connect GitHub to Meldora",
    description: "Install the Meldora GitHub App, connect repositories as a workspace admin, authorize individual viewers, and troubleshoot missing repo access.",
    publishedAt: "2026-12-12",
    updatedAt: "2026-12-28",
    sections: [
      {
        title: "Problem: integrating GitHub without exposing private repos",
        paragraphs: [
          "Shared service tokens often let everyone in a workspace view private repository titles or pull request details they cannot access on GitHub itself. That breaks least-privilege access rules—especially when contractors or cross-functional members share a workspace.",
          "Meldora separates repository connection from viewer authorization so workspace membership alone never reveals a private GitHub repository.",
        ],
      },
      {
        title: "Two-step setup: app installation and per-viewer OAuth",
        paragraphs: [
          "First, install the configured Meldora GitHub App on the personal account or organization that owns the target repositories, choosing Only select repositories when possible. Organization policies may require an owner to approve the installation.",
          "Second, each team member opens GitHub in Meldora and authorizes their own GitHub account via OAuth (offline_access). A workspace admin then selects which installed repositories to connect to the workspace. Disconnecting a personal account removes that user’s stored token without uninstalling the app or disrupting teammates.",
        ],
      },
      {
        title: "Troubleshooting checklist when a repo is missing",
        paragraphs: [
          "Confirm you are in the right active workspace and that an admin has connected the repository. Check that your personal GitHub account is authorized (and not connected to a different Meldora account) and still has access to that repository on GitHub.",
          "If an organization owns the repository, verify that the GitHub App installation is approved and includes the repository in GitHub’s installation settings, then click Refresh access in Meldora.",
        ],
      },
      {
        title: "Scope of the integration",
        paragraphs: [
          "Repository access is read-only for pull requests, issues, and deployments. Exact permission toggles are configured in GitHub’s App settings during installation. Links are stored in Meldora and do not edit GitHub pull requests, create GitHub issues, or sync GitHub Projects.",
          "When a linked pull request is recorded as merged or a linked issue closes as completed, Meldora suggests reviewing the task status rather than changing it automatically. Production verification of revocation paths is still tracked before broader rollout.",
        ],
      },
    ],
    related: [
      { href: "/integrations/github", label: "Explore the GitHub integration" },
      { href: "/guides/link-decisions-to-pull-requests", label: "Link decisions to pull requests" },
      { href: "/compare/github-projects", label: "Compare Meldora and GitHub Projects" },
    ],
  },
  {
    slug: "invitations-roles-notifications",
    type: "guide",
    title: "Invitations, Roles and Notifications in Meldora",
    description: "Manage workspace invitations, Admin, Member, and Viewer permissions, project-level access roles, and unread notifications safely.",
    publishedAt: "2026-12-12",
    updatedAt: "2026-12-28",
    sections: [
      {
        title: "Problem: unclear permissions stall onboarding and risk over-sharing",
        paragraphs: [
          "Teams often either grant everyone admin access to unblock onboarding or scatter invite links without knowing who joined, who can edit specs, and who should stay read-only.",
          "Meldora splits permissions between workspace roles (managing members and integrations) and project roles (working on tasks, docs, decisions, and chat).",
        ],
      },
      {
        title: "Invite teammates with verified email matching",
        paragraphs: [
          "A workspace admin chooses the workspace role and optionally assigns a project and project role in the same invitation. When automated email delivery is configured, Meldora sends the invite; otherwise copy the link or open it in your email app.",
          "Invitations are single-use, time-limited, and revocable by an admin. To accept, the invitee must sign in with a verified primary email address matching the invitation.",
        ],
      },
      {
        title: "How Admin, Member, and Viewer roles work",
        paragraphs: [
          "Workspace Admins manage members, invitations, and connected GitHub repositories, and at least one Admin must always remain in the workspace. Members need an assigned project role to view or manage project work. Viewers get read-only access to the records and public chat channels their project role allows.",
          "Written documents add one extra guard: only the document author or a workspace admin with write access can edit or delete them. Workspace roles never grant GitHub repository access—private repos always check each viewer’s own GitHub permission.",
        ],
      },
      {
        title: "Staying on top of notifications",
        paragraphs: [
          "The notification bell tracks unread events for invitations, task updates, decision activity and upcoming review dates, document comments/changes, and public chat messages (grouped by channel).",
          "Opening a notification routes to the underlying record only if you still have access. If a teammate loses access to a project or repository, the notification will not bypass those permission checks.",
        ],
      },
    ],
    related: [
      { href: "/guides/how-meldora-works", label: "Learn how Meldora works" },
      { href: "/guides/chat-and-share-documents", label: "Use chat and share documents" },
      { href: "/security", label: "Read Meldora’s security safeguards" },
    ],
  },
  {
    slug: "chat-and-share-documents",
    type: "guide",
    title: "How to Use Chat and Share Documents in Meldora",
    description: "Discuss engineering work in public workspace and project channels and share permission-checked links to specs, tasks, and decisions.",
    publishedAt: "2026-12-12",
    updatedAt: "2026-12-28",
    sections: [
      {
        title: "Problem: pasting copied specs into chat creates stale versions",
        paragraphs: [
          "Teams routinely paste half-finished requirements or screenshots into chat channels. Two days later, the real spec changes—while everyone still reads the outdated chat snippet.",
          "In Meldora, chat attaches a live workspace link to the underlying document, task, or decision so teammates always open the current record (when their permissions allow).",
        ],
      },
      {
        title: "Workspace chat vs. project channels",
        paragraphs: [
          "Use workspace channels (like #general) for team-wide announcements and cross-project questions. Use project channels for discussions tied to one project’s tasks, documents, and decisions.",
          "Members with write access can create public channels and post messages; viewers can read messages. Drafts stay preserved per channel as you switch conversations during a session.",
        ],
      },
      {
        title: "Example: reviewing an API error-format spec in chat",
        paragraphs: [
          "Draft your proposed JSON error schema in a written project document. Open the project chat channel, ask reviewers the specific open question (for example, whether validation errors should return field paths as arrays or dot strings), and attach the document using the work picker.",
          "Once the team settles the question, update the document or create a decision record with the outcome and rejected format. That way, future engineers read the agreed standard—not 40 scrollbacks of chat.",
        ],
      },
      {
        title: "Current chat boundaries",
        paragraphs: [
          "Meldora chat currently supports public workspace and project channels only; private channels and direct messages are not offered. Messages are excluded from the context timeline so the timeline stays focused on structured records.",
          "Realtime delivery currently targets a single server instance; multi-instance scaling and production recovery hardening are still in progress.",
        ],
      },
    ],
    related: [
      { href: "/features/documents", label: "Explore documents" },
      { href: "/blog/stop-losing-decisions-in-chat", label: "How to stop losing engineering decisions in chat" },
      { href: "/guides/invitations-roles-notifications", label: "Understand roles and notifications" },
    ],
  },
  {
    slug: "how-to-write-engineering-decision-log",
    type: "blog",
    title: "How to Stop Re-Debating the Same Engineering Decisions",
    description: "Why engineering teams re-litigate settled choices every quarter, and how a lightweight decision log keeps trade-offs, alternatives, and rationale easy to find.",
    publishedAt: "2026-12-12",
    updatedAt: "2026-12-28",
    sections: [
      {
        title: "The problem: Groundhog Day architecture debates",
        paragraphs: [
          "Every growing engineering team hits this pattern: a teammate opens a pull request suggesting a simpler approach, and someone senior says, 'We tried that six months ago and hit a wall.' Nobody remembers the exact benchmark, failure mode, or constraint—so the team spends another afternoon debating the same question.",
          "The root cause is rarely forgetfulness. Teams simply record outcomes (what shipped) without recording rejected alternatives (what was ruled out and why).",
        ],
      },
      {
        title: "Why ad-hoc notes and commit messages fail",
        paragraphs: [
          "Commit messages explain individual diffs, not system-wide trade-offs. Long design docs explain everything proposed before implementation—then sit untouched after scope shifts. Three months later, it takes detective work to figure out which option actually won.",
          "A decision log only works when every entry stays brief, captures the constraint that tipped the balance, and stays easy to find from the work it governs.",
        ],
      },
      {
        title: "The solution: a lightweight four-part decision threshold",
        paragraphs: [
          "Skip routine tweaks. Record a decision only when a choice is hard to reverse, spans multiple services, introduces a dependency, or is likely to trigger questions during future reviews. Keep each record to four fast answers: the question and constraint, credible alternatives considered, the chosen outcome, and the accepted trade-off.",
          "Example — API list pagination: Question: how should GET /api/v1/events paginate large result sets? Alternatives: offset/limit (simple URLs, but skips rows when inserts happen mid-scroll and slows on deep pages) vs. keyset cursor pagination (stable under writes and fast via index, but no random page jumps). Outcome: cursor pagination with a 100-item cap. Trade-off: the UI offers Next/Previous rather than numbered page buttons.",
        ],
      },
      {
        title: "How to solve this in Meldora",
        paragraphs: [
          "Open Decisions in your project and record the question, constraints, alternatives, outcome, and rationale—assigning an owner so future questions go to one person instead of an entire channel. Keep it in Draft until reviewed, then mark it Decided.",
          "Link the decision straight to the pagination task, API spec document, and accessible GitHub PR. When a new engineer asks why there are no page numbers next quarter, they can jump from the task or PR right to the rejected alternative and index constraint. If you already keep Markdown logs in Git, import up to 25 records at a time as drafts.",
        ],
      },
    ],
    related: [
      { href: "/templates/decision-log", label: "Copy the engineering decision log template" },
      { href: "/guides/architecture-decision-record-template", label: "Use the full ADR template" },
      { href: "/features/decision-log", label: "See Meldora’s decision log features" },
    ],
  },
  {
    slug: "project-context-for-new-teammates",
    type: "blog",
    title: "Why New Engineers Take Weeks to Ramp Up (And How to Fix Handovers)",
    description: "Tribal knowledge slows onboarding and breaks handovers. Learn how to replace stale onboarding docs with live links to active tasks, specs, and decisions.",
    publishedAt: "2026-12-12",
    updatedAt: "2026-12-28",
    sections: [
      {
        title: "The problem: onboarding docs go stale before the next hire starts",
        paragraphs: [
          "A new engineer joins, reads a 10-page 'Welcome to the backend' doc, opens their first ticket, and immediately discovers half the instructions contradict the current codebase. To get unblocked, they have to interrupt senior teammates for the real story behind every quirky design choice.",
          "The handover fails because it copies static summaries instead of linking directly to maintained source records.",
        ],
      },
      {
        title: "Why lists of links alone aren’t enough",
        paragraphs: [
          "Handing someone 25 bookmarks to wikis, tickets, and old PRs shifts the puzzle onto the newcomer. They still cannot tell which decision is current, which spec was abandoned, or who owns each area today.",
          "Effective onboarding answers three specific questions in order: what is active right now, why does the current system look the way it does, and which records are historical?",
        ],
      },
      {
        title: "The solution: a living handover map built on three anchors",
        paragraphs: [
          "Keep the handover page short—one overview document per project. Link out to three live anchors: (1) current architecture and policy decisions (clearly separating Decided from Superseded), (2) active milestone tasks with their owning teammates, and (3) one worked example tracing a recent change end to end.",
          "Example — workspace invitation expiry: instead of summarizing auth rules in prose inside an onboarding guide, link the newcomer to the active security spec, the decision choosing single-use 7-day invitation tokens matched to verified primary email, and the PR implementing token revocation. They learn the exact invariant and why expired links fail.",
        ],
      },
      {
        title: "How to solve this in Meldora",
        paragraphs: [
          "Create one pinned written document called 'Start here' in your project and link to current decisions and tasks rather than duplicating them. Invite the new teammate with the right project role (Member or Viewer), and remind them to connect their own GitHub account separately if they need to inspect linked private pull requests.",
          "Have them open the context timeline filtered to Decisions and Links to trace the last few weeks of real changes. Because superseded decisions stay locked and point to their replacements, newcomers immediately tell historical reasoning apart from today’s rules. Note that the timeline shows live accessible records—it omits deleted items and chat messages.",
        ],
      },
    ],
    related: [
      { href: "/features/context-timeline", label: "Explore the context timeline" },
      { href: "/guides/organize-project-documents", label: "Organize project documents and runbooks" },
      { href: "/guides/invitations-roles-notifications", label: "Manage workspace roles and invites" },
    ],
  },
  {
    slug: "technical-decisions-to-implementation",
    type: "blog",
    title: "Why Design Docs Drift Away from Shipped Pull Requests",
    description: "Fix the gap between architecture planning and code review by tying each technical decision directly to implementation tasks, specs, and GitHub PRs.",
    publishedAt: "2026-12-12",
    updatedAt: "2026-12-28",
    sections: [
      {
        title: "The problem: the spec says one thing, the merged PR does another",
        paragraphs: [
          "During planning, everyone agrees on a design document. Halfway through implementation, an edge case forces a pragmatic shortcut. The engineer adapts in the pull request, reviewers approve after reading the diff, and nobody updates the design doc.",
          "Six months later, a teammate trusts the original doc—and ships a bug or breaks a security assumption because the real contract only existed inside a closed PR comment.",
        ],
      },
      {
        title: "Why PR descriptions alone can’t carry the whole design",
        paragraphs: [
          "Pull request descriptions are great for explaining what changed in this diff and how it was tested. They are a poor home for long-lived system decisions, cross-repo constraints, or multi-PR rollouts—especially when someone searches by problem rather than commit history.",
          "The missing piece is a two-way habit: keep the decision brief and updated when scope shifts, and keep every implementation task and PR linked to it.",
        ],
      },
      {
        title: "The solution: checkpoint decisions during code review",
        paragraphs: [
          "Add one lightweight rule to your PR checklist: if implementation deviated from the agreed choice, update the decision or record a superseding entry before merging. Treat the link between decision, task, and PR as part of definition of done.",
          "Example — workspace role isolation: the team plans to enforce project-level permissions only in API middleware. During review, an edge case shows background reads could bypass a route check. The team adjusts course to pass explicit user/project scope directly into database query helpers, records that constraint on the decision, and links the PR and follow-up test task.",
        ],
      },
      {
        title: "How to solve this in Meldora",
        paragraphs: [
          "Draft the decision with its constraints and alternatives, attach the technical spec document, and link every implementation task directly to the decision. Once a workspace admin connects the GitHub repository, link the pull request from Meldora’s GitHub view so reviewers can jump straight from PR to task to reasoning.",
          "Because Meldora’s GitHub integration is read-only for repository data, linking stores a reference inside Meldora and never modifies the PR description on GitHub—so keep a short context snippet in the PR body too. When a linked PR merges, Meldora prompts you to review the task status instead of silently flipping it.",
        ],
      },
    ],
    related: [
      { href: "/guides/link-decisions-to-pull-requests", label: "Get the copyable PR context snippet" },
      { href: "/features/tasks", label: "Explore tasks in Meldora" },
      { href: "/integrations/github", label: "See how GitHub access works" },
    ],
  },
  {
    slug: "stop-losing-decisions-in-chat",
    type: "blog",
    title: "Engineering Decisions Get Buried in Chat—Here’s a 5-Minute Fix",
    description: "Stop important technical choices from disappearing into scrollback. Use a simple promote-to-record habit to keep team agreements searchable and linked to work.",
    publishedAt: "2026-12-28",
    sections: [
      {
        title: "The problem: the real answer is always in a three-month-old thread",
        paragraphs: [
          "Fast engineering teams solve blockers in chat all day. Someone asks a sharp question, four engineers debate trade-offs, and a quick thumbs-up settles the plan. By Friday, fifty newer messages bury that agreement.",
          "When the next teammate asks the same question—or wonders why a workaround exists—you either lose an hour searching vague keywords or quietly repeat the exact same discussion.",
        ],
      },
      {
        title: "Why pinning messages and bookmarking links fall short",
        paragraphs: [
          "Pinned messages turn into a junk drawer of announcements, memes, and outdated decisions. Worse, a chat thread mixes exploration, jokes, dead ends, and final conclusions—forcing readers to parse 30 replies just to learn what won.",
          "Chat is built for reaching alignment, not storing long-lived team memory.",
        ],
      },
      {
        title: "The solution: a 5-minute 'promote the outcome' habit",
        paragraphs: [
          "Agree on one simple trigger: whenever a chat discussion affects architecture, data models, release policy, or API contracts, the person who asked the question spends five minutes promoting just four fields—Question, Options rejected, Chosen outcome, and Owner—into a permanent decision record.",
          "Example — release gating in CI: after a flaky browser test stalls two Friday deploys, engineers agree in chat to split fast unit/typecheck/lint gates from a non-blocking nightly e2e smoke run while fixing the flake. Instead of leaving that rule in scrollback, they record the temporary policy, assign an owner, and set a two-week review date to re-enable blocking once stability improves.",
        ],
      },
      {
        title: "How to solve this in Meldora",
        paragraphs: [
          "Use public project chat channels to hash out open questions and attach the live task or spec using the work picker—never copy-pasted text that goes stale. As soon as alignment happens, create a Decision record with the distilled outcome and post its link back as the closing reply in chat.",
          "Because Meldora keeps chat messages out of the context timeline, promoting the final choice makes it show up alongside tasks, specs, and linked pull requests—while the timeline stays focused and scannable.",
        ],
      },
    ],
    related: [
      { href: "/guides/chat-and-share-documents", label: "Use Meldora chat and link documents" },
      { href: "/features/decision-log", label: "Explore the decision log" },
      { href: "/blog/how-to-write-engineering-decision-log", label: "Stop re-debating settled decisions" },
    ],
  },
  {
    slug: "track-outdated-decisions-before-they-bite",
    type: "blog",
    title: "How to Catch Outdated Architecture Decisions Before They Mislead Your Team",
    description: "Old ADRs become a liability when nobody knows if they still apply. Add review dates, revision diffs, and explicit supersession links to keep records trustworthy.",
    publishedAt: "2026-12-28",
    sections: [
      {
        title: "The problem: stale ADRs are worse than no ADRs",
        paragraphs: [
          "Teams often write great architecture decision records for a year—then stop checking them. Traffic grows 10x, dependencies change, or a security requirement arrives, yet ADR-002 still proudly reads 'Accepted.'",
          "When developers cannot tell which decisions are still valid, they stop trusting the entire log and go back to ignoring documentation.",
        ],
      },
      {
        title: "Why editing old decisions in place destroys context",
        paragraphs: [
          "Quietly rewriting an old decision doc to match today’s code makes the record neat, but wipes out why earlier subsystems or compatibility layers still exist. New engineers lose the transition story and risk removing migration safeguards prematurely.",
          "Trustworthy logs separate two things: flagging when assumptions need a fresh look, and replacing an outdated choice explicitly without erasing history.",
        ],
      },
      {
        title: "The solution: time-boxed review dates and explicit supersession",
        paragraphs: [
          "Whenever a choice rests on temporary assumptions—team size, traffic estimate, vendor pricing, or a migration phase—attach a concrete review date (30, 90, or 180 days). When that date arrives, spend ten minutes confirming either 'still holds' or 'time to replace.'",
          "Example — deprecating legacy webhook payloads: a team ships webhook v2 JSON payloads while keeping v1 active for existing integrations with a 90-day sunset review date. At review, they confirm zero traffic remains on v1, write a new Decided record authorizing v1 removal, and mark the compatibility decision Superseded with a direct link to the removal record.",
        ],
      },
      {
        title: "How to solve this in Meldora",
        paragraphs: [
          "Set an optional Review date on any decision in Meldora and assign an Owner. Starting seven days before the review date, the decision shows up in My reviews and sends an owner reminder (plus email when email delivery is enabled). If the choice still holds, click Mark reviewed to clear the prompt.",
          "If the team pivots, compare past changes inside Revision History, publish the replacement record as Decided, and mark the older decision Superseded pointing to the replacement. Earlier records lock automatically as read-only history so nobody accidentally edits them.",
        ],
      },
    ],
    related: [
      { href: "/guides/using-the-decision-log", label: "Learn how supersession works in Meldora" },
      { href: "/guides/architecture-decision-record-template", label: "Copy the ADR template with supersession" },
      { href: "/templates/decision-log", label: "Download the decision log template" },
    ],
  },
];

export function resourceUrl(resource: Resource): string {
  return `/${resource.type === "guide" ? "guides" : "blog"}/${resource.slug}`;
}

export function formatResourceDate(date: string): string {
  return new Intl.DateTimeFormat("en", { dateStyle: "long", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
}
