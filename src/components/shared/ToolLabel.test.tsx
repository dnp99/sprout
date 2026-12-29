import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { CategoryPath } from "./CategoryPath";
import { ToolLabel } from "./ToolLabel";

it("names a button once for screen readers and repeats it as a tooltip", () => {
  const host = document.createElement("button");
  host.innerHTML = renderToStaticMarkup(<ToolLabel collapse="medium">Sort</ToolLabel>);
  expect(host.querySelector('[data-tool-tip="medium"]')?.textContent).toBe("Sort");
  host.querySelector('[aria-hidden="true"]')?.remove();
  expect(host.textContent).toBe("Sort");
});

it("keeps a category's full path readable whatever is shown", () => {
  const host = document.createElement("div");
  host.innerHTML = renderToStaticMarkup(<CategoryPath label="Housing / Rent" />);
  expect(host.textContent).toBe("Housing / Rent");
});
