import { createClient } from "npm:@supabase/supabase-js@2";
import { isEligibleCandidate, scoreCandidate, asV2Bridge, chooseNextModule, type V1Profile, type V2Profile } from "./engine.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers: { ...CORS, "Content-Type": "application/json" } });
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    if (!token) return new Response("Unauthorized", { status: 401, headers: CORS });
    const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: userData, error: userError } = await admin.auth.getUser(token);
    if (userError || !userData.user) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...CORS, "Content-Type": "application/json" } });
    const userId = userData.user.id;
    const { data: ownRow, error: ownError } = await admin.from("member_match_profiles").select("*").eq("user_id", userId).maybeSingle();
    if (ownError) throw ownError;
    if (!ownRow || !isEligibleCandidate({ discoverable: true }, ownRow as V2Profile)) return new Response(JSON.stringify({ matches: [], profileReady: false }), { headers: { ...CORS, "Content-Type": "application/json" } });
    const own = ownRow as V2Profile;

    const [profilesResult, v2Result] = await Promise.all([
      admin.from("member_profiles").select("user_id, display_name, intro, interests, pace, availability, duration, group_size, collaboration, roles, communication, research, session_style, resource_style, experience_style, discoverable").eq("discoverable", true),
      admin.from("member_match_profiles").select("*"),
    ]);
    if (profilesResult.error) throw profilesResult.error;
    if (v2Result.error) throw v2Result.error;

    const profiles = (profilesResult.data ?? []) as V1Profile[];
    const v2Map = new Map(((v2Result.data ?? []) as V2Profile[]).map((row) => [row.user_id, row]));
    const ranked = profiles.filter((profile) => profile.user_id !== userId).map((profile) => {
      const v2 = v2Map.get(profile.user_id);
      if (!isEligibleCandidate(profile, v2)) return null;
      const candidate = v2 ?? asV2Bridge(profile);
      const result = scoreCandidate(own, candidate, profile, Boolean(v2));
      if (!result) return null;
      return { candidate, result, output: { id: profile.user_id, name: profile.display_name, intro: profile.intro?.trim() || "Minecraft 社团成员", score: result.compatibility, confidence: result.confidence, reasons: result.reasons, profileVersion: v2 ? 2 : 1 as const } };
    }).filter((item): item is NonNullable<typeof item> => item !== null).sort((a, b) => b.result.ranking - a.result.ranking);

    const top = ranked.slice(0, 3);
    const contacts = new Map<string, string>();
    if (top.length) {
      const { data, error } = await admin.from("member_contacts").select("user_id, qq")
        .eq("show_qq", true).in("user_id", top.map(item => item.output.id));
      if (error) throw error;
      for (const row of data ?? []) contacts.set(row.user_id, row.qq);
    }
    const next = chooseNextModule(own, ranked.slice(0, 5).map((item) => item.candidate));
    return new Response(JSON.stringify({ matches: top.map(({ output }) => ({ ...output, qq: contacts.get(output.id) })), profileReady: true, ...next }), { headers: { ...CORS, "Content-Type": "application/json", "Cache-Control": "no-store" } });
  } catch (error) {
    console.error(error);
    return new Response(JSON.stringify({ error: "Matching unavailable" }), { status: 500, headers: { ...CORS, "Content-Type": "application/json" } });
  }
});
