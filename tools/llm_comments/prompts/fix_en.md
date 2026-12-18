# Revision

Above are the same FACTS, VALUES and REQUIRED as when writing. Below are the DRAFT commentary (as JSON with placeholders) and the FINDINGS of an independent review.

Revise the draft so that the findings are resolved. All rules of the brief still apply unchanged.

- Findings marked "automatic check" are computed by a program and always hold: fix them and never reject them.
- Check each reviewer finding against the FACTS first. If a finding contradicts the facts, do not apply it and list it under "odmitnute".
- Change only what the findings concern. Leave the other sentences unchanged.
- Return the whole revised commentary in the same JSON format as when writing, plus the field "odmitnute":

{"sentences": [{"text": "sentence with placeholders", "facts": ["fact ID"]}], "odmitnute": [{"nalez": 2, "duvod": "why the finding does not hold"}]}

If you reject no finding, return "odmitnute": [].
