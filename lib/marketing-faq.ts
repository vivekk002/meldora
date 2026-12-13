export type FaqItem = { question: string; answer: string };

export const faqGroups: { id: string; title: string; items: FaqItem[] }[] = [
  { id: "getting-started", title: "Getting started", items: [
    { question: "What is Meldora?", answer: "Meldora is a shared workspace for software teams to connect tasks, documents, decisions, conversations and accessible GitHub work." },
    { question: "How do I get started with my team?", answer: "Create a workspace, invite your teammates, and start with a task, a document or a decision. Link related records so your team can follow the context." },
    { question: "Do I need GitHub to use Meldora?", answer: "No. You can use workspace features such as tasks, documents, decisions and chat without connecting GitHub." },
  ] },
  { id: "tasks", title: "Tasks", items: [
    { question: "What can I add to a task?", answer: "Tasks can include a description, status, priority, due date and assignees. You can link related documents, decisions and accessible GitHub pull requests." },
    { question: "Does a linked pull request update a task automatically?", answer: "No. Task status is maintained in Meldora; linking a pull request does not automatically change it." },
  ] },
  { id: "documents", title: "Documents", items: [
    { question: "Can I upload a file as well as write a document?", answer: "Yes. You can create a written workspace document or upload a file for members to download. The upload limit is 10 MiB per file." },
    { question: "Can multiple people edit a document at the same time?", answer: "Live collaborative editing is not currently available. The author and workspace admins with write access can edit a written document; Meldora warns when a newer version has been saved." },
  ] },
  { id: "decisions", title: "Decision log", items: [
    { question: "What should I record in a decision?", answer: "Capture the question, context, alternatives, outcome and rationale. You can also add an owner and participants and link related tasks or documents." },
    { question: "What happens when a decision changes?", answer: "Create a new decided record and mark the earlier decision as superseded with the replacement. The earlier record remains available for context." },
  ] },
  { id: "timeline", title: "Context timeline", items: [
    { question: "What appears in the context timeline?", answer: "The timeline shows up to 50 recent recorded events, including selected task and document activity, decision revisions and accessible pull request links." },
    { question: "Is the timeline a complete audit log?", answer: "No. It is a view of selected recent activity, not a complete history. It does not include every chat message, deployment or GitHub event." },
  ] },
  { id: "github", title: "GitHub", items: [
    { question: "How do I connect a GitHub repository?", answer: "Install and configure the GitHub App for the repositories you want to use. A workspace admin can then connect an accessible repository, and each team member authorizes GitHub to view the repository details they can access." },
    { question: "Does Meldora sync GitHub issues or Projects?", answer: "No. GitHub issues do not automatically become Meldora tasks, and GitHub Projects are not synchronized. You can view accessible repository details and link pull requests to tasks or decisions." },
    { question: "Who can see a connected private repository?", answer: "Viewers need both workspace access and current GitHub access to the repository. Organization approval may also be required for the GitHub App." },
  ] },
];

export function faqItems(id: string): FaqItem[] {
  return faqGroups.find((group) => group.id === id)?.items ?? [];
}
