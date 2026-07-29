import { Box, CssBaseline, ThemeProvider } from "@mui/material";
import { Route, Routes } from "react-router-dom";
import { createAppTheme } from "./theme";
import { NavBar } from "./components/NavBar";
import { Footer } from "./components/Footer";
import { Landing } from "./pages/Landing";
import { Browse } from "./pages/Browse";
import { ShopDetail } from "./pages/ShopDetail";
import { CreateShop } from "./pages/CreateShop";
import { NotFound } from "./pages/NotFound";

const theme = createAppTheme("light");

export function MaterialApp() {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Box sx={{ display: "flex", minHeight: "100vh", flexDirection: "column" }}>
        <NavBar />
        <Box component="main" sx={{ flex: 1 }}>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/shops" element={<Browse />} />
            <Route path="/shops/new" element={<CreateShop />} />
            <Route path="/shops/:shopId" element={<ShopDetail />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Box>
        <Footer />
      </Box>
    </ThemeProvider>
  );
}
