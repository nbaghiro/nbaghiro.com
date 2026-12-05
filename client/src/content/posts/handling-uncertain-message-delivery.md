title: Handling uncertain outcomes in message delivery
date: 2026-12-05
about: Engineering
category: Engineering
cover: /img/posts/handling-uncertain-message-delivery-wide.webp
card: /img/posts/handling-uncertain-message-delivery-card.webp
summary: A practical delivery system for email and SMS, with transactional enqueueing, worker claims, bounded retries, provider callbacks and explicit handling of uncertain sends.

While working on Clientbridge, I spent time on what happens when a notification leaves the application but its outcome never makes it back. A booking confirmation or receipt can reach a provider just before the connection drops. At that point, another send might produce a duplicate, while leaving it alone might leave the customer without a message.

The delivery system records that uncertainty explicitly. It saves the intent to send in PostgreSQL, lets a worker claim it, and keeps separate states for provider acceptance, delivery, rejection and an unconfirmed outcome. Email callbacks can supply evidence after the original request has ended.

This article walks through that implementation, including the choices that deliberately stop automatic retries. The examples use a booking confirmation, but the same delivery layer carries other email, SMS and push notifications. The Python and SQL snippets are shortened illustrations of the protocol rather than complete application code.

## Save the delivery intent with the business change

Consider an operation that confirms a booking and sends an email. If the application sends the email before committing the booking, a database failure could leave the customer holding a confirmation for a change that never happened. If it commits first and then crashes before sending, the booking exists without a notification.

The application writes a delivery row in the same transaction as the business operation. That row contains the channel, serialized message, business identifier, stable delivery key and initial `queued` state. A rollback removes both changes. A commit makes the delivery visible to workers even if the request process stops immediately afterward.

```python
async with db.begin():
    booking.status = "confirmed"
    await enqueue(
        db,
        confirmation_payload,
        key=f"booking-confirmed:{booking.id}",
        business_id=booking.business_id,
    )
# Provider work begins only after the transaction commits.
```

![A booking change and queued delivery commit together in PostgreSQL. A worker claims the delivery, calls the provider outside the transaction, and records the outcome.](figure:delivery-boundaries)

This is the transactional outbox pattern. Here the delivery table is also the work queue: workers query due records directly. The background job system wakes the worker sooner, and a periodic sweep finds work that remains. Losing the wake-up does not erase the committed delivery.

The request path can dispatch one queued notice inline and wake the worker for the rest. Webhook processing leaves delivery work to the worker. That keeps provider latency out of the webhook response while preserving the saved intent.

## Give each intended message a stable identity

A unique delivery key identifies the logical notice. Enqueueing the same key with the same business and payload returns the existing delivery. Reusing the key for different content is rejected.

That payload comparison matters. Without it, a repeated key could quietly suppress an updated recipient or a changed confirmation. The caller needs to decide whether the operation is a retry of an earlier notice or a deliberate new message.

The implementation supports both policies. A notice can use a stable key derived from its kind and subject. An explicit new send can add a new identifier. Another queue wrapper incorporates a canonical payload hash into its key, so changed content represents a different delivery in that path.

These keys prevent duplicate intent inside the application. The email adapter also passes the delivery row's identifier as the provider idempotency key. Those are separate boundaries: the database identifies the application operation, and the provider decides whether repeated network requests represent the same send.

Resend documents a 24-hour retention window for its idempotency keys. The application stops eligible retries after 23 hours measured from delivery creation, leaving a margin within that provider window. This is a bounded policy, not indefinite deduplication. The SMS path does not pass an equivalent idempotency key in this implementation. [Resend idempotency keys](https://resend.com/docs/dashboard/emails/idempotency-keys)

## Claim work in a short transaction

A sweep reads up to 100 due delivery identifiers, ordered by their next eligible time and identifier. Each dispatch then locks its delivery row with `FOR UPDATE SKIP LOCKED` and checks the state and due time again.

```sql
SELECT *
FROM deliveries
WHERE id = :delivery_id
FOR UPDATE SKIP LOCKED;
```

Skipping a locked row lets another worker move on instead of waiting for the same delivery. PostgreSQL describes this as useful for queue-like access and notes that it provides an inconsistent view unsuitable for general-purpose reads. The dispatch recheck is what prevents a previously selected identifier from becoming permission to send after its state has changed. [PostgreSQL locking clauses](https://www.postgresql.org/docs/current/sql-select.html#SQL-FOR-UPDATE-SHARE)

For an eligible queued delivery, the worker generates a random claim token, sets the state to `sending`, and sets the next check five minutes ahead. It commits before making the provider request.

The row lock protects the decision to claim. The persisted state and lease protect the interval after that lock is released. The provider call runs outside the transaction, so a slow network request does not hold the database row locked for its duration.

## Keep the outcomes distinct

The delivery row uses six states. `queued` means eligible for a future attempt; `sending` means a worker has claimed it. `accepted` means the send call succeeded or an email callback reported acceptance. `delivered` records an email delivery callback. `failed` records a rejected send or a policy that prevents further attempts. `ambiguous` means the system lacks enough evidence to decide whether the send happened.

![Queued work becomes sending under a claim. A known temporary failure returns to queued, provider acceptance becomes accepted, and an uncertain result becomes ambiguous. Email callbacks can later report acceptance, delivery or failure.](figure:delivery-outcomes)

Acceptance does not establish that a person read a message. Even an email delivery event is a transport observation, not evidence that the recipient saw the content. The current SMS path records acceptance from the send response; it does not implement the same delivery-confirmation path as email.

The worker classifies errors according to what they tell it about the request:

| Observation | Recorded outcome | Next action |
| --- | --- | --- |
| Connection establishment or pool acquisition fails | `queued` | Try again after the retry delay |
| Provider returns HTTP 429 | `queued` | Try again within the retry window |
| Provider returns another HTTP 4xx | `failed` | Stop automatic attempts |
| Provider returns HTTP 5xx | `ambiguous` | Preserve the uncertain outcome |
| An unexpected exception occurs during sending | `ambiguous` | Preserve the uncertain outcome |
| Adapter reports a known undelivered result | `queued` or `failed` | Follow the adapter's explicit retry classification |
| A sending lease expires | `ambiguous` | Do not automatically send again |

This classifier relies on the transport's error contract. A failure establishing a connection is different from losing a response after sending a request body. Read timeouts and unknown exceptions fall into the uncertain category here. Treating every exception as temporary would remove that distinction.

The durable retry delay is one minute. The email adapter separately allows one short retry for a 429 response, with a capped wait based on `Retry-After`. These are two layers of retry behavior and should be considered together when calculating request volume. Neither turns an uncertain send into proof of non-delivery.

## An expired claim can leave a message unsent

Suppose a worker commits its claim and then dies before contacting the provider. After five minutes, the sweep finds a `sending` row whose lease expired and marks it `ambiguous`. The same database state could also result from a worker that sent successfully and died before recording the response.

The implementation cannot distinguish those histories from the row alone. It therefore avoids another automatic send in both cases. This reduces duplicate risk, but can leave a message unsent even when no external side effect occurred.

![Two worker failures leave the same sending row: a crash before contacting the provider, or a crash after provider acceptance. Lease expiry cannot distinguish them, so both become ambiguous.](figure:delivery-uncertainty)

A lease is evidence about a worker's reporting deadline. It is not proof that the worker stopped or that a provider request failed. A paused worker may still resume, and an in-flight request may complete after the lease has expired.

Provider idempotency could support a more permissive recovery policy for a particular channel while its key is still valid. The current shared delivery layer takes the conservative path even for email. Changing that would require channel-specific recovery rules, a reliable age check, and tests around the provider's retention boundary.

## Prevent a late worker response from replacing a callback

Email callbacks can arrive while the worker is still waiting for its send response. The callback might establish `delivered` before the worker tries to save `accepted`.

After the network call, the worker locks the row again. It writes its result only if the row is still `sending` and the stored claim matches its token. A callback that changes the outcome clears the claim, making a later worker completion ineligible to update the row.

```python
# After calling the provider, begin a new locked read.
row = await lock_delivery(delivery_id)
if row.state != "sending" or row.claim != my_claim:
    await db.commit()
    return False

row.state = outcome
row.provider_ref = provider_reference
row.claim = None
row.next_at = retry_time if outcome == "queued" else None
await db.commit()
```

![A worker starts a send with claim A. An email callback records delivered and clears the claim. When the worker later receives acceptance, its claim check prevents overwriting delivered.](figure:delivery-callback-race)

The claim token fences database completion. It cannot cancel a network request already in flight or prevent the provider from accepting it. After a lease-expiry transition, the same check rejects the old worker's completion; later email evidence can still resolve the ambiguous record.

## Apply callbacks with explicit precedence

The email request includes a delivery identifier as a provider tag. A callback uses that tag to find the local row, or falls back to a stored provider reference when no tag is present. Tag correlation is useful when the original send response never returned and the application has no provider identifier yet.

The HTTP endpoint verifies the webhook signature before processing. The service then records a provider event identifier together with any delivery-state change in one transaction. A repeated event identifier does not apply another change. If concurrent copies race to insert the same event, the losing transaction rolls back its changes.

State transitions also need a policy for different events arriving out of order. In this implementation, an `email.sent` event can move queued, sending or ambiguous work to accepted. It cannot downgrade a delivered record. A delivery event does not replace a failed state. Bounce, failure, suppression and complaint events set failed, including when an earlier event recorded delivery.

That is an explicit precedence rule, rather than sorting everything by callback arrival time. It also means the row is a current operational summary: a later complaint can change a previously delivered message to failed. The event records preserve the observations behind that summary.

Callbacks improve recovery, but the worker does not poll the provider to reconcile every ambiguous delivery. If no useful callback arrives, the record can remain ambiguous. An operator workflow for investigating those records would be a separate addition.

## Recheck whether sending is still allowed

A queued message may wait long enough for its permissions to change. For SMS, the worker checks whether the destination number has opted out before making the send request. That catches a STOP received after enqueueing and keeps the restriction attached to the number even if the client's contact details later change.

There is still a boundary between that database check and the provider call. The check handles opt-outs already visible at dispatch; it is not an atomic transaction with the recipient's carrier. Provider enforcement remains relevant.

The send path also separates test recipients from real ones. Reserved recipients fail in production. Outside production they can be simulated, while an explicitly configured local sink can receive the test message without reaching an actual customer. A simulated accepted state is useful for exercising the application, but should not be interpreted as a real provider acknowledgment.

## Make uncertainty visible in the interface

The durable record is more expressive than the current SMS inbox status. Both `failed` and `ambiguous` map to failed in that interface, while accepted maps to sent. The underlying delivery retains the distinction, but the person looking at the conversation does not see all of it.

I would improve that presentation before adding a general resend button. An unconfirmed send needs different wording from a known rejection. A deliberate resend should create a new intended delivery and make the duplicate risk understandable, while a technical retry should continue using the original identity.

Useful operational measurements would include the age of queued work, ambiguous outcomes by channel and error, expired claims, callback delays and the fraction of ambiguous emails later resolved by events. Those are proposed monitoring improvements; the durable states provide the data needed to build them.

## Test the interruptions and races

The delivery tests exercise database behavior with fake external senders. The concurrency test pauses a send, starts another worker, applies a delivery callback in another database session, and then releases the original send. It checks that only one sender ran and that the late completion did not overwrite `delivered`.

Other tests cover enqueue rollback, payload mismatch under a reused key, a retryable connection failure, an expired claim, an unknown send exception, an opt-out arriving after enqueueing, and recording a receipt only after send acceptance.

Those cases establish different parts of the protocol. A rollback test checks visibility across transactions. A paused sender checks claim ownership. A callback race checks which observation survives. A fake provider makes those interleavings repeatable, while adapter and integration checks are still needed for the actual provider contract.

Further cases worth adding include a provider accepting a message before its response is lost, callbacks arriving around lease expiry, and a long backlog crossing the retry deadline. They would help check both the duplicate-avoidance policy and the cases where it deliberately stops making progress.

Working through this has made the delivery status more useful to me. I can tell which messages are waiting, which a provider accepted, and which need more evidence. The remaining work is to carry those distinctions into recovery tools and the interface so that someone deciding whether to resend has the same information the system does.
