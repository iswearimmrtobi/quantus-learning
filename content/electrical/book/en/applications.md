# In practice

## Fuse and breaker {#fuse}

```note card
A breaker sits where the circuit leaves the distribution board and watches the current through it, the sum of every device’s. It protects the cable: a cable carrying more than it is made for heats up, its insulation can melt and start a fire.

So the breaker must hold the current of the devices, and trip before the cable is overloaded: $I_B \le I_n \le I_Z$. A slight overload trips it after a while; a short circuit, many times its rating, at once.

What a copper cable in a wall may carry, simplified: $1.5\,\mathrm{mm^2}$ 16 A, $2.5\,\mathrm{mm^2}$ 20 A, $4\,\mathrm{mm^2}$ 25 A. Electrical installations are work for a qualified electrician.
```

{{formula}}

## Residual current device (RCD) {#rcd}

```note card
An RCD compares the current going out on the live core with the current coming back on the neutral. Normally both are equal. If some current takes another way, through a faulty housing and a person to earth, the difference trips it within a fraction of a second.

A current of a few tens of milliamperes through the body can already be life-threatening; that is why RCDs for sockets trip at 30 mA. A breaker does not notice such a small current at all. Never touch a device that may be faulty: unplug it, or switch the circuit off, and have it checked.
```

{{formula}}

## Voltage divider {#divider}

```note card
Two resistors in series share the supply voltage in the ratio of their resistances. The output is the voltage across the lower one.

A sensor whose resistance changes (an NTC with heat, an LDR with light) turns into a voltage a microcontroller can read this way.
```

{{formula}}

{{symbols}}

{{figure}}

The output depends only on the ratio of $R_1$ and $R_2$, not on their size: $1\,\mathrm{k\Omega}$ and $3\,\mathrm{k\Omega}$ divide like $10\,\mathrm{k\Omega}$ and $30\,\mathrm{k\Omega}$. Larger resistors draw less current, but sag more under a load.

```example
$U = 12\,\mathrm{V}$, $R_1 = 4.7\,\mathrm{k\Omega}$, $R_2 = 2.2\,\mathrm{k\Omega}$: $U_2 = 12\,\mathrm{V} \cdot \frac{2.2}{6.9} \approx 3.83\,\mathrm{V}$.
```

## Loaded divider and current divider {#loaded-divider}

```note card
A load $R_L$ across the output lies in parallel with $R_2$: together they are smaller than $R_2$, so the output sags. The larger $R_L$ against $R_2$, the less it sags.

The current from $R_1$ splits between $R_2$ and $R_L$ in the inverse ratio of their resistances: more flows through the smaller one. That is the current divider.
```

{{formula}}

{{symbols}}

{{figure}}

A load of at least ten times $R_2$ lowers the output by less than a tenth.

```example
$U = 10\,\mathrm{V}$, $R_1 = R_2 = 1\,\mathrm{k\Omega}$, $R_L = 10\,\mathrm{k\Omega}$: $R_2 \parallel R_L \approx 909\,\Omega$, so $U_2 \approx 4.76\,\mathrm{V}$ in place of $5\,\mathrm{V}$.
```

## Wheatstone bridge {#bridge}

```note card
A bridge is two voltage dividers on the same supply. Between their midpoints lies the bridge voltage $U_D$: the difference of the two lower voltages.

It is zero, the bridge balanced, when both dividers divide alike: $\frac{R_1}{R_3} = \frac{R_2}{R_4}$. That holds whatever the supply, which makes the bridge a precise way to compare resistances and to read small changes of a sensor.
```

{{formula}}

{{symbols}}

{{figure}}

```example
$R_1 = R_2 = R_3 = 1\,\mathrm{k\Omega}$, $R_4 = 1.2\,\mathrm{k\Omega}$ on $10\,\mathrm{V}$: $U_D = 10\,\mathrm{V} \cdot \left(\frac{1}{2} - \frac{1.2}{2.2}\right) \approx -0.45\,\mathrm{V}$.
```

## Real voltage source {#real-source}

```note card
A battery is modelled as an ideal source voltage $U_q$ with an inner resistance $R_i$ in series. Without a load no current flows, and the terminals show $U_q$ itself.

With a load the current $I$ also flows through $R_i$: the voltage $R_i \cdot I$ drops inside the battery and is missing at the terminals. The more current, the lower the terminal voltage $U_{\mathrm{Kl}}$.
```

{{formula}}

{{symbols}}

{{figure}}

```example
A $12\,\mathrm{V}$ battery with $R_i = 50\,\mathrm{m\Omega}$ on $2\,\Omega$: $I = \frac{12\,\mathrm{V}}{2.05\,\Omega} \approx 5.85\,\mathrm{A}$, and $U_{\mathrm{Kl}} \approx 11.71\,\mathrm{V}$.
```

## Open circuit and short circuit {#open-short}

```note card
Open circuit: nothing is connected, no current flows, nothing drops across $R_i$. A voltmeter at the terminals shows the open-circuit voltage $U_0 = U_q$.

Short circuit: the terminals are joined, $R_L = 0$. All of $U_q$ is across $R_i$, and the short-circuit current $I_k$ flows: the largest current the battery can deliver, and dangerous for it.

Two measurements give the inner resistance: from the open-circuit voltage and the short-circuit current, or from the voltage without and with a load.
```

{{formula}}

{{symbols}}

```example
Without a load $12.6\,\mathrm{V}$, with $5\,\mathrm{A}$ still $12.1\,\mathrm{V}$: $R_i = \frac{0.5\,\mathrm{V}}{5\,\mathrm{A}} = 100\,\mathrm{m\Omega}$, and $I_k = \frac{12.6\,\mathrm{V}}{100\,\mathrm{m\Omega}} = 126\,\mathrm{A}$.
```

## Power and efficiency {#efficiency}

```note card
The battery converts $P_q = U_q \cdot I$; the load absorbs $P_L = U_{\mathrm{Kl}} \cdot I = R_L \cdot I^2$. The rest heats the battery. The efficiency is the share that reaches the load.

The load absorbs the most power when $R_L = R_i$ (load matching). Then only half the power reaches it: $\eta = 50\,%$. Batteries are run far from that, with $R_L \gg R_i$.
```

{{formula}}

## Loop rule {#loop}

```note card
Around every closed loop the voltages add up to zero. Going round in the loop’s direction, a voltage counts positive where its arrow points along, negative where it points against.

A circuit with $z$ branches and $k$ junctions needs $z - k + 1$ independent loops; the windows of the drawing are such loops.
```

{{formula}}

{{figure}}

The rule holds because a voltage is a difference of potential: going round a loop back to the start, every rise is matched by drops.

```example
A $12\,\mathrm{V}$ source, its arrow against the direction of the loop, with $U_1 = 4\,\mathrm{V}$ and $U_2 = 8\,\mathrm{V}$ along it: $-12\,\mathrm{V} + 4\,\mathrm{V} + 8\,\mathrm{V} = 0$.
```

## Reference arrows {#arrows}

```note card
An arrow says in which direction a current or voltage is counted. It may point either way: if the real direction is the other one, the value comes out negative.

Consumer system (Verbraucherzählpfeilsystem): at a consumer the voltage arrow points with the current arrow, at a source against it; then $P = U \cdot I$ is positive for what a consumer absorbs. The generator system (Erzeugerzählpfeilsystem) turns it round.

A source delivers power when the current leaves it at the plus terminal, and is charged when it enters there.
```

{{formula}}
