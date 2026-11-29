# Credit Risk Frontend

Independent React, TypeScript, Vite and Ant Design application. Requires Node.js 24 and npm 11.

From this folder:

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:5173. Start the backend separately. Vite proxies `/health` and `/api` to http://127.0.0.1:3001; update vite.config.ts if the API port changes.

The status screen calls `/health/ready` through the backend and displays API and PostgreSQL readiness. Database credentials belong only in `backend/.env`; never put them in Vite variables.

`npm run check` runs lint, strict type checks, tests and a production build. `npm run format` formats source files. `npm run build` writes production assets to dist/.

Views live in src/views; reusable components in src/shared/components; API calls and query hooks in src/services; the shared Axios client in src/interceptor. Use arrow functions, named handlers, @src imports and SCSS modules. Forms use React Hook Form and Yup. Tests use Vitest and Testing Library.

For a separately hosted API, configure VITE_API_BASE_URL and the serving proxy/origin policy. Vite environment values are public; never put secrets in them.

Dependencies and build output are intentionally absent from the source tree. The backend lives in the separate [backend repository](https://github.com/nsunny2772/credit-risk-management-backend).

## Project scope

This app is part of the Agentic Credit Risk Workbench for monitoring existing small-business loans. Version one uses synthetic records, deterministic sourced policy checks, exactly two investigation agents, and analyst-verified evidence. The existing implementation is a scaffold; borrower data, policy checks, and agents remain planned work.

GitHub Actions checks formatting, lint, types, tests, and the production build for this repository.

## Branch workflow

Use task branches → pull request into dev → pull request into main. The repository split is on `task/setup`.
