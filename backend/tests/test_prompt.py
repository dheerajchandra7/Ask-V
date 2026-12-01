from app.chains.prompts import COLLEGE_ASSISTANT_SYSTEM_PROMPT


def test_prompt_has_college_safety_rules():
    assert "Never invent college information" in COLLEGE_ASSISTANT_SYSTEM_PROMPT
    assert "reliable college information assistant" not in COLLEGE_ASSISTANT_SYSTEM_PROMPT
