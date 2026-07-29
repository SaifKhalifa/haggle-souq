import { useState } from "react";
import { Box, Container, Link, Typography } from "@mui/material";
import { Link as RouterLink, useParams } from "react-router-dom";
import type { Listing } from "../../../data/types";
import { ListingCard } from "../components/ListingCard";
import { NegotiationChat } from "../components/NegotiationChat";
import { ACCENT_HEX } from "../theme";
import { useShops } from "../../../lib/shops";

export function ShopDetail() {
  const { shopId } = useParams<{ shopId: string }>();
  const [activeListing, setActiveListing] = useState<Listing | null>(null);
  const shops = useShops();
  const shop = shops.find((s) => s.id === shopId);

  if (!shop) {
    return (
      <Container maxWidth="sm" sx={{ py: 8, textAlign: "center" }}>
        <Typography variant="h1" sx={{ fontSize: "1.5rem", fontWeight: 600 }}>
          Shop not found
        </Typography>
        <Link component={RouterLink} to="/shops" sx={{ mt: 2, display: "inline-block" }}>
          Back to the souq
        </Link>
      </Container>
    );
  }

  const accent = ACCENT_HEX[shop.accent];

  return (
    <Container maxWidth="md" sx={{ py: 8 }}>
      <Link
        component={RouterLink}
        to="/shops"
        underline="hover"
        variant="body2"
        color="text.secondary"
      >
        &larr; Back to the souq
      </Link>

      <Box component="header" sx={{ mt: 2 }}>
        <Typography variant="h1" sx={{ fontSize: { xs: "1.875rem", sm: "2.25rem" }, fontWeight: 700 }}>
          {shop.name}
        </Typography>
        <Typography sx={{ mt: 0.5, fontSize: "1.125rem", fontWeight: 500, color: accent.dark }}>
          {shop.tagline}
        </Typography>
        <Typography color="text.secondary" sx={{ mt: 2, maxWidth: 640 }}>
          {shop.personalityBlurb}
        </Typography>
      </Box>

      <Box
        sx={{
          mt: 5,
          display: "grid",
          gap: 3,
          gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)" },
        }}
      >
        {shop.listings.map((listing) => (
          <ListingCard
            key={listing.id}
            listing={listing}
            accent={shop.accent}
            onMakeOffer={setActiveListing}
          />
        ))}
      </Box>

      {activeListing && (
        <NegotiationChat
          shop={shop}
          listing={activeListing}
          onClose={() => setActiveListing(null)}
        />
      )}
    </Container>
  );
}
