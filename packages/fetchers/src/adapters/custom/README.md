One file per custom (non-ATS) company, e.g. `amazon.ts`, `microsoft.ts`.
Each exports an `Adapter` and is referenced from the registry via `{ type: "custom", adapter: "amazon" }`.
