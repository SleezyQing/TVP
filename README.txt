# TheVigilantProtocol website redesign

## Files
- `index.html` — home page and portfolio landing page.
- `projects.html` — dedicated project archive with category filters.
- `styles.css` — all site styling and responsive layouts.
- `script.js` — mobile navigation, reveal animations, year and project filters.
- `assets/` — add your portrait and downloadable documents here.

## Required assets
Add these files:
- `assets/profile.jpg` — your professional portrait (square or portrait crop works best).
- `assets/CV.pdf` — your current CV.
- `assets/Resume.pdf` — your resume. If you maintain only one document, use one button and remove the other.

The page shows an initials placeholder if `assets/profile.jpg` is missing. The document links will only work after you add the PDF files.

## Deploy locally
Keep the two HTML files, CSS, JS and `assets` folder together. Open `index.html` in a browser, or serve the folder with a local static server. For GitHub Pages, upload the contents of this folder to the root of the repository (or configure Pages to publish this folder).

## Before publishing
1. Confirm your email and all social profile URLs.
2. Replace/add the actual portrait and PDF documents.
3. Verify every project description against the actual repository and evidence.
4. Add links to reports, screenshots, architecture diagrams and source code.
5. Test mobile layout, navigation, downloads and external links.
6. Do not publish private phone numbers, personal documents or sensitive lab data.

## Notes on project claims
The project archive includes work areas already reflected in the supplied site and your project context. Entries marked as documentation in progress are not presented as finished deliverables. Replace those labels with real links only after the evidence is published.


## Secure project management (Supabase)

The project manager is a separate `admin.html` page protected by Supabase Authentication and PostgreSQL Row Level Security (RLS). Project records are stored in a shared database, so projects you publish can appear to every website visitor.

### One-time setup
1. Create a Supabase project at https://supabase.com/.
2. Open the Supabase SQL Editor and run the complete `supabase-setup.sql` file.
3. In Supabase Authentication, disable public sign-ups. Create your own admin account using the Supabase dashboard (do not add a public registration form).
4. Copy your Auth user's UUID from Authentication > Users.
5. In the SQL Editor, add your UUID to the admin allowlist:
   `insert into public.tvp_admins (user_id) values ('YOUR-AUTH-USER-UUID');`
6. Open Project Settings > API. Copy the Project URL and the publishable key (or legacy anon key).
7. Replace the two placeholders in `supabase-config.js` with those values. Never put a `service_role` key, database password, or secret key in website files.
8. Deploy the complete website folder to GitHub Pages.
9. Visit `/admin.html`, sign in with the administrator account, add projects as Draft, review them, and change visibility to Published when ready.
10. Enable multi-factor authentication for the Supabase admin account.

### How the manager works
- Add, view, edit, delete and publish/unpublish project entries.
- Draft entries remain private to the allowlisted admin.
- Public visitors can read only published entries.
- PostgreSQL RLS enforces admin-only writes and draft access; hiding the admin page link is not the security control.
- The database records create/update/delete activity in `project_audit_log`.
- The public projects page loads published records from Supabase. Static sample cards remain as a fallback if Supabase is not configured or the feed cannot load.

### Security notes
- The browser-side publishable/anon key is expected to be public. RLS is the security boundary.
- Never expose a Supabase `service_role` key in HTML, JavaScript, GitHub, or any client-side code.
- Keep admin account recovery secure and enable MFA.
- Do not upload passwords, API tokens, private customer information, or unauthorized assessment evidence as project content.
- This package has not been connected to your Supabase account; you must complete the setup steps before the manager can authenticate or save records.
