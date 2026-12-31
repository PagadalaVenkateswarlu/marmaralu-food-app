# Operational search and exports

## Search

Order, product and customer search use bounded Supabase RPC pagination. The
owner/staff UI debounces text input and never downloads an unbounded database
table. Search responses include total count, offset and limit.

Order search is scoped by shop and supports order reference, customer name,
verified phone, status, pickup date, product and payment state.

## CSV exports

The export RPC limits results to 5,000 rows and enforces permission checks:

- orders: `view_orders` or `manage_orders`
- inventory: `view_inventory` or `manage_inventory`
- customers: `view_customers` or `manage_customers`
- report exports continue to use the server-side financial report

CSV cells are quoted when needed and formulas beginning with `=`, `+`, `-`,
`@`, tab or carriage return receive a leading apostrophe. Sensitive customer
exports create `operational_data_export` audit events.
