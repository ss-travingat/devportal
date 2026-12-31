const HERE = "http://here.invalid";

/**
 * The page to open after signing in, from ?next=. Only an address on this site: anything else gives "/".
 * It reads the address as a browser does, because "/\other.site" and "/<tab>/other.site" also lead away.
 */
export function safeNext(value: string | null | undefined): string {
  if (!value?.startsWith("/")) return "/";
  try {
    const { origin, pathname, search, hash } = new URL(value, HERE);
    // "/.//other.site" stays here when it is read once, and leads away when its result is read again.
    return origin === HERE && !pathname.startsWith("//") ? pathname + search + hash : "/";
  } catch {
    return "/";
  }
}
