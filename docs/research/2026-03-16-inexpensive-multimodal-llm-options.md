# Inexpensive multimodal LLM options for personal-helper

**Research date:** 2026-12-16  
**Filename date:** 2026-03-16 (path requested as written; content reflects research performed on 2026-12-16)

## Question

What is the least expensive way for this project to use multimodal LLMs capable of extracting names of songs, movies, and series from pictures or video frames — ideally leveraging a Grok Build / Cursor subscription the user already pays for, otherwise the cheapest capable paid/API options?

## Scope

Browser-extension personal helper; low-volume personal use (screenshots / keyframes); prefer reusing an existing Grok Build / Cursor subscription **only if** that subscription actually covers programmatic multimodal inference for an app the user builds.

---

## A. Grok Build / Cursor subscription

### Verdict

**No — the subscription does not grant a general multimodal inference API you can embed in personal-helper.**  
It covers IDE/agent product usage (and related agent SDK/CLI runs). Separately, paid X Subscription plans advertise **Grok API access**, but **Grok API billing is separate** from the subscription usage pool and requires prepaid API credits (or invoiced billing).

### What the subscription actually covers

- Grok Build / Cursor is sold as part of **The X Subscription** (one plan for Grok, Grok Build, and X). Paid plans include a **weekly pool** of usage for included first-party models (Grok 4.7 / 4.6 / 4.5, Composer 2.5), shared across Grok Chat, Grok Build agent surfaces, etc. ([Grok Build Models & pricing](https://docs.grok.com/build/agents-window/models-and-pricing); [grok.com/pricing](https://grok.com/pricing); [Cursor pricing help](https://cursor.com/help/account-and-billing/pricing)).
- Official FAQ on that same Grok Build pricing page: **“The Grok API is billed separately and doesn't draw from the pool.”** ([Models & pricing FAQ](https://docs.grok.com/build/agents-window/models-and-pricing)).
- Console FAQ: account can be shared between Grok product and Grok API, but **“the billing is separate for Grok and Grok API”**; API billing is managed in Grok Console. ([API accounts FAQ](https://docs.grok.com/console/faq/accounts)).
- Console billing docs: API usage is paid via **prepaid credits** (or monthly invoiced billing after sales enablement). ([Manage billing](https://docs.grok.com/console/billing)).
- Plus and above list **“Grok API access”** as a feature on the marketing pricing page ([grok.com/pricing](https://grok.com/pricing)). Primary sources do **not** state that this includes free/included API dollar credits for arbitrary app inference; combined with the FAQ above, the evidence is that “access” ≠ “subscription pool pays for API calls.”

### Programmatic options that *do* use the subscription (but are the wrong shape)

- **TypeScript / Python SDKs and Cloud Agents API** let you run **Grok Build agents** programmatically. Official overview: these “are **not** a standalone model-inference or chat-completions API.” ([Grok Build API overview](https://docs.grok.com/build/agents-window/api)).
- The TypeScript SDK docs repeat: “The Grok Build SDK is an agent SDK, not a standalone model-inference or chat-completions API.” ([TypeScript SDK](https://cursor.com/docs/sdk/typescript); mirrored under docs.grok.com branding in the fetched page).
- The SDK **can** attach images to an agent message (`images: [{ data, mimeType }]`), and SDK runs bill like IDE/Cloud Agents usage ([TypeScript SDK](https://cursor.com/docs/sdk/typescript)). That is still an **agent harness** (workspace tools, edits, commands), not a thin vision classify endpoint suitable for a browser extension → hosted processor path.
- Community forum answers from Cursor staff (secondary to product docs, but consistent): subscription models are not exposed as a generic external inference API; unofficial OpenAI-compatible proxies of internal endpoints violate ToS. Prefer citing the official API overview above for the hard boundary.

### Uncertainty

- Exact meaning of **“Grok API access”** on Plus (rate-limit tier? eligibility only?) is not spelled out beyond the feature checkbox on [grok.com/pricing](https://grok.com/pricing) and the separate-billing FAQ. Treat as **eligibility to use console.x.ai / api.x.ai with separate payment**, not free multimodal credits for personal-helper.

---

## B. xAI / Grok multimodal (API)

### Vision-capable chat models

- Current flagship chat model **`grok-4.7`**: modalities **text and image input → text output** ([Grok 4.7 developer guide](https://docs.grok.com/developers/grok-4-7); [Models page](https://docs.x.ai/docs/models)).
- Image understanding is documented for Responses / Chat Completions: base64 or HTTPS image URL, optional `detail` of `auto` | `low` | `high` ([Image understanding](https://docs.x.ai/docs/guides/image-understanding); [legacy Chat Completions image section](https://docs.grok.com/developers/model-capabilities/legacy/chat-completions)).
- Live model catalog (`/api/models`) lists language models with `inputModalities: TEXT, IMAGE` for grok-4.7, 4.6, 4.5, 4.3, 4.20 variants ([docs.x.ai/api/models](https://docs.x.ai/api/models)).
- **Native video input for chat/understanding:** not documented for language models. Video APIs on the pricing page are **image/video generation** (`grok-imagine-video*`), not “upload a clip and extract titles” ([API Pricing](https://docs.grok.com/developers/pricing)). For this use case, assume **frame sampling → image understanding**.

### Image input limits (understanding)

From [Image understanding](https://docs.x.ai/docs/guides/image-understanding) / [Chat Completions](https://docs.grok.com/developers/model-capabilities/legacy/chat-completions):

- Max 25 MiB per image; JPEG/PNG/WebP/ICO; min size rules; HTTPS URLs must download within 5s.
- `detail: "low"` → fewer tokens / cheaper; `"high"` → more tokens / more detail (exact token counts **not** published as a formula on those pages).

### API pricing (text/image tokens)

From [API Pricing](https://docs.grok.com/developers/pricing) (USD per 1M tokens, short context unless noted):

| Model | Input | Cached | Output |
| --- | --- | --- | --- |
| grok-4.7 | $2.00 | $0.50 | $6.00 |
| grok-4.6 | $2.00 | $0.50 | $6.00 |
| grok-4.5 | $2.00 | $0.30 | $6.00 |
| grok-4.3 | $1.25 | $0.20 | $2.50 |

Long-context thresholds (≥200k prompt) bill higher rates for the whole request ([same page](https://docs.grok.com/developers/pricing)). Image tokens for understanding are billed as input tokens (tools pricing explicitly lists “Image tokens: Visual content analysis”) ([API Pricing – Tools](https://docs.grok.com/developers/pricing)). The machine-readable catalog shows `promptImageTokenPrice` equal to `promptTextTokenPrice` for these chat models ([docs.x.ai/api/models](https://docs.x.ai/api/models)), which is consistent with same $/token for image and text tokens — **but tokens-per-image is not published as a fixed number**.

### Does Grok Build subscription include xAI API credits?

**No (per primary FAQ).** Subscription pool does not pay for Grok API; buy prepaid credits in Console ([Models & pricing FAQ](https://docs.grok.com/build/agents-window/models-and-pricing); [billing](https://docs.grok.com/console/billing)).

---

## C. Cheapest capable alternatives

Comparison target: vision good enough to read/identify **on-screen or poster-style titles** from a screenshot or keyframe. Prices are **provider list prices** from official pages fetched 2026-12-16; they change.

### Google Gemini (strongest low-cost fit)

Official pricing ([Gemini API pricing](https://ai.google.dev/gemini-api/docs/pricing)):

| Model | Free tier | Paid input (text/image/video) | Paid output |
| --- | --- | --- | --- |
| `gemini-2.5-flash-lite` | Free of charge | **$0.10** / 1M | **$0.40** / 1M |
| `gemini-3.1-flash-lite` | Free of charge | **$0.25** / 1M | **$1.50** / 1M |
| `gemini-3-flash-preview` (from Gemini 3 guide) | (see pricing page) | **$0.50** / 1M | **$3** / 1M |

Vision / video:

- Image understanding is first-class; token calc: **258 tokens** if both dimensions ≤384px; larger images tiled at 768×768, **258 tokens per tile** ([Image understanding](https://ai.google.dev/gemini-api/docs/vision)).
- **Native video** upload / inline / YouTube URL supported ([Video understanding](https://ai.google.dev/gemini-api/docs/video-understanding)) — unusual among cheap options; still may prefer keyframes for title OCR precision.
- Free tier exists with product-improvement data use on free; paid marks “Used to improve our products: No” for Flash-Lite rows ([pricing](https://ai.google.dev/gemini-api/docs/pricing)).
- Rate limits are tiered (Free / Tier 1+); exact RPM/RPD for Flash-Lite **must be read in AI Studio for the project** — the public rate-limits page documents the system and many model-specific tables but not every Flash-Lite row in the fetched excerpt ([Rate limits](https://ai.google.dev/gemini-api/docs/rate-limits)). **Uncertainty:** do not invent Free RPD numbers for Flash-Lite; check the dashboard.

For ~100 screenshots/month, **Gemini free tier is likely enough** if daily caps allow it; otherwise paid Flash-Lite is still fractions of a cent per image at published token rules (see §E).

### OpenAI

Official model cards / pricing:

- **`gpt-4o-mini`**: image input supported; **$0.15** / 1M input, **$0.60** / 1M output; **Deprecated** snapshot `gpt-4o-mini-2024-07-18`; **Video not supported** ([model page](https://developers.openai.com/api/docs/models/gpt-4o-mini); [pricing](https://developers.openai.com/api/docs/pricing)).
- **`gpt-4.1-mini`**: image input supported; **$0.40** / 1M input, **$1.60** / 1M output; also **Deprecated**; video not supported ([model page](https://developers.openai.com/api/docs/models/gpt-4.1-mini)).
- Current efficient vision option: **`gpt-6-luna`**: image input; **$0.10** / 1M input, **$0.50** / 1M output; video not supported ([model page](https://developers.openai.com/api/docs/models/gpt-6-luna); [pricing](https://platform.openai.com/docs/pricing)).
- Image tokenization: `gpt-4o-mini` uses high base/tile counts (base **2833**, tile **5667**); `gpt-4.1-mini` uses patch-based rules with multiplier **1.62** ([Images and vision](https://platform.openai.com/docs/guides/images-vision)). So “cheap $/MTok” ≠ “cheap per screenshot” for 4o-mini high-detail images.
- OpenAI API free tier for these models: **“Free: Not supported”** on the model rate-limit tables ([gpt-4o-mini](https://developers.openai.com/api/docs/models/gpt-4o-mini)).

### Anthropic Claude Haiku

- **Claude Haiku 5.5** (`claude-haiku-5-5`): **Text and images → text**; for prompts ≤100k tokens: **$0.10** / 1M input, **$0.50** / 1M output ([anthropic.com/claude/haiku](https://www.anthropic.com/claude/haiku); [Platform pricing](https://platform.claude.com/docs/en/about-claude/pricing); [Haiku 5.5 overview](https://platform.claude.com/docs/en/models/haiku-5-5/overview)).
- Vision API: JPEG/PNG/GIF/WebP; **animations unsupported (first frame only)**; visual tokens ≈ `⌈w/28⌉ × ⌈h/28⌉`; Haiku 5.5 uses **high-resolution** tier (max long edge 2,576 px / 4,784 visual tokens) ([Vision](https://platform.claude.com/docs/en/build-with-claude/vision)).
- **No native video understanding** documented on the Vision guide (images only).

### Local / open (realistic for an extension?)

- Extension still should not ship model weights; user would run **Ollama** (or similar) on a machine and point a local/hosted proxy at it.
- Official Ollama library lists vision models such as **llava** and **minicpm-v**; community/model pages document MiniCPM-V 4.6/4.7 with image (and claimed video) understanding ([ollama.com/library](https://ollama.com/library); [openbmb/minicpm-v4.6](https://ollama.com/openbmb/minicpm-v4.6)).
- **Tradeoff:** $0 API, but requires always-on local GPU/CPU, weaker/variable OCR on stylized posters vs frontier APIs, and does not match ADR 0002’s “processor runs when the laptop is off” preference unless the user hosts elsewhere.

### Free tiers that matter for personal use

| Provider | Free multimodal inference? | Caveat |
| --- | --- | --- |
| Gemini Developer API | Yes for listed Flash / Flash-Lite rows (“Free of charge”) | Rate limits; free tier may be used to improve products ([pricing](https://ai.google.dev/gemini-api/docs/pricing)) |
| OpenAI API | Not for listed mini/luna models (“Free: Not supported”) | Pay-as-you-go |
| Anthropic API | No free production tier documented on Haiku product/pricing pages cited | Pay-as-you-go |
| Grok API | Prepaid credits; subscription pool does not apply | ([FAQ](https://docs.grok.com/build/agents-window/models-and-pricing)) |
| Grok Build agent SDK images | Draws subscription pool | Wrong product shape for extension vision API |

---

## D. Architecture implications for this repo

### API keys and hosting

ADR [0002-hosted-processor](../adr/0002-hosted-processor.md) already chooses a **Vercel Hobby** processor + Neon queue so work continues when the laptop is off; the extension only enqueues. That pattern is the right place for **server-side** vision calls: **never embed provider API keys in the extension**.

Implications:

- Add a processor job that accepts image bytes / URL (or selected keyframes), calls Gemini (or other) with a key in Vercel env, returns structured titles.
- Hobby plan notes in ADR 0002: personal/non-commercial; content on that plan may be used for model training (Vercel Hobby consequence as recorded in the ADR) — orthogonal to Gemini free-tier training notes, but stack both carefully if privacy matters.

### Video

| Provider | Native video for understanding? | Practical approach |
| --- | --- | --- |
| Gemini | Yes ([Video understanding](https://ai.google.dev/gemini-api/docs/video-understanding)) | Optional; for title extraction, 1–3 keyframes may be cheaper/more precise |
| Grok chat | Image only | Sample frames → image understanding |
| OpenAI mini/luna | Video not supported on cited model cards | Sample frames |
| Claude Haiku | Images only (GIF → first frame) | Sample frames |

### OCR-first vs LLM-first

- **OCR-first (cheaper when it works):** plain UI chrome — Netflix/Spotify title text, system fonts, high-contrast captions. Browser **OCR APIs** or **Tesseract** (local or on the processor) can extract strings with **$0 model cost**. Validate with a simple regex / catalog lookup.
- **LLM vision needed when:** movie posters, stylized logos, collage screenshots, partially obscured titles, “what show is this from the thumbnail art,” multi-language decorative type, or when OCR returns garbage.
- Hybrid for personal-helper: OCR → if confidence low / empty → one cheap Gemini Flash-Lite call. That keeps most months near $0 even on paid tier.

---

## E. Recommendation

### 1) Can Grok Build / Cursor subscription be used for this?

**No** (for “subscription pays for multimodal inference inside personal-helper”).

- Product usage pool ≠ Grok API credits ([FAQ](https://docs.grok.com/build/agents-window/models-and-pricing)).
- Agent SDK/Cloud Agents can take images but are **not** a chat-completions / vision classify API ([API overview](https://docs.grok.com/build/agents-window/api)).
- Using them as a general app backend would burn coding-agent quota and fight the product’s intended shape.

**Unclear / unused nuance:** “Grok API access” on Plus+ — eligibility only; still pay Console credits for actual calls.

### 2) Cheapest practical path that still works

**Ranked for this low-volume screenshot/title use case:**

1. **Gemini Developer API — free tier with `gemini-2.5-flash-lite` or `gemini-3.1-flash-lite`**, called from the existing/ADR-aligned hosted processor. Best cost ($0 within quota), native image (+ optional video), documented image token math.
2. **Same models on paid tier** if free limits or free-tier data-use terms are unacceptable — still typically **≪ $0.10/month** at 100 screenshots (see below).
3. **OCR-first hybrid** on the processor (Tesseract / browser OCR) with Gemini fallback — often cheaper and faster for plain on-screen titles.
4. **Claude Haiku 5.5** or **OpenAI `gpt-6-luna`** — fine backups at ~$0.10/MTok input, but no free API tier and no native video; slightly more setup than Gemini for this repo.
5. **Grok API (`grok-4.3` or `grok-4.7`)** — capable vision, but **~$1.25–$2.00/MTok** input and separate prepaid credits; only prefer if consolidating on xAI for non-cost reasons.
6. **Local Ollama vision** — $0 inference if the machine is on; poor fit for “laptop off” processor unless separately hosted.

### 3) Rough cost for 100 screenshots/month

Assumptions (stated so they are not confused with published prices):

- ~1 screenshot ≈ **500–1,500 image tokens** under Gemini’s 258-token tile rules (depends on resolution) + ~100 text tokens prompt + ~50–150 output tokens for a short JSON title list ([Gemini vision token calc](https://ai.google.dev/gemini-api/docs/vision)).
- Use midpoint **~1,000 input tokens + 100 output tokens** per request × 100 requests.

| Path | Rough monthly API $ |
| --- | --- |
| Gemini Flash-Lite **free tier** (within quota) | **$0** |
| `gemini-2.5-flash-lite` paid: 100k in × $0.10/M + 10k out × $0.40/M | **~$0.014** |
| `gemini-3.1-flash-lite` paid: same tokens × $0.25 / $1.50 | **~$0.040** |
| Claude Haiku 5.5: ~1.3k visual+text tokens × $0.10/M + 100 out × $0.50/M (order-of-magnitude; visual tokens scale with resolution) | **~$0.02–0.10** |
| OpenAI `gpt-6-luna`: similar order if patch counts stay low | **cents** |
| OpenAI `gpt-4o-mini` **high** detail: 1024×1024 ≈ **25,501** image tokens × $0.15/M ≈ **$0.0038/image** → **~$0.38**/100 images **before** prompt/output ([vision tile table](https://platform.openai.com/docs/guides/images-vision)) | higher than Gemini |
| Grok `grok-4.3`: if image were ~1k tokens @ $1.25/M → ~$0.13/100 images; **actual image token count undocumented** → treat as **uncertain, likely higher than Gemini** |

**Bottom line:** for personal-helper volume, **Gemini free or Flash-Lite paid via the hosted processor** is the least expensive capable path. **Do not rely on Grok Build subscription usage** to fund this feature.

---

## Sources

1. [Grok Build — Models & pricing](https://docs.grok.com/build/agents-window/models-and-pricing)  
2. [Grok Build — API overview](https://docs.grok.com/build/agents-window/api)  
3. [Grok Build — TypeScript SDK](https://cursor.com/docs/sdk/typescript)  
4. [The X Subscription / Grok pricing](https://grok.com/pricing)  
5. [Cursor — Pricing and plans](https://cursor.com/help/account-and-billing/pricing)  
6. [X Subscription pricing docs](https://docs.grok.com/x-subscription/pricing)  
7. [Grok Console — API accounts FAQ](https://docs.grok.com/console/faq/accounts)  
8. [Grok Console — Manage billing](https://docs.grok.com/console/billing)  
9. [xAI / SpaceXSI — Models](https://docs.x.ai/docs/models)  
10. [xAI — Image understanding](https://docs.x.ai/docs/guides/image-understanding)  
11. [SpaceXSI — API Pricing](https://docs.grok.com/developers/pricing)  
12. [SpaceXSI — Grok 4.7 developer guide](https://docs.grok.com/developers/grok-4-7)  
13. [SpaceXSI — Chat Completions (image detail)](https://docs.grok.com/developers/model-capabilities/legacy/chat-completions)  
14. [docs.x.ai/api/models](https://docs.x.ai/api/models) (machine-readable modalities / token prices)  
15. [Google — Gemini API pricing](https://ai.google.dev/gemini-api/docs/pricing)  
16. [Google — Image understanding](https://ai.google.dev/gemini-api/docs/vision)  
17. [Google — Video understanding](https://ai.google.dev/gemini-api/docs/video-understanding)  
18. [Google — Rate limits](https://ai.google.dev/gemini-api/docs/rate-limits)  
19. [Google — Gemini 3 developer guide](https://ai.google.dev/gemini-api/docs/gemini-3)  
20. [OpenAI — Pricing](https://platform.openai.com/docs/pricing) / [developers.openai.com pricing](https://developers.openai.com/api/docs/pricing)  
21. [OpenAI — Images and vision](https://platform.openai.com/docs/guides/images-vision)  
22. [OpenAI — gpt-4o-mini](https://developers.openai.com/api/docs/models/gpt-4o-mini)  
23. [OpenAI — gpt-4.1-mini](https://developers.openai.com/api/docs/models/gpt-4.1-mini)  
24. [OpenAI — gpt-6-luna](https://developers.openai.com/api/docs/models/gpt-6-luna)  
25. [Anthropic — Claude Haiku](https://www.anthropic.com/claude/haiku)  
26. [Anthropic — Platform pricing](https://platform.claude.com/docs/en/about-claude/pricing)  
27. [Anthropic — Vision](https://platform.claude.com/docs/en/build-with-claude/vision)  
28. [Anthropic — Haiku 5.5 overview](https://platform.claude.com/docs/en/models/haiku-5-5/overview)  
29. [Ollama library](https://ollama.com/library)  
30. [Ollama — MiniCPM-V 4.6](https://ollama.com/openbmb/minicpm-v4.6)  
31. Repo ADR: [0002-hosted-processor](../adr/0002-hosted-processor.md)

### Explicit uncertainties

- Exact **tokens-per-image** for Grok `detail=low|high` (not published as a formula).  
- Exact Free-tier **RPM/RPD** for Gemini Flash-Lite variants (dashboard-authoritative).  
- Whether “Grok API access” on Plus includes any promotional free credits (not stated on fetched pages).  
- Longevity of deprecated OpenAI mini snapshots vs recommending `gpt-6-luna`.  
- Title-extraction **quality** of Flash-Lite vs larger models was **not** empirically tested in this research.
