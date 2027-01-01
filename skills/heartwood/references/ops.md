# What you can push

`HW push finds.json` takes a JSON list. It is all or nothing: one bad op and none are applied, and the message says why. Ops run in order, so put a `source` before the person who uses it.

```json
[
  {"op": "source", "id": "bap-jan", "title": "Baptism of Jan Kowal", "archive": "State Archive in Kraków", "reference": "29/328, entry 41", "url": "https://...", "date": "1903", "language": "Latin", "original": "Joannes, filius ...", "translation": "Jan, son of ...", "people": ["jan-kowal"]},
  {"op": "person", "given": "Piotr", "surname": "Kowal", "sex": "male", "birth": {"date": "about 1875", "place": "Tarnów, Galicia", "region": "Galicia", "lat": 50.01, "lng": 20.99}, "parentOf": "jan-kowal", "as": "father", "certainty": "proven", "sources": ["bap-jan"], "why": "Jan's baptism names him as the father."}
]
```

| op | Fields |
|---|---|
| `person` | `id` to change someone, leave out to add. `given`, `surname` (at birth), `altNames`, `sex` (male, female), `birth`, `death`, `occupation`, `note`, `certainty`, `sources`, `why`, `parentOf` + `as`, `father`, `mother`, `spouses`, `living`. For someone unnamed: `role`, `clue`, `seeking` |
| `source` | `title` and one of `url`, `reference`, `file`. Also `archive`, `date`, `language`, `original`, `translation`, `note`, `people`. For a dropped file use the `file` name from the event |
| `story` | `title`, `text` (blank line between paragraphs), `year`, `place`, `people`, `sources`, `certainty`, `images` (a list: the first is the cover, the others sit between paragraphs) |
| `place` | `place` exactly as written in `birth.place`, `text` (one or two lines on the town and the family), `photo`. Shows on the map's journey |
| `famous` | `photo`, `name`, `known`, `years`, `relation`, `sources`, `path`: a list from the root to them, each `{"id" or "name", "certainty", "sources", "note"}`. Put "Shared ancestor" in the note of that person |
| `plan` | `steps`: the whole list, each `{"id", "title", "why", "state", "result", "region"}`. States: done, doing, next, skipped |
| `step` | `id`, `state`, `result` |
| `task` | A checklist item. `title`, `why`, `look`, `person`, `kind` (record or relative), `question`, `places` as `[{"key": "familysearch"}]` for a site from `HW sites`, or `[{"site", "url", "cost"}]` for any other, `search` as `{"surname", "given", "place", "from", "to", "born", "spouse", "father", "mother", "sex", "region"}`. The links are filled in from `search` and the person. `HW need` does all this for you. To close one: `id`, `state` (done, or again with `problem`), `result`, `found` (ids of sources) |
| `say` | `text` |
| `remove` | `kind` (people, stories, famous, sources), `id`. Only your own finds that the family has not kept yet |

- Always give `birth.region`: the country or land **at that time**, such as Galicia, Russian Empire or England. The Origins map and the fan's colours use it.
- Give `lat` and `lng` for a birthplace, so it shows on the map.
- `why` is the line the user reads next to "Keep" and "Not our family". One plain sentence.
- `proven` without `sources` is saved as `possible`.
