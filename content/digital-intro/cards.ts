import type { InfoCard } from '@sdk/model';

/** The info cards of the digital pack, each linked from the stations where its idea comes up. */

export const TRUTH_TABLE: InfoCard = {
  id: 'truth-table',
  title: { en: 'The truth table', de: 'Die Wahrheitstabelle' },
  body: [
    {
      en: 'A truth table lists every combination of the inputs, one per row, and the output for each. With $n$ inputs there are $2^n$ rows.',
      de: 'Eine Wahrheitstabelle listet jede Kombination der Eingänge auf, eine pro Zeile, und für jede den Ausgang. Mit $n$ Eingängen sind es $2^n$ Zeilen.',
    },
    {
      en: 'The inputs are listed most significant first ($c, b, a$): read as a binary number, a row is its own index. Row 5 is $c = 1, b = 0, a = 1$.',
      de: 'Die Eingänge stehen höchstwertig zuerst ($c, b, a$): Als Binärzahl gelesen ist eine Zeile ihr eigener Index. Zeile 5 ist $c = 1, b = 0, a = 1$.',
    },
  ],
  formula: '5 = (101)_2',
};

export const KV_MAP: InfoCard = {
  id: 'kv-map',
  title: { en: 'The KV map', de: 'Das KV-Diagramm' },
  body: [
    {
      en: 'A KV map (Karnaugh–Veitch) holds the same values as the truth table, one cell per row, arranged so that neighbouring cells differ in one input only. The bars at the edge show where each input is 1.',
      de: 'Ein KV-Diagramm (Karnaugh–Veitch) enthält dieselben Werte wie die Wahrheitstabelle, eine Zelle je Zeile, so angeordnet, dass sich benachbarte Zellen in nur einem Eingang unterscheiden. Die Balken am Rand zeigen, wo ein Eingang 1 ist.',
    },
    {
      en: 'A block of 1, 2, 4 or 8 neighbouring 1s is one product: the inputs that change inside it drop out. The edges wrap around: the left column is a neighbour of the right one.',
      de: 'Ein Block aus 1, 2, 4 oder 8 benachbarten 1en ist ein Produkt: Die Eingänge, die sich darin ändern, fallen weg. Die Ränder hängen zusammen: Die linke Spalte ist Nachbar der rechten.',
    },
  ],
  formula: 'c \\land b \\land a \\lor c \\land b \\land \\lnot a = c \\land b',
};

export const GATES: InfoCard = {
  id: 'gates',
  title: { en: 'Gates', de: 'Gatter' },
  body: [
    {
      en: 'A gate computes one operation: AND ($\\land$, symbol &) is 1 only when all its inputs are 1; OR ($\\lor$, symbol ≥1) is 1 when at least one is; NOT ($\\lnot$, symbol 1 with a circle) turns 0 into 1 and 1 into 0.',
      de: 'Ein Gatter berechnet eine Verknüpfung: UND ($\\land$, Symbol &) ist nur 1, wenn alle Eingänge 1 sind; ODER ($\\lor$, Symbol ≥1) ist 1, wenn mindestens einer 1 ist; NICHT ($\\lnot$, Symbol 1 mit Kreis) macht aus 0 eine 1 und aus 1 eine 0.',
    },
    {
      en: 'A circuit is read from the switches to the lamp: each gate’s output is an expression of its inputs, and the lamp shows the whole expression.',
      de: 'Eine Schaltung liest man von den Schaltern zur Lampe: Der Ausgang jedes Gatters ist ein Ausdruck seiner Eingänge, und die Lampe zeigt den ganzen Ausdruck.',
    },
  ],
  formula: 'f = (c \\land b) \\lor \\lnot a',
};

export const BASES: InfoCard = {
  id: 'bases',
  title: { en: 'Numbers in a base', de: 'Zahlen in einer Basis' },
  body: [
    {
      en: 'In base $B$ each digit is worth a power of $B$: from the right $B^0 = 1$, $B^1$, $B^2$, … In binary these are 1, 2, 4, 8, …; in hexadecimal 1, 16, 256, …, with the digits 0–9 and A–F for 10–15.',
      de: 'In der Basis $B$ ist jede Stelle eine Potenz von $B$ wert: von rechts $B^0 = 1$, $B^1$, $B^2$, … Binär sind das 1, 2, 4, 8, …; hexadezimal 1, 16, 256, …, mit den Ziffern 0–9 und A–F für 10–15.',
    },
    {
      en: 'A word has a fixed number of bits: 4, 8, 16. It is written with all its digits, leading zeros included, since every bit is stored.',
      de: 'Ein Wort hat eine feste Anzahl Bits: 4, 8, 16. Es wird mit allen Stellen geschrieben, auch den führenden Nullen, denn jedes Bit wird gespeichert.',
    },
  ],
  formula: '(1011)_2 = 8 + 2 + 1 = 11',
};

export const OPERATORS: InfoCard = {
  id: 'operators',
  title: { en: 'NOT, AND, OR', de: 'NICHT, UND, ODER' },
  body: [
    {
      en: 'NOT $\\lnot a$ is 1 where $a$ is 0. AND $b \\land a$ is 1 only where both are 1. OR $b \\lor a$ is 1 where at least one is 1.',
      de: 'NICHT $\\lnot a$ ist 1, wo $a$ 0 ist. UND $b \\land a$ ist nur 1, wo beide 1 sind. ODER $b \\lor a$ ist 1, wo mindestens einer 1 ist.',
    },
    {
      en: 'In technical notation AND is written as a product $b \\cdot a$, OR as a sum $b + a$, NOT as a bar $\\overline{a}$.',
      de: 'In technischer Schreibweise schreibt man UND als Produkt $b \\cdot a$, ODER als Summe $b + a$, NICHT als Strich $\\overline{a}$.',
    },
  ],
  formula: '\\lnot 0 = 1, \\quad 1 \\land 0 = 0, \\quad 1 \\lor 0 = 1',
};

export const MORE_OPERATORS: InfoCard = {
  id: 'more-operators',
  title: { en: 'XOR, XNOR, NAND, NOR, implication', de: 'XOR, XNOR, NAND, NOR, Implikation' },
  body: [
    {
      en: 'XOR $b \\oplus a$ is 1 where the two differ, XNOR $b \\leftrightarrow a$ where they are equal. NAND $b \\uparrow a$ is NOT AND, NOR $b \\downarrow a$ is NOT OR.',
      de: 'XOR $b \\oplus a$ ist 1, wo sich beide unterscheiden, XNOR $b \\leftrightarrow a$, wo sie gleich sind. NAND $b \\uparrow a$ ist NICHT UND, NOR $b \\downarrow a$ ist NICHT ODER.',
    },
    {
      en: 'The implication $b \\rightarrow a$ (“if $b$, then $a$”) is 0 only where $b$ is 1 and $a$ is 0: a promise is broken only when its condition holds and it is not kept. It equals $\\lnot b \\lor a$.',
      de: 'Die Implikation $b \\rightarrow a$ („wenn $b$, dann $a$“) ist nur 0, wo $b$ 1 und $a$ 0 ist: Ein Versprechen ist nur gebrochen, wenn seine Bedingung gilt und es nicht gehalten wird. Sie ist gleich $\\lnot b \\lor a$.',
    },
  ],
  formula: 'b \\oplus a = (b \\land \\lnot a) \\lor (\\lnot b \\land a)',
};

export const PRECEDENCE: InfoCard = {
  id: 'precedence',
  title: { en: 'Precedence', de: 'Vorrangregeln' },
  body: [
    {
      en: 'NOT binds most strongly, then AND, then OR, as times before plus: $\\lnot c \\land b \\lor a$ is $((\\lnot c) \\land b) \\lor a$. Brackets change the order.',
      de: 'NICHT bindet am stärksten, dann UND, dann ODER, wie Punkt vor Strich: $\\lnot c \\land b \\lor a$ ist $((\\lnot c) \\land b) \\lor a$. Klammern ändern die Reihenfolge.',
    },
    {
      en: 'To evaluate, put in the values and work from the inside out: NOT, then AND, then OR.',
      de: 'Zum Auswerten setzt du die Werte ein und arbeitest von innen nach außen: NICHT, dann UND, dann ODER.',
    },
  ],
  formula: '\\lnot 1 \\land 1 \\lor 1 = (0 \\land 1) \\lor 1 = 1',
};

export const PLACE_VALUES: InfoCard = {
  id: 'place-values',
  title: { en: 'Place values', de: 'Stellenwerte' },
  body: [
    {
      en: 'A number in base $B$ has the digits $0$ to $B-1$. The digit $k$ places from the right is worth $B^k$: the value is the sum of each digit times its place value.',
      de: 'Eine Zahl zur Basis $B$ hat die Ziffern $0$ bis $B-1$. Die Ziffer $k$ Stellen von rechts ist $B^k$ wert: Der Wert ist die Summe aus jeder Ziffer mal ihrem Stellenwert.',
    },
    {
      en: 'Above 9 the digits are letters: $A = 10$, $B = 11$, … $F = 15$. The base is written small after the number: $(2F)_{16}$.',
      de: 'Über 9 sind die Ziffern Buchstaben: $A = 10$, $B = 11$, … $F = 15$. Die Basis steht klein hinter der Zahl: $(2F)_{16}$.',
    },
  ],
  formula: '(2F)_{16} = 2 \\cdot 16 + 15 = 47',
};

export const DIVISION: InfoCard = {
  id: 'division',
  title: { en: 'The division method', de: 'Das Divisionsverfahren' },
  body: [
    {
      en: 'To write a decimal number in base $B$, divide it by $B$ again and again, each time the quotient, until it is 0. The remainders are the digits, the first one the rightmost.',
      de: 'Um eine Dezimalzahl zur Basis $B$ zu schreiben, teilst du sie immer wieder durch $B$, jedes Mal den Quotienten, bis er 0 ist. Die Reste sind die Ziffern, der erste die rechte.',
    },
  ],
  formula: '13 : 2 = 6 \\text{ R } 1,\\ 6 : 2 = 3 \\text{ R } 0,\\ 3 : 2 = 1 \\text{ R } 1,\\ 1 : 2 = 0 \\text{ R } 1 \\Rightarrow (1101)_2',
};

export const GROUPING: InfoCard = {
  id: 'grouping',
  title: { en: 'Grouping bits', de: 'Bits gruppieren' },
  body: [
    {
      en: 'Since $16 = 2^4$, one hexadecimal digit is exactly four bits; since $8 = 2^3$, one octal digit is three. Group the bits from the right, fill the last group with zeros in front, and write each group as one digit.',
      de: 'Weil $16 = 2^4$ ist, ist eine Hexadezimalziffer genau vier Bits; weil $8 = 2^3$ ist, ist eine Oktalziffer drei. Fass die Bits von rechts zusammen, füll die letzte Gruppe vorne mit Nullen auf und schreib jede Gruppe als eine Ziffer.',
    },
    {
      en: 'Back again, each digit becomes its group of four (or three) bits.',
      de: 'Zurück wird jede Ziffer wieder zu ihrer Gruppe aus vier (oder drei) Bits.',
    },
  ],
  formula: '(1011\\ 0110)_2 = (B6)_{16}, \\quad (10\\ 110\\ 110)_2 = (266)_8',
};

export const BINARY_ADDITION: InfoCard = {
  id: 'binary-addition',
  title: { en: 'Binary addition', de: 'Binäre Addition' },
  body: [
    {
      en: 'Add column by column from the right, as on paper: $0 + 0 = 0$, $0 + 1 = 1$, $1 + 1 = 10$ (write 0, carry 1), $1 + 1 + 1 = 11$ (write 1, carry 1).',
      de: 'Addiere Spalte für Spalte von rechts, wie auf Papier: $0 + 0 = 0$, $0 + 1 = 1$, $1 + 1 = 10$ (schreib 0, Übertrag 1), $1 + 1 + 1 = 11$ (schreib 1, Übertrag 1).',
    },
    {
      en: 'A carry out of the leftmost column, the flag c, does not fit into the word: the sum of two unsigned numbers is then too large, and the register wraps round.',
      de: 'Ein Übertrag aus der linken Spalte, das Flag c, passt nicht mehr ins Wort: Die Summe zweier vorzeichenloser Zahlen ist dann zu groß, und das Register läuft über.',
    },
  ],
  formula: '0111 + 0011 = 1010',
};

export const BINARY_SUBTRACTION: InfoCard = {
  id: 'binary-subtraction',
  title: { en: 'Binary subtraction', de: 'Binäre Subtraktion' },
  body: [
    {
      en: 'Subtract column by column from the right: $1 - 0 = 1$, $1 - 1 = 0$, $0 - 0 = 0$, and $0 - 1$: borrow 1 from the next column, $10 - 1 = 1$. A borrow is taken away in the next column too.',
      de: 'Subtrahiere Spalte für Spalte von rechts: $1 - 0 = 1$, $1 - 1 = 0$, $0 - 0 = 0$, und $0 - 1$: Leih dir 1 aus der nächsten Spalte, $10 - 1 = 1$. Ein Borger wird in der nächsten Spalte mit abgezogen.',
    },
    {
      en: 'A borrow out of the leftmost column, the flag c, means the result is below 0: an unsigned register wraps round to the top.',
      de: 'Ein Borger aus der linken Spalte, das Flag c, heißt: Das Ergebnis ist unter 0. Ein vorzeichenloses Register läuft dann oben wieder herein.',
    },
  ],
  formula: '1010 - 0011 = 0111',
};

export const SIGNED: InfoCard = {
  id: 'signed',
  title: { en: 'Signed numbers', de: 'Vorzeichenbehaftete Zahlen' },
  body: [
    {
      en: 'Sign and magnitude (VB): the leftmost bit is the sign (1 for minus), the rest the magnitude. Ones’ complement (1K): a negative number is the positive one with every bit turned over. Two’s complement (2K): the ones’ complement plus 1.',
      de: 'Vorzeichen und Betrag (VB): Das linke Bit ist das Vorzeichen (1 für minus), der Rest der Betrag. Einerkomplement (1K): Eine negative Zahl ist die positive mit jedem Bit umgedreht. Zweierkomplement (2K): das Einerkomplement plus 1.',
    },
    {
      en: 'VB and 1K have two zeros (+0 and −0) and reach from $-(2^{n-1}-1)$ to $2^{n-1}-1$. 2K has one zero and reaches from $-2^{n-1}$ to $2^{n-1}-1$; its leftmost bit is worth $-2^{n-1}$.',
      de: 'VB und 1K haben zwei Nullen (+0 und −0) und reichen von $-(2^{n-1}-1)$ bis $2^{n-1}-1$. 2K hat eine Null und reicht von $-2^{n-1}$ bis $2^{n-1}-1$; sein linkes Bit ist $-2^{n-1}$ wert.',
    },
  ],
  formula: '-5:\\ \\text{VB } 1101,\\ \\text{1K } 1010,\\ \\text{2K } 1011',
};

export const OVERFLOW: InfoCard = {
  id: 'overflow',
  title: { en: 'Two’s complement arithmetic', de: 'Rechnen im Zweierkomplement' },
  body: [
    {
      en: 'Two’s complement words are added bit by bit as unsigned ones; a subtraction $x - y$ is $x$ plus the two’s complement of $y$. The carry out of the word, c, is dropped.',
      de: 'Wörter im Zweierkomplement werden Bit für Bit addiert wie vorzeichenlose; eine Subtraktion $x - y$ ist $x$ plus das Zweierkomplement von $y$. Der Übertrag aus dem Wort, c, fällt weg.',
    },
    {
      en: 'The result is wrong only when it leaves the range: overflow, the flag v. It happens when two numbers of the same sign give a result of the other sign: the carry into the sign bit differs from the carry out of it.',
      de: 'Das Ergebnis ist nur falsch, wenn es den Bereich verlässt: Überlauf, das Flag v. Das passiert, wenn zwei Zahlen mit gleichem Vorzeichen ein Ergebnis mit dem anderen Vorzeichen geben: Der Übertrag ins Vorzeichenbit unterscheidet sich vom Übertrag heraus.',
    },
  ],
  formula: '0111 + 0001 = 1000:\\ 7 + 1 \\ne -8,\\ v = 1',
};

export const GRAY: InfoCard = {
  id: 'gray',
  title: { en: 'Gray code', de: 'Gray-Code' },
  body: [
    {
      en: 'In Gray code two neighbouring numbers differ in one bit only, also from the last back to the first. An encoder can then never read a wrong number between two steps.',
      de: 'Im Gray-Code unterscheiden sich zwei benachbarte Zahlen in nur einem Bit, auch von der letzten zurück zur ersten. Ein Drehgeber kann dann zwischen zwei Schritten nie eine falsche Zahl lesen.',
    },
    {
      en: 'From binary: the leftmost bit stays; every other Gray bit is the XOR of its binary bit and the one to its left. Back: each binary bit is the XOR of the Gray bits from the left up to it.',
      de: 'Aus dem Binärwort: Das linke Bit bleibt; jedes andere Gray-Bit ist das XOR seines Binärbits und des Bits links davon. Zurück: Jedes Binärbit ist das XOR der Gray-Bits von links bis zu ihm.',
    },
  ],
  formula: '6 = 0110_2 \\Rightarrow 0101_{\\text{Gray}}',
};

export const BCD: InfoCard = {
  id: 'bcd',
  title: { en: 'BCD code', de: 'BCD-Code' },
  body: [
    {
      en: 'In BCD (binary coded decimal) each decimal digit is written on its own as four bits, $0 = 0000$ to $9 = 1001$. A display can then drive each digit from its four bits.',
      de: 'Im BCD-Code (binär codierte Dezimalzahl) wird jede Dezimalziffer für sich als vier Bits geschrieben, $0 = 0000$ bis $9 = 1001$. Eine Anzeige kann dann jede Ziffer aus ihren vier Bits ansteuern.',
    },
    {
      en: 'The six groups $1010$ to $1111$ are no digit: a BCD word with one of them is invalid. BCD is not the binary number: $25$ is $0010\\ 0101$ in BCD but $11001_2$.',
      de: 'Die sechs Gruppen $1010$ bis $1111$ sind keine Ziffer: Ein BCD-Wort mit einer davon ist ungültig. BCD ist nicht die Binärzahl: $25$ ist im BCD-Code $0010\\ 0101$, aber $11001_2$.',
    },
  ],
  formula: '47 = 0100\\ 0111_{\\text{BCD}}',
};

export const ROW_INDEX: InfoCard = {
  id: 'row-index',
  title: { en: 'The row index', de: 'Der Zeilenindex' },
  body: [
    {
      en: 'With the inputs listed most significant first, a row’s inputs read as a binary number are its index (its decimal equivalent): with $d, c, b, a$ the input $d$ is worth 8, $c$ 4, $b$ 2, $a$ 1.',
      de: 'Stehen die Eingänge höchstwertig zuerst, sind die Eingänge einer Zeile als Binärzahl gelesen ihr Index (ihr Dezimaläquivalent): Bei $d, c, b, a$ ist $d$ 8 wert, $c$ 4, $b$ 2, $a$ 1.',
    },
    {
      en: 'A function can then be given by the rows where it is 1: “$f$ is 1 in rows 1, 4, 6” says the whole table.',
      de: 'Eine Funktion lässt sich dann durch die Zeilen angeben, in denen sie 1 ist: „$f$ ist 1 in den Zeilen 1, 4, 6“ sagt die ganze Tabelle.',
    },
  ],
  formula: 'c = 1,\\ b = 0,\\ a = 1:\\ 101_2 = 5',
};

export const LAWS: InfoCard = {
  id: 'laws',
  title: { en: 'Laws of Boolean algebra', de: 'Gesetze der Schaltalgebra' },
  body: [
    {
      en: 'Commutative: $x \\land y = y \\land x$. Associative: $(x \\land y) \\land z = x \\land (y \\land z)$. Distributive: $x \\land (y \\lor z) = (x \\land y) \\lor (x \\land z)$ and $x \\lor (y \\land z) = (x \\lor y) \\land (x \\lor z)$. Each holds with AND and OR swapped.',
      de: 'Kommutativ: $x \\land y = y \\land x$. Assoziativ: $(x \\land y) \\land z = x \\land (y \\land z)$. Distributiv: $x \\land (y \\lor z) = (x \\land y) \\lor (x \\land z)$ und $x \\lor (y \\land z) = (x \\lor y) \\land (x \\lor z)$. Jedes gilt auch mit UND und ODER vertauscht.',
    },
    {
      en: 'Absorption: $x \\lor (x \\land y) = x$, $x \\land (x \\lor y) = x$. Complement: $x \\land \\lnot x = 0$, $x \\lor \\lnot x = 1$. De Morgan: $\\overline{x \\land y} = \\lnot x \\lor \\lnot y$, $\\overline{x \\lor y} = \\lnot x \\land \\lnot y$.',
      de: 'Absorption: $x \\lor (x \\land y) = x$, $x \\land (x \\lor y) = x$. Komplement: $x \\land \\lnot x = 0$, $x \\lor \\lnot x = 1$. De Morgan: $\\overline{x \\land y} = \\lnot x \\lor \\lnot y$, $\\overline{x \\lor y} = \\lnot x \\land \\lnot y$.',
    },
  ],
  formula: 'x \\lor (x \\land y) = x',
};

export const DE_MORGAN: InfoCard = {
  id: 'de-morgan',
  title: { en: 'De Morgan’s laws', de: 'Die Gesetze von De Morgan' },
  body: [
    {
      en: 'A bar over an AND becomes an OR of the bars, a bar over an OR an AND of the bars: $\\overline{x \\land y} = \\lnot x \\lor \\lnot y$, $\\overline{x \\lor y} = \\lnot x \\land \\lnot y$.',
      de: 'Ein Strich über einem UND wird zu einem ODER der Striche, ein Strich über einem ODER zu einem UND der Striche: $\\overline{x \\land y} = \\lnot x \\lor \\lnot y$, $\\overline{x \\lor y} = \\lnot x \\land \\lnot y$.',
    },
    {
      en: 'To negate a whole expression, draw the bar in step by step: every AND becomes OR, every OR becomes AND, every input is negated, and two bars on one input cancel. Keep the brackets: what was a product becomes a sum in brackets.',
      de: 'Um einen ganzen Ausdruck zu negieren, ziehst du den Strich Schritt für Schritt hinein: Jedes UND wird ODER, jedes ODER wird UND, jeder Eingang wird negiert, und zwei Striche auf einem Eingang heben sich auf. Behalt die Klammern: Was ein Produkt war, wird eine Summe in Klammern.',
    },
  ],
  formula: '\\overline{c \\land b \\lor \\lnot a} = (\\lnot c \\lor \\lnot b) \\land a',
};

export const NAND_NOR: InfoCard = {
  id: 'nand-nor',
  title: { en: 'NAND only, NOR only', de: 'Nur NAND, nur NOR' },
  body: [
    {
      en: 'NAND alone builds everything: $\\lnot x = \\overline{x \\land x}$. A minimal DNF becomes NAND-only with a double bar drawn in: $x \\land y \\lor z \\land w = \\overline{\\overline{x \\land y} \\land \\overline{z \\land w}}$, two levels of NANDs.',
      de: 'NAND allein baut alles: $\\lnot x = \\overline{x \\land x}$. Eine minimale DNF wird NAND-only mit einem hineingezogenen Doppelstrich: $x \\land y \\lor z \\land w = \\overline{\\overline{x \\land y} \\land \\overline{z \\land w}}$, zwei Stufen aus NANDs.',
    },
    {
      en: 'NOR is the dual: $\\lnot x = \\overline{x \\lor x}$, and a minimal KNF becomes NOR-only: $(x \\lor y) \\land (z \\lor w) = \\overline{\\overline{x \\lor y} \\lor \\overline{z \\lor w}}$.',
      de: 'NOR ist das Gegenstück: $\\lnot x = \\overline{x \\lor x}$, und eine minimale KNF wird NOR-only: $(x \\lor y) \\land (z \\lor w) = \\overline{\\overline{x \\lor y} \\lor \\overline{z \\lor w}}$.',
    },
  ],
  formula: 'x \\land y = \\overline{\\overline{x \\land y} \\land \\overline{x \\land y}}',
};

export const NORMAL_FORMS: InfoCard = {
  id: 'normal-forms',
  title: { en: 'DNF and KNF', de: 'DNF und KNF' },
  body: [
    {
      en: 'A literal is an input or its negation. A DNF (disjunctive normal form) is an OR of ANDs of literals: $c \\land \\lnot b \\lor a$. A KNF (conjunctive normal form) is an AND of ORs of literals: $(c \\lor \\lnot b) \\land a$. A bar stands over single inputs only.',
      de: 'Ein Literal ist ein Eingang oder seine Negation. Eine DNF (disjunktive Normalform) ist ein ODER von UNDs aus Literalen: $c \\land \\lnot b \\lor a$. Eine KNF (konjunktive Normalform) ist ein UND von ODERs aus Literalen: $(c \\lor \\lnot b) \\land a$. Ein Strich steht nur über einzelnen Eingängen.',
    },
    {
      en: 'Any expression becomes a DNF: draw the bars in (De Morgan), multiply out (distributive law), drop terms with an input and its negation. For a KNF, multiply out the other way: $x \\lor y \\land z = (x \\lor y) \\land (x \\lor z)$.',
      de: 'Jeder Ausdruck wird zur DNF: Striche hineinziehen (De Morgan), ausmultiplizieren (Distributivgesetz), Terme mit einem Eingang und seiner Negation streichen. Für eine KNF multiplizierst du andersherum aus: $x \\lor y \\land z = (x \\lor y) \\land (x \\lor z)$.',
    },
  ],
  formula: '(c \\lor b) \\land \\lnot a = c \\land \\lnot a \\lor b \\land \\lnot a',
};

export const MINTERMS: InfoCard = {
  id: 'minterms',
  title: { en: 'Minterms and the canonical DNF', de: 'Minterme und die kanonische DNF' },
  body: [
    {
      en: 'A minterm is an AND of all inputs, each plain or negated, that is 1 in exactly one row: in row 5 ($c = 1, b = 0, a = 1$) it is $c \\land \\lnot b \\land a$. An input that is 0 in the row comes negated.',
      de: 'Ein Minterm ist ein UND aller Eingänge, jeder normal oder negiert, das in genau einer Zeile 1 ist: in Zeile 5 ($c = 1, b = 0, a = 1$) ist es $c \\land \\lnot b \\land a$. Ein Eingang, der in der Zeile 0 ist, kommt negiert.',
    },
    {
      en: 'The canonical DNF (KDNF) is the OR of the minterms of all rows where the function is 1. It is unique, and short to write as the list of those rows: $f = \\sum m(1, 4, 6)$.',
      de: 'Die kanonische DNF (KDNF) ist das ODER der Minterme aller Zeilen, in denen die Funktion 1 ist. Sie ist eindeutig und kurz als Liste dieser Zeilen geschrieben: $f = \\sum m(1, 4, 6)$.',
    },
  ],
  formula: 'm_5 = c \\land \\lnot b \\land a',
};

export const MAXTERMS: InfoCard = {
  id: 'maxterms',
  title: { en: 'Maxterms and the canonical KNF', de: 'Maxterme und die kanonische KNF' },
  body: [
    {
      en: 'A maxterm is an OR of all inputs, each plain or negated, that is 0 in exactly one row: in row 5 ($c = 1, b = 0, a = 1$) it is $\\lnot c \\lor b \\lor \\lnot a$. An input that is 1 in the row comes negated, so that every part of the OR is 0.',
      de: 'Ein Maxterm ist ein ODER aller Eingänge, jeder normal oder negiert, das in genau einer Zeile 0 ist: in Zeile 5 ($c = 1, b = 0, a = 1$) ist es $\\lnot c \\lor b \\lor \\lnot a$. Ein Eingang, der in der Zeile 1 ist, kommt negiert, damit jeder Teil des ODER 0 ist.',
    },
    {
      en: 'The canonical KNF (KKNF) is the AND of the maxterms of all rows where the function is 0: each one switches it off in its row. Short: $f = \\prod M(0, 3, 5)$.',
      de: 'Die kanonische KNF (KKNF) ist das UND der Maxterme aller Zeilen, in denen die Funktion 0 ist: Jeder schaltet sie in seiner Zeile aus. Kurz: $f = \\prod M(0, 3, 5)$.',
    },
  ],
  formula: 'M_5 = \\lnot c \\lor b \\lor \\lnot a',
};

export const KV_BLOCKS: InfoCard = {
  id: 'kv-blocks',
  title: { en: 'Blocks in the KV map', de: 'Blöcke im KV-Diagramm' },
  body: [
    {
      en: 'A block is a rectangle of 1, 2, 4, 8 … cells, around the edges too. Inside it some inputs change; they drop out. The inputs that stay the same make the block’s product (for a DNF, over 1s) or its sum (for a KNF, over 0s, each input negated where it is 1).',
      de: 'Ein Block ist ein Rechteck aus 1, 2, 4, 8 … Zellen, auch über die Ränder. In ihm ändern sich manche Eingänge; sie fallen weg. Die Eingänge, die gleich bleiben, bilden das Produkt des Blocks (für eine DNF, über 1en) oder seine Summe (für eine KNF, über 0en, jeder Eingang negiert, wo er 1 ist).',
    },
    {
      en: 'For a minimal form, take blocks as large as possible, and as few as cover all the cells. Blocks may overlap.',
      de: 'Für eine minimale Form nimm möglichst große Blöcke und so wenige, wie alle Zellen abdecken. Blöcke dürfen sich überlappen.',
    },
  ],
  formula: 'c \\land b \\land a \\lor c \\land b \\land \\lnot a = c \\land b',
};

export const DONT_CARES: InfoCard = {
  id: 'dont-cares',
  title: { en: 'Don’t cares', de: 'Don’t Cares' },
  body: [
    {
      en: 'A row that never occurs may have any value: a don’t care, written – (or d). In the KV map it may be put into a block, to make the block larger, or left out.',
      de: 'Eine Zeile, die nie vorkommt, darf jeden Wert haben: ein Don’t Care, geschrieben – (oder d). Im KV-Diagramm darf es in einen Block, um den Block größer zu machen, oder draußen bleiben.',
    },
    {
      en: 'Every 1 must be covered; a don’t care need not be. A block of don’t cares only is never needed.',
      de: 'Jede 1 muss abgedeckt werden; ein Don’t Care muss nicht. Ein Block nur aus Don’t Cares wird nie gebraucht.',
    },
  ],
  formula: 'f = \\sum m(5, 6, 7, 8, 9) + d(10, \\ldots, 15) = d \\lor c \\land a \\lor c \\land b',
};

export const IMPLICANTS: InfoCard = {
  id: 'implicants',
  title: { en: 'Implicants and prime implicants', de: 'Implikanten und Primimplikanten' },
  body: [
    {
      en: 'An implicant of $f$ is a product that is 1 only where $f$ is 1 (or a don’t care): in the KV map, a block over 1s. A prime implicant is an implicant that cannot be made larger: drop any of its literals and it covers a 0.',
      de: 'Ein Implikant von $f$ ist ein Produkt, das nur dort 1 ist, wo $f$ 1 ist (oder ein Don’t Care): im KV-Diagramm ein Block über 1en. Ein Primimplikant ist ein Implikant, der sich nicht vergrößern lässt: Lässt man eines seiner Literale weg, deckt er eine 0 ab.',
    },
    {
      en: 'A minimal DNF is made of prime implicants only. Those that alone cover some 1 are essential: they are in every minimal DNF.',
      de: 'Eine minimale DNF besteht nur aus Primimplikanten. Die, die als einzige eine 1 abdecken, sind wesentlich (essentiell): Sie stehen in jeder minimalen DNF.',
    },
  ],
  formula: 'f = c \\land b \\lor a:\\quad c \\land b \\land a \\text{ implicant},\\ c \\land b \\text{ prime}',
};

export const QMC: InfoCard = {
  id: 'qmc',
  title: { en: 'Quine–McCluskey', de: 'Quine–McCluskey' },
  body: [
    {
      en: 'Write each 1 and each don’t care as its row pattern (row 5 of four inputs: $0101$) and group them by their number of 1s. Two patterns of neighbouring groups that differ in one place combine into one with – there; tick both.',
      de: 'Schreib jede 1 und jedes Don’t Care als Muster seiner Zeile (Zeile 5 bei vier Eingängen: $0101$) und ordne sie nach ihrer Anzahl an 1en in Gruppen. Zwei Muster benachbarter Gruppen, die sich an einer Stelle unterscheiden, werden zu einem mit – dort zusammengefasst; beide werden abgehakt.',
    },
    {
      en: 'Repeat round by round with the new patterns; – must stand in the same places. The patterns never ticked are the prime implicants.',
      de: 'Wiederhole das Runde für Runde mit den neuen Mustern; – muss an denselben Stellen stehen. Die Muster, die nie abgehakt wurden, sind die Primimplikanten.',
    },
  ],
  formula: '0101 + 0111 \\to 01\\text{-}1',
};

export const COVER: InfoCard = {
  id: 'cover',
  title: { en: 'The cover table', de: 'Die Überdeckungstabelle' },
  body: [
    {
      en: 'One row per prime implicant, one column per 1 of the function (not the don’t cares); a cross where the prime covers the 1. A column with a single cross makes its prime essential: it must be taken.',
      de: 'Eine Zeile je Primimplikant, eine Spalte je 1 der Funktion (nicht die Don’t Cares); ein Kreuz, wo der Primimplikant die 1 abdeckt. Eine Spalte mit nur einem Kreuz macht ihren Primimplikanten wesentlich: Er muss genommen werden.',
    },
    {
      en: 'Strike the columns the essentials cover, then choose as few (and as short) further primes as cover the rest. If no column has a single cross, the table is cyclic: try one prime and go on from there.',
      de: 'Streich die Spalten, die die wesentlichen abdecken, dann wähl so wenige (und so kurze) weitere Primimplikanten, wie den Rest abdecken. Hat keine Spalte nur ein Kreuz, ist die Tabelle zyklisch: Probier einen Primimplikanten und mach von dort weiter.',
    },
  ],
  formula: '\\text{cover} = \\text{essentials} + \\text{fewest others}',
};

export const TISON: InfoCard = {
  id: 'tison',
  title: { en: 'Tison’s method', de: 'Das Verfahren nach Tison' },
  body: [
    {
      en: 'Two products where one input stands plain in one and negated in the other have a consensus: the AND of the rest of both, $x \\land A$ and $\\lnot x \\land B$ give $A \\land B$. It is an implicant too.',
      de: 'Zwei Produkte, in denen ein Eingang im einen normal und im anderen negiert steht, haben einen Konsens: das UND aus dem Rest beider, $x \\land A$ und $\\lnot x \\land B$ ergeben $A \\land B$. Auch er ist ein Implikant.',
    },
    {
      en: 'Starting from any DNF, take each input in turn, add the consensus of every such pair, and strike every product another one absorbs. When nothing changes, the products left are all the prime implicants.',
      de: 'Von einer beliebigen DNF aus nimmst du jeden Eingang der Reihe nach, fügst den Konsens jedes solchen Paars hinzu und streichst jedes Produkt, das ein anderes absorbiert. Wenn sich nichts mehr ändert, sind die übrigen Produkte alle Primimplikanten.',
    },
  ],
  formula: 'c \\land b,\\ \\lnot c \\land a \\Rightarrow b \\land a',
};

export const COST: InfoCard = {
  id: 'cost',
  title: { en: 'Cost and delay', de: 'Kosten und Laufzeit' },
  body: [
    {
      en: 'Here the cost of a circuit is its number of gate inputs; the inputs come plain and negated, so NOTs are free. A DNF has one AND per product of two literals or more, with one input per literal, and one OR with one input per product.',
      de: 'Hier sind die Kosten einer Schaltung ihre Anzahl an Gattereingängen; die Eingänge gibt es normal und negiert, NICHT ist also kostenlos. Eine DNF hat ein UND je Produkt aus zwei oder mehr Literalen, mit einem Eingang je Literal, und ein ODER mit einem Eingang je Produkt.',
    },
    {
      en: 'The delay is the number of gate levels a signal passes on its longest way: a DNF with ANDs and an OR has two. Fewer products and shorter ones lower the cost; the levels stay two.',
      de: 'Die Laufzeit ist die Anzahl der Gatterstufen, die ein Signal auf seinem längsten Weg durchläuft: Eine DNF mit UNDs und einem ODER hat zwei. Weniger und kürzere Produkte senken die Kosten; es bleiben zwei Stufen.',
    },
  ],
  formula: 'c \\land b \\lor \\lnot a:\\ 2 + 2 = 4 \\text{ gate inputs, 2 levels}',
};

export const SHANNON: InfoCard = {
  id: 'shannon',
  title: { en: 'Shannon expansion', de: 'Shannon-Entwicklung' },
  body: [
    {
      en: 'Any function can be split at an input $x$: $f = \\lnot x \\land f_{x=0} \\lor x \\land f_{x=1}$. The cofactors $f_{x=0}$ and $f_{x=1}$ are $f$ with $x$ set to 0 and to 1: functions of the other inputs only.',
      de: 'Jede Funktion lässt sich an einem Eingang $x$ aufteilen: $f = \\lnot x \\land f_{x=0} \\lor x \\land f_{x=1}$. Die Kofaktoren $f_{x=0}$ und $f_{x=1}$ sind $f$ mit $x$ auf 0 und auf 1 gesetzt: Funktionen nur der anderen Eingänge.',
    },
    {
      en: 'In the truth table, $f_{x=0}$ is read from the rows where $x = 0$, in their order; $f_{x=1}$ from the rows where $x = 1$. A 2:1 multiplexer with $x$ as its select input builds exactly this.',
      de: 'In der Wahrheitstabelle liest man $f_{x=0}$ aus den Zeilen mit $x = 0$ ab, in ihrer Reihenfolge; $f_{x=1}$ aus den Zeilen mit $x = 1$. Ein 2:1-Multiplexer mit $x$ als Auswahleingang baut genau das.',
    },
  ],
  formula: 'f = \\lnot c \\land f_{c=0}(b, a) \\lor c \\land f_{c=1}(b, a)',
};

/** Every card, in the order the Formelsammlung lists them within a chapter. */
export const CARDS: InfoCard[] = [
  TRUTH_TABLE,
  KV_MAP,
  GATES,
  BASES,
  OPERATORS,
  MORE_OPERATORS,
  PRECEDENCE,
  PLACE_VALUES,
  DIVISION,
  GROUPING,
  BINARY_ADDITION,
  BINARY_SUBTRACTION,
  SIGNED,
  OVERFLOW,
  GRAY,
  BCD,
  ROW_INDEX,
  LAWS,
  DE_MORGAN,
  NAND_NOR,
  NORMAL_FORMS,
  MINTERMS,
  MAXTERMS,
  KV_BLOCKS,
  DONT_CARES,
  IMPLICANTS,
  QMC,
  COVER,
  TISON,
  COST,
  SHANNON,
];
