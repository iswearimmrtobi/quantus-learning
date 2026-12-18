# Basics

## Voltage, current, resistance {#quantities}

```note card
The voltage $U$, in volts (V), is what drives charge through a circuit: the source provides it, and it drops across the parts.

The current $I$, in amperes (A), is how much charge flows through a part each second. In a loop without branches it is the same everywhere.

The resistance $R$, in ohms (Ω), is how strongly a part holds the current back. It belongs to the part: it stays when the voltage changes.
```

{{formula}}

{{symbols}}

Behind the current is charge: $I = \frac{Q}{t}$, the charge $Q$ in coulombs that passes a point in the time $t$. One ampere is one coulomb each second.

## Units and prefixes {#units}

```note card
A prefix in front of a unit multiplies it by a power of ten: kilo (k) a thousand, mega (M) a million, milli (m) a thousandth, micro (µ) a millionth.

To convert, move the decimal point three places per step: $0.25\,\mathrm{A} = 250\,\mathrm{mA}$, $4700\,\Omega = 4.7\,\mathrm{k\Omega}$.

Energy is often given in watt-hours: a power of one watt for one hour. $1\,\mathrm{kWh} = 1000\,\mathrm{Wh}$, and $1\,\mathrm{Wh} = 3600\,\mathrm{J}$.
```

{{formula}}

```example
$3.3\,\mathrm{k\Omega} \cdot 2\,\mathrm{mA} = 3300\,\Omega \cdot 0.002\,\mathrm{A} = 6.6\,\mathrm{V}$: kilo and milli cancel out.
```

## The circuit {#circuit}

```note card
Current flows only round a closed loop: from the source through the load and back to the source. Where the loop is open, no current flows anywhere in it.

An ideal wire holds nothing back: both its ends are at the same potential, so no voltage lies across it. All points joined by wire are one node, at one potential.

A voltage is the difference of potential between two points: measured across a part, with the voltmeter beside it. A current flows through a part: measured with the ammeter in the loop, in its path.

Open circuit: no current, and the whole voltage of the source lies across the gap. Short circuit: a wire across a part, which then gets no voltage; the current is held back only by what is left.
```

{{formula}}

## Ohm's law {#ohm}

```note card
The voltage across a resistor is its resistance times the current through it. Any two of the three give the third.
```

{{formula}}

{{symbols}}

A resistor is called ohmic when $R$ stays the same whatever the voltage: then $I$ grows in proportion to $U$, and the graph of $I$ over $U$ is a straight line through the origin. A lamp or an LED is not ohmic.

Mind the prefixes: volts over kiloohms give milliamperes, milliamperes times kiloohms give volts.

```example
A $4.7\,\mathrm{k\Omega}$ resistor on $12\,\mathrm{V}$: $I = \frac{12\,\mathrm{V}}{4.7\,\mathrm{k\Omega}} \approx 2.55\,\mathrm{mA}$.
```

## Power and energy {#power}

```note card
Electric power is voltage times current, in watts (W). With Ohm’s law it can also be worked out from the resistance.

The energy a device uses is its power times the time it runs: watts times hours give watt-hours.
```

{{formula}}

{{symbols}}

Which form to use depends on what is given: with the current through a resistor $R \cdot I^2$, with the voltage across it $\frac{U^2}{R}$. Twice the voltage on a resistor drives twice the current, so the power grows four times.

```example
A rating plate gives the power at the rated voltage: a $2\,\mathrm{kW}$ kettle on $230\,\mathrm{V}$ draws $I = \frac{P}{U} = \frac{2000\,\mathrm{W}}{230\,\mathrm{V}} \approx 8.7\,\mathrm{A}$.
```

## Energy and the kilowatt-hour {#energy}

```note card
A device that draws the power $P$ for the time $t$ uses the energy $W = P \cdot t$. Watts times hours give watt-hours.

Electricity is counted in kilowatt-hours: $1\,\mathrm{kWh}$ is one kilowatt for one hour, or $3.6\,\mathrm{MJ}$.

A small power over a long time adds up: $5\,\mathrm{W}$ of standby all year is about $44\,\mathrm{kWh}$.
```

{{formula}}

{{symbols}}

```example
A $2\,\mathrm{kW}$ heater for $3\,\mathrm{h}$: $W = 2\,\mathrm{kW} \cdot 3\,\mathrm{h} = 6\,\mathrm{kWh}$.
```

## What electricity costs {#cost}

```note card
The supplier charges for every kilowatt-hour: the cost is the energy in kWh times the price of one kWh.

Fed into the grid, a kilowatt-hour earns much less than it costs to buy: using one’s own solar power saves more than selling it.
```

{{formula}}

## Series connection {#series}

```note card
In series the parts lie one after another, with no branch between them: the same current flows through every part.

The voltages across the parts add up to the supply voltage, and the resistances add up to the total resistance. The largest share of the voltage drops across the largest resistance.

A fixed voltage $U_F$ drops across an LED whatever the current; the rest, $U - U_F$, drops across its series resistor, which sets the current.

If one part breaks, the loop is open: no current flows anywhere.
```

{{formula}}

{{symbols}}

{{figure}}

Each part gets the share of the voltage that it has of the resistance: $\frac{U_1}{U} = \frac{R_1}{R_{\mathrm{ges}}}$. That is the voltage divider.

```example
$R_1 = 100\,\Omega$ and $R_2 = 200\,\Omega$ on $12\,\mathrm{V}$: $R_{\mathrm{ges}} = 300\,\Omega$, $I = 40\,\mathrm{mA}$, $U_1 = 4\,\mathrm{V}$, $U_2 = 8\,\mathrm{V}$.
```

## Line resistance {#line}

```note card
A wire is a resistance too: the longer it is, the larger; the thicker, the smaller. How well the metal conducts is its specific resistance $\rho$.

Copper has $\rho = 0.0172\,\Omega\,\mathrm{mm^2}/\mathrm{m}$, aluminium $0.0282\,\Omega\,\mathrm{mm^2}/\mathrm{m}$ (at 20 °C).

The current goes out through one core and back through the other: a cable of length $l$ is $2l$ of wire, in series with the load. What drops across the cores is missing at the load: the voltage drop.
```

{{formula}}

{{symbols}}

```example
$20\,\mathrm{m}$ of copper cable with $1.5\,\mathrm{mm^2}$ carrying $10\,\mathrm{A}$: a core has $R = \frac{0.0172 \cdot 20}{1.5}\,\Omega \approx 0.229\,\Omega$, so $\Delta U = 2 \cdot 0.229\,\Omega \cdot 10\,\mathrm{A} \approx 4.6\,\mathrm{V}$.
```

## Temperature coefficient {#temperature}

```note card
A metal conducts worse when it is warm: its resistance grows by the share $\alpha$ for every kelvin above 20 °C. Copper and aluminium have $\alpha = 0.0039\,\mathrm{K}^{-1}$: 40 K warmer, almost 16 % more.
```

{{formula}}

## Parallel connection {#parallel}

```note card
In parallel every branch lies between the same two junctions: each part has the same voltage across it, the supply voltage.

The currents of the branches add up to the current from the supply, and so do their powers. Each branch draws its own current, as if the others were not there.

Every branch added lowers the total resistance and raises the total current: that is what a fuse watches. If one branch breaks, the others carry on.
```

{{formula}}

{{symbols}}

{{figure}}

For two resistors the total is their product over their sum: $R_{\mathrm{ges}} = \frac{R_1 R_2}{R_1 + R_2}$. It is always smaller than the smallest branch; $n$ equal resistors $R$ give $\frac{R}{n}$.

```example
$100\,\Omega$ and $200\,\Omega$ on $12\,\mathrm{V}$: $I_1 = 120\,\mathrm{mA}$, $I_2 = 60\,\mathrm{mA}$, $I = 180\,\mathrm{mA}$, and $R_{\mathrm{ges}} = \frac{12\,\mathrm{V}}{180\,\mathrm{mA}} \approx 66.7\,\Omega$.
```
