export function returnPath(value: unknown): string {
  if (typeof value !== "string" || !/^\/(?!\/)/.test(value) || /[\\\s]/.test(value)) return "/";
  const url = new URL(value, "https://local.invalid");
  if (url.pathname.startsWith("//") || url.pathname.startsWith("/auth/")) return "/";
  return url.pathname + url.search;
}
