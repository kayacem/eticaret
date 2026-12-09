import { useShop, useShopReady } from "../shop/ShopProvider";
import { themeById } from "../shop/themes";
import BioHome from "./home/BioHome";
import HearthHome from "./home/HearthHome";
import LumenHome from "./home/LumenHome";
import MarketHome from "./home/MarketHome";
import SimplyHome from "./home/SimplyHome";
import VelvetHome from "./home/VelvetHome";

export default function Home() {
  const ready = useShopReady();
  const { theme } = useShop();
  if (!ready) return <div className="min-h-[50vh] bg-paper" />;
  const home = themeById(theme).home;
  if (home === "hearth") return <HearthHome />;
  if (home === "lumen") return <LumenHome />;
  if (home === "simply") return <SimplyHome />;
  if (home === "velvet") return <VelvetHome />;
  if (home === "market") return <MarketHome />;
  return <BioHome />;
}
