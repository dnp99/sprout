# Emoji picker

One picker sets every icon a person can choose: categories, income sources, businesses, goals, a
group's icon and the Personal icon. It has the whole emoji catalogue, about 1,900.

| Piece                          | Role                                                      |
| ------------------------------ | --------------------------------------------------------- |
| `EmojiPickerButton`            | Shows the current emoji and opens the picker              |
| `EmojiPicker`                  | Section tabs, search and the grid                         |
| `src/lib/emoji-catalog/`       | Loading and search (pure), and the data for each language |
| `scripts/build-emoji-data.mjs` | Rebuilds that data                                        |

On desktop it is a popover beside its button. On phones it is a dialog, and search waits
for a tap so the keyboard doesn't cover the emoji.

## Contents

- **Suggested** comes first: budgeting icons by default, or the list a caller passes, such as
  `GROUP_EMOJIS` and `PERSONAL_EMOJIS`. It shows at once and still works if the rest fails to
  load.
- **Sections** follow; a tab scrolls to its section and lights up as you scroll.
- **Search** covers names and related words in the reader's language. Each typed word must
  begin a word, so "car" doesn't find a scarf; Chinese matches anywhere. Name matches come
  first. Budgeting words in all four languages come from `entity-symbol-catalog.ts`, so "rent"
  finds 🏠. **Enter** picks the first match.
- Arrow keys move through the grid, which is a single Tab stop.

Skin tones aren't offered; people get the default yellow.

## Data

Each language is its own file of about 40 KB compressed, downloaded when a picker first
opens. It comes from [Emojibase](https://emojibase.dev) (MIT) 18.0.0, up to Emoji 16: newer
ones show as empty boxes on devices that haven't been updated. The source package is 50 MB,
so it isn't a dependency; the script's first lines say how to rebuild.

Emoji are drawn by the device, so they look different on Apple, Windows and Android. Windows
shows country flags as letters.
