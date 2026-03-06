# capaboard · JavaScript SDK

Official JS/TS SDK for [Capaboard](https://capaboard.ai) — AI capabilities as a service.

## Install

```bash
npm install capaboard
# or
pnpm add capaboard
```

## Quick start

```typescript
import Capaboard from "capaboard";

const cb = new Capaboard("cb_your_api_key", { agent: "my-bot" });

// Read your agent's full configuration
const config = await cb.config();
console.log(config.profile.name);  // "Aia"

// Check a capability before acting
if (await cb.can("email-send")) {
  await sendEmail(...);
}

// Push status to your dashboard
await cb.push("status", {
  task: "Process invoices",
  status: "done",
  duration_ms: 1240,
});

// Push with an event log entry
await cb.push("metrics", { emails_sent: 5 }, {
  event: "batch_complete",
  message: "Processed 5 invoices",
});

// Log an event
await cb.event("error", "Connection timeout", { retry: 3 });

// Memory
const entries = await cb.memory.list();
await cb.memory.set("Last action", "Sent invoice batch", "context");
const entry = await cb.memory.get("User's name");
```

## Environment variable

```bash
CAPABOARD_API_KEY=cb_your_api_key
```

```typescript
const cb = new Capaboard({ agent: "my-bot" }); // reads from env
```

## With LangChain

```typescript
import Capaboard from "capaboard";
import { ChatOpenAI } from "langchain/chat_models/openai";

const cb = new Capaboard(process.env.CAPABOARD_API_KEY, { agent: "langchain-bot" });

// Load agent config before running chain
const config = await cb.config();
const systemPrompt = `You are ${config.profile.name}. ${config.profile.personality}.
Rules: ${config.rules.filter(r => r.enabled).map(r => r.rule).join(". ")}`;

// ... rest of your chain

// Push result back to dashboard
await cb.push("last_run", { input: userMessage, output: result });
```

## API

| Method | Description |
|--------|-------------|
| `cb.config(section?)` | Full config or specific section |
| `cb.profile()` | Agent profile |
| `cb.rules()` | Behavioral rules |
| `cb.capabilities()` | Capability list |
| `cb.can(id)` | Check if capability is active |
| `cb.push(card, data, opts?)` | Push data to a card |
| `cb.event(type, message, data?)` | Log an event |
| `cb.memory.list()` | All memory entries |
| `cb.memory.set(key, value, category?)` | Add/update memory |
| `cb.memory.get(key)` | Find entry by key |
| `cb.memory.delete(id)` | Delete entry |
| `cb.agents()` | Connected agents + events |

## Links

- [Dashboard](https://capaboard.ai/dashboard)
- [API docs](https://capaboard.ai/docs)
- [Python SDK](https://pypi.org/project/capaboard)
