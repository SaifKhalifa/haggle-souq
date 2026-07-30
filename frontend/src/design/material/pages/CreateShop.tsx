import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Card,
  CardActionArea,
  Container,
  Radio,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import {
  createShop,
  MENTALITIES,
  ShopValidationError,
  type PersonaId,
} from "../../../lib/createShop";
import { ACCENT_HEX } from "../theme";

interface ListingDraft {
  key: string;
  title: string;
  description: string;
  listPrice: string;
}

function emptyListing(): ListingDraft {
  return { key: crypto.randomUUID(), title: "", description: "", listPrice: "" };
}

export function CreateShop() {
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [tagline, setTagline] = useState("");
  const [listings, setListings] = useState<ListingDraft[]>([emptyListing()]);
  const [personaId, setPersonaId] = useState<PersonaId | "">("");
  const [imageFile, setImageFile] = useState<File | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function updateListing(key: string, patch: Partial<ListingDraft>) {
    setListings((current) => current.map((listing) => (listing.key === key ? { ...listing, ...patch } : listing)));
  }

  function addListing() {
    setListings((current) => [...current, emptyListing()]);
  }

  function removeListing(key: string) {
    setListings((current) => (current.length <= 1 ? current : current.filter((listing) => listing.key !== key)));
  }

  const canSubmit =
    name.trim() !== "" &&
    personaId !== "" &&
    listings.every((listing) => {
      const price = Number(listing.listPrice.trim());
      return listing.title.trim() !== "" && listing.description.trim() !== "" && Number.isFinite(price) && price > 0;
    });

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!canSubmit || submitting) return;

    setSubmitting(true);
    setError(null);
    try {
      const shopId = await createShop({
        name,
        tagline,
        personaId,
        listings: listings.map(({ title, description, listPrice }) => ({ title, description, listPrice })),
        imageFile,
      });
      navigate(`/shops/${shopId}`);
    } catch (caught) {
      const message =
        caught instanceof ShopValidationError || caught instanceof Error
          ? caught.message
          : "Something went wrong. Try again.";
      setError(message);
      setSubmitting(false);
    }
  }

  return (
    <Container maxWidth="md" sx={{ py: 8 }}>
      <Typography variant="h3" component="h1" sx={{ fontWeight: 700 }}>
        Open your store
      </Typography>
      <Typography color="text.secondary" sx={{ mt: 1 }}>
        Name your stall, list your first item, and pick the mentality your haggling agent
        will bargain with.
      </Typography>

      <Box component="form" onSubmit={handleSubmit} noValidate sx={{ mt: 5 }}>
        <Stack spacing={4}>
          <Stack spacing={2}>
            <Typography variant="h6" component="h2">
              Your store
            </Typography>
            <TextField
              label="Store name"
              required
              fullWidth
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Auntie Layla's Textiles"
            />
            <TextField
              label="Tagline (optional)"
              fullWidth
              value={tagline}
              onChange={(event) => setTagline(event.target.value)}
              placeholder="Everyone leaves happy, habibi."
            />
          </Stack>

          <Stack spacing={3}>
            <Box sx={{ display: "flex", alignItems: "baseline", justifyContent: "space-between" }}>
              <Typography variant="h6" component="h2">
                Your listings
              </Typography>
              <Button size="small" onClick={addListing}>
                + Add another item
              </Button>
            </Box>

            {listings.map((listing, index) => (
              <Card key={listing.key} variant="outlined" sx={{ p: 2 }}>
                <Stack spacing={2}>
                  <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 600 }}>
                      Item {index + 1}
                    </Typography>
                    {listings.length > 1 && (
                      <Button size="small" color="error" onClick={() => removeListing(listing.key)}>
                        Remove
                      </Button>
                    )}
                  </Box>

                  <TextField
                    label="Title"
                    required
                    fullWidth
                    value={listing.title}
                    onChange={(event) => updateListing(listing.key, { title: event.target.value })}
                    placeholder="Handwoven Kilim Rug (6x9)"
                  />
                  <TextField
                    label="Description"
                    required
                    fullWidth
                    multiline
                    minRows={3}
                    value={listing.description}
                    onChange={(event) => updateListing(listing.key, { description: event.target.value })}
                    placeholder="A vibrant, hand-loomed wool kilim in warm reds and ochre."
                  />
                  <TextField
                    label="Asking price"
                    required
                    fullWidth
                    type="number"
                    value={listing.listPrice}
                    onChange={(event) => updateListing(listing.key, { listPrice: event.target.value })}
                    slotProps={{ htmlInput: { min: 1, step: "any", inputMode: "decimal" } }}
                    placeholder="220"
                  />

                  {index === 0 && (
                    <Box>
                      <Button component="label" variant="outlined" sx={{ alignSelf: "flex-start" }}>
                        {imageFile ? `Photo: ${imageFile.name}` : "Add a photo (optional)"}
                        <input
                          type="file"
                          accept="image/*"
                          hidden
                          onChange={(event) => setImageFile(event.target.files?.[0] ?? null)}
                        />
                      </Button>
                      <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.5 }}>
                        Only the first item can have a photo for now.
                      </Typography>
                    </Box>
                  )}
                </Stack>
              </Card>
            ))}
          </Stack>

          <Stack spacing={2}>
            <Typography variant="h6" component="h2">
              Agent mentality
            </Typography>
            <Typography variant="body2" color="text.secondary">
              This decides how your agent haggles on your behalf — how fast it concedes and
              how low it will ultimately go.
            </Typography>

            <Box
              role="radiogroup"
              aria-label="Agent mentality"
              sx={{ display: "grid", gap: 2, gridTemplateColumns: { sm: "1fr 1fr" } }}
            >
              {MENTALITIES.map((mentality) => {
                const selected = personaId === mentality.id;
                return (
                  <Card
                    key={mentality.id}
                    variant="outlined"
                    sx={{
                      borderWidth: 2,
                      borderColor: selected ? ACCENT_HEX.rust.main : "divider",
                    }}
                  >
                    <CardActionArea
                      onClick={() => setPersonaId(mentality.id)}
                      sx={{ p: 2, display: "flex", alignItems: "flex-start", gap: 1 }}
                    >
                      <Radio
                        checked={selected}
                        value={mentality.id}
                        name="personaId"
                        tabIndex={-1}
                        sx={{ p: 0, mt: 0.25, color: ACCENT_HEX.rust.main, "&.Mui-checked": { color: ACCENT_HEX.rust.main } }}
                        slotProps={{ input: { "aria-label": mentality.displayName } }}
                      />
                      <Box>
                        <Typography sx={{ fontWeight: 600 }}>{mentality.displayName}</Typography>
                        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                          {mentality.blurb}
                        </Typography>
                      </Box>
                    </CardActionArea>
                  </Card>
                );
              })}
            </Box>
          </Stack>

          {error && <Alert severity="error">{error}</Alert>}

          <Button
            type="submit"
            variant="contained"
            size="large"
            disabled={!canSubmit || submitting}
            sx={{ alignSelf: "flex-start", borderRadius: 999, px: 4 }}
          >
            {submitting ? "Publishing…" : "Publish my store"}
          </Button>
        </Stack>
      </Box>
    </Container>
  );
}
