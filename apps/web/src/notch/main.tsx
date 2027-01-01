/** The page in the notch's window, and in the popup under the menu bar icon (notch.html). */
import { createRoot } from "react-dom/client";

import "../index.css";
import "./notch.css";
import { MENU_HASH } from "../../../desktop/src/notch/protocol";
import { loopNotch } from "./bridge";
import { MenuPopup } from "./MenuPopup";
import { Notch } from "./Notch";

const notch = loopNotch();
if (notch) {
  const root = createRoot(document.getElementById("root")!);
  // Where it is drawn comes with the first state.
  const stop = notch.onState((state) => {
    stop();
    root.render(location.hash === MENU_HASH ? <MenuPopup first={state} /> : <Notch first={state} />);
  });
  notch.ready();
}
