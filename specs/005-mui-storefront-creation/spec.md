# Feature Specification: Material UI Theme Toggle & Storefront Creation

**Feature Branch**: `005-mui-storefront-creation`

**Created**: 2026-07-29

**Status**: Draft

**Input**: User description: "using spec-kit and ruflo swarm we need to change the website design to material ui, and add an option to add new stores and choosing the agent mentality, also an option for the users to change between the old design (current) and the new one (material ui)"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Switch between classic and Material UI designs (Priority: P1)

A visitor browsing Haggle Souq wants to see the new Material UI look without losing the option to go back to the design they're used to. They flip a single, always-visible control and the entire site — landing page, shop browsing, shop detail, and the negotiation chat — re-renders in the chosen design. The choice is remembered the next time they visit from the same browser.

**Why this priority**: This is the most visible, lowest-risk change and a prerequisite for safely shipping the Material UI work at all — it lets the redesign go live without forcing it on every visitor.

**Independent Test**: Can be fully tested by loading the site, toggling the design control, confirming every page re-renders in the new design with no loss of function, reloading the browser, and confirming the choice persisted.

**Acceptance Scenarios**:

1. **Given** a first-time visitor with no stored preference, **When** they load any page, **Then** they see the classic (current) design by default.
2. **Given** a visitor viewing any page, **When** they activate the design toggle, **Then** the same page re-renders immediately in the other design with the same content and data.
3. **Given** a visitor who switched to Material UI, **When** they close the tab and revisit the site later, **Then** Material UI is still shown without them having to switch again.
4. **Given** a visitor mid-negotiation in a chat, **When** they toggle the design, **Then** the negotiation conversation and its state are unaffected by the switch.

---

### User Story 2 - Create a new store with a chosen agent mentality (Priority: P1)

A visitor wants to open their own store on Haggle Souq. They provide a store name and description, add at least one listing (title, description, price, optional image), and choose one of the four existing negotiation mentalities (The Stubborn Merchant, The Generous Trader, The Closing-Time Softy, The Fair Broker) that will govern how the bargaining agent behaves for their listings. Once published, their store appears in shop browsing for every visitor, exactly like the pre-existing stores.

**Why this priority**: This is the other headline capability requested and turns the site from a fixed demo catalog into one where visitors can genuinely add supply — it's the other half of the MVP.

**Independent Test**: Can be fully tested by completing the store-creation flow end-to-end, confirming the new store and its listing appear in shop browsing for a different (unauthenticated) visitor, and confirming a negotiation against it behaves according to the chosen mentality.

**Acceptance Scenarios**:

1. **Given** a visitor on the store-creation flow, **When** they submit a store name, at least one listing, and a chosen mentality, **Then** the store is published and appears in shop browsing within a few seconds.
2. **Given** a visitor filling out the store-creation flow, **When** they have not yet selected a mentality, **Then** they cannot submit the form.
3. **Given** a newly created store with an assigned mentality, **When** any visitor negotiates on one of its listings, **Then** the agent's opening price, concessions, and floor behavior match that mentality's existing rules.
4. **Given** a visitor creating a store, **When** they skip the optional listing image, **Then** the listing still publishes and displays a placeholder image instead of a broken one.
5. **Given** a store-creation attempt while offline or when saving fails, **When** the visitor submits the form, **Then** they see an error and their entered data is not lost from the form.

---

### User Story 3 - Browse and negotiate with user-created stores like pre-seeded ones (Priority: P2)

Any visitor browsing the marketplace sees pre-seeded stores and visitor-created stores side by side, with no visible distinction in how they browse, load, or negotiate.

**Why this priority**: Confirms the new persistence path doesn't fork the product experience — without this, User Story 2 would just create stores nobody can find or trust.

**Independent Test**: Can be fully tested by creating a new store, then loading the shop browsing page as a separate/anonymous session and confirming it lists and behaves identically to a seeded store, including in the currently-toggled design.

**Acceptance Scenarios**:

1. **Given** shop browsing has both seeded and visitor-created stores, **When** a visitor views the list, **Then** both kinds appear together with no labeling that suggests one is more "official" than the other.
2. **Given** a visitor-created store, **When** a different visitor's browser (no shared local data) loads it, **Then** the store, its listing, and negotiation all work without requiring any sign-in step beyond the existing anonymous auth.

---

### Edge Cases

- What happens when a visitor toggles the design while a store-creation form is partially filled in? The form's entered values must be preserved across the toggle.
- What happens if a visitor tries to create a store with no listings at all? The system must block publishing until at least one listing is added.
- What happens if a visitor closes their browser mid-creation and returns later? In-progress, unpublished store data is not guaranteed to be recovered (no draft-saving requirement for this MVP).
- What happens if two visitors create stores with the same or a very similar name? Both are allowed to publish; store identity is not based on name uniqueness.
- What happens if the browser's local storage is cleared? The visitor loses their design preference (reverts to classic default) and loses the only record tying them to any store they created (no recovery mechanism exists yet).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST provide a visible, always-accessible control that lets any visitor switch the entire site's presentation between the classic design and the Material UI design.
- **FR-002**: The system MUST remember the visitor's chosen design across page navigations and future visits from the same browser, defaulting to the classic design when no choice has been made yet.
- **FR-003**: Both designs MUST present the same underlying shop, listing, and negotiation data and support the same actions — the toggle changes appearance only, never functionality or content.
- **FR-004**: The system MUST let any visitor create a new store by providing, at minimum, a store name and one listing (title, description, price).
- **FR-005**: The system MUST let a visitor optionally attach an image to a listing at creation time, and MUST show a placeholder image for listings published without one.
- **FR-006**: The system MUST require the store creator to select exactly one agent mentality, from the four existing named mentalities, before the store can be published.
- **FR-007**: The system MUST reject store submissions that are missing a required field (store name, at least one listing, or a selected mentality) and tell the visitor what's missing without discarding their other entered data.
- **FR-008**: Once published, a visitor-created store MUST appear in shop browsing for all visitors, alongside pre-seeded stores, with no functional or navigational distinction between the two.
- **FR-009**: Negotiation behavior on a visitor-created store's listings MUST follow the same rules as the pre-seeded store using the same chosen mentality (opening price relative to list price, concession pace, floor price behavior, walk-away behavior).
- **FR-010**: The system MUST continue to support all pre-seeded (static) stores exactly as they work today, unaffected by the introduction of visitor-created stores.
- **FR-011**: The system MUST prevent a visitor from editing or deleting a store they did not create.

### Key Entities *(include if feature involves data)*

- **Store (Shop)**: A place of business shown in shop browsing. Attributes: name, tagline/description, chosen agent mentality, one or more listings, and (for visitor-created stores only) an identifier tying it to the anonymous visitor who created it. Pre-seeded stores and visitor-created stores are both instances of this same concept, merged together wherever stores are listed.
- **Listing**: An item for sale within a store. Attributes: title, description, list price, optional image.
- **Agent Mentality**: One of exactly four fixed, named negotiation behavior profiles (The Stubborn Merchant, The Generous Trader, The Closing-Time Softy, The Fair Broker) that a store must be assigned; governs how the negotiation agent bargains on that store's listings.
- **Design Preference**: A per-browser choice of classic or Material UI presentation, remembered across visits.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A visitor can switch the entire site between classic and Material UI designs in a single action, with the new design fully rendered in under 2 seconds.
- **SC-002**: A visitor's design choice is still in effect on 100% of return visits from the same browser, until they explicitly change it or clear their browser data.
- **SC-003**: A new visitor can go from starting the store-creation flow to seeing their published store in shop browsing in under 3 minutes.
- **SC-004**: 100% of negotiations against visitor-created stores follow the selected mentality's behavior, indistinguishably from negotiations against a pre-seeded store using the same mentality.
- **SC-005**: 100% of pre-seeded stores continue to browse, display, and complete negotiations correctly after this feature ships, with zero regressions.
- **SC-006**: At least 90% of visitors who start the store-creation flow with all required fields are able to publish successfully on their first attempt (no confusing validation dead-ends).

## Assumptions

- Store persistence: pre-seeded stores remain static JSON as today; visitor-created stores and their listings are stored in a live database added specifically for this feature, since the current "no live database" model has no way to accept new stores at runtime.
- Ownership of a visitor-created store is tied to the anonymous browser identity (the existing anonymous-auth id) that created it; there is no login/account-recovery system, so this is the only ownership boundary available, and it's acceptable to lose the ability to prove ownership if browser storage is cleared, since no edit/delete UI exists yet anyway (FR-011).
- No moderation, review, or approval step exists before a visitor-created store becomes publicly visible — publishing is immediate.
- A store must have at least one listing before it can be published; empty stores are not shown in browsing.
- Listing images for visitor-created stores are supplied by the creator through the app itself at creation time (unlike pre-seeded stores, whose images are seeded out-of-band by the project owner) — a deliberate, narrow exception to the existing "images are never uploaded by end users" rule, scoped only to a visitor's own new store.
- The design toggle is a presentation-layer concern only; it does not require any change to negotiation logic, data models, or the agent backend.
- No limit is placed on how many stores a single visitor may create for this MVP.
