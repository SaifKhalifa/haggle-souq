import { Container, Link, Typography } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";

export function NotFound() {
  return (
    <Container maxWidth="sm" sx={{ py: 12, textAlign: "center" }}>
      <Typography variant="h1" sx={{ fontSize: "1.875rem", fontWeight: 600 }}>
        Nothing here.
      </Typography>
      <Typography color="text.secondary" sx={{ mt: 1 }}>
        This stall packed up and left the souq.
      </Typography>
      <Link component={RouterLink} to="/" sx={{ mt: 3, display: "inline-block", color: "primary.main" }}>
        Back to the entrance
      </Link>
    </Container>
  );
}
