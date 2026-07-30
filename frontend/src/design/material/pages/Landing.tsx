import { Box, Button, Chip, Container, Stack, Typography, useTheme } from "@mui/material";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import KeyboardArrowDownRoundedIcon from "@mui/icons-material/KeyboardArrowDownRounded";
import StorefrontRoundedIcon from "@mui/icons-material/StorefrontRounded";
import ForumRoundedIcon from "@mui/icons-material/ForumRounded";
import HandshakeRoundedIcon from "@mui/icons-material/HandshakeRounded";
import { motion, useReducedMotion } from "framer-motion";
import { Link as RouterLink } from "react-router-dom";
import { useShops } from "../../../lib/shops";
import { ShopCard } from "../components/ShopCard";
import { ACCENT_HEX, GRADIENTS } from "../theme";
import { fadeUp, revealOnScroll, staggerContainer } from "../motion";

const MotionBox = motion.create(Box);
const MotionTypography = motion.create(Typography);

const STEPS = [
  {
    icon: StorefrontRoundedIcon,
    title: "Browse",
    body: "Walk into a handful of shops, each run by its own negotiating agent.",
  },
  {
    icon: ForumRoundedIcon,
    title: "Make an offer",
    body: "Chat in plain language — \"I'll give you 220 for it\" — no forms, no sliders.",
  },
  {
    icon: HandshakeRoundedIcon,
    title: "Deal or walk away",
    body: "The shop counters, holds firm, or takes your offer — in character, in real time.",
  },
];

/** Slow-drifting blurred color fields behind the hero copy — decorative only,
 * so they're pure CSS (not framer-motion) and fully skipped under
 * prefers-reduced-motion (skill: ui-ux-pro-max §7 parallax-subtle). */
function HeroBackdrop() {
  return (
    <Box
      aria-hidden
      sx={{
        position: "absolute",
        inset: 0,
        overflow: "hidden",
        zIndex: 0,
        "@media (prefers-reduced-motion: reduce)": {
          "& > *": { animation: "none !important" },
        },
      }}
    >
      <Box
        sx={{
          position: "absolute",
          top: "-20%",
          left: "-10%",
          width: 560,
          height: 560,
          borderRadius: "50%",
          background: `radial-gradient(circle, ${ACCENT_HEX.rust.main}33 0%, transparent 70%)`,
          animation: "drift1 22s ease-in-out infinite",
          "@keyframes drift1": {
            "0%, 100%": { transform: "translate(0, 0) scale(1)" },
            "50%": { transform: "translate(40px, 60px) scale(1.08)" },
          },
        }}
      />
      <Box
        sx={{
          position: "absolute",
          top: "10%",
          right: "-15%",
          width: 480,
          height: 480,
          borderRadius: "50%",
          background: `radial-gradient(circle, ${ACCENT_HEX.gold.main}3d 0%, transparent 70%)`,
          animation: "drift2 26s ease-in-out infinite",
          "@keyframes drift2": {
            "0%, 100%": { transform: "translate(0, 0) scale(1)" },
            "50%": { transform: "translate(-50px, 40px) scale(1.1)" },
          },
        }}
      />
      <Box
        sx={{
          position: "absolute",
          bottom: "-25%",
          left: "20%",
          width: 520,
          height: 520,
          borderRadius: "50%",
          background: `radial-gradient(circle, ${ACCENT_HEX.teal.main}26 0%, transparent 70%)`,
          animation: "drift3 30s ease-in-out infinite",
          "@keyframes drift3": {
            "0%, 100%": { transform: "translate(0, 0) scale(1)" },
            "50%": { transform: "translate(30px, -50px) scale(1.05)" },
          },
        }}
      />
    </Box>
  );
}

export function Landing() {
  const theme = useTheme();
  const shops = useShops();
  const featured = shops.slice(0, 3);
  const prefersReducedMotion = useReducedMotion();

  const heroContainer = staggerContainer(prefersReducedMotion ? 0 : 0.12);

  return (
    <Box>
      <Box
        component="section"
        sx={{
          position: "relative",
          minHeight: { xs: "auto", sm: "88vh" },
          display: "flex",
          alignItems: "center",
          overflow: "hidden",
          pt: { xs: 10, sm: 0 },
          pb: { xs: 8, sm: 0 },
        }}
      >
        <HeroBackdrop />
        <Container maxWidth="md" sx={{ position: "relative", zIndex: 1 }}>
          <MotionBox
            initial="hidden"
            animate="show"
            variants={heroContainer}
            sx={{ textAlign: "center" }}
          >
            <MotionBox variants={fadeUp}>
              <Chip
                label="An online souq that actually haggles"
                sx={{
                  mb: 3,
                  color: "primary.dark",
                  backgroundColor: (t) => `${t.palette.primary.main}1a`,
                  border: (t) => `1px solid ${t.palette.primary.main}40`,
                }}
              />
            </MotionBox>

            <MotionTypography
              variant="h1"
              variants={fadeUp}
              sx={{ fontSize: { xs: "2.5rem", sm: "4.25rem" }, lineHeight: 1.05 }}
            >
              Every shop here has a{" "}
              <Box
                component="span"
                sx={{
                  backgroundImage: GRADIENTS.hero,
                  backgroundClip: "text",
                  WebkitBackgroundClip: "text",
                  color: "transparent",
                }}
              >
                mind of its own.
              </Box>
            </MotionTypography>

            <MotionTypography
              variant="body1"
              variants={fadeUp}
              color="text.secondary"
              sx={{ mx: "auto", mt: 3, maxWidth: 640, fontSize: "1.125rem" }}
            >
              No fixed prices. Each shop is run by an autonomous agent with its own floor price
              and personality — stubborn, generous, or softer once closing time nears. Open a
              chat and see what you can get.
            </MotionTypography>

            <MotionBox variants={fadeUp} sx={{ mt: 5 }}>
              <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ justifyContent: "center" }}>
                <Button
                  component={RouterLink}
                  to="/shops"
                  variant="contained"
                  size="large"
                  endIcon={<ArrowForwardRoundedIcon />}
                  sx={{
                    borderRadius: 999,
                    backgroundImage: GRADIENTS.hero,
                    boxShadow: theme.shadows[6],
                    "&:hover": { boxShadow: theme.shadows[10] },
                  }}
                >
                  Enter the souq
                </Button>
                <Button
                  component={RouterLink}
                  to="/shops/new"
                  variant="outlined"
                  size="large"
                  sx={{ borderRadius: 999 }}
                >
                  Add your store
                </Button>
              </Stack>
            </MotionBox>
          </MotionBox>
        </Container>

        {!prefersReducedMotion && (
          <MotionBox
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: [0, 8, 0] }}
            transition={{ opacity: { delay: 1, duration: 0.6 }, y: { delay: 1, duration: 1.8, repeat: Infinity, ease: "easeInOut" } }}
            sx={{
              position: "absolute",
              bottom: 24,
              left: "50%",
              transform: "translateX(-50%)",
              color: "text.secondary",
              display: { xs: "none", sm: "flex" },
            }}
          >
            <KeyboardArrowDownRoundedIcon />
          </MotionBox>
        )}
      </Box>

      <Container maxWidth="md" sx={{ pb: { xs: 10, sm: 14 } }}>
        <Box component="section">
        <MotionBox
          {...revealOnScroll}
          variants={staggerContainer(prefersReducedMotion ? 0 : 0.1)}
          sx={{
            display: "grid",
            gap: 4,
            gridTemplateColumns: { xs: "1fr", sm: "repeat(3, 1fr)" },
          }}
        >
          {STEPS.map((step, i) => {
            const Icon = step.icon;
            return (
              <MotionBox key={step.title} variants={fadeUp} sx={{ textAlign: { xs: "center", sm: "left" } }}>
                <Box
                  sx={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: 56,
                    height: 56,
                    borderRadius: "50%",
                    backgroundImage: GRADIENTS.hero,
                    color: "#fff",
                    mb: 2,
                  }}
                >
                  <Icon fontSize="medium" />
                </Box>
                <Typography variant="overline" sx={{ color: "primary.main", fontWeight: 700 }}>
                  Step {i + 1}
                </Typography>
                <Typography variant="h4" component="h2" sx={{ mt: 0.5, fontSize: "1.25rem" }}>
                  {step.title}
                </Typography>
                <Typography color="text.secondary" sx={{ mt: 1 }}>
                  {step.body}
                </Typography>
              </MotionBox>
            );
          })}
        </MotionBox>
        </Box>

        {featured.length > 0 && (
          <Box component="section" sx={{ mt: { xs: 10, sm: 14 } }}>
            <MotionBox {...revealOnScroll} variants={fadeUp} sx={{ textAlign: "center", mb: 5 }}>
              <Typography variant="h2" sx={{ fontSize: { xs: "1.75rem", sm: "2.25rem" } }}>
                Meet a few of the shops
              </Typography>
              <Typography color="text.secondary" sx={{ mt: 1.5, maxWidth: 560, mx: "auto" }}>
                Every stall has a name, a personality, and an opening price it's ready to defend.
              </Typography>
            </MotionBox>

            <MotionBox
              {...revealOnScroll}
              variants={staggerContainer(prefersReducedMotion ? 0 : 0.12)}
              sx={{ display: "grid", gap: 3, gridTemplateColumns: { xs: "1fr", sm: "repeat(3, 1fr)" } }}
            >
              {featured.map((shop) => (
                <MotionBox key={shop.id} variants={fadeUp}>
                  <ShopCard shop={shop} />
                </MotionBox>
              ))}
            </MotionBox>

            <Box sx={{ textAlign: "center", mt: 5 }}>
              <Button
                component={RouterLink}
                to="/shops"
                variant="text"
                endIcon={<ArrowForwardRoundedIcon />}
                sx={{ borderRadius: 999 }}
              >
                See every shop
              </Button>
            </Box>
          </Box>
        )}
      </Container>

      <MotionBox
        {...revealOnScroll}
        variants={fadeUp}
        sx={{
          backgroundImage: GRADIENTS.cta,
          color: "#fff",
          py: { xs: 8, sm: 10 },
          textAlign: "center",
        }}
      >
        <Container maxWidth="sm">
          <Typography variant="h2" sx={{ fontSize: { xs: "1.75rem", sm: "2.25rem" }, color: "#fff" }}>
            Ready to haggle?
          </Typography>
          <Typography sx={{ mt: 1.5, opacity: 0.9 }}>
            No account, no forms — just walk in and name your price.
          </Typography>
          <Button
            component={RouterLink}
            to="/shops"
            variant="contained"
            size="large"
            endIcon={<ArrowForwardRoundedIcon />}
            sx={{
              mt: 4,
              borderRadius: 999,
              backgroundColor: "#fff",
              color: "primary.dark",
              "&:hover": { backgroundColor: "#fff", opacity: 0.92 },
            }}
          >
            Enter the souq
          </Button>
        </Container>
      </MotionBox>
    </Box>
  );
}
