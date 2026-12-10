import { cloud } from "./cloud.js";

// All functions here talk to the WorkBuddy cloud database.
// Rows are owner-scoped by RLS: the client never sends owner_id,
// `DEFAULT auth.uid()` fills it and the policy enforces it.

export function readableError(error) {
  if (!error) return "Unknown error";
  if (error.code === "42501") return "你没有权限执行这个操作，请确认已登录。";
  if (error.code === "23505") return "这条记录已经存在。";
  if (error.code === "42P01") return "数据表尚未创建，请稍后再试。";
  return error.message || String(error);
}

/* ---------------------------------- cellar --------------------------------- */

export async function listSavedWines() {
  const { data, error } = await cloud.database
    .from("saved_wines")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function countSavedWines() {
  const { count, error } = await cloud.database
    .from("saved_wines")
    .select("id", { count: "exact", head: true });
  if (error) throw error;
  return count ?? 0;
}

export function cellarRowFromWine(wine, user) {
  const price =
    wine.price && (wine.price.min || wine.price.max)
      ? `${wine.price.currency || ""} ${wine.price.min ?? ""}${
          wine.price.max ? `–${wine.price.max}` : ""
        }`.trim()
      : null;

  return {
    wine_id: wine.id,
    wine_name: wine.name,
    winery: wine.winery ?? null,
    wine_vintage: wine.vintage ? String(wine.vintage) : null,
    region: wine.region ?? null,
    country: wine.country ?? null,
    score: wine.score != null ? Number(wine.score) : null,
    price,
    image: wine.image ?? null,
    owner_name: user?.name ?? null,
  };
}

export async function saveWineToCellar(wine, user) {
  const { data, error } = await cloud.database
    .from("saved_wines")
    .insert(cellarRowFromWine(wine, user))
    .select();

  if (error) {
    if (error.code === "23505") return { row: null, already: true };
    throw error;
  }
  return { row: data?.[0] ?? null, already: false };
}

export async function removeWineFromCellar(wineId) {
  const { data, error } = await cloud.database
    .from("saved_wines")
    .delete()
    .eq("wine_id", wineId)
    .select();
  if (error) throw error;
  return (data ?? []).length > 0;
}

export async function isWineSaved(wineId) {
  const { data, error } = await cloud.database
    .from("saved_wines")
    .select("id")
    .eq("wine_id", wineId)
    .maybeSingle();
  if (error) throw error;
  return Boolean(data);
}

/* ------------------------------- tasting notes ----------------------------- */

export async function listNotesForWine(wineId, limit = 20) {
  const { data, error } = await cloud.database
    .from("tasting_notes")
    .select("id, owner_name, score, note, drink_from, drink_to, created_at")
    .eq("wine_id", wineId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data ?? [];
}

export async function listMyNotes() {
  const { data, error } = await cloud.database
    .from("tasting_notes")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function countMyNotesThisMonth() {
  const since = new Date();
  since.setDate(1);
  since.setHours(0, 0, 0, 0);
  const { count, error } = await cloud.database
    .from("tasting_notes")
    .select("id", { count: "exact", head: true })
    .gte("created_at", since.toISOString());
  if (error) throw error;
  return count ?? 0;
}

export async function addTastingNote({ wine, score, note, drinkFrom, drinkTo, user }) {
  const { data, error } = await cloud.database
    .from("tasting_notes")
    .insert({
      wine_id: wine.id,
      wine_name: wine.name,
      winery: wine.winery ?? null,
      score: score == null || score === "" ? null : Number(score),
      note,
      drink_from: drinkFrom ? Number(drinkFrom) : null,
      drink_to: drinkTo ? Number(drinkTo) : null,
      owner_name: user?.name ?? null,
    })
    .select();
  if (error) throw error;
  return data?.[0] ?? null;
}

export async function updateTastingNote(id, patch) {
  const { data, error } = await cloud.database
    .from("tasting_notes")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select();
  if (error) throw error;
  return (data ?? []).length > 0;
}

export async function deleteTastingNote(id) {
  const { data, error } = await cloud.database
    .from("tasting_notes")
    .delete()
    .eq("id", id)
    .select();
  if (error) throw error;
  return (data ?? []).length > 0;
}

/* --------------------------------- profiles -------------------------------- */

export async function getSession() {
  const { data, error } = await cloud.auth.getSession();
  if (error) return null;
  return data ?? null;
}

export async function getMyProfile() {
  const session = await getSession();
  const uid = session?.user?.id;
  if (!uid) return null;

  const { data, error } = await cloud.database
    .from("profiles")
    .select("*")
    .eq("owner_id", uid)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function ensureProfile(user) {
  if (!user?.id) return null;
  const existing = await getMyProfile();
  if (existing) return existing;

  const { data, error } = await cloud.database
    .from("profiles")
    .upsert(
      { owner_id: user.id, display_name: user.name ?? null },
      { onConflict: "owner_id", ignoreDuplicates: true },
    )
    .select();
  if (error) {
    if (error.code === "23505") return getMyProfile();
    throw error;
  }
  return data?.[0] ?? (await getMyProfile());
}

export async function startMemberTrial(user) {
  if (!user?.id) throw new Error("请先登录");
  // Membership columns are server-managed: the database refuses a direct write
  // and this function enforces the real rules (once per account, fixed length).
  const { data, error } = await cloud.database.rpc("start_member_trial");
  if (error) throw error;
  return data ?? (await getMyProfile());
}

/**
 * Everything this account owns, as one JSON payload the browser can download.
 * Read through the normal client so RLS does the scoping — nothing is fetched
 * with elevated rights.
 */
export async function exportMyData(user) {
  const uid = user?.id;
  if (!uid) throw new Error("请先登录");

  const [profile, saved, notes, articles] = await Promise.all([
    cloud.database.from("profiles").select("*").eq("owner_id", uid).maybeSingle(),
    cloud.database.from("saved_wines").select("*").eq("owner_id", uid),
    cloud.database.from("tasting_notes").select("*").eq("owner_id", uid),
    cloud.database.from("articles").select("*").eq("owner_id", uid),
  ]);

  for (const result of [profile, saved, notes, articles]) {
    if (result.error) throw result.error;
  }

  return {
    exported_at: new Date().toISOString(),
    account: { id: uid, email: user.email ?? null, name: user.name ?? null },
    profile: profile.data ?? null,
    saved_wines: saved.data ?? [],
    tasting_notes: notes.data ?? [],
    articles: articles.data ?? [],
  };
}

/**
 * Deletes this account's content and profile in one database call.
 *
 * The login credential itself lives with the authentication provider and cannot
 * be erased from the browser with this SDK — the UI says so plainly rather than
 * claiming a complete erasure it cannot perform.
 */
export async function deleteMyAccount() {
  const { data, error } = await cloud.database.rpc("delete_my_account");
  if (error) throw error;
  return data ?? null;
}

/* --------------------------------- articles -------------------------------- */

export async function listPublishedArticles(limit = 40) {
  const { data, error } = await cloud.database
    .from("articles")
    .select("id, slug, title, category, excerpt, image, author, status, published_at, created_at")
    .eq("status", "published")
    .order("published_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data ?? [];
}

export async function listMyArticles() {
  const { data, error } = await cloud.database
    .from("articles")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

/**
 * Editors are listed in `article_editors`. Only an editor may move an article
 * to `published`; everyone else is limited to `draft` and `submitted` by the
 * database policy, so this call is a UI affordance, not the enforcement point.
 */
export async function amIEditor() {
  const { data, error } = await cloud.database
    .from("article_editors")
    .select("owner_id");
  if (error) return false;
  return Array.isArray(data) && data.length > 0;
}

export async function listArticlesByStatus(status) {
  const { data, error } = await cloud.database
    .from("articles")
    .select("*")
    .eq("status", status)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function getArticleBySlug(slug) {
  const { data, error } = await cloud.database
    .from("articles")
    .select("*")
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function createArticle(payload, user) {
  const { data, error } = await cloud.database
    .from("articles")
    .insert({
      slug: payload.slug,
      title: payload.title,
      category: payload.category || "FEATURE",
      excerpt: payload.excerpt || null,
      body: payload.body || null,
      image: payload.image || null,
      author: payload.author || user?.name || "Vintage Searcher Editorial",
      status: payload.status || "draft",
      published_at: payload.status === "published" ? new Date().toISOString() : null,
      owner_name: user?.name ?? null,
    })
    .select();
  if (error) throw error;
  return data?.[0] ?? null;
}

export async function updateArticle(id, patch) {
  const next = { ...patch, updated_at: new Date().toISOString() };
  if (patch.status === "published") next.published_at = new Date().toISOString();
  if (patch.status === "draft") next.published_at = null;

  const { data, error } = await cloud.database
    .from("articles")
    .update(next)
    .eq("id", id)
    .select();
  if (error) throw error;
  return (data ?? []).length > 0;
}

export async function deleteArticle(id) {
  const { data, error } = await cloud.database
    .from("articles")
    .delete()
    .eq("id", id)
    .select();
  if (error) throw error;
  return (data ?? []).length > 0;
}

/* -------------------------------- newsletter ------------------------------- */

// Subscriptions moved server-side so the confirmation token and the outgoing
// mail stay out of the browser: see app/api/subscribe/route.js.

/* -------------------------------- membership ------------------------------- */

// Re-exported so existing imports keep working; the numbers live in lib/limits.js
// where server components can read them without the browser SDK.
export { FREE_LIMITS } from "./limits.js";

export function isMemberProfile(profile) {
  if (!profile || profile.tier !== "member") return false;
  if (!profile.tier_expires_at) return true;
  return new Date(profile.tier_expires_at).getTime() > Date.now();
}
