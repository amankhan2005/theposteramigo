# The Poster Amigo

Online store for posters in four sizes (A5, A4, A3 and 13 × 19 in), split posters, prints of customers' own photos and polaroid packs. React + Vite frontend, Express + MongoDB backend.

```
client/   React app (shop and admin panel), deployed to Vercel
server/   REST API, deployed to Render
```

## Run it on your computer

You need Node.js 20.19 or newer (22 recommended) and a MongoDB database, either [MongoDB Atlas](https://www.mongodb.com/atlas) (free tier) or a local one.

**1. Set up once**

```bash
cd server
npm install
npm run setup
```

This makes `server/.env`, fills the database, imports your posters and checks the result. It uses MongoDB on this computer. For Atlas, put your own `MONGO_URI` in `server/.env` and run it again. Your admin email and password are in that file.

**2. Start the API** and leave it running. Without it the website has no posters.

```bash
cd server
npm run dev               # http://localhost:5001
```

**3. Start the website** in a second terminal

```bash
cd client
npm install
npm run dev               # http://localhost:5173
```

The admin panel is at http://localhost:5173/admin, or at http://admin.localhost:5173 to try it on its own address the way it runs live.

Only `MONGO_URI`, `JWT_SECRET` and `CLIENT_URL` are needed to start. Without Cloudinary keys, images are saved in `server/uploads`. Without Razorpay keys, checkout offers Cash on Delivery only, so custom prints and polaroid packs cannot be ordered.

## Environment variables

### server/.env

| Variable | What it is |
| --- | --- |
| `MONGO_URI` | MongoDB connection string |
| `JWT_SECRET` | Long random string. Make one with `openssl rand -hex 32` |
| `CLIENT_URL` | Website address allowed to call the API. Separate several with commas |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | From the Cloudinary dashboard. Required in production |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | From Razorpay > Account & Settings > API keys |
| `RAZORPAY_WEBHOOK_SECRET` | The secret you choose when adding the webhook (see below) |
| `RESEND_API_KEY` | From Resend > API keys. Sends order and creator emails. Without it nothing is sent, and while you develop each email is saved in `server/outbox` |
| `MAIL_FROM` | The sender, on a domain verified in Resend, like `The Poster Amigo <orders@theposteramigo.shop>` |
| `MAIL_REPLY_TO` | Where replies go, like `hello@theposteramigo.shop`. Optional |
| `RESEND_WEBHOOK_SECRET` | The signing secret of the Resend webhook (see Go live). Records delivered, bounced and complained |
| `ADMIN_URL` | Optional. The admin panel address used in emails and on labels. Defaults to `https://admin.` + your domain |
| `GOOGLE_CLIENT_ID` | The client ID of your Google OAuth "Web application" client, for Continue with Google. Leave empty to hide the button. No client secret is needed |
| `WHATSAPP_NUMBER` | Country code and number, digits only, like `91XXXXXXXXXX`. Leave empty to hide WhatsApp buttons |
| `ADMIN_EMAIL` | Gets the new order alerts. Separate several with commas. The first is also used by the seed scripts |
| `ADMIN_PASSWORD` | Used only by the seed scripts |
| `PORT` | Defaults to 5001, because macOS uses 5000. Render sets this itself |

### client/.env

These values are public, so never put a secret here.

| Variable | What it is |
| --- | --- |
| `VITE_API_URL` | `https://api.theposteramigo.shop/api` in production. Leave empty locally |
| `VITE_SITE_URL` | `https://theposteramigo.shop` |

## Commands

| Where | Command | What it does |
| --- | --- | --- |
| server | `npm run dev` | Start the API and restart on changes |
| server | `npm test` | Test prices, offers, money totals, invoice numbers and cart merging |
| server | `TEST_MONGO_URI=mongodb://127.0.0.1:27017/tpa-test npm run test:db` | Test order emails (each sent once), invoice numbering, payments and retries on a throwaway database. The name must contain "test"; it is emptied |
| server | `npm run setup` | First-time setup. Safe to run again |
| server | `npm run import-new` | Import the pictures in `posters/new` as drafts (see below) |
| server | `npm run import-polaroids` | Add the pictures in `posters/polaroids` as polaroid samples (see below) |
| server | `npm run analyse` | Work out colours, vibes and print quality of posters that do not have them |
| server | `npm run check-shop` | Count the posters in each category and look for missing images or hidden posters |
| server | `npm run seed` | Add missing settings and policy pages. Safe to run again |
| server | `npm run import-posters` | Add your poster images from the posters folder (see below) |
| server | `npm run create-admin` | Create the admin, or reset that admin's password |
| client | `npm run images` | Make the web sizes of the room photos (see below) |
| client | `npm run build` | Build the website into `client/dist`. Stops if there is an emoji in the code |
| both | `npm run check-emoji` | Look for emoji in the client and server code. The site uses lucide-react icons only |

## Add your posters

`npm run import-posters` reads the poster folder in this project and adds each design to the shop, with its title, category and an A4 crop. Every design can be ordered in all four sizes. The shop has no sample designs. It is safe to run again: posters already in the shop are left alone.

Titles, categories and which files to skip are listed in `server/seed/posters.js`. The command prints every skipped file and every image that is too small to print sharply.

### Add new posters in bulk

1. Put the pictures in `posters/new` and run `npm run import-new` in `server`.
2. Open Admin > Review imports. Check the titles and categories, then publish.

Nothing is shown in the shop before you publish it. The command leaves out pictures that are already in the shop, also when they have another name or size. It makes every picture A4, checks how sharp it prints, and moves the file to `posters/imported/<category>/`. Files are never deleted, and `posters/imported/moved-files.json` lists where each one went. Pictures it does not know become "Uncategorised" drafts. Titles and categories that were decided by hand are in `server/seed/new-posters.js`.

### Polaroid samples

Put pictures in `posters/polaroids` and run `npm run import-polaroids` in `server`. They are only examples on the home page and the polaroids page, with a "Sample" label. They never become products. The files move to `posters/polaroids/imported/` and are never deleted. Add, hide, reorder or remove them in Admin > Polaroid samples. While there are fewer than four, the shop shows placeholders.

### Posters not showing?

1. Is the API running? The website shows a message at the top if it is not.
2. Run `npm run check-shop` in `server`. It lists every category with its posters and prints `PROBLEM` next to anything wrong.

If you add Cloudinary keys later, run `npm run import-posters` again to move the pictures there.

### Collections and categories

Collections are the big groups, such as Cars. Categories are inside them, such as JDM. A poster has one main category and can also be shown in others.

- **Admin > Collections**: add, rename, reorder by dragging, merge, change the cover. The order is used for the menu and the tiles on the home page. The first four with "Direct link" are in the menu bar. The others are in the Shop menu.
- **Admin > Categories**: the same for categories. Drag one to another collection to move it.
- After a merge, old links open the new page. Anything without posters in the shop is hidden.
- Covers are picked by themselves: the sharpest and most colourful poster. Choose another one with Edit.

Lists start with pinned posters (tick "Pinned to the front" on a product), then the sharpest, then the newest. Posters of the same colour are kept apart. The rules are in `server/utils/arrange.js`. The vibes (dark, colourful, minimal, pastel, black and white) come from the picture, in `server/utils/analyse.js`.

### Change the colours or logo

Colours are all in `client/src/theme.js`. Change one there and the shop, admin panel, pop-up messages and Razorpay window follow. `client/index.html` repeats one of them, the browser bar colour (`theme-color`). Yellow is a background with black text on it. White text on yellow, or yellow text on white, cannot be read.

Logo files are in `client/public/brand`. Replace a file, keep its name, and it changes everywhere.

| File | Used for |
| --- | --- |
| `logo.svg` | White backgrounds: the header |
| `logo-light.svg` | Black backgrounds: the footer and the admin sidebar |
| `favicon.svg`, `favicon-32.png` | Browser tab |
| `apple-touch-icon.png` (180 × 180) | iPhone home screen and the Razorpay window |
| `og-image.jpg` (1200 × 630) | Preview when a link is shared |

### Change the room photos

Replace the file, then run `npm run images` in `client`.

| Where it shows | File in `client/src/assets` |
| --- | --- |
| Home page banner | `hero/hero-bg.jpg` |
| Banner on phones (optional) | `hero/hero-bg-mobile.jpg`. Without it, phones get the poster wall cut from the main photo |
| "Build your wall" | `sections/build-your-wall-bg.jpg` |
| "Your photo, as a poster" | `sections/custom-print-bg.jpg` |
| Wall behind every poster preview | `mockups/wall-bg.jpg` |

1920px wide or more looks sharpest.

- **Banner.** The text is dark and sits on the left, so use a photo with a light, empty wall there. The `--hero-` values in `client/src/index.css` hold the wall colour, the shape of the photo and where the posters start.
- **Wall preview.** After changing `wall-bg.jpg`, open `client/src/config/mockup.js` and set the photo's size in pixels, the real width of the wall in inches and where the poster hangs. Posters are drawn to scale from those numbers.

### Choose what the home page shows

Admin > Home layout sets the order of the sections and hides the ones you do not want. What is inside them:

| Where it shows | What to change |
| --- | --- |
| Shop by collection | Every collection that has posters, in the order of Admin > Collections |
| Rows of posters | Tick "Row on the home page" on a collection or a category. The lowest position comes first |
| The gallery wall (Aesthetic) | Tick "Own section on the home page" on one collection |
| New posters, and the page `/new` | The posters you published last. `/new` has everything from the last 30 days |
| Custom polaroids | Admin > Polaroid samples |
| Questions | Admin > FAQ, the questions with the house icon switched on |
| Best sellers, and the first posters in each tile and row | Edit a poster and tick "Best seller" |
| Split posters | Appears when the shop has at least one split poster. So do its menu links |

## Go live

1. **MongoDB Atlas.** Create a cluster and a database user, then allow Render's outbound IP addresses under Network Access. Copy the connection string and add a database name, like `...mongodb.net/theposteramigo`.
2. **Cloudinary.** Create an account and copy the three keys.
3. **Render (API).** Choose New > Blueprint and pick this repository. `render.yaml` sets everything up and asks for your keys. Add the custom domain `api.theposteramigo.shop`. A free Render plan also works, but it sleeps when idle, so the first visitor can wait up to a minute.
4. **Seed the live database.** Put the live `MONGO_URI` and Cloudinary keys in your local `server/.env`, then run `npm run seed` and `npm run import-posters` once.
5. **Vercel (website).** Import the repository, set the root directory to `client`, and add both `VITE_` variables. Add the domains `theposteramigo.shop`, `www.theposteramigo.shop` and `admin.theposteramigo.shop`, all to this same project. For the admin one, add the CNAME record Vercel shows (name `admin`) at your DNS provider.
6. **Razorpay.** Under Payment Capture, turn on automatic capture. Then add a webhook:
   - URL: `https://api.theposteramigo.shop/api/webhooks/razorpay`
   - Events: `payment.captured` and `order.paid`
   - Secret: any long random string, also saved as `RAZORPAY_WEBHOOK_SECRET` on Render

   The webhook confirms the order even if the customer closes the page right after paying by UPI.
7. **Google sign-in.** In Google Cloud Console > APIs & Services > Credentials, open your OAuth client ID (type Web application). Under Authorized JavaScript origins add `https://theposteramigo.shop`, `https://www.theposteramigo.shop`, `https://admin.theposteramigo.shop`, `http://localhost` and `http://localhost:5173`. No redirect URI is needed: the button uses Google's pop-up, which hands the signed token straight to the page. Put the client ID in `GOOGLE_CLIENT_ID` on Render.
8. **Resend (emails).** Add the domain `theposteramigo.shop` in Resend > Domains and add the DNS records it shows (DKIM, and SPF and MX for its `send` subdomain) at your DNS provider. When it says Verified, create an API key with "Sending access" and save it as `RESEND_API_KEY` on Render, with `MAIL_FROM`, `MAIL_REPLY_TO` and `ADMIN_EMAIL`. Then add a webhook in Resend > Webhooks:
   - URL: `https://api.theposteramigo.shop/api/webhooks/resend`
   - Events: `email.delivered`, `email.bounced`, `email.complained`
   - Copy its signing secret into `RESEND_WEBHOOK_SECRET` on Render
9. **Place a test order** with Razorpay test keys before you switch to live keys.

The website, admin and API must share the same main domain. Login cookies will not work between, say, `something.vercel.app` and `something.onrender.com`. If the API address changes, update `client/vercel.json` too.

## How things work

**Prices.** Each poster uses the standard price for its type from Admin > Settings, unless you give it its own price. The server works out every total from the database. The browser sends only product IDs and quantities.

**Combo offers** are in Admin > Settings, one list for single posters and one for split sets. They are counted apart, so a poster never makes a set free. The arrows set the order on the product page, and one offer can be the "Best value". The cart picks the mix that frees the most, and the lowest-priced ones are free. Customers' own photos count with the single posters. The rules are in `server/utils/pricing.js`.

**Prices.** There are four sizes, and each has one price, the same for your posters and for customers' own photos. Split sets come as 3 × A4, 3 × A3 and 3 × 13 × 19. A split size with no price is not sold. Change them all in Admin > Settings. Orders already placed keep the price they were placed at. To rename a size or change its inches, edit `server/utils/sizes.js` and `client/src/config/mockup.js`.

**Old prices and the Sale badge.** Each size can have an old price in Settings, and a product can have its own in its form (0 means never on sale). It is only shown when it is higher than the price. Use a price you really sold at: made-up old prices are against Indian consumer rules.

**Delivery is free, and there is a minimum order** (Admin > Settings). It is measured on what is left to pay after offers. The cart shows how much is missing, and the server refuses smaller orders. Write `{{minimum order}}` in the announcement bar or a policy page to show the current amount.

**Customers' own photos.** The home page section and the Custom Print page are the same tool (`client/src/components/custom`). The original is uploaded when the customer adds it to the cart. Cloudinary stores it as a private file that only opens through a signed link. Admin > Orders shows the exact part to print, with a link to the original and, once Cloudinary is set up, a turned and cropped print file. These orders cannot use Cash on Delivery, so they need Razorpay keys.

**Custom polaroids.** The size of a pack, its price, the print size and the captions are in Admin > Settings. A pack counts towards the minimum order but never towards offers, and it has to be paid online. The server checks that every pack is complete. In Admin > Orders, "Download print sheets" makes A4 PDFs with cut marks, captions, filters and the order ID, and "Download originals" gives a ZIP. Print the sheets at 100%, not "fit to page". iPhone photos (HEIC) are turned into JPG in the customer's browser.

**Customers' photos are deleted** 7 days after the upload if they were never ordered, and 60 days after delivery. The API does this by itself once a day, for polaroids and custom posters. The privacy policy says the same, so change both together. The days are in `server/utils/cleanup.js`.

**FAQ and policy pages** can use values from Settings, such as `{{minimum order}}` or `{{pack price}}`. The editor lists all of them. A question that needs a value you have not filled in, such as the paper, is hidden until you do.

**Creator applications** are in Admin > Creator applications. Only admins can open them. The same email or phone number can apply once every 30 days. The emails for Approved and Rejected are written, and switched on, in Admin > Settings.

**Pincodes.** Checkout fills in the city and state from `server/data/pincodes.json`, a list made from India Post data. Nothing is sent to another company. If a pincode is missing, the customer types the city and state.

**Animations** share one set of times and one curve, in `client/src/utils/motion.js` and `client/tailwind.config.js`. Visitors who ask their device for less motion get none.

**Changing an older shop.** The first time the API starts after this update, it sets the new prices, the minimum order and the new policy sentences, but only where the old defaults were never edited.

**Single and split versions.** They are separate products because the artwork is a different shape. Link them with "Same design as" in the product form, and the product page shows a format switch. For a split poster, upload one wide image and the shop cuts it into three panels.

**Admin panel.** It lives at `https://admin.theposteramigo.shop`, from the same Vercel project as the shop. `/admin` on the shop sends you there. It shows only the admin login and panel, tells search engines not to index it (a `noindex` tag and an `X-Robots-Tag` header), and has its own `robots.txt` that blocks everything. Logged-in customers who are not admins see "You don't have access". Locally and on `*.vercel.app` previews it stays at `/admin`.

**Orders.** Admin > Orders can search by order ID, name, phone, email or poster code, and filter by status, payment, method, source and dates. Tick orders to mark them packed or shipped, print labels, download invoices as a ZIP, or export CSV or Excel. An order moves New, Confirmed, Printing, Packed, Shipped, Delivered, or Cancelled or Returned, and its timeline keeps who did what and when. Marking it Shipped asks for the courier and tracking. Payments are a list: record each payment or refund with its method, and the order shows what is paid and what is still due. Cash on Delivery is recorded as paid when the order is marked Delivered.

**New order** (Admin > New order) is for orders from Instagram, WhatsApp or in person. Find the customer or type them in (the pincode fills in the city and state), add posters by name or code, a customer's photo, or any other line with its own price. Offers apply by themselves; you can type the discount instead, add an extra discount or a delivery charge. Pick the source (the list is in Settings) and the payment. Saving makes the invoice and, if there is an email, sends the confirmation. Orders can be edited until they ship; each edit is logged and makes a new version of the invoice.

**Order emails.** Customers get Order confirmed (with the invoice PDF), Shipped, Delivered, and Cancelled or Refunded. You get a "New order" alert at `ADMIN_EMAIL`. Each one goes once per order, however often a status is set. A failed send is tried again after 1, 5 and 15 minutes; after that it shows in Admin > Emails and on the dashboard with a Retry button. "Send email" on an order shows a preview with that order's real details and can send any of them again, or your own message. The texts under the order details (next steps, poster care, review link) are in Admin > Settings. The templates are in `server/utils/orderEmails.js`.

**Invoices** are numbered per financial year: `TPA/2026-27/0001`, starting again at 0001 each April. A number is never reused, also when an order is cancelled. Your business name, address and contact come from Admin > Settings > Business; the GST lines appear only if you fill in a GSTIN. Customers can download theirs from Your orders.

**Labels.** 4 × 6 inch (one per page, for thermal printers) or A4 with four per sheet. Each has the address with a large pincode, a barcode and a QR code of the order, the item count, a COD amount or PREPAID, and the courier and tracking once known. Tick "Packing slip" to add a checklist page. After printing, the panel asks whether to mark the orders Packed.

**Money.** Admin > Finance counts order revenue by itself, from payments on the day they were received (refunds count against it). Add other revenue (events, wholesale) and expenses with a category and a receipt photo or PDF. Receipts are stored privately and open through a link that lasts 5 minutes. An expense can repeat every month. Reports show revenue, expenses, profit, orders, average order and unpaid money for any period, with charts and tables, and export to CSV or Excel. Every change to money, orders or emails is in Admin > Activity log.

**Cart on every device.** Logged-in customers have their cart saved on the server. Logging in merges the cart from this device (the same poster and size keeps the higher quantity). Posters that were removed from the shop drop out with a notice. Guests keep their cart in the browser only. Polaroid packs stay on the device where they were made.

**Online orders** exist before they are paid. Unfinished ones are kept out of the order list, stats and print queue. See them under Orders > Unpaid online.

**Link previews.** WhatsApp and Instagram do not run JavaScript, so `client/vercel.json` sends their bots to `/share/product/:slug` on the API, which returns the right title, price and picture.

**Policy pages** are edited under Admin > Pages. The supplied text is a starting draft. Check it against how you really work before you apply to Razorpay.

## Good to know

- There is no "forgot password" link yet.
- `npm audit` in `server` reports moderate issues inside MJML's command-line tools. The shop only uses MJML to turn its own templates into HTML, never on outside input.
- `npm audit` reports issues in React Router 6 that are fixed only in version 7. They need a site to navigate to addresses taken from outside input, which this one never does.
