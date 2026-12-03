<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep the active app account exclusively in `sessionStorage`; cross-tab `localStorage` session fallback can switch identities on refresh.
- Record the submitting account ID separately from the manually entered PIC on Dispatched and JNE entries, so personal history remains accurate without changing display names.
- Drive Dispatched/JNE personal history directly from submitted work entries, not request rows, so completed scans and updates remain visible independently of incoming requests.
- Reconcile Delivered requests against independently synced JNE submissions using the shared completion helper, so an older request snapshot cannot leave completed JNE work active.
- Separate signed-in case-detail viewing from work/chat authorization; assignment locks restrict actions, not detail rendering, so operational review never requires accepting a case.
- Derive Provio Bot's five-minute prompt from Done time and the most recent case chat activity, so either side's reply resets the waiting period.
- Keep the home Guide Book as an on-page drawer rather than a separate route, so staff can consult it without leaving the service selection screen.

- Treat server-side AbortError / "aborted" from browser-cancelled requests as non-errors (silent 499, not logged); they come from refresh/navigation mid-request, not app bugs.
- Centralize chat role checks in chat-access and separate manual sendMessage from automated sendWorkUpdate so restricting external chat never suppresses submitted work results.
- Keep existing human-to-human chat primitives for access-only edits; AI Elements migration applies when composing AI chat, not hiding existing staff chat surfaces.
- Keep CCTV validation and error classification in a browser-safe helper; dynamically import resumable chunked uploads there to reduce request size and provide progress/retries without buffering whole videos.
- Confirm stored CCTV byte size before attaching a new video; validate changed attachments during sync and distinguish storage outages from missing objects before playback or Drive export.
- Filter completed cases from active queues using isCaseDone, never delete their records; personal history retains account-scoped records and independent Dispatched/JNE submissions.
- Use canViewHistory for history scope: every signed-in account sees all accounts history; submitted-work history still requires an actual submission.
- Drive history exports verify app-account credentials and row ownership server-side; signed short-lived video jobs proxy bounded storage ranges to Drive without exposing connector credentials or buffering whole videos.
- Verify the assigned Admin's backup-scoped session, saved CCTV path, and pinned Drive identity before copying video; reuse resumable transfers and never couple a Drive failure to saving the case.
- Handle stale route chunks in the browser with a session-scoped reload cooldown and a full-reload error action; cached rejected imports cannot be repaired by router invalidation alone.
- Store customer-follow-up confirmation on the original case with account and time; Dispatched/JNE use the same request confirmation to keep every view consistent, with a stable final partition after existing filters and sorting.
- Dashboard Monitoring metrics live in src/lib/dashboard-metrics.ts as pure functions over the existing synced case stores (no separate tables), so KPIs stay consistent with case statuses and update with sync.
- Use taskforce-status for Task Force list/history grouping and recap fields so local CSVs and Drive use the same Waiting, Pending, Done, and Cancel meanings.
- Pass Done-card history filters through validated route search so every case module opens only completed records.
- Page complete case snapshots by ID and batch selected Drive lookups so Data API limits do not silently omit records or reject a valid recap.
- Keep synced deletion IDs separate from live case rows; show explicit deletion notices on retained external work without restoring requests or inferring deletion from missing/loading rows.
- Delete cases only through the credential-verified coordinator endpoint; preserve the first actor/time in tombstones and never let sync diffs erase audit attribution.
- Edit case inputs only through the credential-verified coordinator endpoint with allowlisted fields and optimistic concurrency; ordinary sync preserves those inputs so other roles cannot bypass edit authorization.
- Store Dispatched follow-up records in their own collection and combine them with ordinary Task Force records for the main list, history, and exports; the scoped actions, not list membership, control who can work them and protect against stale writes.
- Wait for the initial Task Force collections before enabling case creation or work so a first server snapshot cannot discard an action taken on cached data.
- Reuse the assignment dialog for both Task Force teams and keep the Dispatched display name separate from the verified owner ID so typed names never grant work access.
- Send Follow Up Dispatched chat through the verified case action and authorize by requester or assignee ID, so the chat exception does not unlock other external modules.
- Reauthenticate expired Follow Up create sessions in-place with the active account's password, retaining the case draft; never renew from a client account ID or weaken server signature checks.
- Install SheetJS (`xlsx`) from its official versioned tarball and commit the lockfile integrity, because the npm registry does not carry the patched releases.
- Require an ERP Code for every SKU row of a new Pengiriman Ulang request, enforced in the create form, the mass CSV import, and the server sync path, so no request can persist without one.
