# The new admin panel

The Angular panel that replaces the Blazor one (`../Carnesia`) module by module. The Blazor panel stays in use until every module is here.

Every module of the menu is here: till, orders, products, warehouse, deliveries, courier parcels, customer support, offers, website, customers, accounts, reports and staff. Who runs the system also sees the merchants and their bills.

It is built on Angular 22, Angular Material and the layout ideas of the free template [ng-matero](https://github.com/ng-matero/ng-matero) (MIT, see `LICENSE.ng-matero`), without its demo pages and the libraries that only those used.

## Run it

Node 22.22 or newer. The API must run on this computer at port 5000, or set `API_URL`.

```
npm ci
npm start              # http://localhost:4200
npm test               # unit tests
npm run lint
npm run build          # dist/browser
```

## Put it on a server

Copy `dist/browser` to any web server. An address that is no file has to answer with `index.html`, and `index.html` and `config.json` must not be cached. The other files have a new name in each release.

`config.json` is read when the page opens, so one build serves every server:

| Name | Meaning |
| --- | --- |
| `apiUrl` | Address of the API. Empty: the same address as the panel, with `/api` and `/Images` passed on to the API. This is the simplest. Another address has to be in the API's list of allowed websites (CORS). |
| `merchant` | The code of the one shop that this panel serves, sent as `X-Merchant`. Empty: one panel for all shops. Everyone types the code of their shop at the login, or follows a link such as `/login?shop=rahim-store`, and new shops can be opened at `/sign-up`. Without a code it is the first merchant. |

It needs the API with `GET /api/v1/admin/products/list`.

## Where things are

| Folder | What |
| --- | --- |
| `src/app/core` | Login, permissions, menu, settings, errors, icons |
| `src/app/theme` | The frame around every page: menu and header |
| `src/app/routes` | One folder for each module, loaded only when it is opened |
| `src/app/shared` | Small parts that several modules use |
| `src/styles` | The three styles (`_tokens.scss`) and the shared look of tables, cards and toolbars |
| `public/i18n` | English and Bengali texts |

**A new module**: add a folder under `routes`, add its route in `app.routes.ts` with `needs('permission')`, and remove `soon` from its line in `core/menu.ts`. The names of permissions are in the API, `RetailSuite.Shared/Security/Permissions.cs`. The API checks them on every call; the panel only hides what a user may not do.

**Styles**: a page uses only names from `_tokens.scss`, such as `var(--pri)`, never a colour. Then it works in all three styles, light and dark. Each user's choice is kept in the browser.

**Login**: the API's token lasts 15 minutes and is renewed by itself. Several open tabs share one renewal.
