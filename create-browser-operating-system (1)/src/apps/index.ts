import type { ComponentType } from "react";
import type { AppProps } from "../os/store";
import Files from "./Files";
import Browser, { WebApp } from "./Browser";
import Welcome from "./Welcome";
import ArtCraft from "./ArtCraft";
import AppStore from "./AppStore";
import HostWindows from "./HostWindows";
import Music from "./Music";
import Terminal from "./Terminal";
import Notepad from "./Notepad";
import Calculator from "./Calculator";
import Paint from "./Paint";
import Clock from "./Clock";
import TaskManager from "./TaskManager";
import Settings from "./Settings";
import ImageViewer from "./ImageViewer";
import Snake from "./Snake";
import Minesweeper from "./Minesweeper";

export const APP_COMPONENTS: Record<string, ComponentType<AppProps>> = {
  welcome: Welcome,
  appstore: AppStore,
  hostwindows: HostWindows,
  artcraft: ArtCraft,
  music: Music,
  webapp: WebApp,
  files: Files,
  browser: Browser,
  terminal: Terminal,
  notepad: Notepad,
  calculator: Calculator,
  paint: Paint,
  clock: Clock,
  taskmanager: TaskManager,
  settings: Settings,
  viewer: ImageViewer,
  snake: Snake,
  minesweeper: Minesweeper,
};
