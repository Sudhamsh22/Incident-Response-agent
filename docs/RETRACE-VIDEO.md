# Retrace | Screen recording script

**PRATHAPANI SATYA MEGHAVARSHINI** · Engineering demo · 3:00

The original section lengths total 3:30. This cut uses 15 seconds for the intro, 30 seconds for the problem, two minutes for the live demo and 15 seconds for the takeaway. Allow about half a minute across the video for clicking, pasting and reading the evidence.

## Recording prep

1. Run `npm run dev` in the project folder. Open http://127.0.0.1:3000 and select **INC-1041 · Elevated payment failures & latency**. Switch memory off before recording. The app starts with it on.

2. Use the local demo with 40 synthetic memories and 3 open alerts. For a fresh take without touching your existing data, start the app in a new PowerShell session on free ports with the commands below. Leave cloud credentials unset.

3. Keep the dashboard and `backend/engine.py` in separate windows. The profile in the sidebar is a demo identity. Crop it out if it distracts from the presenter’s name.

4. Keep the confirmation dialog’s suggested root cause for this scenario. Pre-copy the two lines below. The fix and its reported outcome are simulated.

```powershell
$env:RETRACE_DB_PATH = ".test-data/take-$([guid]::NewGuid()).db"
npm run dev
```

**Fix attempted**  
Release the connection in the payment timeout handler

**What happened?**  
Idle connections recovered and payment timeouts stopped.

## Shot list and narration

### 0:00–0:15 · Intro

**On screen** — Start on **INC-1041 · Elevated payment failures & latency** with **Memory off**. Show your full name as a lower third. Keep the payments alert centered.

**Say** — It’s two a.m. Payments are timing out. Would you restart the pods? I’m PRATHAPANI SATYA MEGHAVARSHINI, and this is Retrace, an incident response agent that remembers what your team tried last time.

### 0:15–0:30 · The problem

**On screen** — Open **Raw logs**. Select `total=20 active=20 idle=0 waiting=87`. Pause on `30000ms`.

**Say** — Look at the pool stats. All twenty database connections are busy. Eighty-seven requests are waiting, and this one timed out after thirty seconds. I can see where the requests are stuck. What’s keeping those connections busy?

### 0:30–0:45 · The problem

**On screen** — Return to **Investigation**. Point to **Upstream dependency degradation**, then the empty **Behind the diagnosis** panel.

**Say** — With memory off, I get a pretty broad guess. Maybe an upstream service is struggling. Check its health, check recent changes. Fair enough. But has anyone on my team seen this before?

### 0:45–1:05 · Live demo · Recall

**On screen** — Toggle **Memory on**. Leave the logs untouched. Frame **Database connection pool exhausted** and the three memory cards together. Overlay `POST /api/incidents/INC-1041/analyze`.

**Say** — Watch what changes when I flip this switch. Same alert, same logs. Retrace finds three similar incidents. The leading theory is that timed-out requests aren’t giving their connections back. Now I know where to start looking.

### 1:05–1:25 · Live demo · Inspect the evidence

**On screen** — Click **INC-1001** under **Previously failed**. Hold on **Restart all application pods** and **Engineer marked: failed**. Highlight the sentence about 12 minutes.

**Say** — Here’s why I asked about restarting. Last time, it looked like it worked. The restart cleared the connections. Then, within twelve minutes, the pool filled right back up. The leak was still there.

### 1:25–1:45 · Live demo · Check the hypothesis

**On screen** — Close the incident. Under **Recommended next steps**, show the query against `pg_stat_activity`. Briefly cut to `backend/engine.py` at `local_recall()` and `recall()`.

**Say** — I’d check the database sessions here and trace what happens when a payment times out. Retrace leaves that decision to me. I’m using forty synthetic incidents and local keyword matching. With Hindsight connected, this function calls recall on the team’s memory bank.

### 1:45–2:10 · Live demo · Retain

**On screen** — Click **Record outcome**. Choose **The fix worked**. Paste the fix and note from the prep card. Review the prefilled cause and click **Save to memory**. Hold on **Remembered** and **Resolved**.

**Say** — Let’s say we’ve traced the leak to the timeout handler. I’ll record exactly what we changed. We released the connection in that handler, and we saw idle connections recover. I’ll save that as a successful fix. Now this incident is resolved, and the next person on call can find it.

### 2:10–2:25 · Live demo · Send another alert

**On screen** — Overlay `POST /api/incidents/INC-1041/verdict` and `backend/engine.py → retain_incident()`. Scroll up. Click **New incident → Use example alert**. Show `waiting=105`. Keep memory on. Click **Create & investigate**.

**Say** — That verdict is saved locally in SQLite. With Hindsight enabled, Retrace also queues a retain call. Now let’s try another payment alert. This time, a hundred and five requests are waiting.

### 2:25–2:45 · Live demo · Prove the change

**On screen** — Show **New lesson** on the **INC-1041** card. Scroll to the first recommendation. Highlight **payment timeout handler** and click its **INC-1041** citation to reveal the saved note.

**Say** — There it is. Earlier, the advice was to fix a connection leak. Now the first suggestion points straight to the payment timeout handler. And look at the citation. That’s the incident we just closed. There’s my note about idle connections recovering.

### 2:45–3:00 · Takeaway

**On screen** — Close the citation. Frame the failed restart warning and the new fix together. Hold the final shot for two seconds.

**Say** — What surprised me most was the failed fix. If I’d only seen those first few minutes, I’d have called that restart a success. Now I’d check the timeout handler first.

## YouTube titles

1. I Gave an On-Call Agent Memory. Same Alert, Different Diagnosis.
2. Would You Restart the Pods? Last Time, It Bought 12 Minutes
3. AI Incident Response With and Without Memory | Retrace Demo
4. Can an On-Call Agent Learn From One Fix?
5. 87 Requests Waiting, 0 Free Connections. What Went Wrong?

I’d use the first title. Show the same incident ID on both sides of a split screen, with the memory switch off on the left and the failed restart warning on the right. The comparison is visible in the first minute.

## Recording notes

- The local walkthrough uses `backend/engine.py` for matching and `backend/store.py` for saving verdicts. The routes live in `backend/main.py`. Hindsight Cloud uses `client.recall()` and `client.retain()` when configured. The local take demonstrates the same workflow using SQLite. Cloud indexing and ranking can differ.
- The example should show **INC-1041** as the source of the new fix. Its citation is the proof to linger on. If the related alert is below the fold, scroll to the investigation after clicking **Create & investigate**.
- For the original 3:30 pacing, add 15 seconds at the start to show the workspace and the 40 incident memories. Add 15 seconds at the end to reopen **INC-1001** and hold on the failed restart note.
