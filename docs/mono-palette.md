# Mono

Black, white and greys, in light and dark mode. Tokens are in `src/app/mono-palette.css`.

Vibrant's rules apply to every appearance except Cozy and Elegant, so Mono has Vibrant's
layout, borders and states and replaces only colours. A change to a Vibrant rule therefore
changes Mono too; a new Vibrant colour needs a grey here.

| Role                | Light     | Dark      |
| ------------------- | --------- | --------- |
| Sidebar (Personal)  | `#0A0A0A` | `#000000` |
| Sidebar (groups)    | `#0A0A0A` | `#262626` |
| Canvas              | `#FAFAFA` | `#0A0A0A` |
| Card                | `#FFFFFF` | `#171717` |
| Primary button      | `#111111` | `#F5F5F5` |
| Primary button text | `#FFFFFF` | `#111111` |
| Text                | `#171717` | `#F5F5F5` |
| Muted text          | `#636363` | `#ADADAD` |

- **Groups in light mode** look like Personal: the same black rail, and a plain header on
  desktop and phones. The group's name and member line tell them apart. In dark mode groups
  keep a lighter grey rail.
- **What keeps its colour:** income green, warning amber, the red of Delete, Sign out and over
  budget, store logos, emoji and the accent colours people give their categories. They carry
  meaning or belong to the person.
- **Charts** use greys. Neighbouring pie slices are kept far apart in lightness.
- `mono-palette.test.ts` checks that every colour is a grey and that text stays readable.
