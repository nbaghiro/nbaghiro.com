title: Turning a product plan into a long-running Claude workflow
date: 2026-11-29
about: Engineering
cover: /img/posts/building-products-with-claude-workflows-wide.webp
card: /img/posts/building-products-with-claude-workflows-card.webp
summary: How we use Claude workflows to turn product plans into bounded implementation, verification and repair loops, with structured results, resource ownership and end-to-end coverage across the product.

I’ve been using Claude workflows to work through larger pieces of our products. Some runs take hours, and some work continues across days. A considerable part of that time goes into running the product, checking it against the plan, finding gaps and fixing them.

I’ve found the results much more complete when we spend time defining the problem first. We write down the product surfaces, the expected behaviour, the boundaries between tasks and the checks that should pass. The workflow carries that definition through implementation and review. End-to-end testing is part of the work assigned to the agents throughout the process.

This article follows the scripts we have used for Parley, Dailies and Blackwick, alongside the coverage inventory in Cellwise. They have different purposes: building milestones, migrating an architecture and auditing a mobile product. Together they show how the same approach adapts to different kinds of work. The scripts described here are a snapshot of our setup in November 2026; their existence alone does not establish that every run completed successfully.

## The plan, the script and the workers

A dynamic workflow is a JavaScript orchestration script executed by Claude Code. The script decides which agents run next and retains their intermediate results. A worker receives a task and uses its tools to perform it. Claude can generate the orchestration, which can then be read and rerun. This differs from keeping every scheduling decision in the main conversation. [Claude Code’s workflow documentation](https://code.claude.com/docs/en/workflows) describes this division.

Our scripts make the separation quite concrete. They contain calls to `agent`, groups of tasks passed to `parallel`, phase changes, result schemas and ordinary loops. The prompts contain the repository paths, product requirements and commands the workers must use. The JavaScript connects those pieces.

![The product plan defines behaviour and evidence. The script schedules workers and evaluates their results. Workers change code and return artifacts.](figure:cwf-layers)

In Parley, a milestone has backend and frontend builders, a checker, several reviewers and a fixer. Dailies uses a sequence of migration steps with a check after each one. Blackwick starts by collecting test cases for each surface, writes a test plan, runs the cases and triages failures.

I find this useful because I can inspect the control flow independently of the wording of an individual task. If the checker fails, where does that result go? If one reviewer returns nothing, can the script still finish? If a task needs a simulator, what prevents another worker from taking it over? These questions have answers in the script and the instructions it supplies.

## Shaping the problem before execution

The first substantial piece of work is deciding what we want the product to do. An agent can fill in unspecified behaviour, but those decisions may be different from the ones I had in mind. Writing them down gives us something to compare the implementation against.

Parley’s shared worker instructions point to a product plan and approved HTML designs. They ask workers to follow the schema, API, design tokens and milestone demonstrations in those references. The backend worker owns the API and root tooling; the frontend worker owns the web directory. They are also told to preserve existing uncommitted work.

That context is repeated for each worker. The frontend agent should not have to infer a contract from a summary written several tasks earlier. It can read the same source of requirements as the backend agent and the reviewer.

For a useful milestone, I want the plan to answer several related questions:

- What journey should a person be able to complete, and what should be persisted when they finish?
- Which states belong to that journey, including loading, empty results, validation and failure?
- Which files, services and shared resources may each worker change or use?
- Which checks demonstrate the behaviour, and which parts still require a person or a real provider?
- What should happen when the work cannot proceed with the available environment?

Consider a document review screen. “Build review” leaves a great deal open. A more executable description names how a document arrives, how a review starts, what happens during processing, how a finding points back to its source, how a person accepts a change and what survives a reload. Each transition creates a testable obligation.

The plan can change as we learn. When it does, the relevant journeys and checks need to change with it. Otherwise the worker and the checker can be working towards different versions of the product.

## Making the execution order explicit

Here is a shortened illustration of the shape used in our milestone script. The prompts and schemas are omitted for readability; this is an orchestration excerpt, not a standalone workflow to paste and run.

```js
phase('Build');
const builds = await parallel([
  () => agent(backendPrompt, { schema: BUILD }),
  () => agent(frontendPrompt, { schema: BUILD }),
]);

phase('Check');
let check = await agent(checkPrompt(builds), { schema: CHECK });

for (let round = 0; round < 3; round += 1) {
  phase('Review');
  const reviews = await parallel([
    () => agent(coveragePrompt, { schema: REVIEW }),
    () => agent(conformancePrompt, { schema: REVIEW }),
    () => agent(correctnessPrompt, { schema: REVIEW }),
  ]);
  // Classify results, repair confirmed issues, then check again.
}
```

Backend and frontend work can overlap where the interface is already specified and file ownership is separate. The checker waits for both. Reviewers can examine the integrated result from different perspectives. Repairs then have to pass verification again.

![Two builders converge on a checker. Coverage, conformance and correctness reviews feed a bounded repair loop before the milestone can finish.](figure:cwf-loop)

The actual Parley script allows up to three review rounds. Its checker runs the repository checks and the milestone demonstration, and its reviewers focus on coverage, plan conformance and correctness. A bounded loop matters because a workflow needs a way to return unresolved work. Continuing indefinitely makes it difficult to distinguish slow progress from repeated attempts at the same problem.

Dailies has a different dependency graph. Its migration extracts the database package, establishes package boundaries, defines the generation contract, builds the durable engine, wires the worker and finally splits application folders. Later steps depend on the earlier changes being present. The script runs them sequentially and stops at the first unsuccessful result. A missing worker result becomes an explicit failure.

After those steps, a separate review reads the resulting tree against the architecture document. One requested check deliberately introduces a forbidden import, verifies that the boundary guard rejects it and removes the probe. That tests whether the guard enforces a rule, beyond merely confirming that the current tree passes.

The Dailies workflow returns that review. It does not contain the same automatic repair cycle as Parley. We choose the control flow for the task rather than assuming every workflow needs the same number of agents or stages.

## Structured results make decisions inspectable

Parley’s builders return fields for completed work, unfinished work, checks and notes. Its checker returns `green`, `demo_passed`, `checks_run`, `fixed` and `remaining`. Reviewers return findings with a severity, file, issue and suggested fix.

Those fields let the script branch without trying to interpret a long conversational response. They also make the final report easier to inspect. A list of remaining work has a defined place to go.

A correctly shaped result can still be wrong. A boolean named `green` is a worker’s report about a check. It becomes useful evidence when the report identifies the command, the outcome and the artifacts that support it. The checker should run the commands against the integrated checkout and read their results.

For longer runs, I also want evidence associated with the version of the files that was tested. A passing test report from before a repair cannot establish that the repair is correct. A commit identifier helps for committed states; a working-tree diff or other recorded identity is needed when the relevant changes remain uncommitted.

Blackwick’s audit schema goes further in distinguishing outcomes. A case can be `pass`, `fail`, `blocked` or `not-run`, with evidence such as an assertion, flow, screenshot or HTTP result. An unavailable simulator is therefore visible as an environment limitation. It does not silently disappear into a smaller passing suite.

## The orchestration needs review too

Reading our scripts for this article surfaced a detail worth keeping visible. Parts of the Parley workflow use `filter(Boolean)` to discard missing review responses, and one coverage result falls back to an empty findings array. That is convenient for collecting results, but a missing review and a completed review with no findings mean different things.

There is a second subtlety: the script’s final commit condition checks the checker’s green result and the milestone demonstration. It does not explicitly require that the final review round has no outstanding important findings. The review loop aims for that outcome, but the condition at the end should express it directly.

A stricter gate would make all of these obligations explicit. The following is an improvement suggested by that inspection, rather than a claim that every existing script already enforces it:

```js
const reviewsComplete =
  reviews.length === expectedReviewCount &&
  reviews.every(review => review !== null && review !== undefined);

const seriousFindings = reviewsComplete
  ? reviews.flatMap(review => review.findings)
      .filter(f => f.severity === 'blocker' || f.severity === 'important')
  : null;

const ready =
  check?.green === true &&
  check?.demo_passed === true &&
  reviewsComplete &&
  seriousFindings.length === 0;
```

The code relies on short-circuit evaluation so an incomplete review set cannot reach the final length check. The surrounding workflow should return a blocked or incomplete result explaining what is missing. It should also retain minor findings for the final report.

This is one reason I prefer an orchestration script I can read. The completion rule deserves the same attention as the feature code.

## Defining end-to-end coverage across the product

We make a full end-to-end suite across the product surface part of the workflow’s scope. To make that meaningful, we need an inventory of the surface and the journeys expected within it. A growing count of test files does not tell us which parts are still uncovered.

Cellwise has a dedicated surface inventory. Each surface has an identifier, a milestone, a design reference and numbered journeys describing actions and expected outcomes. Its test configuration separates the marketing site, web application, API, cross-application journeys, visual checks and built-output checks.

The distinctions are useful. Some behaviours need a browser. Others need API-level assertions. Deep links, reloads, metadata and the absence of development harnesses need checks against a built application. A development server can behave differently from the output we ship.

![A coverage record connects each product journey to its expected result, executable check, evidence and outcome. Blocked and untested work remain visible.](figure:cwf-coverage)

For a save action, I want more than a success toast. The journey should exercise the form, submit through the application, verify the expected result and establish that the data survives the appropriate subsequent read. Where isolation matters, a second account should be unable to access the first account’s data.

We include the less visible branches in that inventory: empty lists, failed requests, validation errors, expired sessions, denied permissions, interrupted operations and retry behaviour. Keyboard interaction and narrow layouts also need explicit coverage where they are part of the product experience.

This still has a defined scope. Covering every listed surface does not exercise every possible input or sequence. The inventory makes the scope reviewable and gives gaps a place to be recorded. It does not establish that the product has no defects.

## Keeping the application real inside the test boundary

Parley’s workflow asks for tests against the real API and Postgres, with a development authentication issuer and fake external providers where needed. It explicitly rules out replacing internal API behaviour with browser route mocks for those end-to-end journeys.

That boundary preserves the integration we want to test. The frontend constructs a request, the API validates it and the database stores the result. An external model can return a controlled response so that the test is repeatable. We can then examine our application’s handling of that response without depending on a fresh model generation every time.

![The browser, application API and database form the integration under test. Controlled external providers make runs repeatable; real provider and device checks have separate evidence.](figure:cwf-boundary)

The fake provider also limits what the test establishes. It can show how the application handles the supplied output, timeout or error. It cannot establish the quality of a real model’s answer, the reliability of a live provider or the behaviour of a production authentication configuration. Those require their own checks.

Blackwick’s audit makes the distinction explicit for real camera behaviour, purchases and Apple sign-in. Device-only cases remain manual or blocked when the environment cannot exercise them. The report should say exactly which boundary was tested.

Test independence matters here as well. Playwright recommends testing visible behaviour, isolating state between tests and using assertions that wait for the expected condition. Those practices help keep a failure attributable to the journey being tested. [Playwright’s best-practices guide](https://playwright.dev/docs/best-practices) explains the underlying testing approach.

## Scheduling shared resources

Parallel agents share more than source files. They may also share ports, database fixtures, browser profiles, output directories and a simulator. Separate prompts do not isolate those resources.

Blackwick’s audit reserves the simulator for a sequential lane. The API and marketing-site checks can run alongside it with separate accounts and artifact directories. Before execution, the workflow checks that the required services and simulator are ready. If they are not ready, it reports the affected work as blocked.

![The mobile simulator is an exclusive sequential lane. API and site checks run independently beside it, with their own test data and artifacts.](figure:cwf-lanes)

The test runner can add or repair test flows, but it is instructed not to change product source during the audit. A mismatch with expected behaviour should become a failure. Triage then classifies it as an application bug, test issue, environment issue or something that could not be reproduced.

That separation helps preserve what the test was supposed to establish. Otherwise a worker can resolve a failure by changing both the product and the assertion until they agree, without revisiting the requirement.

Cellwise also documents deliberate server ownership: its suite starts the servers it needs and normally avoids reusing a process already occupying a port. This reduces the chance of testing an older checkout that happens to be running nearby. Its port-base setting allows the whole group of services to move together.

File ownership needs similar care. Parley’s script divides a shared checkout by directories. Cellwise’s build plan describes worker worktrees and an integration step. These are different arrangements. Worktrees isolate edits, while a shared checkout needs stricter ownership and coordination around root configuration, lockfiles and generated files.

## Continuing work across hours or days

Claude Code’s documented resume mechanism replays the orchestration and reuses completed agent results in start order until a changed prompt or failure causes subsequent work to run again. Resumption belongs to the same session; a stopped run needs to be relaunched there. A worker restart can leave filesystem changes in place while losing its partial conversation. These details make recovery a combination of saved results and inspection of the current repository. [The workflow documentation](https://code.claude.com/docs/en/workflows) covers the runtime behaviour.

For our work, a long duration is useful only while the run keeps producing inspectable progress. The plan, test inventory, files, reports and known failures give the next task enough context to continue. Anthropic’s work on long-running agent harnesses likewise describes using initialization, incremental work and persistent artifacts to carry progress between sessions. [Their engineering article](https://www.anthropic.com/research/effective-harnesses-for-long-running-agents) discusses why context management alone is insufficient.

Filesystem effects need particular care during a retry. A worker may have created a migration, started a process or written part of a test before it stopped. Running the same instruction again should begin by checking that state. The worker should not assume the previous attempt did nothing.

External effects need even clearer boundaries. Creating a deployment, sending a message or charging an account is not something a workflow should repeat merely because it lacks a result. Those operations need explicit authorization and an application-specific way to reconcile what happened. Our Parley milestone instructions authorize local commits and prohibit pushing; that boundary is part of the workflow’s task definition.

I also want a stopped run to leave a useful report: what completed, what failed, what was not attempted, which processes remain, and how to reproduce the next check. An unresolved result is easier to continue from when it contains that evidence.

## Reviewing the integrated result

The last stage should examine the version of the product that actually exists after all repairs. Individual worker checks are useful, but they do not replace verification after their changes meet.

Parley includes a final whole-product coverage audit after its milestone loop. That asks whether the journeys, controls and states are represented in the suite, then feeds identified gaps back into work and checking. Blackwick produces a report across the audited surfaces, including confirmed bugs, evidence and manual limitations.

For me, a useful final handoff contains the implemented scope, commands run, test outcomes, artifact locations, outstanding findings and manual checks. It should distinguish a successful command from a test that was skipped and show failures that passed only after a retry. Repeatedly running a flaky test until it passes hides information I need when deciding whether to trust the result.

Visual review remains part of that handoff. A browser test can confirm that a control exists and responds while its layout is awkward or a paragraph is clipped. Screenshots at the intended sizes, compared with the approved design, help expose those differences. They complement behavioural checks.

## What this has changed for us

The useful change has been how early we have to explain the product. Writing the workflow forces us to turn an idea into journeys, dependencies, ownership and acceptance criteria. That work helps me see questions I have not answered yet.

Once those decisions are written down, the agents can spend sustained time implementing, exercising and reviewing the result. They can return to a failed journey with a trace or a reproducible case, repair it and check the integrated product again. That is where much of the improvement I see comes from.

There is a cost in execution time, model usage, environment maintenance and reviewing the output. I would not set up this much orchestration for a small copy change. It has been useful for milestones that cross several parts of an application and for audits where we want every listed surface examined consistently.

I still need to decide whether the product makes sense and whether its experience is good. The workflow gives me a more complete implementation and a more detailed record to make that judgment from: the agreed behaviour, the code that implements it, the tests that exercised it and the gaps that remain.
