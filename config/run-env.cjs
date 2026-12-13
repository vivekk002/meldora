/* eslint-disable @typescript-eslint/no-require-imports */
const { spawnSync } = require("node:child_process");
const { loadApplicationEnvironment } = require("./environment.cjs");

const [tool, ...args] = process.argv.slice(2);
if (!tool || !["prisma", "next"].includes(tool)) throw new Error("Expected prisma or next command");
if (tool === "next" && args[0] === "build" && !process.env.NODE_ENV) process.env.NODE_ENV = "production";
loadApplicationEnvironment({ dev: process.env.NODE_ENV !== "production" });
const entry = tool === "prisma" ? require.resolve("prisma/build/index.js") : require.resolve("next/dist/bin/next");
const result = spawnSync(process.execPath, [entry, ...args], { stdio: "inherit", env: process.env });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
