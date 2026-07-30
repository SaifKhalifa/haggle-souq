import { Box, Button, Chip, Container, Stack, Typography, useTheme } from "@mui/material";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import KeyboardArrowDownRoundedIcon from "@mui/icons-material/KeyboardArrowDownRounded";
import StorefrontRoundedIcon from "@mui/icons-material/StorefrontRounded";
import ForumRoundedIcon from "@mui/icons-material/ForumRounded";
import HandshakeRoundedIcon from "@mui/icons-material/HandshakeRounded";
import { motion, useReducedMotion } from "framer-motion";
import type { ComponentType } from "react";
import { Link as RouterLink } from "react-router-dom";
import { useShops } from "../../../lib/shops";
import { ShopCard } from "../components/ShopCard";
import { ACCENT_HEX, GRADIENTS } from "../theme";
import { EASE_OUT, fadeUp, revealOnScroll, staggerContainer } from "../motion";
import type { ShopAccent } from "../../../data/types";

const MotionBox = motion.create(Box);
const MotionTypography = motion.create(Typography);

/** One accent per step so the "how it works" row reads as three distinct
 * moments rather than one repeated card — cycles through the same accents
 * used for shop cards so it still feels like one brand. */
const STEP_ACCENTS: ShopAccent[] = ["rust", "gold", "teal"];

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

interface StepCardProps {
  icon: ComponentType<{ fontSize?: "small" | "medium" | "large" }>;
  title: string;
  body: string;
  index: number;
  accent: ShopAccent;
  prefersReducedMotion: boolean;
}

/** A single "how it works" step — a bordered card with its icon badge
 * floating half above the top edge, a huge translucent numeral watermarked
 * behind the copy, and a slow idle bob on the badge so the row never sits
 * perfectly still (skill: ui-ux-pro-max §7 — motion should read as alive,
 * not just present-on-load). */
function StepCard({ icon: Icon, title, body, index, accent, prefersReducedMotion }: StepCardProps) {
  const colors = ACCENT_HEX[accent];

  return (
    <MotionBox
      variants={fadeUp}
      whileHover={prefersReducedMotion ? undefined : { y: -8 }}
      transition={{ duration: 0.3, ease: EASE_OUT }}
      sx={{ position: "relative", height: "100%" }}
    >
      <MotionBox
        aria-hidden
        animate={prefersReducedMotion ? undefined : { y: [0, -7, 0] }}
        transition={{ duration: 3.2 + index * 0.4, repeat: Infinity, ease: "easeInOut" }}
        sx={{
          position: "absolute",
          top: 0,
          left: "50%",
          transform: "translateX(-50%)",
          zIndex: 2,
          width: 64,
          height: 64,
          borderRadius: "50%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "#fff",
          backgroundImage: `linear-gradient(135deg, ${colors.main}, ${colors.dark})`,
          boxShadow: `0 12px 26px ${colors.main}55`,
        }}
      >
        <Icon fontSize="medium" />
      </MotionBox>

      <Box
        sx={{
          height: "100%",
          mt: 4,
          pt: 6,
          pb: 4,
          px: 3.5,
          textAlign: "center",
          position: "relative",
          overflow: "hidden",
          border: "1px solid",
          borderColor: "divider",
          borderRadius: 5,
          backgroundColor: "background.paper",
          boxShadow: 3,
          transition: "box-shadow 250ms ease",
          "&:hover": { boxShadow: 8 },
        }}
      >
        <Typography
          aria-hidden
          sx={{
            position: "absolute",
            top: -6,
            right: 12,
            fontFamily: '"Fraunces", "Georgia", serif',
            fontWeight: 900,
            fontSize: "5rem",
            lineHeight: 1,
            color: colors.main,
            opacity: 0.1,
            userSelect: "none",
            pointerEvents: "none",
          }}
        >
          {index + 1}
        </Typography>

        <Typography
          variant="overline"
          sx={{ position: "relative", color: colors.dark, fontWeight: 700, letterSpacing: "0.08em" }}
        >
          Step {index + 1}
        </Typography>
        <Typography variant="h4" component="h3" sx={{ position: "relative", mt: 0.5, fontSize: "1.25rem" }}>
          {title}
        </Typography>
        <Typography color="text.secondary" sx={{ position: "relative", mt: 1.5 }}>
          {body}
        </Typography>
      </Box>
    </MotionBox>
  );
}

/** Desktop-only connector between two step cards — hidden entirely (not just
 * visually) on mobile so it never reserves a stray grid row. */
function StepConnector() {
  return (
    <MotionBox
      aria-hidden
      variants={fadeUp}
      sx={{
        display: { xs: "none", sm: "flex" },
        alignItems: "center",
        justifyContent: "center",
        color: "text.disabled",
      }}
    >
      <ArrowForwardRoundedIcon sx={{ fontSize: 26 }} />
    </MotionBox>
  );
}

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
          variants={staggerContainer(prefersReducedMotion ? 0 : 0.12)}
          sx={{
            display: "grid",
            alignItems: "center",
            gap: { xs: 7, sm: 2 },
            gridTemplateColumns: { xs: "1fr", sm: "1fr auto 1fr auto 1fr" },
          }}
        >
          {STEPS.flatMap((step, i) => {
            const nodes = [
              <StepCard
                key={step.title}
                icon={step.icon}
                title={step.title}
                body={step.body}
                index={i}
                accent={STEP_ACCENTS[i % STEP_ACCENTS.length]}
                prefersReducedMotion={Boolean(prefersReducedMotion)}
              />,
            ];
            if (i < STEPS.length - 1) {
              nodes.push(<StepConnector key={`${step.title}-connector`} />);
            }
            return nodes;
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
