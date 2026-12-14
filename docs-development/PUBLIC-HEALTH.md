# Public website health checks

Run `node scripts/public-site-health.mjs --local` for repository fixtures and `node scripts/public-site-health.mjs --live` for four known public production URLs. A failure reports the route, status or bounded error, never a response body. These are availability and schema checks, not release, visual, semantic, or independent fact verification.

The workflow uses a standard Linux runner, read-only contents permission, no stored credentials, no external model service, no deployments or repository writes, a two-minute job timeout and cancellation of overlapping runs. The hourly schedule is active only once the workflow is on the default branch and Actions scheduling is enabled. It does not follow arbitrary links or read unpublished data. Do not add credentials or dependencies on private repositories, private artifacts, private analytics or staging services. Do not move private QA here to avoid billing.

Routine public checks belong here; heavier rendered tests should run on relevant code changes or explicit acceptance, not on every hourly check. Use only repository-public or synthetic fixtures in public logs/artifacts.
