import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import Admin, { Guard } from "./admin/Admin";
import CustomerDetail from "./admin/CustomerDetail";
import Customers from "./admin/Customers";
import Dashboard from "./admin/Dashboard";
import OrderDetail from "./admin/OrderDetail";
import Orders from "./admin/Orders";
import Campaigns from "./admin/Campaigns";
import Categories from "./admin/Categories";
import ProductEdit from "./admin/ProductEdit";
import Products from "./admin/Products";
import Settings from "./admin/Settings";
import SettingsBrand from "./admin/SettingsBrand";
import SettingsCampaign from "./admin/SettingsCampaign";
import SettingsTheme from "./admin/SettingsTheme";
import SettingsUsers from "./admin/SettingsUsers";
import SettingsSystem from "./admin/SettingsSystem";
import Account from "./admin/Account";
import Payments from "./admin/Payments";
import Grow from "./admin/Grow";
import Reports from "./admin/Reports";
import Shipping from "./admin/Shipping";
import Stock from "./admin/Stock";
import Cms from "./admin/Cms";
import LegalPages from "./admin/LegalPages";
import Reviews from "./admin/Reviews";
import Seo from "./admin/Seo";
import Notify from "./admin/Notify";
import Trendyol from "./admin/Trendyol";
import Hepsiburada from "./admin/Hepsiburada";
import Einvoice from "./admin/Einvoice";
import SeoHead from "./seo/SeoHead";
import { SeoRedirects } from "./seo/SeoProvider";
import Footer from "./components/Footer";
import Header from "./components/Header";
import About from "./pages/About";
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
import TrackOrder from "./pages/TrackOrder";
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
      <Route path="/ps-admin" element={<Admin />}>
        <Route element={<Guard />}>
          <Route index element={<Dashboard />} />
          <Route path="hesap" element={<Account />} />
          <Route path="raporlar" element={<Reports />} />
          <Route path="siparisler" element={<Orders />} />
          <Route path="siparisler/:id" element={<OrderDetail />} />
          <Route path="odemeler" element={<Payments />} />
          <Route path="kullanicilar" element={<SettingsUsers />} />
          <Route path="kargo" element={<Shipping />} />
          <Route path="trendyol" element={<Trendyol />} />
          <Route path="hepsiburada" element={<Hepsiburada />} />
          <Route path="e-fatura" element={<Einvoice />} />
          <Route path="urunler" element={<Products />} />
          <Route path="urunler/:slug" element={<ProductEdit />} />
          <Route path="kategoriler" element={<Categories />} />
          <Route path="musteriler" element={<Customers />} />
          <Route path="musteriler/:id" element={<CustomerDetail />} />
          <Route path="yorumlar" element={<Reviews />} />
          <Route path="kampanyalar" element={<Campaigns />} />
          <Route path="pazarlama" element={<Grow />} />
          <Route path="icerik" element={<Cms />} />
          <Route path="yasal" element={<LegalPages />} />
          <Route path="seo" element={<Seo />} />
          <Route path="bildirimler" element={<Notify />} />
          <Route path="stok" element={<Stock />} />
          <Route path="ayarlar/odemeler" element={<Navigate to="/ps-admin/odemeler" replace />} />
          <Route path="ayarlar/kullanicilar" element={<Navigate to="/ps-admin/kullanicilar" replace />} />
          <Route path="ayarlar" element={<Settings />}>
            <Route path="sistem" element={<SettingsSystem />} />
            <Route index element={<SettingsTheme />} />
            <Route path="marka" element={<SettingsBrand />} />
            <Route path="kampanya" element={<SettingsCampaign />} />
          </Route>
        </Route>
      </Route>
      <Route element={<Storefront />}>
        <Route path="/" element={<Home />} />
        <Route path="/magaza" element={<Shop />} />
        <Route path="/magaza/:catUrl" element={<Shop />} />
        <Route path="/urun/:slug" element={<Product />} />
        <Route path="/product/:slug" element={<Product />} />
        <Route path="/sepet" element={<Cart />} />
        <Route path="/favoriler" element={<Favorites />} />
        <Route path="/siparis-takip" element={<TrackOrder />} />
        <Route path="/kurumsal" element={<About />} />
        <Route path="/iletisim" element={<Contact />} />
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
