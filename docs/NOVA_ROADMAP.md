# NOVA AI — 100-feature roadmap

This roadmap is the implementation source of truth for NOVA AI. The target is an all-in-one workspace with balanced quality, mobile performance, security, and a free-first operating model.

## Status definitions

- **Existing**: visible in the current repository as an implementation. It is not automatically a guarantee that the provider is configured or that production deployment succeeded.
- **Partial**: a basic path exists but needs product, reliability, security, or UX work.
- **Planned**: not implemented yet.
- **Blocked**: depends on a provider, credentials, infrastructure, or deployment capacity.

Free-only mode means only explicitly zero-priced models and no-charge public/browser capabilities may run. Paid and unverified-cost providers are blocked at the API, not merely hidden in the UI.

## Foundation — reliability, safety, and mobile UX

- [x] Global keyboard focus indicators, reduced-motion support, and forced-colors focus styles.
- [x] Pin the Node.js runtime to 22.x in package metadata and `.nvmrc` to match CI.

1. API health endpoint — **Existing**: `/api/status`.
1b. Android install metadata — **Partial**: manifest, standalone display mode, dark theme, and SVG icon are present; offline support is intentionally disabled.
1a. Browser security response headers and disabled framework fingerprint — **Implemented** in PR #15; CSP is intentionally not set until inline-script requirements are addressed.
1c. Pin Next.js 15.5.31 and React/React DOM 19.3.1 for December 2026 security fixes — **Existing**; exact installed versions are asserted in CI.
2. Server-side provider secret handling — **Existing**: keys are read in API routes.
3. Automated build verification — **Existing**: GitHub Actions build job.
4. API smoke tests — **Existing**: health, auth gates, protected endpoint checks, and cross-site origin rejection without spending provider credits.
5. Central error format and request IDs — **Partial**: server-generated UUID request IDs are attached to API responses; structured error normalization and safe log correlation remain planned.
6. Server-side request validation — **Partial**: validates declared and actual streamed body sizes, including requests without Content-Length; continue standardizing malformed-body handling.
7. Rate limiting and abuse prevention — **Partial**: origin checks, payload caps, bounded per-instance buckets, and non-cacheable 429 responses; shared distributed limiter still needed.
8. Per-provider timeout and retry policy — **Partial**.
9. Free-only cost protection — **Existing**: paid/unverified providers are blocked server-side; model catalogs require explicit zero input and output pricing.
10. Mobile-first accessibility and performance checks — **Partial**.

## Chat and model intelligence

11. Free-only chat — **Existing**: NOVA Auto uses only OpenRouter Free Router; paid provider routes are blocked.
12. Live model catalog — **Existing**: `/api/models`.
13. NOVA Auto provider fallback — **Existing**: only OpenRouter Free Router; paid fallback is blocked.
14. Selectable OpenRouter chat model — **Existing**.
15. Model comparison side-by-side — **Planned**.
16. AI response regenerate — **Existing**: regenerate the latest user prompt with preceding context.
17. Stop generation — **Existing**: abort the browser request, propagate its signal upstream, and retain any partial streamed text.
18. Streaming responses — **Partial**: OpenRouter SSE is proxied and rendered progressively with debounced local persistence; live provider delivery/cancellation still needs verification on an authenticated production session.
19. Markdown/code rendering and copy actions — **Partial**: safe CommonMark/GFM rendering, message copy, and fenced-code copy are implemented; syntax highlighting remains planned.
20. Conversation export — **Existing**: export the active conversation as Markdown/JSON, back up the active chat plus archived chats, and restore validated JSON backups locally.

## Memory and conversation management

21. Browser chat persistence — **Existing**: active chat and up to 10 archived conversations in localStorage.
22. Search conversations — **Existing**: searches archived titles and message contents locally.
22a. JSON chat export and full local history backup — **Implemented** in PR #9.
22b. Restore JSON backups into local archive — **Implemented** in PR #13; validates schema, file size, message limits, and duplicate IDs.
23. Rename, pin, and delete chats — **Existing**: archived conversations can be renamed, pinned to the top, and deleted.
24. Chat folders/workspaces — **Planned**.
25. User-controlled memory settings — **Planned**.
26. Conversation import/export — **Partial**: local JSON backup and restore are implemented; cross-device/cloud transfer remains blocked by the no-database free-only constraint.
27. Prompt templates/library — **Existing**: 10 built-in templates plus up to 20 user-created templates stored locally, with search, delete, JSON export, and validated JSON import.
28. Custom system instructions/personas — **Planned**.
29. Multi-turn context trimming — **Partial**.
30. Cloud sync across devices — **Blocked**: requires authentication and database.

## Image Studio

31. Text-to-image workspace — **Existing**.
32. Multiple image provider adapters — **Existing in code, but paid adapters are disabled in free-only mode; Pollinations is the only active public option.**
33. Live image model catalog — **Existing**.
34. Aspect-ratio selection — **Existing**.
35. Style and mood controls — **Existing**.
36. Image-to-image editing — **Planned**.
37. Inpainting and object removal — **Planned**.
38. Outpainting and canvas expansion — **Planned**.
39. Background removal/replacement — **Planned**.
40. Gallery, download, and generation history — **Partial**: up to 20 prompt/URL records are stored locally and can be reopened; durable image-file storage and guaranteed downloads remain planned.

## Video Studio

41. Text-to-video workspace — **UI retained; generation blocked until a verifiably free engine is available.**
42. Video queue/status polling — **Blocked**: cloud job creation and status checks return 503 until a verified zero-cost provider is available.
43. Live video model catalog — **Existing**.
44. Image-to-video — **Planned**.
45. Video editing and trimming — **Planned**.
46. Subtitle generation — **Planned**.
47. Video summarization — **Planned**.
48. Clip extraction — **Planned**.
49. Video translation/dubbing — **Planned**.
50. Video history and download manager — **Partial**.

## Voice and audio

51. Text-to-speech workspace — **UI retained; cloud generation blocked until a verifiably free engine is available.**
52. Speech-to-text/transcription — **UI retained; cloud transcription blocked until a verifiably free engine is available.**
53. Live speech/transcription catalogs — **Existing**.
54. Voice selection and speech settings — **Partial**.
55. Audio upload validation — **Partial**.
56. Audio translation — **Planned**.
57. Voice cleanup/noise reduction — **Planned**.
58. Podcast/voiceover drafting — **Planned**.
59. Audio playback and export library — **Partial**.
60. Usage/cost confirmation for paid audio models — **Planned**.

## Documents and knowledge

61. Document upload and chat — **Partial**: local .txt, .md, .csv, and .json text attachments up to 100 KB plus PDF/DOCX text extraction up to 5 MB are inserted into the chat draft; extracted text is capped at 12,000 characters and only sent after user submission.
62. DOCX reading and drafting — **Partial**: local DOCX raw-text extraction is implemented with Mammoth; document drafting/export remains planned.
63. Spreadsheet analysis — **Planned**.
64. Presentation generation — **Planned**.
65. Document summarization — **Planned**.
66. OCR for scanned documents — **Planned**: scanned PDFs without a selectable text layer are not yet supported.
67. Knowledge base per workspace — **Planned**.
68. Embeddings API — **Route retained but cloud requests blocked in free-only mode until zero pricing is verified.**
69. Reranking API — **Route retained but cloud requests blocked in free-only mode until zero pricing is verified.**
70. Source citations for retrieved documents — **Planned**.

## Search, research, and learning

71. Web search integration — **Planned**.
72. Deep research workflow — **Planned**.
73. Research source citations — **Planned**.
74. Website summarizer — **Planned**.
75. YouTube transcript summarizer — **Planned**.
76. Fact-checking workflow — **Planned**.
77. Translation workspace — **Planned**.
78. Language learning/tutor mode — **Planned**.
79. Study notes and quizzes — **Planned**.
80. Research export to document — **Planned**.

## Coding and agents

81. Code assistant workspace — **Planned**.
82. Code explanation/review — **Planned**.
83. Bug diagnosis helper — **Planned**.
84. GitHub repository assistant — **Partial**: repository connector is used during development, not yet an in-app user feature.
85. Website/app starter generator — **Planned**.
86. SQL assistant — **Planned**.
87. Tool/plugin registry — **Planned**.
88. Single-task AI agent — **Planned**.
89. Multi-agent orchestration — **Planned**.
90. Human approval before external actions — **Planned**.

## Accounts, ecosystem, and launch readiness

91. Sign-up/sign-in — **Partial**: single shared-password access gate with signed HttpOnly sessions; individual accounts are still planned.
92. User profiles and preferences — **Planned**.
93. Database-backed chat history — **Planned**.
94. Workspace sharing/collaboration — **Planned**.
95. Public NOVA developer API — **Planned**.
96. API key management for NOVA users — **Planned**.
97. Admin usage and cost dashboard — **Planned**.
98. AI marketplace/plugin directory — **Planned**.
99. Scheduled workflows/automations — **Planned**.
100. Production launch checklist, monitoring, backup, privacy, and deletion controls — **Partial**: API gate and basic request protection added; shared rate limiting, monitoring, backups, and privacy/deletion controls remain.

## Implementation order

1. Foundation and automated checks first; do not add more providers until routes are validated.
2. Improve the existing chat and model catalog without removing current features.
3. Complete image, video, and voice UX with explicit cost/free-tier notices.
4. Add document upload, retrieval, search, and citations.
5. Add coding tools and agent workflows with approval gates.
6. Add accounts, database persistence, marketplace, and developer API only after security and deployment foundations are ready.

## Free-first operating rules

- Do not claim a model is free solely because it appears in a catalog; confirm pricing metadata and account eligibility.
- Never silently fall back from a free choice to a paid provider.
- Block paid and unknown-cost API routes server-side; hiding a control in the browser is not sufficient.
- If no reliable free provider exists for a feature, show it as unavailable rather than make a paid request.
- Do not run paid image/video/audio generation in automated tests.
- Do not commit API keys, cookies, user uploads, or generated private content.
- A GitHub commit is not a successful deployment. Confirm the hosting provider's build and deployment status separately.
