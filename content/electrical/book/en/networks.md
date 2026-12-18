# Networks

## Equivalent resistance {#equivalent}

```note card
A network of resistors looks to its supply like one resistor: its equivalent resistance. It is found step by step, merging two at a time.

Two resistors are in series when the same current flows through both and nothing branches off between them; in parallel when both hang between the same two nodes.

Going back through the steps gives every current and voltage: a merged resistance in series shares its current, one in parallel its voltage.
```

{{formula}}

{{figure}}

```example
$100\,\Omega$ in series with $220\,\Omega \parallel 470\,\Omega$: $\frac{220 \cdot 470}{690}\,\Omega \approx 150\,\Omega$, so $R_{\mathrm{ges}} \approx 250\,\Omega$.
```

## Junction rule {#junction}

```note card
At every junction, the currents flowing in add up to the currents flowing out: no charge is lost or piles up. Counting the ones flowing in $+$ and the ones flowing out $-$, the sum is zero.

With $k$ junctions, $k - 1$ rules are independent: the last follows from the others.
```

{{formula}}

{{figure}}

Together, $k - 1$ junction rules and $z - k + 1$ loop rules give exactly $z$ equations for the $z$ branch currents of a network.

```example
Into a junction flow $I_1 = 2\,\mathrm{A}$ and $I_2 = 0.5\,\mathrm{A}$; out of it flows $I_3 = 2.5\,\mathrm{A}$.
```

## Star–delta conversion {#star-delta}

```note card
Three resistors can be joined in two ways between three nodes: as a delta (Δ), one between each pair of nodes, or as a star (Y), one from each node to a common centre.

For the rest of the network a delta and a star are the same when they show the same resistance between every pair of nodes. So one can replace the other, and a network where nothing is in series or parallel, such as a bridge with a resistor across its middle, opens up.

Delta to star: a star resistor is the product of the two delta resistors at its node over the sum of all three. Star to delta: a delta resistor is the sum of the two star resistors at its ends plus their product over the third.

Resistors outside the converted delta keep their currents and voltages; for the ones inside, go back to the real network.
```

{{formula}}

{{figure}}

Three equal resistors: a delta of $R$ is a star of $\frac{R}{3}$, and a star of $R$ a delta of $3R$.

```example
A delta of $R_{\mathrm{ab}} = 100\,\Omega$, $R_{\mathrm{bc}} = 200\,\Omega$, $R_{\mathrm{ca}} = 300\,\Omega$: $R_{\mathrm{a}} = \frac{100 \cdot 300}{600}\,\Omega = 50\,\Omega$.
```

## Equivalent voltage source (Thévenin) {#thevenin}

```note card
Any network of sources and resistors, seen from two terminals A and B, acts like one voltage source $U_0$ with one resistance $R_i$ in series. Any load on A and B draws the same current from both.

$U_0$ is the voltage between A and B with nothing on them (open circuit). $R_i$ is the resistance between A and B with every source set to zero: a voltage source becomes a wire, a current source a gap.
```

{{formula}}

{{symbols}}

$R_i$ also follows from the open-circuit voltage and the short-circuit current, measured or worked out: $R_i = \frac{U_0}{I_k}$.

```example
$U_0 = 6\,\mathrm{V}$, $R_i = 200\,\Omega$ and a load of $100\,\Omega$: $I_L = \frac{6\,\mathrm{V}}{300\,\Omega} = 20\,\mathrm{mA}$.
```

## Equivalent current source (Norton) {#norton}

```note card
The same network acts just as well like a current source $I_k$ with $R_i$ in parallel. $I_k$ is the current through a wire joining A and B (short circuit); $R_i$ is the same as for Thévenin.
```

{{formula}}

{{symbols}}

```example
$I_k = 30\,\mathrm{mA}$, $R_i = 200\,\Omega$, $R_L = 100\,\Omega$: $I_L = 30\,\mathrm{mA} \cdot \frac{200}{300} = 20\,\mathrm{mA}$, as from the Thévenin source with $U_0 = 6\,\mathrm{V}$.
```

## Superposition {#superposition}

```note card
In a network of resistors, what several sources do together is the sum of what each does alone. Keep one source, set the others to zero (a voltage source a wire), work out its share; then add the shares.
```

{{formula}}
