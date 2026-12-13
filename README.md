# جامع ناصر العلوم — Donation Receipt Website

This is a Cloudflare Pages website with a server-side login, logout, D1-backed sessions, and browser-local receipt records.

## Important files
- `_worker.js`: server-side authentication and protected asset routing.
- `login.html`, `login.js`: login screen.
- `index.html`, `app.js`, `style.css`: receipt dashboard and application.
- `assets/receipt.png`: original receipt background.
- `assets/fonts/`: bundled Noto Nastaliq Urdu WOFF2 fonts and OFL license.
- `migrations/0001_init.sql`: D1 schema.

## Cloudflare Pages setup (Dashboard upload)
1. Extract this ZIP. The extracted folder itself contains `_worker.js`, `index.html`, `login.html`, and the other site files at its top level. Do not upload the outer ZIP that contained this project ZIP.
2. In Cloudflare, open **Workers & Pages** → **Create application** → **Pages** → **Drag and drop your files**. Upload this project's ZIP (or the extracted project folder) and deploy it.
3. Open **Storage & Databases** → **D1** and create a database, for example `jamia-receipts`.
4. Open the Pages project → **Settings** → **Bindings** → **Add** → **D1 database**. Set the variable name to exactly `DB`, select the database, save.
5. Open **Settings** → **Variables and Secrets**. Add these as encrypted **Secrets** for the Production environment:
   - `ADMIN_USER`: your chosen login ID.
   - `ADMIN_HASH`: PBKDF2-SHA256 hash in `salt:hash` format (100,000 iterations).
   Do not put a plain-text password or hash in public website files. Do not upload any private credentials file.
6. Save settings, then create a **new deployment** using the same project ZIP. Bindings and secrets must be available to the new deployment.
7. Open `https://YOUR-PROJECT.pages.dev`. The login screen should appear first.

The `_worker.js` file is at the project root and uses the Pages `ASSETS` binding. It explicitly maps `/login` to `/login.html`; logout posts to `/api/logout`, clears the session cookie, and redirects to `/login`.

## D1 schema
The worker creates its two required tables on first request. The SQL migration is also provided at `migrations/0001_init.sql` for reference/manual setup. The required tables are `sessions` and `attempts`.

## Change the password
Generate a new salt and PBKDF2-SHA256 hash on a trusted computer with Node.js 18+:

```bash
node -e "const c=require('crypto'),s=c.randomBytes(16);console.log(s.toString('hex')+':'+c.pbkdf2Sync('YOUR_NEW_PASSWORD',s,100000,32,'sha256').toString('hex'))"
```

Replace the Cloudflare `ADMIN_HASH` secret with the output and redeploy. Keep the plain-text password private. The login ID is controlled by `ADMIN_USER`.

## How to use (Urdu)
1. ویب سائٹ کھولیں؛ پہلے لاگ اِن صفحہ آئے گا۔
2. اپنا یوزر آئی ڈی اور پاس ورڈ لکھیں، پھر **لاگ اِن کریں** دبائیں۔
3. **نئی رسید** میں تاریخ، رسید نمبر، نام، پتہ، رقم، عطیہ کی قسم اور ادائیگی کا طریقہ درج کریں۔
4. **رسید تیار کریں** دبائیں۔ پھر PNG ڈاؤن لوڈ یا واٹس ایپ شیئر کریں۔
5. پرانی رسیدیں **ریکارڈ** میں تلاش کی جا سکتی ہیں۔
6. کام مکمل ہونے پر **لاگ آؤٹ** دبائیں، تصدیق کریں؛ ویب سائٹ دوبارہ `/login` پر لے جائے گی۔

## Data and privacy notes
- Receipt records are stored in `localStorage` in that browser on that device. They are not synchronized to other devices and are lost if browser data is cleared. Back them up separately.
- The login password is never stored in browser storage.
- Use HTTPS (Cloudflare Pages provides HTTPS). Do not publish private credentials.
- The Urdu font is bundled locally, so the interface and receipt text do not depend on Google Fonts or an external font request.
