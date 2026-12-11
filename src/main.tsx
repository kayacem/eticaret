import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { CartProvider } from "./cart";
import { FavProvider } from "./fav";
import { CatalogProvider } from "./catalog/CatalogProvider";
import { CmsProvider } from "./cms/CmsProvider";
import { ReviewsProvider } from "./reviews/ReviewsProvider";
import { SeoProvider } from "./seo/SeoProvider";
import { GrowProvider } from "./grow/GrowProvider";
import { MemberProvider } from "./member/MemberProvider";
import { ShopProvider } from "./shop/ShopProvider";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <ShopProvider>
        <CatalogProvider>
          <CmsProvider>
            <ReviewsProvider>
              <SeoProvider>
                <CartProvider>
                  <FavProvider>
                    <GrowProvider>
                      <MemberProvider>
                        <App />
                      </MemberProvider>
                    </GrowProvider>
                  </FavProvider>
                </CartProvider>
              </SeoProvider>
            </ReviewsProvider>
          </CmsProvider>
        </CatalogProvider>
      </ShopProvider>
    </BrowserRouter>
  </StrictMode>,
);
