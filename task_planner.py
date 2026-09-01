"""
task_planner.py
Second stage of the ORCA pipeline. Builds the ordered list of agent steps
that will be executed and displayed in the UI as the execution pipeline.
The step list is fixed by design (per the required workflow) but the
descriptions are tailored slightly to the detected intent.
"""

BASE_PIPELINE = [
    {"step": "Query Analyzer", "description": "Interpreting intent, language, and zone references"},
    {"step": "Task Planner", "description": "Building the agent execution plan"},
    {"step": "Weather Agent", "description": "Retrieving wind, gusts, and precipitation data"},
    {"step": "Ocean Agent", "description": "Retrieving wave height, wave period, and sea temperature"},
    {"step": "Fishing Agent", "description": "Combining ocean data with fishing indicators"},
    {"step": "Risk Engine", "description": "Computing deterministic safety and fishing scores"},
    {"step": "Recommendation Engine", "description": "Ranking zones and selecting the best balance"},
    {"step": "Gemini Explanation", "description": "Generating a natural language explanation"},
]

INTENT_STEP_NOTES = {
    "compare_zones": {"Recommendation Engine": "Ranking the requested zones side by side"},
    "explain_recommendation": {"Gemini Explanation": "Explaining why the previous recommendation was made"},
    "best_zone": {"Recommendation Engine": "Selecting the single best zone by combined score"},
    "safety_check": {"Risk Engine": "Focusing on safety score computation"},
    "current_conditions": {"Ocean Agent": "Focusing on live sea-state readings"},
}


def build_plan(analysis):
    intent = analysis.get("intent", "general")
    overrides = INTENT_STEP_NOTES.get(intent, {})
    plan = []
    for item in BASE_PIPELINE:
        step_name = item["step"]
        plan.append({
            "step": step_name,
            "description": overrides.get(step_name, item["description"]),
            "status": "completed",
        })
    return plan
