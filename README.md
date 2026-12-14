# Crowd Management System

React, TypeScript and Vite dashboard for the Kloudspot frontend assessment.

**Live demo:** https://shabdasinha1.github.io/crowd-management-dashboard/

## Run

```bash
npm install
npm run dev      # http://localhost:5173
npm test
npm run build    # output in dist/
```

Set `VITE_API_URL` to point at another API host (see `.env.example`).

## Sign in

Staging test accounts from the assessment brief:

| Email | Password |
| --- | --- |
| `test@test.com` | `1234567890` |
| `dummy@example.com` | `1234567890` |

## Features

- JWT login with inline errors, protected routes, logout on 401
- Site and date selection, with day boundaries in the site's timezone
- Live occupancy and alerts over Socket.IO; today's figures also refresh every 30s
- Footfall, dwell time and occupancy compared with the same time yesterday
- Occupancy and demographics charts, gender split
- Paginated crowd entries, responsive layout

## Notes

- The token lives in `sessionStorage` and is never logged.
- Some response bodies are not documented in Swagger; `src/lib/normalize.ts` handles them.
- The staging analytics API can take 30s or more, and sometimes times out. Polling waits for each response, and failed requests can be retried.
