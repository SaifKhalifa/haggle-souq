import { Box, Button, Container, Typography } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";
import { useShops } from "../../../lib/shops";
import { ShopCard } from "../components/ShopCard";
import { fadeUp, revealOnScroll, staggerContainer } from "../motion";
import { motion, useReducedMotion } from "framer-motion";

const MotionBox = motion.create(Box);

export function Browse() {
  const shops = useShops();
  const prefersReducedMotion = useReducedMotion();

  return (
    <Container maxWidth="md" sx={{ py: 8 }}>
      <Box
        sx={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "flex-end",
          justifyContent: "space-between",
          gap: 2,
        }}
      >
        <Box>
          <Typography variant="h1" sx={{ fontSize: { xs: "1.875rem", sm: "2.25rem" }, fontWeight: 700 }}>
            The Souq
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 1, maxWidth: 640 }}>
            Every shop here has its own personality. Walk in and see what a fair price
            looks like to each of them.
          </Typography>
        </Box>
        <Button
          component={RouterLink}
          to="/shops/new"
          variant="outlined"
          sx={{ borderRadius: 999, textTransform: "none" }}
        >
          Add your store
        </Button>
      </Box>

      <MotionBox
        {...revealOnScroll}
        variants={staggerContainer(prefersReducedMotion ? 0 : 0.08)}
        sx={{
          mt: 5,
          display: "grid",
          gap: 3,
          gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)" },
        }}
      >
        {shops.map((shop) => (
          <MotionBox key={shop.id} variants={fadeUp}>
            <ShopCard shop={shop} />
          </MotionBox>
        ))}
      </MotionBox>
    </Container>
  );
}
