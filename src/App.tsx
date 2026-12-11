import { Outlet, Route, Routes } from "react-router-dom";
import { adminRoute } from "./admin/tree";
import SeoHead from "./seo/SeoHead";
import { SeoRedirects } from "./seo/SeoProvider";
import Footer from "./components/Footer";
import Header from "./components/Header";
import About from "./pages/About";
import AskQuestion from "./pages/AskQuestion";
import Blog from "./pages/Blog";
import BlogPost from "./pages/BlogPost";
import Cart from "./pages/Cart";
import Contact from "./pages/Contact";
import Faq from "./pages/Faq";
import Favorites from "./pages/Favorites";
import Home from "./pages/Home";
import Legal from "./pages/Legal";
import Product from "./pages/Product";
import Shop from "./pages/Shop";
import Iade from "./pages/Iade";
import TrackOrder from "./pages/TrackOrder";
import Giris from "./pages/Giris";
import UyeOl from "./pages/UyeOl";
import Hesap from "./pages/Hesap";
import Aktivasyon from "./pages/Aktivasyon";
import SifreSifirla from "./pages/SifreSifirla";
import NewsletterPopup from "./components/NewsletterPopup";
import WhatsAppDock from "./components/WhatsAppDock";
import CartToast from "./components/CartToast";
import { useShop } from "./shop/ShopProvider";
import { themeById } from "./shop/themes";

function Storefront() {
  const { brand, theme, shop } = useShop();
  const framed = themeById(theme).layout === "framed";

  if (shop.maintenance) {
    return (
      <div className="min-h-screen bg-paper grid place-items-center px-6 text-center">
        <div>
          <h1 className="font-display text-4xl uppercase">{brand.name}</h1>
          <p className="mt-6 text-mute max-w-md mx-auto whitespace-pre-line">{shop.maintenanceMsg}</p>
          <a href="/ps-admin" className="inline-block mt-8 text-sm underline text-sage">Yönetim paneli</a>
        </div>
      </div>
    );
  }

  const shell = (
    <>
      {brand.promoBar && (
        <div className="w-full bg-forest text-foam text-[11px] tracking-[0.16em] uppercase text-center py-2.5 px-4">
          {brand.promoBar}
        </div>
      )}
      <Header />
      <main>
        <Outlet />
      </main>
      <Footer />
    </>
  );

  const docks = (
    <>
      <WhatsAppDock />
      <NewsletterPopup />
      <CartToast />
    </>
  );

  if (!framed) return <div className="min-h-screen bg-paper">{shell}{docks}</div>;

  return (
    <div className="min-h-screen py-3 md:py-5 px-2 md:px-4" style={{ background: "var(--color-sand)" }}>
      <div className="max-w-[1240px] mx-auto bg-paper rounded-[1.6rem] overflow-hidden shadow-[0_24px_80px_rgba(60,40,20,0.18)]">
        {shell}
      </div>
      {docks}
    </div>
  );
}

export default function App() {
  return (
    <SeoRedirects>
      <SeoHead />
    <Routes>
      {adminRoute}
      <Route element={<Storefront />}>
        <Route path="/" element={<Home />} />
        <Route path="/magaza" element={<Shop />} />
        <Route path="/magaza/:catUrl" element={<Shop />} />
        <Route path="/urun/:slug" element={<Product />} />
        <Route path="/product/:slug" element={<Product />} />
        <Route path="/sepet" element={<Cart />} />
        <Route path="/favoriler" element={<Favorites />} />
        <Route path="/siparis-takip" element={<TrackOrder />} />
        <Route path="/iade" element={<Iade />} />
        <Route path="/giris" element={<Giris />} />
        <Route path="/uye-ol" element={<UyeOl />} />
        <Route path="/hesap" element={<Hesap />} />
        <Route path="/hesap/aktivasyon" element={<Aktivasyon />} />
        <Route path="/sifre-sifirla" element={<SifreSifirla />} />
        <Route path="/kurumsal" element={<About />} />
        <Route path="/iletisim" element={<Contact />} />
        <Route path="/soru-sor" element={<AskQuestion />} />
        <Route path="/blog" element={<Blog />} />
        <Route path="/blog/:slug" element={<BlogPost />} />
        <Route path="/sss" element={<Faq />} />
        <Route path="/kullanim-kosullari" element={<Legal page="terms" />} />
        <Route path="/gizlilik" element={<Legal page="privacy" />} />
        <Route path="/kvkk" element={<Legal page="kvkk" />} />
        <Route path="/mesafeli-satis" element={<Legal page="distance" />} />
        <Route path="/teslimat" element={<Legal page="shipping" />} />
        <Route path="/iade-iptal" element={<Legal page="returns" />} />
      </Route>
    </Routes>
    </SeoRedirects>
  );
}
