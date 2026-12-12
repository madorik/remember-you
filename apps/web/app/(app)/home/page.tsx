import { HomeView } from "@/components/pages/HomeView";
import { loadHome } from "@/lib/pages/home";

export default async function Home() {
  return <HomeView {...await loadHome()} />;
}
