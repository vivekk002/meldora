/* eslint-disable @typescript-eslint/no-require-imports */
const { loadEnvConfig, updateInitialEnv } = require("@next/env");

function selectEnvironment(values, inherited = {}) {
  const mode = values.APP_ENV || (values.NODE_ENV === "production" ? "production" : "development");
  if (mode !== "development" && mode !== "production") {
    throw new Error('APP_ENV must be "development" or "production"');
  }
  const prefix = mode === "production" ? "PROD_" : "DEV_";
  const selected = { ...values };
  for (const [key, value] of Object.entries(values)) {
    if (!key.startsWith(prefix)) continue;
    const target = key.slice(prefix.length);
    if (!target || target === "APP_ENV" || target === "NODE_ENV") continue;
    // Deployment-provided canonical variables always win over .env settings.
    if (Object.prototype.hasOwnProperty.call(inherited, target)) continue;
    selected[target] = value;
  }
  return { mode, values: selected };
}

function loadApplicationEnvironment({ dev = false } = {}) {
  const inherited = { ...process.env };
  loadEnvConfig(process.cwd(), dev);
  const result = selectEnvironment(process.env, inherited);
  Object.assign(process.env, result.values);
  // Next can reset process.env to its initial snapshot when reloading .env.
  // Include the selected aliases in that snapshot so they survive a reload.
  const prefix = result.mode === "production" ? "PROD_" : "DEV_";
  const aliases = {};
  for (const key of Object.keys(result.values)) {
    if (!key.startsWith(prefix)) continue;
    const target = key.slice(prefix.length);
    if (!target || target === "APP_ENV" || target === "NODE_ENV") continue;
    if (result.values[target] !== undefined) aliases[target] = result.values[target];
  }
  updateInitialEnv(aliases);
  return result.mode;
}

module.exports = { selectEnvironment, loadApplicationEnvironment };
