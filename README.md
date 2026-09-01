# ORCA
### Marine EcOsystem Reasoning with Collaborative Agents

ORCA is a marine intelligence dashboard prototype built for an ISRO-style
ocean and fisheries decision-support problem statement. It combines live
weather and marine data with deterministic scoring logic and a
collaborative multi-agent pipeline to answer questions like:

- Is it safe to go fishing?
- Which fishing zone is best?
- Compare Zone A and Zone B
- What are current sea conditions?
- Why was a zone recommended?

## Architecture

```
User Query
  -> Query Analyzer      (intent, language, zone detection)
  -> Task Planner         (builds the visible execution pipeline)
  -> Weather Agent         (Open-Meteo Weather API: wind, rain)
  -> Ocean Agent            (Open-Meteo Marine API: waves, sea temp)
  -> Fishing Agent            (combines ocean data + chlorophyll reference)
  -> Risk Engine                (deterministic safety + fishing scores)
  -> Recommendation Engine        (60% safety + 40% fishing potential)
  -> Gemini Explanation             (narrates results only, never invents numbers)
```

Every score shown in the UI is computed by plain Python math in
`risk_engine.py`. Gemini is only ever given the final computed numbers and
asked to explain them in natural language (English or Tamil) — it cannot
alter or invent a score. If Gemini is unreachable, `gemini_service.py`
falls back to a deterministic, template-based explanation built from the
same numbers, so the app never breaks.

## Stack

- **Backend:** Python + Flask
- **Frontend:** Plain HTML, CSS, vanilla JavaScript (no frameworks)
- **Conversational layer:** Google Gemini API (explanation only)
- **Persistence:** Supabase PostgreSQL (optional, fails soft)
- **Weather data:** Open-Meteo Weather API
- **Marine data:** Open-Meteo Marine API

## File structure

All files live directly in the project root — there are no subfolders.

```
ORCA/
├── app.py                 Flask app + API routes
├── agents.py               Weather / Ocean / Fishing agents
├── query_analyzer.py        Intent + language detection
├── task_planner.py           Builds the execution pipeline
├── risk_engine.py              Deterministic scoring + recommendation
├── marine_api.py                 Open-Meteo Marine API client
├── weather_api.py                  Open-Meteo Weather API client
├── database.py                       Supabase persistence (fails soft)
├── gemini_service.py                   Gemini explanation + fallback
├── index.html                            Dashboard markup
├── style.css                               Dashboard styling
├── script.js                                 Dashboard behaviour
├── demo_data.json                              Zones + fallback readings
├── schema.sql                                    Supabase table definitions
├── requirements.txt
├── vercel.json
├── .env.example
├── .gitignore
└── README.md
```

## Demo zones

Three fixed demo zones are used (off the Tamil Nadu coast, Bay of Bengal):

| Zone | Character                                             |
|------|--------------------------------------------------------|
| A    | Balanced coastal waters — stable wind/wave, moderate fishing potential |
| B    | Nutrient-rich offshore waters — best fishing potential, but poor safety (high wind & swell) |
| C    | Sheltered southern belt — calmer seas, lower biological activity |

With current demo/live data, Zone A typically wins the final
recommendation because it best balances safety and fishing potential,
even though Zone B scores higher on fishing potential alone.

**Note on chlorophyll:** Open-Meteo does not provide chlorophyll or
ocean-color data. Chlorophyll concentration is therefore supplied as a
clearly labeled demo reference value per zone (`chlorophyll_source:
"demo-reference"` in the API response) and used only as an ecological
proxy input to the fishing-potential score. No component of the UI
claims this is live satellite data.

## Running locally

```bash
cd ORCA
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env            # fill in GEMINI_API_KEY / SUPABASE_* if available
python app.py
```

Then open `http://localhost:5000`.

The app works fully even with an empty `.env` file:
- Without `GEMINI_API_KEY`, explanations use the Python fallback narrator.
- Without `SUPABASE_URL` / `SUPABASE_KEY`, the app runs in offline mode
  and simply skips persistence.
- If Open-Meteo APIs are unreachable, `demo_data.json` fallback values
  are used and labeled as demo data in the UI.

## Supabase setup (optional)

1. Create a Supabase project.
2. Run `schema.sql` in the Supabase SQL editor.
3. Copy your project URL and API key into `.env` as `SUPABASE_URL` and
   `SUPABASE_KEY`.

## Deploying to Vercel

The project is ready to deploy as-is:

```bash
vercel
```

`vercel.json` routes all requests to `app.py`, which Vercel's
`@vercel/python` builder treats as a WSGI application (the module-level
`app` Flask instance). Add your environment variables
(`GEMINI_API_KEY`, `GEMINI_MODEL`, `SUPABASE_URL`, `SUPABASE_KEY`) in the
Vercel project settings before deploying.

## Design notes

The UI intentionally avoids maps, GIS libraries, emojis, gradients, and
glassmorphism. It uses a dark navy/slate base with a single restrained
cyan accent, monospace type for data and scores, and a card-based layout
suited to a scientific / mission-control style review by technical
evaluators.
