import { Box, Typography } from "@mui/material";

export function Footer() {
  return (
    <Box
      component="footer"
      sx={{ mt: "auto", borderTop: 1, borderColor: "divider", py: 4, textAlign: "center" }}
    >
      <Typography variant="body2" color="text.secondary">
        Haggle Souq — a demo marketplace. No real payments, no real sellers.
      </Typography>
    </Box>
  );
}
