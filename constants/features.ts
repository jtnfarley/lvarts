// The event lineup field is built but hidden in the post form. Widgets that depend on
// lineups (radioToLive) stay out of the dashboard library until it is switched on.
export const SHOW_LINEUP = false;

// Membership plans and billing are built but hidden: no /pricing or /settings/plan, no plan
// badges, no "Your plan" widget, no checkout, and no plan limits (a page keeps the old cap of
// MAX_PAGE_PEOPLE people). Members stay on Free in the data, so switching on changes nothing stored.
export const SHOW_MEMBERSHIPS = false;
export const MAX_PAGE_PEOPLE = 10;
