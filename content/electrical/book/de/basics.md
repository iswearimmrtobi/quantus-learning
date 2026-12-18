# Grundlagen

## Spannung, Strom, Widerstand {#quantities}

```note card
Die Spannung $U$, in Volt (V), treibt die Ladung durch den Stromkreis: Die Quelle liefert sie, an den Bauteilen fällt sie ab.

Der Strom $I$, in Ampere (A), ist, wie viel Ladung pro Sekunde durch ein Bauteil fließt. In einem Kreis ohne Abzweig ist er überall gleich.

Der Widerstand $R$, in Ohm (Ω), ist, wie stark ein Bauteil den Strom hemmt. Er gehört zum Bauteil: Er bleibt, wenn sich die Spannung ändert.
```

{{formula}}

{{symbols}}

Hinter dem Strom steht die Ladung: $I = \frac{Q}{t}$, die Ladung $Q$ in Coulomb, die in der Zeit $t$ an einer Stelle vorbeifließt. Ein Ampere ist ein Coulomb pro Sekunde.

## Einheiten und Vorsätze {#units}

```note card
Ein Vorsatz vor einer Einheit vervielfacht sie mit einer Zehnerpotenz: Kilo (k) mit tausend, Mega (M) mit einer Million, Milli (m) mit einem Tausendstel, Mikro (µ) mit einem Millionstel.

Zum Umrechnen verschiebt man das Komma um drei Stellen je Stufe: $0{,}25\,\mathrm{A} = 250\,\mathrm{mA}$, $4700\,\Omega = 4{,}7\,\mathrm{k\Omega}$.

Energie gibt man oft in Wattstunden an: ein Watt eine Stunde lang. $1\,\mathrm{kWh} = 1000\,\mathrm{Wh}$, und $1\,\mathrm{Wh} = 3600\,\mathrm{J}$.
```

{{formula}}

```example
$3{,}3\,\mathrm{k\Omega} \cdot 2\,\mathrm{mA} = 3300\,\Omega \cdot 0{,}002\,\mathrm{A} = 6{,}6\,\mathrm{V}$: Kilo und Milli heben sich auf.
```

## Der Stromkreis {#circuit}

```note card
Strom fließt nur in einem geschlossenen Kreis: von der Quelle durch die Last und zurück zur Quelle. Ist der Kreis irgendwo offen, fließt nirgends in ihm Strom.

Ein idealer Draht hemmt nichts: Seine beiden Enden haben dasselbe Potenzial, an ihm liegt also keine Spannung. Alle Punkte, die ein Draht verbindet, sind ein Knoten mit einem Potenzial.

Eine Spannung ist der Potenzialunterschied zwischen zwei Punkten: gemessen an einem Bauteil, mit dem Spannungsmesser daneben. Ein Strom fließt durch ein Bauteil: gemessen mit dem Strommesser im Kreis, in seinem Weg.

Leerlauf (offener Kreis): kein Strom, und die ganze Spannung der Quelle liegt an der Unterbrechung. Kurzschluss: ein Draht über einem Bauteil, an dem dann keine Spannung mehr liegt; den Strom begrenzt nur noch, was übrig bleibt.
```

{{formula}}

## Ohmsches Gesetz {#ohm}

```note card
Die Spannung an einem Widerstand ist sein Widerstand mal der Strom durch ihn. Aus zwei der drei Größen folgt die dritte.
```

{{formula}}

{{symbols}}

Ohmsch heißt ein Widerstand, wenn $R$ bei jeder Spannung gleich bleibt: Dann wächst $I$ im selben Verhältnis wie $U$, und die Kennlinie $I$ über $U$ ist eine Gerade durch den Ursprung. Eine Glühlampe oder eine LED ist nicht ohmsch.

Auf die Vorsätze achten: Volt durch Kiloohm ergibt Milliampere, Milliampere mal Kiloohm ergibt Volt.

```example
Ein Widerstand von $4{,}7\,\mathrm{k\Omega}$ an $12\,\mathrm{V}$: $I = \frac{12\,\mathrm{V}}{4{,}7\,\mathrm{k\Omega}} \approx 2{,}55\,\mathrm{mA}$.
```

## Leistung und Energie {#power}

```note card
Elektrische Leistung ist Spannung mal Strom, in Watt (W). Mit dem ohmschen Gesetz lässt sie sich auch aus dem Widerstand berechnen.

Die Energie, die ein Gerät aufnimmt, ist seine Leistung mal die Zeit, die es läuft: Watt mal Stunden ergibt Wattstunden.
```

{{formula}}

{{symbols}}

Welche Form man nimmt, hängt davon ab, was gegeben ist: mit dem Strom durch einen Widerstand $R \cdot I^2$, mit der Spannung an ihm $\frac{U^2}{R}$. Doppelte Spannung an einem Widerstand treibt doppelten Strom, also wird die Leistung viermal so groß.

```example
Ein Typenschild nennt die Leistung bei Nennspannung: Ein Wasserkocher mit $2\,\mathrm{kW}$ an $230\,\mathrm{V}$ zieht $I = \frac{P}{U} = \frac{2000\,\mathrm{W}}{230\,\mathrm{V}} \approx 8{,}7\,\mathrm{A}$.
```

## Energie und die Kilowattstunde {#energy}

```note card
Ein Gerät, das die Leistung $P$ während der Zeit $t$ aufnimmt, nimmt die Energie $W = P \cdot t$ auf. Watt mal Stunden ergibt Wattstunden.

Strom wird in Kilowattstunden gezählt: $1\,\mathrm{kWh}$ ist ein Kilowatt eine Stunde lang, oder $3{,}6\,\mathrm{MJ}$.

Eine kleine Leistung über lange Zeit summiert sich: $5\,\mathrm{W}$ Standby das ganze Jahr sind etwa $44\,\mathrm{kWh}$.
```

{{formula}}

{{symbols}}

```example
Ein Heizlüfter mit $2\,\mathrm{kW}$ für $3\,\mathrm{h}$: $W = 2\,\mathrm{kW} \cdot 3\,\mathrm{h} = 6\,\mathrm{kWh}$.
```

## Was Strom kostet {#cost}

```note card
Der Versorger berechnet jede Kilowattstunde: Die Kosten sind die Energie in kWh mal der Preis einer kWh.

Ins Netz eingespeist bringt eine Kilowattstunde viel weniger, als sie im Einkauf kostet: Den eigenen Solarstrom selbst zu nutzen spart mehr, als ihn zu verkaufen.
```

{{formula}}

## Reihenschaltung {#series}

```note card
In Reihe liegen die Bauteile hintereinander, ohne Abzweig dazwischen: Durch jedes Bauteil fließt derselbe Strom.

Die Spannungen an den Bauteilen ergeben zusammen die Versorgungsspannung, und die Widerstände addieren sich zum Gesamtwiderstand. Am größten Widerstand fällt der größte Teil der Spannung ab.

An einer LED fällt eine feste Spannung $U_F$ ab, egal bei welchem Strom; an ihrem Vorwiderstand fällt der Rest ab, $U - U_F$, und er legt den Strom fest.

Fällt ein Bauteil aus und unterbricht, ist der Kreis offen: Es fließt nirgends mehr Strom.
```

{{formula}}

{{symbols}}

{{figure}}

Jedes Bauteil bekommt den Anteil an der Spannung, den es am Widerstand hat: $\frac{U_1}{U} = \frac{R_1}{R_{\mathrm{ges}}}$. Das ist der Spannungsteiler.

```example
$R_1 = 100\,\Omega$ und $R_2 = 200\,\Omega$ an $12\,\mathrm{V}$: $R_{\mathrm{ges}} = 300\,\Omega$, $I = 40\,\mathrm{mA}$, $U_1 = 4\,\mathrm{V}$, $U_2 = 8\,\mathrm{V}$.
```

## Leitungswiderstand {#line}

```note card
Auch ein Draht ist ein Widerstand: je länger, desto größer; je dicker, desto kleiner. Wie gut das Metall leitet, sagt sein spezifischer Widerstand $\rho$.

Kupfer hat $\rho = 0{,}0172\,\Omega\,\mathrm{mm^2}/\mathrm{m}$, Aluminium $0{,}0282\,\Omega\,\mathrm{mm^2}/\mathrm{m}$ (bei 20 °C).

Der Strom fließt durch eine Ader hin und durch die andere zurück: Ein Kabel der Länge $l$ ist $2l$ Draht, in Reihe mit der Last. Was an den Adern abfällt, fehlt an der Last: der Spannungsabfall.
```

{{formula}}

{{symbols}}

```example
$20\,\mathrm{m}$ Kupferleitung mit $1{,}5\,\mathrm{mm^2}$ und $10\,\mathrm{A}$: Eine Ader hat $R = \frac{0{,}0172 \cdot 20}{1{,}5}\,\Omega \approx 0{,}229\,\Omega$, also $\Delta U = 2 \cdot 0{,}229\,\Omega \cdot 10\,\mathrm{A} \approx 4{,}6\,\mathrm{V}$.
```

## Temperaturkoeffizient {#temperature}

```note card
Ein Metall leitet schlechter, wenn es warm ist: Sein Widerstand wächst je Kelvin über 20 °C um den Anteil $\alpha$. Kupfer und Aluminium haben $\alpha = 0{,}0039\,\mathrm{K}^{-1}$: 40 K wärmer, fast 16 % mehr.
```

{{formula}}

## Parallelschaltung {#parallel}

```note card
Parallel liegt jeder Zweig zwischen denselben zwei Knoten: An jedem Bauteil liegt dieselbe Spannung, die Versorgungsspannung.

Die Ströme der Zweige ergeben zusammen den Strom aus der Versorgung, und ebenso ihre Leistungen. Jeder Zweig zieht seinen eigenen Strom, als gäbe es die anderen nicht.

Jeder weitere Zweig senkt den Gesamtwiderstand und erhöht den Gesamtstrom: Den überwacht die Sicherung. Fällt ein Zweig aus, laufen die anderen weiter.
```

{{formula}}

{{symbols}}

{{figure}}

Für zwei Widerstände ist der Gesamtwiderstand Produkt durch Summe: $R_{\mathrm{ges}} = \frac{R_1 R_2}{R_1 + R_2}$. Er ist immer kleiner als der kleinste Zweig; $n$ gleiche Widerstände $R$ ergeben $\frac{R}{n}$.

```example
$100\,\Omega$ und $200\,\Omega$ an $12\,\mathrm{V}$: $I_1 = 120\,\mathrm{mA}$, $I_2 = 60\,\mathrm{mA}$, $I = 180\,\mathrm{mA}$, und $R_{\mathrm{ges}} = \frac{12\,\mathrm{V}}{180\,\mathrm{mA}} \approx 66{,}7\,\Omega$.
```
