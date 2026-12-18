# In der Praxis

## Sicherung und Leitungsschutzschalter {#fuse}

```note card
Ein Leitungsschutzschalter sitzt dort, wo der Stromkreis den Verteiler verlässt, und überwacht den Strom hindurch, die Summe der Ströme aller Geräte. Er schützt die Leitung: Eine Leitung, die mehr Strom führt, als sie verträgt, wird heiß, ihre Isolierung kann schmelzen und einen Brand auslösen.

Darum muss der Schalter den Strom der Geräte halten und auslösen, bevor die Leitung überlastet ist: $I_B \le I_n \le I_Z$. Eine leichte Überlast löst ihn nach einer Weile aus, ein Kurzschluss, ein Vielfaches seines Nennstroms, sofort.

Welchen Strom eine Kupferleitung in der Wand führen darf, vereinfacht: $1{,}5\,\mathrm{mm^2}$ 16 A, $2{,}5\,\mathrm{mm^2}$ 20 A, $4\,\mathrm{mm^2}$ 25 A. Elektroinstallationen sind Arbeit für eine Elektrofachkraft.
```

{{formula}}

## Fehlerstromschutzschalter (FI, RCD) {#rcd}

```note card
Ein FI-Schalter vergleicht den Strom, der auf dem Außenleiter hinfließt, mit dem, der auf dem Neutralleiter zurückkommt. Normalerweise sind beide gleich. Nimmt ein Teil des Stroms einen anderen Weg, über ein fehlerhaftes Gehäuse und einen Menschen zur Erde, löst ihn der Unterschied in Bruchteilen einer Sekunde aus.

Schon ein Strom von einigen zehn Milliampere durch den Körper kann lebensgefährlich sein; darum lösen FI-Schalter für Steckdosen bei 30 mA aus. Ein Leitungsschutzschalter bemerkt einen so kleinen Strom gar nicht. Fasse ein Gerät, das defekt sein kann, nie an: Zieh den Stecker oder schalte den Stromkreis ab, und lass es prüfen.
```

{{formula}}

## Spannungsteiler {#divider}

```note card
Zwei Widerstände in Reihe teilen sich die Versorgungsspannung im Verhältnis ihrer Widerstände. Der Ausgang ist die Spannung am unteren.

Ein Sensor, dessen Widerstand sich ändert (ein NTC mit der Wärme, ein LDR mit dem Licht), wird so zu einer Spannung, die ein Mikrocontroller lesen kann.
```

{{formula}}

{{symbols}}

{{figure}}

Der Ausgang hängt nur vom Verhältnis von $R_1$ und $R_2$ ab, nicht von ihrer Größe: $1\,\mathrm{k\Omega}$ und $3\,\mathrm{k\Omega}$ teilen wie $10\,\mathrm{k\Omega}$ und $30\,\mathrm{k\Omega}$. Größere Widerstände ziehen weniger Strom, geben unter Last aber stärker nach.

```example
$U = 12\,\mathrm{V}$, $R_1 = 4{,}7\,\mathrm{k\Omega}$, $R_2 = 2{,}2\,\mathrm{k\Omega}$: $U_2 = 12\,\mathrm{V} \cdot \frac{2{,}2}{6{,}9} \approx 3{,}83\,\mathrm{V}$.
```

## Belasteter Teiler und Stromteiler {#loaded-divider}

```note card
Eine Last $R_L$ am Ausgang liegt parallel zu $R_2$: Zusammen sind sie kleiner als $R_2$, also sinkt die Ausgangsspannung. Je größer $R_L$ gegenüber $R_2$, desto weniger sinkt sie.

Der Strom aus $R_1$ teilt sich auf $R_2$ und $R_L$ im umgekehrten Verhältnis ihrer Widerstände auf: Durch den kleineren fließt mehr. Das ist der Stromteiler.
```

{{formula}}

{{symbols}}

{{figure}}

Eine Last von mindestens dem Zehnfachen von $R_2$ senkt den Ausgang um weniger als ein Zehntel.

```example
$U = 10\,\mathrm{V}$, $R_1 = R_2 = 1\,\mathrm{k\Omega}$, $R_L = 10\,\mathrm{k\Omega}$: $R_2 \parallel R_L \approx 909\,\Omega$, also $U_2 \approx 4{,}76\,\mathrm{V}$ statt $5\,\mathrm{V}$.
```

## Wheatstone-Brücke {#bridge}

```note card
Eine Brücke sind zwei Spannungsteiler an derselben Versorgung. Zwischen ihren Mittelpunkten liegt die Brückenspannung $U_D$: der Unterschied der beiden unteren Spannungen.

Sie ist null, die Brücke abgeglichen, wenn beide Teiler gleich teilen: $\frac{R_1}{R_3} = \frac{R_2}{R_4}$. Das gilt bei jeder Versorgung; deshalb vergleicht die Brücke Widerstände genau und zeigt kleine Änderungen eines Sensors.
```

{{formula}}

{{symbols}}

{{figure}}

```example
$R_1 = R_2 = R_3 = 1\,\mathrm{k\Omega}$, $R_4 = 1{,}2\,\mathrm{k\Omega}$ an $10\,\mathrm{V}$: $U_D = 10\,\mathrm{V} \cdot \left(\frac{1}{2} - \frac{1{,}2}{2{,}2}\right) \approx -0{,}45\,\mathrm{V}$.
```

## Reale Spannungsquelle {#real-source}

```note card
Eine Batterie wird als ideale Quellenspannung $U_q$ mit einem Innenwiderstand $R_i$ in Reihe beschrieben. Ohne Last fließt kein Strom, und an den Klemmen liegt $U_q$ selbst.

Mit Last fließt der Strom $I$ auch durch $R_i$: Die Spannung $R_i \cdot I$ fällt in der Batterie ab und fehlt an den Klemmen. Je mehr Strom, desto kleiner die Klemmenspannung $U_{\mathrm{Kl}}$.
```

{{formula}}

{{symbols}}

{{figure}}

```example
Eine Batterie mit $12\,\mathrm{V}$ und $R_i = 50\,\mathrm{m\Omega}$ an $2\,\Omega$: $I = \frac{12\,\mathrm{V}}{2{,}05\,\Omega} \approx 5{,}85\,\mathrm{A}$, und $U_{\mathrm{Kl}} \approx 11{,}71\,\mathrm{V}$.
```

## Leerlauf und Kurzschluss {#open-short}

```note card
Leerlauf: Nichts ist angeschlossen, es fließt kein Strom, an $R_i$ fällt nichts ab. Ein Voltmeter an den Klemmen zeigt die Leerlaufspannung $U_0 = U_q$.

Kurzschluss: Die Klemmen sind verbunden, $R_L = 0$. Die ganze $U_q$ liegt an $R_i$, und der Kurzschlussstrom $I_k$ fließt: der größte Strom, den die Batterie liefern kann, und gefährlich für sie.

Zwei Messungen ergeben den Innenwiderstand: aus Leerlaufspannung und Kurzschlussstrom, oder aus der Spannung ohne und mit Last.
```

{{formula}}

{{symbols}}

```example
Ohne Last $12{,}6\,\mathrm{V}$, mit $5\,\mathrm{A}$ noch $12{,}1\,\mathrm{V}$: $R_i = \frac{0{,}5\,\mathrm{V}}{5\,\mathrm{A}} = 100\,\mathrm{m\Omega}$, und $I_k = \frac{12{,}6\,\mathrm{V}}{100\,\mathrm{m\Omega}} = 126\,\mathrm{A}$.
```

## Leistung und Wirkungsgrad {#efficiency}

```note card
Die Batterie setzt $P_q = U_q \cdot I$ um; die Last nimmt $P_L = U_{\mathrm{Kl}} \cdot I = R_L \cdot I^2$ auf. Der Rest erwärmt die Batterie. Der Wirkungsgrad ist der Anteil, der bei der Last ankommt.

Die Last nimmt die größte Leistung auf, wenn $R_L = R_i$ (Leistungsanpassung). Dann kommt nur die Hälfte bei ihr an: $\eta = 50\,%$. Batterien betreibt man weit davon entfernt, mit $R_L \gg R_i$.
```

{{formula}}

## Maschenregel {#loop}

```note card
In jeder geschlossenen Masche ist die Summe der Spannungen null. Beim Umlauf in Richtung der Masche zählt eine Spannung positiv, wenn ihr Pfeil mitläuft, negativ, wenn er entgegen zeigt.

Eine Schaltung mit $z$ Zweigen und $k$ Knoten braucht $z - k + 1$ unabhängige Maschen; die Fenster der Zeichnung sind solche Maschen.
```

{{formula}}

{{figure}}

Die Regel gilt, weil eine Spannung eine Potenzialdifferenz ist: Wer einen Umlauf zurück zum Anfang geht, hat jeden Anstieg durch Abfälle wieder ausgeglichen.

```example
Eine Quelle mit $12\,\mathrm{V}$, ihr Pfeil gegen den Umlaufsinn, und $U_1 = 4\,\mathrm{V}$ und $U_2 = 8\,\mathrm{V}$ mit ihm: $-12\,\mathrm{V} + 4\,\mathrm{V} + 8\,\mathrm{V} = 0$.
```

## Zählpfeilsysteme {#arrows}

```note card
Ein Pfeil sagt, in welche Richtung ein Strom oder eine Spannung gezählt wird. Er darf in jede Richtung zeigen: Ist die wirkliche Richtung die andere, kommt der Wert negativ heraus.

Verbraucherzählpfeilsystem: Am Verbraucher zeigt der Spannungspfeil mit dem Strompfeil, an der Quelle gegen ihn; dann ist $P = U \cdot I$ positiv für das, was ein Verbraucher aufnimmt. Das Erzeugerzählpfeilsystem kehrt es um.

Eine Quelle gibt Leistung ab, wenn der Strom sie am Pluspol verlässt, und wird geladen, wenn er dort eintritt.
```

{{formula}}
