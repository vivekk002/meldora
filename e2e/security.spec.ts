import { test, expect, BrowserContext } from "@playwright/test";

async function apiLogin(
  ctx: BrowserContext,
  email: string,
  password: string,
) {
  const csrfRes = await ctx.request.get("/api/v1/auth/csrf");
  const { csrfToken } = await csrfRes.json();
  const res = await ctx.request.post("/api/v1/auth/callback/credentials", {
    form: { csrfToken, email, password },
  });
  if (res.url().includes("error=CredentialsSignin")) {
    throw new Error(`Login failed for ${email}`);
  }
}

test("prevents unauthorized access to resources outside the user's workspace (IDOR/BOLA)", async ({
  browser,
}) => {
  const alice = await browser.newContext();
  const intruder = await browser.newContext();

  try {
    await apiLogin(alice, "alice@collabspace.com", "password123");

    // Alice (engineering member) creates resources in her workspace
    const ws = await (await alice.request.get("/api/v1/workspace")).json();
    const workspaceId = ws.workspace.id;

    const docRes = await alice.request.post("/api/v1/documents", {
      data: { title: "Alice Private Doc", workspaceId },
    });
    expect(docRes.status()).toBe(201);
    const doc = await docRes.json();

    const taskRes = await alice.request.post("/api/v1/tasks", {
      data: { title: "Alice Private Task" },
    });
    expect(taskRes.status()).toBe(201);
    const task = await taskRes.json();

    const channels = await (await alice.request.get("/api/v1/channels")).json();
    const channelId = channels[0].id;

    // Register + login a user with NO workspace membership
    const email = `intruder_${Date.now()}@test.com`;
    const reg = await intruder.request.post("/api/v1/auth/register", {
      data: { name: "Intruder", email, password: "password123" },
    });
    expect(reg.status()).toBe(201);
    await apiLogin(intruder, email, "password123");

    // Intruder must NOT be able to read/modify/delete the document
    expect(
      (await intruder.request.get(`/api/v1/documents/${doc.id}`)).status(),
    ).toBe(404);
    expect(
      (
        await intruder.request.put(`/api/v1/documents/${doc.id}`, {
          data: { title: "hacked" },
        })
      ).status(),
    ).toBe(404);
    expect(
      (await intruder.request.delete(`/api/v1/documents/${doc.id}`)).status(),
    ).toBe(404);

    // Intruder must NOT be able to read/modify/delete the task
    expect((await intruder.request.get(`/api/v1/tasks/${task.id}`)).status()).toBe(
      404,
    );
    expect(
      (
        await intruder.request.put(`/api/v1/tasks/${task.id}`, {
          data: { title: "hacked" },
        })
      ).status(),
    ).toBe(404);
    expect(
      (await intruder.request.delete(`/api/v1/tasks/${task.id}`)).status(),
    ).toBe(404);

    // Intruder must NOT be able to read or post messages in the channel
    expect(
      (await intruder.request.get(`/api/v1/channels/${channelId}/messages`))
        .status(),
    ).toBe(404);
    expect(
      (
        await intruder.request.post(`/api/v1/channels/${channelId}/messages`, {
          data: { content: "hi" },
        })
      ).status(),
    ).toBe(404);

    // Sanity: the owner still can access her own document
    expect((await alice.request.get(`/api/v1/documents/${doc.id}`)).status()).toBe(
      200,
    );

    // Cleanup
    await alice.request.delete(`/api/v1/documents/${doc.id}`);
    await alice.request.delete(`/api/v1/tasks/${task.id}`);
  } finally {
    await alice.close();
    await intruder.close();
  }
});
