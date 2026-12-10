import { createWorkBuddyCloud } from "@tencent-ai/workbuddy-cloud-sdk";

// Values come from the activated WorkBuddy cloud-service environment for this app.
// publishableKey is public by design; the server enforces an exact Origin match.
export const cloud = createWorkBuddyCloud({
  endpoint: "https://vintage-searcher.app.workbuddy.host",
  oauthRelayBaseUrl: "https://www.workbuddy.cn/v2/as/genie-baas/oauth",
  publishableKey:
    "wbpk_G8WjkX6jBP9GLK333IcZHb_TGFN3wx6XboD23t1L5VUWZ1swmFqcV1y",
});
