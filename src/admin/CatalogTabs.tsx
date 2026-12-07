import { NavLink } from "react-router-dom";

export default function CatalogTabs() {
  return (
    <div className="ps-tabs">
      <NavLink to="/ps-admin/urunler" end className={({ isActive }) => "ps-tab" + (isActive ? " is-on" : "")}>
        Ürünler
      </NavLink>
      <NavLink to="/ps-admin/kategoriler" className={({ isActive }) => "ps-tab" + (isActive ? " is-on" : "")}>
        Kategoriler
      </NavLink>
    </div>
  );
}
