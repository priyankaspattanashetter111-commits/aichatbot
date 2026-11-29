# Enhancements and custom model workflow

## Included from the PDF's future ideas

- Multilingual live responses: English, Hindi, Spanish, French, German, Japanese; language instructions are prepared by Flask or the local equivalent. The model can read multilingual input directly. This is not an independently evaluated translation engine.
- Voice input/output through browser APIs, with explicit unavailable/permission error states. Browser vendors may process recognition remotely under their own policies.
- Google Calendar draft integration and ICS export with user-selected local start time and duration. The app does not schedule automatically from unconfirmed AI text.
- Custom model data tooling and configurable model identifier, described below.

## Prepare a custom dataset

1. Collect representative, consented examples for a narrow task. Do not train on secrets or private chats without permission. Split training and evaluation sets before training.
2. Use the shape shown in `scripts/sample-dataset.json` (array of conversations, each containing messages with role and content).
3. Run:

```sh
python scripts/prepare_dataset.py scripts/sample-dataset.json training.jsonl
```

4. The converter validates roles, nonempty text, at least one user message, and a final assistant response. It strips storage metadata. Review/redact every line. The supplied one-example file only demonstrates format; it is not sufficient training data.
5. Follow your AI provider's current fine-tuning workflow with an eligible model. Check its accepted example format, minimum sample count, train/validation split, supported endpoint, access, and cost. Upload/train only in your own account after review. The converter performs no network call or paid operation.
6. Evaluate on held-out examples for accuracy, format, safety, latency, and cost. Compare against the baseline; do not assume training is better.
7. Set `OPENAI_MODEL` to the resulting compatible model ID and use AI_MODE=live. This integration calls the Responses API; verify the trained model supports that endpoint. If your provider only supports a different endpoint, implement a provider adapter before switching.

## Further work

Verified email/SSO, password recovery, account deletion/export, model output streaming, cancellation, tool use with explicit permission, real calendar OAuth with restricted scopes, document retrieval with citations, distributed task queues, request idempotency, moderation policies suited to the audience, message pagination, telemetry, accessibility audit, localization of interface text, and automated browser-matrix coverage. These are extension ideas, not claims about the delivered version.
