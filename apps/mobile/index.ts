import "./src/setup"; // must stay first: the engine needs it while loading

import { registerRootComponent } from "expo";

import { App } from "./src/App";

registerRootComponent(App);
