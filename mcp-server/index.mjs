import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { z } from "zod";

import {
  getExploreData,
  getHomeData,
  getWine,
  searchWines,
} from "../lib/wine-api.js";
import { chatOnce, resolveModel, OLLAMA_MODEL } from "../lib/ollama.js";
import { buildSommelierMessages } from "../lib/sommelier.js";
import { cloud } from "../lib/cloud.js";
import {
  addTastingNote,
  countSavedWines,
  deleteTastingNote,
  listMyNotes,
  listNotesForWine,
  listPublishedArticles,
  listSavedWines,
  removeWineFromCellar,
  saveWineToCellar,
} from "../lib/user-data.js";

function text(value) {
  return { content: [{ type: "text", text: JSON.stringify(value, null, 2) }] };
}

function failure(error) {
  return {
    content: [
      {
        type: "text",
        text: `Error: ${error instanceof Error ? error.message : String(error)}`,
      },
    ],
    isError: true,
  };
}

function compactWine(wine) {
  return {
    id: wine.id,
    name: wine.name,
    winery: wine.winery,
    designation: wine.designation,
    vintage: wine.vintage,
    type: wine.type,
    region: wine.region,
    country: wine.country,
    grapes: wine.grapes,
    score: wine.score,
    reviewer: wine.reviewer,
    drinkFrom: wine.drinkFrom,
    drinkTo: wine.drinkTo,
    price: wine.price,
    source: wine.source,
    tastingNote: wine.tastingNote?.slice(0, 320),
  };
}

// The MCP server runs without a browser session, so personal tools need the
// user's own credentials in the server env. Read-only public data never does.
const CREDENTIAL_HELP =
  "Personal tools need credentials. Add VINTAGE_EMAIL and VINTAGE_PASSWORD to this server's env block in ~/.workbuddy/mcp.json, then restart WorkBuddy.";

let signInPromise = null;

async function currentUser() {
  if (!process.env.VINTAGE_EMAIL || !process.env.VINTAGE_PASSWORD) {
    return { error: CREDENTIAL_HELP };
  }

  if (!signInPromise) {
    signInPromise = cloud.auth.signInWithPassword({
      email: process.env.VINTAGE_EMAIL,
      password: process.env.VINTAGE_PASSWORD,
    });
  }

  const { data, error } = await signInPromise;
  if (error) {
    signInPromise = null;
    return {
      error: `Sign-in failed (${error.code || error.kind || "unknown"}). Check VINTAGE_EMAIL / VINTAGE_PASSWORD.`,
    };
  }

  const user = data?.session?.user ?? data?.user ?? null;
  if (!user) return { error: CREDENTIAL_HELP };
  return { user };
}

function createServer() {
  const server = new McpServer({
    name: "vintage-searcher",
    version: "1.1.0",
  });

  /* ------------------------------ public data ----------------------------- */

  server.registerTool(
    "search_wines",
    {
      description:
        "搜索葡萄酒。支持关键词、类型、国家、产区、葡萄品种、年份和最低评分筛选。",
      inputSchema: z.object({
        q: z.string().optional().describe("关键词，如 Bordeaux、Nebbiolo"),
        type: z.string().optional().describe("酒类，如 Red、White、Sparkling"),
        country: z.string().optional().describe("国家，如 France"),
        region: z.string().optional().describe("产区，如 Margaux、Barolo"),
        grape: z.string().optional().describe("葡萄品种，如 Cabernet Sauvignon"),
        vintage: z.string().optional().describe("年份，如 2019"),
        minScore: z.number().optional().describe("20 分制最低评分"),
        limit: z.number().int().min(1).max(50).default(10).describe("返回数量"),
        offset: z.number().int().min(0).default(0).describe("偏移量"),
      }),
    },
    async (args) => {
      try {
        const result = await searchWines(args);
        return text({
          source: result.source,
          total: result.total,
          count: result.wines.length,
          wines: result.wines.map(compactWine),
        });
      } catch (error) {
        return failure(error);
      }
    },
  );

  server.registerTool(
    "get_wine",
    {
      description: "按 ID 获取一款葡萄酒的完整资料、品鉴笔记和评分。",
      inputSchema: z.object({
        id: z.string().min(1).describe("酒款 ID，可从 search_wines 结果获取"),
      }),
    },
    async ({ id }) => {
      try {
        const wine = await getWine(id);
        if (!wine) {
          return {
            content: [{ type: "text", text: `No wine found for id: ${id}` }],
            isError: true,
          };
        }
        return text(wine);
      } catch (error) {
        return failure(error);
      }
    },
  );

  server.registerTool(
    "list_explore_data",
    {
      description: "列出站点可浏览的产区、葡萄品种、国家和年份数据。",
      inputSchema: z.object({}),
    },
    async () => {
      try {
        return text(await getExploreData());
      } catch (error) {
        return failure(error);
      }
    },
  );

  server.registerTool(
    "get_home_data",
    {
      description: "获取站点首页精选：头条文章、本周之酒、最新品鉴和高分酒款。",
      inputSchema: z.object({}),
    },
    async () => {
      try {
        const data = await getHomeData();
        return text({
          source: data.source,
          wineOfTheWeek: data.wineOfTheWeek,
          articles: data.articles.map((article) => ({
            id: article.id,
            title: article.title,
            category: article.category,
            author: article.author,
            date: article.date,
            excerpt: article.excerpt,
          })),
          featured: data.featured.map(compactWine),
          recent: data.recent.map(compactWine),
          topRated: data.topRated.map(compactWine),
        });
      } catch (error) {
        return failure(error);
      }
    },
  );

  server.registerTool(
    "ask_sommelier",
    {
      description:
        "向站点内的 AI 侍酒师提问（本地 Ollama 模型）。适合配餐、选酒、年份判断、口感对比。",
      inputSchema: z.object({
        question: z.string().min(1).describe("要问的问题"),
        wineId: z
          .string()
          .optional()
          .describe("可选：围绕某款酒提问，填 search_wines 返回的 id"),
      }),
    },
    async ({ question, wineId }) => {
      try {
        const model = await resolveModel();
        if (!model) {
          return {
            content: [
              {
                type: "text",
                text: `Local Ollama is not reachable, or model ${OLLAMA_MODEL} is not installed.`,
              },
            ],
            isError: true,
          };
        }
        const messages = await buildSommelierMessages({
          messages: [{ role: "user", content: question }],
          wineId,
        });
        const answer = await chatOnce({ messages, model });
        return text({ model, answer });
      } catch (error) {
        return failure(error);
      }
    },
  );

  server.registerTool(
    "list_recent_notes",
    {
      description: "读取站内用户写的最新品鉴笔记（公开数据，不需要登录）。",
      inputSchema: z.object({
        wineId: z.string().optional().describe("只看某一款酒的笔记"),
        limit: z.number().int().min(1).max(50).default(10),
      }),
    },
    async ({ wineId, limit }) => {
      try {
        const rows = wineId
          ? await listNotesForWine(wineId, limit)
          : (
              await cloud.database
                .from("tasting_notes")
                .select("wine_id, wine_name, owner_name, score, note, created_at")
                .order("created_at", { ascending: false })
                .limit(limit)
            ).data ?? [];
        return text({ count: rows.length, notes: rows });
      } catch (error) {
        return failure(error);
      }
    },
  );

  server.registerTool(
    "list_published_articles",
    {
      description: "读取编辑室已发布的文章（公开数据）。",
      inputSchema: z.object({
        limit: z.number().int().min(1).max(50).default(10),
      }),
    },
    async ({ limit }) => {
      try {
        const rows = await listPublishedArticles(limit);
        return text({ count: rows.length, articles: rows });
      } catch (error) {
        return failure(error);
      }
    },
  );

  /* ------------------------------ personal data --------------------------- */

  server.registerTool(
    "my_cellar",
    {
      description:
        "列出当前用户酒窖里收藏的酒款。需要在 MCP 配置里提供 VINTAGE_EMAIL / VINTAGE_PASSWORD。",
      inputSchema: z.object({}),
    },
    async () => {
      try {
        const { user, error } = await currentUser();
        if (error) return { content: [{ type: "text", text: error }], isError: true };
        const rows = await listSavedWines();
        const total = await countSavedWines();
        return text({
          user: user.name || user.email,
          total,
          wines: rows.map((row) => ({
            wineId: row.wine_id,
            name: row.wine_name,
            winery: row.winery,
            vintage: row.wine_vintage,
            region: row.region,
            country: row.country,
            score: row.score,
            price: row.price,
            savedAt: row.created_at,
          })),
        });
      } catch (error) {
        return failure(error);
      }
    },
  );

  server.registerTool(
    "add_to_cellar",
    {
      description: "把一款酒加入当前用户的酒窖。需要登录凭据环境变量。",
      inputSchema: z.object({
        wineId: z.string().min(1).describe("酒款 ID"),
      }),
    },
    async ({ wineId }) => {
      try {
        const { user, error } = await currentUser();
        if (error) return { content: [{ type: "text", text: error }], isError: true };

        const wine = await getWine(wineId);
        if (!wine) {
          return {
            content: [{ type: "text", text: `No wine found for id: ${wineId}` }],
            isError: true,
          };
        }

        const result = await saveWineToCellar(wine, user);
        return text({
          added: !result.already,
          alreadySaved: result.already,
          wine: { wineId: wine.id, name: wine.name },
        });
      } catch (error) {
        return failure(error);
      }
    },
  );

  server.registerTool(
    "remove_from_cellar",
    {
      description: "从当前用户酒窖移除一款酒。需要登录凭据环境变量。",
      inputSchema: z.object({
        wineId: z.string().min(1).describe("酒款 ID"),
      }),
    },
    async ({ wineId }) => {
      try {
        const { error } = await currentUser();
        if (error) return { content: [{ type: "text", text: error }], isError: true };

        const removed = await removeWineFromCellar(wineId);
        return text({ removed, wineId });
      } catch (error) {
        return failure(error);
      }
    },
  );

  server.registerTool(
    "my_notes",
    {
      description: "列出当前用户写过的品鉴笔记。需要登录凭据环境变量。",
      inputSchema: z.object({
        limit: z.number().int().min(1).max(50).default(20),
      }),
    },
    async ({ limit }) => {
      try {
        const { error } = await currentUser();
        if (error) return { content: [{ type: "text", text: error }], isError: true };

        const rows = (await listMyNotes()).slice(0, limit);
        return text({ count: rows.length, notes: rows });
      } catch (error) {
        return failure(error);
      }
    },
  );

  server.registerTool(
    "write_note",
    {
      description:
        "给一款酒写品鉴笔记并公开显示在酒款页。需要登录凭据环境变量。",
      inputSchema: z.object({
        wineId: z.string().min(1).describe("酒款 ID"),
        note: z.string().min(1).describe("笔记正文"),
        score: z.number().min(0).max(20).optional().describe("20 分制评分"),
        drinkFrom: z.number().int().optional().describe("适饮起始年份"),
        drinkTo: z.number().int().optional().describe("适饮截止年份"),
      }),
    },
    async ({ wineId, note, score, drinkFrom, drinkTo }) => {
      try {
        const { user, error } = await currentUser();
        if (error) return { content: [{ type: "text", text: error }], isError: true };

        const wine = await getWine(wineId);
        if (!wine) {
          return {
            content: [{ type: "text", text: `No wine found for id: ${wineId}` }],
            isError: true,
          };
        }

        const created = await addTastingNote({
          wine,
          score,
          note,
          drinkFrom,
          drinkTo,
          user,
        });
        return text({ created: Boolean(created), id: created?.id, wine: wine.name });
      } catch (error) {
        return failure(error);
      }
    },
  );

  server.registerTool(
    "delete_note",
    {
      description: "删除自己写过的一条品鉴笔记。需要登录凭据环境变量。",
      inputSchema: z.object({
        id: z.number().int().describe("笔记 ID，可从 my_notes 获取"),
      }),
    },
    async ({ id }) => {
      try {
        const { error } = await currentUser();
        if (error) return { content: [{ type: "text", text: error }], isError: true };

        const removed = await deleteTastingNote(id);
        return text({ removed, id });
      } catch (error) {
        return failure(error);
      }
    },
  );

  server.registerTool(
    "connection_status",
    {
      description: "检查 MCP 服务的连接状态：本地模型是否就绪、登录凭据是否可用。",
      inputSchema: z.object({}),
    },
    async () => {
      const model = await resolveModel().catch(() => null);
      const { user, error } = await currentUser();
      return text({
        ollama: { ready: Boolean(model), model: model || OLLAMA_MODEL },
        account: user
          ? { signedIn: true, name: user.name ?? null }
          : { signedIn: false, hint: error ?? CREDENTIAL_HELP },
      });
    },
  );

  return server;
}

serveStdio(createServer, {
  onerror: (error) => console.error("Vintage Searcher MCP error:", error),
});

console.error("Vintage Searcher MCP Server running on stdio");
