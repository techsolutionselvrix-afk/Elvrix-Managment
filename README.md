# Elvrix Management

## Member accounts

For real sign-in, set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and the server-only `SUPABASE_SECRET_KEY` in the ignored `.env.local` or deployment environment. Restart development or rebuild after changing configuration. Never prefix the secret key with `NEXT_PUBLIC_`.

Use an existing active founder login and a group already saved in Supabase. Groups created in preview are browser-only. Open Members, create a team member, and copy the credentials before closing the dialog. The WhatsApp action uses the device share sheet, or opens WhatsApp Web for manual pasting. No password is included in a link.

At `/team/login`, use the ID and temporary password. Set a new password of at least ten characters. Further changes require the current password in Profile. Reset password in Members issues another one-time credential. A missing Auth identity is reported by Team ID during reset. If profile creation fails after Auth registration, have the backend owner review that ID before retrying.

Run `node tests/member-accounts.mjs` to exercise the full flow with Edge and an isolated local HTTP test service. The test uses a separate copy of the app under `test-results`. It never targets the configured project.

## Frontend preview

Use Node.js 24 and npm. Run `npm ci` on a fresh checkout, then `npm run dev`. Open [Elvrix Management](http://localhost:3000) and choose **Open founder preview** or **Open team preview**. Leave credentials blank. No environment variables are required.

### Try both portals

1. Open the team preview. Account creation and resets are disabled without the Supabase connection.
2. Submit a work update with a file, then share an idea. Switch to Founder in the header to review both.
3. Open Attendance, select the member and save a change with a reason. In Payments, choose Paid to people and record an amount for that person.
4. Switch to Team in the header. Check the member’s calendar and open My amount received. Keep using the same tab and in-app links. Refreshing clears all entries.

### Integration boundary

Without Supabase configuration both preview portals are publicly navigable. Use test inputs only. Files remain in browser memory. With configuration, member administration and sign-in use the connected service. Other preview screens still use local state.

The shared frontend state lives in `src/lib/workspace.tsx`. The browser clock is displayed in Asia/Kolkata. Schedule settings affect the preview calendar and messages. The preview does not enforce access hours, sign users in, issue passwords, mark automatic attendance, or sync across tabs. Explicit attendance changes update the local dashboard. Money is stored as integer paise in the preview and must be converted to decimal rupees at the API boundary.

Before production, connect the data layer to the real service, replace preview identity selection with verified sessions and route guards, and use server clock, dashboard and attendance results. Replace browser file references with private storage uploads and signed downloads. The SQL file is reference material only. The preview uses an SVG traced from the supplied Elvrix TechSolutions reference in `src/components/shared.tsx`.

The [component library](http://localhost:3000/dev/components) is development-only.

## Acceptance check

1. Switch between Normal, Loading, Error and Disabled. Verify the form, attendance ring, data and feedback sections change state. Return to Normal.
2. Select Waiting and then Present. Check the ring, status selector and table. With reduced motion enabled, the label fades without scaling.
3. Enter a short title and validate. Correct the title and validate again. Use Tab and Enter to open Preview, then Escape to return focus.
4. Choose a PDF, XLS, XLSX or CSV file. Check the selected file count, toggle Loading to inspect the progress control, then return to Normal. Check that unsupported extensions, more than five files and files over 10 MB are rejected. Files stay in the browser. Clicking a filename downloads a local copy.
5. Open the side panel and enter 100000 to check Indian currency formatting. Try the toast, then cancel and confirm Reset preview.
6. At 360 px, check the navigation drawer, stacked controls, table cards and focus outlines.

## Verification

Run `npm run typecheck`, `npm run lint` and `npm run build`. With the development server on port 3000 and Microsoft Edge installed, run `npx playwright test --workers=1` to exercise the preview at 360, 768 and 1366 px.

The preview uses local state only. Attendance choices illustrate the component API. They do not record attendance. Server time, authorization, uploads and portal routes require later integration with the supplied backend.
