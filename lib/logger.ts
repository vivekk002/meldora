type LogLevel = "info" | "warn" | "error";

function errorSummary(value: unknown) {
  if (!(value instanceof Error)) return { name: "UnknownError" };
  const name = /^[A-Za-z][A-Za-z0-9]{0,63}$/.test(value.name) ? value.name : "Error";
  const code = "code" in value && typeof value.code === "string" && /^(?:P\d{4}|E[A-Z0-9_]{2,31})$/.test(value.code)
    ? value.code
    : undefined;
  return { name, ...(code ? { code } : {}) };
}

function write(
  level: LogLevel,
  message: string,
  context: Record<string, unknown> = {},
) {
  const entry: Record<string, unknown> = {
    level,
    time: new Date().toISOString(),
    message,
  };
  for (const [key, value] of Object.entries(context)) {
    entry[key] = value instanceof Error || key === "error" ? errorSummary(value) : value;
  }
  const line = JSON.stringify(entry);
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

export const logger = {
  info: (message: string, context?: Record<string, unknown>) =>
    write("info", message, context),
  warn: (message: string, context?: Record<string, unknown>) =>
    write("warn", message, context),
  error: (message: string, context?: Record<string, unknown>) =>
    write("error", message, context),
};
