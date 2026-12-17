# Three-minute demo

Use fictional logs only. Start with `npm run dev`, then open the workspace.

| Time      | Show                                                                          | Explain                                                                                                              |
| --------- | ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| 0:00–0:25 | Select **Elevated payment failures & latency**, then turn memory off.         | The general baseline suggests diagnostic checks but has no past experience.                                          |
| 0:25–1:00 | Turn memory on. Open a recalled memory and its failed-fix evidence.           | A similar outage points toward connection exhaustion. Restarting pods already failed, so the agent warns against it. |
| 1:00–1:35 | Choose **Record outcome**. Confirm or edit the cause and fix. Mark it worked. | The verdict resolves the incident and becomes a new searchable lesson.                                               |
| 1:35–2:15 | Create a new incident using **Use example alert**.                            | The previous incident is now eligible for recall. Local recall is immediate; Hindsight indexing is asynchronous.     |
| 2:15–2:40 | Open **Failure patterns** and choose **Find patterns**.                       | Reflection runs separately from alert diagnosis and surfaces recurring failures.                                     |
| 2:40–3:00 | Open **Evaluation**.                                                          | These measured results are for a deterministic local benchmark, not cloud or production accuracy.                    |

## Before a live cloud demo

1. Add your Hindsight and Groq credentials to `.env`.
2. Run `npm run seed -- --cloud`; allow indexing to complete.
3. Run an investigation. Open the recalled memories and check that their retrieval source is Hindsight.
4. Check that your selected Groq model IDs are available to your account. They are configurable.
5. Test the retention delay before staging a new learned alert.
6. Keep the credential-free local mode as a backup. It is explicitly labeled throughout the app.

`npm run test:e2e` saves desktop and mobile screenshots in `artifacts/`. The browser tests use separate ports and temporary databases. They leave the main demo bank unchanged.

## Reset the local demo

Stop the API first, then run:

```sh
npm run seed -- --reset
```

This backs up the local database to `backend/backups/` before restoring the original forty memories and three open incidents. It does not delete or reset a Hindsight bank. To repeat a pristine cloud demo, use a separate demo bank ID and seed it.

The PDF also lists external submissions and team tasks: BAND, a billing promo code, articles, social posts, a demo video, and publishing a live link. Those are release tasks; this build does not change external accounts or publish material. A three-minute narrative is provided here; a narrated submission video remains to be recorded.
