import { Route, Routes } from "react-router-dom";
import { NavBar } from "./components/NavBar";
import { Footer } from "./components/Footer";
import { Landing } from "./pages/Landing";
import { Browse } from "./pages/Browse";
import { ShopDetail } from "./pages/ShopDetail";
import { CreateShop } from "./pages/CreateShop";
import { NotFound } from "./pages/NotFound";

export function ClassicApp() {
  return (
    <div className="flex min-h-screen flex-col">
      <NavBar />
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/shops" element={<Browse />} />
          <Route path="/shops/new" element={<CreateShop />} />
          <Route path="/shops/:shopId" element={<ShopDetail />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <Footer />
    </div>
  );
}
