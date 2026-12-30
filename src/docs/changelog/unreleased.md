---
version: Unreleased
---

## New

### Terms acceptance before a first Explorer card

Tags: Explorer Card, Sign-in

Someone making their first Explorer card now ticks "I am 18 or over and I agree to the Terms of service. I have read the Privacy policy." before the editor opens. Who accepted, when, from where, which version and the words shown are recorded and cannot be changed afterwards. People who already have a card are not asked.

### Terms acceptance on the Get Featured form

Tags: Get Featured, Sign-in

The application form shows the same box above Submit, on the app page and in the Framer component. Someone who already accepted for their Explorer card is not asked again. If the Terms change while the form is open, the box comes back unticked and the answers stay. Publish the Framer component first, then set `TERMS_ENFORCE_GET_FEATURED=true` on the backend to refuse applications without a tick.

## Fixed

### Card links for profiles added by the team

Tags: Explorer Card, Sharing

A profile added in admin, or a Get Featured application approved for someone without a card, got a card with no username, so `travingat.com/c/<username>` showed "page not found". The card now takes the profile's username. An older card still missing one gets it when its live profile is next saved.
