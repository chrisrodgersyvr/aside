# What was cut from Aside, and why

Aside exists to record a walkthrough, have it transcribed, and share it with the right people. Anything that does not serve that was removed from the code, not hidden with styling. The size of the web app went from about 1,680 source files to about 300, and the route list from about 280 routes to 36.

## Kept

Sign-in by emailed code (invite-only, Chris and AD), the library (with folders and archive), recording in the browser (screen, window or tab, plus camera and microphone), uploading an existing video file, the video page (player, transcript with click to seek, captions, first spoken sentence as the title), sharing and permissions (only you, anyone with the link, specific people, link expiry, allow download, stop sharing, copy link), the page link recipients see, settings (name, photo, invite someone), and the three emails: sign-in code, "sent you an aside", workspace invite.

## Removed from the app

| What | Why |
| --- | --- |
| Marketing site: home, pricing, features, about, FAQ, testimonials, download, "loom alternative" and the other SEO pages, tools, blog, changelog, docs, self-hosting page, terms and privacy pages, sitemap | Aside is private. Nobody needs a sales site. |
| Billing, checkout, Stripe, Pro plan, upgrade prompts, usage meter, free plan limits (recording length, shareable link quota) | There is nothing to buy. Everything is unlocked. |
| Organizations and teams UI: organization switcher, organization settings, members and roles, custom domain, SSO, SCIM, integrations, preferences, security, billing | Two people. One personal workspace sits behind the scenes because every video needs an owner workspace, but there is no screen for it. Inviting AD lives in Settings. |
| Spaces | Same reason. |
| Analytics dashboard, view charts, analytics tracking beacon, third party analytics (OpenPanel, Dub, Tinybird use, Sentry) | Not needed, and nothing should phone home. |
| Comments, replies, reactions, emoji toolbar, video and audio comments, comment notifications and emails | Not part of record, transcribe, share. Recipients cannot reply (Chris decided this on Nov 30). |
| AI summaries, chapters, AI chat, AI title generation | Only the transcript and the first-sentence title are wanted. |
| Video editor (trim, cut, edit transcript), duplicate, move to space, custom thumbnails, call-to-action buttons, "up next", password protection | Not asked for. Password protection was replaced by the specific-people sign-in. |
| Embeds, public collections, oEmbed, developer API, SDK, webhooks, MCP, CLI, Slack integration, Infra product, credits | Not part of the product. |
| Desktop app and mobile app support: desktop upload and segment recovery, mobile API, native release endpoints, push notifications, "download the app" prompts | Aside is web only for now. |
| Chrome extension prompts, Loom import and migration, paste to import, import pages | Not asked for. |
| Onboarding tours and the sign-up flow | Accounts are invite-only. A new person's name defaults from their email and can be changed in Settings. |
| Passkeys, Google, Apple, SSO and OIDC sign-in, Google One Tap, CLI and API keys, notification preference pages, language and theme switching | Only the email code is needed. |
| Cron endpoints, admin tools, takedown tools, referral and affiliate code | Nothing runs them. |
| Transactional emails: feedback, first view, first shareable link, new comment, passkey added or removed, payment failed, signed BAA, Infra emails, Loom migration, messenger support, download link, email change, account security code | Only the three emails above are needed. |
| About 40 Cap images, illustrations, logos and fonts in `public/` | Brand is Aside. |
| Sentry, OpenPanel, Vercel analytics code and configuration, the Vercel firewall rate limit call (the local fallback is used directly) | No third parties. |
| About 480 unit tests whose subject was deleted | Their code is gone. The remaining 3,000 tests pass. |

## Behaviour changes worth knowing

- Viewer downloads are off unless the owner turns on Allow download.
- Stopping sharing makes the video private and the old link stops working for everyone else.
- The recorder redirects to the video page in the same tab when the upload finishes (a new tab gets blocked by browsers).
- The session cookie is only marked Secure and cross-site when the address is https. Before this change it could not sign in over plain http (a bug that would have locked Chris out on the Tailscale address).
- Video titles default to "Recording - date" until the transcript supplies the first spoken sentence.

## Not removed, on purpose

- The AGPL notice in the footer ("Aside is built on Cap") and the licence files. They are required.
- The shared backend packages (`packages/web-backend`, `packages/database`, `packages/ui`). Their services for removed features are no longer reachable from any page or route, but the database schema and migrations are untouched so a future change does not need a migration. A later pass can trim them.
- A few strings in code paths that no route reaches any more (for example developer API error text mentioning cap.so).
- The npm packages for removed features are still in `package.json` (Stripe, Sentry, OpenPanel and similar). They are not imported. Removing them changes the lockfile and was left for a separate change.
