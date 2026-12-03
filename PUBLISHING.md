# Publishing the site

Static site: plain HTML, CSS and JS, no build step. Preview locally:

```bash
python3 -m http.server 8765 --directory ~/Workspace/dariamelnyk-site
```

## Before you commit changes to CSS or JS

Pages link to `site.css`, `scene.js` and the other assets with `?v=<hash>`, so browsers fetch the new file
right away instead of mixing new HTML with a cached old file. After editing anything in `assets/css` or
`assets/js`, update the hashes:

```bash
python3 tools/stamp-versions.py
```

## 1. Buy a domain

Any registrar works (Cloudflare Registrar, Namecheap, Porkbun). Ideas: `dariamelnyk.dev`, `melnyk.dev`, `dariamelnyk.app`.
`.dev` and `.app` require HTTPS, which GitHub Pages provides for free.

## 2. Put the site on GitHub Pages (account `daria-melnyk-developer`)

1. Create a public repository, for example `daria-melnyk-developer/site`, and push this folder to its `main` branch.
2. Repository → Settings → Pages → Source: *Deploy from a branch*, branch `main`, folder `/ (root)`.
3. In the same screen enter your domain under *Custom domain* and save. GitHub adds a `CNAME` file.
4. Turn on *Enforce HTTPS* once the certificate is issued (can take up to an hour).

## 3. DNS records at the registrar

For the apex domain (`dariamelnyk.dev`):

| Type | Name | Value |
|------|------|-------|
| A | @ | 185.199.108.153 |
| A | @ | 185.199.109.153 |
| A | @ | 185.199.110.153 |
| A | @ | 185.199.111.153 |
| CNAME | www | daria-melnyk-developer.github.io |

Check the current list in GitHub's docs ("Managing a custom domain for your GitHub Pages site") before adding them.

## 4. Google Search Console

1. Open https://search.google.com/search-console with the Google account that owns the Play Console developer account (`dnesvitailo@gmail.com`).
2. Add property → **Domain** → enter `dariamelnyk.dev`.
3. Google shows a `TXT` record (`google-site-verification=...`). Add it at the registrar as a TXT record on `@`, wait a few minutes, press Verify.

## 5. Play Console

1. Play Console → Account details → Organization website: enter `https://dariamelnyk.dev`.
2. Press **Verify website**. The request goes to the Search Console owner (you); approve it there.

## 6. After the site is live

- Update the Privacy Policy URL and Support URL in App Store Connect for WattNow and Readly to the new pages
  (`/wattnow/privacy/`, `/wattnow/`, `/readly/privacy/`, `/readly/`). Keep the old `github.io` pages online until the new
  app versions are out, because the apps link to them.
- Set the WattNow App Store link: `WATTNOW_APP_STORE` at the top of `assets/js/site.js`.
- When the Android apps are on Google Play, replace the "Google Play · soon" badges in `index.html` with links.
