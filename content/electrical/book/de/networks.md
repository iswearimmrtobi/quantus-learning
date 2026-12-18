# Netzwerke

## Ersatzwiderstand {#equivalent}

```note card
Ein Netzwerk aus Widerständen wirkt auf seine Versorgung wie ein einziger Widerstand: sein Ersatzwiderstand. Man findet ihn Schritt für Schritt, je zwei auf einmal zusammengefasst.

Zwei Widerstände liegen in Reihe, wenn derselbe Strom durch beide fließt und dazwischen nichts abzweigt; parallel, wenn beide zwischen denselben zwei Knoten hängen.

Rückwärts durch die Schritte erhält man jeden Strom und jede Spannung: Ein in Reihe zusammengefasster Widerstand teilt seinen Strom, ein parallel zusammengefasster seine Spannung.
```

{{formula}}

{{figure}}

```example
$100\,\Omega$ in Reihe mit $220\,\Omega \parallel 470\,\Omega$: $\frac{220 \cdot 470}{690}\,\Omega \approx 150\,\Omega$, also $R_{\mathrm{ges}} \approx 250\,\Omega$.
```

## Knotenregel {#junction}

```note card
An jedem Knoten ist die Summe der zufließenden Ströme gleich der Summe der abfließenden: Ladung geht nicht verloren und staut sich nicht. Zählt man zufließende $+$ und abfließende $-$, ist die Summe null.

Bei $k$ Knoten sind $k - 1$ Regeln unabhängig: Die letzte folgt aus den anderen.
```

{{formula}}

{{figure}}

Zusammen ergeben $k - 1$ Knotenregeln und $z - k + 1$ Maschenregeln genau $z$ Gleichungen für die $z$ Zweigströme eines Netzes.

```example
In einen Knoten fließen $I_1 = 2\,\mathrm{A}$ und $I_2 = 0{,}5\,\mathrm{A}$; aus ihm fließt $I_3 = 2{,}5\,\mathrm{A}$.
```

## Stern-Dreieck-Umwandlung {#star-delta}

```note card
Drei Widerstände lassen sich auf zwei Arten zwischen drei Knoten schalten: als Dreieck (Δ), je einer zwischen zwei Knoten, oder als Stern (Y), je einer von jedem Knoten zu einem gemeinsamen Mittelpunkt.

Für das übrige Netzwerk sind Dreieck und Stern gleich, wenn sie zwischen je zwei Knoten denselben Widerstand zeigen. Dann kann eins das andere ersetzen, und ein Netzwerk, in dem nichts in Reihe oder parallel liegt, etwa eine Brücke mit einem Widerstand quer in der Mitte, lässt sich zusammenfassen.

Dreieck in Stern: Ein Sternwiderstand ist das Produkt der beiden Dreieckswiderstände an seinem Knoten, geteilt durch die Summe aller drei. Stern in Dreieck: Ein Dreieckswiderstand ist die Summe der beiden Sternwiderstände an seinen Enden plus ihr Produkt geteilt durch den dritten.

Widerstände außerhalb des umgewandelten Dreiecks behalten Strom und Spannung; für die im Dreieck geht man ins echte Netzwerk zurück.
```

{{formula}}

{{figure}}

Drei gleiche Widerstände: Ein Dreieck aus $R$ ist ein Stern aus $\frac{R}{3}$, und ein Stern aus $R$ ein Dreieck aus $3R$.

```example
Ein Dreieck aus $R_{\mathrm{ab}} = 100\,\Omega$, $R_{\mathrm{bc}} = 200\,\Omega$, $R_{\mathrm{ca}} = 300\,\Omega$: $R_{\mathrm{a}} = \frac{100 \cdot 300}{600}\,\Omega = 50\,\Omega$.
```

## Ersatzspannungsquelle (Thévenin) {#thevenin}

```note card
Jedes Netz aus Quellen und Widerständen wirkt, von zwei Klemmen A und B aus gesehen, wie eine Spannungsquelle $U_0$ mit einem Widerstand $R_i$ in Reihe. Durch jede Last an A und B fließt bei beiden derselbe Strom.

$U_0$ ist die Spannung zwischen A und B, wenn nichts angeschlossen ist (Leerlauf). $R_i$ ist der Widerstand zwischen A und B, wenn jede Quelle null gesetzt ist: Eine Spannungsquelle wird zum Draht, eine Stromquelle zur Lücke.
```

{{formula}}

{{symbols}}

$R_i$ folgt auch aus Leerlaufspannung und Kurzschlussstrom, gemessen oder berechnet: $R_i = \frac{U_0}{I_k}$.

```example
$U_0 = 6\,\mathrm{V}$, $R_i = 200\,\Omega$ und eine Last von $100\,\Omega$: $I_L = \frac{6\,\mathrm{V}}{300\,\Omega} = 20\,\mathrm{mA}$.
```

## Ersatzstromquelle (Norton) {#norton}

```note card
Dasselbe Netz wirkt ebenso wie eine Stromquelle $I_k$ mit $R_i$ parallel dazu. $I_k$ ist der Strom durch einen Draht zwischen A und B (Kurzschluss); $R_i$ ist derselbe wie bei Thévenin.
```

{{formula}}

{{symbols}}

```example
$I_k = 30\,\mathrm{mA}$, $R_i = 200\,\Omega$, $R_L = 100\,\Omega$: $I_L = 30\,\mathrm{mA} \cdot \frac{200}{300} = 20\,\mathrm{mA}$, wie aus der Ersatzspannungsquelle mit $U_0 = 6\,\mathrm{V}$.
```

## Überlagerung {#superposition}

```note card
In einem Netz aus Widerständen ist, was mehrere Quellen zusammen bewirken, die Summe dessen, was jede allein bewirkt. Behalte eine Quelle, setze die anderen null (eine Spannungsquelle wird zum Draht), rechne ihren Anteil aus; dann addiere die Anteile.
```

{{formula}}
