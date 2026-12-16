import { addAPIProvider, addCollection } from "@iconify/react";
import { iconCollections } from "./icons.generated";

let registered = false;

// Registers every bundled icon and disables Iconify's remote API, so a missing
// icon can never trigger a network request.
export const registerIcons = (): void => {
  if (registered) return;
  registered = true;

  addAPIProvider("", { resources: [] });
  for (const collection of iconCollections) {
    addCollection(collection);
  }
};

registerIcons();
