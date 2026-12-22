/** Only use the numeric identifier from a URL for the currently connected repository. */
export function pullNumber(input: string, repository: string) {
  const value = input.trim();
  const match = /^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/pull\/(\d+)\/?(?:[?#].*)?$/i.exec(value);
  if (match && match[1].toLowerCase() !== repository.toLowerCase()) return null;
  const number = Number(match?.[2] ?? /^#?(\d+)$/.exec(value)?.[1]);
  return Number.isSafeInteger(number) && number > 0 && number <= 2147483647 ? number : null;
}
