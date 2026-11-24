import { describe, it, expect } from "vitest";
import { registerSchema } from "./validation";

const valid = {
  name: "Alice",
  email: "alice@example.com",
  password: "password123",
};

describe("registerSchema", () => {
  it("accepts valid input", () => {
    expect(registerSchema.safeParse(valid).success).toBe(true);
  });

  it("accepts the minimum-length name (3 chars)", () => {
    expect(registerSchema.safeParse({ ...valid, name: "abc" }).success).toBe(
      true,
    );
  });

  it("accepts the maximum-length name (20 chars)", () => {
    expect(
      registerSchema.safeParse({ ...valid, name: "a".repeat(20) }).success,
    ).toBe(true);
  });

  it("rejects a name shorter than 3 chars", () => {
    expect(registerSchema.safeParse({ ...valid, name: "ab" }).success).toBe(
      false,
    );
  });

  it("rejects a name longer than 20 chars", () => {
    expect(
      registerSchema.safeParse({ ...valid, name: "a".repeat(21) }).success,
    ).toBe(false);
  });

  it("rejects an invalid email", () => {
    expect(
      registerSchema.safeParse({ ...valid, email: "not-an-email" }).success,
    ).toBe(false);
  });

  it("rejects a password shorter than 8 chars", () => {
    expect(
      registerSchema.safeParse({ ...valid, password: "short" }).success,
    ).toBe(false);
  });

  it("rejects a password longer than 50 chars", () => {
    expect(
      registerSchema.safeParse({ ...valid, password: "a".repeat(51) }).success,
    ).toBe(false);
  });

  it("rejects empty input", () => {
    expect(registerSchema.safeParse({}).success).toBe(false);
  });

  it("rejects missing name", () => {
    expect(
      registerSchema.safeParse({ email: valid.email, password: valid.password })
        .success,
    ).toBe(false);
  });

  it("accepts an omitted role (defaults handled by the route)", () => {
    const result = registerSchema.safeParse(valid);
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.role).toBeUndefined();
  });

  it("accepts role ADMIN", () => {
    expect(registerSchema.safeParse({ ...valid, role: "ADMIN" }).success).toBe(
      true,
    );
  });

  it("accepts role MEMBER", () => {
    expect(registerSchema.safeParse({ ...valid, role: "MEMBER" }).success).toBe(
      true,
    );
  });

  it("rejects role VIEWER", () => {
    expect(registerSchema.safeParse({ ...valid, role: "VIEWER" }).success).toBe(
      false,
    );
  });

  it("rejects an arbitrary role", () => {
    expect(registerSchema.safeParse({ ...valid, role: "owner" }).success).toBe(
      false,
    );
  });
});
