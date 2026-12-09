import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { CatalogProvider } from "../catalog/CatalogProvider";
import { CmsProvider } from "../cms/CmsProvider";
import { GrowProvider } from "../grow/GrowProvider";
import { ReviewsProvider } from "../reviews/ReviewsProvider";
import { ShopProvider } from "../shop/ShopProvider";
import { adminRoute } from "./tree";
import "../index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <ShopProvider>
        <CatalogProvider>
          <CmsProvider>
            <ReviewsProvider>
              <GrowProvider>
                <Routes>
                  {adminRoute}
                  <Route path="*" element={<Navigate to="/ps-admin" replace />} />
                </Routes>
              </GrowProvider>
            </ReviewsProvider>
          </CmsProvider>
        </CatalogProvider>
      </ShopProvider>
    </BrowserRouter>
  </StrictMode>,
);
