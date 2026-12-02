title: Building a durable agent runtime with Temporal
date: 2026-12-01
about: Agent runtimes
category: Engineering
cover: /img/posts/how-flowmaestro-runs-durable-workflows-wide.webp
card: /img/posts/how-flowmaestro-runs-durable-workflows-card.webp
summary: How to build an agent runtime around Temporal Workflows and Activities, with TypeScript examples for model calls, tool execution, human approval, retries and history management.

I have been spending time on the execution side of agents: how a conversation becomes a sequence of model calls and tool operations, how it waits for someone to respond, and how that work continues after a process stops.

Temporal gives that coordination a durable foundation. An agent can call a model, request approval, use a tool and continue later without depending on one application process remaining alive throughout the interaction.

The interesting design work is deciding what belongs in the Workflow, where an Activity begins and ends, and which state needs to survive each boundary. Those choices affect retries, external effects, conversation history and the way a person follows the agent’s progress.

This article develops an illustrative TypeScript architecture, informed by building a Temporal-based execution system. The examples explain individual mechanisms rather than forming a complete application. Provider adapters, authentication, database schemas and deployment configuration are left to the application. The framework comparison is based on primary documentation reviewed in December 2026.

## The parts of an agent runtime

An agent runtime needs a place for durable coordination, a way to execute outside operations, and a representation of the conversation and its current task.

In this architecture, the API accepts a task and starts a Temporal Workflow. Workers poll a task queue. Workflow code decides what happens next; Activities perform model calls, tool operations and persistence. A separate application projection provides the conversation view and progress updates.

![An API starts a durable execution. Temporal maintains history and task queues, workers run the agent loop and Activities, and application records provide the interface view.](figure:temporal-system)

Temporal’s history and the application database have different jobs. The history supports execution recovery. The application database supports queries such as “show this user’s conversations” or “list tasks waiting for approval.” A live event stream can update the interface, but it should not be the only place where an important state transition exists.

The agent policy remains application code: which model to call, which tools are available, what requires approval, and when to finish. Temporal supplies the machinery for coordinating those decisions across failures and waits.

## Workflow code and Activity code

A Workflow schedules operations and reacts to their results. Temporal records execution events and can reconstruct the Workflow by replaying its code against that history. Recorded Activity results are reused during replay; reconstructing the Workflow does not itself repeat an already acknowledged model call. An incomplete Activity can require another attempt. [Temporal durable execution](https://docs.temporal.io/durable-execution)

This boundary is especially useful for agents. A model response is variable, but once its Activity completion is recorded, the orchestration can use that particular response consistently during replay.

A compact contract might look like this:

```ts
type Message =
  | { role: "user"; content: string }
  | {
      role: "assistant";
      content: string;
      toolCalls?: ToolCall[];
    }
  | {
      role: "tool";
      content: string;
      toolCallId: string;
    };

type ToolCall = {
  id: string;
  name: string;
  args: Record<string, unknown>;
};

type ModelTurn = {
  text: string;
  calls: ToolCall[];
};

type AgentActivities = {
  generate(input: {
    messages: Message[];
  }): Promise<ModelTurn>;

  runTool(input: {
    call: ToolCall;
    operationId: string;
  }): Promise<{ content: string }>;
};
```

The model adapter translates this internal representation into the provider’s tool-call protocol. It must preserve call IDs and the relationship between assistant requests and tool responses, including when several calls appear in one turn.

Workflow code should not make ordinary network requests or read mutable application configuration directly. Put those operations behind Activities, or pass the required configuration into the Workflow. This makes the source of each decision explicit.

## A small execution loop

The Workflow SDK’s `proxyActivities` creates typed handles for scheduling Activities. Awaiting one of these handles schedules work through Temporal; it is not an in-process call to the provider adapter.

Here is the basic loop, using the contracts above:

```ts
import {
  proxyActivities,
  workflowInfo,
} from "@temporalio/workflow";

const { generate, runTool } =
  proxyActivities<AgentActivities>({
    startToCloseTimeout: "2 minutes",
    scheduleToCloseTimeout: "10 minutes",
    retry: {
      maximumAttempts: 3,
      initialInterval: "1 second",
      backoffCoefficient: 2,
    },
  });

export async function agentTask(input: {
  messages: Message[];
}): Promise<string> {
  const messages = [...input.messages];
  const executionId = workflowInfo().workflowId;

  for (let turn = 0; turn < 20; turn++) {
    const response = await generate({ messages });
    messages.push({
      role: "assistant",
      content: response.text,
      toolCalls: response.calls,
    });

    if (response.calls.length === 0) {
      return response.text;
    }

    for (const [index, call] of
      response.calls.entries()) {
      const result = await runTool({
        call,
        operationId:
          `${executionId}:${turn}:${index}`,
      });
      messages.push({
        role: "tool",
        content: result.content,
        toolCallId: call.id,
      });
    }
  }

  return "Stopped at the configured turn limit.";
}
```

The finite turn limit is an application budget, chosen here for illustration. Production limits might include elapsed time, model tokens, tool cost and a maximum number of external operations. A normal return at the limit is also a product decision: another application might return a structured `budget_exhausted` result or escalate to a person.

The tools run sequentially in this example. That makes ordering clear when one operation changes information another will read. Independent read-only tools could run concurrently, provided their results are matched back to the correct calls.

The operation ID stays stable when an Activity is retried. If this loop later continues into another Run, its logical turn counter must continue too; resetting the counter under the same Workflow ID could reuse an identity for a different intended operation.

This example deliberately excludes approval handling. Tools with external effects should pass through the authorization and review boundary described below before they are scheduled.

## What a retry can repeat

The Activity options above contain two different time budgets. Start-to-Close bounds an individual attempt. Schedule-to-Close bounds the overall scheduled Activity, including queueing and retries. The values should reflect the provider and operation, rather than being shared unquestioningly across every tool. [Temporal Activity timeouts](https://docs.temporal.io/develop/typescript/activities/timeouts)

A read-only search and an operation that creates a customer record have different consequences when repeated. Retrying the model can also incur another charge if the provider handled a request whose response was lost.

Consider a ticket-creation Activity. The service accepts its request, creates a ticket, and then the worker stops before Temporal records completion. Another Activity attempt cannot infer from the missing acknowledgement whether the ticket exists.

![An external operation succeeds before completion is recorded. A retry needs the same operation identity so the provider can recognize it as the same intended action.](figure:temporal-retry)

The adapter should carry the logical operation ID through to a provider that supports idempotency. For an illustrative service that explicitly supports an `Idempotency-Key` header:

```ts
import { ApplicationFailure } from
  "@temporalio/common";

export async function createTicket(input: {
  operationId: string;
  title: string;
}) {
  const response = await fetch(
    `${process.env.TICKET_API_URL}/tickets`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": input.operationId,
        Authorization:
          `Bearer ${process.env.TICKET_API_TOKEN}`,
      },
      body: JSON.stringify({ title: input.title }),
      signal: AbortSignal.timeout(30_000),
    },
  );

  if ([400, 401, 403, 422].includes(response.status)) {
    throw ApplicationFailure.nonRetryable(
      "Ticket request needs correction",
      "InvalidTicketRequest",
    );
  }
  if (!response.ok) {
    throw new Error(`Ticket API: ${response.status}`);
  }
  return response.json();
}
```

The provider must actually implement deduplication for that key, with a retention window covering the possible retries. Sending an arbitrary header does not create this guarantee. The adapter should validate the successful response and classify other statuses according to the provider’s contract, including rate limits and their retry guidance.

A local operation ledger can record intent and outcomes, but recording intent alone cannot make an external service transactional. If a provider has no idempotency support, the application needs a way to query or reconcile uncertain results, or route them to review rather than repeat them automatically.

It is useful to test the exact acknowledgement gap. A successful retry test that fails before the request leaves the worker does not exercise the same problem.

## Human approval as execution state

An approval request has an identity, a proposed action and a decision. The identity should bind the response to that exact action, including any relevant argument version. A decision for an earlier proposal should not approve a later one by accident.

Temporal Signals can deliver decisions to a running Workflow. Queries can expose current state without changing it; Updates are another option when the sender needs a validated request with a result. [Workflow message passing](https://docs.temporal.io/develop/typescript/workflows/message-passing)

A synchronous signal handler can store an answer while the main Workflow waits:

```ts
import {
  condition,
  defineSignal,
  setHandler,
} from "@temporalio/workflow";

type Decision = {
  requestId: string;
  approved: boolean;
};

export const reviewDecision =
  defineSignal<[Decision]>("reviewDecision");

// Initialize inside the Workflow, before publishing
// any approval requests. Restored state can seed it.
const decisions = new Map<string, Decision>();
const expectedReviews = new Set<string>();

setHandler(reviewDecision, (answer) => {
  if (!expectedReviews.has(answer.requestId)) return;
  if (decisions.has(answer.requestId)) return;
  decisions.set(answer.requestId, answer);
});

async function waitForReview(requestId: string) {
  expectedReviews.add(requestId);

  // An Activity persists a review request for the UI.
  // The expected ID is registered before it is visible.
  await publishReviewRequest({ requestId });

  const arrived = await condition(
    () => decisions.has(requestId),
    "24 hours",
  );

  const answer = decisions.get(requestId);
  expectedReviews.delete(requestId);
  decisions.delete(requestId);
  return arrived && answer?.approved === true;
}
```

This is a Workflow-body fragment; `publishReviewRequest` represents an Activity proxy, not a direct database call. The handler is registered once per Workflow invocation. The caller uses the returned boolean to decide whether to schedule the proposed tool operation.

Registering the expected request before publishing lets a fast response arrive before the code reaches `condition`. Keeping the first decision prevents a repeated message from replacing it. Late responses after expiry are ignored. A fuller review system should retain the audit record, correlate the proposal content, and define whether a decision can ever be revised.

![A review request is registered before being published. A correlated response is stored by the signal handler, and the Workflow resumes or reaches its deadline.](figure:temporal-review)

The API must authenticate the reviewer and verify their permission to decide that request. Knowing a Workflow ID or a request ID is not authorization. Human approval also does not replace tool-side validation: arguments, tenant boundaries and credentials still need checking when the action executes.

## Timers and cancellation

A long delay belongs in Workflow coordination when nothing needs to execute during the wait:

```ts
import { sleep } from "@temporalio/workflow";

await sleep("30 minutes");
await checkForUpdatedInformation({ taskId });
```

Here `checkForUpdatedInformation` is an Activity proxy. A Workflow timer allows the wait to survive worker restarts without reserving an Activity slot for a JavaScript `setTimeout`. It also makes the wait visible in the execution’s history. [Workflow timers](https://docs.temporal.io/develop/typescript/workflows/timers)

Cancellation needs equally explicit semantics. An application can stop scheduling future work, request cancellation of ongoing work and arrange cleanup. None of those actions reverses a request already accepted by an external service.

Long-running Activities can use heartbeats and cooperate with cancellation. A Workflow can use cancellation scopes to manage groups of operations. The application still needs to define how a tool that has already changed external state is reconciled or compensated. [Cancellation scopes](https://docs.temporal.io/develop/typescript/workflows/cancellation-scopes)

For a person pressing Stop, the interface should distinguish cancellation requested from cancellation completed, and show any external operation whose outcome remains unresolved.

## Parallel work and graph scheduling

An agent may request several independent reads, or a graph may expose several ready nodes. A batch is a straightforward way to bound concurrency:

```ts
const batch = readyNodes.slice(0, concurrency);
const results = await Promise.all(
  batch.map((node) => executeNode({
    node,
    context: contextSnapshot,
  })),
);
applyResults(results);
```

In this simplified example, `executeNode` is an Activity proxy and `applyResults` is deterministic state logic. All operations read the same context snapshot. The batch applies results after every operation finishes.

That introduces a scheduling barrier. If A finishes quickly and C depends only on A, C still waits for another slow operation B in the same batch. This can be a reasonable tradeoff for simple state visibility and predictable result ordering.

![A and B run in a batch. C depends only on A, but waits until B finishes because the scheduler processes the complete batch before scheduling again.](figure:temporal-batch)

A scheduler that processes individual completions can release C sooner. It also needs rules for merging concurrent updates, propagating failures and deciding what each new node sees. Changing that scheduling policy can change the Temporal command sequence, so existing histories must be considered during rollout.

Joins need a documented meaning too. An all-success join differs from a branch merge that permits skipped predecessors. A best-effort join might continue after some failures while requiring downstream code to handle missing results. Those are application semantics; durability preserves their execution but does not choose them.

## Keeping histories and artifacts manageable

An agent accumulates several kinds of history. Temporal stores execution events. The application stores conversation and audit records. The model receives a selected context. Each has a different size budget and retention purpose.

Avoid using Activity results as a transport for entire documents when the Workflow only needs a reference. A compact artifact description can contain an ID, checksum, media type and schema version. An Activity can load the content when it is actually needed.

Truncating a result after the Activity completes does not remove its earlier payload from Temporal history. The size boundary needs to be designed before the result is returned to orchestration.

Artifact storage also becomes part of recovery. A reference is only useful if the referenced version remains available and access-controlled for the lifetime of executions that depend on it. Replacing a file at the same key with new content can silently change what a later operation reads.

### Continue-As-New

For a long-running agent, Continue-As-New starts a fresh Run under the same Workflow ID. The new Run has its own Run ID and history, and receives the state explicitly passed into it. [Continue-As-New](https://docs.temporal.io/develop/typescript/workflows/continue-as-new)

The rollover decision should happen at a safe boundary: outstanding operations have completed, accepted input is accounted for, and message handlers have finished. A continuation sketch might be:

```ts
import {
  allHandlersFinished,
  condition,
  continueAsNew,
  workflowInfo,
} from "@temporalio/workflow";

// At the end of a completed logical turn:
if (workflowInfo().continueAsNewSuggested) {
  await persistConversationDelta({
    threadId: state.threadId,
    messages: unsavedMessages,
  });
  await condition(allHandlersFinished);

  // Read the latest state after the awaited operations.
  return continueAsNew<typeof durableAgent>({
    ...state,
    messages: selectModelContext(messages),
    pendingInput: [...pendingInput],
    expectedReviews: [...expectedReviews],
    decisions: [...decisions.values()],
    nextOperationSequence,
  });
}
```

This fragment assumes a `durableAgent` Workflow with a matching continuation input type. `persistConversationDelta` is an Activity; `selectModelContext` is a deterministic selection function. If reducing context requires a model-generated summary, generate it in an Activity and record its result.

![Continue-As-New carries explicit agent state into a fresh Run while preserving the Workflow ID. Queued input, decisions and operation counters need deliberate transfer.](figure:temporal-history)

The next invocation must rebuild the queues and maps from those parameters before accepting more work. A local variable is not transferred automatically. Stable operation counters, deduplication state, budgets, disabled tools and pending messages all deserve attention.

Senders should address the logical Workflow and have a retry strategy for messages that race with rollover. Business-important inputs can also be durably recorded at admission and deduplicated by message ID when delivered. Continuation is a lifecycle boundary to test under concurrent input, not only at an otherwise idle moment.

## Starting work reliably

A caller needs a durable task identity before retries begin. If a repeated request creates a new identity each time, it can start duplicate logical work even when each individual Workflow has a unique ID.

A basic Temporal client call looks like this:

```ts
await client.workflow.start("agentTask", {
  workflowId: `agent-task:${acceptedTaskId}`,
  taskQueue: "agent-runtime",
  args: [{ messages: initialMessages }],
});
```

`acceptedTaskId` should come from admission logic that recognizes a retried client request. The application must also choose its policy for a Workflow ID that is already running or has completed.

If admission creates a database record and starts a Workflow, those are separate writes. An outbox can record the intent to start within the application transaction, and a dispatcher can retry the start using the same task identity. A reconciler can detect tasks whose start was never confirmed.

The same care applies to UI events. Persist a meaningful state transition, then publish an update or let the interface query the durable record. Decide whether a notification failure should fail execution or simply delay what the user sees. An event stream is useful for responsiveness, while a queryable state provides a way to catch up after reconnecting.

## Worker capacity and operational limits

A task queue connects scheduled work with compatible workers. Worker concurrency controls how much work a process accepts, while application limits control how much a particular agent or tenant may schedule.

These limits should be considered together. Ten agents each requesting ten tools can create far more demand than a worker configured for ten concurrent Activities. Provider rate limits, database connections, memory and queue delay all influence the resulting behavior.

Separate queues can isolate expensive document processing from short model or integration calls. They only create that isolation when workers and capacity are actually configured accordingly. Queue names alone do not establish separate resource pools.

I would track model latency and token usage alongside Activity attempt count, queue delay, approval age and unresolved external operations. The runtime’s completion status should also be distinguished from the application result: a Workflow can return a normal value describing a task that was rejected or could not be completed.

## Comparing the framework choices

Agent frameworks and durable runtimes can supply different parts of this architecture. It helps to compare the execution boundary, state model and operational responsibilities rather than treat every framework as a direct substitute.

The following comparison is architectural. It is not a throughput or cost benchmark.

![Frameworks differ in their application abstractions and recovery foundations: graph checkpoints, integrated agent runtimes, journaled handlers, durable function steps or PostgreSQL-backed workflows.](figure:temporal-frameworks)

### LangGraph

LangGraph makes graph state and agent control flow explicit. Its persistence model associates checkpoints with a thread, while its fault-tolerance facilities cover retries and node failures. A durable deployment still needs suitable persistence and an execution environment; an in-memory checkpointer does not provide that operational foundation. [Persistence](https://docs.langchain.com/oss/python/langgraph/persistence) and [fault tolerance](https://docs.langchain.com/oss/python/langgraph/fault-tolerance)

Its interrupts are useful for human input. Resuming an interrupted node can re-execute code earlier in that node, so the documentation calls out idempotency for side effects preceding an interrupt. [Interrupts](https://docs.langchain.com/oss/python/langgraph/interrupts)

For a team building its own agent graph, this is substantial overlap with state-transition and conversation logic. The comparison with Temporal requires examining the chosen deployment and recovery model as well as the graph API.

### Pydantic AI

Pydantic AI provides agent, model and tool abstractions with integrations for durable execution. Its Temporal integration requires the agent to execute within the appropriate Temporal Workflow; durability configuration alone does not turn a standalone agent invocation into a durable execution. [Durable execution](https://pydantic.dev/docs/ai/capabilities/durable_execution/overview/) and [Temporal integration](https://pydantic.dev/docs/ai/capabilities/durable_execution/temporal/)

It illustrates how the layers can compose. A team can choose an agent library for structured outputs and tool definitions while retaining Temporal for execution. Language, deployment and adapter boundaries still matter when integrating it with an existing TypeScript system.

### Restate

Restate offers services, keyed Virtual Objects and Workflows. Virtual Objects provide isolated state and single-writer coordination per key, while Workflows provide a lifecycle for a multi-step process. [Service types](https://docs.restate.dev/foundations/services)

Operations wrapped in `ctx.run` have their results recorded for recovery. Unacknowledged external effects still require care, including cases where an earlier attempt continues executing after its connection is lost. [Durable steps](https://docs.restate.dev/develop/ts/durable-steps)

The keyed-state model is particularly relevant when an agent’s work is organized around a conversation or entity. It is a different way to express coordination, while approval policy, tool validation and external deduplication remain application concerns.

### Inngest

Inngest organizes work around event-triggered functions and durable steps. Its current documentation distinguishes continuing between successful steps in the same execution from resuming after waits or failures with recorded step results. It should not be described as restarting the handler after every ordinary successful step. [Durable workflows](https://www.inngest.com/docs/durable-execution/durable-workflows)

This model fits work originating in webhooks, schedules and application events. An agent application still needs stable step identities, a conversation model and a deployment strategy for executions that outlive a code version.

### DBOS

DBOS provides a workflow library backed by PostgreSQL, with workflow and step state stored in a system database. Its core model does not require a separate orchestration server. The documentation recommends Conductor for production coordination and operational tooling, particularly across distributed workers. [Architecture](https://docs.dbos.dev/architecture)

Recorded step results support recovery, with durable step behavior depending on execution inside the workflow context. [Workflows](https://docs.dbos.dev/typescript/tutorials/workflow-tutorial) and [steps](https://docs.dbos.dev/typescript/tutorials/step-tutorial)

That makes it an interesting option for an application already organized around PostgreSQL. The infrastructure shape changes, while capacity planning, compatible deployments and the external-effect boundary still need deliberate design.

## Code changes and recovery tests

An execution can remain active longer than the code version that started it. Changing the order of scheduled Activities, inserting a timer or altering graph scheduling can affect replay compatibility. Temporal provides versioning approaches for evolving Workflow code while histories remain active. [Workflow versioning](https://docs.temporal.io/develop/typescript/workflows/versioning)

Passing a versioned agent configuration into the Workflow can preserve the policy used for a task. It does not freeze the worker code that interprets that configuration. Both policy versioning and execution-code compatibility need attention.

I would test this runtime at its recovery boundaries:

- Replay recorded histories against a candidate worker build.
- Stop a worker after an external service accepts an operation but before completion is recorded.
- Deliver duplicate, early and late approval responses.
- Continue-As-New while messages arrive, verifying ordering and deduplication.
- Restart workers during a timer or a human-input wait.
- Interrupt admission between recording a task and confirming its Workflow start.
- Make progress publishing unavailable and verify that the intended task behavior remains clear.

Unit tests are useful for graph rules, budgets and state transformations. These failure scenarios add evidence about how the complete execution behaves when processes and services stop at inconvenient points.

## Putting the pieces together

A durable agent runtime combines a conversation model, explicit tool boundaries, stable operation identities and a way to resume coordination. Temporal makes it practical to express that coordination as code while preserving the history needed for recovery.

The choices around it remain important: when to ask for approval, how to classify a failed tool call, what to retain across continuation, and how to explain an uncertain outcome to the person waiting for a result.

I have enjoyed working through these details because they connect directly to the experience of using an agent. A task can wait for a person, recover from an interruption and continue with the right context. Clear execution boundaries make that behavior easier to build, test and understand.
