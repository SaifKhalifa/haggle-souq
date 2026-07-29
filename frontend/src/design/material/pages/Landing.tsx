import { Box, Button, Chip, Container, Typography } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";

const STEPS = [
  {
    title: "Browse",
    body: "Walk into a handful of shops, each run by its own negotiating agent.",
  },
  {
    title: "Make an offer",
    body: "Chat in plain language — \"I'll give you 220 for it\" — no forms, no sliders.",
  },
  {
    title: "Deal or walk away",
    body: "The shop counters, holds firm, or takes your offer — in character, in real time.",
  },
];

export function Landing() {
  return (
    <Container maxWidth="md" sx={{ py: { xs: 8, sm: 12 } }}>
      <Box component="section" sx={{ textAlign: "center" }}>
        <Chip
          label="An online souq that actually haggles"
          sx={{
            mb: 2,
            fontWeight: 500,
            color: "primary.main",
            backgroundColor: (theme) => `${theme.palette.primary.main}1a`,
          }}
        />
        <Typography
          variant="h1"
          sx={{ fontSize: { xs: "2.25rem", sm: "3.75rem" }, fontWeight: 700, letterSpacing: "-0.02em" }}
        >
          Every shop here has a{" "}
          <Box component="span" sx={{ color: "primary.main" }}>
            mind of its own.
          </Box>
        </Typography>
        <Typography
          variant="body1"
          color="text.secondary"
          sx={{ mx: "auto", mt: 3, maxWidth: 640, fontSize: "1.125rem" }}
        >
          No fixed prices. Each shop is run by an autonomous agent with its own floor price and
          personality — stubborn, generous, or softer once closing time nears. Open a chat and see
          what you can get.
        </Typography>
        <Box sx={{ mt: 5 }}>
          <Button
            component={RouterLink}
            to="/shops"
            variant="contained"
            size="large"
            sx={{ borderRadius: 999, px: 4, py: 1.5, textTransform: "none", fontWeight: 600 }}
          >
            Enter the souq
          </Button>
        </Box>
      </Box>

      <Box
        component="section"
        sx={{
          mt: 12,
          display: "grid",
          gap: 4,
          gridTemplateColumns: { xs: "1fr", sm: "repeat(3, 1fr)" },
        }}
      >
        {STEPS.map((step, i) => (
          <Box key={step.title} sx={{ textAlign: { xs: "center", sm: "left" } }}>
            <Typography variant="h3" sx={{ fontSize: "1.875rem", fontWeight: 700, color: "primary.main" }}>
              {i + 1}
            </Typography>
            <Typography variant="h4" component="h2" sx={{ mt: 1, fontSize: "1.25rem", fontWeight: 600 }}>
              {step.title}
            </Typography>
            <Typography color="text.secondary" sx={{ mt: 1 }}>
              {step.body}
            </Typography>
          </Box>
        ))}
      </Box>
    </Container>
  );
}
