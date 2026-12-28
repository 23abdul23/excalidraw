import { createElement } from "react";
import { AppRegistry } from "react-native";

import { catchErrors } from "./src/errors";
import { ErrorScreen } from "./src/ErrorScreen";

let App: typeof import("./src/App").App | undefined;

// before the rest is loaded, so that an error in it can be shown, too
catchErrors();
AppRegistry.registerComponent(
  "main",
  () => () => createElement(ErrorScreen, null, App && createElement(App)),
);

require("./src/setup"); // before the App: the engine needs it while loading
App = require("./src/App").App;
