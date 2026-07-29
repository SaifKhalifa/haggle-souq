import { Box, Card, CardActionArea, Typography } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";
import type { Shop } from "../../../data/types";
import { ACCENT_HEX } from "../theme";

export function ShopCard({ shop }: { shop: Shop }) {
  const accent = ACCENT_HEX[shop.accent];
  const teaser = shop.listings[0];

  return (
    <Card
      variant="outlined"
      sx={{
        height: "100%",
        borderWidth: 2,
        borderColor: accent.main,
        transition: "transform 150ms, box-shadow 150ms",
        "&:hover": { transform: "translateY(-4px)", boxShadow: 6 },
      }}
    >
      <CardActionArea
        component={RouterLink}
        to={`/shops/${shop.id}`}
        sx={{ display: "flex", flexDirection: "column", alignItems: "stretch", height: "100%", p: 3 }}
      >
        <Box sx={{ mb: 1.5, height: 6, width: 48, borderRadius: 999, backgroundColor: accent.main }} />
        <Typography variant="h6" component="h3" sx={{ fontWeight: 600 }}>
          {shop.name}
        </Typography>
        <Typography variant="body2" sx={{ mt: 0.5, fontWeight: 500, color: accent.dark }}>
          {shop.tagline}
        </Typography>
        {teaser && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
            Featuring: {teaser.title} — asking{" "}
            <Box component="span" sx={{ fontWeight: 600 }}>
              ${teaser.listPrice}
            </Box>
          </Typography>
        )}
        <Typography variant="body2" sx={{ mt: "auto", pt: 2, fontWeight: 600 }}>
          Visit shop &rarr;
        </Typography>
      </CardActionArea>
    </Card>
  );
}
