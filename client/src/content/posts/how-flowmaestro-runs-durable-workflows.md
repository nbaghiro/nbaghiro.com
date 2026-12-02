title: How FlowMaestro runs durable workflows
date: 2026-12-01
about: FlowMaestro
category: Engineering
cover: /img/posts/how-flowmaestro-runs-durable-workflows-wide.webp
card: /img/posts/how-flowmaestro-runs-durable-workflows-card.webp
summary: A source-level look at FlowMaestro’s Temporal graph scheduler and agent loop, including replay, retries, human review and history rollover, with comparisons to LangGraph, Pydantic AI, Restate, Inngest and DBOS.

FlowMaestro lets someone arrange work as a graph: receive an input, call a model, use an integration, make a decision and continue along the appropriate branch. Some runs also need a person to review an answer before anything else happens.

I wanted to look closely at the machinery underneath those interactions. A workflow may be waiting for a model when a worker restarts. An integration may accept a request before the connection drops. An agent may produce enough conversation history that continuing in the same execution becomes expensive.

Our implementation uses Temporal for durable execution, with application code deciding how graphs and agents progress. Reading that code alongside newer frameworks helped me separate the parts supplied by the runtime from the decisions we still own.

This is a review of the FlowMaestro working tree on 1 December 2026, based on revision `6b32b88b22ec` with local development changes present. It describes the inspected implementation, rather than a verified production deployment. The main focus is the visual-workflow orchestrator and the agent orchestrator; the repository also contains trigger, document and persona workflows. Framework comparisons use the documentation linked below, reviewed on the same date.

## Where execution lives

The public workflow API creates an application execution record and starts a Temporal Workflow. A worker polls the task queue and runs the orchestration code. That code schedules Activities for work such as calling a model or an external service.

Temporal maintains the execution history. FlowMaestro separately maintains application records and publishes progress events for the interface. These stores serve different purposes: an execution row makes a run discoverable in the product; a progress event updates a screen; the Temporal history allows orchestration to recover.

![The public API creates an application record and starts Temporal execution. A worker runs orchestration and Activities; database records and Redis events serve the application interface.](figure:temporal-system)

In the inspected public v1 route, the Temporal Workflow ID is `execution-${execution.id}`. The request returns HTTP 202 with the application execution ID. A caller can then follow the run without holding the initial HTTP connection open.

Creating the database row and starting the Workflow are separate operations. A failure between them can leave a pending application record without a corresponding started execution. A stable Temporal ID helps identify a particular execution, but it does not deduplicate two API requests that each create a new database row.

That admission boundary deserves its own recovery mechanism. An outbox or a reconciliation job could find records whose start has not been confirmed and retry with the same execution identity. This is an improvement to the inspected path, not a guarantee already supplied by the route.

## What Temporal records

A Temporal Workflow describes coordination: schedule an Activity, wait for its result, choose the next action or wait for an external signal. The service records events associated with that execution. When a worker needs to reconstruct it, the SDK replays the Workflow code against the recorded history.

A completed Activity result can be supplied from history during replay. The external operation inside that Activity is not called again merely because orchestration is being reconstructed. A failed or unacknowledged Activity may need another attempt. These are different paths through recovery. [Temporal’s durable execution documentation](https://docs.temporal.io/durable-execution)

The distinction makes model calls practical here. The orchestration needs to behave consistently when replayed, while a model response is inherently variable. FlowMaestro puts model calls behind Activities, so an acknowledged result becomes an input to later orchestration decisions.

The same reasoning applies to HTTP calls, integration operations and other outside interactions. Keeping them behind Activities creates a recovery boundary. The code inside that boundary still needs to handle retries correctly.

## Turning an editor graph into executable work

The graph builder produces the structure the scheduler consumes. It builds paths and dependency relationships, transforms loop structures into sentinels, expands parallel structures, and constructs nodes and typed edges. It also calculates execution levels and carries the graph’s concurrency limit, which defaults to ten.

The builder lives under `activities/execution/builder.ts`, but the orchestrator imports and calls its construction logic directly. Its location in the directory tree does not make that invocation a Temporal Activity. This is application logic running as part of orchestration and therefore part of the replay-compatibility surface.

The execution state separates nodes into pending, ready, executing, completed, failed and skipped sets. A node’s dependencies determine whether it can become ready. The graph definition provides the relationships; the queue state records what has happened in this run.

This separation is useful for a visual editor. A connector on the canvas has to become a precise dependency rule. Branch selection also has to explain what happens to the branch that was not selected, so downstream work does not wait indefinitely for an output that will never arrive.

The current implementation should not be read as evidence of unrestricted cyclic graph execution. Loop-related construction and state helpers exist, but the inspected while-loop start evaluator primarily checks the iteration limit. I would validate complete loop semantics separately before describing arbitrary cycles as supported by this scheduler.

## The scheduler advances in batches

The central scheduling loop gets a bounded set of ready nodes, marks them as executing, and starts their work concurrently. It then waits for `Promise.all` before applying their results and choosing another set of nodes.

A simplified rendering of that structure is:

```js
const ready = getReadyNodes(queue, workflow);
queue = markExecuting(queue, ready);

const results = await Promise.all(
    ready.map((id) => executeNodeWithContext(id, contextSnapshot))
);

for (const result of results) {
    // Store outputs, apply branch decisions and update queue state.
}
```

This is an explanation of the control flow, not a replacement for the implementation. Error handling, review signals, validation and accounting surround it.

Each node in a batch receives the same context snapshot. Results are processed in the order returned by the mapped array, rather than in the order the external calls finish. That gives the batch a clear point at which its outputs become available to the next scheduling pass.

It also creates a barrier. Suppose nodes A and B are ready together. A finishes quickly, and C depends only on A. C still waits for B because the scheduler has not finished collecting the batch.

![Illustrative timing: A finishes before B, but C, which depends only on A, starts after the whole batch completes. This shows scheduling behavior, not measured performance.](figure:temporal-batch)

An alternative scheduler could process individual completions and release newly ready nodes sooner. That would change result ordering, context visibility and the Workflow’s command sequence. It is a meaningful design change requiring replay-aware rollout, rather than a small substitution of one promise helper for another.

### How branches join

The readiness rule for a node with several dependencies is particularly important. All its dependencies must be terminal—completed, failed or skipped—and at least one must have completed successfully.

That accommodates a conditional branch: one predecessor completes and another is skipped, allowing the branches to rejoin. It also allows a join after one predecessor completes and another fails. The downstream node must therefore be prepared for missing inputs; readiness does not imply that every incoming branch produced a successful result.

At the end, the orchestrator can return `success: false` with partial outputs. Returning that object normally can leave the Temporal Workflow in a Completed state even though the application run failed. Operational views need both the runtime lifecycle and the application result to describe what happened accurately.

## Retries and external effects

The graph’s main Activity proxy uses a ten-minute Start-to-Close timeout and a retry policy allowing three attempts with exponential backoff. Validation uses a shorter timeout and no retries. Event Activities have their own short timeout and a single attempt.

Start-to-Close limits an individual Activity attempt. It should not be interpreted as a ten-minute budget for the whole graph or for all retries combined. The inspected proxy does not establish a separate Schedule-to-Close budget for that work.

The repository defines additional retry policies, but the generic graph `executeNode` call uses the default policy. A policy constant elsewhere in the codebase does not show that every corresponding node type actually uses it.

Consider an integration that creates a support ticket:

1. An Activity sends the request.
2. The external service creates the ticket.
3. The worker stops before Temporal records the Activity completion.
4. Another attempt sends the request again.

The runtime can recover the orchestration while the external action is repeated. The missing acknowledgement makes the outcome uncertain from the runtime’s perspective.

![An external service accepts an operation before the Activity completion is recorded. A subsequent attempt needs the same operation identity to avoid creating a duplicate.](figure:temporal-retry)

For an operation that supports it, I would give the external request a stable idempotency key derived from the application execution, node and logical operation. A second intended operation needs a different identity; a retry of the same operation needs the same one. The Activity attempt number would be the wrong distinction to use.

Some providers support request keys directly. Others require a local operation ledger and a way to reconcile uncertain outcomes. This article does not establish that every FlowMaestro integration has that protection. It is an integration-level property to verify independently of Temporal’s recovery behavior.

Retryability also depends on how a handler reports failure. An exception can activate an Activity retry policy. A returned failure value is a completed Activity result as far as the runtime is concerned. Tests need to cover the actual handler contract, including errors that an integration converts into structured output.

## Waiting for a person

The graph orchestrator registers signals for cancellation, pause, resume, context updates and human-review responses. A signal gives an external caller a way to deliver information to a running Workflow.

Pause is checked between batches. The orchestrator waits on a Temporal `condition` until resumed or cancelled. It does not need to occupy a running Activity just to wait for that condition.

Human review follows a related path. A node returns a pause request, the current batch finishes, and the orchestrator processes the result. It marks review as pending and waits for a response or cancellation. The response is then made available to the continued execution.

![Review progresses from a node result to a durable wait and then a response. The current handler has one pending-review slot; correlated requests and buffered early responses are proposed improvements.](figure:temporal-review)

There are useful constraints to acknowledge in the current implementation. The review handler uses one pending-review state rather than a map of request IDs. It accepts a response only when review is already pending, so an early response is not buffered by this handler. The wait does not apply a timeout even though timeout information can appear in the review payload.

For multiple outstanding reviews, I would use explicit request IDs, response deduplication and a durable inbox for responses arriving before the waiting branch is reached. Authorization belongs at the API boundary as well; these observations about the Workflow handler do not establish how the separate API validates a reviewer.

Cancellation is cooperative in this loop. A cancellation signal sets state that the scheduler checks at its coordination boundaries. It does not automatically terminate a currently running model call or undo an external request.

### The ordinary wait node is different

The ordinary wait-node handler currently uses a JavaScript timer inside an Activity. It is not implemented as a Temporal Workflow timer.

That distinction affects resource use and recovery. The Activity remains occupied while waiting, and an Activity retry can repeat the wait calculation or duration. A sufficiently long wait also encounters the Activity’s timeout budget.

Moving that node’s waiting behavior into a Workflow timer would align it with the durable waiting model used for orchestration. The source shows both approaches today, so it would be misleading to describe every visual wait as equivalent.

## Application context and execution history

FlowMaestro maintains inputs, workflow variables, per-node outputs and shared context. Updates produce new context state rather than mutating the previous snapshot directly.

When constructing a node’s available values, workflow variables can override input keys. Outputs are exposed under their node IDs, and selected output keys are also flattened when they do not already exist. Namespaced references make dependencies easier to follow when several nodes produce fields such as `text` or `result`.

The context implementation has size controls: a default one-MiB output estimate, a fifty-MiB overall threshold, and pruning settings. Oversized output can become a truncated preview. The estimate uses serialized string length rather than an exact encoded transport size.

These controls operate on application context. By the time an Activity result is processed there, the result has already crossed the Temporal boundary. Truncating it afterward does not remove its earlier representation from execution history or make an oversized incoming Activity payload safe.

For large documents or model artifacts, a stronger boundary would store the content externally and pass a compact reference containing an artifact ID, checksum and schema version. Retention would need to preserve artifacts for as long as recoverable executions depend on them. That is an architectural direction, not something this review proves is applied throughout the current graph path.

There are also editor checkpoints in the repository. The inspected revert route restores a workflow-definition snapshot. It is not an execution-history checkpoint. Restoring an earlier canvas, reconstructing a running Workflow, and reducing the context sent to a model are three separate operations.

## The agent loop has its own lifecycle

The agent orchestrator coordinates a conversation rather than a fixed editor graph. It loads configuration, prepares message state, calls a model through an Activity, validates the response, and executes requested tools before continuing.

Tool calls in the inspected loop are executed sequentially. A model response containing several calls does not automatically produce parallel tool execution. A failed-tool set also affects which tools are offered to subsequent model calls within that run.

When the agent needs more input, it waits on a condition with a five-minute timeout. The incoming user message is stored in a single pending-message slot. If several messages arrive before that slot is consumed, later messages can overwrite earlier ones. A conversation that needs to preserve every message should use an ordered queue with message identities.

### Starting a fresh history

The agent uses `continueAsNew` at fifty-iteration boundaries. It persists unsaved messages, prepares a reduced message state and passes continuation parameters into a new Run. A guard prevents a Run starting at the boundary from immediately continuing again without doing work.

Temporal Continue-As-New keeps the Workflow ID while creating a new Run ID and a fresh history. Application state must be explicitly carried into that next Run. [Temporal’s TypeScript Continue-As-New documentation](https://docs.temporal.io/develop/typescript/workflows/continue-as-new)

![An agent continues under the same Workflow ID with a new Run ID and history. Selected conversation and accounting state crosses the boundary explicitly.](figure:temporal-history)

The continuation arguments include the application execution and thread identities, serialized conversation state, iteration count and credit-accounting values. They do not include every local variable. The failed-tool set, pending user-message slot and `threadOnly` flag are examples worth auditing when checking continuity across this boundary.

The visual graph orchestrator does not use the same history-rollover mechanism. The existence of Continue-As-New in the agent path should not be generalized to every Workflow in the repository.

Three budgets remain separate here: the model’s context window, the stored conversation and the Temporal execution history. Reducing conversation context helps a model call. Persisting messages supports the product’s thread view. Continue-As-New bounds a Run’s history. Each needs its own retention and correctness rules.

## Worker capacity and application events

The inspected worker polls `flowmaestro-orchestrator` and permits ten concurrent Activity tasks and ten concurrent Workflow tasks. These settings are different from the graph’s per-run node concurrency. Several graph runs can compete for the same worker’s Activity capacity.

Other queue names exist in constants, but that alone does not demonstrate separate worker deployments. Likewise, the checked-in Kubernetes manifest describes a single-replica Temporal service backed by PostgreSQL; it does not establish the topology or availability of a live installation.

The worker has a graceful shutdown period and marks itself unready before shutting down. Those controls help stop new work from being directed to a terminating process, while recovery still depends on the execution and Activity boundaries already described.

Progress publishing also affects the critical path. The orchestrators await event Activities. In the event implementation, application database updates and Redis publishing occur in sequence, without an atomic transaction covering both.

The UI event stream is therefore a projection of execution state with its own failure possibilities. Comments describing publishing as fire-and-forget do not change the awaited call sites. A publishing failure that rejects through that path can influence orchestration, so testing event-service availability belongs alongside testing model and integration failures.

## Comparing the framework choices

I found it more useful to compare recovery boundaries than to put every framework into the same category. An agent framework can provide message and tool abstractions while relying on a separate durable runtime. A durable runtime can recover work without deciding how an agent should reason or which tool it should choose.

The comparison below is about programming and recovery models, not measured throughput, cost or product maturity.

![The comparison separates graph and agent abstractions from durable execution infrastructure. FlowMaestro combines its own graph and agent policy with Temporal; other frameworks package different parts of that stack.](figure:temporal-frameworks)

### LangGraph: graph state and resumable agent work

LangGraph’s persistence model associates checkpoints with a thread. Its graph abstractions make state transitions and agent control flow explicit, and its fault-tolerance features include retries and handling of node failures. A production deployment still needs the appropriate persistence and execution environment; an in-memory checkpointer is not equivalent to a durable installation. [Persistence](https://docs.langchain.com/oss/python/langgraph/persistence) and [fault tolerance](https://docs.langchain.com/oss/python/langgraph/fault-tolerance)

Its interrupts provide a human-input mechanism. Resuming an interrupted node can execute earlier code in that node again, so side effects before the interrupt need care. The documentation specifically calls for idempotent effects in that position. [Interrupts](https://docs.langchain.com/oss/python/langgraph/interrupts)

For FlowMaestro, the overlap is strongest with our graph-state and agent-control code. Adopting it would involve reconciling state, scheduling and persistence semantics with the existing system. It would not automatically replace integration idempotency or the product’s execution records.

### Pydantic AI: agent structure with a durable backend

Pydantic AI illustrates how these layers can compose. Its durable-execution integrations connect agent work to runtimes including Temporal. The Temporal integration requires execution within the appropriate Temporal Workflow; adding durability configuration to an ordinary standalone agent call is not sufficient. [Durable execution overview](https://pydantic.dev/docs/ai/capabilities/durable_execution/overview/) and [Temporal integration](https://pydantic.dev/docs/ai/capabilities/durable_execution/temporal/)

This is a useful comparison for our agent orchestrator. Agent-library adoption and runtime selection can be separate decisions. We could evaluate model, tool and validation abstractions while retaining Temporal, although translating our TypeScript implementation to a Python-oriented agent library would introduce an additional language and integration boundary.

### Restate: durable handlers and keyed state

Restate offers services, keyed Virtual Objects and Workflows. Virtual Objects provide isolated state and a single-writer model per key; Workflows provide a distinct lifecycle and coordination primitives. These shapes can express entities or long-running processes directly. [Restate service types](https://docs.restate.dev/foundations/services)

Its durable steps record the results of operations wrapped with `ctx.run`. Recovery can reuse recorded results, while effects inside an unacknowledged attempt still need an idempotency strategy. The documentation also discusses attempts whose connections are lost while their code continues running. [Durable steps](https://docs.restate.dev/develop/ts/durable-steps)

For FlowMaestro, this would be a different way to express runtime coordination, with keyed objects potentially relevant to per-thread or per-execution state. Our graph interpretation, branch rules and application-facing records would still require implementation or migration.

### Inngest: event-triggered durable functions

Inngest expresses work as functions with durable steps and event-oriented coordination. Successful steps are recorded, and a resumed execution can reuse their results. Its current documentation makes an important distinction: ordinary successful steps can continue in the same handler execution; waits and failures can lead to another execution that uses previously recorded results. It is inaccurate to assume the function always restarts between every successful step. [Inngest durable workflows](https://www.inngest.com/docs/durable-execution/durable-workflows)

This would be a relevant model for workflows originating in webhooks, schedules or application events. FlowMaestro would still need to translate an editor graph into step identities and control flow, and specify what happens when a graph changes while older executions remain active.

### DBOS: durability through a library and PostgreSQL

DBOS puts durable-workflow support in an application library backed by PostgreSQL. Its system database stores workflow and step state; the core architecture does not require a separate orchestration server. Its documentation recommends Conductor for production coordination, recovery and operational tooling, particularly across distributed workers. [DBOS architecture](https://docs.dbos.dev/architecture)

Completed step results support recovery, and step behavior depends on executing within a DBOS workflow context. [TypeScript workflows](https://docs.dbos.dev/typescript/tutorials/workflow-tutorial) and [steps](https://docs.dbos.dev/typescript/tutorials/step-tutorial)

The operational difference from our Temporal service is substantial. It could suit an application that wants its durable execution close to an existing PostgreSQL-based deployment. It would still require capacity planning, compatible code deployment and a deliberate approach to external effects.

## Deploying code while executions remain active

Long-running work means old execution histories can outlive the code version that created them. Changing Workflow code must preserve compatibility with the commands those histories contain, or use an appropriate versioning strategy. Temporal documents patching and deployment approaches for this purpose. [TypeScript Workflow versioning](https://docs.temporal.io/develop/typescript/workflows/versioning)

In FlowMaestro, that compatibility surface includes the graph builder and scheduler, not just the function named `orchestratorWorkflow`. Changing branch readiness, Activity order or the scheduling barrier can change the commands produced during replay.

The Workflow definition is passed into execution, which helps distinguish a running graph from later editor changes. It does not freeze the worker implementation that interprets that graph. Definition versioning and runtime-code compatibility both matter.

I would retain representative execution histories and replay them against candidate worker builds. That checks a different property from running a fresh workflow successfully on the new version.

## What I checked, and what needs failure testing

For this review I ran six focused unit suites covering graph construction, queue state, context, both orchestrators and the workflow bundle. All 285 tests passed. The bundle test checks that the expected workflow functions are exported, which is an important condition for a worker being able to run them.

The repository also has helpers that start a local Temporal test environment. Their presence is useful, but I did not run a live server failure campaign for this article. The unit result does not prove crash recovery, production availability or external deduplication.

The next tests I would prioritize follow the boundaries identified in the source:

- Stop a worker after an external service accepts a request but before Activity completion is recorded. Verify one logical external effect.
- Replay recorded histories after changing graph construction or scheduling.
- Deliver review responses early, repeatedly and for different pending requests. Verify the intended request receives each answer.
- Cross an actual fifty-iteration Continue-As-New boundary and check conversation, accounting and queued-message continuity.
- Interrupt API admission between database creation and Workflow start, then verify reconciliation.
- Make event publishing unavailable and check the intended relationship between execution and UI updates.
- Exercise joins with one successful and one failed predecessor, checking both downstream inputs and the final application result.

These scenarios would give stronger evidence about recovery than increasing the number of ordinary successful-run tests alone.

## Where I would take the implementation next

Temporal already gives this system a useful execution foundation. Our code can coordinate model calls, integrations and external input while the runtime maintains the history needed to reconstruct that coordination.

The source review also makes the next steps fairly concrete: stable identities for external operations, a reconciled admission path, correlated human-review requests, Workflow timers for long waits, artifact references for large outputs and explicit state transfer at continuation boundaries.

I would address those before changing runtimes. Comparing frameworks has been valuable because each one makes certain decisions more visible: graph checkpoints, durable function steps, keyed state, event coordination or a database-backed execution library. Those perspectives help me evaluate our own boundaries without assuming that a different framework will settle all of them.

I have enjoyed working through this part of FlowMaestro. A small interaction in the editor leads to specific questions about ordering, persistence and recovery. Understanding those details makes it easier to explain what the system can currently do, and to design the tests needed for the next stage.

## Source map

The implementation discussion follows these repository paths, inspected on 1 December 2026:

- `backend/src/api/routes/v1/workflows/execute.ts` — public admission, execution identity and response.
- `backend/src/temporal/workflows/workflow-orchestrator.ts` — batch scheduling, signals, review and application results.
- `backend/src/temporal/activities/execution/builder.ts` — graph construction and transformations.
- `backend/src/temporal/core/services/context.ts` — readiness, context assembly and size controls.
- `backend/src/temporal/activities/execution/index.ts` and `handlers/logic/wait.ts` — node dispatch and the ordinary wait implementation.
- `backend/src/temporal/workflows/agent-orchestrator.ts` — model/tool loop, user input and Continue-As-New.
- `backend/src/temporal/activities/events.ts` — database projections and progress publishing.
- `backend/src/temporal/worker.ts`, `workflows.bundle.ts` and `core/constants.ts` — worker configuration, registration and policies.
- `backend/src/api/routes/checkpoints/revert.ts` — editor-definition restoration.
- `infra/k8s/base/temporal-deployment.yaml` — checked-in deployment configuration, not evidence of live topology.

The framework links throughout the comparison are primary documentation. Their APIs and deployment options can change; the comparison is a dated architectural reading, not a benchmark or a claim that every framework configuration has identical guarantees.
