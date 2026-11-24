type LogLevel = "info" | "warn" | "error";

function serialize(value: unknown): unknown {
  if (value instanceof Error) {
    return { name: value.name, message: value.message, stack: value.stack };
  }
  return value;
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
    entry[key] = serialize(value);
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
