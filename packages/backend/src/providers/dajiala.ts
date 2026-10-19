// Dajiala (极致了) WeChat official-account data. Paid per request (post_history ¥0.14, article_detail
// ¥0.03); every call goes through receipts and the budget, and the provider's own cost_money is kept
// as the actual cost. Docs: https://s.apifox.cn/410674f9-f451-4b4f-957a-5f54f243bc83
import { credential } from "../config.ts";
import { guardedFetch } from "../lib/http-fetch.ts";
import { paidRequest, ProviderRejectedError, type CallOutcome } from "./receipts.ts";

export interface MpPost {
  position: number;
  url: string;
  title: string;
  post_time: number;
  digest?: string;
  sn?: string;
  cover_url?: string;
  original?: number;
  item_show_type?: number;
}

export interface MpHistory {
  posts: MpPost[];
  nickname: string | null;
  /** The account's original id (gh_…), resolved by the API when it was asked for by nickname. */
  ghid: string | null;
  remainMoney: number | null;
  receiptId: number;
  reused: boolean;
}

export interface MpArticle {
  title: string;
  content: string;
  author: string | null;
  desc: string | null;
  pubtime: string | null;
  receiptId: number;
}

function base(): { url: string; key: string } {
  const key = credential("collectors", "DAJIALA_KEY");
  if (!key) throw new Error("DAJIALA_KEY is not configured");
  return { url: (credential("collectors", "DAJIALA_BASE_URL") ?? "https://www.dajiala.com").replace(/\/$/, ""), key };
}

/** Provider codes: -1 rate limit (retry later); 20001 balance; 101/104/107 account gone; others rejected. */
function outcomeOf(json: { code?: number; msg?: string; cost_money?: number }, label: string): CallOutcome["cost"] {
  const code = Number(json.code ?? 0);
  if (code === -1) throw new ProviderRejectedError(`dajiala ${label}: rate limited`, 429, true);
  if (code !== 0) throw new ProviderRejectedError(`dajiala ${label} code ${code}: ${json.msg ?? ""}`.trim(), code, false);
  return typeof json.cost_money === "number" ? { amount: json.cost_money, currency: "CNY", basis: "actual" } : null;
}

/** Latest posts of one account (first page, newest first): by original id or alias, or by nickname
 * (the API resolves and returns the account's ghid). `window` buckets the receipt identity. */
export async function mpHistory(account: { ghid?: string; nickname?: string }, opts: { subject: string; window: string }): Promise<MpHistory> {
  const { url, key } = base();
  const id: { ghid: string } | { nickname: string } = account.ghid ? { ghid: account.ghid } : { nickname: account.nickname ?? "" };
  const receipt = await paidRequest(
    { service: "dajiala", purpose: "mp_history", subject: opts.subject, identity: { ...id, window: opts.window }, requestSummary: { ...id } },
    async () => {
      const res = await guardedFetch(`${url}/fbmain/monitor/v3/post_history`, {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ ...id, key, verifycode: "" }),
        timeoutMs: 30_000,
        route: "direct",
      });
      if (res.status === 429 || res.status >= 500) throw new ProviderRejectedError(`dajiala HTTP ${res.status}`, res.status, true);
      const json = JSON.parse(res.text()) as { code?: number; msg?: string; cost_money?: number; data?: unknown[] };
      const cost = outcomeOf(json, "post_history");
      return { response: json, cost, usage: { posts: Array.isArray(json.data) ? json.data.length : 0 } };
    },
  );
  const json = receipt.response as { data?: MpPost[]; nickname?: string; ghid?: string; remain_money?: number };
  return { posts: json.data ?? [], nickname: json.nickname ?? null, ghid: json.ghid ?? null, remainMoney: json.remain_money ?? null, receiptId: receipt.receiptId, reused: receipt.reused };
}

/** Plain-text body of one article (mode 1: text with image markers). */
export async function mpArticle(articleUrl: string, opts: { subject: string; identity: string }): Promise<MpArticle> {
  const { url, key } = base();
  const receipt = await paidRequest(
    { service: "dajiala", purpose: "mp_article", subject: opts.subject, identity: { article: opts.identity }, requestSummary: { url: articleUrl } },
    async () => {
      const res = await guardedFetch(`${url}/fbmain/monitor/v3/article_detail`, {
        // The key travels in the body, not the query: URLs (and query strings in particular) end up
        // in error messages, which are stored in fetch_runs and shown in the admin UI.
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ url: articleUrl, key, mode: "1", verifycode: "" }),
        timeoutMs: 30_000,
        maxBytes: 8 * 1024 * 1024,
        route: "direct",
      });
      if (res.status === 429 || res.status >= 500) throw new ProviderRejectedError(`dajiala HTTP ${res.status}`, res.status, true);
      const json = JSON.parse(res.text()) as { code?: number; msg?: string; cost_money?: number };
      const cost = outcomeOf(json, "article_detail");
      return { response: json, cost, usage: { chars: String((json as { content?: string }).content ?? "").length } };
    },
  );
  const j = receipt.response as { title?: string; content?: string; author?: string; desc?: string; pubtime?: string };
  return { title: j.title ?? "", content: j.content ?? "", author: j.author || null, desc: j.desc || null, pubtime: j.pubtime ?? null, receiptId: receipt.receiptId };
}
