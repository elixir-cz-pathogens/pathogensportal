# Oprava

Výše jsou stejná FAKTA, HODNOTY a POVINNÉ jako při psaní. Níže je NÁVRH komentáře (ve formátu JSON se zástupnými znaky) a NÁLEZY nezávislé kontroly.

Oprav návrh tak, aby nálezy odstranil. Všechna pravidla zadání platí dál beze změny.

- Nálezy označené „strojová kontrola“ počítá program a platí vždy: oprav je a nikdy je neodmítej.
- Každý nález kontrolora nejdřív ověř proti FAKTŮM. Když nález faktům odporuje, neprováděj ho a uveď ho v "odmitnute".
- Měň jen to, čeho se nálezy týkají. Ostatní věty nech beze změny.
- Vrať celý opravený komentář ve stejném JSON formátu jako při psaní, navíc s polem "odmitnute":

{"sentences": [{"text": "věta se zástupnými znaky", "facts": ["ID faktu"]}], "odmitnute": [{"nalez": 2, "duvod": "proč nález neplatí"}]}

Když žádný nález neodmítáš, vrať "odmitnute": [].
