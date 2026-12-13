import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const state = vi.hoisted(() => ({ userId: "isolation-admin", projectId: "", workspaceId: "isolation-workspace" }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ auth: async () => ({ user: { id: state.userId } }) }));
vi.mock("@clerk/nextjs/server", () => ({ currentUser: async () => null }));
vi.mock("@/lib/active-workspace", () => ({ ACTIVE_WORKSPACE_COOKIE: "meldora-workspace", getActiveWorkspace: async () => ({ workspaceId: state.workspaceId, role: "MEMBER" }) }));
vi.mock("@/lib/active-project", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/active-project")>();
  return { ...actual, getActiveProject: async () => ({ id: state.projectId, name: "Selected" }) };
});
import { prisma } from "@/lib/prisma";
import { createManagedProject, removeProjectMember, saveProjectRole, changeProjectMemberRole } from "@/lib/project-service";
import { GET as getTask, PUT as updateTask } from "@/app/api/v1/(routes)/tasks/[id]/route";
import { GET as getDocument } from "@/app/api/v1/documents/[id]/route";
import { GET as getAttachment } from "@/app/api/v1/documents/[id]/attachment/route";
import { GET as getDecision } from "@/app/api/v1/(routes)/decisions/[id]/route";
import { POST as selectProject } from "@/app/api/v1/projects/active/route";
import { GET as getNotifications } from "@/app/api/v1/notifications/route";
import { GET as getChannels, POST as createChannel } from "@/app/api/v1/channels/route";
import { GET as getMessages, POST as sendMessage } from "@/app/api/v1/channels/[id]/messages/route";
import { GET as getChannelDocuments } from "@/app/api/v1/channels/[id]/documents/route";
import { GET as getTyping } from "@/app/api/v1/channels/[id]/typing/route";
import { createDefaultProject } from "@/lib/default-project";
import { POST as createWorkspace } from "@/app/api/v1/(routes)/workspace/route";
import { channelScope } from "@/lib/channel-authorization";

const enabled = process.env.PROJECT_INTEGRATION_TEST === "1";
const database = enabled ? new URL(process.env.DATABASE_URL!) : null;
if (enabled && (!database || !["localhost", "127.0.0.1", "[::1]"].includes(database.hostname) || !/^\/meldora_migration_test_[a-f0-9]{12}$/.test(database.pathname))) throw new Error("Isolation tests require a disposable local test database");
const params = (id: string) => ({ params: Promise.resolve({ id }) });

describe.skipIf(!enabled)("project isolation through real routes", () => {
  let projectA = "";
  let projectB = "";
  beforeAll(async () => {
    await prisma.user.createMany({ data: [
      { id: "isolation-admin", email: "isolation-admin@example.test" },
      { id: "isolation-member", email: "isolation-member@example.test" },
      { id: "isolation-outsider", email: "isolation-outsider@example.test" },
    ] });
    await prisma.workspace.create({ data: { id: state.workspaceId, name: "Isolation", members: { create: [{ userId: "isolation-admin", role: "ADMIN" }, { userId: "isolation-member", role: "MEMBER" }, { userId: "isolation-outsider", role: "MEMBER" }] } } });
    projectA = (await createManagedProject("isolation-admin", state.workspaceId, { name: "A", memberIds: ["isolation-member"] })).id;
    projectB = (await createManagedProject("isolation-admin", state.workspaceId, { name: "B", memberIds: [] })).id;
    expect(await prisma.channel.count({ where: { projectId: projectA, workspaceId: state.workspaceId, isDefault: true } })).toBe(1);
    await prisma.task.createMany({ data: [
      { id: "iso-task-a", title: "Allowed task", workspaceId: state.workspaceId, projectId: projectA, creatorId: "isolation-admin" },
      { id: "iso-task-b", title: "Secret task", workspaceId: state.workspaceId, projectId: projectB, creatorId: "isolation-admin" },
    ] });
    await prisma.document.create({ data: { id: "iso-doc-b", title: "Secret document", content: "secret", workspaceId: state.workspaceId, projectId: projectB, authorId: "isolation-admin", attachment: { create: { fileName: "private.txt", mimeType: "text/plain", size: 1, data: Buffer.from("x") } } } });
    await prisma.document.create({ data: { id: "iso-doc-a", title: "Allowed document", content: "content", workspaceId: state.workspaceId, projectId: projectA, authorId: "isolation-admin" } });
    await prisma.channel.createMany({ data: [
      { id: "iso-channel-workspace", name: "workspace", workspaceId: state.workspaceId },
      { id: "iso-channel-a", name: "project-a", workspaceId: state.workspaceId, projectId: projectA },
      { id: "iso-channel-b", name: "secret-channel", workspaceId: state.workspaceId, projectId: projectB },
    ] });
    await prisma.decision.create({ data: { id: "iso-decision-b", title: "Secret decision", workspaceId: state.workspaceId, projectId: projectB, creatorId: "isolation-admin" } });
    await prisma.decision.create({ data: { id: "iso-decision-a", title: "Allowed decision", workspaceId: state.workspaceId, projectId: projectA, creatorId: "isolation-admin" } });
    await prisma.appNotification.createMany({ data: [
      { id: "iso-notice-a", workspaceId: state.workspaceId, recipientId: "isolation-member", actorId: "isolation-admin", type: "TASK_STATUS", taskId: "iso-task-a" },
      { id: "iso-notice-b", workspaceId: state.workspaceId, recipientId: "isolation-member", actorId: "isolation-admin", type: "TASK_STATUS", taskId: "iso-task-b" },
    ] });
  });

  it("isolates project conversations and permits only same-project document links", async () => {
    state.userId = "isolation-member";
    const listed = JSON.stringify(await (await getChannels()).json());
    expect(listed).toContain("project-a");
    expect(listed).toContain("workspace");
    expect(listed).not.toContain("secret-channel");
    expect((await getMessages(new NextRequest("http://localhost"), params("iso-channel-b"))).status).toBe(404);
    expect((await getTyping(new Request("http://localhost"), params("iso-channel-b"))).status).toBe(404);
    const send = (channelId: string, documentId: string) => sendMessage(new NextRequest("http://localhost", { method: "POST", body: JSON.stringify({ content: "Document", documentId }) }), params(channelId));
    expect((await send("iso-channel-workspace", "iso-doc-a")).status).toBe(404);
    expect((await send("iso-channel-a", "iso-doc-b")).status).toBe(404);
    expect((await send("iso-channel-a", "iso-doc-a")).status).toBe(201);
    expect(JSON.stringify(await (await getMessages(new NextRequest("http://localhost"), params("iso-channel-a"))).json())).toContain("Allowed document");
    expect(JSON.stringify(await (await getChannelDocuments(new NextRequest("http://localhost"), params("iso-channel-a"))).json())).not.toContain("Secret document");
    expect((await createChannel(new NextRequest("http://localhost", { method: "POST", body: JSON.stringify({ name: "No access", projectId: projectB }) }))).status).toBe(404);
    expect(await prisma.appNotification.count({ where: { channelId: "iso-channel-a", recipientId: "isolation-outsider" } })).toBe(0);
    state.userId = "isolation-admin";
    expect((await send("iso-channel-a", "iso-doc-a")).status).toBe(201);
    state.userId = "isolation-member";
    expect(JSON.stringify(await (await getNotifications()).json())).toContain("project-a");
    state.userId = "isolation-outsider";
    expect((await getMessages(new NextRequest("http://localhost"), params("iso-channel-a"))).status).toBe(404);
    state.userId = "isolation-member";
  });

  it("shares tasks and decisions only in their project and hides them without work permission", async () => {
    state.userId = "isolation-member"; state.projectId = projectA;
    const share = (channel: string, body: object) => sendMessage(new NextRequest("http://localhost", { method: "POST", body: JSON.stringify({ content: "", ...body }) }), params(channel));
    expect((await share("iso-channel-a", { taskId: "iso-task-b" })).status).toBe(404);
    expect((await share("iso-channel-a", { decisionId: "iso-decision-b" })).status).toBe(404);
    expect((await share("iso-channel-workspace", { taskId: "iso-task-a" })).status).toBe(404);
    expect((await share("iso-channel-a", { taskId: "iso-task-a", decisionId: "iso-decision-a" })).status).toBe(400);
    expect((await share("iso-channel-a", { taskId: "iso-task-a" })).status).toBe(201);
    expect((await share("iso-channel-a", { decisionId: "iso-decision-a" })).status).toBe(201);
    const messages = JSON.stringify(await (await getMessages(new NextRequest("http://localhost"), params("iso-channel-a"))).json());
    expect(messages).toContain("Allowed task");
    expect(messages).toContain("Allowed decision");
    for (const kind of ["task", "decision"]) {
      const items = JSON.stringify(await (await getChannelDocuments(new NextRequest(`http://localhost?kind=${kind}`), params("iso-channel-a"))).json());
      expect(items).toContain(kind === "task" ? "Allowed task" : "Allowed decision");
      expect(items).not.toContain("Secret");
    }
    const chatOnly = await saveProjectRole("isolation-admin", state.workspaceId, projectA, { name: "Chat only", permissions: ["view_chat", "send_messages"] });
    await changeProjectMemberRole("isolation-admin", state.workspaceId, projectA, "isolation-member", chatOnly.id);
    const chatOnlyNotifications = await (await getNotifications()).json();
    expect(chatOnlyNotifications.items.find((item: { type: string }) => item.type === "CHAT_MESSAGE")?.projectId).toBe(projectA);
    expect((await selectProject(new Request("http://localhost", { method: "POST", body: JSON.stringify({ projectId: projectA, permission: "view_chat" }) }))).status).toBe(200);
    expect((await selectProject(new Request("http://localhost", { method: "POST", body: JSON.stringify({ projectId: projectA }) }))).status).toBe(404);
    const hidden = JSON.stringify(await (await getMessages(new NextRequest("http://localhost"), params("iso-channel-a"))).json());
    expect(hidden).not.toContain("Allowed task");
    expect(hidden).not.toContain("Allowed decision");
    expect(JSON.stringify(await (await getChannelDocuments(new NextRequest("http://localhost?kind=task"), params("iso-channel-a"))).json())).not.toContain("Allowed task");
    expect((await getTask(new NextRequest("http://localhost"), params("iso-task-a"))).status).toBe(404);
    expect((await getDecision(new Request("http://localhost"), params("iso-decision-a"))).status).toBe(404);
    expect((await share("iso-channel-a", { taskId: "iso-task-a" })).status).toBe(403);
    const memberRole = await prisma.projectRole.findFirstOrThrow({ where: { projectId: projectA, name: "Member" } });
    await changeProjectMemberRole("isolation-admin", state.workspaceId, projectA, "isolation-member", memberRole.id);
  });
  afterAll(async () => { await prisma.$disconnect(); });

  it("creates an open general channel for a new workspace", async () => {
    await prisma.workspace.create({ data: { id: "isolation-new-workspace", name: "New", members: { create: { userId: "isolation-admin", role: "ADMIN" } } } });
    await prisma.$transaction((tx) => createDefaultProject(tx, "isolation-new-workspace", "isolation-admin"));
    expect(await prisma.channel.count({ where: { workspaceId: "isolation-new-workspace", projectId: null, name: "general" } })).toBe(1);
  });

  it("creates a separate active workspace with admin membership and its defaults", async () => {
    state.userId = "isolation-admin";
    const request = (name: unknown) => new NextRequest("http://localhost", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name }) });
    expect((await createWorkspace(request("   "))).status).toBe(400);
    expect((await createWorkspace(request(42))).status).toBe(400);
    const response = await createWorkspace(request("  A new team  "));
    expect(response.status).toBe(201);
    const workspace = await response.json();
    expect(workspace.name).toBe("A new team");
    expect(response.cookies.get("meldora-workspace")?.value).toBe(workspace.id);
    expect(await prisma.workspaceMember.count({ where: { workspaceId: workspace.id, userId: state.userId, role: "ADMIN" } })).toBe(1);
    expect(await prisma.project.count({ where: { workspaceId: workspace.id, name: "General", isDefault: true } })).toBe(1);
    expect(await prisma.channel.count({ where: { workspaceId: workspace.id, name: "general", projectId: null } })).toBe(1);
    expect(await prisma.workspace.count({ where: { id: state.workspaceId } })).toBe(1);
    state.userId = "isolation-member";
  });

  it("does not reveal another project's task, document, attachment, decision or notification", async () => {
    state.userId = "isolation-member"; state.projectId = projectA;
    expect((await getTask(new NextRequest("http://localhost"), params("iso-task-a"))).status).toBe(200);
    expect((await getTask(new NextRequest("http://localhost"), params("iso-task-b"))).status).toBe(404);
    expect((await getDocument(new NextRequest("http://localhost"), params("iso-doc-b"))).status).toBe(404);
    expect((await getAttachment(new Request("http://localhost"), params("iso-doc-b"))).status).toBe(404);
    expect((await getDecision(new Request("http://localhost"), params("iso-decision-b"))).status).toBe(404);
    const notifications = await (await getNotifications()).json();
    expect(JSON.stringify(notifications)).toContain("Allowed task");
    expect(JSON.stringify(notifications)).not.toContain("Secret task");
    expect(notifications.items.find((item: { id: string }) => item.id === "iso-notice-a")?.projectId).toBe(projectA);
    const chatNotification = notifications.items.find((item: { type: string }) => item.type === "CHAT_MESSAGE");
    expect(chatNotification?.projectId).toBe(projectA);
    expect(chatNotification?.href).toBe(`/dashboard/chat?scope=project&project=${encodeURIComponent(projectA)}&channel=iso-channel-a`);
    const memberCount = await prisma.message.count({ where: { channel: { workspaceId: state.workspaceId, ...channelScope("isolation-member", "view_chat") } } });
    const outsiderCount = await prisma.message.count({ where: { channel: { workspaceId: state.workspaceId, ...channelScope("isolation-outsider", "view_chat") } } });
    expect(memberCount).toBeGreaterThan(0);
    expect(outsiderCount).toBe(0);
  });

  it("denies writes after a role change and reads after removal", async () => {
    const viewer = await saveProjectRole("isolation-admin", state.workspaceId, projectA, { name: "Read only", permissions: ["view_work"] });
    await changeProjectMemberRole("isolation-admin", state.workspaceId, projectA, "isolation-member", viewer.id);
    expect((await getMessages(new NextRequest("http://localhost"), params("iso-channel-a"))).status).toBe(404);
    expect(JSON.stringify(await (await getNotifications()).json())).not.toContain("project-a");
    expect((await selectProject(new Request("http://localhost", { method: "POST", body: JSON.stringify({ projectId: projectA, permission: "view_chat" }) }))).status).toBe(404);
    const request = new NextRequest("http://localhost", { method: "PUT", body: JSON.stringify({ title: "Unauthorized change" }) });
    expect((await updateTask(request, params("iso-task-a"))).status).toBe(404);
    await removeProjectMember("isolation-admin", state.workspaceId, projectA, "isolation-member");
    expect((await getTask(new NextRequest("http://localhost"), params("iso-task-a"))).status).toBe(404);
    expect(JSON.stringify(await (await getNotifications()).json())).not.toContain("Allowed task");
  });
});
