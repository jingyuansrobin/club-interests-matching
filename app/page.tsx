import V2Home from "./v2-home";
import AccountControl from "./account-control";
import MatchDemo from "./demo/match-demo";

export default function Home() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
    return <MatchDemo />;
  }
  return <><V2Home /><AccountControl /></>;
}
