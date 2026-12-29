import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { NAV_ICON, navIcon, type NavIconId } from "./nav-icons";

it("has a solid version of every navigation icon, used only when selected", () => {
  for (const id of Object.keys(NAV_ICON) as NavIconId[]) {
    const draw = (selected: boolean) => {
      const Icon = navIcon(id, selected);
      return renderToStaticMarkup(<Icon />);
    };
    expect(draw(true), id).toContain('fill="currentColor"');
    expect(draw(false), id).not.toContain('fill="currentColor"');
  }
});
