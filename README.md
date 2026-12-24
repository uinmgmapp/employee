# Employee portal · uinmgm workplace

Self-service for every employee, served at https://uinmgmapp.github.io/employee/ (same site as the Application Portal, so the sign-in carries over).

- My details, with change requests that HR approves.
- Leave: balance for this year, request, cancel, history. Supervisors decide their team's leave under My work.
- Attendance: your clock-ins for the last 30 days (made in the field app).
- My phone: the 6-digit code that activates the field app on a new phone, and the phones already activated.

Data lives in the core Supabase project (uinmgm-core). `src/shared` is copied from `packages/shared` in uinmgmapp/uinmgmapp.github.io; change it there and copy it over.

Build: `npm ci && npm run build`. Pushing to main publishes through GitHub Actions (Pages needs the repository to be public).
