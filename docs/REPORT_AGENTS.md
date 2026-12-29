# Multi-agent report analysis

The report upload page uses an optional LangChain and LangGraph workflow. PDF parsing and OCR run locally. JavaScript extracts numeric readings and compares them with the ranges printed on the report.

## Workflow

1. The validation agent maps recognized test names to canonical IDs and excludes conflicting comparisons.
2. The retrieval agent uses a local MiniLM embedding model and cosine similarity to select notes from the curated public knowledge base in `backend/rag/knowledge.js`. Retrieval is restricted to matching test topics and general reference guidance.
3. The explanation agent uses LangChain and Groq to draft explanations and clinician questions from the selected notes and comparison flags.
4. The safety agent checks the draft structure, source IDs and prohibited wording, then asks a separate model call to review it. Failed checks withhold the explanation.

LangGraph controls the sequence in `backend/agents/reportWorkflow.js`. The upload route remains `POST /api/report-analysis`. Raw extracted text and numeric values stay out of model prompts in this workflow. The canonical test names and flags are still health information, so external processing requires appropriate consent and provider arrangements.

## Setup

From the project root in PowerShell, run

```powershell
cd backend
npm.cmd install
npm.cmd run setup:report-model
```

The setup command downloads the MiniLM model to `backend/.cache/transformers`. The cache is excluded from Git. Runtime retrieval uses the local cache and does not download models. Repeat setup on each deployment host or provision the cache there.

Set `GROQ_API_KEY` in `backend/.env` to enable explanations. Optionally set `GROQ_MODEL` to a supported Groq chat model. Restart the backend after changing environment variables. Run the backend and frontend as described in [the README](../README.md).

Open `/report-analysis`, upload a synthetic report and opt in to the AI explanation. The report table remains available if the model, retrieval or safety review fails. Only recognized tests currently receive AI explanations. The initial knowledge base covers hemoglobin, glucose, white blood cells and platelets.

## Tests and limitations

```powershell
cd backend
npm.cmd run test:report-agents
```

Unit tests use mocked model calls. The local retrieval model can be checked after setup with

```powershell
node -e "require('./rag/retriever').retrieveKnowledge([{name:'hemoglobin'}]).then(console.log)"
```

The notes link to MedlinePlus for further reading. They are a small educational starting set and need clinician review and versioning before clinical use. OCR can misread values. Model review and wording checks cannot guarantee medical accuracy. Review the original report with a qualified clinician.

## Prescription analyzer and symptom checker

Both tools also support optional LangChain and LangGraph education workflows. They share the local MiniLM model and setup command above.

- The prescription analyzer extracts the prescription locally, retrieves notes for recognized medicines, and runs an education agent and a safety review agent. It displays source links alongside approved notes. Existing RxNorm and FDA lookups remain separately opt-in. Dose and schedule information still requires confirmation with a pharmacist.
- The symptom checker retrieves notes for recognized symptom categories and runs the same education and review agents. Users opt in to Groq processing. Only canonical topics and public notes are sent to Groq. The original symptom description is processed on the server.
- A local warning-sign check runs before AI for the symptom checker. It covers a limited set of phrases and can overreact to negated statements or miss emergencies. It cannot establish that a person is safe. The AI does not assign urgency or diagnose.

The initial care knowledge base is in `backend/rag/careKnowledge.js`. It covers a limited set of medicines and symptoms. Unrecognized topics and failed reviews fall back to local guidance. Clinician review, broader evaluation and privacy review are needed before clinical deployment.

Run the care workflow tests from `backend/` with `node --test tests/careWorkflow.test.js`. These tests mock model calls.
