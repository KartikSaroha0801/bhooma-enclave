# Bhooma Enclave — website

The official website for **Bhooma Enclave** (premium residential plots on NH-334, Jwalapur, Haridwar) at **https://bhoomaenclave.in**.

The site is plain HTML, CSS and JavaScript, with no framework and no build step. It is hosted free on **GitHub Pages**.

```
index.html               the whole site (one page with sections)
404.html                 "page not found" page
about/ gallery/ ...      redirects from the old site's URLs to the matching section
assets/css/style.css     design, liquid-glass effect, animations
assets/js/config.js      ← settings you edit (form URL, WhatsApp number)
assets/js/main.js        animations, gallery, lightbox, forms
assets/img/              optimised images (WebP)
assets/brochure/         brochure PDF (compressed for the web)
_setup/                  form backend script (not published, because the folder starts with "_")
CNAME                    tells GitHub Pages the custom domain
```

## Preview locally

Any static file server works, for example:

```bash
python -m http.server 5617 --bind 127.0.0.1
# open http://127.0.0.1:5617
```

---

## 1. Publish on GitHub Pages

1. Sign in to GitHub as **KartikSaroha0801** and create a new **public** repository, for example `bhooma-enclave`. Don't add a README; this folder already has one.
2. Push this folder to it:
   ```bash
   git init -b main
   git add .
   git commit -m "Bhooma Enclave website"
   git remote add origin https://github.com/KartikSaroha0801/bhooma-enclave.git
   git push -u origin main
   ```
3. In the repository, go to **Settings → Pages**. Set **Source** to *Deploy from a branch*, set **Branch** to `main` with folder `/ (root)`, and click **Save**.
4. On the same page, enter **Custom domain** `bhoomaenclave.in` and click **Save**. The `CNAME` file already contains it.
5. Once DNS works (step 2 below), tick **Enforce HTTPS**. GitHub issues the SSL certificate for free, which can take up to an hour.

Every push to `main` republishes the site in about a minute.

## 2. Point the domain at GitHub (DNS)

The domain's DNS is managed at **Hostinger**: its nameservers are `athena.dns-parking.com` and `apollo.dns-parking.com`, and the current site and email are also on Hostinger. Make these changes in **Hostinger hPanel → Domains → bhoomaenclave.in → DNS / Nameservers → DNS records**.

> ⚠️ **Do not touch the email records.** Keep the `MX` records (`mx1.hostinger.com`, `mx2.hostinger.com`), the `TXT` SPF record (`v=spf1 include:_spf.mail.hostinger.com ~all`), and any DKIM/DMARC records. If they are removed, `care@bhoomaenclave.in` stops receiving mail.

First, disconnect the domain from the Hostinger Website Builder (hPanel → Websites → the builder site → disconnect/change domain). Otherwise Hostinger may put its own records back. Then:

| Action | Type | Name | Value |
|---|---|---|---|
| Delete | A | @ | `2.57.91.27`, `84.32.84.89` (current Hostinger builder) |
| Delete | AAAA | @ | the two `2a02:4780:…` addresses |
| Delete | CNAME | www | `connect.hostinger.com` |
| Add | A | @ | `185.199.108.153` |
| Add | A | @ | `185.199.109.153` |
| Add | A | @ | `185.199.110.153` |
| Add | A | @ | `185.199.111.153` |
| Add | AAAA | @ | `2606:50c0:8000::153` |
| Add | AAAA | @ | `2606:50c0:8001::153` |
| Add | AAAA | @ | `2606:50c0:8002::153` |
| Add | AAAA | @ | `2606:50c0:8003::153` |
| Add | CNAME | www | `kartiksaroha0801.github.io` |

DNS changes usually take effect within 30 minutes and can take up to 24 hours. To check:

```bash
nslookup bhoomaenclave.in 8.8.8.8      # should list the 185.199.x.153 addresses
nslookup www.bhoomaenclave.in 8.8.8.8  # should show kartiksaroha0801.github.io
```

**Recommended: verify the domain.** This stops anyone else from claiming it on GitHub Pages. Go to GitHub → your avatar → **Settings → Pages → Add a domain** and enter `bhoomaenclave.in`. GitHub shows a `TXT` record named `_github-pages-challenge-KartikSaroha0801`; add it in Hostinger DNS, then click **Verify**.

---

## 3. Form submissions

GitHub Pages only serves files and can't run code, so enquiries go to a free **Google Apps Script** in your own Google account. Each enquiry:

* is added as a row in a **Google Sheet** (name, phone, email, plot size, visit date, message, ad source/UTM, plus a *Status* column for follow-up)
* is **emailed** to `care@bhoomaenclave.in`, with *Call* and *WhatsApp* links for the lead

Both forms use this: **Request plot details** and **Download brochure**.

### One-time setup (about 5 minutes)

1. Go to <https://sheets.new> and name the sheet **Bhooma Enclave — Website Leads**.
2. Open **Extensions → Apps Script**, delete the sample code, and paste in all of [`_setup/google-apps-script.gs`](_setup/google-apps-script.gs). To notify more people, change `NOTIFY_EMAILS` at the top (separate addresses with commas). Save.
3. Select the function **`testSetup`** and click **Run**, then approve the permissions. Google warns that the app is unverified because it is your own script: click *Advanced → Go to project*. A "Test Lead" row should appear in the sheet, and the test email should arrive.
4. Click **Deploy → New deployment → ⚙ → Web app**:
   * *Execute as:* **Me**
   * *Who has access:* **Anyone**
   * Click **Deploy** and copy the **Web app URL**, which ends in `/exec`.
5. Paste that URL into [`assets/js/config.js`](assets/js/config.js):
   ```js
   FORM_ENDPOINT: "https://script.google.com/macros/s/AKfycb.../exec",
   ```
   Then commit and push.

If you later change the script, use **Deploy → Manage deployments → Edit → Version: New version**. That keeps the same URL.

Until `FORM_ENDPOINT` is set, the forms open **WhatsApp** to +91 75500 77500 with the enquiry already typed in, so no lead is lost.

**Spam protection:** the forms have a hidden honeypot field, check the input in the browser and again in the script, and block repeat submissions from the same number within 2 minutes.

---

## Editing content

* **Phone, WhatsApp, brochure:** edit `assets/js/config.js`. The phone number also appears as text in `index.html`; search for `75500`.
* **Text:** edit `index.html`. Each section is marked with a comment such as `<!-- ============ LOCATION ============ -->`.
* **Images:** add a WebP to `assets/img/` and point the `<img>` at it. Keep files under about 300 KB.
* **Brochure:** replace `assets/brochure/Bhooma-Enclave-Brochure.pdf` with a file of the same name.
