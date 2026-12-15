# Start here: your own portfolio in about 15 minutes

This guide is for anyone, including people who have never written code. You will get your own copy of this site, put it online for free, and fill it in from a page in your browser.

[বাংলায় পড়ুন](START-HERE.bn.md)

## What you need

- A **GitHub** account (free): https://github.com/signup
- A **Vercel** account (free). Sign up at https://vercel.com/signup with **Continue with GitHub**, so the two are linked.

## Step 1: Copy and deploy (one click)

1. Open the [README](../README.md) and click **Deploy with Vercel**.
2. Vercel asks you to name the new repository. Keep **Create private Git repository** ticked. A private repository keeps the messages people send you private.
3. Vercel asks for **ADMIN_PASSWORD**. Type a password of at least 8 characters. You will use it to log in to your admin panel, so keep it somewhere safe.
4. Click **Deploy** and wait two or three minutes. When it says it is done, click the preview to open your new site.

> Prefer doing it by hand? On this repository's GitHub page click **Use this template → Create a new repository**, choose **Private**, then in Vercel click **Add New… → Project**, import that repository, and add `ADMIN_PASSWORD` under **Environment Variables** before deploying.

## Step 2: Let the admin panel save (GitHub token)

The admin panel saves your changes back to your repository. For that it needs a key from GitHub, called a token. It only opens your portfolio repository, nothing else.

1. On GitHub, click your profile picture (top right) → **Settings**.
2. At the bottom of the left menu, click **Developer settings** → **Personal access tokens** → **Fine-grained tokens** → **Generate new token**.
3. Fill in:
   - **Token name:** for example `portfolio admin`.
   - **Expiration:** pick a date. When it runs out, make a new token the same way.
   - **Repository access:** **Only select repositories**, then pick your portfolio repository.
   - **Permissions → Repository permissions:** set **Contents** to **Read and write**, and **Issues** to **Read and write**. Leave everything else as it is.
4. Click **Generate token** and copy it. GitHub shows it only once.
5. In Vercel, open your project → **Settings** → **Environment Variables**. Add:
   - **Key:** `GITHUB_TOKEN`
   - **Value:** the token you copied
   - Keep **Production** ticked. Click **Save**.
6. Settings only apply to new deploys. Go to **Deployments**, click **⋯** next to the top one → **Redeploy**, and wait a minute or two.

Never paste the token anywhere else, and never send it to anyone.

## Step 3: Make it yours

1. Open `your-site-address/admin` (for example `https://my-portfolio.vercel.app/admin`) and log in with your password.
2. The bar at the top should say **saves to GitHub**. If it says something else, see the table below.
3. Go through the tabs:
   - **Intro & about:** your handle (the logo), name, headline, intro, roles, stats, portrait, the card behind the glass portrait, and your bio.
   - **Projects:** your work, with screenshots.
   - **Links & contacts:** email, WhatsApp, GitHub and other links.
   - **Services & lab:** what you offer, your tools, the lab and the game preview.
   - **My APIs** and **My skills:** your own additions to the `/apis` and `/skills` pages.
   - **Inbox:** messages people send through the contact form.
4. Click **Save changes**. Your site updates in about 1–2 minutes.

Images you upload are resized in your browser before saving. A portrait works best at 4:5 (about 1200 × 1500), project screenshots at 16:10.

## If something is not right

| What you see | What to do |
|---|---|
| "The admin panel is off" | `ADMIN_PASSWORD` is missing or shorter than 8 characters. Fix it in Vercel → Settings → Environment Variables, then redeploy. |
| "Saving is not set up yet" | `GITHUB_TOKEN` is missing. Do Step 2, then redeploy. |
| "Could not load the content" | The token cannot open your repository. Make a new token with your portfolio repository selected and **Contents: Read and write**. |
| The inbox says it is off | Your repository is public. In GitHub → your repository → **Settings** → **Danger Zone** → **Change visibility**, make it private. |
| "The site content changed since you opened this page" | It was saved somewhere else (another tab, for example). Copy what you typed, reload, and save again. |
| My change is not on the site | Wait two minutes and reload. In Vercel → **Deployments** you can see if a deploy is still building or failed. |
| Login stopped working | A login lasts a week. Log in again. If you changed the password in Vercel, redeploy first. |

## Optional

- **Your own domain:** Vercel → your project → **Settings** → **Domains**. Then set `NEXT_PUBLIC_SITE_URL` to that address (for example `https://yourname.com`) and redeploy.
- **Email for each message:** the contact form stores messages in the Inbox. To also get an email, see "Admin panel and inbox" in the [README](../README.md).
- **Things only code can change:** the lab's images and video, the 3D hologram and the Services robot. The README section "Make it yours" lists where they are.
