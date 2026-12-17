# Texts

Every text of a pack is in its locale files, one per language ([pack.md](pack.md)). Lessons,
exams and the book name texts by key; a text names values and other texts by placeholder.

## Grammar forms

A name the texts use in several cases is a map of its forms:

```yaml
# locales/de.yaml
ohm:
  scenario:
    toaster:
      device: { nom: das Heizelement, acc: das Heizelement, dat: dem Heizelement, at: am Heizelement, gender: n }
```
```yaml
# locales/en.yaml: no cases
ohm:
  scenario:
    toaster:
      device: the heating element
```

- The forms are free names, chosen by the pack's texts: `nom`, `acc`, `dat`, `gen`, `at`, …
  `{device.acc}` writes one.
- A name written as a plain string has every form: `{device.acc}` in English writes "the
  heating element".
- Where a name is a map, `{device}` alone writes its first form.
- `gender` (`m`, `f`, `n`, `pl`) is not a form: texts choose words by it (below).
- The build lists a form a text uses that a name of that language lacks, as a missing text.

## Choosing by a word or a count

A placeholder followed by alternatives writes the one its value matches:

```yaml
charging: "{source.nom|capital} lädt {source.gender|m:seinen|f:ihren|n:seinen} Akku."
rows: "{n} {n|one:Zeile|other:Zeilen}"
```

- By a word: each alternative is `word:text`; `else:text` covers the rest. The words of a
  `gender`, a variant, a scenario, a picked word.
- By a number: `one` matches 1, `other` every other number (the plural rules of de and en; a
  language with more forms names them as CLDR does: `zero`, `two`, `few`, `many`).
- An alternative's text may hold placeholders, but not `|` or `}`.

## Lists

| Placeholder | Writes |
|---|---|
| `{rows\|list}` | the items joined per language: "3, 5 und 7", "3, 5 and 7" |
| `{rows\|list:or}` | with "oder" / "or" |
| `{devices\|list}` | the names of an item list's items: "der Wasserkocher, der Toaster und das Radio" |
| `{devices\|list:acc}` | in a grammar form |
| `{p\|list}` | the values of a list value with units: "$2000\,\mathrm{W}$, $800\,\mathrm{W}$ und $20\,\mathrm{W}$" |
| `{p\|equations}` | each with its symbol, equal values grouped: "$R_1 = R_2 = R_3 = 47\,\Omega$" |
| `{devices\|count}` | how many items |

Parts numbered by `#` are lists too: `{lamps|list}` writes "$R_1$, $R_2$ und $R_3$".

## Values in texts

| Placeholder | Writes |
|---|---|
| `{u}` | the value with its unit, as math: $230\,\mathrm{V}$; a decimal comma in German |
| `{u\|number}` | without its unit |
| `{u\|symbol}` | its symbol, as math: $U$ |
| `{u\|equation}` | symbol and value: $U = 230\,\mathrm{V}$ |
| `{price}` | money with two decimals: $2{,}60\,\text{€}$ |
| `{row\|setting}` | a logic row's setting: $c = 1,\ b = 0,\ a = 1$ |
| `{f}` | a logic function's expression, as math; `{f\|short}` its list $\Sigma m(1, 3, 5)$ |
| `{w}` | a word or digits in their base: $0101_2$, $\mathrm{A7}_{16}$ |
| `{w\|group:4}` | digits grouped by 4 (or 3): $1010\ 0111_2$ |
| `{w\|rwx}` | bits as permissions: `rwxr-x---` |
| `{f\|ones}` | the rows where `f` is 1, as a list |

A value is written with at most four significant digits unless its `digits` says otherwise
([lesson.md](lesson.md) § Units and money).
