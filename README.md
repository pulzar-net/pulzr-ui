# pulzr-ui

The design language of the Pulzr consoles: the Pulzr Cloud console and the
[PulzrOS](https://github.com/Pulzr/PulzrOS) gateway console import it, so the
two read as one product and a part drawn in one is drawn the same in the
other.

- **Tokens** (`@pulzr/ui/tokens.css`): layered surfaces (canvas, panel, card,
  raised, stage, inset) in graphite, text, borders, status, one hue per
  radio, signal, chart series, labels, radii. Dark follows the browser.
- **StatusDot**: a state as a dot and its word.
- **RadioIcon**: a radio's glyph on a square of its color (LoRaWAN, Bluetooth,
  Zigbee, Z-Wave, Thread, cellular, Wi-Fi, LAN, Modbus, GNSS).
- **SignalBars**, **HourStrip**: signal in four bars; the last hours one cell
  an hour.
- **DeviceImage**: a device's photo on its stage, or a drawing of its case.
- **PortsDiagram**: a device's face, as on the case: its antennas, modem,
  slots and power, then its Ethernet jacks lit by their link.
- **Card**, **Chip**, **Lamp**: the one raised surface (no title; one quiet
  action at most), a state's word on its tint, an indicator's light.
- **PropertyGrid**: what one thing is, each property its label over its
  value, as many to a row as fit. Never a two-column table of rows.
- **ChannelScale**: one quantity across its channels on one axis, with its
  target line or band; channels with no reading listed under it.
- **IndicatorGrid**: on/off, modes and reasons as a panel of lamps and chips.
- **StateTimeline**: states over a period, a lane per value, with how long
  each held under it and the time nothing was reported hatched.
- **ItemList**: a thing's parts (interfaces, uplinks, radios) as rows of
  icon, state, address, detail and role, each opening its page.
- **Tiles**: the few numbers a page is about, in one frame.
- **TopologyNode**: one thing on a network graph, a disc with its glyph or
  picture, its name and one line; the host's graph library places it.
- **interfaceNames**, **portName**, **bandName**, **linkRate**: what a
  gateway's interfaces are called (LAN 1, WAN, Wi-Fi 5 GHz, Wi-Fi 5 GHz 2)
  and a link's rate, the same in every console.
- **clientActive**: which network clients a list shows, as a router does:
  the ones heard from in the last hour, unless a person ignored one.
- **paletteVars**: the tokens from a host's theme, for a dashboard panel or
  any host that does not load `tokens.css`.
- **Tip**, **IconHint**, **InfoTip**: detail on hover, focus or a tap. An
  IconHint is an icon in place of an obvious word (a lock for Reserved),
  the word its tooltip and accessible name; with `onClick`, a button for an
  action as obvious as its icon (sign out, edit). **CopyHint** copies a
  value and answers with a check.
- **Switch**: on or off, applied the moment it is flipped.
- **ContextMenu**, **useContextMenu**: the right-click menu (a held finger on
  touch), its items in one order everywhere: open, rename, the row's own,
  copy, then the destructive one. `openItem`, `renameItem`, `copyItem` and
  `removeItem` build the fixed ones.
- **Dialog**: the one dialog. Escape and the backdrop close it, stacked
  dialogs close one at a time, the page behind is locked.
- **StepPage**, **StepCode**, **StepQr**, **StepLink**: the one page every
  step from the Pulzr site to a gateway's console is drawn on (sign in,
  claim, adopt, hand off), each step its own words.
- **Button**, **TextField**, **SelectField**, **CheckboxField**,
  **Segmented**, **Notice**, **Spinner**: the controls the shared parts are
  built from.
- **CaptureDialog** (`@pulzr/ui/capture`), **captureItem**: a packet capture
  run from a port's menu. tcpdump on the gateway streams into a worker that
  dissects it with Wireshark (wiregasm, fetched from
  `oss.pulzr.net/pulzr-ui/wiregasm/`, never bundled) and saves pcapng. The
  console gives it a `CaptureTransport`: start, stop, its interfaces.
  `PortsDiagram`'s `menu` puts it on a jack.
- **SettingsList**, **SettingsCard**, **SettingsRow**, **SettingsActions**:
  a settings page as a column of cards, a row per setting, the complex ones
  a row that opens their dialog or page.
- **UplinkOrder**: the uplinks in the order they are tried, dragged (or
  moved from the keyboard) into a new one; the one in use marked.
- **LoraCard**: the head of a gateway's LoRaWAN page. The region plan as a
  fact with where it came from (the card's factory record, the country of
  its position), a choice only where the band and country leave more than
  one plan, and how uplinks are delivered (cellular, holding).
- **`@pulzr/ui/wifi`**: a gateway's Wi-Fi radios, a card each, each an
  access point or an uplink; the join wizard (scan, credentials, the 802.1X
  server's certificate, the outcome); the radio, network and uplink dialogs.
  The host gives a `WifiBackend`: the gateway's console calls its own API,
  the cloud's sends the same changes over its tunnel.

The package names no hardware. Whoever supports a device describes it as a
`Hardware` (its form, antennas, connectors, Ethernet ports and photo with its
credit) and hands that to the components: PulzrOS for its boards, a gateway
support package for its gateways.

## Use

Shipped as TypeScript and CSS modules; the console's bundler compiles it.

```sh
npm install @pulzr/ui @astryxdesign/core @stylexjs/stylex
```

The generic parts (dialog, tooltips, buttons, fields, switch, banner,
toasts) are [Astryx](https://github.com/meta/astryx)'s, drawn with these
tokens. React 19 or later.

```tsx
// main.tsx, before the console's own styles
import '@astryxdesign/core/reset.css';
import '@astryxdesign/core/astryx.css';
import '@pulzr/ui/tokens.css';
import { PulzrProvider } from '@pulzr/ui';

createRoot(root).render(<PulzrProvider><App /></PulzrProvider>);
```

`PulzrProvider` applies the Pulzr theme, holds the layer stack dialogs,
menus and toasts share, and lets `toast` be called from anywhere:

```ts
import { toast } from '@pulzr/ui';

toast.success('Saved');
toast.error('Could not save', { description: error.message, action: { label: 'Retry', onClick: save } });
```

```tsx
import { ChannelScale, DeviceImage, IconHint, IndicatorGrid, PortsDiagram, Property, PropertyGrid, RadioIcon, StatusDot } from '@pulzr/ui';

<StatusDot tone="ok" live>Online</StatusDot>
<PropertyGrid><Property label="Firmware" mono>0.4.0</Property></PropertyGrid>
<ChannelScale unit="%" min={0} max={100} target={80} readings={[{ label: 'Leaf', value: 45 }]} />
<IndicatorGrid items={[{ label: 'Heater', state: { label: 'On', color: 'success' } }]} />
<RadioIcon radio="lorawan" />
<DeviceImage hardware={hardware} size="lg" />
<PortsDiagram hardware={hardware} ports={ports} active={{ lora: true, lte: true }} />
<span className="mono">{ip}</span> <IconHint icon={Lock} label="Reserved" />
```

The interaction parts take `lucide-react` icons (a peer dependency). The
right-click menu positions with `@floating-ui/react-dom` and, like Astryx's
overlays, opens in the browser's top layer so it draws above a dialog.

With Vite, keep it out of dependency pre-bundling so its CSS modules and
images go through the normal pipeline:

```ts
// vite.config.ts
optimizeDeps: { exclude: ['@pulzr/ui'] },
```

## Develop

```sh
npm ci
npm run check
```

`check` type-checks the components and confirms the dark tokens are written
the same under the media query and under `html.dark`.

## License

MIT. Maintained by [Pulzar LLC](https://pulzr.net).
