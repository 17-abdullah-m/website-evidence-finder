# Website Evidence Finder

Find the passage behind an answer. The finder searches supplied website excerpts, ranks sentences by query-term overlap, and returns up to three quotes paired with their source paths.

## Example result

Running the included sample case produces this decision:

```json
[
  {
    "source": "/care",
    "quote": "Wash the cotton filter weekly."
  }
]
```

Open `preview.html` locally to compare this case with the alternate scenario.

## Try the demo

Open PowerShell in this folder. Requires Python 3.10 or newer.

```powershell
py runtime.py
```

Open **http://127.0.0.1:8000**. The first result is calculated when the page opens. Choose **What-if case** to change `query`. Edit the inputs, run again, open the decision trace, or download a JSON report. Sample records are fictional. The offline dashboard runs the decision tool directly.

## Give the agent a goal

With Ollama already running on this computer and a chat model installed, replace MODEL_TAG with its installed tag. The assistant can inspect the current case, run the preset alternative, or propose and evaluate its own changed inputs. It receives tool results before forming a final answer. The five-turn cap stops a stalled investigation.

```powershell
py runtime.py --chat-model MODEL_TAG
```

Open the dashboard and use **Ask the analyst**. Example question: “How does changing query affect the decision? Compare the two cases and explain the tradeoff.” For a terminal session:

```powershell
py runtime.py --model MODEL_TAG --goal "Compare both cases and explain the difference."
```

## Test or customize

```powershell
py runtime.py --demo
py runtime.py --input case.json
py -m unittest -v
```

Edit `domain.py` for the decision logic and `example.json` for presets. `case.json` is a standalone CLI input. The dashboard and API use the same Python function. API routes are `GET /api/example`, `POST /api/run` (send the JSON from case.json), and `GET /health`.

## Publish this project

Put the contents of this folder at the root of a new GitHub repository. The repository is self-contained. On a Docker-capable web host, select this repository, use its Dockerfile and configure the HTTP port as 8000 or set PORT to the host's assigned port. For a local container preview:

```powershell
docker build -t evidence-finder .
docker run --rm -p 8000:8000 evidence-finder
```

The container serves the interactive sample-data demo without credentials. The optional model mode expects a local Ollama service on loopback in the same environment. The demo keeps edits in the current browser session and sends no external business messages or transactions.
