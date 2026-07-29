import { Box, Button, Card, CardContent, Typography } from "@mui/material";
import type { Listing, ShopAccent } from "../../../data/types";
import { ACCENT_HEX } from "../theme";

interface ListingCardProps {
  listing: Listing;
  accent: ShopAccent;
  onMakeOffer: (listing: Listing) => void;
}

export function ListingCard({ listing, accent, onMakeOffer }: ListingCardProps) {
  const accentHex = ACCENT_HEX[accent];

  return (
    <Card variant="outlined" sx={{ display: "flex", flexDirection: "column", height: "100%" }}>
      <Box
        aria-hidden
        sx={{
          height: 160,
          width: "100%",
          opacity: 0.8,
          background: `linear-gradient(135deg, ${accentHex.main}, ${accentHex.dark})`,
        }}
      />
      <CardContent sx={{ display: "flex", flex: 1, flexDirection: "column", p: 2.5 }}>
        <Typography variant="h6" component="h3" sx={{ fontWeight: 600 }}>
          {listing.title}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1, flex: 1 }}>
          {listing.description}
        </Typography>
        <Box sx={{ mt: 2, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <Typography variant="h6" sx={{ fontWeight: 600 }}>
            ${listing.listPrice}
          </Typography>
          <Button
            variant="contained"
            disableElevation
            onClick={() => onMakeOffer(listing)}
            sx={{
              borderRadius: 999,
              textTransform: "none",
              fontWeight: 600,
              backgroundColor: accentHex.main,
              "&:hover": { backgroundColor: accentHex.dark },
            }}
          >
            Make an offer
          </Button>
        </Box>
      </CardContent>
    </Card>
  );
}
