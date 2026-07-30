import { useEffect, useState } from "react";
import { AppBar, Box, Button, Toolbar, Typography } from "@mui/material";
import PaletteOutlinedIcon from "@mui/icons-material/PaletteOutlined";
import { motion } from "framer-motion";
import { Link as RouterLink } from "react-router-dom";
import { useDesignMode } from "../../../lib/designMode";

const MotionAppBar = motion.create(AppBar);

export function NavBar() {
  const { setMode } = useDesignMode();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    function onScroll() {
      setScrolled(window.scrollY > 8);
    }
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <MotionAppBar
      initial={{ y: -64, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      position="sticky"
      color="inherit"
      elevation={0}
      sx={{
        backdropFilter: "blur(8px)",
        backgroundColor: (theme) => `${theme.palette.background.default}e6`,
        borderBottom: 1,
        borderColor: scrolled ? "divider" : "transparent",
        boxShadow: scrolled ? 3 : "none",
        transition: "box-shadow 200ms ease, border-color 200ms ease",
      }}
    >
      <Toolbar
        sx={{ maxWidth: 1024, mx: "auto", width: "100%", justifyContent: "space-between" }}
      >
        <Typography
          component={RouterLink}
          to="/"
          variant="h6"
          sx={{ fontWeight: 600, letterSpacing: "-0.01em", textDecoration: "none", color: "inherit" }}
        >
          Haggle <Box component="span" sx={{ color: "primary.main" }}>Souq</Box>
        </Typography>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
          <Button
            color="inherit"
            size="small"
            startIcon={<PaletteOutlinedIcon />}
            onClick={() => setMode("classic")}
            title="Switch to the classic design"
            sx={{ borderRadius: 999, color: "text.secondary", textTransform: "none" }}
          >
            Classic design
          </Button>
          <Button
            component={RouterLink}
            to="/shops/new"
            color="inherit"
            size="small"
            sx={{ textTransform: "none", color: "text.secondary" }}
          >
            Add your store
          </Button>
          <Button
            component={RouterLink}
            to="/shops"
            variant="outlined"
            size="small"
            sx={{ borderRadius: 999, textTransform: "none" }}
          >
            Browse shops
          </Button>
        </Box>
      </Toolbar>
    </MotionAppBar>
  );
}
