/** DOI resolver links only. Never rewrite arbitrary publisher paths or interpret text as a URL. */
export function normalizedDoiUrl(input: string): string {
  try {
    const url = new URL(input);
    if (!/^https?:$/.test(url.protocol) || !/^(?:dx\.)?doi\.org$/i.test(url.hostname) || url.username || url.password) return input;
    let path = url.pathname.replace(/^\//, "");
    for (let i = 0; i < 4; i++) {
      try { path = decodeURIComponent(path); } catch { return input; }
      path = path.replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, "");
    }
    if (!/^10\.\d{4,9}\/\S+$/i.test(path)) return input;
    return `https://doi.org/${path.split("/").map(encodeURIComponent).join("/")}`;
  } catch { return input; }
}

export function doiIdentity(input: string): string | null {
  const normalized = normalizedDoiUrl(input);
  try {
    const u = new URL(normalized);
    if (u.hostname !== "doi.org") return null;
    const path = decodeURIComponent(u.pathname.slice(1)).toLowerCase();
    return /^10\.\d{4,9}\/\S+$/.test(path) ? `doi:${path}` : null;
  } catch { return null; }
}
