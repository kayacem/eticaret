import { Navigate, Route } from "react-router-dom";
import Admin, { Guard } from "./Admin";
import Account from "./Account";
import Campaigns from "./Campaigns";
import Categories from "./Categories";
import Cms from "./Cms";
import CustomerDetail from "./CustomerDetail";
import Customers from "./Customers";
import Dashboard from "./Dashboard";
import Einvoice from "./Einvoice";
import Grow from "./Grow";
import Hepsiburada from "./Hepsiburada";
import Ilan from "./Ilan";
import Labels from "./Labels";
import LegalPages from "./LegalPages";
import Members from "./Members";
import Notify from "./Notify";
import OrderDetail from "./OrderDetail";
import Orders from "./Orders";
import Payments from "./Payments";
import Bulk from "./Bulk";
import ProductEdit from "./ProductEdit";
import Products from "./Products";
import Reports from "./Reports";
import Returns from "./Returns";
import Questions from "./Questions";
import Reviews from "./Reviews";
import Seo from "./Seo";
import Settings from "./Settings";
import SettingsBrand from "./SettingsBrand";
import SettingsCampaign from "./SettingsCampaign";
import SettingsSystem from "./SettingsSystem";
import SettingsTheme from "./SettingsTheme";
import SettingsUsers from "./SettingsUsers";
import Shipping from "./Shipping";
import ExtraShips from "./ExtraShips";
import Stock from "./Stock";
import Trendyol from "./Trendyol";

export const adminRoute = (
  <Route path="/ps-admin" element={<Admin />}>
    <Route element={<Guard />}>
      <Route index element={<Dashboard />} />
      <Route path="hesap" element={<Account />} />
      <Route path="raporlar" element={<Reports />} />
      <Route path="siparisler" element={<Orders />} />
      <Route path="siparisler/:id" element={<OrderDetail />} />
      <Route path="etiketler" element={<Labels />} />
      <Route path="iadeler" element={<Returns />} />
      <Route path="odemeler" element={<Payments />} />
      <Route path="kullanicilar" element={<SettingsUsers />} />
      <Route path="kargo" element={<Shipping />} />
      <Route path="gonderiler" element={<ExtraShips />} />
      <Route path="trendyol" element={<Trendyol />} />
      <Route path="hepsiburada" element={<Hepsiburada />} />
      <Route path="ilan" element={<Ilan />} />
      <Route path="e-fatura" element={<Einvoice />} />
      <Route path="urunler" element={<Products />} />
      <Route path="urunler/toplu" element={<Bulk />} />
      <Route path="urunler/:slug" element={<ProductEdit />} />
      <Route path="kategoriler" element={<Categories />} />
      <Route path="musteriler" element={<Customers />} />
      <Route path="musteriler/:id" element={<CustomerDetail />} />
      <Route path="uyeler" element={<Members />} />
      <Route path="yorumlar" element={<Reviews />} />
      <Route path="sorular" element={<Questions />} />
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
);
