export type FaqItem = { question: string; answer: string };

export const faqGroups: { id: string; title: string; items: FaqItem[] }[] = [
  { id: "getting-started", title: "Getting started", items: [
    { question: "What is Meldora?", answer: "Meldora is a shared workspace for software teams to connect tasks, documents, decisions, conversations and accessible GitHub work." },
    { question: "How do I get started with my team?", answer: "Create a workspace and invite teammates with an optional project role. Meldora emails the invitation when delivery is configured. You can also copy the link or open your email app. Link related records so your team can follow the context." },
    { question: "Do I need GitHub to use Meldora?", answer: "No. You can use workspace features such as tasks, documents, decisions and chat without connecting GitHub." },
  ] },
  { id: "tasks", title: "Tasks", items: [
    { question: "What can I add to a task?", answer: "Assign project members and add a title, description, status, priority and optional due date. Open linked documents, decisions and accessible pull requests from the task. To connect a decision or pull request, select the task in Decisions or GitHub." },
    { question: "Does a linked pull request update a task automatically?", answer: "A merged pull request can suggest marking a task complete. Review the change and save it to update the task." },
  ] },
  { id: "documents", title: "Documents", items: [
    { question: "Can I upload a file as well as write a document?", answer: "Yes. You can create a written workspace document or upload a file for members to download. The upload limit is 10 MiB per file." },
    { question: "Can multiple people edit a document at the same time?", answer: "Teammates with document write access can discuss a document in comments. The author and workspace admins with write access can edit a written document. Meldora warns when a newer version has been saved. Live co-editing is unavailable." },
  ] },
  { id: "decisions", title: "Decision log", items: [
    { question: "What should I record in a decision?", answer: "Capture the question, context, alternatives, outcome and rationale. You can also add an owner and participants and link related tasks or documents." },
    { question: "Can I bring in an existing decision?", answer: "Import up to 25 Markdown decision records at a time or reopen a project log. Preview it and create a draft, then assign people and links. Download an individual record or the project log as Markdown." },
    { question: "How can I revisit a decision?", answer: "Search by question, alternatives or rationale. Compare revisions in History. Owners see reminders starting seven days before a review. When email is enabled, Meldora also sends an upcoming reminder and a second one when the review is due." },
    { question: "What happens when a decision changes?", answer: "Create a new decided record and mark the earlier decision as superseded with the replacement. The earlier record remains available for context." },
  ] },
  { id: "timeline", title: "Context timeline", items: [
    { question: "What appears in the context timeline?", answer: "Filter project history by dates and activity type, then page through task and document changes, decision revisions and accessible GitHub links." },
    { question: "Is the timeline a complete audit log?", answer: "No. It shows activity for work you can still open. It omits deleted items, removed links and chat messages." },
  ] },
  { id: "github", title: "GitHub", items: [
    { question: "How do I connect a GitHub repository?", answer: "Install and configure the GitHub App for the repositories you want to use. A workspace admin can then connect an accessible repository, and each team member authorizes GitHub to view the repository details they can access." },
    { question: "Does Meldora sync GitHub issues or Projects?", answer: "No. GitHub issues do not automatically become Meldora tasks, and GitHub Projects are not synchronized. Link an issue by URL in task details. Review a suggested task status when GitHub marks the issue completed or a linked pull request is recorded as merged." },
    { question: "Who can see a connected private repository?", answer: "Viewers need both workspace access and current GitHub access to the repository. Organization approval may also be required for the GitHub App." },
  ] },
];

export function faqItems(id: string): FaqItem[] {
  return faqGroups.find((group) => group.id === id)?.items ?? [];
}
