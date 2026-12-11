# AGENTS.md — Lyra Campus

Instructions for Codex and other coding agents working on the shared redesign branch. Apply these rules to the entire repository, together with any more specific instructions in the directories being changed. If instructions conflict or the assigned scope is unclear, stop and consult the maintainer rather than assuming permission.

## 1. Scope and branch

- Work exclusively on the existing `Pruebas` branch for this redesign. Do not create additional branches, change the repository's default branch, or push to `main`.
- Do not merge into production, publish a deployment, run remote migrations, change hosting settings, or enable paid services without explicit maintainer authorization.
- Preserve Lyra Notch v24 (including any integrated copies), the promotional page, and the current visual design and behavior of Mod Focus. Only approved technical optimizations and integrations of Focus are in scope.
- Limit changes to the assigned task. Do not undertake opportunistic rewrites or unrelated cleanup. Read the current code before editing; older documentation can describe a different branch.

## 2. Collaboration: four developers, one branch

The team's authorized private task tracker and design documentation are the source of task ownership, approved rules, dependencies, and current status. Obtain them through the collaborator's authorized access. Do not copy private planning documents, private issue links, personal data, or internal business decisions into this repository or public commit messages.

Before editing:
1. Read the assigned issue and applicable reviewed design rules. If there is no assignment, identify an unassigned, unblocked task and obtain ownership in the tracker before starting.
2. Record the actual responsible collaborator, task ID, status EN PROCESO, files/components to be modified, and dependencies. Do not impersonate a teammate or invent assignments. Confirm no overlapping ownership. Coordinate shared files and interfaces first.
3. Inspect `git status` and the current branch. In a clean local checkout, switch to the existing `Pruebas` and synchronize with `git pull --ff-only origin Pruebas`. If the workspace is detached, dirty, diverged, or the platform would require a new remote branch, do not discard changes or create a branch; report the blocker and request an appropriate checkout.

During work:
- One main active task per collaborator. Use small, focused edits and preserve other contributors' changes.
- Publish brief reviewed contracts and progress in the private issue as soon as useful, without waiting for the entire task. Include status, owner, files, approved rule/contract, remaining work and evidence. Distinguish proposals from reviewed decisions.
- If private tracker access is unavailable, report that limitation and provide a concise update for the collaborator to post; do not claim to have assigned or updated anything. Do not begin uncoordinated edits to shared components.
- Do not overwrite other work, change shared contracts without coordination, or record sensitive information in public history.

Before integration:
- Review the diff, run relevant tests and stage only task-related files; avoid indiscriminate `git add .`. Independent review is required for final acceptance, not for a safe reviewable checkpoint meeting the conditions in the continuous coordination section below.
- Fetch the latest remote `Pruebas`; if it advanced, safely integrate remote changes into the local work and retest. Stop and coordinate on overlapping edits or conflicts. Never use force push, destructive reset, or discard another contributor's changes.
- When authorized to commit and push, use a small commit with the task ID and a descriptive non-confidential message; push normally to `origin Pruebas` only. If the remote rejects the push, do not bypass it.
- Record the actual commit SHA, tests and reviewer in the private issue. A push alone is not completion. States: NO INICIADO, EN PROCESO, EN REVISIÓN, BLOQUEADO, TERMINADO. Mark TERMINADO only after acceptance criteria, independent review and tests pass; deployment is separate. If tests cannot run, report why and keep the task in review or blocked. After publishing a handoff in review, the collaborator may claim a separate unblocked task under the continuous coordination rules below.

## 3. Design guardrails

- Lyra is the project/brand; Lyra Campus is the university platform; Lumi is the official digital companion; Lumis Group is the family of pixel-art companions associated with Mod Focus. Lyra Notch is a separate complementary tool. Lyra UI is the internal design system.
- Keep the existing curriculum graph's structure, links, academic semantics and navigation. Improve color, contrast, readability and performance; do not replace the graph with a static table or hide unrelated courses when highlighting available courses.
- Preserve the characteristic lateral navigation; Organization (the planned replacement for Mi semestre) must use lateral navigation, not horizontal tabs as its primary tool navigation. Preserve existing routes/aliases, functions, course/term associations, and permissions.
- Sidebar appearance defaults to monochrome for users without an explicit preference. Offer an optional colorful appearance in settings, independent of light/dark theme. Preserve the same brief selection and smooth deselection/return-to-base animations in both modes. Respect reduced motion and contrast; preserve existing explicit preferences. Do not introduce visual changes outside the assigned scope.
- Keep interfaces compact, formal and responsive; avoid oversized headings, unnecessary cards and expensive effects. Retain meaningful semantic colors, keyboard access, usable touch targets and both themes.
- Integrate Lumi without blocking content or controls. Replace only the app's own shield when assigned; never replace university emblems. Preserve the pixel-art pigeon as part of Lumis Group and do not delete assets still used by existing experiences.

## 4. Architecture and data contracts

Read `README.md`, `docs/architecture.md` and the relevant feature implementation before changing architecture.
- `src/app/`: portal composition, routing, shell and shared styles.
- `src/core/`: academic rules and models; keep independent of UI and external services.
- `src/features/`: feature-specific interfaces and behavior.
- `src/institutions/`: catalog/configuration adapters; preserve institution, career and revision boundaries.
- `src/shared/`: reusable components, session and shared resources.
- Preserve course IDs, prerequisites, credits, revision history, grade scales, account isolation and permission checks. Do not edit generated catalog outputs manually; use the documented generator when a separately authorized catalog change requires it.
- Keep login, guest mode, profile menu, admin authorization, export and existing functionality intact. Do not weaken server-side RLS or permissions to make a UI demo work.
- Measure before optimizing. Prefer route-level lazy loading, scoped rendering and deduplicated/cancelable requests; keep caches account-scoped and clear them on sign-out. Do not cache private API responses publicly. Do not introduce dependencies or rewrite the framework without a demonstrated need.

## 5. Local development and environment

Use Node.js 22 LTS as the team baseline and the existing npm lockfile. Do not replace the package manager or change lockfiles unless the task genuinely requires it.

```sh
npm ci
npm run dev -- --host 0.0.0.0
```

For UI work, use guest mode and the repository's mocked browser fixtures; do not require production environment variables. `.env.example` documents optional configuration, not real credentials. If an authenticated integration test needs a backend, use an explicitly authorized isolated test project or fixtures. Never use production records for demos, write tests against production, or enable offline or paid features merely to test the UI.

Never commit `.env` / `.env.local` containing credentials, service-role keys, AI keys, Cloudflare tokens, passwords or personal records. Vite `VITE_*` values are public at build time: never put server secrets there. Do not request or configure production secrets for this redesign. Preserve existing security boundaries.

## 6. Tests and evidence

Run task-relevant tests and, before declaring readiness for integration, run:

```sh
npm run check
npx playwright install chromium
npm run test:browser
```

If Chromium is already installed, reuse it according to the README (`SETUP_BROWSER` when appropriate). Browser tests use fixtures and simulated responses; do not substitute real credentials. Report exact commands, outcomes and any failures or unavailable checks honestly. Do not skip or weaken tests to obtain a passing result.

For UI changes, check desktop and mobile, light/dark, navigation, keyboard focus and applicable guest/authenticated fixture states. For the graph, compare academic behavior before/after; for Focus, verify timer continuity without visual regression. For performance claims, compare reproducible baseline and post-change measurements. Keep screenshots free of personal data. 

## 7. Visual benchmarking and independent review

- For UI changes, record real before/after screenshots using guest mode or fixtures, same route, data, viewport, theme and relevant state. At minimum compare desktop (1366x768) and mobile (360x640), light/dark; add relevant interaction states. Record the tested commit SHA. For non-visual changes, justify N/A; verify Focus visual parity rather than redesign.
- The assigned Lyra UI owner coordinates visual references, publishes reviewed versioned contracts early, and checks cross-feature consistency without editing files owned by others. Each feature owner supplies evidence and another collaborator reviews it. The UI owner cannot self-approve.
- Compare only authorized, actually observed competitor interfaces. Identify source URL, date and state; if inaccessible, report NOT OBSERVED and request authorized screenshots or use documented public demonstrations. Do not fabricate screenshots or use generated images as evidence. Adapt useful patterns, not another brand, assets or code.
- Keep screenshots and internal comparisons in the authorized private tracker; do not publish private evidence in this repository. Review typography, spacing, useful density, navigation, hierarchy, contrast, accessibility, responsive behavior and Lyra identity. Visual scores do not override functional or security acceptance criteria.
- Playwright and Chromium are the existing browser test tools. Lighthouse/DevTools can supplement performance measurements; axe-core and Impeccable are optional, subject to dependency and hook review. Do not install paid services, external agent hooks, or additional repository dependencies without authorization. Third-party design guidance is advisory; approved Lyra rules and task scope take precedence.
- If a tool cannot access a reference or capture the interface, report the limitation and request collaborator evidence or an approved alternative. Do not block independent work unnecessarily; keep missing required evidence in review until resolved or explicitly waived by a reviewer.

## 8. Tool assignments by role

Use this matrix to avoid installing every tool for every teammate. Roles follow the assigned task, not a permanent identity; when rotating tasks, apply the relevant row. The Lyra UI coordinator retains cross-feature visual review. All collaborators use their existing authorized access and must be able to work without purchasing tools, entering payment details, or configuring production secrets.

| Initial role | Primary tools | Optional, only if useful and available |
| --- | --- | --- |
| 1 — Lyra UI / visual coordination | Codex, GitHub Issues/Projects, Playwright/Chromium for real reference and Lyra screenshots, Chrome DevTools for layout and responsive checks | Impeccable for critique/audit/polish within assigned scope, axe-core for accessibility, Work/Product Design for reference research or prototypes |
| 2 — Curriculum graph | Codex, GitHub Issues/Projects, Playwright/Chromium for graph behavior and before/after screenshots, Chrome DevTools for SVG/layout and interaction inspection | Impeccable for visual refinement, axe-core for accessibility, Lighthouse when investigating a measured performance problem |
| 3 — Organization / academic productivity | Codex, GitHub Issues/Projects, Playwright/Chromium for navigation, responsive and functional scenarios, Chrome DevTools for layout and state inspection | Impeccable for layout refinement, axe-core for accessibility, Work/Product Design when a new flow needs a prototype |
| 4 — Performance / QA | Codex, GitHub Issues/Projects, Playwright/Chromium, Lighthouse and Chrome DevTools for baseline and reproducible performance measurements | axe-core for accessibility regression checks; Impeccable only if specifically reviewing visual quality, not during baseline measurement |

Operating rules:
- Use Codex locally as the recommended coding workflow; if unavailable, use the existing editor and Git. All roles follow the repository's npm checks and the private tracker protocol. GitHub Projects state changes may be performed manually if the agent cannot access the project.
- Playwright is already a project dependency. Reuse the existing tests and fixtures and install Chromium locally if necessary. For competitor research, use an authorized real browser; a human may capture pages if the coding agent cannot. Do not introduce a new external service just to obtain screenshots.
- Start role 4 immediately with a read-only baseline at a recorded commit, before optimization. Lighthouse/DevTools are the role's primary measurement tools; visual scoring does not replace performance metrics.
- Impeccable is an optional local design aid primarily for roles 1–3, not a requirement for starting or closing a task. Review the version, license, permissions and any scripts/hooks before installing. Use critique/audit advice first; do not allow automated polish to modify other owners' files or override Lyra rules.
- axe-core is an optional additional accessibility check, not a replacement for manual keyboard, contrast and responsive checks. Work/Product Design is optional and does not replace implementation or actual screenshots.
- Never install new repository dependencies, commit tool-generated configuration, enable external hooks, request payment information or add a paid integration without maintainer authorization. If an optional tool is unavailable, use existing tools and record the limitation. Do not delay independent work for optional tooling.

## 9. Authorized test-account access

- The maintainer has designated a Lyra sign-in account for authorized authenticated UI inspection. Obtain its current credentials directly from the maintainer via an approved secure channel or a local secret store, never from Git, issues, shared prompts or screenshots.
- Before use, confirm that the account is isolated from real student records, has minimum required privileges, and points to a test backend. If its isolation or privileges are unknown, use guest mode or mocked authenticated fixtures instead. Do not use a production or administrator account for routine redesign tests.
- When authorized, enter credentials only into the legitimate Lyra sign-in form for the approved environment. Do not export sessions, persist cookies in the repository, print credentials in logs, or include passwords in agent instructions, VITE_* variables, screenshots or commits.
- Optional local browser-test credentials may be provided securely by the maintainer at runtime (for example, LYRA_TEST_USERNAME and LYRA_TEST_PASSWORD in a local secret store). These names are a convention, not an existing application feature; do not add code or alter the test harness solely to enable them. Existing fixture tests remain the default.
- Report missing or unverified test access as a limitation, not a reason to block independent visual work. Do not perform real writes or privileged operations against a production account.

## 10. Continuous coordination and non-blocking handoffs

Read the team's private coordination file (coordinacion-agentes.md), collaboration protocol, current task issue, related issues and per-task seguimiento/<ID>.md through authorized access. The coordination file is the shared entry point; issue comments are the append-only message inboxes and per-task files retain durable status. Keep private links and planning out of this public repository.

- At session start, before claiming files, after publishing a checkpoint and before ending a work cycle, read new messages and reply to requests within your assigned responsibility. Send concrete questions/review requests to the receiving task's issue with origin/destination, message ID, actual owner or authorized role, pending/responded/resolved state, evidence and next action. Recipients reply citing the message ID, decision and scope; authors acknowledge resolution. Do not invent replies, identities or approvals.
- If an independent review is pending, publish the evidence and keep the delivery EN REVISIÓN. Do not stop the whole session or ask the maintainer to relay routine messages. Review other teammates' requests, finish evidence or claim the next available independent task after recording ownership. One main task in active implementation per collaborator; review-pending tasks do not count as active implementation, but retain responsibility for corrections. Check issue comments and reservations even when the assignee field or Project is stale.
- If GitHub Projects is inaccessible, record the state in the issue and its tracking file, then continue safely; do not falsely claim the board was updated. Share sanitized screenshots, diffs and tests in authorized private storage accessible to reviewers; do not rely solely on a private or temporary Cloud preview. Record local and verified remote commit SHAs distinctly.
- A reviewable checkpoint may be pushed normally to the existing shared Pruebas branch before final independent review if scope and file ownership are coordinated, required contracts are approved, the remote is synchronized, relevant tests pass without new regressions, and there are no conflicts, critical risks or permission blockers. Document and reproduce any unrelated pre-existing failure against the base SHA; do not hide or weaken checks. Keep the issue EN REVISIÓN, never TERMINADO. If these conditions fail, preserve the local commit and publish a private reproducible patch; do not push until the blocker is resolved. Never create a branch, force push, change main, deploy or run remote migrations.
- Release file reservations only after integration of a safe checkpoint or an explicit coordinated handoff; retain reservations required for unresolved corrections. Do not start dependent implementation based on someone else's unpublished local commit. Check other owners before editing shared files. Prioritize review corrections when they arrive.
- In an active authorized session, repeat the cycle across independent available tasks without requesting human approval at each ordinary step. Stop only when safe work is exhausted, access is missing, a real blocking risk arises, or execution limits end the session; leave a precise handoff. A GitHub message does not automatically start or wake another agent. Do not promise background execution or poll indefinitely. The collaborator must resume a finished session unless a separately authorized automation is configured.

## 11. Completion summary

Report the task ID, files changed, decisions, tests run/results, commit SHA if actually published, remaining limitations and review status. Record the corresponding brief update in the authorized private tracker. Do not claim deployment, review, or task completion without evidence.
